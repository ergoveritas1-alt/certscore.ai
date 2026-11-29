import { createHash } from "node:crypto";
import { gpcCookieReadBindingSchema, type GpcCookieReadBinding } from "./gpc-cookie-read-binding.js";
import type { GpcObservationSession, GpcImpactCapture, GpcSignalObservation, CookieSnapshot, CanonicalEvidenceBundle } from "./index.js";

export function gpcDocumentHash(value: string): string {
  const url = new URL(value);
  url.hash = "";
  // Hash the complete identity, including query; never retain sensitive values.
  return createHash("sha256").update(url.href).digest("hex");
}

export type GpcCookieReadContext = { scanId: string; targetUrl: string; captureId?: string; session?: GpcObservationSession;
  impact?: GpcImpactCapture; signal?: GpcSignalObservation };
export function matchesGpcCookieReadBinding(b: GpcCookieReadBinding, snapshot: Pick<CookieSnapshot, "artifactId" | "capturedAtMs" | "consentStateAtTime">, ctx: GpcCookieReadContext) {
  const s = ctx.session, d = s?.mainDocument, impact = ctx.impact, p = ctx.signal, f = s?.finalization, semantic = s?.semanticObservation;
  if (!s || s.contractVersion !== "certscore.gpc-observation-session.v2" || s.terminal !== "completed" || s.limitationKeys.length ||
    !f?.documentUnchanged || f.requestedGeneration !== f.terminalGeneration || f.readbackCompletedAtMs === null || f.invalidationReasons?.length ||
    s.scanId !== ctx.scanId || b.scanId !== ctx.scanId || b.captureId !== ctx.captureId || b.captureId !== s.captureId ||
    snapshot.artifactId !== b.snapshotArtifactId || snapshot.consentStateAtTime !== "pre_consent" || snapshot.capturedAtMs < b.completedAtMs || snapshot.capturedAtMs > s.captureEndedAtMs ||
    !d || d.secGpc !== "1" || d.requestUrlSha256 !== d.documentUrlSha256 || b.documentToken !== d.documentToken || b.documentUrlSha256 !== d.documentUrlSha256 ||
    semantic?.captureBinding?.captureId !== b.captureId || semantic.captureBinding.documentToken !== b.documentToken || semantic.captureBinding.documentIdentitySource !== "cdp_loader_id" ||
    semantic.documentUrlSha256 !== b.documentUrlSha256 || semantic.navigatorGpc !== true || semantic.capturedAtMs < b.completedAtMs || semantic.capturedAtMs > s.captureEndedAtMs ||
    b.documentCommittedAtMs !== d.committedAtMs || b.startedAtMs < d.committedAtMs || b.completedAtMs > s.captureEndedAtMs ||
    !impact?.expectedEnabled || impact.limitationKeys.length || impact.readbackDocumentToken !== b.documentToken ||
    impact.document?.token !== b.documentToken || impact.document.urlSha256 !== b.documentUrlSha256 || impact.document.secGpc !== "1" ||
    impact.document.committedAtMs !== b.documentCommittedAtMs || !p?.expectedEnabled || p.documentUrlSha256 !== b.documentUrlSha256 ||
    p.prototypeCaptureBinding?.captureId !== b.captureId || p.prototypeCaptureBinding.documentToken !== b.documentToken ||
    p.capturedAtMs < b.documentCommittedAtMs || p.capturedAtMs > b.startedAtMs || p.capturedAtMs > impact.capturedAtMs ||
    p.frames.filter(frame => frame.mainFrame).length !== 1 || !p.frames.some(frame => frame.mainFrame && frame.documentUrlSha256 === b.documentUrlSha256 && frame.navigatorValue === true) ||
    p.limitationKeys.some(key => ["document_changed_during_readback", "prototype_document_identity_unverified"].includes(key))) return false;
  try { return b.targetUrlSha256 === gpcDocumentHash(ctx.targetUrl); } catch { return false; }
}

/** Only for an already size/SHA/schema-verified isolated original worker bundle.
 * Its inline session bytes are available and are checked against the original
 * producer binding. No artifact retrieval or historical reconstruction. */
export function readOriginalGpcCookieReadBinding(bundle: CanonicalEvidenceBundle, snapshot: CookieSnapshot): GpcCookieReadBinding | undefined {
  const parsed = gpcCookieReadBindingSchema.safeParse(snapshot.gpcReadBinding), s = bundle.gpcObservationSession, root = bundle.gpcPrototypeSessionBinding;
  if (!parsed.success || !s || !root || bundle.scanLaneRuns.length !== 1 || bundle.scanLaneRuns[0]?.laneId !== "gpc_observation" ||
    bundle.scanLaneRuns[0].region !== bundle.region || root.sessionSha256 !== createHash("sha256").update(JSON.stringify(s)).digest("hex") ||
    root.documentToken !== parsed.data.documentToken || root.documentUrlSha256 !== parsed.data.documentUrlSha256 ||
    snapshot.capturedAtMs > Date.parse(bundle.completedAt) - Date.parse(bundle.startedAt)) return;
  return matchesGpcCookieReadBinding(parsed.data, snapshot, { scanId: bundle.scanId, targetUrl: bundle.url, captureId: root.captureId,
    session: s, impact: bundle.gpcImpactCapture, signal: bundle.gpcSignalObservation }) ? parsed.data : undefined;
}
