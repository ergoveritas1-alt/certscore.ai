import { createHash } from "node:crypto";
import type { Page } from "playwright";
import {
  COOKIEBOT_GPC_SELECTOR, EXPLICIT_VISITOR_GPC_MESSAGES, GPC_OPT_OUT_ADAPTER_VERSION, GPC_STATUS_MESSAGES,
  HUBSPOT_GPC_MESSAGES, HUBSPOT_GPC_SELECTOR, ONETRUST_GPC_NOTIFICATION_SELECTOR,
  TRUSTARC_GPC_BRANCH_MESSAGE, TRUSTARC_GPC_BRANCH_SELECTOR, TRUSTARC_GPC_SELECTOR,
  localGpcRequestTimelineSchema, gpcOptOutObservationSchema, gpcUscaStateSchema, gpcUsNationalStateSchema, type BrowserDocumentIdentity, type GpcOptOutObservation,
} from "@certscore/contracts";
import { KNOWN_CMP_REGISTRY } from "@website-signal-risk-scanner/shared";
import { parseGpcGppPing } from "./gpc-gpp-parser.js";
import { gpcDocumentHash } from "./gpc-signal-capture.js";

/** Passive terminal readback plus optional bounded listener history; local prototype only. */
export async function captureGpcOptOutObservation(page: Page, input: {
  scanId: string; scanStartedAtMs: number;
  monitorKey?: string;
  semanticOnly?: boolean;
  onMonitorFinished?: (value: { callbacks: number; dropped: number; registered: boolean }) => void;
  binding?: { captureId: string; documentIdentity: () => BrowserDocumentIdentity | undefined };
}) {
  const before = input.binding?.documentIdentity();
  const readback = ({ scopes, messages, hubspotMessages, hubspotSelector, trustarcSelector, trustarcBranch,
    trustarcSentence, onetrustSelector, cookiebotSelector, explicitMessages, monitorKey }: {
    scopes: Array<{ name: string; selectors: readonly string[] }>;
    messages: readonly string[]; hubspotMessages: readonly string[]; explicitMessages: readonly string[];
    hubspotSelector: string; trustarcSelector: string; trustarcBranch: string; trustarcSentence: string;
    onetrustSelector: string; cookiebotSelector: string; monitorKey?: string;
  }) => {
    const monitor = monitorKey ? (window as unknown as Record<string, any>)[monitorKey]?.finish() : undefined;
    const startedUrl = location.href, timeOrigin = performance.timeOrigin;
    let ping: Record<string, unknown> | null = null;
    let callbackCount = 0, callbackSucceeded = false, accepting = true;
    const w = window as unknown as { __gpp?: (command: string, callback: (data: unknown, success: boolean) => void) => void };
    const present = typeof w.__gpp === "function";
    try {
      if (present) w.__gpp!("ping", (data, success) => {
        if (!accepting) return;
        callbackCount++;
        callbackSucceeded = success === true;
        if (data && typeof data === "object") ping = data as Record<string, unknown>;
      });
    } catch { callbackSucceeded = false; }
    accepting = false;
    // GPP 1.1 generic commands must callback synchronously. Do not wait for a
    // queued/loading CMP or retain raw GPP strings / unrelated section data.
    // Retain only the four explicit state/notice fields and optional GPC bit.
    // Raw GPP strings and unrelated sections never leave the page.
    const p = ping as Record<string, any> | null;
    const shortString = (v: unknown) => typeof v === "string" && v.length <= 32 ? v : null;
    const number = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) ? v : null;
    const safeSection = (c: any) => c && typeof c === "object" ? {
      Version: number(c.Version), SaleOptOutNotice: number(c.SaleOptOutNotice), SharingOptOutNotice: number(c.SharingOptOutNotice),
      SaleOptOut: number(c.SaleOptOut), SharingOptOut: number(c.SharingOptOut),
      ...(c.SubsectionType !== undefined ? { SubsectionType: number(c.SubsectionType) } : {}),
      ...(c.GpcSegmentType !== undefined ? { GpcSegmentType: number(c.GpcSegmentType) } : {}),
      ...(c.Gpc !== undefined ? { Gpc: typeof c.Gpc === "boolean" ? c.Gpc : null } : {}),
    } : null;
    // Only recognize reviewed public IAB CMP registrations.
    const registeredProvider = callbackCount === 1 && callbackSucceeded && p?.gppVersion === "1.1" &&
      p.cmpStatus === "loaded" && p.signalStatus === "ready"
      ? p.cmpId === 28 ? "OneTrust" : p.cmpId === 6 ? "Sourcepoint" : undefined
      : undefined;
    const safePing = p ? { gppVersion: shortString(p.gppVersion), cmpStatus: shortString(p.cmpStatus), signalStatus: shortString(p.signalStatus),
      applicableSections: Array.isArray(p.applicableSections) ? p.applicableSections.slice(0, 4).map(number) : null,
      sectionList: Array.isArray(p.sectionList) ? p.sectionList.slice(0, 33).map(number) : null,
      parsedSections: Object.fromEntries(["usca", "usnat"].map(key => [key,
        Array.isArray(p.parsedSections?.[key]) ? p.parsedSections[key].slice(0, 3).map(safeSection) : safeSection(p.parsedSections?.[key])])) } : null;
    const acknowledgment: Array<{ cmp: string; scopeSelector: string; message: string;
      source: GpcOptOutObservation["acknowledgment"][number]["source"] }> = [];
    const seen = new Set<Element>();
    let truncated = false;
    function rendered(node: HTMLElement) {
      return node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
        !node.closest('[hidden], [aria-hidden="true"], template');
    }
    function visible(node: HTMLElement) {
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 &&
        rect.top < innerHeight && rect.left < innerWidth && rendered(node);
    }
    const loadedScript = (selector: string, url: RegExp, origin?: string) => {
      const script = document.querySelector<HTMLScriptElement>(selector);
      return Boolean(script && url.test(script.src) && (!origin || new URL(script.src).origin === origin) &&
        performance.getEntriesByName(script.src, "resource")
        .some(entry => (entry as PerformanceResourceTiming).initiatorType === "script"));
    };
    const oneTrustScript = {
      script: 'script[src*="//cdn.cookielaw.org/scripttemplates/otSDKStub.js"]',
      url: /^https:\/\/cdn\.cookielaw\.org\/scripttemplates\/otSDKStub\.js(?:[?#]|$)/,
    };
    const sourcepointScripts = 'script[src*="/unified/wrapperMessagingWithoutDetection.js"]';
    const oneTrustRequested = !registeredProvider && loadedScript(oneTrustScript.script, oneTrustScript.url);
    const sourcepointRequested = !registeredProvider && (
      loadedScript('script[src*="//cdn.privacy-mgmt.com/unified/wrapperMessagingWithoutDetection.js"]',
        /^https:\/\/cdn\.privacy-mgmt\.com\/unified\/wrapperMessagingWithoutDetection\.js(?:[?#]|$)/) ||
      (() => {
        // Sourcepoint documents the same path for publisher CNAMEs. Bind it
        // to its own SDK config, without reading the publisher's account data.
        try {
          const sdk = Object.getOwnPropertyDescriptor(window, "_sp_")?.value;
          const config = sdk && Object.getOwnPropertyDescriptor(sdk, "config")?.value;
          const endpoint = config && Object.getOwnPropertyDescriptor(config, "baseEndpoint")?.value;
          return typeof endpoint === "string" && loadedScript(sourcepointScripts,
            /^https:\/\/[^/]+\/unified\/wrapperMessagingWithoutDetection\.js(?:[?#]|$)/, new URL(endpoint).origin);
        } catch { return false; }
      })()
    );
    const scriptProvider = oneTrustRequested === sourcepointRequested ? undefined : oneTrustRequested ? "OneTrust" : "Sourcepoint";
    const passiveCmpIdentity = registeredProvider ? { provider: registeredProvider, source: "gpp_registered_cmp_id" } as const :
      scriptProvider ? { provider: scriptProvider, source: "cmp_script_request" } as const : undefined;
    if (scopes.length) {
      // Dedicated vendor status nodes also exist as empty or hidden templates.
      const trustarcScript = { script:'script[src*="//consent.trustarc.com/notice"],script[src*="//consent.truste.com/notice"],script[src*="//consent.trustarc.com/asset/notice.js/v/"]',
        url:/^https:\/\/consent\.(?:trustarc\.com\/(?:notice|asset\/notice\.js\/v\/[a-f0-9]+)|truste\.com\/notice)(?:[?#]|$)/ };
      const statuses = [
        {cmp:"TrustArc", selector:trustarcSelector, source:"visible_trustarc_gpc_notification",
          ...trustarcScript, wording:explicitMessages},
        {cmp:"TrustArc", selector:trustarcBranch, source:"visible_trustarc_gpc_branch", ...trustarcScript, wording:[trustarcSentence]},
        {cmp:"OneTrust", selector:onetrustSelector, source:"visible_onetrust_gpc_notification",
          ...oneTrustScript, wording:["Opt-Out Request Honored"]},
        {cmp:"Cookiebot", selector:cookiebotSelector, source:"visible_cookiebot_gpc_notification",
          script:'script[src*="//consent.cookiebot.com/uc.js"]', url:/^https:\/\/consent\.cookiebot\.com\/uc\.js(?:[?#]|$)/, wording:["The GPC signal is honored"]},
      ] as const;
      for (const status of statuses) {
        const nodes = document.querySelectorAll<HTMLElement>(status.selector);
        const node = nodes.length === 1 ? nodes[0] : undefined;
        if (!node || !visible(node) || !loadedScript(status.script, status.url)) continue;
        if (status.source === "visible_onetrust_gpc_notification" && node.closest(".ot-hide")) continue;
        let message = node.innerText.trim().replace(/\s+/g, " ");
        if (status.source === "visible_trustarc_gpc_branch") {
          const alternatives = node.parentElement?.querySelectorAll<HTMLElement>(":scope > .no-gpc-detected");
          if (alternatives?.length !== 1 || !alternatives[0] || rendered(alternatives[0]) ||
              !message.split(/(?<=[.!?])\s+/).includes(trustarcSentence)) continue;
          message = trustarcSentence;
        }
        if (!(status.wording as readonly string[]).includes(message)) continue;
        acknowledgment.push({cmp:status.cmp, scopeSelector:status.selector, source:status.source, message});
        seen.add(node);
      }
    }
    let hubspotGpcApplied = false;
    if (scopes.length && !location.search.includes("_hsGpcSignal")) {
      const nodes = document.querySelectorAll<HTMLElement>(hubspotSelector);
      const node = nodes.length === 1 ? nodes[0] : undefined;
      const sdkLoaded = loadedScript('script[src*="//js.hs-banner.com/v2/"][src*="/banner.js"],script[src*="//js-na2.hs-banner.com/v2/"][src*="/banner.js"]',
        /^https:\/\/js(?:-na2)?\.hs-banner\.com\/v2\/\d+\/banner\.js(?:[?#]|$)/);
      if (sdkLoaded) {
        // Only own data descriptors, with no vendor callback, getter or mutation.
        const field = (object: unknown, name: string) => object && typeof object === "object"
          ? Object.getOwnPropertyDescriptor(object, name)?.value : undefined;
        try {
          const metrics = field(field(window, "hsCookieBanner"), "rawPerfMetrics");
          const start = field(metrics, "bannerStartAt"), ready = field(metrics, "bannerReadyAt");
          const type = field(metrics, "matchedBannerType");
          hubspotGpcApplied = field(metrics, "usesGpc") === true && Number.isInteger(type) && type >= 0 && type <= 6 &&
            Number.isSafeInteger(start) && start >= 0 && Number.isSafeInteger(ready) && ready >= start && ready <= Math.ceil(performance.now());
        } catch { /* Inaccessible page objects supply no receipt. */ }
      }
      if (node && sdkLoaded && visible(node)) {
        const message = node.innerText.trim().replace(/\s+/g, " ");
        if (hubspotMessages.includes(message)) {
          acknowledgment.push({ cmp: "HubSpot Consent Banner", scopeSelector: hubspotSelector, message, source: "visible_hubspot_gpc_notification" });
          seen.add(node);
        }
      }
    }
    for (const scope of scopes) {
      for (const selector of scope.selectors) {
        const roots = document.querySelectorAll(selector);
        if (roots.length > 8) truncated = true;
        for (const root of Array.from(roots).slice(0, 8)) {
          const statusSelector = '[role="status"], [aria-live="polite"], [aria-live="assertive"]';
          const descendants = root.querySelectorAll<HTMLElement>(statusSelector);
          // The reviewed CMP container can itself be the live-status element.
          // It shares the existing 32-node allowance with its descendants.
          const rootIsStatus = root instanceof HTMLElement && root.matches(statusSelector);
          if (descendants.length + Number(rootIsStatus) > 32) truncated = true;
          const nodes = rootIsStatus ? [root as HTMLElement, ...Array.from(descendants).slice(0, 31)] : Array.from(descendants).slice(0, 32);
          for (const node of nodes) {
            if (seen.has(node)) continue;
            seen.add(node);
            if (!visible(node)) continue;
            const text = node.innerText.trim().replace(/\s+/g, " ");
            if (!(messages as readonly string[]).includes(text)) continue;
            if (acknowledgment.length === 8) { truncated = true; continue; }
            acknowledgment.push({ cmp: scope.name, scopeSelector: selector, message: text, source: "visible_cmp_live_status" });
          }
        }
      }
    }
    let localCookiebotState: {hasResponse:boolean|null; marketing:boolean|null} | undefined;
    if (monitor?.localTimeline && loadedScript('script[src*="//consent.cookiebot.com/uc.js"]', /^https:\/\/consent\.cookiebot\.com\/uc\.js(?:[?#]|$)/)) {
      const own = (o:unknown, k:string) => o && typeof o === "object" ? Object.getOwnPropertyDescriptor(o,k)?.value : undefined;
      const boolean = (v:unknown) => typeof v === "boolean" ? v : null;
      try {
        const sdk = own(window,"Cookiebot");
        localCookiebotState = { hasResponse:boolean(own(sdk,"hasResponse")),marketing:boolean(own(own(sdk,"consent"),"marketing")) };
      } catch { /* Unreadable descriptors cannot establish state. */ }
    }
    const preference = (navigator as Navigator & { globalPrivacyControl?: unknown }).globalPrivacyControl;
    return { startedUrl, finalUrl: location.href, timeOrigin, finalTimeOrigin: performance.timeOrigin,
      capturedAt: Date.now(), navigatorGpc: typeof preference === "boolean" ? preference : null,
      safePing, present, callbackCount, callbackSucceeded, acknowledgment, hubspotGpcApplied, passiveCmpIdentity, truncated,
      monitor: monitor ? { policy: monitor.policy, callbacks: monitor.callbacks, dropped: monitor.dropped, registered: monitor.listenerRegistered } : null,
      localCookiebotState, localTimeline: monitor?.localTimeline, history: monitor?.history ?? [] };
  };
  const argumentsJson = JSON.stringify({
    scopes: input.semanticOnly ? [] : KNOWN_CMP_REGISTRY.map(cmp => ({ name: cmp.canonicalName, selectors: cmp.domSelectors ?? [] })),
    messages: GPC_STATUS_MESSAGES, monitorKey: input.monitorKey,
    hubspotSelector: HUBSPOT_GPC_SELECTOR, hubspotMessages: HUBSPOT_GPC_MESSAGES,
    trustarcSelector: TRUSTARC_GPC_SELECTOR, trustarcBranch: TRUSTARC_GPC_BRANCH_SELECTOR, trustarcSentence: TRUSTARC_GPC_BRANCH_MESSAGE,
    onetrustSelector: ONETRUST_GPC_NOTIFICATION_SELECTOR, cookiebotSelector: COOKIEBOT_GPC_SELECTOR,
    explicitMessages: EXPLICIT_VISITOR_GPC_MESSAGES,
  });
  // Keep tsx name helpers lexical; never patch the website global to run a probe.
  const sample = await page.evaluate<ReturnType<typeof readback>>(`(() => { const __name = (fn) => fn; return (${readback.toString()})(${argumentsJson}); })()`);
  if (sample.monitor) {
    const { callbacks, dropped, registered } = sample.monitor;
    input.onMonitorFinished?.({ callbacks, dropped, registered });
  }
  const decoded = !sample.present ? { status: "unavailable", state: null, reason: "api_unavailable", diagnosticCodes: ["api_unavailable"] as string[] } :
    sample.callbackCount > 1 ? { status: "invalid", state: null, reason: "duplicate_ping_callback", diagnosticCodes: ["duplicate_ping_callback"] as string[] } :
    sample.callbackCount !== 1 || !sample.callbackSucceeded ? { status: "not_ready", state: null, reason: "synchronous_ping_unavailable", diagnosticCodes: ["cmp_status_not_loaded"] as string[] } : parseGpcGppPing(sample.safePing);
  const usca = decoded.state?.sectionId === 8 ? gpcUscaStateSchema.parse(decoded.state) : null;
  const usnat = decoded.state?.sectionId === 7 ? gpcUsNationalStateSchema.parse(decoded.state) : null;
  const limitationKeys = [];
  const after = input.binding?.documentIdentity();
  const bindingStable = before?.token && before.token === after?.token;
  const sameDocument = sample.startedUrl === sample.finalUrl && sample.timeOrigin === sample.finalTimeOrigin && page.url() === sample.finalUrl;
  if (!bindingStable) limitationKeys.push("semantic_document_identity_unverified");
  if (!sameDocument) limitationKeys.push("document_changed_during_semantic_readback");
  if (sample.truncated) limitationKeys.push("acknowledgment_capture_truncated");
  const local = sample.localTimeline;
  const localTimeline = local && Array.isArray(local.samples) && local.samples.length <= 32
    ? localGpcRequestTimelineSchema.safeParse({
      ...(Array.isArray(local.cookiebot?.samples) && local.cookiebot.samples.length<=12 ? {cookiebot:{
        complete:local.cookiebot.complete,samples:local.cookiebot.samples.map((s:{at?:number;source?:string;state?:unknown}|null)=>({
          atMs:typeof s?.at==="number" ? s.at-input.scanStartedAtMs : null,source:s?.source,state:s?.state
        }))}} : {}),
      complete:local.complete, endedAtMs:local.endedAt - input.scanStartedAtMs,
      samples:local.samples.map((row:{at?:number;source?:string;state?:unknown} | null) => ({
        atMs:typeof row?.at === "number" ? row.at - input.scanStartedAtMs : null,
        source:row?.source, state:row?.state,
      })),
    }) : undefined;
  return gpcOptOutObservationSchema.parse({
    contractVersion: "certscore.gpc-opt-out-observation.prototype.v1", adapterVersion: GPC_OPT_OUT_ADAPTER_VERSION,
    scanId: input.scanId, documentUrlSha256: gpcDocumentHash(sample.finalUrl),
    captureBinding: input.binding && bindingStable ? { captureId: input.binding.captureId,
      documentIdentitySource: after!.source, documentToken: after!.token } : null,
    documentStartedAtMs: Math.max(0, Math.round(sample.timeOrigin - input.scanStartedAtMs)),
    capturedAtMs: Math.max(0, sample.capturedAt - input.scanStartedAtMs), navigatorGpc: sample.navigatorGpc,
    gppStatus: decoded.status, usca, usnat,
    gppDiagnostics: { reason: decoded.reason, callbackCount: sample.callbackCount,
      ...(sample.monitor?.policy === "gpp_listener_ping_data.v1" ? { listenerPolicy: sample.monitor.policy } : {}),
      applicableSections: (sample.safePing?.applicableSections ?? []).filter((x): x is number => typeof x === "number"),
      sectionList: (sample.safePing?.sectionList ?? []).filter((x): x is number => typeof x === "number"),
      diagnosticCodes: decoded.diagnosticCodes,
    },
    acknowledgmentCaptureComplete: !sample.truncated,
    ...(bindingStable && sameDocument && sample.passiveCmpIdentity ? {passiveCmpIdentity: sample.passiveCmpIdentity} : {}),
    stateSha256: (usca ?? usnat) ? createHash("sha256").update(JSON.stringify(usca ?? usnat)).digest("hex") : null,
    ...(localTimeline?.success && bindingStable && sample.timeOrigin === sample.finalTimeOrigin && sample.startedUrl === sample.finalUrl && page.url() === sample.finalUrl && sample.localCookiebotState ?
      {localCookiebotState:sample.localCookiebotState} : {}),
    ...(localTimeline?.success ? {localRequestTimeline:localTimeline.data} : {}),
    stateTransitions: sample.history.map((row: any) => ({ observedAtMs: Math.max(0, row.at - input.scanStartedAtMs),
      status: row.status, state: row.state, stateSha256: row.state ? createHash("sha256").update(JSON.stringify(row.state)).digest("hex") : null,
      diagnosticCodes: row.diagnosticCodes })),
    ...(sample.hubspotGpcApplied ? { hubspotGpcApplied: true } : {}),
    acknowledgment: sample.acknowledgment, limitationKeys,
  });
}
