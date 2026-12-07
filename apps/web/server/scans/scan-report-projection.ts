import { readCaliforniaPrivacyReviewFromConsent } from "@certscore/contracts";
import { deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { projectConsentControlReport } from "../../lib/scans/consent-control-report";
import { retainedConsentAssessment } from "../../lib/scans/after-action-report-eligibility";
import "server-only";
import { projectScanReportNoGo, resolveScanReportScore } from "../../lib/scans/scan-report-disposition";
import { getLocalV2DagReportInput } from "./local-v2-dag-report";
import { maybePublishLocalPrivacyFormAuditReceipt } from "./local-privacy-form-audit";
import { boundedPublicationSchemaIssues, ReportPublicationInvariantError, assertReportablePostureScores } from "./report-publication-invariant";

import { createHash } from "node:crypto";
import { withLocalStartingPageEgress } from "./local-report-egress";
import { presentRuntimeGraphForRead } from "./runtime-evidence-graph-projection";
import { externalizeRuntimeGraphForPersistence } from "./runtime-evidence-graph-storage";
import {
  collectionSurfaceAssessmentSchema,
  consentControlAssessmentSchema,
  type ConsentControlAssessment,
} from "@certscore/contracts";
import { query, queryOne } from "@website-signal-risk-scanner/db";
import type { ScanDetailResponse } from "./get-scan-by-id";
import { readStartingPageWithdrawal } from "../../lib/scans/withdrawal-report";
import {
  LOCAL_V2_DAG_SCAN_PROCESSOR,
  shouldUseLocalV2DagScanTool
} from "./local-v2-dag-scan-config";
import { lookupTrancoRankMetadata, trancoRankFromScanConfig } from "./tranco-rank-metadata";
import {
  buildScanReportUnifiedFindings as buildScanReportUnifiedFindingsFromState,
  debugBuildScanReportUnifiedFindingStateForScan
} from "../../lib/scans/scan-report-unified-findings";
import {
  CANONICAL_OVERALL_SCORE_SOURCE,
  CANONICAL_OVERALL_SCORE_VERSION,
  deriveCanonicalOverallScoreForReport,
} from "./canonical-overall-score";
import { deriveSharedScanDetailGdprEprivacyCoverageChecklist } from "./scan-detail-checklist";
import { buildRuntimeCookieInventory } from "../../lib/scans/runtime-cookie-evidence";
import { deriveCertScoreFindings } from "../../lib/scans/derive-findings";
import {
  buildTrackerInventoryGroupRows,
  buildTrackerInventoryRows,
  isTimedPreConsentInventoryRow
} from "../../lib/scans/runtime-inventory-projection";
import { projectExecutiveFindingsFromUnifiedPackets } from "../../lib/scans/executive-findings-projection";
import { filterVisibleExecutiveTopFindings } from "../../lib/scans/executive-top-finding-visibility";
import {
  buildChecklistConcernTopFindings,
  selectCanonicalHighPriorityFindings
} from "../../lib/scans/checklist-concern-top-findings";
import {
  buildPersistedFirstLayerConsentEvidence,
  projectFirstLayerConsentChoices,
  withCanonicalConsentAssessmentSnapshot,
  withPersistedFirstLayerConsentEvidence
} from "./scan-report-consent-projection";
import { deriveWs01ConsentControlAssessment } from "./consent-control-assessment-projector";
import {
  buildPersistedScanReportProjection,
  completionToReportProjectionMs,
  isCurrentScanReportProjectionReady,
  readPersistedScanReportProjection,
  REPORT_PROJECTION_READY_WARNING_MS,
  sanitizeJsonbValue,
  SCAN_REPORT_PROJECTION_VERSION
} from "./scan-report-projection-contract";
import { indexChecklistPolicyEvidence } from "../../lib/scans/checklist-evidence-index";
import {
  buildGdprEprivacyChecklistPresentation,
  isGdprEprivacyChecklistPresentation
} from "../../lib/scans/gdpr-eprivacy-checklist-presentation";
import {
  getScanReportProjectionGeneration,
  SCAN_REPORT_PROJECTION_NON_SOURCE_EVENT_TYPES
} from "./scan-report-projection-generation";
import {
  deriveRegulatoryCoverageScore,
  GDPR_EPRIVACY_EVIDENCE_SCORE_VERSION
} from "../../lib/scans/regulatory-coverage-score";
import { buildLegacyGdprEprivacyVersionedAssessmentInput } from "./score-assessment-projection";
import {
  PERSISTED_CANONICAL_REPORT_PROJECTION_VERSION,
  type PersistedCanonicalReportProjection
} from "./persisted-canonical-report-projection";
import { buildPreConsentBrowserStorageProjection } from "./pre-consent-browser-storage-projection";

/**
 * The scan detail record already includes the scan_snapshots row. Once that
 * row has been written by the completion/backfill path, it is the stable
 * display read model and the detail page must not rebuild the v2 bundle just
 * to rediscover values that are already persisted there.
 */
export function hasReadyScanReportProjection(scanRecord: Pick<ScanDetailResponse, "scan" | "snapshot">) {
  return Boolean(
    scanRecord.scan.status === "completed" &&
    isCurrentScanReportProjectionReady(scanRecord.snapshot)
  );
}

export function getPersistedScanReportProjection(
  scanRecord: Pick<ScanDetailResponse, "scan" | "snapshot">
) {
  return presentRuntimeGraphForRead(readPersistedScanReportProjection(scanRecord), process.env);
}

type PersistedScanReportProjectionRow = {
  publication_request_status?: string | null;
  report_projection_computed_at: string | null;
  report_projection_payload: Record<string, unknown> | null;
  report_projection_payload_sha256: string | null;
  report_projection_payload_size_bytes: number | null;
  report_projection_source_hash: string | null;
  report_projection_status: string | null;
  report_projection_version: string | null;
  scan_id: string;
  scan_status: string;
};

function projectionFromPersistedRow(row: PersistedScanReportProjectionRow): ScanDetailResponse | null {
  if (row.publication_request_status === "terminal_failure") return null;
  const projection = readPersistedScanReportProjection({
    scan: {
      id: row.scan_id,
      status: row.scan_status
    } as ScanDetailResponse["scan"],
    snapshot: row
  });
  if (!projection) {
    return null;
  }
  return {
    ...projection,
    reportPublication: {
      requestStatus: row.publication_request_status ?? null,
      snapshotPersisted: true,
      projectionVerified: true,
    },
    snapshot: {
      ...(projection.snapshot ?? {}),
      report_projection_computed_at: row.report_projection_computed_at,
      report_projection_source_hash: row.report_projection_source_hash,
      report_projection_payload_sha256: row.report_projection_payload_sha256,
      report_projection_status: row.report_projection_status,
      report_projection_version: row.report_projection_version
    }
  } satisfies ScanDetailResponse;
}

const COMPLETED_REPORT_CACHE_MAX_ENTRIES = 32;
const COMPLETED_REPORT_CACHE_TTL_MS = 10 * 60 * 1000;
const completedReportProjectionCache = new Map<
  string,
  { expiresAt: number; value: ScanDetailResponse }
>();

function completedReportCacheKey(input: {
  generation: string;
  scanId: string;
}) {
  return `${input.scanId}:${input.generation}`;
}

function getCachedCompletedReportProjection(input: {
  generation?: string | null;
  organizationId?: string | null;
  scanId: string;
}) {
  if (!input.generation || !/^[a-f0-9]{64}$/i.test(input.generation)) {
    return null;
  }
  const key = completedReportCacheKey({
    generation: input.generation,
    scanId: input.scanId,
  });
  const cached = completedReportProjectionCache.get(key);
  if (!cached) {
    return null;
  }
  if (cached.expiresAt <= Date.now()) {
    completedReportProjectionCache.delete(key);
    return null;
  }
  completedReportProjectionCache.delete(key);
  completedReportProjectionCache.set(key, cached);
  return cached.value;
}

function primeCompletedReportProjectionCache(input: {
  generation: string;
  scanId: string;
  value: ScanDetailResponse;
}) {
  if (!/^[a-f0-9]{64}$/i.test(input.generation)) {
    return;
  }
  const key = completedReportCacheKey(input);
  completedReportProjectionCache.delete(key);
  completedReportProjectionCache.set(key, {
    expiresAt: Date.now() + COMPLETED_REPORT_CACHE_TTL_MS,
    value: input.value,
  });
  while (completedReportProjectionCache.size > COMPLETED_REPORT_CACHE_MAX_ENTRIES) {
    const oldestKey = completedReportProjectionCache.keys().next().value;
    if (typeof oldestKey !== "string") {
      break;
    }
    completedReportProjectionCache.delete(oldestKey);
  }
}

/**
 * Reads the local display projection without first loading and normalizing all
 * scan evidence tables. Callers must establish viewer access before using the
 * unrestricted platform-admin/public scope.
 */
export async function loadPersistedScanReportProjection(input: {
  bypassCache?: boolean;
  generation?: string | null;
  organizationId?: string | null;
  scanId: string;
}) {
  const cached = input.bypassCache ? null : getCachedCompletedReportProjection(input);
  if (cached) {
    // Immutable report bytes may be cached; live publication failure may not.
    const live = await queryOne<{ publication_request_status: string | null }>(
      `select (select request.status from public.scan_score_materialization_requests request
                 where request.scan_id = s.id) as publication_request_status
         from public.scans s
         join public.scan_snapshots projection on projection.scan_id = s.id
        where s.id = $1::uuid
          and ($2::uuid is null or s.organization_id = $2::uuid)
          and projection.report_projection_source_hash = $3::text
          and projection.report_projection_status = 'ready'
        limit 1`,
      [input.scanId, input.organizationId ?? null, input.generation],
      { readOnly: true }
    );
    if (!live || live.publication_request_status === "terminal_failure") return null;
    return presentRuntimeGraphForRead(await withLocalStartingPageEgress({
      ...cached,
      reportPublication: {
        requestStatus: live.publication_request_status,
        snapshotPersisted: true,
        projectionVerified: true,
      },
    }), process.env);
  }
  const row = await queryOne<PersistedScanReportProjectionRow>(
    `select s.id as scan_id,
            s.status as scan_status,
            (select request.status from public.scan_score_materialization_requests request
              where request.scan_id = s.id) as publication_request_status,
            projection.report_projection_computed_at,
            projection.report_projection_payload,
            projection.report_projection_payload_sha256,
            projection.report_projection_payload_size_bytes,
            projection.report_projection_source_hash,
            projection.report_projection_status,
            projection.report_projection_version
       from public.scans s
       join public.scan_snapshots projection on projection.scan_id = s.id
      where s.id = $1::uuid
        and ($2::uuid is null or s.organization_id = $2::uuid)
        and ($3::text is null or projection.report_projection_source_hash = $3::text)
      limit 1`,
    [input.scanId, input.organizationId ?? null, input.generation ?? null],
    { readOnly: true }
  );
  if (!row) {
    return null;
  }
  const projection = projectionFromPersistedRow(row);
  if (projection && row.report_projection_source_hash) {
    primeCompletedReportProjectionCache({
      generation: row.report_projection_source_hash,
      scanId: input.scanId,
      value: projection,
    });
  }
  return presentRuntimeGraphForRead(await withLocalStartingPageEgress(projection), process.env);
}

/**
 * Reads only an anonymous scan's verified persisted projection. Unlike the
 * general loader, this function establishes its own public-access scope before
 * returning any cached or persisted report data.
 */
export async function loadAnonymousPersistedScanReportProjection(input: {
  scanId: string;
}) {
  const row = await queryOne<PersistedScanReportProjectionRow>(
    `select s.id as scan_id,
            s.status as scan_status,
            (select request.status from public.scan_score_materialization_requests request
              where request.scan_id = s.id) as publication_request_status,
            projection.report_projection_computed_at,
            projection.report_projection_payload,
            projection.report_projection_payload_sha256,
            projection.report_projection_payload_size_bytes,
            projection.report_projection_source_hash,
            projection.report_projection_status,
            projection.report_projection_version
       from public.scans s
       join public.scan_snapshots projection on projection.scan_id = s.id
      where s.id = $1::uuid
        and s.organization_id is null
      limit 1`,
    [input.scanId],
    { readOnly: true }
  );
  return presentRuntimeGraphForRead(await withLocalStartingPageEgress(row ? projectionFromPersistedRow(row) : null), process.env);
}

export type ScanReportProjectionRow = {
  access_posture_class: string | null;
  admin_industry_label: string | null;
  certscore_overall: number | null;
  cmp_vendor_name: string | null;
  consent_accept_observed: boolean | null;
  consent_assessment_computed_at: string | null;
  consent_assessment_source_hash: string | null;
  consent_assessment_status: string | null;
  consent_assessment_version: string | null;
  consent_control_assessment: Record<string, unknown> | null;
  consent_coverage_status: string | null;
  consent_evidence_status: string | null;
  consent_control_evidence: Record<string, unknown> | null;
  consent_options_observed: boolean | null;
  consent_reject_observed: boolean | null;
  consent_surface_status: string | null;
  duration_ms: number | null;
  egress_id: string | null;
  egress_type: string | null;
  highest_successful_tier: string | null;
  privacy_policy_present: boolean | null;
  report_finding_count: number | null;
  report_projection_computed_at: string | null;
  report_projection_error: string | null;
  report_projection_source_hash: string | null;
  report_projection_status: "pending" | "ready" | "failed" | string;
  report_projection_version: string | null;
  scan_id: string;
  scan_no_go_assessment: Record<string, unknown> | null;
  scan_outcome: string | null;
  scan_timestamp: string | null;
  stop_reason_code: string | null;
  stop_reason_detail: string | null;
  stop_reason_label: string | null;
  score_coverage_confidence: string | null;
  score_coverage_ratio: number | null;
  score_scored_at: string | null;
  score_source: string | null;
  score_version: string | null;
  site_language_primary: string | null;
  stop_tier: string | null;
  top_finding_count: number | null;
  total_signals: number | null;
  tranco_list_id: string | null;
  tranco_rank: number | null;
  tranco_snapshot_date: string | null;
  visual_access_review: Record<string, unknown> | null;
};

type ProjectionValue = {
  score: number | null;
  topFindingCount: number | null;
  findingCount: number | null;
  cmpVendorName: string | null;
  privacyPolicyPresent: boolean | null;
  consentAcceptObserved: boolean | null;
  consentRejectObserved: boolean | null;
  consentOptionsObserved: boolean | null;
  consentEvidenceStatus: "observed" | "not_observed" | "unknown";
  industry: string | null;
  primaryLanguage: string | null;
  scanOutcome: string | null;
  stopReasonCode: string | null;
  stopReasonDetail: string | null;
  stopReasonLabel: string | null;
  trancoRank: number | null;
  trancoListId: string | null;
  trancoSnapshotDate: string | null;
  egressId: string | null;
  egressProvider: string | null;
  durationMs: number | null;
  scoreSource: string | null;
  scoreVersion: string | null;
  scoreScoredAt: string | null;
};

async function measureReportProjectionPhase<T>(
  scanId: string,
  phase: string,
  run: () => T | Promise<T>
): Promise<T> {
  const startedAtMs = Date.now();
  let outcome: "completed" | "failed" = "completed";
  try {
    return await run();
  } catch (error) {
    outcome = "failed";
    throw error;
  } finally {
    const event = {
      durationMs: Date.now() - startedAtMs,
      event: "scan.report_projection.phase",
      outcome,
      phase,
      scanId
    };
    if (outcome === "failed") {
      console.warn(JSON.stringify(event));
    } else {
      console.info(JSON.stringify(event));
    }
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function booleanValue(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

function rawFirstLayerConsentChoices(scanRecord: ScanDetailResponse) {
  const runtimeArtifacts = record(scanRecord.runtimeArtifacts);
  const materializedRecord = scanRecord as unknown as Record<string, unknown>;
  const hybrid = record(materializedRecord.hybridRuntimeEvidence) ?? record(materializedRecord.hybrid_runtime_evidence);
  return [
    record(hybrid?.firstLayerConsentChoices),
    record(hybrid?.first_layer_consent_choices),
    record(record(runtimeArtifacts?.hybridRuntimeEvidence)?.firstLayerConsentChoices),
    record(record(runtimeArtifacts?.hybrid_runtime_evidence)?.first_layer_consent_choices),
    record(runtimeArtifacts?.firstLayerConsentChoices),
    record(runtimeArtifacts?.first_layer_consent_choices)
  ].find((value): value is Record<string, unknown> => Boolean(value));
}

function firstLayerConsentChoices(scanRecord: ScanDetailResponse) {
  return projectFirstLayerConsentChoices(rawFirstLayerConsentChoices(scanRecord) ?? null);
}

function canonicalConsentAssessment(scanRecord: ScanDetailResponse): ConsentControlAssessment | null {
  const runtimeArtifacts = record(scanRecord.runtimeArtifacts);
  const hybrid = record(runtimeArtifacts?.hybridRuntimeEvidence) ?? record(runtimeArtifacts?.hybrid_runtime_evidence);
  const candidates = [
    runtimeArtifacts?.consentControlAssessment,
    runtimeArtifacts?.consent_control_assessment,
    hybrid?.consentControlAssessment,
    hybrid?.consent_control_assessment,
    // The snapshot is a persisted projection and may contain an older valid
    // assessment while a fresh typed runtime artifact is being materialized.
    record(scanRecord.snapshot)?.consent_control_assessment,
  ];
  for (const candidate of candidates) {
    const parsed = consentControlAssessmentSchema.safeParse(candidate);
    if (parsed.success && parsed.data.scan.scanId === scanRecord.scan.id) return parsed.data;
  }
  const scanConfig = record(scanRecord.scan.scanConfigJson);
  if (scanConfig?.processor === LOCAL_V2_DAG_SCAN_PROCESSOR) return null;
  return deriveWs01ConsentControlAssessment({
    completedAt: scanRecord.scan.completedAt,
    firstLayerConsentChoices: rawFirstLayerConsentChoices(scanRecord) ?? null,
    requestedUrl: scanRecord.scan.scanFromValue,
    scanId: scanRecord.scan.id,
    scanStatus: scanRecord.scan.status,
  });
}

/** Validate optional child evidence before any concern, score or persisted projection. */
function prepareCanonicalConsentInput(scanRecord: ScanDetailResponse): ScanDetailResponse {
  if (scanRecord.scan.status !== "completed" ||
      record(scanRecord.scan.scanConfigJson)?.processor !== LOCAL_V2_DAG_SCAN_PROCESSOR) return scanRecord;
  const runtime = record(scanRecord.runtimeArtifacts);
  const hybrid = record(runtime?.hybridRuntimeEvidence) ?? record(runtime?.hybrid_runtime_evidence);
  const candidate = runtime?.consentControlAssessment ?? runtime?.consent_control_assessment ??
    hybrid?.consentControlAssessment ?? hybrid?.consent_control_assessment ??
    record(scanRecord.snapshot)?.consent_control_assessment;
  const parsed = consentControlAssessmentSchema.safeParse(candidate);
  const raw = record(candidate);
  if (parsed.success || !raw || !Object.hasOwn(raw, "californiaPrivacyReview")) return scanRecord;

  // Never weaken the strict contract or salvage an invalid parent. Excluding an
  // invalid optional child leaves independently verified parent evidence intact.
  const { californiaPrivacyReview: excluded, ...parent } = raw;
  const verifiedParent = consentControlAssessmentSchema.safeParse(parent);
  if (!verifiedParent.success || verifiedParent.data.scan.scanId !== scanRecord.scan.id) return scanRecord;
  const assessment = verifiedParent.data;
  console.warn(JSON.stringify({
    event: "scan.report_publication.child_excluded",
    version: "california-child-isolation.v1",
    scanId: scanRecord.scan.id,
    child: "californiaPrivacyReview",
    sourceHash: createHash("sha256").update(JSON.stringify(excluded) ?? "null").digest("hex"),
    issues: boundedPublicationSchemaIssues(parsed.error.issues).slice(0, 2),
  }));
  const canonicalHybrid = {
    ...hybrid,
    consentControlAssessment: assessment,
    consent_control_assessment: assessment,
  };
  return {
    ...scanRecord,
    snapshot: withCanonicalConsentAssessmentSnapshot(record(scanRecord.snapshot), assessment),
    runtimeArtifacts: {
      ...runtime,
      consentControlAssessment: assessment,
      consent_control_assessment: assessment,
      hybridRuntimeEvidence: canonicalHybrid,
      hybrid_runtime_evidence: canonicalHybrid,
    },
  };
}

function assertCanonicalConsentProjectionInput(
  scanRecord: ScanDetailResponse,
  assessment: ConsentControlAssessment | null
) {
  const scanConfig = record(scanRecord.scan.scanConfigJson);
  if (
    scanRecord.scan.status !== "completed" ||
    scanConfig?.processor !== LOCAL_V2_DAG_SCAN_PROCESSOR
  ) {
    return;
  }

  if (!assessment) {
    const runtime = record(scanRecord.runtimeArtifacts);
    const hybrid = record(runtime?.hybridRuntimeEvidence) ?? record(runtime?.hybrid_runtime_evidence);
    const candidate = runtime?.consentControlAssessment ?? runtime?.consent_control_assessment ??
      hybrid?.consentControlAssessment ?? hybrid?.consent_control_assessment ??
      record(scanRecord.snapshot)?.consent_control_assessment;
    const parsed = consentControlAssessmentSchema.safeParse(candidate);
    throw new ReportPublicationInvariantError(
      candidate == null ? "consent_assessment_missing" : "consent_assessment_invalid",
      "consent_assessment",
      {
        message: `Refusing to mark scan ${scanRecord.scan.id} report projection ready before ConsentControlAssessment v2 is materialized.`,
        issues: parsed.success ? [{code:"custom",path:["scan","scanId"]}] : parsed.error.issues,
      },
    );
  }
}

type ScanReportProjectionSource = {
  skipDomainRankLookup?: boolean;
  /** The authoritative new-publication path requires both actual posture scores. */
  enforceDualPostureScores?: boolean;
  snapshot?: unknown;
  runtimeArtifacts?: unknown;
};

export class ScanReportProjectionNotReadyError extends Error {
  constructor(scanId: string, reason: string) {
    super(`Scan ${scanId} canonical report projection is not ready: ${reason}.`);
    this.name = "ScanReportProjectionNotReadyError";
  }
}

export class StaleScanReportProjectionSourceError extends Error {
  constructor(scanId: string) {
    super(`Refusing to publish stale report projection source for scan ${scanId}.`);
    this.name = "StaleScanReportProjectionSourceError";
  }
}

function assertCanonicalReportProjectionReady(scanRecord: ScanDetailResponse) {
  const scanConfig = record(scanRecord.scan.scanConfigJson);
  if (scanConfig?.processor !== LOCAL_V2_DAG_SCAN_PROCESSOR) return;
  if (!scanRecord.signalEnrichmentWorkflow.mergedSignalsReady) {
    throw new ScanReportProjectionNotReadyError(scanRecord.scan.id, "signal merge is incomplete");
  }
  if (!scanRecord.signalEnrichmentWorkflow.findingsReady) {
    throw new ScanReportProjectionNotReadyError(scanRecord.scan.id, "unified findings are incomplete");
  }
}

function sourceHash(
  scanRecord: ScanDetailResponse,
  value: ProjectionValue,
  source: ScanReportProjectionSource = {},
) {
  const snapshot = record(scanRecord.snapshot);
  const hashableSnapshot = snapshot
    ? Object.fromEntries(
        Object.entries(snapshot).filter(([key]) =>
          !key.startsWith("report_projection_")
        )
      )
    : null;
  const distinctSourceSnapshot = source.snapshot === scanRecord.snapshot
    ? null
    : source.snapshot ?? null;
  const distinctSourceRuntimeArtifacts = source.runtimeArtifacts === scanRecord.runtimeArtifacts
    ? null
    : source.runtimeArtifacts ?? null;
  return createHash("sha256")
    .update(JSON.stringify({
      scan: scanRecord.scan,
      snapshot: hashableSnapshot,
      runtimeArtifacts: scanRecord.runtimeArtifacts,
      retainedPrivacyNotice: scanRecord.retainedPrivacyNotice,
      sourceSnapshot: distinctSourceSnapshot,
      sourceRuntimeArtifacts: distinctSourceRuntimeArtifacts,
      value
    }))
    .digest("hex");
}

export async function loadScanReportProjectionRows(scanIds: string[]) {
  const ids = [...new Set(scanIds.filter((value) => /^[0-9a-f-]{36}$/i.test(value)))];
  if (!ids.length) {
    return new Map<string, ScanReportProjectionRow>();
  }

  const result = await query<ScanReportProjectionRow>(
    `select scan_id,
            access_posture_class,
            admin_industry_label,
            certscore_overall,
            cmp_vendor_name,
            consent_accept_observed,
            consent_assessment_computed_at,
            consent_assessment_source_hash,
            consent_assessment_status,
            consent_assessment_version,
            consent_control_assessment,
            consent_control_evidence,
            consent_coverage_status,
            consent_evidence_status,
            consent_options_observed,
            consent_reject_observed,
            consent_surface_status,
            duration_ms,
            egress_id,
            egress_type,
            highest_successful_tier,
            privacy_policy_present,
            report_finding_count,
            report_projection_computed_at,
            report_projection_error,
            report_projection_source_hash,
            report_projection_status,
            report_projection_version,
            scan_no_go_assessment,
            scan_outcome,
            scan_timestamp,
            stop_reason_code,
            stop_reason_detail,
            stop_reason_label,
            score_coverage_confidence,
            score_coverage_ratio,
            score_scored_at,
            score_source,
            score_version,
            site_language_primary,
            stop_tier,
            top_finding_count,
            total_signals,
            tranco_list_id,
            tranco_rank,
            tranco_snapshot_date,
            visual_access_review
       from public.scan_snapshots
      where scan_id = any($1::uuid[])`,
    [ids],
    { readOnly: true }
  );

  return new Map(result.rows.map((row) => [row.scan_id, row] as const));
}

export async function deriveScanReportProjection(
  scanRecord: ScanDetailResponse,
  source: ScanReportProjectionSource = {}
) {
  scanRecord = prepareCanonicalConsentInput(scanRecord);
  const snapshot = record(scanRecord.snapshot);
  const sourceSnapshot = record(source.snapshot) ?? snapshot;
  const noGo = projectScanReportNoGo(scanRecord);
  const assessment = canonicalConsentAssessment(scanRecord);
  const canonicalRuntimeArtifacts = assessment
    ? withPersistedFirstLayerConsentEvidence(
        record(scanRecord.runtimeArtifacts) ?? {},
        { consent_control_assessment: assessment }
      )
    : scanRecord.runtimeArtifacts;
  const projectionScanRecord: ScanDetailResponse = canonicalRuntimeArtifacts === scanRecord.runtimeArtifacts
    ? scanRecord
    : {
        ...scanRecord,
        runtimeArtifacts: canonicalRuntimeArtifacts,
        snapshot: withCanonicalConsentAssessmentSnapshot(record(scanRecord.snapshot), assessment),
      };
  const reportState = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "unified_finding_state",
    () => debugBuildScanReportUnifiedFindingStateForScan(
      projectionScanRecord as unknown as Record<string, unknown>,
      {
        onPhase: (phase, durationMs) => console.info(JSON.stringify({
          durationMs: Math.round(durationMs),
          event: "scan.report_projection.unified_phase",
          phase,
          scanId: scanRecord.scan.id
        }))
      }
    )
  );
  const executiveFindingsProjection = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "executive_findings_projection",
    () => projectExecutiveFindingsFromUnifiedPackets(reportState.globalUnifiedFindings)
  );
  const runtimeCookieRows = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "runtime_cookie_inventory",
    () => buildRuntimeCookieInventory({
      runtimeArtifacts: projectionScanRecord.runtimeArtifacts
    }).rows
  );
  const presentationSummary = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "presentation_summary",
    () => deriveCertScoreFindings(projectionScanRecord)
  );
  const runtimeTrackerPriorityRows = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "runtime_tracker_inventory",
    () => buildTrackerInventoryGroupRows(
      buildTrackerInventoryRows({
        domains: scanRecord.trackerVendors.flatMap((vendor) => vendor.scriptHost ? [vendor.scriptHost] : []),
        firstPartyDomain: scanRecord.scan.domainHostname ?? presentationSummary.requestedHost,
        preConsentVendors: presentationSummary.preConsentVendorNames,
        resolvedVendors: presentationSummary.resolvedVendorNames,
        sessionReplayVendors: presentationSummary.sessionReplayVendorNames,
        trackerVendors: scanRecord.trackerVendors,
        topObservedEntities: presentationSummary.topObservedEntities,
        unresolvedHosts: presentationSummary.unresolvedVendorHosts
      }).filter(isTimedPreConsentInventoryRow)
    ).map((row) => ({
      domains: row.domains,
      firstSeenMs: row.firstSeenMs,
      party: row.party,
      priority: row.priority,
      purpose: row.purpose,
      requestCount: row.requestCount ?? null,
      regulatoryRelevance: row.regulatoryRelevance,
      vendor: row.vendor
    }))
  );
  const checklist = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "checklist_projection",
    () => deriveSharedScanDetailGdprEprivacyCoverageChecklist({
      coverageLimited: false,
      events: projectionScanRecord.events,
      normalizedConcerns: reportState.normalizedConcerns,
      policyEnrichmentCount: projectionScanRecord.policyEnrichment.length,
      projectedFindings: executiveFindingsProjection.findings,
      runtimeArtifacts: projectionScanRecord.runtimeArtifacts,
      runtimeCookieRows,
      runtimeTrackerPriorityRows,
      scanCompleted: projectionScanRecord.scan.status === "completed",
      snapshot: projectionScanRecord.snapshot,
      unifiedFindings: reportState.globalUnifiedFindings
    })
  );
  const canonicalScore = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "canonical_score",
    () => projectionScanRecord.scan.status === "completed"
      ? deriveCanonicalOverallScoreForReport({
          scanRecord: projectionScanRecord,
          checklistRows: checklist,
          unifiedFindings: reportState.globalUnifiedFindings
        })
      : null
  );
  const canonicalHighPriorityFindings = selectCanonicalHighPriorityFindings(
    buildChecklistConcernTopFindings(checklist)
  );
  const visibleCanonicalHighPriorityFindings = filterVisibleExecutiveTopFindings(
    canonicalHighPriorityFindings
  );
  const choices = firstLayerConsentChoices(projectionScanRecord);
  assertCanonicalConsentProjectionInput(scanRecord, assessment);
  const trancoFromConfig = trancoRankFromScanConfig(scanRecord.scan.scanConfigJson);
  const trancoMetadata = source.skipDomainRankLookup ? null : await measureReportProjectionPhase(
    scanRecord.scan.id,
    "tranco_lookup",
    () => lookupTrancoRankMetadata({
      hostname: scanRecord.scan.domainHostname,
      normalizedUrl: null
    })
  );
  const industry = stringValue(scanRecord.domainBenchmark?.industry) ?? stringValue(sourceSnapshot?.admin_industry_label) ?? stringValue(snapshot?.admin_industry_label);
  const score = resolveScanReportScore(projectionScanRecord, canonicalScore ?? numberValue(snapshot?.certscore_overall));
  if (source.enforceDualPostureScores) {
    const withdrawal = readStartingPageWithdrawal(projectionScanRecord.runtimeArtifacts, projectionScanRecord.scan.id);
    const california = deriveCaliforniaRegulatoryScore({ assessment: readCaliforniaPrivacyReviewFromConsent(assessment),
      checklistRows: checklist, unifiedFindings: reportState.globalUnifiedFindings, withdrawalPages: withdrawal ? [withdrawal] : [] });
    assertReportablePostureScores({ eu: score, california: california.score, noGo: Boolean(noGo) });
  }
  const egressId = shouldUseLocalV2DagScanTool() ? null : stringValue(sourceSnapshot?.egress_id) ?? stringValue(snapshot?.egress_id);
  const egressProvider = shouldUseLocalV2DagScanTool() ? null : stringValue(sourceSnapshot?.egress_type) ?? stringValue(snapshot?.egress_type);

  const value: ProjectionValue = {
    score,
    topFindingCount: noGo ? 0 : visibleCanonicalHighPriorityFindings.length,
    findingCount: noGo ? 0 : reportState.globalUnifiedFindings.length || numberValue(snapshot?.report_finding_count),
    cmpVendorName: stringValue(snapshot?.cmp_vendor_name),
    privacyPolicyPresent: booleanValue(sourceSnapshot?.privacy_policy_present) ?? booleanValue(snapshot?.privacy_policy_present),
    consentAcceptObserved: assessment
      ? assessment.controls.accept.state === "observed" ? true : assessment.controls.accept.state === "not_observed" ? false : null
      : choices?.retained ? choices.accept : null,
    consentRejectObserved: assessment
      ? assessment.controls.reject.state === "observed" ? true : assessment.controls.reject.state === "not_observed" ? false : null
      : choices?.retained ? choices.reject : null,
    consentOptionsObserved: assessment
      ? assessment.controls.options.state === "observed" ? true : assessment.controls.options.state === "not_observed" ? false : null
      : choices?.retained ? choices.options : null,
    consentEvidenceStatus: assessment
      ? assessment.surface.status === "observed_actionable" || assessment.surface.status === "observed_non_actionable"
        ? "observed"
        : assessment.surface.status === "not_observed"
          ? "not_observed"
          : "unknown"
      : choices?.retained ? "observed" : "unknown",
    industry,
    primaryLanguage: stringValue(snapshot?.site_language_primary),
    scanOutcome: stringValue(sourceSnapshot?.scan_outcome),
    stopReasonCode: stringValue(sourceSnapshot?.stop_reason_code),
    stopReasonDetail: stringValue(sourceSnapshot?.stop_reason_detail),
    stopReasonLabel: stringValue(sourceSnapshot?.stop_reason_label),
    trancoRank: trancoFromConfig ?? trancoMetadata?.rank ?? null,
    trancoListId: trancoMetadata?.sourceListId ?? null,
    trancoSnapshotDate: trancoMetadata?.sourceUpdatedAt?.slice(0, 10) ?? null,
    egressId,
    egressProvider,
    durationMs: numberValue(scanRecord.scan.durationMs),
    scoreSource: canonicalScore === null ? (score === null ? null : "legacy.scan_snapshot") : CANONICAL_OVERALL_SCORE_SOURCE,
    scoreVersion: canonicalScore === null ? null : CANONICAL_OVERALL_SCORE_VERSION,
    scoreScoredAt: noGo ? null : scanRecord.scan.completedAt
  };
  if (!scanRecord.scan.completedAt) {
    throw new ScanReportProjectionNotReadyError(scanRecord.scan.id, "completion time is missing");
  }
  const legacyScoreAssessment = deriveRegulatoryCoverageScore({
    framework: "gdpr_eprivacy",
    rows: checklist
  });
  const indexedChecklistEvidence = indexChecklistPolicyEvidence(checklist);
  const ownerUnifiedFindings = buildScanReportUnifiedFindingsFromState(reportState);
  const collectionSurfaceAssessmentCandidate =
    record(projectionScanRecord.runtimeArtifacts)?.collectionSurfaceAssessment ??
    record(projectionScanRecord.runtimeArtifacts)?.collection_surface_assessment;
  const collectionSurfaceAssessment = collectionSurfaceAssessmentSchema.safeParse(
    collectionSurfaceAssessmentCandidate
  );
  const canonicalReportProjection: PersistedCanonicalReportProjection = {
    artifactVersion: PERSISTED_CANONICAL_REPORT_PROJECTION_VERSION,
    consentControlSummary: projectConsentControlReport(retainedConsentAssessment(projectionScanRecord), scanRecord.scan.id),
    checklistPresentation: buildGdprEprivacyChecklistPresentation(checklist),
    checklistRows: indexedChecklistEvidence.rows,
    collectionSurfaceAssessment: collectionSurfaceAssessment.success
      ? collectionSurfaceAssessment.data
      : null,
    preConsentBrowserStorageProjection: buildPreConsentBrowserStorageProjection({
      runtimeArtifacts: projectionScanRecord.runtimeArtifacts,
      scanId: scanRecord.scan.id,
    }),
    derivedContext: reportState.derivedContext,
    evidenceIndex: indexedChecklistEvidence.evidenceIndex,
    globalUnifiedFindings: reportState.globalUnifiedFindings,
    legacyScoreAssessmentInput: buildLegacyGdprEprivacyVersionedAssessmentInput({
      assessment: { ...legacyScoreAssessment, score: resolveScanReportScore(projectionScanRecord, legacyScoreAssessment.score) },
      checklistRows: checklist,
      scanId: scanRecord.scan.id,
      scoredAt: scanRecord.scan.completedAt,
      unifiedFindings: reportState.globalUnifiedFindings
    }),
    normalizedConcerns: reportState.normalizedConcerns ?? [],
    ownerUnifiedFindingIds: ownerUnifiedFindings.map((finding) => finding.unifiedFindingId),
    // V3 persists each display packet once. The accessor restores the
    // owner-specific ordering from ownerUnifiedFindingIds for existing callers.
    ownerUnifiedFindings: [],
    topFindingIds: noGo ? [] : visibleCanonicalHighPriorityFindings.map((finding) => finding.id)
  };
  if (!isGdprEprivacyChecklistPresentation(canonicalReportProjection.checklistPresentation)) {
    throw new ScanReportProjectionNotReadyError(
      scanRecord.scan.id,
      "GDPR Transparency checklist presentation is not canonical"
    );
  }

  return { canonicalReportProjection, value, canonicalInputRecord: scanRecord };
}

