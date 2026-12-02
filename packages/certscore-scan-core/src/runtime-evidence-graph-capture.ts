import {extractRuntimeScriptFacts} from "@certscore/vendor-resolver/runtime-script-facts";
import {storageReadTraceSchema,type StorageReadTrace,type RuntimeScriptEvidence} from "@certscore/contracts";
import { randomBytes } from "node:crypto";
import type { CDPSession, Page } from "playwright";
import type { NetworkEvent, RuntimeEvidenceGraph, RuntimeGraphVerificationDiagnostic } from "@certscore/contracts";
import {readPrebidIdentity, redditScriptOrigin} from "./gpc-identity.js";
import {identityNames, redditUuidCookieName, type GpcIdentityVisit} from "@certscore/contracts";
import { graphIdentity, RuntimeEvidenceGraphBuilder } from "./runtime-evidence-graph.js";
import {isRedditPixelScript, redditPixelScriptByteLimit, reviewRedditPixelScript} from "./reddit-uuid-trace.js";

export type RuntimeGraphCaptureInput = {
  scanId: string; captureId: string; scenario: RuntimeEvidenceGraph["scenario"];
  mode: RuntimeEvidenceGraph["mode"]; startedAt: string;
  localGpcIdentity?: boolean | import("./local-gpc-identity-scan.js").LocalGpcIdentityScan;
};
type Wire = { send(method: string, params?: Record<string, unknown>): Promise<any> };
const EVENTS = [
  "Page.frameNavigated", "Runtime.executionContextCreated", "Runtime.executionContextDestroyed", "Runtime.executionContextsCleared",
  "Network.requestWillBeSent", "Network.requestWillBeSentExtraInfo", "Network.responseReceived", "Network.responseReceivedExtraInfo",
  "Network.loadingFailed", "Network.loadingFinished", "Network.webSocketCreated", "Network.webSocketFrameSent", "Network.webSocketFrameReceived", "Network.webTransportCreated",
] as const;

/** Optional inventory evidence must never invalidate a lane's existing facts. */
export function finishOptionalRuntimeGraph(
  capture: { finish(reason?: string): RuntimeEvidenceGraph | undefined } | undefined,
  scenario: RuntimeEvidenceGraph["scenario"], reason?: string,
): { runtimeEvidenceGraph?: RuntimeEvidenceGraph; runtimeEvidenceGraphDiagnostics?: RuntimeGraphVerificationDiagnostic[] } {
  if (!capture) return {};
  try {
    const graph = capture.finish(reason);
    if (graph) return { runtimeEvidenceGraph: graph };
  } catch { /* Retain only a typed diagnostic, never raw exceptions or invented evidence. */ }
  return { runtimeEvidenceGraphDiagnostics: [{ scenario, reason: "unavailable" }] };
}

