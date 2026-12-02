import type { CanonicalEvidenceBundle, GpcIdentityVisit, GpcObservationSession, RuntimeEvidenceGraph } from "@certscore/contracts";
import { graphIdentity } from "./runtime-evidence-graph.js";
import { evaluateGpcObservationSession } from "./gpc-observation-completion.js";

type Row = NonNullable<GpcIdentityVisit["requestEvidence"]>[number];
type Semantic = NonNullable<GpcObservationSession["semanticObservation"]>;
const unknown: Row["cmp"] = { timing:"unknown", elapsedMs:null, sale:"unknown", sharing:"unknown", gpc:"unknown" };

/** A later snapshot establishes timing only. Millisecond ties have indeterminate order. */
export function cmpAtRequest(semantic: Semantic | undefined, at: number, committed: number): Row["cmp"] {
    if (!semantic || at < committed) return unknown;
    const history = (semantic.stateTransitions ?? []).filter(r => r.observedAtMs >= committed);
    const terminal = semantic.gppStatus === "observed" ? semantic.usca ?? semantic.usnat : null;
    const samples = [...history.map(r => ({ms:r.observedAtMs,state:r.status === "observed" ? r.state : null})),
        {ms:semantic.capturedAtMs,state:terminal}];
    if (samples.some(r => r.ms === at)) return {...unknown,timing:"order_unknown",elapsedMs:0};
    const prior = samples.filter(r => r.ms < at).at(-1);
    if (prior?.state) return priorState(prior.state,at-prior.ms);
    const later = samples.find(r=>r.ms > at && r.state);
    return later ? {...unknown,timing:"observed_later",elapsedMs:later.ms-at} : unknown;
}

function priorState(s: NonNullable<Semantic["usca"]> | NonNullable<Semantic["usnat"]>, gap:number):Row["cmp"] {
    const axis = (notice:number,value:number) =>
        notice===1 && value===1 ? "opted_out" : notice===1 && value===2 ? "not_opted_out" : "unknown";
    return {timing:"prior",elapsedMs:gap,sale:axis(s.saleNotice,s.saleOptOut),sharing:axis(s.sharingNotice,s.sharingOptOut),
        gpc:s.gpc===true ? "received" : s.gpc===false ? "not_received" : "unknown"};
}

/** Reuse the same visit's CMP monitor and the native browser request clock.
 * No identity graph membership is required. The evidence describes the last
 * observed state only within the monitored main document. */
