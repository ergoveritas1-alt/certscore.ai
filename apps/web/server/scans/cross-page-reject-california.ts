import { readVerifiedCrossPageRejectReturn } from "../../lib/scans/california-cross-page-reject-policy";
import { createHash } from "node:crypto";
import {
  POST_REFUSAL_REPORT_PROJECTION_VERSION, postRefusalReportProjectionSchema,
} from "@certscore/contracts";
import { assessCaliforniaPostReject, CALIFORNIA_POST_REJECT_FINDING } from "../../lib/scans/california-post-reject-policy";
import { assessRejectPotentialRisk, CA_POTENTIAL_RISK_FINDING } from "../../lib/scans/california-potential-risk-policy";
import { buildUnifiedFindingDisplayPackets } from "../../lib/scans/unified-findings";
import { retainedCurrentRejectPresence } from "../../lib/scans/reject-presence-evidence";
import { retainedRejectEntityEvidence } from "../../lib/scans/reject-presence-entities";
import type { RejectReturnReviewCookie } from "../../lib/scans/cross-page-reject-summary";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Adapt the receipt for the existing California Reject policy only. The control
 * and decision belong to B. The request and cookie ledger belongs to the new A
 * document and is never published as a same-page capture. */
export function projectCrossPageRejectCaliforniaEvidence(receipt: unknown, scanId: string, url: string, completedAt: string) {
  const empty = { findings: [], reviewCookies: [] };
  const verified = readVerifiedCrossPageRejectReturn({ receipt, url }, scanId);
  if (!verified) return empty;
  const { evidence, returned, reject, rejectAttempt, retained, targetSha256 } = verified;
  const start = returned.navigationStartedAtMs;
  const end = returned.observedUntilMs;
  const requests = retained.requests;
  const snapshot = retained.storageCapturedAtMs;
  if (requests.length && returned.networkCapture !== "complete" ||
      new Set(requests.map(row => row.requestId)).size !== requests.length ||
      requests.some(row => {
        let request: URL;
        try { request = new URL(row.sanitizedUrl); } catch { return true; }
        return request.protocol !== "https:" || request.username || request.password || request.search || request.hash || row.inFlightAtRefusalRegistration ||
          row.rootStartedAtMs !== row.startedAtMs || row.startedAtMs < start ||
          row.completedAtMs === undefined || row.completedAtMs < row.startedAtMs || row.completedAtMs > end ||
          request.origin === new URL(url).origin && !returned.requests.some(sample => sample.path === request.pathname && sample.method === row.method &&
            sample.status === row.httpStatus && sample.startedAtMs === row.startedAtMs && sample.completion === "finished");
      }) ||
      (snapshot === undefined ? retained.cookies.length > 0 : snapshot < start + returned.requestedWindowMs || snapshot > end) ||
      retained.cookies.some(cookie => cookie.storageType !== "cookie")) return empty;
  const count = requests.length + retained.cookies.length;
  const projection = postRefusalReportProjectionSchema.safeParse({
    ...retained.action,
    contractVersion: POST_REFUSAL_REPORT_PROJECTION_VERSION,
    completedAt,
    sourceIdentity: { policyVersion: "post_reject_source_identity.v1", scanId, targetSha256 },
    scoringEvidence: {
      version: "post_reject_scoring_evidence.v1", actionDispatchedAtMs: rejectAttempt.dispatchedAtMs,
      postActionCapturedAtMs: snapshot, requests, storageWrites: [], preActionStorage: [], postActionStorage: retained.cookies,
    },
    afterActionCapture: {
      policyVersion: "bounded_after_action_capture.v2", action: "reject", activationStatus: "completed",
      actionDispatchedAtMs: rejectAttempt.dispatchedAtMs, captureEndedAtMs: end, requestedWindowMs: returned.requestedWindowMs,
      stopReason: "window_elapsed", requestsDropped: 0, storageSnapshotRetained: snapshot !== undefined,
      storageWriteCoverage: "bounded_main_document_sample", storageWrites: [],
      requestIds: requests.map(row => row.requestId),
      requestAncestry: requests.map(row => ({ requestId: row.requestId, rootStartedAtMs: row.rootStartedAtMs })),
    },
    afterActionStorage: retained.cookies,
    afterActionRequests: requests.map(({ inFlightAtRefusalRegistration, msOffsetFromRefusal, ...request }) => request),
    registeredObservationCompletion: {
      policyVersion: "registered_action_observation_completion.v1", action: "reject",
      startedAtMs: reject.confirmedAtMs, completedAtMs: end, requiredWindowMs: returned.requestedWindowMs, termination: "window_elapsed",
    },
    packetSha256: sha256(JSON.stringify(evidence)),
    captureCoverage: { requestsDroppedBeforeAction: 0, requestsDroppedAfterAction: 0 },
    evidenceDisposition: "confirmed", indeterminateReason: null, contradictionObserved: false,
    observationCount: count, observationWindowMs: returned.requestedWindowMs, postRefusalActivity: [], preConsentStorageNotCleared: [],
    productionProjectable: true, refusalExercised: true, refusalRegisteredAtMs: reject.confirmedAtMs,
    registrationStatus: "confirmed", resolverMethod: "cmp_registry_recipe", status: count ? "confirmed_observation" : "confirmed_clean",
  });
  if (!projection.success) return empty;

  const postRefusalEvidenceProjection = projection.data;
  const californiaRejectPotentialRiskAssessment = assessRejectPotentialRisk(postRefusalEvidenceProjection);
  const findings = buildUnifiedFindingDisplayPackets({
    runtimeArtifacts: {
      postRefusalEvidenceProjection,
      californiaPostRejectAssessment: assessCaliforniaPostReject(postRefusalEvidenceProjection),
      californiaRejectPotentialRiskAssessment,
    },
    reviewFindingCandidates: [], validationFindings: [], validationFindingLookup: new Map(),
  }).flatMap(finding => {
    if (finding.unifiedFindingId === CALIFORNIA_POST_REJECT_FINDING) {
      return [{ ...finding, title: "Advertising collection after rejecting on another page" }];
    }
    if (finding.unifiedFindingId === CA_POTENTIAL_RISK_FINDING) {
      return [{ ...finding, title: "Non-essential activity after rejecting on another page",
        summary: `On the return visit, ${finding.summary.charAt(0).toLowerCase()}${finding.summary.slice(1)}` }];
    }
    return [];
  });
  const reviewedCookies = new Map(californiaRejectPotentialRiskAssessment?.rows
    .filter(row => row.presenceBasis === "cookie_snapshot" && row.treatment === "potential_risk")
    .map(row => [row.evidenceId, row]));
  const reviewCookies = new Map<string, RejectReturnReviewCookie>();
  const presence = reviewedCookies.size ? retainedCurrentRejectPresence(postRefusalEvidenceProjection) : null;
  if (presence) {
    for (const item of retainedRejectEntityEvidence(postRefusalEvidenceProjection, presence).observations) {
      if (item.kind !== "cookie_snapshot") continue;
      const row = reviewedCookies.get("cookie:" + sha256(item.evidenceRef));
      if (!row) continue;
      const cookie = { name: item.name, entity: row.entity, purpose: row.purpose };
      reviewCookies.set(JSON.stringify(cookie), cookie);
    }
  }
  return { findings, reviewCookies: [...reviewCookies.values()] };
}

export function crossPageRejectCaliforniaFindings(...args: Parameters<typeof projectCrossPageRejectCaliforniaEvidence>) {
  return projectCrossPageRejectCaliforniaEvidence(...args).findings;
}

export function startingPageCrossPageRejectCaliforniaVisits(
  record: { scan: { id: string; completedAt?: string | null }; runtimeArtifacts?: Record<string, unknown> | null },
  documentUrl: string | undefined,
) {
  if (!documentUrl || !record.scan.completedAt) return [];
  const findings = crossPageRejectCaliforniaFindings(record.runtimeArtifacts?.fullSiteCrossPageReject, record.scan.id, documentUrl, record.scan.completedAt);
  const receipt = record.runtimeArtifacts?.fullSiteCrossPageReject;
  return receipt ? [{ scanId: record.scan.id, findings, crossPageReject: { receipt, url: documentUrl } }] : [];
}
