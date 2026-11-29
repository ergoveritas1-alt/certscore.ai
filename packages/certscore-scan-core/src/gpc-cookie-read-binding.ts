import { gpcCookieReadBindingSchema, type GpcCookieReadBinding, type CookieSnapshot } from "@certscore/contracts";
import { gpcDocumentHash, matchesGpcCookieReadBinding, type GpcCookieReadContext } from "@certscore/contracts/dist/gpc-cookie-read-binding-verification.js";
import { sameDocumentCaptureBinding, type DocumentCaptureBinding } from "./document-bound-capture.js";
import { parseOneTrustGpcCookieReceipt } from "./local-onetrust-gpc-receipt.js";

export { readOriginalGpcCookieReadBinding } from "@certscore/contracts/dist/gpc-cookie-read-binding-verification.js";

/** Stamp the single cookie read already performed and retain only reviewed flags. */
export function buildGpcCookieReadBinding(input: GpcCookieReadContext & { enabled: boolean; succeeded: boolean; aborted: boolean;
  before: DocumentCaptureBinding; after: DocumentCaptureBinding; startedAtMs: number; completedAtMs: number;
  cookieRead?: { cookies: Parameters<typeof parseOneTrustGpcCookieReceipt>[0]; scanStartedAtEpochMs: number };
  snapshot: Pick<CookieSnapshot, "artifactId" | "capturedAtMs" | "consentStateAtTime"> }): GpcCookieReadBinding | undefined {
  if (!input.enabled || !input.succeeded || input.aborted || !input.captureId || !input.session?.mainDocument ||
    input.before.documentIdentity?.source !== "cdp_loader_id" || !sameDocumentCaptureBinding(input.before, input.after)) return;
  try {
    const parsed = gpcCookieReadBindingSchema.safeParse({ contractVersion: "certscore.gpc-cookie-read-binding.v1", scope: "gpc_browser_context_point_in_time",
      scanId: input.scanId, captureId: input.captureId, snapshotArtifactId: input.snapshot.artifactId,
      documentToken: input.before.documentIdentity.token, targetUrlSha256: gpcDocumentHash(input.targetUrl), documentUrlSha256: gpcDocumentHash(input.before.url),
      documentCommittedAtMs: input.session.mainDocument.committedAtMs, startedAtMs: input.startedAtMs, completedAtMs: input.completedAtMs,
      inventoryCompleteness: "not_assessed", matchedRequestHorizon: "not_established" });
    if (!parsed.success || !matchesGpcCookieReadBinding(parsed.data, input.snapshot, input)) return;
    const receipt = input.cookieRead && parseOneTrustGpcCookieReceipt(input.cookieRead.cookies, new URL(input.after.url),
      (input.cookieRead.scanStartedAtEpochMs + input.completedAtMs) / 1000);
    return receipt ? gpcCookieReadBindingSchema.parse({ ...parsed.data, oneTrustGpcReceipt: receipt }) : parsed.data;
  } catch { return; }
}