/** Additive passive capture only: no requests, interception, target pausing, cache changes or extended observation window. */
export async function installRuntimeGraphCapture(page: Page, input: RuntimeGraphCaptureInput) {
  const started = performance.now();
  const builder = new RuntimeEvidenceGraphBuilder({ scanId: input.scanId, captureId: input.captureId,
    scenario: input.scenario, mode: input.mode, startedAt: input.startedAt,
    browserVersion: page.context().browser()?.version().slice(0, 100) ?? "unknown" }, input.localGpcIdentity || undefined);
  const reviewedNames = builder.identity ? [...identityNames] : [];
  const redditCookieName = builder.identity?.scanScoped ? redditUuidCookieName : undefined;
  const redditCallerPrefix = builder.identity?.scanScoped ? redditScriptOrigin + "/" : undefined;
  const wideCoverage = builder.identity?.wideCoverage ?? false;
  let identityVisit: GpcIdentityVisit | undefined;
  const nonce = randomBytes(24).toString("hex");
  const binding = `__certscore_graph_${randomBytes(8).toString("hex")}`;
  // Keep the native read wrapper identical across paired sessions; only baseline
  // observations are retained. GPC interpretation/scoring is unchanged.
  // tsx fixture runs preserve function names with this inert helper; tsc production output does not need it.
  const source = `(() => { const __name = (fn) => fn; return (${installPageProbe.toString()})(${JSON.stringify({ binding, nonce, traceStorageReads: true, reviewedNames, wideCoverage, redditCookieName, redditCallerPrefix })}); })()`;
  const tasks = new Set<Promise<unknown>>();
  const children = new Map<string, Wire>();
  const contexts = new Map<string, { session: string; wire: Wire; contextId: number }>();
  const pending = new Map<string, { resolve(value: unknown): void; reject(error: Error): void }>();
  const scriptEvidence: RuntimeScriptEvidence[] = [];
  const storageReads:StorageReadTrace["observations"]=[];
  let readLimitReached=false;
  let finalizedReads:StorageReadTrace|undefined;
  const sourceResponses = new Map<string, {url:string;documentUrl:string;loaderId:string;frameId:string;type:string}>();
  let sourceReads=0, sourceBytes=0;
  let redditPixelResponseId: string | undefined;
  let redditMainFrameId: string | undefined;
  const sourceUrl=(value:string)=>{try{const u=new URL(value);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return;u.search="";u.hash="";return u.toString().length<=600?u.toString():undefined;}catch{return;}};
  const cleanups: Array<() => void> = [];
  let root: CDPSession | undefined;
  let commandId = 0;
  let frozen = false;
  let setupMs = 0;
  let setupExpired = false;
  let final: RuntimeEvidenceGraph | undefined;
  const track = (task: Promise<unknown>) => {
    const tracked = task.catch(() => { builder.limit("target_capture_unavailable"); }).finally(() => tasks.delete(tracked));
    tasks.add(tracked); return tracked;
  };
  const guard = (fn: () => void) => {
    if (frozen) return;
    try { fn(); } catch { builder.limit("protocol_event_invalid"); }
  };

  const receive = (session: string, wire: Wire, method: string, params: any) => guard(() => {
    if (method === "Runtime.bindingCalled") {
      if (params.name !== binding || typeof params.payload !== "string" || params.payload.length > 8192) return;
      const value = JSON.parse(params.payload);
      if (value?.nonce !== nonce) { builder.limit("untrusted_probe_rejected"); return; }
      if(value.operation === "storage_read" || value.operation === "storage_read_limit"){
        if(input.scenario!=="pre_consent"||session!=="main")return;
        if(value.operation === "storage_read_limit"){readLimitReached=true;return;}
        const document=builder.documentBinding(session,params.executionContextId);
        const callerUrl=sourceUrl(value.caller?.url);
        if(!document||!callerUrl)return;
        const candidate={id:`storage-read-${storageReads.length+1}`,...document,storageType:value.storageType,name:value.name,callerUrl,line:value.caller?.line,column:value.caller?.column,outcome:value.success === true?"returned":"threw",valueState:value.valueState,count:1};
        const parsed=storageReadTraceSchema.shape.observations.element.safeParse(candidate);if(!parsed.success)return;
        const same=storageReads.find(row=>row.documentId===parsed.data.documentId&&row.frameId===parsed.data.frameId&&row.storageType===parsed.data.storageType&&row.name===parsed.data.name&&row.callerUrl===callerUrl&&row.line===parsed.data.line&&row.column===parsed.data.column&&row.outcome===parsed.data.outcome&&row.valueState===parsed.data.valueState);
        if(same){same.count=Math.min(64,same.count+1);return;}
        if(storageReads.length>=32){readLimitReached=true;return;}
        storageReads.push(parsed.data);return;
      }
      builder.probe(session, params.executionContextId, value);
    } else if (method === "Target.attachedToTarget") {
      const childId = String(params.sessionId);
      if (children.size >= 32) { builder.limit("target_limit"); return; }
      const child: Wire = {
        send: (method, params) => {
          if (frozen || pending.size >= 128) return Promise.reject(new Error("graph_capture_closed_or_bounded"));
          const id = ++commandId;
          return new Promise((resolve, reject) => {
            pending.set(`${childId}:${id}`, { resolve, reject });
            void wire.send("Target.sendMessageToTarget", { sessionId: childId, message: JSON.stringify({ id, method, params }) }).catch(() => {
              pending.delete(`${childId}:${id}`); reject(new Error("graph_target_command_failed"));
            });
          });
        },
      };
      children.set(childId, child);
      builder.target(childId, String(params.targetInfo?.type ?? "unknown"), String(params.targetInfo?.url ?? ""));
      // Targets are never paused. Early worker activity may precede attachment, explicitly limited.
      builder.capability("related_targets", "partial"); builder.limit("related_target_early_activity_not_guaranteed");
      track(enable(childId, child, params.targetInfo?.type === "iframe"));
    } else if (method === "Target.receivedMessageFromTarget") {
      if (typeof params.message !== "string") return;
      const message = JSON.parse(params.message); const childId = String(params.sessionId);
      if (typeof message.id === "number") {
        const key = `${childId}:${message.id}`; const waiter = pending.get(key);
        pending.delete(key);
        if (message.error) waiter?.reject(new Error("graph_target_protocol_error")); else waiter?.resolve(message.result);
      } else {
        const child = children.get(childId);
        if (child) receive(childId, child, String(message.method), message.params ?? {});
      }
    } else if (method === "Target.detachedFromTarget") {
      const childId = String(params.sessionId); children.delete(childId);
      for (const key of contexts.keys()) if (key.startsWith(`${childId}:`)) contexts.delete(key);
      for (const [key, waiter] of pending) if (key.startsWith(`${childId}:`)) { pending.delete(key); waiter.reject(new Error("graph_target_detached")); }
      builder.handle(childId, "Runtime.executionContextsCleared", {});
    } else if ((EVENTS as readonly string[]).includes(method)) {
      if (method === "Runtime.executionContextCreated" && params.context?.auxData?.isDefault === true && contexts.size < 32)
        contexts.set(`${session}:${params.context.id}`, { session, wire, contextId: params.context.id });
      if (method === "Runtime.executionContextDestroyed") contexts.delete(`${session}:${params.executionContextId}`);
      if (method === "Runtime.executionContextsCleared") for (const key of contexts.keys()) if (key.startsWith(`${session}:`)) contexts.delete(key);
      builder.handle(session, method, params);
      if (session === "main" && builder.identity?.scanScoped && method === "Page.frameNavigated" &&
          !params.frame?.parentId && typeof params.frame?.id === "string")
        redditMainFrameId = params.frame.id;
      if (session === "main" && builder.identity?.scanScoped && method === "Network.responseReceived" &&
          !redditPixelResponseId && redditMainFrameId && params.frameId === redditMainFrameId &&
          params.type === "Script" && params.response?.status === 200 &&
          !params.response.fromServiceWorker && isRedditPixelScript(params.response.url) &&
          typeof params.requestId === "string") {
        redditPixelResponseId = params.requestId;
      }
      // Capture already-loaded source only in the baseline main session. No fetch,
      // extra browser pass, terminal wait or late mutation is permitted.
      if(session === "main" && input.scenario === "pre_consent" && method === "Network.responseReceived" && sourceResponses.size<12){
        const url=sourceUrl(params.response?.url),documentUrl=sourceUrl(params.type === "Document"?params.response?.url:page.url());
        if(url&&documentUrl&&["Document","Script"].includes(params.type)&&new URL(url).origin === new URL(documentUrl).origin&&params.loaderId&&params.frameId)
          sourceResponses.set(params.requestId,{url,documentUrl,loaderId:params.loaderId,frameId:params.frameId,type:params.type});
      }
      if(session === "main" && method === "Network.loadingFinished"){
        if (redditPixelResponseId && params.requestId === redditPixelResponseId &&
            Number(params.encodedDataLength) <= redditPixelScriptByteLimit) {
          const id = graphIdentity(session, "request", redditPixelResponseId, 0);
          // Read the browser's buffered response opportunistically. Finalization never joins this task.
          track(wire.send("Network.getResponseBody", {requestId: redditPixelResponseId}).then(result => {
            if (frozen || typeof result.body !== "string" || result.body.length > Math.ceil(redditPixelScriptByteLimit * 4 / 3) + 4) return;
            const review = reviewRedditPixelScript(Buffer.from(result.body, result.base64Encoded ? "base64" : "utf8"));
            if (review) builder.identity?.observeRedditPixelSource(id, review);
          }).catch(() => undefined));
        }
        const row=sourceResponses.get(params.requestId);sourceResponses.delete(params.requestId);
        if(row&&sourceReads<3&&sourceBytes<2_097_152&&Number(params.encodedDataLength)>0&&Number(params.encodedDataLength)<=1_048_576){
          sourceReads++;
          track(wire.send("Network.getResponseBody",{requestId:params.requestId}).then(result=>{
            if(frozen||typeof result.body!=="string"||result.body.length>1_400_000)return;
            const bytes=Buffer.from(result.body,result.base64Encoded?"base64":"utf8");
            if(bytes.length>1_048_576||sourceBytes+bytes.length>2_097_152)return;sourceBytes+=bytes.length;
            const source=bytes.toString("utf8");
            const sources=row.type === "Script"?[source]:Array.from(source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)).filter(match=>! /\bsrc\s*=/i.test(match[1]!) && ! /\btype\s*=\s*["'](?:application\/ld\+json|application\/json)/i.test(match[1]!)).slice(0,8).map(match=>match[2]!).filter(text=>text.length<=32_768);
            for(const text of sources){
              if(frozen||scriptEvidence.length>=8)return;
              const packet=extractRuntimeScriptFacts(text,{scanId:input.scanId,scenario:"pre_consent",documentUrl:row.documentUrl,documentId:row.loaderId,frameId:row.frameId,scriptUrl:row.url,sourceKind:row.type === "Script"?"loaded_script":"inline_script"});
              if(packet)scriptEvidence.push(packet);
            }
          }).catch(()=>undefined));
        }
      }
    }
  });

  async function enable(session: string, wire: Wire, documentTarget: boolean) {
    const baselineSource = session === "main" && input.scenario === "pre_consent";
    const redditSource = session === "main" && builder.identity?.scanScoped;
    await Promise.all([
      wire.send("Network.enable", { maxTotalBufferSize: baselineSource ? 2_097_152 : redditSource ? 262_144 : 0,
        maxResourceBufferSize: baselineSource ? 1_048_576 : redditSource ? redditPixelScriptByteLimit : 0,
        maxPostDataSize: session === "main" && builder.identity ? 32_768 : 0 }),
      wire.send("Runtime.enable"),
      // No Debugger.enable or deep asynchronous stack recording; Network initiators supply bounded stacks.
      wire.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: false }).catch(() => builder.limit("related_target_attachment_unavailable")),
      ...(documentTarget ? [wire.send("Page.enable"), wire.send("Runtime.addBinding", { name: binding })] : []),
    ]);
    if (documentTarget && !frozen && !setupExpired) {
      await wire.send("Page.addScriptToEvaluateOnNewDocument", { source });
      if (session !== "main") builder.limit("oopif_probe_may_start_late");
    }
  }

  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const setup = (async () => {
    root = await page.context().newCDPSession(page);
    if (setupExpired) { void root.detach().catch(() => undefined); return; }
    const wire: Wire = { send: (method, params) => root!.send(method as any, params as any) };
    for (const method of [...EVENTS, "Runtime.bindingCalled", "Target.attachedToTarget", "Target.receivedMessageFromTarget", "Target.detachedFromTarget"]) {
      const listener = (params: unknown) => receive("main", wire, method, params);
      root.on(method as any, listener); cleanups.push(() => root?.off(method as any, listener));
    }
    await enable("main", wire, true);
    builder.capability("network_identity", "observed"); builder.capability("network_cookie_outcomes", "supported");
    builder.capability("related_targets", "partial"); builder.limit("unrelated_service_worker_targets_not_attached");
    })();
    try {
      await Promise.race([setup, new Promise<never>((_, reject) => { timer = setTimeout(() => { setupExpired = true; reject(new Error("graph_setup_budget")); }, 250); })]);
    } finally { if (timer) clearTimeout(timer); }
  } catch {
    setupExpired = true;
    for (const cleanup of cleanups) cleanup();
    void root?.detach().catch(() => undefined);
    builder.capability("network_identity", "unavailable"); builder.limit("graph_setup_unavailable");
  }
  setupMs = performance.now() - started;

  return {
    scriptEvidence: () => scriptEvidence.slice(),
    storageReadTrace: () => finalizedReads,
    identityVisit: () => identityVisit,
    observeRedditPostUuid: (tokenId: string, value: string) => builder.identity?.observeRedditPostUuid(tokenId, value),
    confirmAction: (at: number) => builder.confirmAction(at),
    dispatchAction: (atEpochMs?: number) => builder.dispatchAction(atEpochMs),
    /** Reuse raw in-memory browser snapshots already captured by the owning lane. */
    cookies: (cookies: unknown[]) => guard(() => builder.snapshot(cookies.map((raw) => {
      if (!raw || typeof raw !== "object") return raw;
      const row = raw as Record<string, unknown>;
      // Playwright exposes the partition's top-level site string, but not always its ancestor bit.
      return typeof row.partitionKey === "string" ? { ...row, partitionKey: { topLevelSite: row.partitionKey } } : row;
    }))),
    /** Runs during the existing capture window, never as a late report-enrichment task. */
    snapshotStorage: (checkpoint?: {loader?:string;settled:boolean}) => track(Promise.all([...contexts.values()].map(async ({ session, wire, contextId }) => {
      try {
        // Return bounded metadata over CDP. Never give the page a second opportunity to intercept the probe nonce.
        const bound = builder.identity && checkpoint?.loader && session === "main" ? builder.documentBinding(session,contextId) : undefined;
        const main = !!bound && bound.documentId === checkpoint?.loader;
        if (main && builder.identity) {
          builder.identity.bind(graphIdentity(session,"document",bound.frameId,bound.documentId),bound.documentUrl,
            Math.max(0,Date.now()-Date.parse(input.startedAt)),checkpoint!.settled);
          // Run alongside the existing snapshot. Never join this optional read or extend graph finalization.
          void wire.send("Runtime.evaluate",{expression:`(() => { const __name = (fn) => fn; return (${readPrebidIdentity.toString()})(${wideCoverage}); })()`,contextId,returnByValue:true,timeout:50})
            .then(r=>{if(!frozen && !r.exceptionDetails && builder.documentBinding(session,contextId)?.documentId===bound.documentId)
              builder.identity?.readback(r.result.value);}).catch(()=>{});
        }
        const result = await wire.send("Runtime.evaluate", { expression: `(() => { const __name = (fn) => fn; return (${snapshotPageStorage.toString()})(${JSON.stringify(main?reviewedNames:[])},${main && wideCoverage}); })()`, contextId, returnByValue: true, awaitPromise: true, timeout: 100 });
        if (result.exceptionDetails || !Array.isArray(result.result?.value)) { builder.limit("storage_snapshot_unavailable"); return; }
        for (const row of result.result.value.slice(0, 320)) guard(() => builder.probe(session, contextId, row));
      } catch { builder.limit("storage_snapshot_unavailable"); }
    }))),
    finish: (reason?: string, networkEvents?: readonly NetworkEvent[]): RuntimeEvidenceGraph | undefined => {
      if (frozen) return final;
      frozen = true;
      if(input.scenario === "pre_consent")finalizedReads=storageReadTraceSchema.parse({contractVersion:"certscore.storage-read-trace.v1",scanId:input.scanId,captureId:input.captureId,scenario:"pre_consent",limitReached:readLimitReached,observations:storageReads});
      try {
        if (reason) builder.limit(reason);
        try {
          final = builder.finish({ setupMs, pendingTasks: tasks.size });
          try { identityVisit = builder.identity?.finish(final, networkEvents); } catch { /* Optional observations cannot invalidate the graph. */ }
        } catch {
          const limited = new RuntimeEvidenceGraphBuilder(builder.input);
          limited.capability("network_identity", "unavailable"); limited.limit("graph_integrity_validation_failed");
          final = limited.finish({ setupMs });
        }
      } catch { /* Even fallback failure is isolated from canonical evidence and cleanup. */
      } finally {
        for (const cleanup of cleanups) { try { cleanup(); } catch { /* Continue releasing this observer. */ } }
        for (const waiter of pending.values()) waiter.reject(new Error("graph_capture_finalized"));
        pending.clear(); children.clear(); contexts.clear();
        // Detach this observer only. Never close a lane's browser or another observer's session.
        try { void root?.detach().catch(() => undefined); } catch { /* Lane still owns browser cleanup. */ }
      }
      return final;
    },
  };
}

