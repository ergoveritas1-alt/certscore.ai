import type {NetworkEvent} from "@certscore/contracts";
import {graphIdentity} from "./runtime-evidence-graph";

type Outcome = NonNullable<NetworkEvent["localHttpOutcome"]>;
type Entry = {signature:string; event?:NetworkEvent; outcome?:Outcome; ambiguous?:boolean};
type WireResponse = {url:string; status:number; fromServiceWorker?:boolean; fromDiskCache?:boolean};

/** One CDP session per visit. Native IDs repeat across redirects; retain outcomes only
 * when Playwright and CDP agree on hop, method and wire URL before redaction. */
export function localHttpOutcomes() {
    const entries=new Map<string,Entry>();
    const active=new Map<string,{hop:number; key:string; url:string}>();
    const invalid=new Set<string>();
    const supportedUrl=(url:string)=>url.length<=16384 && (url.startsWith("https://") || url.startsWith("http://"));
    function slot(key:string, signature:string) {
        let entry=entries.get(key);
        if (!entry && entries.size<5000) { entry={signature}; entries.set(key,entry); }
        if (entry && entry.signature!==signature) invalidate(entry);
        return entry;
    }
    function invalidate(entry:Entry) {
        entry.ambiguous=true;
        if (entry.event) delete entry.event.localHttpOutcome;
    }
    function finish(id:string,response?:WireResponse,failure?:Outcome["failure"]) {
        const current=active.get(id), entry=current && entries.get(current.key);
        if (!current || !entry || entry.ambiguous || invalid.has(id)) return;
        if (response && (!supportedUrl(response.url) || graphIdentity(response.url)!==current.url || !Number.isInteger(response.status) ||
            response.status<100 || response.status>599)) return;
        const next:Outcome={hopRef:current.key,...entry.outcome};
        if (response) {
            if (next.status!==undefined && next.status!==response.status) { invalidate(entry); return; }
            next.status=response.status;
            next.source=response.fromServiceWorker ? "service_worker" : response.fromDiskCache ? "disk_cache" : "browser_response";
        }
        if (failure) next.failure=failure;
        entry.outcome=next;
        if (entry.event) entry.event.localHttpOutcome=next;
    }
    return {
        bind(event:NetworkEvent,id:string,hop:number,method:string,url:string) {
            if (!id || id.length>160 || hop<0 || hop>=24 || invalid.has(id) || !supportedUrl(url)) return;
            const entry=slot(graphIdentity("local-http",id,hop),graphIdentity(method,url));
            if (!entry || entry.ambiguous) return;
            if (entry.event) { invalidate(entry); return; }
            entry.event=event;
            if (entry.outcome) event.localHttpOutcome=entry.outcome;
        },
        start(e:{requestId:string;request:{method:string;url:string};redirectResponse?:WireResponse}) {
            const id=e.requestId, previous=active.get(id);
            if (invalid.has(id) || !id || id.length>160 || (!previous && active.size>=5000)) return;
            if (!supportedUrl(e.request.url) || Boolean(previous)!==Boolean(e.redirectResponse) || (previous && previous.hop>=23)) {
                if (previous) for(let hop=0;hop<=previous.hop;hop++) {
                    const old=entries.get(graphIdentity("local-http",id,hop));
                    if (old) invalidate(old);
                }
                if(invalid.size<5000) invalid.add(id);
                return;
            }
            if(previous && e.redirectResponse) finish(id,e.redirectResponse);
            const hop=previous ? previous.hop+1 : 0, key=graphIdentity("local-http",id,hop);
            if (!slot(key,graphIdentity(e.request.method,e.request.url))) return;
            active.set(id,{hop,key,url:graphIdentity(e.request.url)});
        },
        response(id:string,r:WireResponse) {finish(id,r);},
        failed(id:string,blocked:boolean,canceled:boolean) {finish(id,undefined,blocked ? "blocked" : canceled ? "canceled" : "failed");}
    };
}
