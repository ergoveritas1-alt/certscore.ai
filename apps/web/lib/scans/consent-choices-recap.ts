import { assessChoicePathExecution, postRefusalReportProjectionSchema } from "@certscore/contracts";
import type { CmpAuditProjection } from "./cmp-audit-projection";
import { projectConsentControlReport } from "./consent-control-report";
import { formatReportSeconds } from "./report-time";

export type RejectVisitObservation = { durationMs: number };

/** Only the completed, evidence-bound observation after confirmed Reject. */
export function projectRejectVisitObservation(value: unknown, assessment: unknown, scanId: string): RejectVisitObservation | undefined {
  if (projectConsentControlReport(assessment, scanId)?.controls.reject !== "observed") return;
  const parsed = postRefusalReportProjectionSchema.safeParse(value);
  if (!parsed.success) return;
  const projection = parsed.data;
  const execution = projection.execution ?? assessChoicePathExecution(projection, "reject");
  const completion = projection.registeredObservationCompletion;
  if (!projection.packetSha256 || !projection.productionProjectable || projection.status !== "confirmed_observation" ||
    !execution.clickCompleted || !execution.consentConfirmed || !execution.observationCompleted || !completion ||
    (projection.sourceIdentity && projection.sourceIdentity.scanId !== scanId)) return;
  const durationMs = completion.completedAtMs - completion.startedAtMs;
  if (durationMs <= 0 || !projection.postRefusalActivity.some(row => row.msAfterReject >= 0 && row.msAfterReject <= durationMs)) return;
  return { durationMs };
}

export function consentChoicesRecap(audit: CmpAuditProjection | undefined, reject?: RejectVisitObservation) {
  if (reject) return {
    text: `Reject was clicked. The choice was verified. Non-essential activity was observed in the following ${formatReportSeconds(reject.durationMs)}.`,
    targetId: "post-reject-action-evidence",
  };
  const banner = audit?.rows.find(row => row.id === "banner");
  if (banner?.status === "Not observed" && banner.sourceIds.includes("consentControlAssessment.surface")) return {
    text: "No cookie banner was observed on this visit.",
    targetId: "cmp-criterion-banner",
  };
  const availability = audit?.experience?.availability;
  if (availability) {
    const context = availability.recordedLimitations ||
      (availability.reason === "visit_unusable" ? "The retained evidence does not establish why." : availability.observation);
    return { text: `Consent choices could not be assessed. ${context}`, targetId: "cmp-details" };
  }
  return null;
}