/** Serializes into the page: only data primitives are inspected, native coercions are never repeated. */
function installPageProbe({ binding, nonce, traceStorageReads, reviewedNames, wideCoverage, redditCookieName, redditCallerPrefix }: { binding: string; nonce: string; traceStorageReads:boolean; reviewedNames:string[]; wideCoverage: boolean; redditCookieName?: string; redditCallerPrefix?: string }) {
  const root = globalThis as any;
  const sink = root[binding];
  if (typeof sink !== "function") return;
  const stringify = JSON.stringify;
  const nativeApply = Reflect.apply;
  const NativeError = Error;
  const NativeString = String;
  const NativeNumber = Number;
  const ownDescriptor = Object.getOwnPropertyDescriptor;
  const create = Object.create;
  const keys = Object.keys;
  const setPrototypeOf = Object.setPrototypeOf;
  const isArray = Array.isArray;
  const includes = Array.prototype.includes;
  const reviewed = (name: unknown) => reviewedNames.length > 0 && nativeApply(includes,reviewedNames,[name]);
  const broadValues = wideCoverage && root.top === root;
  const candidate = (name: unknown, value: unknown, redditCookie = false): value is string => typeof value === "string" &&
    value.length >= 16 && value.length <= 1024 && (broadValues || reviewed(name) || redditCookie);
  const nativeSlice = String.prototype.slice;
  const nativeIndexOf = String.prototype.indexOf;
  const nativeTrim = String.prototype.trim;
  const nativeLower = String.prototype.toLowerCase;
  const nativeExec = RegExp.prototype.exec;
  const slice = (value: string, start: number, end?: number): string => nativeApply(nativeSlice, value, [start, end]);
  const indexOf = (value: string, search: string, start = 0): number => nativeApply(nativeIndexOf, value, [search, start]);
  const trim = (value: string): string => nativeApply(nativeTrim, value, []);
  let localStorageObject: unknown, sessionStorageObject: unknown;
  try { localStorageObject = root.localStorage; sessionStorageObject = root.sessionStorage; } catch { /* Restricted frame. */ }
  // JSON.stringify normally invokes inherited toJSON hooks. The nonce must never reach page hooks.
  const inert = (value: any, depth = 0): any => {
    if (value === null || typeof value !== "object") return value;
    if (depth > 4) return undefined;
    if (isArray(value)) {
      const result: any[] = []; setPrototypeOf(result, null);
      for (let index = 0; index < value.length && index < 16; index++) result[index] = inert(value[index], depth + 1);
      return result;
    }
    const result = create(null); const names = keys(value);
    for (let index = 0; index < names.length && index < 24; index++) {
      const name = names[index]!;
      if (name !== "toJSON") result[name] = inert(value[name], depth + 1);
    }
    return result;
  };
  let count = 0;
  let readAttempts=0,readEmissions=0;
  let readCaller:{url:string;line:number;column:number}|undefined;
  const emitRead=(row:Record<string,unknown>)=>{
    try{if(readEmissions++<65)sink(stringify(inert({...row,nonce})));}catch{/* Preserve native behavior. */}
  };
  const emit = (row: Record<string, unknown>) => {
    try {
      if (++count > 200) { if (count === 201) sink(stringify(inert({ nonce, operation: "overflow" }))); return; }
      sink(stringify(inert({ ...row, nonce })));
    } catch { /* Page behavior unaffected. */ }
  };
  const stack = () => {
    readCaller=undefined;
    if (ownDescriptor(NativeError, "prepareStackTrace")) { emit({ operation: "stack_unavailable" }); return []; }
    try {
      const text = NativeString(new NativeError().stack ?? ""); const urls: string[] = [];
      let start = 0;
      for (let line = 0; line < 14 && start < text.length; line++) {
        const end = indexOf(text, "\n", start); const segment = slice(text, start, end < 0 ? text.length : end);
        if (line >= 2) { const match = nativeApply(nativeExec, /(https?:\/\/[^\s)]+):(\d+):(\d+)/, [segment]); if (match?.[1]) {urls[urls.length] = match[1];if(!readCaller)readCaller={url:match[1],line:NativeNumber(match[2]),column:NativeNumber(match[3])};} }
        if (end < 0) break; start = end + 1;
      }
      return urls;
    } catch { return []; }
  };
  const cookieMetadata = (value: unknown) => {
    try {
    if (typeof value !== "string") return {};
    const firstSemicolon = indexOf(value, ";"); const pair = slice(value, 0, firstSemicolon < 0 ? value.length : firstSemicolon); const eq = indexOf(pair, "=");
    const rawName = eq < 0 ? "unknown" : trim(slice(pair, 0, eq));
    const name = rawName.length > 240 ? "_redacted_" : rawName;
    let cookieLine = `${name}=;`; let start = firstSemicolon < 0 ? value.length : firstSemicolon + 1;
    if (value.length > 8192) return { name }; // Never parse an unbounded header or invent a truncated scope.
    while (start < value.length) {
      const end = indexOf(value, ";", start); const part = trim(slice(value, start, end < 0 ? value.length : end));
      const separator = indexOf(part, "="); const key = nativeApply(nativeLower, slice(part, 0, separator < 0 ? part.length : separator), []);
      if (key === "domain" || key === "path" || key === "secure" || key === "httponly" || key === "samesite" || key === "expires" || key === "max-age" || key === "partitioned") {
        if (part.length > 240 || cookieLine.length + part.length + 1 > 1000) return { name };
        cookieLine += `${part};`;
      }
      if (end < 0) break; start = end + 1;
    }
    const identityValue = eq < 0 ? undefined : slice(pair,eq+1);
    return { name, cookieLine, ...(candidate(name,identityValue,name === redditCookieName && root.top === root)
      ? {identityValue} : {}) };
    } catch { return {}; }
  };
  let installed = false;
  let cookieStoreInstalled = false;
  try {
    const descriptor = ownDescriptor(Document.prototype, "cookie");
    if (descriptor?.set && descriptor.configurable) {
      const setter = descriptor.set;
      Object.defineProperty(Document.prototype, "cookie", { ...descriptor, set: function(value: unknown) {
        if (count >= 200) { emit({ operation: "overflow" }); return nativeApply(setter, this, [value]); }
        const caller = stack();
        try {
          const result = nativeApply(setter, this, [value]);
          emit({ operation: "js_set", ...cookieMetadata(value), success: true, stack: caller }); return result;
        } catch (error) { emit({ operation: "js_set", ...cookieMetadata(value), success: false, stack: caller }); throw error; }
      } });
    }
    if(traceStorageReads&&root.top===root){
      const descriptor=ownDescriptor(Storage.prototype,"getItem");
      if(descriptor?.configurable&&typeof descriptor.value === "function"){
        const original=descriptor.value;
        Object.defineProperty(Storage.prototype,"getItem",{...descriptor,value:function(...args:unknown[]){
          if(readAttempts++>=64){if(readAttempts===65)emitRead({operation:"storage_read_limit"});return nativeApply(original,this,args);}
          stack();const caller=readCaller;
          const storageType=this === localStorageObject?"localStorage":this === sessionStorageObject?"sessionStorage":undefined;
          const name=typeof args[0] === "string"&&args[0].length<=240?args[0]:undefined;
          try{
            const result=nativeApply(original,this,args);
            if(caller&&storageType&&name)emitRead({operation:"storage_read",storageType,name,caller,success:true,valueState:result===null?"absent":result === ""?"empty":typeof result === "string"?"nonempty":"unknown"});
            return result;
          }catch(error){if(caller&&storageType&&name)emitRead({operation:"storage_read",storageType,name,caller,success:false,valueState:"unknown"});throw error;}
        }});
      }
    }
    for (const operation of ["setItem", "removeItem", "clear"] as const) {
      const descriptor = ownDescriptor(Storage.prototype, operation);
      if (!descriptor || typeof descriptor.value !== "function" || !descriptor.configurable) continue;
      const original = descriptor.value;
      Object.defineProperty(Storage.prototype, operation, { ...descriptor, value: function(...args: unknown[]) {
        if (count >= 200) { emit({ operation: "overflow" }); return nativeApply(original, this, args); }
        const caller = stack();
        let storageType: string | undefined;
        storageType = this === localStorageObject ? "localStorage" : this === sessionStorageObject ? "sessionStorage" : undefined;
        let name = "unknown";
        try { if (typeof args[0] === "string") name = args[0].length > 240 ? "_redacted_" : args[0]; } catch { /* Metadata must not affect native behavior. */ }
        const value = args[1];
        const redditWrite = redditCallerPrefix && root.top === root && operation === "setItem" && storageType === "sessionStorage" &&
          caller[0] && indexOf(caller[0], redditCallerPrefix) === 0 && typeof value === "string" && value.length <= 1024;
        const metadata = { operation, storageType, name, ...(redditWrite || candidate(name,value) ? {identityValue:value} : {}),
          valueSize: typeof value === "string" ? value.length : undefined, stack: caller };
        try { const result = nativeApply(original, this, args); emit({ ...metadata, success: true }); return result; }
        catch (error) { emit({ ...metadata, success: false }); throw error; }
      } });
    }
    if (root.cookieStore) {
      const prototype = Object.getPrototypeOf(root.cookieStore);
      const descriptor = ownDescriptor(prototype, "set");
      if (descriptor?.configurable && typeof descriptor.value === "function") {
        const original = descriptor.value;
        Object.defineProperty(prototype, "set", { ...descriptor, value: function(...args: unknown[]) {
          if (count >= 200) { emit({ operation: "overflow" }); return nativeApply(original, this, args); }
          const caller = stack();
          let metadata: Record<string, unknown> = {};
          if (typeof args[0] === "string" && typeof args[1] === "string") {
            metadata = cookieMetadata(`${args[0]}=; Path=/`);
            if (broadValues && candidate(args[0], args[1])) metadata.identityValue = args[1];
          }
          // Dictionary overloads may be Proxies. Even descriptor reads can execute traps;
          // leave their identity unresolved rather than add observable property accesses.
          try {
            const result = nativeApply(original, this, args);
            // Do not attach a rejection handler: that would change unhandledrejection behavior.
            // A returned promise is a call outcome, not confirmation that storage succeeded.
            emit({ operation: "cookie_store_set", ...metadata, success: true, stack: caller });
            return result;
          } catch (error) { emit({ operation: "cookie_store_set", ...metadata, success: false, stack: caller }); throw error; }
        } });
        cookieStoreInstalled = true;
      }
    }
    installed = true;
  } catch { /* Unsupported probes remain coverage limitations. */ }
  emit({ operation: "coverage", installed, cookieStoreInstalled });
}

