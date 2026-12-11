import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import { guardedPublicFetch } from "./public-network-guard.js";
import { getCrawlerUserAgent } from "@website-signal-risk-scanner/shared";

const decompress = new Map([
  ["br", brotliDecompressSync],
  ["deflate", inflateSync],
  ["gzip", gunzipSync],
  ["x-gzip", gunzipSync],
]);

export async function readFullSiteDiscoveryDocument(
  url: string,
  maxBytes: number,
  signal: AbortSignal,
  routeFetch?: typeof fetch,
) {
  const response = await guardedPublicFetch(url, {
    headers: { "User-Agent": getCrawlerUserAgent() },
    signal,
  }, {
    maxRedirects: 0,
    returnRedirectResponse: true,
    ...(routeFetch ? { fetchImpl: routeFetch, env: { CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" } } : {}),
  });
  if (response.status >= 300) {
    await response.body?.cancel();
    const retryAfter = response.headers.get("retry-after");
    return { status: response.status, body: Buffer.alloc(0), retryAfter: retryAfter?.slice(0, 256) ?? null };
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  if (reader) {
    const cancel = () => { void reader.cancel(signal.reason).catch(() => {}); };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      signal.throwIfAborted();
      for (;;) {
        const { value, done } = await reader.read();
        signal.throwIfAborted();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) throw new Error("discovery_byte_limit");
        chunks.push(value);
      }
    } finally {
      signal.removeEventListener("abort", cancel);
      void reader.cancel().catch(() => {});
    }
  }
  let body = Buffer.concat(chunks);
  if (routeFetch) {
    // The proxy retains raw bytes. Native fetch already decodes these encodings.
    const encodings = (response.headers.get("content-encoding") ?? "").toLowerCase().split(",")
      .map(encoding => encoding.trim()).filter(encoding => encoding && encoding !== "identity");
    if (encodings.length > 4) throw new Error("Invalid crawl discovery content encoding.");
    for (const encoding of encodings.reverse()) {
      const decode = decompress.get(encoding);
      if (!decode) throw new Error("Unsupported crawl discovery content encoding.");
      try {
        body = decode(body, { maxOutputLength: maxBytes });
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ERR_BUFFER_TOO_LARGE") {
          throw new Error("discovery_byte_limit");
        }
        throw error;
      }
    }
  }
  return { status: response.status, body, retryAfter: null };
}