export function localRequestCmpReader(bundle:CanonicalEvidenceBundle) {
    const impact=bundle.gpcImpactCapture, doc=impact?.document, session=bundle.gpcObservationSession;
    const enabled=impact?.expectedEnabled;
    const semantic=enabled ? session?.semanticObservation : bundle.gpcImpactSemanticObservation;
    const timeline=semantic?.localRequestTimeline;
    const binding=semantic?.captureBinding;
    const end=Date.parse(bundle.completedAt)-Date.parse(bundle.startedAt);
    const gpcBound=!enabled || (!!timeline && !!session && session.terminal==="completed" && !session.listener.dropped &&
        session.mainDocument?.committedAtMs===doc?.committedAtMs &&
        evaluateGpcObservationSession({scanId:bundle.scanId,bundle,session,sourceBound:!!bundle.gpcPrototypeSessionBinding,evidenceRefs:[]}).documentBound);
    const bound=!!doc && !!impact && !!semantic && !!binding && !!timeline && timeline.complete &&
        gpcBound && semantic.scanId===bundle.scanId && semantic.navigatorGpc===enabled &&
        binding.documentToken===doc.token && semantic.documentUrlSha256===doc.urlSha256 &&
        semantic.limitationKeys.every(key=>key==="acknowledgment_capture_truncated") &&
        !impact.invalidationReasons?.length && impact.readbackDocumentToken===doc.token &&
        timeline.endedAtMs<=semantic.capturedAtMs && semantic.capturedAtMs<=end &&
        timeline.samples.every((s,i,a)=>s.atMs>=semantic.documentStartedAtMs && s.atMs<=timeline.endedAtMs && (!i || a[i-1]!.atMs<=s.atMs));
    const loader=doc && graphIdentity("cmp-loader",doc.token);
    const usable=bound && timeline && doc ? timeline.samples.filter(s=>s.atMs>=doc.committedAtMs) : [];
    const latestFirst=[...usable].reverse();
    const readCmp = (event:CanonicalEvidenceBundle["networkEvents"][number], publisherContext = false) => {
        const start=publisherContext ? event.localPublisherClock : event.localCmpRequestStart;
        const missing=(reason:string)=>({cmp:unknown,cmpSource:null,cmpSampleAtMs:null,cmpCoverage:reason});
        if (!publisherContext && !event.isMainFrame) return missing("child_frame");
        if (!start) return missing("request_clock_unavailable");
        if (!bound || !doc || !timeline || !semantic) return missing("monitor_unverified");
        const at=start.atMs;
        if (start.loaderRef!==loader || at<doc.committedAtMs || at>timeline.endedAtMs) return missing("outside_monitored_document");
        if (usable.some(s=>s.atMs===at) || at===semantic.capturedAtMs)
            return {cmp:{...unknown,timing:"order_unknown" as const,elapsedMs:0},cmpCoverage:"millisecond_tie",cmpSource:null,cmpSampleAtMs:at};
        const prior=latestFirst.find(s=>s.atMs<at);
        if (prior?.state) return {cmp:priorState(prior.state,at-prior.atMs),cmpSource:prior.source,cmpSampleAtMs:prior.atMs,cmpCoverage:"prior_sample",cmpSectionId:prior.state.sectionId};
        const later=usable.find(s=>s.atMs>at && s.state);
        const next=later?.atMs ?? (semantic.gppStatus==="observed" && semantic.capturedAtMs>at ? semantic.capturedAtMs : undefined);
        return next!==undefined ? {cmp:{...unknown,timing:"observed_later" as const,elapsedMs:next-at},cmpSource:later?.source??"terminal",
            cmpSampleAtMs:next,cmpCoverage:"later_only"} : missing("no_supported_prior_state");
    };
    const native=timeline?.cookiebot;
    const ordered=!!native?.complete && !!semantic && native.samples.every((s,i,a)=>s.atMs>=semantic.documentStartedAtMs &&
      s.atMs<=timeline!.endedAtMs && (!i || a[i-1]!.atMs<=s.atMs));
    const samples=doc && ordered ? native!.samples.filter(s=>s.atMs>=doc.committedAtMs) : [];
    const newest=[...samples].reverse();
    type Sample=typeof samples[number];
    function category(timing:string, sample?:Sample, gap?:number) {
        return {timing, sampleAtMs:sample?.atMs ?? null, source:sample?.source ?? null, elapsedMs:gap ?? null,
            marketing:timing==="prior" ? sample?.state?.marketing ?? null : null,
            hasResponse:timing==="prior" ? sample?.state?.hasResponse ?? null : null};
    }
    return (event:CanonicalEvidenceBundle["networkEvents"][number],publisherContext=false)=>{
        const gpp=readCmp(event,publisherContext);
        // The same loader and native clock must also verify for a category reading.
        const start=publisherContext ? event.localPublisherClock : event.localCmpRequestStart;
        const read=()=>{
            if (!native) return category("not_captured");
            if (!ordered || !bound) return category("monitor_unverified");
            if (!event.isMainFrame && !publisherContext) return category("child_frame");
            if (!start) return category("request_clock_unavailable");
            if (start.loaderRef!==loader || start.atMs<doc!.committedAtMs || start.atMs>timeline!.endedAtMs) return category("outside_monitored_document");
            const prior=newest.find(s=>s.atMs<=start.atMs);
            if (prior?.atMs===start.atMs) return category("millisecond_tie",prior,0);
            if (prior) return category(prior.state ? "prior" : "unavailable_at_sample",prior,start.atMs-prior.atMs);
            const first=samples.find(s=>s.state);
            return first ? category("before_first_reading",first,first.atMs-start.atMs) : category("no_reading");
        };
        return {...gpp,cookiebot:read()};
    };

}

