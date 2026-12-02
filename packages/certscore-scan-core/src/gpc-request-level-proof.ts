import {
  gpcQualificationActivityForBasis, gpcRequestLevelProofRowSchema, isQualifyingSaleSharingRequest, type CanonicalEvidenceBundle,
  type GpcRequestLevelProofRow, type NetworkEvent,
} from "@certscore/contracts";
import type { inspectGpcRequestQualification } from "@certscore/vendor-resolver";
import { readVerifiedGpcIdentityVisit } from "./gpc-activity-comparison.js";
import { localRequestCmpReader } from "./gpc-request-evidence.js";
import { prioritizeGpcRecipients } from "./gpc-request-proof.js";
import { gpcDocumentHash } from "./gpc-signal-capture.js";

type Identity = NonNullable<ReturnType<typeof readVerifiedGpcIdentityVisit>>;
type VendorProcessing = NonNullable<GpcRequestLevelProofRow["processing"]["vendor"]>;
type SourceMatch = GpcRequestLevelProofRow["sourceMatches"][number];
type Candidate = { event: NetworkEvent; entityId: string; role: ReturnType<typeof inspectGpcRequestQualification> };

function requestIdentity(event: NetworkEvent, identity: Identity | undefined) {
  const id = event.sharedRequestId;
  if (!id || !identity) return;
  const node = identity.nodes.get(id);
  if (!node || node.kind !== "request" || node.documentId !== identity.visit.documentRef ||
      node.hostname !== event.requestHostname || node.method !== event.method) return;
  return node;
}

function identityMatches(event: NetworkEvent, identity: Identity | undefined): SourceMatch[] {
  const request = requestIdentity(event, identity);
  if (!request || !identity) return [];
  const { visit, nodes } = identity;
  const matches: SourceMatch[] = [];
  const post = event.localVendorPost;
  if (post?.kind === "reddit_pixel" && post.coverage === "complete" && post.uuid === "present" && post.bodyFields.includes("uuid")) {
    const traces = visit.redditUuidTrace?.filter(row => row.networkEvidenceId === event.eventId) ?? [];
    const trace = traces[0];
    // The old trace records whether any compared component matched. Attribute a
    // source only when it names one candidate and that write preceded the request.
    if (traces.length === 1 && trace?.componentMatched && trace.comparedCookieWriteEvidenceIds.length === 1) {
      const source = nodes.get(trace.comparedCookieWriteEvidenceIds[0]!);
      if (source?.kind === "cookie" && source.cookie?.name === "_rdt_uuid" && source.operation === "js_set" &&
          source.outcome === "native_call_returned" && source.documentId === visit.documentRef && source.observedAtMs <= request.observedAtMs) {
        matches.push({evidenceId: source.id, kind: "reddit_cookie_component", cookie: "_rdt_uuid", via: "body"});
      }
    }
  }
  for (const flow of visit.flows) {
    const source = nodes.get(flow.sourceEvidenceId);
    if (flow.evidenceId !== request.id || flow.sourceTiming !== "observed_by_request" ||
        !source || source.observedAtMs > request.observedAtMs ||
        matches.some(match => match.evidenceId === flow.sourceEvidenceId && match.via === flow.via)) continue;
    const key = flow.sourceKey;
    const cookie = key === "_uetvid" || key === "_rdt_uuid" || key === "_fbp" || key === "_fbc" ? key : undefined;
    matches.push({evidenceId: flow.sourceEvidenceId, kind: "exact", ...(cookie ? {cookie} : {}), via: flow.via});
    if (matches.length >= 4) break;
  }
  return matches;
}

function vendorProcessing(event: NetworkEvent, identity: Identity | undefined): VendorProcessing | undefined {
  const post = event.localVendorPost;
  if (post?.kind === "reddit_pixel" && post.processing) {
    const {dpm, dpcc, dprc} = post.processing;
    return {kind: "reddit_pixel", coverage: post.coverage, dpm, dpcc, dprc};
  }
  if (event.metaPixel) return {kind: "meta_pixel", coverage: event.metaPixel.coverage, ldu: event.metaPixel.ldu};
  const request = requestIdentity(event, identity);
  const beacon = request && identity?.visit.beaconRequests?.find(row => row.evidenceId === request.id && row.secGpc === "1");
  if (beacon?.fields.endpoint === "microsoft_uet") return {kind: "microsoft_uet", query: beacon.fields.query};
  if (beacon?.fields.endpoint === "google_remarketing") return {kind: "google_remarketing", query: beacon.fields.query};
  if (event.googleRemarketingFlags) return {kind: "google_remarketing", query: event.googleRemarketingFlags};
}

function collectRedirectSyncs(rows: GpcRequestLevelProofRow[], candidates: Candidate[]) {
  const retained = new Map(rows.map(row => [row.evidenceId, row]));
  const byRequest = new Map(candidates.filter(({event}) => retained.has(event.eventId)).map(({event}) => [event.requestId, event]));
  return [...byRequest.values()].flatMap(event => {
    if (!event.localRedirectIdentityMatch || !event.parentRequestId || !event.redirectChainRequestIds.includes(event.parentRequestId)) return [];
    const parent = byRequest.get(event.parentRequestId);
    if (!parent || !parent.isMainFrame || !event.isMainFrame || !parent.localCmpRequestStart ||
        parent.localCmpRequestStart.loaderRef !== event.localCmpRequestStart?.loaderRef ||
        parent.localHttpOutcome?.source !== "browser_response" || event.localHttpOutcome?.source !== "browser_response") return [];
    const from = retained.get(parent.eventId)!, to = retained.get(event.eventId)!;
    if (!from.sharedRequestId || !to.sharedRequestId || from.sharedRequestId === to.sharedRequestId || from.entityId === to.entityId ||
        gpcQualificationActivityForBasis(from.basis) !== "identity_sync" || ![301,302,303,307,308].includes(from.httpStatus) ||
        to.httpStatus >= 300 || from.observedAtMs > to.observedAtMs || from.responseAtMs > to.responseAtMs) return [];
    return [{fromEvidenceId: from.evidenceId, toEvidenceId: to.evidenceId, match: "same_query_identifier" as const}];
  });
}