export async function persistScanReportProjection(
  scanRecord: ScanDetailResponse,
  source: ScanReportProjectionSource = {}
) {
  assertCanonicalReportProjectionReady(scanRecord);
  const originalSourceRecord = scanRecord;
  const { canonicalReportProjection, value, canonicalInputRecord } = await deriveScanReportProjection(scanRecord, source);
  scanRecord = canonicalInputRecord;
  const snapshot = record(scanRecord.snapshot);
  const sourceSnapshot = record(source.snapshot) ?? snapshot;
  const sourceRuntimeArtifacts = record(source.runtimeArtifacts) ?? record(scanRecord.runtimeArtifacts);
  const assessment = canonicalConsentAssessment(scanRecord);
  assertCanonicalConsentProjectionInput(scanRecord, assessment);
  const consentControlEvidence = buildPersistedFirstLayerConsentEvidence(
    rawFirstLayerConsentChoices(scanRecord) ?? null
  );
  const projectionWasAlreadyReady = isCurrentScanReportProjectionReady(snapshot);
  const scanNoGoAssessment = record(sourceRuntimeArtifacts?.scan_no_go_assessment) ?? record(sourceRuntimeArtifacts?.scanNoGoAssessment) ?? record(sourceSnapshot?.scan_no_go_assessment);
  const visualAccessReview = record(sourceRuntimeArtifacts?.visual_access_review) ?? record(sourceRuntimeArtifacts?.visualAccessReview) ?? record(sourceSnapshot?.visual_access_review);
  const hash = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "source_hash",
    () => sourceHash(originalSourceRecord, value, source)
  );
  const projectedSnapshot = {
    ...withCanonicalConsentAssessmentSnapshot(record(scanRecord.snapshot), assessment),
    certscore_overall: value.score,
    cmp_vendor_name: value.cmpVendorName,
    consent_accept_observed: value.consentAcceptObserved,
    consent_evidence_status: value.consentEvidenceStatus,
    consent_options_observed: value.consentOptionsObserved,
    consent_reject_observed: value.consentRejectObserved,
    privacy_policy_present: value.privacyPolicyPresent,
    report_finding_count: value.findingCount,
    score_scored_at: value.scoreScoredAt,
    score_source: value.scoreSource,
    score_version: value.scoreVersion,
    top_finding_count: value.topFindingCount
  };
  // The verified local-v2 bundle materializer sets this count from the
  // assessed homepage outcome. A missing count is not evidence of a page.
  const materializedPagesScanned = getLocalV2DagReportInput(scanRecord)
    ? numberValue(sourceSnapshot?.pages_scanned)
    : null;
  const persistedProjection = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "payload_normalize_and_serialize",
    async () => {
      const record = await externalizeRuntimeGraphForPersistence({ ...scanRecord, snapshot: projectedSnapshot });
      let auditPrivacyForm: string | undefined;
      if (process.env.CERTSCORE_AUDIT_PRIVACY_FORM_PROJECTION_ENABLED === "1" && !projectScanReportNoGo(record)) {
        try {
          const { buildPrivacyFormProjection } = await import("./privacy-form-audit-receipt");
          auditPrivacyForm = buildPrivacyFormProjection({ ...record, canonicalReportProjection });
        } catch (error) {
          console.warn(JSON.stringify({ event: "scan.audit_privacy_form_projection.failed", scanId: record.scan.id,
            reason: error instanceof Error ? error.name : "UnknownError" }));
        }
      }
      let auditPolicyProvenance: unknown;
      if (process.env.CERTSCORE_AUDIT_POLICY_PROVENANCE_ENABLED === "1" && !projectScanReportNoGo(record)) {
        try {
          const { buildAuditPolicyProvenance } = await import("../../../../packages/certscore-contracts/src/audit-policy-provenance");
          auditPolicyProvenance = buildAuditPolicyProvenance(record, SCAN_REPORT_PROJECTION_VERSION, hash);
        } catch (error) {
          console.warn(JSON.stringify({ event: "scan.audit_policy_provenance.failed", scanId: record.scan.id,
            reason: error instanceof Error ? error.name : "UnknownError" }));
        }
      }
      return buildPersistedScanReportProjection(record, { canonicalReportProjection, auditPrivacyForm, auditPolicyProvenance });
    }
  );
  const generation = getScanReportProjectionGeneration(scanRecord);

  const persistence = await measureReportProjectionPhase(
    scanRecord.scan.id,
    "database_persist",
    () => query(
    `insert into public.scan_snapshots (
       scan_id, organization_id, domain_id, pages_requested, pages_scanned, homepage_fetch_status,
       certscore_overall, admin_industry_label, top_finding_count,
       report_finding_count, site_language_primary, scan_outcome,
       stop_reason_code, stop_reason_detail, stop_reason_label,
       privacy_policy_present, cmp_vendor_name, tranco_rank,
       tranco_list_id, tranco_snapshot_date, egress_id, egress_type,
       duration_ms, score_source, score_version, score_scored_at,
       consent_accept_observed, consent_reject_observed, consent_options_observed,
       consent_evidence_status, consent_control_evidence,
       consent_control_assessment, consent_assessment_version,
       consent_assessment_status, consent_assessment_computed_at,
       consent_assessment_source_hash, consent_coverage_status,
       consent_surface_status,
       scan_no_go_assessment, visual_access_review,
       report_projection_version, report_projection_status,
       report_projection_computed_at, report_projection_source_hash,
       report_projection_error, report_projection_payload,
       report_projection_payload_sha256, report_projection_payload_size_bytes
     )
     select s.id, s.organization_id, s.domain_id,
            greatest(coalesce(s.pages_requested, s.pages_scanned, 1), 1),
            coalesce($44::int, s.pages_scanned, 0), coalesce($45::text, 'skipped'),
            $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15::date, $16, $17, $18, $19, $20, $21::timestamptz,
            $22, $23, $24, $25, $26::jsonb,
            $31::jsonb, $32, $33, $34::timestamptz, $35, $36, $37,
            $27::jsonb, $28::jsonb,
            $29, 'ready', now(), $30, null,
            $38::jsonb, $39, $40
       from public.scans s
      where s.id = $1::uuid
        and s.domain_id is not null
        and (
          select count(*)
            from public.scan_events source_events
           where source_events.scan_id = s.id
             and not (source_events.event_type = any($43::text[]))
        ) = $41::bigint
        and coalesce((
              select source_events.id::text
                from public.scan_events source_events
               where source_events.scan_id = s.id
                 and not (source_events.event_type = any($43::text[]))
               order by source_events.created_at desc, source_events.id desc
               limit 1
            ), '') = coalesce($42::text, '')
     on conflict (scan_id) do update
       set pages_scanned = excluded.pages_scanned,
           homepage_fetch_status = case when $44::int is null then scan_snapshots.homepage_fetch_status else excluded.homepage_fetch_status end,
           certscore_overall = excluded.certscore_overall,
           admin_industry_label = excluded.admin_industry_label,
           top_finding_count = excluded.top_finding_count,
           report_finding_count = excluded.report_finding_count,
           site_language_primary = coalesce(excluded.site_language_primary, scan_snapshots.site_language_primary),
           scan_outcome = excluded.scan_outcome,
           stop_reason_code = excluded.stop_reason_code,
           stop_reason_detail = excluded.stop_reason_detail,
           stop_reason_label = excluded.stop_reason_label,
           privacy_policy_present = excluded.privacy_policy_present,
           cmp_vendor_name = excluded.cmp_vendor_name,
           tranco_rank = coalesce(excluded.tranco_rank, scan_snapshots.tranco_rank),
           tranco_list_id = coalesce(excluded.tranco_list_id, scan_snapshots.tranco_list_id),
           tranco_snapshot_date = coalesce(excluded.tranco_snapshot_date, scan_snapshots.tranco_snapshot_date),
           egress_id = excluded.egress_id,
           egress_type = excluded.egress_type,
           duration_ms = excluded.duration_ms,
           score_source = excluded.score_source,
           score_version = excluded.score_version,
           score_scored_at = excluded.score_scored_at,
           consent_accept_observed = excluded.consent_accept_observed,
           consent_reject_observed = excluded.consent_reject_observed,
           consent_options_observed = excluded.consent_options_observed,
           consent_evidence_status = excluded.consent_evidence_status,
           consent_control_evidence = excluded.consent_control_evidence,
           consent_control_assessment = excluded.consent_control_assessment,
           consent_assessment_version = excluded.consent_assessment_version,
           consent_assessment_status = excluded.consent_assessment_status,
           consent_assessment_computed_at = excluded.consent_assessment_computed_at,
           consent_assessment_source_hash = excluded.consent_assessment_source_hash,
           consent_coverage_status = excluded.consent_coverage_status,
           consent_surface_status = excluded.consent_surface_status,
           scan_no_go_assessment = coalesce(excluded.scan_no_go_assessment, scan_snapshots.scan_no_go_assessment),
           visual_access_review = coalesce(excluded.visual_access_review, scan_snapshots.visual_access_review),
           report_projection_version = excluded.report_projection_version,
           report_projection_status = excluded.report_projection_status,
           report_projection_computed_at = excluded.report_projection_computed_at,
           report_projection_source_hash = excluded.report_projection_source_hash,
           report_projection_error = excluded.report_projection_error,
           report_projection_payload = excluded.report_projection_payload,
           report_projection_payload_sha256 = excluded.report_projection_payload_sha256,
           report_projection_payload_size_bytes = excluded.report_projection_payload_size_bytes`,
    [
      scanRecord.scan.id,
      value.score,
      value.industry,
      value.topFindingCount,
      value.findingCount,
      value.primaryLanguage,
      value.scanOutcome,
      value.stopReasonCode,
      value.stopReasonDetail,
      value.stopReasonLabel,
      value.privacyPolicyPresent,
      value.cmpVendorName,
      value.trancoRank,
      value.trancoListId,
      value.trancoSnapshotDate,
      value.egressId,
      value.egressProvider,
      value.durationMs,
      value.scoreSource,
      value.scoreVersion,
      value.scoreScoredAt,
      value.consentAcceptObserved,
      value.consentRejectObserved,
      value.consentOptionsObserved,
      value.consentEvidenceStatus,
      consentControlEvidence ? JSON.stringify(sanitizeJsonbValue(consentControlEvidence)) : null,
      scanNoGoAssessment ? JSON.stringify(sanitizeJsonbValue(scanNoGoAssessment)) : null,
      visualAccessReview ? JSON.stringify(sanitizeJsonbValue(visualAccessReview)) : null,
      SCAN_REPORT_PROJECTION_VERSION,
      hash,
      assessment ? JSON.stringify(sanitizeJsonbValue(assessment)) : null,
      assessment?.artifactVersion ?? null,
      assessment?.assessmentStatus ?? null,
      assessment?.provenance.computedAt ?? null,
      assessment?.provenance.sourceHash ?? null,
      assessment?.coverage.status ?? null,
      assessment?.surface.status ?? null,
      persistedProjection.serialized,
      persistedProjection.sha256,
      persistedProjection.sizeBytes,
      generation.eventCount,
      generation.latestEventId,
      [...SCAN_REPORT_PROJECTION_NON_SOURCE_EVENT_TYPES],
      materializedPagesScanned,
      materializedPagesScanned !== null ? stringValue(sourceSnapshot?.homepage_fetch_status) : null
    ]
    )
  );

  if (persistence.rowCount !== 1) {
    throw new StaleScanReportProjectionSourceError(scanRecord.scan.id);
  }

  if (materializedPagesScanned !== null) {
    await query(
      `update public.scans
          set pages_scanned = $2::int
        where id = $1::uuid
          and pages_scanned is distinct from $2::int`,
      [scanRecord.scan.id, materializedPagesScanned]
    );
  }

  // The projection payload is already normalized in memory. Priming this
  // bounded generation-keyed cache adds no database read or serialization to
  // finalization and cannot serve stale content after a source-hash change.
  primeCompletedReportProjectionCache({
    generation: hash,
    scanId: scanRecord.scan.id,
    value: persistedProjection.report,
  });

  if (!projectionWasAlreadyReady) {
    const completionToProjectionMs = completionToReportProjectionMs(scanRecord.scan.completedAt);
    const event = {
      completionToProjectionMs,
      event: "scan.report_projection.ready",
      payloadSizeBytes: persistedProjection.sizeBytes,
      projectionVersion: SCAN_REPORT_PROJECTION_VERSION,
      scanId: scanRecord.scan.id
    };
    if (
      completionToProjectionMs !== null &&
      completionToProjectionMs > REPORT_PROJECTION_READY_WARNING_MS
    ) {
      console.warn(JSON.stringify(event));
    } else {
      console.info(JSON.stringify(event));
    }
  }

  await maybePublishLocalPrivacyFormAuditReceipt(scanRecord.scan, {
    report_projection_version: SCAN_REPORT_PROJECTION_VERSION,
    report_projection_status: "ready",
    report_projection_source_hash: hash,
    report_projection_payload: persistedProjection.payload,
    report_projection_payload_sha256: persistedProjection.sha256,
    report_projection_payload_size_bytes: persistedProjection.sizeBytes,
  });

  return value;
}