export function projectRequestEvidence(bundle: CanonicalEvidenceBundle, graph: RuntimeEvidenceGraph, visit: GpcIdentityVisit) {
    if (!bundle.networkEvents.some(e=>e.sharedRequestId || e.metaPixel)) return;
    const session = bundle.gpcObservationSession;
    const nativeTimeline = session?.semanticObservation?.localRequestTimeline ?? bundle.gpcImpactSemanticObservation?.localRequestTimeline;
    const verified = !nativeTimeline && graph.scenario === "gpc" && session?.terminal === "completed" && !session.listener.dropped &&
        evaluateGpcObservationSession({scanId:bundle.scanId,bundle,session,sourceBound:!!bundle.gpcPrototypeSessionBinding,evidenceRefs:[]}).documentBound;
    const semantic = verified && session?.mainDocument?.documentToken === bundle.gpcImpactCapture?.document?.token
        ? session?.semanticObservation ?? undefined : undefined;
    const readCmp=localRequestCmpReader(bundle);
    const nodes = new Map(graph.nodes.filter(n=>n.kind==="request" && n.sessionId==="main" && n.documentId===visit.documentRef &&
        n.observedAtMs<=visit.checkpointMs).map(n=>[n.id,n]));
    const byRequest = new Map<string, CanonicalEvidenceBundle["networkResponseEvents"][number] | null>();
    for (const r of bundle.networkResponseEvents) if(r.sharedRequestId)
        byRequest.set(r.sharedRequestId,byRequest.has(r.sharedRequestId) ? null : r);
    const requestCounts = new Map<string,number>();
    for(const e of bundle.networkEvents) if(e.sharedRequestId) requestCounts.set(e.sharedRequestId,(requestCounts.get(e.sharedRequestId)??0)+1);
    const preferred = new Set([...visit.flows,...(visit.beaconRequests??[])].map(r=>r.evidenceId));
    const rows: Row[]=[];
    const main=bundle.networkEvents.filter(e=>e.isMainFrame);
    const coverage={mainFrameNetworkRows:main.length,missingNativeId:main.filter(e=>!e.sharedRequestId).length,
        withoutCheckpointGraphNode:main.filter(e=>e.sharedRequestId && !nodes.has(e.sharedRequestId)).length,rejectedJoin:0,omittedAtCap:0};
    const events=main.filter(e=>e.sharedRequestId && nodes.has(e.sharedRequestId));
    const priority=(e:typeof events[number])=>e.metaPixel ? 2 : preferred.has(e.sharedRequestId!) ? 1 : 0;
    for(const e of events.sort((a,b)=>priority(b)-priority(a))) {
        const id=e.sharedRequestId!, n=nodes.get(id)!;

        if(requestCounts.get(id)!==1 || !e.isMainFrame || n.hostname!==e.requestHostname || n.method!==e.method ||
            !n.hostname || !/^[A-Z]{1,16}$/.test(e.method??"") || !/^net_\d+$/.test(e.eventId)) { coverage.rejectedJoin++; continue; }
        if(rows.length===100) { coverage.omittedAtCap++; continue; }
        const response=byRequest.get(id);
        const r=response && response.requestId===e.requestId && response.responseUrl===e.requestUrl ? response : undefined;
        const cookies: Row["matchedMetaCookies"]=[];
        for (const f of visit.flows) if (f.evidenceId===id && f.metaField && f.sourceTiming==="observed_by_request") {
            const cookie=f.metaField==="fbp" ? "_fbp" : "_fbc";
            if(f.sourceKey===cookie && !cookies.includes(cookie)) cookies.push(cookie);
        }
        const sec=e.requestHeaders?.secGpc;
        rows.push({sharedRequestId:id,requestAtMs:e.localCmpRequestStart?.atMs ?? n.observedAtMs,networkEvidenceId:e.eventId,responseEvidenceId:r?.eventId??null,
            destinationDomain:n.hostname,method:e.method!,httpStatus:r?.status??null,
            secGpc: !e.requestHeaders ? "unknown" : sec===undefined ? "absent" : sec==="1" ? "1" : "unrecognized",
            cmp:e.localCmpRequestStart || nativeTimeline ? readCmp(e).cmp : cmpAtRequest(semantic,n.observedAtMs,session?.mainDocument?.committedAtMs??0),
            ...(e.metaPixel ? {metaPixel:e.metaPixel} : {}), matchedMetaCookies:cookies});
    }
    return {requestEvidence:rows,requestEvidenceCoverage:coverage};
}
