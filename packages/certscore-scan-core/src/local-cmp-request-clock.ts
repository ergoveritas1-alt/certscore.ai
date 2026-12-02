import type { NetworkEvent } from "@certscore/contracts";
import { graphIdentity } from "./runtime-evidence-graph.js";

type Start = NonNullable<NetworkEvent["localCmpRequestStart"]>;
/** CDP and Playwright can deliver in either order. Keep only bounded native identities
 * and timings. A Playwright callback timestamp is not a browser request start. */
export function localCmpRequestClock(scanStartMs: number) {
  const hops = new Map<string, number>();
  const starts = new Map<string, Start>();
  const consumers = new Map<string, NetworkEvent>();
  const ambiguous = new Set<string>();
  const frames = new Map<string,{parentId?:string; loaderId:string}>();
  const children = new Map<string,{clock:Start; signature:string}>();
  const receivers = new Map<string,{event:NetworkEvent; signature:string}>();
  function forget(id:string) {
    if (!frames.delete(id)) return;
    for (const [child,frame] of frames) if (frame.parentId === id) forget(child);
  }
  function join(key:string) {
    const start=children.get(key), receiver=receivers.get(key);
    if (start && receiver && !ambiguous.has(key) && receiver.signature===start.signature) receiver.event.localPublisherClock=start.clock;
  }
  return {
    navigate(frame:{id:string; parentId?:string; loaderId:string}) {
      forget(frame.id);
      if (frames.size < 128 && frame.loaderId) frames.set(frame.id,{parentId:frame.parentId,loaderId:frame.loaderId});
    },
    detach:forget,
    bindChild(event:NetworkEvent, id:string, url:string) {
      if (!id || receivers.size>=5000 || ambiguous.has(id)) return;
      const previous=receivers.get(id);
      if (previous) { delete previous.event.localPublisherClock; ambiguous.add(id); return; }
      receivers.set(id,{event,signature:graphIdentity("child-wire",event.method,url)});
      join(id);
    },
    onStart(event: {requestId:string; frameId?:string; loaderId:string; wallTime:number; redirectResponse?:unknown; request?:{method:string;url:string}}, mainFrame: string) {
      if (event.frameId && event.frameId !== mainFrame) {
        const id=event.requestId, child=frames.get(event.frameId), parent=frames.get(mainFrame);
        if (children.has(id) || event.redirectResponse) {
          if (ambiguous.size < 5000) ambiguous.add(id);
          children.delete(id);
          const receiver=receivers.get(id);
          if (receiver) delete receiver.event.localPublisherClock;
          return;
        }
        if (!id || !event.request || !child || !parent || child.loaderId !== event.loaderId || children.size >= 5000 || ambiguous.has(id)) return;
        let ancestor=child.parentId;
        for (let depth=0;ancestor && ancestor!==mainFrame && depth<16;depth++) ancestor=frames.get(ancestor)?.parentId;
        const atMs=Math.floor(event.wallTime*1000)-scanStartMs;
        if (ancestor===mainFrame && Number.isSafeInteger(atMs) && atMs>=0) {
          children.set(id,{clock:{atMs,loaderRef:graphIdentity("cmp-loader",parent.loaderId)},signature:graphIdentity("child-wire",event.request.method,event.request.url)});
          join(id);
        }
        return;
      }
      if (event.frameId !== mainFrame || !event.loaderId || !event.requestId || starts.size >= 5000) return;
      const previous = hops.get(event.requestId);
      const hop = previous === undefined ? (event.redirectResponse ? -1 : 0) : previous >= 0 && event.redirectResponse ? previous + 1 : -1;
      if (hop < 0 && previous !== undefined) {
        for (let i=0;i<=Math.min(previous,23);i++) {
          const key=graphIdentity("main","request",event.requestId,i);
          ambiguous.add(key);
          const consumer=consumers.get(key);
          if (consumer) delete consumer.localCmpRequestStart;
        }
      }
      if (hops.size >= 5000 && previous === undefined) return;
      hops.set(event.requestId,hop);
      const atMs = Math.floor(event.wallTime * 1000) - scanStartMs;
      if (hop < 0 || hop >= 24 || !Number.isSafeInteger(atMs) || atMs < 0) return;
      const key = graphIdentity("main","request",event.requestId,hop);
      const start = {atMs, loaderRef:graphIdentity("cmp-loader",event.loaderId)};
      starts.set(key,start);
      const consumer = consumers.get(key);
      if (consumer && !ambiguous.has(key)) consumer.localCmpRequestStart=start;
    },
    bind(event: NetworkEvent) {
      const key=event.sharedRequestId;
      if (!key || consumers.size >= 5000 || ambiguous.has(key)) return;
      const previous=consumers.get(key);
      if (previous) { delete previous.localCmpRequestStart; ambiguous.add(key); return; }
      consumers.set(key,event);
      const start=starts.get(key);
      if (start) event.localCmpRequestStart=start;
    },
  };
}
