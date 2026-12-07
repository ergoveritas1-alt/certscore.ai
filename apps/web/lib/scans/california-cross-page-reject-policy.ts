import { createHash } from "node:crypto";
import { fullSiteCrossPageRejectForScan } from "@certscore/contracts";

export const CALIFORNIA_REJECT_RETURN_MISMATCH = "california_cross_page_reject_return_mismatch";
export const CALIFORNIA_REJECT_RETURN_MISMATCH_POLICY = "california.cross-page-reject-return-mismatch.v1";
export const CALIFORNIA_REJECT_RETURN_MISMATCH_POINTS = 11;
export const CALIFORNIA_REJECT_RETURN_MISMATCH_SCORE_VERSION = "california-regulatory-posture.v32-reject-return-mismatch" as const;

export type CaliforniaCrossPageRejectSource = { receipt: unknown; url: string };

export function readVerifiedCrossPageRejectReturn({ receipt, url }: CaliforniaCrossPageRejectSource, scanId: string) {
  const result = fullSiteCrossPageRejectForScan(receipt, scanId, url)?.result;
  if (result?.status !== "observed" || result.evidence.outcome !== "completed") return;
  const { returned, reject, rejectAttempt, returnScoringEvidence: retained } = result.evidence;
  if (!returned || !reject || !retained || retained.documentId !== returned.documentId || rejectAttempt?.status !== "completed" ||
      returned.observedWindowMs < returned.requestedWindowMs || returned.requestedWindowMs <= 0 ||
      returned.decisionCookie !== "sent" || returned.decisionReadback === "unknown" ||
      returned.deliveryAssessment !== `cookie_sent_${returned.decisionReadback}`) return;
  const { actionControlProof, decisionEvidence, interactionDiagnostics } = retained.action;
  const targetSha256 = createHash("sha256").update(result.evidence.rejectUrl).digest("hex");
  if (actionControlProof.authorizedTargetSha256 !== targetSha256 || actionControlProof.action !== "reject" ||
      actionControlProof.accessibleLabel !== reject.label || actionControlProof.observedAtMs > rejectAttempt.dispatchedAtMs ||
      interactionDiagnostics.click.outcome !== "completed" || !interactionDiagnostics.navigation.documentCommitted ||
      !interactionDiagnostics.navigation.finalUrlAuthorized || decisionEvidence.basis !== "verified_state" ||
      decisionEvidence.decision !== "denied" || decisionEvidence.observedAtMs !== reject.confirmedAtMs) return;
  return { evidence: result.evidence, returned, reject, rejectAttempt, retained, targetSha256 };
}

export function readCaliforniaRejectReturnMismatch(source: CaliforniaCrossPageRejectSource | undefined, scanId: string) {
  if (!source) return;
  const verified = readVerifiedCrossPageRejectReturn(source, scanId);
  const readback = verified?.returned.decisionReadback;
  if (!verified || (readback !== "accepted" && readback !== "undecided")) return;
  return { readback, rejectUrl: verified.evidence.rejectUrl };
}

export function californiaRejectReturnMismatchFinding(
  visits: readonly { scanId: string; crossPageReject?: CaliforniaCrossPageRejectSource }[],
  pageForVisit: (scanId: string) => { id: string; url: string; homepage: boolean } | undefined,
  rank: number,
): import("./full-site-priority-review").SitePriorityFinding | undefined {
  const observations = visits.flatMap(visit => {
    const mismatch = readCaliforniaRejectReturnMismatch(visit.crossPageReject, visit.scanId);
    const page = pageForVisit(visit.scanId);
    if (!mismatch || !page) return [];
    const readback = mismatch.readback === "accepted" ? "Accept" : "an undecided choice";
    return [{ id: CALIFORNIA_REJECT_RETURN_MISMATCH, title: "Reject choice did not carry over",
      summary: `The return page received the Reject cookie and the consent manager reported ${readback}.`,
      pages: [page] }];
  });
  if (!observations.length) return;
  return {
    id: CALIFORNIA_REJECT_RETURN_MISMATCH,
    title: "Reject choice did not carry over",
    summary: observations.length === 1 ? observations[0]!.summary :
      "The return pages received the Reject cookie and their consent managers reported Accept or an undecided choice.",
    rank, status: "Partial concern", evidence: observations.map(observation => observation.summary),
    evidenceJson: { findingId: CALIFORNIA_REJECT_RETURN_MISMATCH },
    correctionSteps: ["Check that the consent manager applies the recorded Reject choice on each page that receives the cookie."],
    pages: observations.flatMap(observation => observation.pages),
    ...(observations.length > 1 ? { observations } : {}),
  };
}
