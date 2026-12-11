import { proxyFetch, readFullSiteDiscoveryDocument } from "@certscore/scan-core";
import {
  FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS,
  fullSiteDiscoveryDispatchSchema,
  verifiedScannerRouteMatchesJob,
  type FixedScannerRoute,
  type VerifiedScannerRoute,
} from "@website-signal-risk-scanner/shared";
import { FIXED_SCANNER_EGRESS_FAILED } from "./fixed-scanner-egress.js";

export async function runFixedFullSiteDiscovery(
  payload: unknown,
  verifyRoute: (route: FixedScannerRoute) => Promise<VerifiedScannerRoute | undefined>,
  callerSignal?: AbortSignal,
) {
  if (process.env.CERTSCORE_FULL_SITE_INVENTORY_WORKER !== "1") {
    throw new Error("Discovery requires the fixed-origin inventory worker.");
  }
  const job = fullSiteDiscoveryDispatchSchema.parse(payload);
  const remainingMs = Math.min(FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS, job.deadlineAtMs - Date.now());
  if (remainingMs <= 0) throw new DOMException("Discovery deadline exhausted.", "TimeoutError");
  const timeout = AbortSignal.timeout(remainingMs);
  const signal = callerSignal ? AbortSignal.any([timeout, callerSignal]) : timeout;
  signal.throwIfAborted();
  const verifiedRoute = await verifyRoute(job.route);
  if (!verifiedRoute || !verifiedScannerRouteMatchesJob(verifiedRoute, job.route)) {
    throw new Error(FIXED_SCANNER_EGRESS_FAILED);
  }
  signal.throwIfAborted();
  const document = await readFullSiteDiscoveryDocument(job.url, job.maxBytes, signal,
    (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set("Accept-Language", job.route.acceptLanguage);
      headers.set("Accept-Encoding", "identity");
      return proxyFetch(input, { ...init, headers }, process.env, async () => {
        throw new Error(FIXED_SCANNER_EGRESS_FAILED);
      });
    });
  return {
    requestId: job.requestId,
    verifiedRoute,
    status: document.status,
    retryAfter: document.retryAfter,
    bodyBase64: document.body.toString("base64"),
  };
}