async function snapshotPageStorage(reviewedNames: string[], wideCoverage: boolean) {
  const root = globalThis as any;
  const rows: Record<string, unknown>[] = [];
  const send = (row: Record<string, unknown>) => { if (rows.length < 320) rows.push(row); };
  for (const storageType of ["localStorage", "sessionStorage"]) {
    try {
      const storage = root[storageType] as Storage;
      for (let i = 0; i < Math.min(storage.length, 100); i++) {
        const name = storage.key(i); if (name === null) continue;
        const value = storage.getItem(name);
        send({ operation: "snapshot", storageType, name: name.length > 240 ? "_redacted_" : name, valueSize:value?.length,
          ...((wideCoverage || reviewedNames.includes(name)) && value && value.length >= 16 && value.length<=1024 ? {identityValue:value} : {}), success: true });
      }
      if (storage.length > 100) send({ operation: "overflow" });
    } catch { send({ operation: "coverage", installed: false }); }
  }
  // Metadata only. No database opening or enumeration of records/cache response bodies.
  await Promise.allSettled([root.indexedDB?.databases?.().then((databases: Array<{ name?: string }>) => {
    for (const database of databases.slice(0, 50)) send({ operation: "database_metadata", storageType: "indexedDB", name: database.name && database.name.length > 240 ? "_redacted_" : database.name, success: true });
  }), root.caches?.keys?.().then((keys: string[]) => {
    for (const name of keys.slice(0, 50)) send({ operation: "cache_metadata", storageType: "cacheStorage", name: name.length > 240 ? "_redacted_" : name, success: true });
  })]);
  return rows;
}
