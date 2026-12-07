import "server-only";
import { cmpAuditWithChoiceProvider } from "../../lib/scans/cmp-audit-projection";
import { createHash } from "node:crypto";
import { assessChoicePathExecution, canonicalEvidenceBundleSchema, postAcceptReportProjectionSchema, postRefusalReportProjectionSchema } from "@certscore/contracts";
import type { CrawlObservation } from "@website-signal-risk-scanner/shared";
import { buildMaterializedLocalV2Detail } from "./local-v2-dag-report";
import type { ScanDetailResponse } from "./get-scan-by-id";
import { deriveScanReportProjection, ScanReportProjectionNotReadyError } from "./scan-report-projection";
import type { ShadowReportData } from "../../components/scans/report-lab/shadow-report-data";
import { buildTimelineReportModel } from "../../components/scans/report-lab/timeline-report-model";

/** Project only the selected visit's bound, checksum-verified baseline and choice lanes. */
export async function buildCrawlPageReportEvidence(visit: CrawlObservation, rawBaseline: unknown,
  choice: Record<string, unknown> | null): Promise<ShadowReportData | null> {
  if (!choice) return null;
  const baseline = canonicalEvidenceBundleSchema.safeParse(rawBaseline).data;
  if (!baseline || baseline.scanId !== visit.attemptId || baseline.scanNoGoAssessment?.decision === "no_go") return null;
  const serialized = JSON.stringify(rawBaseline);
  const url = visit.finalUrl ?? visit.requestedUrl;
  const hostname = new URL(url).hostname;
  // A discovered page has its own attempt and no independent database scan row.
  const input = {
    scan: { id: visit.attemptId, domainHostname: hostname, scanType: "full", status: "completed",
      startedAt: visit.startedAt, createdAt: visit.startedAt, completedAt: visit.completedAt,
      scanConfigJson: { hostname, normalizedUrl: url }, pagesScanned: 1, pagesRequested: 1,
      scanFromLabel: baseline.region, scanFromValue: baseline.region },
    events: [], pageEvidence: [], policyEnrichment: [], policyReviewQueue: [], preconsentViolations: [],
    primaryPolicyEnrichment: null, runtimeArtifacts: {}, signals: [], snapshot: {}, trackerVendors: [], validationFindings: [],
  } as unknown as ScanDetailResponse;
  const detail = buildMaterializedLocalV2Detail(input, baseline, {policyTextEvidenceContext: {
    scanId: visit.attemptId, generatedAt: baseline.completedAt, artifactsById: new Map(),
    sourceBundle: { sha256: createHash("sha256").update(serialized).digest("hex"), sizeBytes: Buffer.byteLength(serialized),
      schemaVersion: baseline.schemaVersion, verificationStatus: "verified" },
  }});
  try {
    // The materialized detail already assesses this baseline and adds any
    // bound California child evidence. Only merge the separate choice lanes.
    const { consentControlAssessment: _baselineControls, ...choiceLanes } = choice;
    const { canonicalInputRecord, canonicalReportProjection } = await deriveScanReportProjection({
      ...detail, runtimeArtifacts: { ...detail.runtimeArtifacts, ...choiceLanes },
    }, { skipDomainRankLookup: true });
    const record = { ...canonicalInputRecord, canonicalReportProjection };
    const model = buildTimelineReportModel(record);
    if (model.resultDisposition === "no_go") return null;

    const controls = { ...model.controls };
    if (!baseline.consentSurfaceInspection?.inspectionCompleted) {
      for (const key of ["accept", "reject", "options"] as const) {
        if (controls[key] !== "Observed") controls[key] = "Unknown";
      }
    }
    const verifiedActions: ("accept" | "reject")[] = [];
    const providers = new Set<string>();
    for (const action of ["accept", "reject"] as const) {
      const projection = action === "accept"
        ? postAcceptReportProjectionSchema.safeParse(choice.postAcceptEvidenceProjection).data
        : postRefusalReportProjectionSchema.safeParse(choice.postRefusalEvidenceProjection).data;
      const proof = projection?.actionControlProof;
      if (!projection || proof?.action !== action || !proof.visible ||
          !(projection.execution ?? assessChoicePathExecution(projection, action)).clickCompleted) continue;
      controls[action] = "Observed";
      verifiedActions.push(action);
      if (proof.cmpId) providers.add(proof.cmpId);
    }
    const choiceProvider = providers.size === 1 ? [...providers][0] ?? null : null;
    return { ...model, controls, consentControlsAvailable: model.consentControlsAvailable || verifiedActions.length > 0,
      consentVendor: model.consentVendor ?? choiceProvider,
      cmpAudit: !model.consentVendor || model.consentVendor === choiceProvider
        ? cmpAuditWithChoiceProvider(model.cmpAudit, choiceProvider) : model.cmpAudit,
      crawlControlEvidence: { verifiedActions } };
  } catch (error) {
    if (error instanceof ScanReportProjectionNotReadyError) return null;
    throw error;
  }
}
