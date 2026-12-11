import { InvokeCommand, LambdaClient, type InvokeCommandOutput } from "@aws-sdk/client-lambda";
import { randomUUID } from "node:crypto";
import {
  FULL_SITE_DISCOVERY_DISPATCH,
  FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS,
  fullSiteDiscoveryDispatchSchema,
  fullSiteDiscoveryResultSchema,
  verifiedScannerRouteMatchesJob,
  type FixedScannerTarget,
} from "@website-signal-risk-scanner/shared";

export class FixedRouteDiscoveryVerificationError extends Error {
  constructor() {
    super("Fixed scanner discovery returned no matching route proof.");
  }
}

export function fixedRouteDiscoveryFetcher(
  target: FixedScannerTarget,
  lambda: { send(command: InvokeCommand, options: { abortSignal: AbortSignal }): Promise<InvokeCommandOutput> } =
    new LambdaClient({ region: target.route.executionRegion, maxAttempts: 1 }),
) {
  return async (url: string, maxBytes: number) => {
    const signal = AbortSignal.timeout(FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS);
    const job = fullSiteDiscoveryDispatchSchema.parse({
      contractVersion: FULL_SITE_DISCOVERY_DISPATCH,
      requestId: randomUUID(),
      url,
      maxBytes,
      deadlineAtMs: Date.now() + FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS,
      route: target.route,
    });
    const response = await lambda.send(new InvokeCommand({
      FunctionName: target.functionName + "-inventory",
      InvocationType: "RequestResponse",
      Payload: Buffer.from(JSON.stringify(job)),
    }), { abortSignal: signal });
    if (!response.Payload) throw new FixedRouteDiscoveryVerificationError();
    let decoded: unknown;
    try {
      decoded = JSON.parse(Buffer.from(response.Payload).toString("utf8"));
    } catch {
      throw new FixedRouteDiscoveryVerificationError();
    }
    if (response.FunctionError) {
      const failure = decoded as { errorMessage?: unknown; errorType?: unknown } | null;
      if (failure?.errorMessage === "fixed_scanner_egress_unverified") {
        throw new FixedRouteDiscoveryVerificationError();
      }
      if (failure?.errorMessage === "discovery_byte_limit") throw new Error("discovery_byte_limit");
      if (failure?.errorType === "TimeoutError") throw new DOMException("Discovery deadline exhausted.", "TimeoutError");
      throw new Error("Fixed scanner discovery failed.");
    }
    const document = fullSiteDiscoveryResultSchema.safeParse(decoded).data;
    if (!document || document.requestId !== job.requestId ||
        !verifiedScannerRouteMatchesJob(document.verifiedRoute, target.route)) {
      throw new FixedRouteDiscoveryVerificationError();
    }
    const body = Buffer.from(document.bodyBase64, "base64");
    if (body.byteLength > maxBytes || body.toString("base64") !== document.bodyBase64) {
      throw new Error("discovery_byte_limit");
    }
    return { status: document.status, text: body.toString("utf8"), retryAfter: document.retryAfter };
  };
}
