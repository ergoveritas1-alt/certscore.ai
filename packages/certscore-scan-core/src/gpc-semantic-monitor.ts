import type { BrowserContext } from "playwright";
import { parseGpcGppPing } from "./gpc-gpp-parser.js";

/** Bounded passive listener; no global API replacement, timers, clicks or polling. */
export async function installGpcSemanticMonitor(context: BrowserContext, key: string, localRequestTimeline = false) {
  function bootstrap(key: string, local: boolean, parse: typeof parseGpcGppPing) {
    if (window !== window.top) return;
    const w = window as unknown as Record<string, any>;
    let closed = false, attempts = 0, listenerId: number | null = null, api: any;
    let callbacks = 0, dropped = 0, checks = 0;
    const startedAt = Date.now();
    const history: Array<{ at: number; status: string; state: unknown; diagnosticCodes?: string[] }> = [];
    const samples: Array<{at:number; source:"listener"|"ping"; state:ReturnType<typeof parse>["state"]}> = [];
    let complete=true, probes=0;
    const record = (source:"listener"|"ping", state:ReturnType<typeof parse>["state"]) => {
      if (!local || !complete) return;
      const at=Date.now();
      if (at < (samples.at(-1)?.at ?? startedAt) || samples.length >= 32) { complete=false; return; }
      samples.push({at,source,state});
    };
    // Sample on existing attachment/loading hooks only. Accept a single synchronous
    // callback. A queued callback cannot be assigned to the earlier request.
    const probe = () => {
      if (!local || !complete || probes >= 6 || !api || api !== w.__gpp) return;
      probes++;
      let accepting=true, calls=0, state:ReturnType<typeof parse>["state"]=null;
      try {
        api("ping",(data:unknown,success:boolean) => {
          if (accepting) { calls++; state=success === true ? parse(data).state : null; }
        });
      } catch { state=null; }
      accepting=false;
      record("ping",calls===1 ? state : null);
    };
    let observer: MutationObserver | undefined;
    const onEvent = (event: any, success: boolean) => {
      if (closed) return;
      if (++callbacks > 64) { dropped++; return; }
      if (success !== true || !event || typeof event !== "object") { record("listener",null); return; }
      if (event.eventName === "listenerRegistered" && event.data === true && Number.isInteger(event.listenerId) && event.listenerId > 0) listenerId = event.listenerId;
      // The IAB display event also carries PingData. Only its validated GPP
      // section supplies a readback; showing or hiding a banner supplies none.
      if (event.eventName === "cmpDisplayStatus") {
        if (!["visible", "hidden", "disabled"].includes(event.data) || event.pingData?.cmpDisplayStatus !== event.data) return;
      } else if (!["listenerRegistered", "signalStatus", "sectionChange", "cmpStatus"].includes(event.eventName)) return;
      const value = parse(event.pingData);
      record("listener",value.state);
      const previous = history.at(-1);
      if (previous && previous.status === value.status && JSON.stringify(previous.state) === JSON.stringify(value.state) &&
        JSON.stringify(previous.diagnosticCodes) === JSON.stringify(value.diagnosticCodes)) return;
      if (history.length >= 16) { dropped++; history.shift(); }
      history.push({ at: Date.now(), ...value });
    };
    const attach = (lifecycle = false) => {
      if (closed) return;
      if (!lifecycle && ++checks >= 128) observer?.disconnect();
      if (local && api && api !== w.__gpp && samples.length) samples.length=0;
      if (api && api === w.__gpp) {
        if (lifecycle && !samples.at(-1)?.state) probe();
        return;
      }
      if (attempts >= 2) return;
      if (typeof w.__gpp !== "function") return;
      // A queued stub can be replaced by the loaded CMP. Keep the bounded
      // lifecycle hooks and attach to the new API, without wrapping its global.
      if (api && listenerId !== null) { try { api("removeEventListener", () => {}, listenerId); } catch {} }
      listenerId = null;
      api = w.__gpp; attempts++;
      const attachedApi = api;
      try { api("addEventListener", (event: any, success: boolean) => { if (api === attachedApi && w.__gpp === attachedApi) onEvent(event, success); }); } catch { api = undefined; }
      probe();
      // A callable queue stub can be replaced between lifecycle events. Keep
      // the remaining mutation checks until the second attachment is spent.
      if (attempts >= 2) observer?.disconnect();
      // Mutation observation is bounded; load/DOMContentLoaded/terminal hooks
      // still detect API replacement after the mutation budget is exhausted.
    };
    type CookiebotSource = "sdk_load"|"dom_content_loaded"|"consent_ready"|"accept"|"decline";
    type Category = {marketing:boolean|null;hasResponse:boolean|null};
    const cookieSamples:Array<{at:number;source:CookiebotSource;state:Category|null}>=[];
    let cookieComplete=true, cookieAttempts=0;
    const sdkUrl=/^https:\/\/consent\.cookiebot\.com\/uc\.js(?:[?#]|$)/;
    function sampleCookiebot(source:CookiebotSource) {
      if (!local || closed || !cookieComplete) return;
      if (++cookieAttempts>20) { cookieComplete=false; return; }
      let state:Category|null=null;
      try {
        const script=document.querySelector<HTMLScriptElement>('script[src*="//consent.cookiebot.com/uc.js"]');
        if (script && sdkUrl.test(script.src) && performance.getEntriesByName(script.src,"resource")
          .some(entry=>(entry as PerformanceResourceTiming).initiatorType==="script")) {
          const own=(obj:unknown,name:string)=>obj && typeof obj==="object" ? Object.getOwnPropertyDescriptor(obj,name)?.value : undefined;
          const bool=(v:unknown)=>typeof v==="boolean" ? v : null;
          const sdk=own(window,"Cookiebot");
          const marketing=bool(own(own(sdk,"consent"),"marketing")), hasResponse=bool(own(sdk,"hasResponse"));
          if (marketing!==null || hasResponse!==null) state={marketing,hasResponse};
        }
      } catch { /* An unreadable SDK cannot supply a state. */ }
      if (!state && !cookieSamples.length) return;
      const at=Date.now();
      if (cookieSamples.length>=12 || at<(cookieSamples.at(-1)?.at ?? startedAt)) {cookieComplete=false;return;}
      cookieSamples.push({at,source,state});
    }
    const cookieEventSources={CookiebotOnConsentReady:"consent_ready",CookiebotOnAccept:"accept",CookiebotOnDecline:"decline"} as const;
    const onCookieEvent=(event:Event)=>sampleCookiebot(cookieEventSources[event.type as keyof typeof cookieEventSources]);
    if (local) for (const name of Object.keys(cookieEventSources)) window.addEventListener(name,onCookieEvent);
    const onLifecycle = (event?:Event) => {
      if (local && event?.type==="DOMContentLoaded") sampleCookiebot("dom_content_loaded");
      if (local && event?.type==="load" && event.target instanceof HTMLScriptElement && sdkUrl.test(event.target.src)) sampleCookiebot("sdk_load");
      attach(true);
    };
    document.addEventListener("DOMContentLoaded", onLifecycle);
    document.addEventListener("load", onLifecycle, true);
    observer = new MutationObserver(() => attach());
    observer.observe(document, { childList: true, subtree: true });
    attach();
    Object.defineProperty(w, key, { configurable: false, value: {
      checkpoint: onLifecycle,
      finish: () => {
        attach(true); closed = true; observer?.disconnect();
        if (local) for (const name of Object.keys(cookieEventSources)) window.removeEventListener(name,onCookieEvent);
        document.removeEventListener("DOMContentLoaded", onLifecycle);
        document.removeEventListener("load", onLifecycle, true);
        if (api && listenerId !== null) { try { api("removeEventListener", () => {}, listenerId); } catch {} }
        return { ...(local ? {localTimeline:{samples,cookiebot:{complete:cookieComplete,samples:cookieSamples},complete:complete && !dropped, endedAt:Date.now()}} : {}), policy: "gpp_listener_ping_data.v1", startedAt, endedAt: Date.now(), callbacks, dropped, listenerRegistered: listenerId !== null, history };
      },
    } });
  }
  // tsx can emit __name helpers inside serialized functions; keep that harmless
  // helper lexical without modifying any website global.
  await context.addInitScript({ content: `(() => { const __name = (fn) => fn; (${bootstrap.toString()})(${JSON.stringify(key)}, ${localRequestTimeline}, (${parseGpcGppPing.toString()})); })();` });
}