/** Project bounded facts from the original worker packet. This runs after browser capture. */
export function buildGpcRequestLevelProof(bundle: CanonicalEvidenceBundle, candidates: Candidate[]) {
  const session = bundle.gpcObservationSession;
  if (!session?.mainDocument || !candidates.length) return;
  const responses = new Map<string, CanonicalEvidenceBundle["networkResponseEvents"][number] | null>();
  for (const response of bundle.networkResponseEvents) if (response.requestId)
    responses.set(response.requestId, responses.has(response.requestId) ? null : response);
  const requests = new Map<string, number>();
  for (const event of bundle.networkEvents) requests.set(event.requestId, (requests.get(event.requestId) ?? 0) + 1);
  const signal = new Map(session.requests.map(row => [row.eventId, row]));
  const inspections = new Map(session.requestProofCapture?.rows.map(row => [row.eventId, row]));
  const committed = session.mainDocument.committedAtMs;
  const identity = readVerifiedGpcIdentityVisit(bundle, "gpc");
  const readCmp = localRequestCmpReader(bundle);
  const rows: GpcRequestLevelProofRow[] = [];
  const responseIds = new Set<string>();
  for (const {event, entityId, role} of candidates) {
    const response = responses.get(event.requestId);
    const retained = signal.get(event.eventId);
    if (!response || responseIds.has(response.eventId) || requests.get(event.requestId) !== 1 || response.responseUrl !== event.requestUrl ||
        response.status == null || response.status < 200 || response.status >= 400 || retained?.secGpc !== "1" || retained.preTransmissionBlock ||
        event.timestampMs < committed || response.timestampMs < event.timestampMs || response.timestampMs > session.captureEndedAtMs ||
        (event.sharedRequestId && response.sharedRequestId !== event.sharedRequestId) ||
        (event.localHttpOutcome?.source && event.localHttpOutcome.source !== "browser_response") ||
        (event.localHttpOutcome?.status != null && event.localHttpOutcome.status !== response.status)) continue;
    const inspected = inspections.get(event.eventId);
    const item = inspected?.proof;
    const coverage = inspected?.documentToken === session.mainDocument.documentToken && item?.requestId === event.requestId &&
      item.urlSha256 === gpcDocumentHash(event.requestUrl) && item.method === event.method &&
      item.startedAtMs === event.timestampMs && item.entity.entityId === entityId ? item.proof : undefined;
    const cmp = readCmp(event);
    const priorGpp = cmp.cmp.timing === "prior" && cmp.cmpSampleAtMs !== null && (cmp.cmpSource === "ping" || cmp.cmpSource === "listener")
      ? {sampleAtMs: cmp.cmpSampleAtMs, source: cmp.cmpSource, sectionId: cmp.cmpSectionId, gpc: cmp.cmp.gpc, sale: cmp.cmp.sale, sharing: cmp.cmp.sharing} : undefined;
    const cookie = cmp.cookiebot;
    const priorCookiebot = cookie.timing === "prior" && cookie.sampleAtMs !== null && cookie.source
      ? {sampleAtMs: cookie.sampleAtMs, source: cookie.source, marketing: cookie.marketing, hasResponse: cookie.hasResponse} : undefined;
    const vendor = vendorProcessing(event, identity);
    const parsed = gpcRequestLevelProofRowSchema.safeParse({
      evidenceId: event.eventId, responseEvidenceId: response.eventId, sharedRequestId: event.sharedRequestId,
      entityId, secGpc: "1", observedAtMs: event.timestampMs, responseAtMs: response.timestampMs,
      httpStatus: response.status, basis: role.basis,
      processing: {gppStatus: role.gpp?.status, signals: role.processingSignals, headers: coverage?.headersStatus ?? "not_inspected",
        body: coverage?.bodyStatus ?? "not_inspected", vendor},
      cmpRequestStartMs: priorGpp || priorCookiebot ? event.localCmpRequestStart?.atMs : undefined, priorGpp, priorCookiebot,
      sourceMatches: identityMatches(event, identity),
      sequence: priorGpp && (priorGpp.sale === "opted_out" || priorGpp.sharing === "opted_out") && isQualifyingSaleSharingRequest(role)
        ? "identified_collection_after_recorded_opt_out" : undefined,
    });
    if (parsed.success) {
      responseIds.add(response.eventId);
      rows.push(parsed.data);
    }
  }
  if (!rows.length) return;
  // Keep the best chronological proofs when a recipient has many duplicate calls.
  const retainedRows = prioritizeGpcRecipients(rows, row => row.entityId, row => Boolean(row.sequence), 32);
  const identitySyncs = collectRedirectSyncs(retainedRows, candidates);
  return {contractVersion: "gpc_request_level_proof.v1" as const, scoreEffect: "none" as const,
    rows: retainedRows, ...(identitySyncs.length ? {identitySyncs} : {})};
}
