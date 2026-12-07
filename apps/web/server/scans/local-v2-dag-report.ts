import { projectStandardWithdrawal } from "./withdrawal-assessment";
import { projectScoredPostRefusalEvidence } from "./reject-identifier-projection";
import {buildAuditComparisonDelivery,readAuditComparisonDelivery,type AuditComparisonDelivery} from '../../../../packages/certscore-contracts/src/audit-comparison';
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import { crossPageRejectEvidenceForScan, fullSiteCrossPageRejectForScan, projectAuditNavigationBlock, readBoundGpcCmpStateComparison } from "@certscore/contracts";
import {reviewedOptOutPolicyOwner,reviewedOptOutPolicyRedirect} from "@certscore/contracts";
import {assessGpcPotentialRisk, type CaliforniaPotentialRiskAssessment} from "../../lib/scans/california-potential-risk-policy";
import {withPropertySaleSharingSource} from "../../lib/scans/property-sale-sharing-source";
import { buildFirstLayerRejectPathProjection } from "./scan-report-consent-projection";
import {sanitizeEvidenceRequestUrl, sanitizeEvidenceRequestPath} from "@certscore/contracts";
import { projectGoogleConsentModeRequest } from "../../lib/scans/google-consent-mode-assessment";
import { reportArtifactIdentityKey, verifyReportArtifactTransfer } from "../../../../packages/shared/src/report-artifact-transfer";
import { withVerifiedConsentVisualSource } from "./consent-visual-provenance";
import { deriveConsentScreenshotCrops } from "./consent-banner-crop";
import { createVerifiedPolicyTextCache } from "./verified-policy-text-cache";
import { decodeBoundedPolicyText } from "./policy-text-decoding";
import { postAcceptEvidencePacketSchema } from "@certscore/contracts";
import { projectPostAcceptForms, projectVerifiedPostAcceptForms } from "../../lib/scans/post-accept-form-projection";
import type { CollectionSurfaceTableRow } from "../../lib/scans/collection-surface-table-row";
import { boundMaterializedPrivacyNoticeEvidence, historicalPrivacyNoticeReportEvidence } from "./privacy-notice-report-evidence";
import { buildHistoricalPrivacyNoticeReview, type HistoricalNoticeDocument } from "./historical-privacy-notice-review";
import { checkOutdatedTransferDisclosure, OUTDATED_TRANSFER_DISCLOSURE_POLICY } from "../../lib/scans/outdated-transfer-disclosure-policy";
import { POLICY_SUPPLEMENT_DISPOSITION, TRANSFER_FRAMEWORK_REASON, type TransferFrameworkAssessment } from "../../../../packages/certscore-contracts/src/audit-policy-provenance";
import { projectPrivacyAuditEvidenceForMaterialization } from "./privacy-audit-projection";
import { projectCaliforniaPrivacyReview } from "./california-privacy-review-projection";
import { projectOptOutLaneOutcome } from "./opt-out-lane-projection";
import { projectCaliforniaObservedScoreBasis } from "./california-observed-score-basis";
import { isConsentControlInteractionEligible } from "@certscore/contracts";
import { readGpcActivityComparison } from "../../lib/scans/gpc-activity-comparison";
import { ReportPublicationInvariantError } from "./report-publication-invariant";
import { projectFormDestinations } from "./form-destination-projection";
import { assessCmsSecurityProjection } from "./cms-security-projection";
import { projectSiteIntegrity } from "./site-integrity-projection";
import { projectCaliforniaTransport } from "./california-transport-projection";
import { projectDocumentHstsEvidence } from "../../lib/scans/document-hsts-evidence";
import { projectOriginBoundBrowserStorage } from "./pre-consent-browser-storage-projection";
import { retainedCookieInventoryIdentity } from "../../lib/scans/retained-cookie-inventory-identity";
import { projectRetainedCookieRetention } from "../../lib/scans/retained-cookie-retention-evidence";
import { projectSiteMetadata } from "./site-metadata-projection";
import { projectAccessibilityAudit, projectPreferenceAccessibilityAudit, accessibilityExamples } from "./accessibility-audit-projection";
import "server-only";
import { retainedPolicySectionHeading } from "../../lib/scans/retained-policy-source";
import { embeddedCookieDisclosureSchema, findEmbeddedCookieDisclosure, type EmbeddedCookieDisclosure } from "../../lib/scans/embedded-cookie-disclosure";
import { projectRuntimeEvidenceGraphs } from "./runtime-evidence-graph-projection";

import { GetObjectCommand, S3Client, type GetObjectCommandOutput } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { verifiedPostAcceptFormSnapshotForRow, verifyPostAcceptPacketFormImages, verifiedFormSnapshots } from "./form-snapshot-evidence";
import { lstat, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getDomain as getTldtsDomain } from "tldts";
import { projectGdprNarrowPosture } from "./gdpr-narrow-projection";
import { bindNarrowGeometry } from "./gdpr-narrow-geometry";
import {
  article13DisclosureRejectReason as sharedArticle13DisclosureRejectReason,
  assessRuntimeVisitSnapshot,
  reviewedRuntimeViewport,
  RUNTIME_VIEWPORT_ID,
  classifyRuntimeErrorPage,
  isAmazonShoppingInterstitial,
  assessArticle13PolicyTextQuality,
  looksLikeArticle13CodeOrConfigText,
  classifyConsentControlLabel,
  consentSessionAccessLimited,
  hasUnresolvedConsentDecision,
  UNRESOLVED_CONSENT_DECISION,
  classifyTransportHttpProbeOutcome,
  COLLECTION_SURFACE_ASSESSMENT_VERSION,
  collectionSurfaceAssessmentSchema,
  type CollectionSurfaceAssessment,
  type ConsentControlAssessment,
  deriveConsentSurfaceInspectionOutcome,
  derivePolicySurfaceInspectionOutcome,
  evaluateLegalFrameworkValidity,
  hasStaleLegalFrameworkReference,
  MIN_GDPR_TRANSPARENCY_ABSENCE_POLICY_TEXT_CHARS,
  MIN_GDPR_TRANSPARENCY_POLICY_TEXT_CHARS,
  canonicalPolicyDocumentBrandRelationship,
  policyTextEvidenceProjectionSchema,
  projectPostAcceptEvidenceForReport,
  postAcceptReportProjectionSchema,
  postRefusalReportProjectionSchema,
  POST_ACCEPT_REPORT_PROJECTION_VERSION,
  POST_REFUSAL_REPORT_PROJECTION_VERSION,
  CLICK_RECEIPT_OBSERVATION_UNAVAILABLE,
  CHOICE_PATH_EXECUTION_POLICY,
  type VerifiedChoiceClickReceipt,
  SUPPORTED_GDPR_TRANSPARENCY_LOCALES,
  type CanonicalEvidenceBundle,
  type NormalizedVendorObservation,
  type PolicyTextEvidenceProjection,
  type PolicySurfaceInspectionOutcome
} from "@certscore/contracts";
import {
  isCanonicalIdSyncEndpoint,
  resolveCanonicalServicePurpose,
  resolveVendorDisplayCategory,
  resolveVendorObservations,
  type VendorResolverInput
} from "@certscore/vendor-resolver";
import { crawlDisplayUrl, isScanNoGoSnapshotOutcome, resolveScanNoGoPresentation } from "@website-signal-risk-scanner/shared";
import { findRuntimeRequestOwner } from "../../lib/scans/runtime-vendor-ownership";
import {
  adaptGdprTransparencyTopicCandidatesForProduction,
  type GdprTransparencyTopicEvidenceAdapterResult
} from "../../lib/scans/gdpr-transparency-topic-evidence-adapter";
import {
  GDPR_TRANSPARENCY_MULTILINGUAL_ARTICLE13_PROFILE,
  gdprTransparencyProductionEvidenceProfileEnabled,
  normalizeGdprTransparencyProductionEvidenceProfile,
  type GdprTransparencyProductionEvidenceProfile
} from "../../lib/scans/gdpr-transparency-production-profile";
import { getProductionPolicyModelReviewRevision } from "../../lib/scans/policy-model-review-revision";
import { buildPostRefusalRuntimeProjection } from "../../lib/scans/post-refusal-runtime-projection";
import { buildPostAcceptRuntimeProjection } from "../../lib/scans/post-accept-runtime-projection";
import {
  findRuntimeCanonicalEntityOwner,
} from "../../lib/scans/runtime-vendor-ownership";
import {
  inferDirectEndpointVendorFromUrl,
  isPromotionGradePreconsentRequestRow
} from "../../lib/scans/preconsent-public-evidence";
import { guessPrimaryLanguage } from "../../lib/scans/primary-language";
import { BoundedPromiseCache } from "../performance/bounded-promise-cache";
import { withServerTiming } from "../performance/log-server-timing";
import type { ScanDetailResponse } from "./get-scan-by-id";
import { deriveMaterializedConsentControlAssessment, deriveLaneOwnedConsentSurfaceInspection } from "./consent-control-assessment-projector";
import {
  LOCAL_V2_DAG_LAMBDA_AWS_REGION,
  isLocalV2DagLambdaAwsRegion,
  LOCAL_V2_DAG_SCAN_PROCESSOR,
  LOCAL_V2_DAG_SCANNER_EXECUTION_MODE,
  LOCAL_V2_DAG_WC01_PROJECTION_MODE,
  LOCAL_V2_DAG_WC01_PROJECTION_VERSION,
  shouldUseLocalV2DagScanTool,
  type LocalV2DagScanProfile
} from "./local-v2-dag-scan-config";
import { getScanReportProjectionGeneration } from "./scan-report-projection-generation";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function getRecord(value: unknown, key: string) {
  return isRecord(value) && isRecord(value[key]) ? value[key] as Record<string, unknown> : null;
}

function getString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function getReconciledPostRefusalReportProjection(
  scanRecord: Pick<ScanDetailResponse, "events">,
) {
  for (const event of [...scanRecord.events]
    .filter((candidate) => candidate.eventType === "v2_post_refusal_evidence.reconciled")
    .sort((left, right) =>
      Date.parse(right.createdAt) - Date.parse(left.createdAt) || right.id.localeCompare(left.id)
    )) {
    const metadata = isRecord(event.metadataJson) ? event.metadataJson : null;
    const parsed = postRefusalReportProjectionSchema.safeParse(
      metadata?.postRefusalReportProjection,
    );
    if (parsed.success) return parsed.data;
  }
  return null;
}

export function resolveFinalMaterializedScanOutcome(input: { existingOutcome: unknown }) {
  const existingOutcome = getString(input.existingOutcome);

  // This path runs only after the final canonical bundle did not produce a no-go.
  if (existingOutcome && isScanNoGoSnapshotOutcome(existingOutcome)) {
    return "completed_partial";
  }
  return existingOutcome ?? "completed_partial";
}

export function isMaterializedScanNoGo(input: {
  derivedNoGo: boolean;
  scanNoGoAssessment: { decision?: string | null } | null | undefined;
  visualAccessReview: { go_no_go?: string | null } | null | undefined;
}) {
  return input.derivedNoGo ||
    input.scanNoGoAssessment?.decision === "no_go" ||
    (!input.scanNoGoAssessment && input.visualAccessReview?.go_no_go === "NO_GO");
}

export function buildFinalMaterializedAccessFields(input: {
  existingOutcome: unknown;
  runtimeCoverageStatus: string | null | undefined;
}) {
  const existingOutcome = getString(input.existingOutcome);
  const staleNoGo = Boolean(existingOutcome && isScanNoGoSnapshotOutcome(existingOutcome));
  return {
    ...(staleNoGo ? {
      access_posture_class: null,
      block_page_classification: null,
      blocked_flag: false,
      challenge_suspected: false,
      coverage_level: input.runtimeCoverageStatus === "usable" ? "broad" : "limited_partial",
      stop_reason_code: null,
      stop_reason_detail: null,
      stop_reason_label: null,
    } : {}),
    homepage_fetch_status: "success",
    scan_outcome: resolveFinalMaterializedScanOutcome({ existingOutcome }),
  } as const;
}

export function withoutStaleLocalV2NoGoArtifacts(value: Record<string, unknown> | null | undefined) {
  const artifacts = { ...(value ?? {}) };
  delete artifacts.scanNoGoAssessment;
  delete artifacts.scan_no_go_assessment;
  delete artifacts.visualAccessReview;
  delete artifacts.visual_access_review;
  return artifacts;
}

export function getLocalV2PrimaryLanguage(bundle: CanonicalEvidenceBundle) {
  const consentObservations = bundle.consentUiObservations ?? [];
  const policySurfaces = bundle.policySurfaceObservations ?? [];
  return guessPrimaryLanguage({
    declaredLanguages: (bundle.domSnapshots ?? []).map((snapshot) => snapshot.documentLanguage),
    matchedLocales: [
      ...consentObservations.flatMap((observation) =>
        (observation.controls ?? []).map((control) => control.matchedLocale)
      ),
      ...policySurfaces.flatMap((surface) =>
        (surface.gdprTransparencyTopicCandidates ?? []).map((candidate) => candidate.matchedLocale)
      ),
      ...policySurfaces.flatMap((surface) =>
        (surface.article13DisclosureSignals ?? []).map((signal) => signal.matchedLocale)
      )
    ],
    textSamples: [
      ...(bundle.domSnapshots ?? []).map((snapshot) => snapshot.textExcerpt),
      ...consentObservations.map((observation) => observation.textExcerpt),
      ...policySurfaces.flatMap((surface) => [
        surface.title,
        surface.linkText,
        surface.surroundingTextExcerpt,
        surface.textExcerpt
      ])
    ],
    urls: [
      bundle.url,
      bundle.normalizedUrl,
      ...(bundle.domSnapshots ?? []).map((snapshot) => snapshot.url),
      ...policySurfaces.flatMap((surface) => [surface.url, surface.normalizedUrl])
    ]
  });
}

type LocalV2DagLambdaPollResult = {
  handled: number;
};

type GdprTransparencyProductionEvidenceDiagnostics = {
  acceptedCandidateCount: number;
  candidateDispositions: Array<{
    confidence: number;
    disposition: "accepted" | "diagnostic_only" | "discarded";
    matchStrength: "direct" | "equivalent" | "contextual" | "weak";
    matchedLocale: string;
    rejectionReason: string | null;
    sourceObservationId: string;
    topic: string;
  }>;
  diagnosticCandidateCount: number;
  discardedCandidateCount: number;
  productionCreditSignalCount: number;
  rejectedCandidateCount: number;
  sourceCandidateCount: number;
};

type LocalV2DagLambdaArtifactPointer = {
  sha256: string | null;
  sizeBytes: number | null;
  uri: string;
  verificationRequired: boolean;
};

function getLocalV2DagLambdaArtifactPointer(
  scanRecord: ScanDetailResponse,
  field: "manifestUri" | "scanArtifactUri" | "postAcceptPacketUri" | "postRefusalPacketUri"
): LocalV2DagLambdaArtifactPointer | null {
  return scanRecord.events
    .filter((event) => event.eventType === "v2_lambda_result.received")
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .map((event) => {
      const metadata = isRecord(event.metadataJson) ? event.metadataJson : null;
      if (
        metadata?.artifactOnly !== true ||
        metadata?.productionFindingIntegration !== false ||
        metadata?.processor !== LOCAL_V2_DAG_SCAN_PROCESSOR
      ) {
        return null;
      }
      const uri = getString(getRecord(metadata, "artifactPointers")?.[field]);
      if (!uri) {
        return null;
      }
      const artifactMetadata = getRecord(getRecord(metadata, "artifactMetadata"), field);
      const sizeBytes = artifactMetadata?.sizeBytes;
      const sha256 = getString(artifactMetadata?.sha256);
      const normalizedSizeBytes = typeof sizeBytes === "number" && Number.isSafeInteger(sizeBytes) && sizeBytes >= 0
        ? sizeBytes
        : null;
      const verificationRequired = getRecord(metadata, "artifactAccess")?.productionReadMode === "verified_s3";
      if (verificationRequired && (!sha256 || normalizedSizeBytes === null)) {
        return null;
      }
      return {
        sha256,
        sizeBytes: normalizedSizeBytes,
        uri,
        verificationRequired
      };
    })
    .find((pointer): pointer is LocalV2DagLambdaArtifactPointer => Boolean(pointer)) ?? null;
}

export function getLocalV2DagReportInput(scanRecord: ScanDetailResponse) {
  const config = scanRecord.scan.scanConfigJson;
  if (!isRecord(config) || config.processor !== LOCAL_V2_DAG_SCAN_PROCESSOR) {
    return null;
  }

  const execution = getRecord(config, "execution");
  const v2DagParallel = getRecord(execution, "v2DagParallel");
  if (v2DagParallel?.localOnly !== true || v2DagParallel?.artifactOnly !== true) {
    return null;
  }

  const localV2Dag = getRecord(execution, "localV2Dag");
  const v2DagLambda = getRecord(execution, "v2DagLambda");
  const outDir = getString(localV2Dag?.outDir);
  const manifestArtifact = getLocalV2DagLambdaArtifactPointer(scanRecord, "manifestUri");
  const scanArtifact = getLocalV2DagLambdaArtifactPointer(scanRecord, "scanArtifactUri");
  const lambdaResultQueueUrl = getString(v2DagLambda?.resultQueueUrl);
  const normalizedUrl = getString(config.normalizedUrl);
  const hostname = getString(config.hostname) ?? scanRecord.scan.domainHostname;
  const profile = getString(v2DagParallel.profile) ?? getString(config.profile) ?? "standard";
  const gdprTransparencyEvidenceProfile = normalizeGdprTransparencyProductionEvidenceProfile(
    getString(v2DagParallel.gdprTransparencyEvidenceProfile) ??
    getString(localV2Dag?.gdprTransparencyEvidenceProfile) ??
    getString(config.gdprTransparencyEvidenceProfile)
  );

  return {
    gdprTransparencyEvidenceProfile,
    lambdaResultQueueUrl,
    manifestArtifactSha256: manifestArtifact?.sha256 ?? null,
    manifestArtifactSizeBytes: manifestArtifact?.sizeBytes ?? null,
    manifestArtifactUri: manifestArtifact?.uri ?? null,
    outDir,
    profile: profile === "tiny" ? "tiny" as LocalV2DagScanProfile : "standard" as LocalV2DagScanProfile,
    scanArtifactSha256: scanArtifact?.sha256 ?? null,
    scanArtifactSizeBytes: scanArtifact?.sizeBytes ?? null,
    scanArtifactUri: scanArtifact?.uri ?? null,
    url: normalizedUrl ?? hostname ?? null
  };
}

export function isLocalV2DagReport(scanRecord: ScanDetailResponse) {
  return Boolean(getLocalV2DagReportInput(scanRecord));
}

type LocalV2DagReportArtifactSelectionInput = {
  manifestArtifactSha256: string | null;
  manifestArtifactSizeBytes: number | null;
  manifestArtifactUri: string | null;
  outDir: string | null;
  scanArtifactSha256: string | null;
  scanArtifactSizeBytes: number | null;
  scanArtifactUri: string | null;
};

function hasVerifiedRemoteReportArtifactChain(
  input: LocalV2DagReportArtifactSelectionInput,
) {
  return Boolean(
    input.scanArtifactUri &&
    input.scanArtifactSha256 &&
    input.scanArtifactSizeBytes !== null &&
    input.manifestArtifactUri &&
    input.manifestArtifactSha256 &&
    input.manifestArtifactSizeBytes !== null
  );
}

function shouldReadLocalV2DagReportOutDir(
  input: LocalV2DagReportArtifactSelectionInput,
  localToolEnabled = shouldUseLocalV2DagScanTool(),
) {
  return Boolean(input.outDir && localToolEnabled);
}

export function shouldAttemptLocalV2DagLambdaResultRefresh(scanRecord: ScanDetailResponse, nowMs = Date.now()) {
  // Lambda result ingestion is owned by the validation worker. Report pages must
  // not consume SQS messages, or they can hide results until visibility timeout.
  void scanRecord;
  void nowMs;
  return false;
}

export function resetLocalV2DagLambdaResultRefreshStateForTest() {
  return;
}

export async function tryRefreshLocalV2DagLambdaResult(
  scanRecord: ScanDetailResponse,
  options: {
    nowMs?: number;
    pollResultQueue?: () => Promise<LocalV2DagLambdaPollResult>;
  } = {}
) {
  // Kept as a compatibility no-op for older callers/tests; the web tier should
  // only read already-recorded scan state.
  void scanRecord;
  void options;
  return false;
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => typeof value === "string" && value.trim().length > 0))];
}

function getStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
}

function getObjectArray(value: unknown) {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function isPreConsentScreenshotArtifact(screenshot: NonNullable<CanonicalEvidenceBundle["screenshots"]>[number] | null | undefined) {
  return screenshot?.artifactId === "screenshot_pre_consent" ||
    screenshot?.artifactId === "screenshot_pre_consent_settled" ||
    screenshot?.artifactId === "screenshot_pre_consent_geometry_proof" ||
    screenshot?.artifactId === "screenshot_pre_consent_cmp_controls" ||
    screenshot?.artifactId === "screenshot_pre_consent_packet_recovery" ||
    screenshot?.artifactId === "screenshot_pre_consent_cmp_empty" ||
    screenshot?.artifactId === "screenshot_pre_consent_full_page";
}

function preConsentScreenshotRank(screenshot: NonNullable<CanonicalEvidenceBundle["screenshots"]>[number]) {
  switch (screenshot.artifactId) {
    case "screenshot_pre_consent_geometry_proof":
      return 0;
    case "screenshot_pre_consent_packet_recovery":
      return 1;
    case "screenshot_pre_consent_cmp_controls":
      return 2;
    case "screenshot_pre_consent_cmp_empty":
      return 3;
    case "screenshot_pre_consent_settled":
      return 4;
    case "screenshot_pre_consent_full_page":
      return 5;
    default:
      return 6;
  }
}

function localV2VisualEvidenceArtifactId(screenshot: NonNullable<CanonicalEvidenceBundle["screenshots"]>[number]) {
  switch (screenshot.artifactId) {
    case RUNTIME_VIEWPORT_ID:
      return "local_v2:screenshot_pre_consent_runtime_viewport";
    case "screenshot_pre_consent_geometry_proof":
      return "local_v2:screenshot_pre_consent_geometry_proof";
    case "screenshot_pre_consent_cmp_controls":
      return "local_v2:screenshot_pre_consent_cmp_controls";
    case "screenshot_pre_consent_packet_recovery":
      return "local_v2:screenshot_pre_consent_packet_recovery";
    case "screenshot_pre_consent_cmp_empty":
      return "local_v2:screenshot_pre_consent_cmp_empty";
    case "screenshot_pre_consent_settled":
      return "local_v2:screenshot_pre_consent_settled";
    case "screenshot_pre_consent_full_page":
      return "local_v2:screenshot_pre_consent_full_page";
    default:
      return "local_v2:screenshot_pre_consent";
  }
}

function isPreConsentErrorShellScreenshot(bundle: CanonicalEvidenceBundle, screenshot: NonNullable<CanonicalEvidenceBundle["screenshots"]>[number]) {
  if (!isPreConsentScreenshotArtifact(screenshot)) {
    return false;
  }

  return (bundle.consentUiObservations ?? []).some((observation) => {
    const textExcerpt = getString(observation.textExcerpt)?.toLowerCase() ?? "";
    const basis = getStringArray(observation.basis);
    return (
      observation.likelyPresent === false &&
      /^(?:unknown error|access denied|forbidden|internal server error|service unavailable)$/i.test(textExcerpt) &&
      (
        basis.includes("bounded_capture_timeout_or_failure") ||
        basis.includes("dom_text_fallback_after_consent_ui_timeout")
      )
    );
  });
}

function readPngDimensions(filePath: string): { height: number; width: number } | null {
  try {
    const header = readFileSync(filePath, { encoding: null, flag: "r" }).subarray(0, 24);
    const pngSignature = "89504e470d0a1a0a";
    if (header.length < 24 || header.subarray(0, 8).toString("hex") !== pngSignature) {
      return null;
    }
    return {
      width: header.readUInt32BE(16),
      height: header.readUInt32BE(20)
    };
  } catch {
    return null;
  }
}

function isLikelyRetainedVisualErrorShell(input: {
  bundle: CanonicalEvidenceBundle;
  lowRuntimeActivity: boolean;
  localOutDir?: string | null;
  screenshot: NonNullable<CanonicalEvidenceBundle["screenshots"]>[number] | null;
}) {
  const screenshotPath = getString(input.screenshot?.path);
  if (!screenshotPath || !isPreConsentScreenshotArtifact(input.screenshot)) {
    return false;
  }
  if (!input.lowRuntimeActivity) {
    return false;
  }

  const runtimeCounts = input.bundle.runtimeCoverage?.observationCounts;
  const noMeaningfulRuntime =
    (runtimeCounts?.thirdPartyRequests ?? 0) === 0 &&
    (runtimeCounts?.normalizedVendors ?? 0) === 0 &&
    (input.bundle.normalizedVendorObservations ?? []).length === 0;
  const noConsentSurface = !(input.bundle.consentUiObservations ?? []).some((observation) =>
    observation.likelyPresent === true ||
    (observation.visibleChoiceLabels ?? []).length > 0 ||
    (observation.controls ?? []).length > 0
  );
  if (!noMeaningfulRuntime || !noConsentSurface) {
    return false;
  }

  const errorShellTextObserved = (input.bundle.consentUiObservations ?? []).some((observation) => {
    const textExcerpt = getString(observation.textExcerpt)?.toLowerCase() ?? "";
    return observation.likelyPresent === false &&
      /^(?:unknown error|internal server error|service unavailable)$/i.test(textExcerpt);
  });
  const candidatePaths = uniqueStrings([
    screenshotPath,
    input.localOutDir ? path.join(input.localOutDir, path.basename(screenshotPath)) : null
  ]);

  for (const candidatePath of candidatePaths) {
    try {
      const fileSize = statSync(candidatePath).size;
      const dimensions = readPngDimensions(candidatePath);
      if (
        dimensions &&
        dimensions.width >= 900 &&
        dimensions.height >= 600 &&
        fileSize > 256 &&
        fileSize <= 25_000
      ) {
        return true;
      }
    } catch {
      // Try the next candidate path.
    }
  }

  if (errorShellTextObserved) {
    return Boolean(
      input.bundle.screenshots?.some((screenshot) => screenshot.artifactId === "screenshot_pre_consent") &&
      input.lowRuntimeActivity
    );
  }

  return false;
}

function hostnameFromUrl(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return value.replace(/^https?:\/\//i, "").replace(/\/.*$/g, "").replace(/^www\./i, "").toLowerCase() || null;
  }
}

function registrableDomain(hostname: string | null | undefined) {
  if (!hostname) {
    return null;
  }
  return getTldtsDomain(hostname, { allowPrivateDomains: true }) ?? hostname;
}

function sameSite(hostname: string | null | undefined, rootDomain: string | null | undefined) {
  if (!hostname || !rootDomain) {
    return false;
  }
  const normalizedHost = hostname.replace(/^www\./i, "").toLowerCase();
  const normalizedRoot = rootDomain.replace(/^www\./i, "").toLowerCase();
  return normalizedHost === normalizedRoot || normalizedHost.endsWith(`.${normalizedRoot}`);
}

export function retainedRequestRelationships(hostname: string, rootDomain: string | null) {
  const siteRelationship = sameSite(hostname, rootDomain) ? "same_site" as const : "cross_site" as const;
  const destinationOwner = findRuntimeCanonicalEntityOwner(hostname);
  const targetOwner = findRuntimeCanonicalEntityOwner(rootDomain);
  const entityRelationship = destinationOwner && targetOwner
    ? destinationOwner.entity === targetOwner.entity ? "same_entity" as const : "external_entity" as const
    : "unknown" as const;
  return {
    entityRelationship,
    relationshipBasis: destinationOwner && targetOwner
      ? "canonical_entity_registry"
      : "entity_registry_incomplete",
    siteRelationship,
  };
}

function firstNumber(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

function minimumNumber(...values: unknown[]) {
  const numbers = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return numbers.length > 0 ? Math.min(...numbers) : null;
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function durationMsFromTimestamps(startedAt: string | null | undefined, completedAt: string | null | undefined) {
  if (!startedAt || !completedAt) {
    return null;
  }

  const startedAtMs = Date.parse(startedAt);
  const completedAtMs = Date.parse(completedAt);

  if (!Number.isFinite(startedAtMs) || !Number.isFinite(completedAtMs) || completedAtMs < startedAtMs) {
    return null;
  }

  return completedAtMs - startedAtMs;
}

function localV2ModuleOutcome(status: CanonicalEvidenceBundle["modulesRun"][number]["status"]) {
  if (status === "completed") return "success";
  if (status === "failed") return "failed";
  if (status === "partial" || status === "not_testable" || status === "skipped_budget") return "degraded";
  return "unknown";
}

function localV2TimingOutcome(
  timing: NonNullable<CanonicalEvidenceBundle["modulesRun"][number]["timingBreakdown"]>[number],
  moduleStatus: CanonicalEvidenceBundle["modulesRun"][number]["status"],
) {
  if (timing.outcome === "completed" || timing.outcome === "recovered") return "success";
  if (timing.outcome === "timed_out" || timing.outcome === "skipped") return "degraded";
  if (timing.outcome === "failed") return "failed";
  return localV2ModuleOutcome(moduleStatus);
}

export function buildLocalV2DagTimingArtifacts(bundle: CanonicalEvidenceBundle) {
  const modulesRun = Array.isArray(bundle.modulesRun) ? bundle.modulesRun : [];
  const modulePhases = modulesRun.map((moduleRun) => ({
    phase: moduleRun.moduleName.slice(0, 120),
    startedAt: moduleRun.startedAt,
    completedAt: moduleRun.completedAt ?? null,
    durationMs: moduleRun.durationMs ?? durationMsFromTimestamps(moduleRun.startedAt, moduleRun.completedAt) ?? 0,
    outcome: localV2ModuleOutcome(moduleRun.status)
  }));
  const childPhases = modulesRun
    .flatMap((moduleRun) => (moduleRun.timingBreakdown ?? []).map((timing) => ({
      phase: `${moduleRun.moduleName}:${timing.label}`.slice(0, 120),
      startedAt: null,
      completedAt: null,
      durationMs: timing.durationMs,
      outcome: localV2TimingOutcome(timing, moduleRun.status)
    })))
    .sort((left, right) => right.durationMs - left.durationMs)
    .slice(0, Math.max(0, 20 - modulePhases.length));
  const policyModule = modulesRun.find((moduleRun) => /policySurfaceScanner/i.test(moduleRun.moduleName));
  const policyTimings = policyModule?.timingBreakdown ?? [];
  const details = policyTimings.map((timing) => timing.detail ?? "");
  const rankedCandidateCounts = details.flatMap((detail) => {
    const match = detail.match(/Rank (\d+) (?:fallback )?policy candidates/i);
    return match?.[1] ? [Number(match[1])] : [];
  });
  const fetchGroup = details.map((detail) => detail.match(/up to (\d+).*concurrency (\d+)/i)).find(Boolean);
  const requestIndexes = new Set(policyTimings.flatMap((timing) => {
    const match = timing.label.match(/^policy (?:rendered )?fetch(?: fallback)? (\d+)$/i);
    return match?.[1] ? [match[1]] : [];
  }));
  const timeoutCount = [...(policyModule?.errors ?? []), ...details]
    .filter((value) => /timed? out|timeout/i.test(value)).length;
  const candidateCount = rankedCandidateCounts.length > 0 ? Math.max(...rankedCandidateCounts) : null;
  const fetchLimit = fetchGroup?.[1] ? Number(fetchGroup[1]) : null;
  const requestsStarted = requestIndexes.size > 0 ? requestIndexes.size : fetchLimit;

  return {
    buildPhaseSummaries: [...modulePhases, ...childPhases],
    v2DagPolicyDiscoveryDiagnostics: {
      candidatesDiscovered: candidateCount,
      candidatesAfterDeduplication: candidateCount,
      requestsStarted,
      successfulDocuments: policyModule ? bundle.policySurfaceObservations.length : null,
      timeouts: policyModule ? timeoutCount : null,
      phaseWallMs: policyModule?.durationMs ?? null,
      maxConcurrency: fetchGroup?.[2] ? Number(fetchGroup[2]) : null,
      shortCircuitReason: policyTimings.some((timing) => timing.label === "rendered discovery skipped")
        ? "static_core_policy_coverage"
        : null
    }
  };
}

function safeLocalV2DocumentUrl(...values: Array<string | null | undefined>) {
  for (const value of values) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol)) continue;
      if (/\.(?:avif|bmp|css|gif|ico|jpe?g|js|mjs|map|mp3|mp4|ogg|pdf|png|svg|webm|webp|woff2?)$/i.test(url.pathname)) continue;
      return url.toString();
    } catch {
      // Ignore malformed and non-document candidates.
    }
  }
  return null;
}

export function getLocalV2FinalDocumentUrl(bundle: CanonicalEvidenceBundle) {
  const latestDomUrl = [...(bundle.domSnapshots ?? [])]
    .sort((left, right) => right.capturedAtMs - left.capturedAtMs)
    .map((snapshot) => firstString(snapshot.url))
    .find(Boolean);
  const latestScreenshotUrl = [...(bundle.screenshots ?? [])]
    .sort((left, right) => right.capturedAtMs - left.capturedAtMs)
    .map((screenshot) => firstString(screenshot.url))
    .find(Boolean);
  const transportFinalUrl = (bundle.transportSecurityObservations ?? [])
    .map((observation) => firstString(observation.finalUrl))
    .find(Boolean);
  return safeLocalV2DocumentUrl(
    latestDomUrl,
    latestScreenshotUrl,
    transportFinalUrl,
    bundle.normalizedUrl,
    bundle.url,
  );
}

export function isThirdPartyRuntimeEventForDocument(
  event: Record<string, unknown>,
  documentUrl: string | null | undefined,
) {
  const documentRootDomain = registrableDomain(hostnameFromUrl(documentUrl));
  const eventHostname = firstString(event.hostname) ?? hostnameFromUrl(firstString(event.url, event.requestUrl));
  if (eventHostname && documentRootDomain) {
    return !sameSite(eventHostname, documentRootDomain);
  }
  return event.thirdParty === true || event.isThirdParty === true;
}

/** Accessibility belongs to the independent runtime visit, not the consent visit. */
export function getLocalV2AccessibilityDocumentUrl(
  bundle: CanonicalEvidenceBundle,
  reportDocumentUrl: string | null = getLocalV2FinalDocumentUrl(bundle),
) {
  const snapshot = [...(bundle.runtimeMetadataSnapshots ?? bundle.domSnapshots ?? [])]
    .filter((row) => row.consentStateAtTime === "pre_consent")
    .sort((left, right) => right.capturedAtMs - left.capturedAtMs)[0];
  const url = safeLocalV2DocumentUrl(snapshot?.url);
  return url && reportDocumentUrl && isPrimaryAssessmentRuntimeEvent({ documentUrl: url }, reportDocumentUrl)
    ? url : null;
}

export function isAuxiliaryNavigationContextUrl(value: string | null | undefined) {
  if (!value) return false;
  try {
    const { pathname } = new URL(value);
    return /(?:^|\/)(?:callback|oauth2?\/callback|signin-oidc|authorize|authorization\.oauth2)(?:\/|$)/i.test(pathname);
  } catch {
    return false;
  }
}

export function isPrimaryAssessmentRuntimeEvent(
  event: Record<string, unknown>,
  documentUrl: string | null | undefined,
) {
  const contextUrl = firstString(event.documentUrl, event.topLevelUrl);
  const documentHost = hostnameFromUrl(documentUrl);
  if (contextUrl) {
    return sameSite(hostnameFromUrl(contextUrl), documentHost) && !isAuxiliaryNavigationContextUrl(contextUrl);
  }
  const eventUrl = firstString(event.url, event.requestUrl);
  const resourceType = firstString(event.resourceType, event.initiatorType);
  if (isAuxiliaryNavigationContextUrl(eventUrl)) return false;
  if (/^(?:document|navigation|main_frame)$/i.test(resourceType ?? "") && eventUrl) {
    return sameSite(hostnameFromUrl(eventUrl), documentHost);
  }
  return true;
}

function purposeToCategory(value: string | null | undefined) {
  switch (value) {
    case "advertising":
    case "analytics":
    case "session_replay":
    case "tracking":
      return value;
    case "tag_manager":
    case "tag_management":
      return "tag_manager";
    case "consent_management":
      return "cmp";
    case "customer_data_platform":
      return "analytics";
    default:
      return value ?? "unknown";
  }
}

function policySurfaceLabel(surfaceType: string) {
  return surfaceType
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function normalizePolicyPageType(surfaceType: string) {
  return surfaceType === "terms" ? "terms_of_service" : surfaceType;
}

type LocalV2PolicySurface = NonNullable<CanonicalEvidenceBundle["policySurfaceObservations"]>[number];
const MIN_PRIVACY_POLICY_TEXT_CHARS_FOR_ARTICLE13 = MIN_GDPR_TRANSPARENCY_POLICY_TEXT_CHARS;

type RetainedPolicyTextArtifactEvidence = {
  artifactId: string;
  fileName: string;
  text?: string;
  sourceText?: string;
  sha256?: string;
  sizeBytes?: number;
  uri?: string;
  localPath?: string;
  verificationStatus:
    | "verified"
    | "local_unverified"
    | "missing_manifest_entry"
    | "unavailable"
    | "verification_failed";
  failureReason?: string;
};

type PolicyTextEvidenceContext = {
  artifactsById?: ReadonlyMap<string, RetainedPolicyTextArtifactEvidence>;
  verifiedReplayOnly?: boolean;
  generatedAt: string;
  localOutDir?: string | null;
  scanId: string;
  sourceBundle: PolicyTextEvidenceProjection["sourceBundle"];
};

function isCookiePreferenceSurfaceUrl(value: string | null | undefined) {
  return Boolean(value && /\/(?:privacy|cookie)[-_]?(?:prefs?|preferences?|settings?)(?:\/|$)/i.test(value));
}

function canonicalPolicySurfaceUrl(surface: LocalV2PolicySurface, fallbackBaseUrl: string | null) {
  const rawUrl = firstString(surface.normalizedUrl, surface.url);
  if (!rawUrl) {
    return null;
  }

  try {
    const observedSourceUrl = firstString(surface.linkSourcePageUrl, surface.parentSurfaceUrl, fallbackBaseUrl);
    const parsed = observedSourceUrl ? new URL(rawUrl, observedSourceUrl) : new URL(rawUrl);
    const semanticFragment = /^(?:privacy-policy|cookie-policy|cookies-policy|terms-of-use|terms-and-conditions|terms-of-service)$/i.test(
      parsed.hash.replace(/^#/, "")
    ) ? parsed.hash.toLowerCase() : "";
    parsed.hash = semanticFragment;
    parsed.hostname = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    parsed.pathname = parsed.pathname.replace(/\/+$/g, "") || "/";
    parsed.pathname = parsed.pathname.replace(/^\/-\/[a-z]{2}(?:-[a-z]{2})?\//i, "/");
    if (semanticFragment && /^\/[a-z]{2}(?:-[a-z]{2})?\/policy$/i.test(parsed.pathname)) {
      parsed.pathname = "/policy";
    }
    return parsed.toString();
  } catch {
    return rawUrl.replace(/^https?:\/\/www\./i, "https://").replace(/\/+$/g, "");
  }
}

function policySurfaceDeduplicationKey(surface: LocalV2PolicySurface, fallbackBaseUrl: string | null) {
  const pageType = normalizePolicyPageType(surface.surfaceType);
  const canonicalUrl = canonicalPolicySurfaceUrl(surface, fallbackBaseUrl);
  return canonicalUrl ? `${pageType}:${canonicalUrl.toLowerCase()}` : `${pageType}:${surface.observationId ?? ""}`;
}

function hasSubstantivePolicySurfaceEvidence(surface: LocalV2PolicySurface) {
  return Boolean(
    firstString(surface.textExcerpt) ||
    (surface.observedTopics ?? []).length > 0 ||
    (surface.article13DisclosureSignals ?? []).length > 0 ||
    (surface.mentionedControls ?? []).length > 0 ||
    (surface.boundedTextExcerptIds ?? []).length > 0 ||
    (surface.evidenceRefs ?? []).length > 0 ||
    (surface.artifactRefs ?? []).length > 0
  );
}

function isEvaluatedPrivacyPolicySurface(surface: LocalV2PolicySurface) {
  // Preserve the producer's retained positive topics on a short or imperfectly
  // labelled owned document. This never grants complete absence coverage:
  // California eligibility separately requires the substantive governing body.
  const retainedPositivePolicy = surface.documentRole === "policy_document" &&
    ["target_controller", "first_party_brand"].includes(surface.targetRelationship ?? "") &&
    (surface.governingPolicyBodyAssessment?.evidenceBoundObservedTopicCount ?? 0) > 0 &&
    surface.governingPolicyBodyAssessment?.reasonCodes.includes("evidence_bound_policy_topic_retained");
  return surface.surfaceType === "privacy_policy" &&
    (surface.governingPolicyBodyAssessment?.state !== "insufficient" || retainedPositivePolicy) &&
    surface.governingPolicySelection?.state !== "ineligible" &&
    !looksLikeArticle13CodeOrConfigText(surface.textExcerpt ?? "") &&
    surface.documentRole !== "policy_index" && (
    surface.documentEvaluationState === "usable" ||
    ((surface.status === undefined || ["fetched", "observed"].includes(surface.status)) &&
      hasSubstantivePolicySurfaceEvidence(surface))
  );
}

function isReportablePolicySurface(surface: LocalV2PolicySurface) {
  const rawUrl = firstString(surface.normalizedUrl, surface.url);
  if (rawUrl) {
    try {
      const pathname = new URL(rawUrl, "https://policy.invalid").pathname.replace(/\/+$/g, "") || "/";
      if (/(?:^|\/)404(?:\/|$)/i.test(pathname)) {
        return false;
      }
    } catch {
      if (/(?:^|\/)404(?:[/?#]|$)/i.test(rawUrl)) {
        return false;
      }
    }
  }
  if (surface.status === "not_observed") {
    return false;
  }

  if (surface.status === "failed" || surface.status === "skipped_budget") {
    return surface.linkObservationState === "observed" &&
      surface.discoveryMethod !== "guessed_common_path" &&
      surface.confidence >= 0.72 &&
      Boolean(firstString(surface.normalizedUrl, surface.url));
  }

  if (surface.status === "fetched") {
    const retainedText = firstString(surface.textExcerpt)?.replace(/\s+/g, " ").trim() ?? "";
    if (surface.surfaceType === "cookie_policy" &&
      !surface.documentRoleReasonCodes?.includes("substantive_cookie_policy_body_retained") &&
      (surface.governingPolicyBodyAssessment?.state === "insufficient" ||
        (retainedText.length < 120 && (surface.policyCookieDisclosures ?? []).length === 0))) {
      // A fetched route or site-title shell is not a retained cookie policy.
      return false;
    }
    return retainedText.length > 0 ||
      (surface.observedTopics ?? []).length > 0 ||
      (surface.article13DisclosureSignals ?? []).length > 0 ||
      (surface.retainedPolicySections ?? []).length > 0;
  }

  if (surface.surfaceType === "privacy_policy" || surface.surfaceType === "cookie_policy" || surface.surfaceType === "terms") {
    return hasSubstantivePolicySurfaceEvidence(surface);
  }

  return surface.status === "observed" || hasSubstantivePolicySurfaceEvidence(surface);
}

function hasReportableCookieDocument(surface: LocalV2PolicySurface) {
  if (surface.status === "failed" || surface.status === "skipped_budget") return false;
  // Older retained surfaces have no typed fetch/evaluation state.
  if (!surface.documentFetchState && !surface.documentEvaluationState) return true;
  return surface.status === "fetched" && surface.documentFetchState === "fetched" &&
    surface.documentEvaluationState === "usable" &&
    ["target_controller", "first_party_brand"].includes(surface.targetRelationship ?? "");
}

function policySurfaceEvidenceWeight(surface: LocalV2PolicySurface, pageUrl: string | null) {
  return [
    surface.status === "fetched" ? 100_000 : 0,
    hasSubstantivePolicySurfaceEvidence(surface) ? 10_000 : 0,
    pageUrl && !pageUrl.startsWith("/") ? 10 : 0,
    typeof surface.confidence === "number" ? surface.confidence : 0,
    firstString(surface.textExcerpt)?.length ?? 0,
    (surface.observedTopics ?? []).length,
    (surface.mentionedControls ?? []).length
  ].reduce((sum, value) => sum + value, 0);
}

export function dedupePolicySurfaces(surfaces: readonly LocalV2PolicySurface[], fallbackBaseUrl: string | null) {
  const retained = new Map<string, { pageUrl: string | null; surface: LocalV2PolicySurface; aliasUrls?: string[] }>();

  for (const surface of surfaces) {
    if (!isReportablePolicySurface(surface)) {
      continue;
    }

    const pageUrl = canonicalPolicySurfaceUrl(surface, fallbackBaseUrl);
    const rawPageUrl = firstString(surface.normalizedUrl, surface.url);
    let sourcePageUrl = pageUrl;
    if (rawPageUrl) {
      try {
        const observedSourceUrl = firstString(surface.linkSourcePageUrl, surface.parentSurfaceUrl, fallbackBaseUrl);
        sourcePageUrl = (observedSourceUrl ? new URL(rawPageUrl, observedSourceUrl) : new URL(rawPageUrl)).toString();
      } catch {
        sourcePageUrl = rawPageUrl;
      }
    }
    const projectedSurface = isCookiePreferenceSurfaceUrl(pageUrl) && surface.surfaceType === "cookie_policy"
      ? { ...surface, surfaceType: "cookie_settings" as const }
      : surface;
    const key = policySurfaceDeduplicationKey(projectedSurface, fallbackBaseUrl);
    const existing = retained.get(key);
    const aliasUrls = uniqueStrings([
      ...(existing?.aliasUrls ?? []),
      sourcePageUrl,
    ]);
    if (!existing || policySurfaceEvidenceWeight(projectedSurface, pageUrl) > policySurfaceEvidenceWeight(existing.surface, existing.pageUrl)) {
      retained.set(key, { pageUrl, surface: projectedSurface, aliasUrls });
    } else {
      retained.set(key, { ...existing, aliasUrls });
    }
  }

  return [...retained.values()];
}

function mergePolicyEnrichmentRows(
  rows: ScanDetailResponse["policyEnrichment"],
  effectivePageUrl: string | null,
) {
  const effectiveCanonicalUrl = effectivePageUrl
    ? canonicalPolicySurfaceUrl({ normalizedUrl: effectivePageUrl } as LocalV2PolicySurface, effectivePageUrl)
    : null;
  const retained = new Map<string, ScanDetailResponse["policyEnrichment"][number]>();
  for (const row of rows) {
    const record = row as unknown as Record<string, unknown>;
    const rawUrl = firstString(
      record.policy_page_url,
      record.policyPageUrl,
      record.page_url,
      record.pageUrl,
      record.source_url,
      record.sourceUrl,
      record.url,
    );
    const canonicalUrl = rawUrl
      ? canonicalPolicySurfaceUrl({ normalizedUrl: rawUrl } as LocalV2PolicySurface, effectivePageUrl)
      : null;
    const pageType = firstString(record.policy_page_type, record.pageType, record.page_type) ?? "policy_surface";
    if (canonicalUrl && effectiveCanonicalUrl && canonicalUrl === effectiveCanonicalUrl && pageType === "policy_surface") {
      continue;
    }
    const key = `${pageType}:${canonicalUrl ?? firstString(record.id) ?? retained.size}`.toLowerCase();
    const existing = retained.get(key);
    if (!existing || JSON.stringify(row).length > JSON.stringify(existing).length) {
      retained.set(key, row);
    }
  }
  return [...retained.values()];
}

function requestUrl(row: Record<string, unknown>) {
  return firstString(row.normalizedUrl, row.requestUrl, row.url);
}

type EndpointJurisdictionVendor = {
  category?: string | null;
  hostnames: string[];
  vendorName?: string | null;
};

export function deriveEndpointJurisdictionEvidence(
  rows: Array<Record<string, unknown>>,
  vendors: EndpointJurisdictionVendor[] = []
) {
  const grouped = new Map<string, {
    confidence: "high" | "medium";
    etldPlusOne: string | null;
    firstPartyStatus: "third_party";
    host: string;
    inferenceBasis: string;
    inferredCountryCode: string | null;
    inferredRegion: string | null;
    locationLabel: string | null;
    matchedVendorCategory: string | null;
    matchedVendorName: string | null;
    requestCount: number;
    samplePaths: string[];
    scriptCount: number;
    sources: string[];
    transferReviewSignal: true;
  }>();

  for (const row of rows) {
    const thirdParty = row.thirdParty === true || row.isThirdParty === true;
    const region = firstString(row.endpointGeographyRegion);
    const jurisdiction = firstString(row.endpointGeographyJurisdiction);
    if (
      !thirdParty ||
      row.collectionEndpointObserved !== true ||
      firstString(row.endpointGeographyStatus) !== "region_observed" ||
      (!region && !jurisdiction)
    ) {
      continue;
    }
    const url = requestUrl(row);
    const host = firstString(row.hostname, row.requestHostname) ?? hostnameFromUrl(url);
    if (!host) continue;
    const normalizedHost = host.toLowerCase().replace(/^www\./, "");
    const vendor = vendors.find((candidate) => candidate.hostnames.some((hostname) =>
      normalizedHost === hostname || normalizedHost.endsWith(`.${hostname}`)
    ));
    const key = `${normalizedHost}|${region ?? ""}|${jurisdiction ?? ""}`;
    const existing = grouped.get(key);
    let pathname: string | null = null;
    if (url) {
      try {
        pathname = new URL(url).pathname.slice(0, 240);
      } catch {
        pathname = null;
      }
    }
    const resourceType = firstString(row.resourceType, row.initiatorType);
    const sources = uniqueStrings([...(existing?.sources ?? []), "request", resourceType === "script" ? "script" : null]);
    const basis = uniqueStrings(Array.isArray(row.endpointGeographyBasis)
      ? row.endpointGeographyBasis.filter((value): value is string => typeof value === "string")
      : []
    ).slice(0, 6);
    grouped.set(key, {
      confidence: jurisdiction && firstString(row.endpointGeographyPrecision) === "provider_region" ? "high" : "medium",
      etldPlusOne: getTldtsDomain(normalizedHost) ?? null,
      firstPartyStatus: "third_party",
      host: normalizedHost,
      inferenceBasis: basis.length > 0
        ? basis.join("+").slice(0, 300)
        : existing?.inferenceBasis ?? "retained_endpoint_geography",
      inferredCountryCode: jurisdiction,
      inferredRegion: region,
      locationLabel: firstString(row.endpointGeographyLocationLabel) ?? existing?.locationLabel ?? null,
      matchedVendorCategory: vendor?.category ?? null,
      matchedVendorName: vendor?.vendorName ?? null,
      requestCount: (existing?.requestCount ?? 0) + 1,
      samplePaths: uniqueStrings([...(existing?.samplePaths ?? []), pathname]).slice(0, 5),
      scriptCount: (existing?.scriptCount ?? 0) + (resourceType === "script" ? 1 : 0),
      sources,
      transferReviewSignal: true
    });
  }

  return [...grouped.values()].sort((left, right) =>
    right.requestCount - left.requestCount || left.host.localeCompare(right.host)
  ).slice(0, 50);
}

function cookieName(row: Record<string, unknown>) {
  return firstString(row.cookieName, row.name);
}

function cookieIdentity(row: Record<string, unknown>) {
  const name = cookieName(row);
  if (!name) return null;
  const domain = firstString(row.cookieDomain, row.domain, row.hostname)?.replace(/^\.+/, "").toLowerCase() ?? "unknown-domain";
  const cookiePath = firstString(row.cookiePath, row.path) ?? "/";
  return `${domain}|${cookiePath}|${name}`;
}

function networkEventIdentity(row: Record<string, unknown>) {
  return firstString(row.eventId, row.requestId) ?? [
    firstString(row.method) ?? "GET",
    requestUrl(row) ?? "unknown-url",
    typeof row.timestampMs === "number" ? row.timestampMs : "unknown-time",
  ].join("|");
}

export function countCanonicalCookieObservations(rows: Array<Record<string, unknown>>) {
  return uniqueStrings(rows.map((row) => cookieIdentity(row))).length;
}

export function summarizeRuntimeCookieEvidenceCounts(rows: Array<Record<string, unknown>>) {
  const preConsentRows = rows.filter((row) => firstString(row.consentStateAtTime, row.consent_state_at_time) === "pre_consent");
  const isSnapshot = (row: Record<string, unknown>) => /^(?:browser_snapshot|periodic_cookie_snapshot|initial_cookie_snapshot)$/i.test(firstString(row.operation, row.setMethod, row.set_method) ?? "");
  const timedWriteRows = rows.filter((row) => !isSnapshot(row));
  const timedPreConsentWriteRows = timedWriteRows.filter((row) => firstString(row.consentStateAtTime, row.consent_state_at_time) === "pre_consent");
  const initialSnapshotRows = rows.filter((row) => {
    const operation = firstString(row.operation, row.setMethod, row.set_method) ?? "";
    return /^initial_cookie_snapshot$/i.test(operation) || /^browser_snapshot$/i.test(operation) && minimumNumber(row.timestampMs, row.firstObservedAtMs, row.first_observed_at_ms) === null;
  });
  const periodicSnapshotRows = rows.filter((row) => {
    const operation = firstString(row.operation, row.setMethod, row.set_method) ?? "";
    return /^periodic_cookie_snapshot$/i.test(operation) || /^browser_snapshot$/i.test(operation) && minimumNumber(row.timestampMs, row.firstObservedAtMs, row.first_observed_at_ms) !== null;
  });
  return {
    distinctCookieCount: countCanonicalCookieObservations(rows),
    distinctPreConsentCookieCount: countCanonicalCookieObservations(preConsentRows),
    timedCookieWriteCount: countCanonicalCookieObservations(timedWriteRows),
    timedPreConsentCookieWriteCount: countCanonicalCookieObservations(timedPreConsentWriteRows),
    initialCookieSnapshotCount: countCanonicalCookieObservations(initialSnapshotRows),
    periodicCookieSnapshotCount: countCanonicalCookieObservations(periodicSnapshotRows),
  };
}

export function countCanonicalNetworkEvents(rows: Array<Record<string, unknown>>) {
  return uniqueStrings(rows.map((row) => networkEventIdentity(row))).length;
}

export function deriveCriticalCoverageLimitationKeys(input: {
  applicablePolicyCoverageComplete: boolean;
  consentCoverageComplete: boolean;
  transportCoverageComplete: boolean;
}) {
  return uniqueStrings([
    ...(!input.consentCoverageComplete ? ["consent_surface_inspection_incomplete"] : []),
    ...(!input.transportCoverageComplete ? ["transport_security_observation_incomplete"] : []),
    ...(!input.applicablePolicyCoverageComplete ? ["applicable_privacy_policy_unresolved"] : []),
  ]);
}

export function deriveApplicablePolicyCoverageComplete(input: {
  policySurfaceInspection: PolicySurfaceInspectionOutcome;
  privacyPolicyPresent: boolean;
  unresolvedObservedPrivacyPolicyCandidateCount: number;
}) {
  if (input.privacyPolicyPresent) {
    return true;
  }
  if (input.unresolvedObservedPrivacyPolicyCandidateCount > 0) {
    return false;
  }
  return input.policySurfaceInspection.outcome === "no_privacy_policy_observed_complete_coverage";
}

function v2ArtifactRoots() {
  return [
    path.resolve(process.cwd(), "artifacts/local-v2-dag-scans"),
    path.resolve(process.cwd(), "../..", "artifacts/local-v2-dag-scans")
  ];
}

function v2PolicyTextArtifactRoots() {
  return [
    ...v2ArtifactRoots(),
    path.resolve(process.cwd(), "artifacts/local-v2-dag-lambda-simulated"),
    path.resolve(process.cwd(), "../..", "artifacts/local-v2-dag-lambda-simulated")
  ];
}

function resolveLocalV2OutDir(outDir: string) {
  const resolved = path.resolve(outDir);
  const roots = v2ArtifactRoots();
  const inAllowedRoot = roots.some((root) => resolved === root || resolved.startsWith(`${root}${path.sep}`));
  if (!inAllowedRoot) {
    throw new Error("Local v2 DAG artifact path is outside artifacts/local-v2-dag-scans.");
  }
  return resolved;
}

function resolvePolicyTextArtifactPath(rawPath: string, localOutDir?: string | null) {
  const candidates = uniqueStrings([
    path.resolve(rawPath),
    localOutDir ? path.join(resolveLocalV2OutDir(localOutDir), path.basename(rawPath)) : null,
  ]);
  const roots = v2PolicyTextArtifactRoots();
  for (const resolved of candidates) {
    const inAllowedRoot = roots.some((root) => resolved === root || resolved.startsWith(`${root}${path.sep}`));
    if (!inAllowedRoot) {
      continue;
    }
    try {
      const stats = statSync(resolved);
      if (stats.isFile() && stats.size > 0 && stats.size <= 1_000_000 && path.extname(resolved).toLowerCase() === ".txt") {
        return resolved;
      }
    } catch {
      // Try the next verified local candidate.
    }
  }
  return null;
}

function policySurfaceTextArtifactReference(surface: LocalV2PolicySurface) {
  const artifactRefs = Array.isArray(surface.artifactRefs) ? surface.artifactRefs : [];
  for (const ref of artifactRefs) {
    if (!isRecord(ref)) {
      continue;
    }
    const looseRef = ref as Record<string, unknown>;
    const artifactId = firstString(looseRef.artifactId, looseRef.id);
    const label = firstString(looseRef.label, looseRef.kind, looseRef.type);
    const artifactPath = firstString(looseRef.path, looseRef.filePath);
    if (!artifactId || !artifactPath || !/policy_surface_text/i.test(`${artifactId} ${label ?? ""} ${path.basename(artifactPath)}`)) {
      continue;
    }
    return { artifactId, artifactPath, fileName: path.basename(artifactPath) };
  }
  return null;
}

function resolvePolicySurfaceTextEvidence(
  surface: LocalV2PolicySurface,
  context?: PolicyTextEvidenceContext,
): RetainedPolicyTextArtifactEvidence | null {
  const reference = policySurfaceTextArtifactReference(surface);
  if (!reference) {
    return null;
  }
  const retained = context?.artifactsById?.get(reference.artifactId);
  if (retained) {
    if (retained.artifactId !== reference.artifactId || retained.fileName !== reference.fileName) {
      return {
        ...retained,
        text: undefined,
        verificationStatus: "verification_failed",
        failureReason: "policy_text_artifact_reference_mismatch",
      };
    }
    const expectedChars = surface.documentTextCoverage?.retainedTextChars;
    if (retained.text !== undefined && expectedChars !== undefined &&
      retained.text.length !== expectedChars) {
      return {
        ...retained,
        text: undefined,
        verificationStatus: "verification_failed",
        failureReason: "policy_text_artifact_length_mismatch",
      };
    }
    return retained;
  }
  const resolved = context?.verifiedReplayOnly ? null : resolvePolicyTextArtifactPath(reference.artifactPath, context?.localOutDir);
  if (resolved) {
    try {
      const text = decodeBoundedPolicyText(readFileSync(resolved));
      return {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        text,
        sha256: createHash("sha256").update(text).digest("hex"),
        sizeBytes: Buffer.byteLength(text),
        verificationStatus: "local_unverified",
      };
    } catch {
      return {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        verificationStatus: "unavailable",
        failureReason: "policy_text_local_artifact_unreadable",
      };
    }
  }
  return {
    artifactId: reference.artifactId,
    fileName: reference.fileName,
    verificationStatus: context?.sourceBundle.verificationStatus === "verified"
      ? "missing_manifest_entry"
      : "unavailable",
    failureReason: context?.sourceBundle.verificationStatus === "verified"
      ? "policy_text_artifact_missing_from_verified_manifest"
      : "policy_text_artifact_unavailable",
  };
}

function readPolicySurfaceTextArtifact(surface: LocalV2PolicySurface, context?: PolicyTextEvidenceContext) {
  return resolvePolicySurfaceTextEvidence(surface, context)?.text ?? null;
}

function findCaseInsensitiveTextIndex(source: string, needle: string) {
  return source.toLocaleLowerCase().indexOf(needle.toLocaleLowerCase());
}

function alignPolicyEvidenceTextToCompleteSentence(evidenceText: string) {
  const normalized = evidenceText.replace(/\s+/g, " ").trim();
  const sentenceStart = normalized.search(/[.!?]\s+(?=[A-Z0-9"“])/);
  if (
    sentenceStart >= 0 &&
    sentenceStart < 120 &&
    /^[a-z][a-z\s-]{0,80}$/i.test(normalized.slice(0, sentenceStart).replace(/[^a-z\s-]/gi, "")) &&
    normalized.slice(sentenceStart + 2).trim().length >= 48
  ) {
    return normalized.slice(sentenceStart + 2).trim();
  }
  return normalized;
}

function policySentenceBoundaries(text: string) {
  const boundaries = [0];
  const boundaryPattern = /[.!?]\s+(?=[A-Z0-9"“])/g;
  let match: RegExpExecArray | null;
  while ((match = boundaryPattern.exec(text)) !== null) {
    boundaries.push(match.index + match[0].length);
  }
  if (boundaries.at(-1) !== text.length) {
    boundaries.push(text.length);
  }
  return boundaries;
}

function buildPolicyEvidenceContextExcerpt(source: string, evidenceText: string) {
  const normalizedSource = source.replace(/\s+/g, " ").trim();
  const normalizedEvidence = alignPolicyEvidenceTextToCompleteSentence(evidenceText);
  if (!normalizedSource || normalizedEvidence.length < 24) {
    return null;
  }

  const exactIndex = findCaseInsensitiveTextIndex(normalizedSource, normalizedEvidence);
  const fallbackNeedles = normalizedEvidence
    .split(/(?<=[.!?;:])\s+|,\s+(?=(?:to|or|and|you|we|including|such as|however)\b)/i)
    .map((piece) => piece.replace(/^[.;:,]+|[.;:,]+$/g, "").trim())
    .filter((piece) => piece.length >= 48)
    .sort((left, right) => right.length - left.length);
  const fallbackMatch = exactIndex >= 0
    ? null
    : fallbackNeedles
        .map((needle) => ({ index: findCaseInsensitiveTextIndex(normalizedSource, needle), needle }))
        .find((candidate) => candidate.index >= 0);
  const matchStart = exactIndex >= 0 ? exactIndex : fallbackMatch?.index ?? -1;
  const matchEnd = matchStart >= 0
    ? matchStart + (exactIndex >= 0 ? normalizedEvidence.length : fallbackMatch?.needle.length ?? 0)
    : -1;
  if (matchStart < 0 || matchEnd <= matchStart) {
    return null;
  }

  const boundaries = policySentenceBoundaries(normalizedSource);
  let startBoundaryIndex = 0;
  for (let index = boundaries.length - 1; index >= 0; index -= 1) {
    if ((boundaries[index] ?? 0) <= matchStart) {
      startBoundaryIndex = index;
      break;
    }
  }
  const nextBoundaryIndex = boundaries.findIndex((boundary) => boundary >= matchEnd);
  const endBoundaryIndex = nextBoundaryIndex >= 0 ? nextBoundaryIndex : boundaries.length - 1;
  const start = boundaries[Math.max(0, startBoundaryIndex - 7)] ?? 0;
  const end = boundaries[Math.min(boundaries.length - 1, endBoundaryIndex + 8)] ?? normalizedSource.length;
  let excerpt = normalizedSource.slice(start, end).trim();
  const nextSectionIndex = excerpt.search(/\s(?:Cookies|Cookie Policy|Terms of Service|Children'?s Privacy Policy|California|US State Supplement|Contact Us)\s+(?:What are|Last updated|Overview|Your|How|If|This|We)\b/);
  if (nextSectionIndex > 120 && nextSectionIndex > matchEnd - start) {
    excerpt = excerpt.slice(0, nextSectionIndex).trim();
  }
  const maxContextChars = 5_000;
  if (excerpt.length > maxContextChars) {
    const localStart = Math.max(0, matchStart - start - 2_000);
    const localEnd = Math.min(excerpt.length, matchEnd - start + 2_000);
    excerpt = excerpt.slice(localStart, localEnd).trim();
  }
  return `${start > 0 ? "... " : ""}${excerpt}${end < normalizedSource.length ? " ..." : ""}`;
}

function normalizePolicyExcerptForDedupe(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function policyExcerptsOverlap(left: string | null | undefined, right: string | null | undefined) {
  const normalizedLeft = normalizePolicyExcerptForDedupe(left);
  const normalizedRight = normalizePolicyExcerptForDedupe(right);
  if (normalizedLeft.length < 24 || normalizedRight.length < 24) {
    return normalizedLeft.length > 0 && normalizedLeft === normalizedRight;
  }
  if (normalizedLeft.includes(normalizedRight) || normalizedRight.includes(normalizedLeft)) {
    return true;
  }
  const leftTokens = policyExcerptContentTokens(normalizedLeft);
  const rightTokens = policyExcerptContentTokens(normalizedRight);
  if (leftTokens.length < 4 || rightTokens.length < 4) {
    return false;
  }
  const smaller = leftTokens.length <= rightTokens.length ? leftTokens : rightTokens;
  const larger = new Set(leftTokens.length <= rightTokens.length ? rightTokens : leftTokens);
  const shared = smaller.filter((token) => larger.has(token)).length;
  return shared / smaller.length >= 0.75;
}

function policyExcerptContentTokens(normalizedExcerpt: string) {
  const stopwords = new Set([
    "a",
    "an",
    "and",
    "of",
    "or",
    "the",
    "to",
    "we",
    "you",
    "your"
  ]);
  return uniqueStrings(normalizedExcerpt
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !stopwords.has(token)));
}

function article13EvidenceStrengthScore(value: string | null | undefined) {
  switch (value) {
    case "strong":
      return 30;
    case "moderate":
      return 20;
    case "limited":
      return 5;
    default:
      return 0;
  }
}

function article13StatusScore(value: string | null | undefined) {
  switch (value) {
    case "observed":
      return 100;
    case "partial":
      return 50;
    case "not_confirmed":
      return 10;
    default:
      return 0;
  }
}

function policyDisclosureRowScore(row: Record<string, unknown>) {
  const status = firstString(row.status, row.signalObserved);
  const strength = firstString(row.selectedEvidenceStrength);
  const confidence = typeof row.confidence === "number" && Number.isFinite(row.confidence)
    ? row.confidence
    : 0;
  const excerpt = firstString(row.selectedPolicySectionExcerpt, row.evidenceText) ?? "";
  const approvedProductionCredit =
    row.productionCredit === true &&
    row.productionCreditProfile === GDPR_TRANSPARENCY_MULTILINGUAL_ARTICLE13_PROFILE &&
    row.classifierProvenance === "gdpr_transparency_topic_classifier.v1";
  return (approvedProductionCredit ? 1_000 : 0) +
    article13StatusScore(status) +
    article13EvidenceStrengthScore(strength) +
    confidence +
    Math.min(excerpt.length / 1_000, 5);
}

function dedupePolicyDisclosureRows<T extends Record<string, unknown>>(
  rows: T[],
  options: {
    excerptKeys: string[];
    typeKeys: string[];
  }
) {
  const retained: T[] = [];
  for (const row of rows) {
    const rowType = firstString(...options.typeKeys.map((key) => row[key]));
    const rowExcerpt = firstString(...options.excerptKeys.map((key) => row[key]));
    const duplicateIndex = retained.findIndex((candidate) => {
      const candidateType = firstString(...options.typeKeys.map((key) => candidate[key]));
      const candidateExcerpt = firstString(...options.excerptKeys.map((key) => candidate[key]));
      return rowType === candidateType && policyExcerptsOverlap(rowExcerpt, candidateExcerpt);
    });
    if (duplicateIndex < 0) {
      retained.push(row);
      continue;
    }
    const existing = retained[duplicateIndex];
    if (existing && policyDisclosureRowScore(row) > policyDisclosureRowScore(existing)) {
      retained[duplicateIndex] = row;
    }
  }
  return retained;
}

function extractSupervisoryAuthoritySupportingContactContext(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (
    !/\b(?:supervisory authority|data protection authorit(?:y|ies)|privacy regulator|regulatory authority|lodge a complaint|right to complain|right to contact)\b/i.test(text) ||
    !/\b(?:further details|more information|help|contact(?:ing)? us|privacy center|contact form|privacy team|data protection officer|dpo)\b/i.test(text)
  ) {
    return null;
  }
  const emailMatch = text.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
  if (emailMatch?.[0]) {
    return emailMatch[0];
  }
  const contactMatch = text.match(/\b(?:privacy center|privacy team|data protection officer|dpo|contact form|contacting us by email|contact us)\b.{0,180}/i);
  return contactMatch?.[0] ? contactMatch[0].trim() : null;
}

type LocalV2DagLocalArtifactVerification = {
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
  strictPublication?: boolean;
};

function rethrowPermanentPublicationArtifactFailure(error: unknown, strictPublication?: boolean) {
  if (!strictPublication) return;
  if (error instanceof ReportPublicationInvariantError) throw error;
  if (error instanceof SyntaxError) throw new ReportPublicationInvariantError("artifact_json_invalid", "artifact_verification");
}

async function readLocalV2DagJsonArtifact(
  outDir: string,
  fileName: string,
  verification: LocalV2DagLocalArtifactVerification = {},
) {
  const body = await readFile(path.join(resolveLocalV2OutDir(outDir), fileName));
  verifyLocalV2DagLambdaArtifactBody({
    body,
    expectedSha256: verification.expectedSha256,
    expectedSizeBytes: verification.expectedSizeBytes,
  });
  return parseCanonicalEvidenceArtifact(body);
}

async function readLocalV2DagBundle(
  outDir: string,
  verification: LocalV2DagLocalArtifactVerification = {},
): Promise<CanonicalEvidenceBundle | null> {
  try {
    const parsed = await readLocalV2DagJsonArtifact(
      outDir,
      "CanonicalEvidenceBundle.json",
      verification,
    );
    if (
      !isRecord(parsed) ||
      (parsed.schemaVersion !== "certscore.v2.canonical-evidence-bundle.v1" &&
        parsed.schemaVersion !== "certscore.v2.alpha.1")
    ) {
      if (verification.strictPublication) throw new ReportPublicationInvariantError("artifact_contract_invalid", "artifact_verification");
      return null;
    }
    return parsed as CanonicalEvidenceBundle;
  } catch (error) {
    rethrowPermanentPublicationArtifactFailure(error, verification.strictPublication);
    return null;
  }
}

async function readLocalV2DagManifest(
  outDir: string,
  verification: LocalV2DagLocalArtifactVerification = {},
): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await readLocalV2DagJsonArtifact(
      outDir,
      "LocalV2DagLambdaManifest.json",
      verification,
    );
    if (!isRecord(parsed) && verification.strictPublication) throw new ReportPublicationInvariantError("artifact_contract_invalid", "artifact_verification");
    return isRecord(parsed) ? parsed : null;
  } catch (error) {
    rethrowPermanentPublicationArtifactFailure(error, verification.strictPublication);
    return null;
  }
}

async function readLocalV2ConsentControlGeometry(outDir: string, manifest: Record<string, unknown> | null = null, verifiedManifest = false): Promise<Record<string, unknown> | null> {
  try {
    const raw = await readFile(path.join(resolveLocalV2OutDir(outDir), "ConsentControlGeometryEvidence.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    const digest = createHash("sha256").update(raw).digest("hex");
    return bindNarrowGeometry(withVerifiedConsentVisualSource(isRecord(parsed) ? parsed : null, manifest, digest),
      verifiedManifest ? manifest : null, digest, Buffer.byteLength(raw));
  } catch {
    return null;
  }
}

function parseS3Uri(uri: string) {
  if (!uri.startsWith("s3://")) {
    throw new Error("Local v2 DAG Lambda scan artifact URI must be s3://.");
  }
  const withoutScheme = uri.slice("s3://".length);
  const slashIndex = withoutScheme.indexOf("/");
  if (slashIndex <= 0 || slashIndex === withoutScheme.length - 1) {
    throw new Error("Local v2 DAG Lambda scan artifact URI is missing bucket or key.");
  }
  return {
    bucket: withoutScheme.slice(0, slashIndex),
    key: withoutScheme.slice(slashIndex + 1)
  };
}

function localV2ScreenshotStoragePointer(input: {
  scanArtifactUri?: string | null;
  scanId: string;
  screenshotPath: string;
}): { bucket: string | null; key: string } {
  const screenshotPath = input.screenshotPath.trim();
  if (screenshotPath.startsWith("s3://")) {
    const { bucket, key } = parseS3Uri(screenshotPath);
    return { bucket, key };
  }

  const normalizedPath = screenshotPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const localV2Index = normalizedPath.indexOf("local-v2-dag-scans/");
  if (localV2Index >= 0) {
    return { bucket: null, key: normalizedPath.slice(localV2Index) };
  }

  if (input.scanArtifactUri) {
    try {
      const { bucket, key } = parseS3Uri(input.scanArtifactUri);
      const fileName = path.posix.basename(normalizedPath);
      if (fileName && fileName !== "." && fileName !== "/") {
        return {
          bucket,
          key: `${path.posix.dirname(key)}/auxiliary/${fileName}`
        };
      }
    } catch {
      // Fall through to the legacy local artifact key below.
    }
  }

  const fileName = path.posix.basename(normalizedPath) || "screenshot-pre-consent.png";
  return {
    bucket: null,
    key: `local-v2-dag-scans/${input.scanId}/${fileName}`
  };
}

export function inferS3ArtifactRegion(bucket: string) {
  // us-west-2 is retained for reading historical artifacts only. It is not an
  // active scanner execution region and must not be added to the dispatch list.
  const match = bucket.match(/(?:^|-)(eu-central-1|eu-west-1|us-west-1|us-west-2)(?:-|$)/);
  const region = match?.[1] ?? null;
  return region === "us-west-2" || isLocalV2DagLambdaAwsRegion(region)
    ? region
    : LOCAL_V2_DAG_LAMBDA_AWS_REGION;
}

async function streamToBuffer(body: GetObjectCommandOutput["Body"]) {
  if (!body) {
    throw new Error("Local v2 DAG Lambda scan artifact did not include a body.");
  }
  if (body instanceof Uint8Array) {
    return Buffer.from(body);
  }
  if (body instanceof Readable) {
    const chunks: Buffer[] = [];
    for await (const chunk of body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  if (typeof body === "object" && "transformToByteArray" in body && typeof body.transformToByteArray === "function") {
    return Buffer.from(await body.transformToByteArray());
  }
  throw new Error("Unsupported local v2 DAG Lambda scan artifact response body.");
}

export function verifyLocalV2DagLambdaArtifactBody(input: {
  body: Buffer;
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
}) {
  if (input.expectedSizeBytes !== null && input.expectedSizeBytes !== undefined && input.body.byteLength !== input.expectedSizeBytes) {
    throw new ReportPublicationInvariantError("artifact_size_mismatch", "artifact_verification", {message:"Local v2 DAG Lambda S3 artifact size mismatch."});
  }
  if (
    input.expectedSha256 &&
    createHash("sha256").update(input.body).digest("hex") !== input.expectedSha256
  ) {
    throw new ReportPublicationInvariantError("artifact_checksum_mismatch", "artifact_verification", {message:"Local v2 DAG Lambda S3 artifact checksum mismatch."});
  }
  return input.body;
}

const verifiedReportArtifactCache = new BoundedPromiseCache<string, unknown>({
  maxEntries: 6,
  ttlMs: 10 * 60 * 1_000,
});

async function readLocalV2DagJsonArtifactFromS3(input: {
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
  uri: string;
  transferredBytes?: ReadonlyMap<string, Buffer>;
}) {
  if (input.expectedSha256 && input.expectedSizeBytes && input.transferredBytes) {
    const body = input.transferredBytes.get(reportArtifactIdentityKey({
      uri: input.uri, sha256: input.expectedSha256, sizeBytes: input.expectedSizeBytes,
    }));
    if (body) {
      const parsed = parseCanonicalEvidenceArtifact(verifyLocalV2DagLambdaArtifactBody({
        body, expectedSha256: input.expectedSha256, expectedSizeBytes: input.expectedSizeBytes,
      }));
      // Preserve subsequent screenshot/evidence reads and stale-source retries:
      // the existing bounded cache must also receive this verified first read.
      void verifiedReportArtifactCache.getOrCreate(
        `${input.uri}:${input.expectedSha256}:${input.expectedSizeBytes}`, async () => parsed,
      );
      return parsed;
    }
  }
  // Cache immutable, fully verified bytes independently of report generation.
  // A stale-source retry still reloads mutable DB inputs, without rereading S3.
  if (!input.expectedSha256 || !input.expectedSizeBytes) {
    return readLocalV2DagJsonArtifactFromS3Uncached(input);
  }
  return verifiedReportArtifactCache.getOrCreate(
    `${input.uri}:${input.expectedSha256}:${input.expectedSizeBytes}`,
    () => readLocalV2DagJsonArtifactFromS3Uncached(input),
  );
}

async function readLocalV2DagJsonArtifactFromS3Uncached(input: {
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
  uri: string;
}) {
  const { bucket, key } = parseS3Uri(input.uri);
  const response = await getLocalV2DagS3Client(inferS3ArtifactRegion(bucket)).send(
    new GetObjectCommand({ Bucket: bucket, Key: key })
  );
  const body = verifyLocalV2DagLambdaArtifactBody({
    body: await streamToBuffer(response.Body),
    expectedSha256: input.expectedSha256,
    expectedSizeBytes: input.expectedSizeBytes
  });
  return parseCanonicalEvidenceArtifact(body);
}

const localV2DagS3Clients = new Map<string, S3Client>();

function getLocalV2DagS3Client(region: string) {
  const cached = localV2DagS3Clients.get(region);
  if (cached) {
    return cached;
  }
  const client = new S3Client({ region });
  localV2DagS3Clients.set(region, client);
  return client;
}

async function readLocalV2DagBundleFromS3(input: {
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
  uri: string;
  transferredBytes?: ReadonlyMap<string, Buffer>;
  strictPublication?: boolean;
}): Promise<CanonicalEvidenceBundle | null> {
  try {
    const parsed = await readLocalV2DagJsonArtifactFromS3(input);
    if (
      !isRecord(parsed) ||
      (parsed.schemaVersion !== "certscore.v2.canonical-evidence-bundle.v1" &&
        parsed.schemaVersion !== "certscore.v2.alpha.1")
    ) {
      if (input.strictPublication) throw new ReportPublicationInvariantError("artifact_contract_invalid", "artifact_verification");
      return null;
    }
    return parsed as CanonicalEvidenceBundle;
  } catch (error) {
    rethrowPermanentPublicationArtifactFailure(error, input.strictPublication);
    return null;
  }
}

async function readLocalV2DagManifestFromS3(input: {
  expectedSha256?: string | null;
  expectedSizeBytes?: number | null;
  uri: string;
  transferredBytes?: ReadonlyMap<string, Buffer>;
  strictPublication?: boolean;
}): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await readLocalV2DagJsonArtifactFromS3(input);
    if (!isRecord(parsed) && input.strictPublication) throw new ReportPublicationInvariantError("artifact_contract_invalid", "artifact_verification");
    return isRecord(parsed) ? parsed : null;
  } catch (error) {
    rethrowPermanentPublicationArtifactFailure(error, input.strictPublication);
    return null;
  }
}

function getLocalV2DagAuxiliaryArtifact(
  manifest: Record<string, unknown> | null,
  fileName: string
): LocalV2DagLambdaArtifactPointer | null {
  const artifacts = Array.isArray(manifest?.auxiliaryArtifacts) ? manifest.auxiliaryArtifacts : [];
  for (const value of artifacts) {
    const artifact = isRecord(value) ? value : null;
    const uri = getString(artifact?.uri);
    if (artifact?.fileName !== fileName || !uri) {
      continue;
    }
    const sizeBytes = artifact.sizeBytes;
    const sha256 = getString(artifact.sha256);
    const normalizedSizeBytes = typeof sizeBytes === "number" && Number.isSafeInteger(sizeBytes) && sizeBytes >= 0
      ? sizeBytes
      : null;
    if (!sha256 || normalizedSizeBytes === null) {
      return null;
    }
    return {
      sha256,
      sizeBytes: normalizedSizeBytes,
      uri,
      verificationRequired: true
    };
  }
  return null;
}

export async function readProjectedPolicyTextArtifact(pointer: LocalV2DagLambdaArtifactPointer, scanId: string) {
  if (process.env.NODE_ENV !== "production" && pointer.uri.includes(`/local-parity/${scanId}/auxiliary/`) && /^[a-f0-9-]{36}$/i.test(scanId)) {
    const fileName = path.basename(pointer.uri);
    for (const root of v2PolicyTextArtifactRoots()) {
      const candidate = resolvePolicyTextArtifactPath(path.join(root, scanId, fileName));
      if (!candidate) continue;
      if (!pointer.sha256 || !pointer.sizeBytes || pointer.sizeBytes > 1_000_000) throw new Error("Invalid retained policy text bounds.");
      const body = verifyLocalV2DagLambdaArtifactBody({ body: await readFile(candidate), expectedSha256: pointer.sha256, expectedSizeBytes: pointer.sizeBytes });
      return { text: decodeBoundedPolicyText(body), sha256: pointer.sha256, sizeBytes: body.byteLength };
    }
  }
  return readLocalV2DagPolicyTextArtifactFromS3(pointer);
}

const readVerifiedPolicyText = createVerifiedPolicyTextCache();

export async function readLocalV2DagPolicyTextArtifactFromS3(
  pointer: LocalV2DagLambdaArtifactPointer,
) {
  if (pointer.sizeBytes === null || pointer.sizeBytes <= 0 || pointer.sizeBytes > 1_000_000 || !pointer.sha256) {
    throw new Error("Policy text artifact metadata is missing or outside the retained size bound.");
  }
  const sha256 = pointer.sha256;
  const { bucket, key } = parseS3Uri(pointer.uri);
  // Validate the pointer and region on every call, before consulting immutable text.
  const client = getLocalV2DagS3Client(inferS3ArtifactRegion(bucket));
  return readVerifiedPolicyText(pointer, async () => {
    const response = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key })
    );
    const body = verifyLocalV2DagLambdaArtifactBody({
      body: await streamToBuffer(response.Body),
      expectedSha256: pointer.sha256,
      expectedSizeBytes: pointer.sizeBytes,
    });
    return {
      text: decodeBoundedPolicyText(body),
      sourceText: decodeBoundedPolicyText(body, { preserveWhitespace: true }),
      sha256,
      sizeBytes: body.byteLength,
    };
  });
}

export function classifyPolicyTextArtifactVerificationFailure(
  error: unknown,
  source: "s3" | "local_mirror",
) {
  const message = error instanceof Error ? error.message : "";
  if (/metadata is missing|outside the retained size bound/i.test(message)) {
    return "policy_text_artifact_pointer_metadata_invalid";
  }
  if (/size mismatch/i.test(message)) {
    return "policy_text_artifact_size_mismatch";
  }
  if (/checksum mismatch/i.test(message)) {
    return "policy_text_artifact_checksum_mismatch";
  }
  if (/not valid bounded UTF-8 text/i.test(message)) {
    return "policy_text_artifact_invalid_bounded_text";
  }
  if (source === "local_mirror" && /unavailable/i.test(message)) {
    return "policy_text_local_mirror_unavailable";
  }
  return source === "local_mirror"
    ? "policy_text_local_mirror_read_failed"
    : "policy_text_artifact_fetch_failed";
}

async function loadVerifiedPolicyTextArtifacts(input: {
  bundle: CanonicalEvidenceBundle;
  manifest: Record<string, unknown> | null;
}) {
  const references = [...new Map(input.bundle.policySurfaceObservations.flatMap((surface) => {
    const reference = policySurfaceTextArtifactReference(surface);
    return reference ? [[reference.artifactId, reference] as const] : [];
  })).values()].slice(0, 16);
  const retainedByPointer = new Map<string, ReturnType<typeof readLocalV2DagPolicyTextArtifactFromS3>>();
  const entries = await Promise.all(references.map(async (reference) => {
    const pointer = getLocalV2DagAuxiliaryArtifact(input.manifest, reference.fileName);
    if (!pointer) {
      return [reference.artifactId, {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        verificationStatus: "missing_manifest_entry",
        failureReason: "policy_text_artifact_missing_from_verified_manifest",
      } satisfies RetainedPolicyTextArtifactEvidence] as const;
    }
    try {
      const pointerCacheKey = `${pointer.uri}\u0000${pointer.sha256 ?? ""}\u0000${pointer.sizeBytes ?? ""}`;
      let retainedPromise = retainedByPointer.get(pointerCacheKey);
      if (!retainedPromise) {
        retainedPromise = readLocalV2DagPolicyTextArtifactFromS3(pointer);
        retainedByPointer.set(pointerCacheKey, retainedPromise);
      }
      const retained = await retainedPromise;
      return [reference.artifactId, {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        text: retained.text,
        sourceText: retained.sourceText,
        sha256: retained.sha256,
        sizeBytes: retained.sizeBytes,
        uri: pointer.uri,
        verificationStatus: "verified",
      } satisfies RetainedPolicyTextArtifactEvidence] as const;
    } catch (error) {
      return [reference.artifactId, {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        sha256: pointer.sha256 ?? undefined,
        sizeBytes: pointer.sizeBytes ?? undefined,
        uri: pointer.uri,
        verificationStatus: "verification_failed",
        failureReason: classifyPolicyTextArtifactVerificationFailure(error, "s3"),
      } satisfies RetainedPolicyTextArtifactEvidence] as const;
    }
  }));
  return new Map<string, RetainedPolicyTextArtifactEvidence>(entries);
}

async function loadVerifiedLocalPolicyTextArtifacts(input: {
  bundle: CanonicalEvidenceBundle;
  localOutDir: string;
  manifest: Record<string, unknown> | null;
  archiveReplay?: boolean;
}) {
  const references = [...new Map(input.bundle.policySurfaceObservations.flatMap((surface) => {
    const reference = policySurfaceTextArtifactReference(surface);
    return reference ? [[reference.artifactId, reference] as const] : [];
  })).values()].slice(0, 16);
  const entries = await Promise.all(references.map(async (reference) => {
    const pointer = getLocalV2DagAuxiliaryArtifact(input.manifest, reference.fileName);
    if (!pointer) {
      return [reference.artifactId, {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        verificationStatus: "missing_manifest_entry",
        failureReason: "policy_text_artifact_missing_from_verified_manifest",
      } satisfies RetainedPolicyTextArtifactEvidence] as const;
    }
    try {
      if (pointer.sizeBytes === null || pointer.sizeBytes <= 0 || pointer.sizeBytes > 1_000_000 || !pointer.sha256) {
        throw new Error("Policy text artifact metadata is missing or outside the retained size bound.");
      }
      let resolved = input.archiveReplay ? null : resolvePolicyTextArtifactPath(reference.artifactPath, input.localOutDir);
      if (input.archiveReplay) {
        const manifestUri = getString(getRecord(input.manifest, "pointers")?.manifestUri);
        const base = manifestUri?.slice(0, manifestUri.lastIndexOf("/") + 1);
        const matches = Array.isArray(input.manifest?.auxiliaryArtifacts)
          ? input.manifest.auxiliaryArtifacts.filter(row => isRecord(row) && row.fileName === reference.fileName).length : 0;
        if (!base || matches !== 1 || pointer.uri !== `${base}auxiliary/${reference.fileName}`) {
          throw new Error("Retained policy text pointer metadata is missing or has ambiguous scan binding.");
        }
        const auxiliaryPath = path.join(input.localOutDir, "auxiliary", reference.fileName);
        const archivedFile = await lstat(auxiliaryPath).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "ENOENT") throw error;
          return null;
        });
        resolved = archivedFile ? auxiliaryPath : path.join(input.localOutDir, reference.fileName);
        const file = archivedFile ?? await lstat(resolved);
        if (!file.isFile() || file.size !== pointer.sizeBytes) throw new Error("Local retained policy text artifact size mismatch.");
      }
      if (!resolved) {
        throw new Error("Verified local policy text artifact is unavailable.");
      }
      const body = verifyLocalV2DagLambdaArtifactBody({
        body: await readFile(resolved),
        expectedSha256: pointer.sha256,
        expectedSizeBytes: pointer.sizeBytes,
      });
      return [reference.artifactId, {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        text: decodeBoundedPolicyText(body, { preserveWhitespace: input.archiveReplay }),
        sha256: pointer.sha256,
        sizeBytes: body.byteLength,
        uri: pointer.uri,
        ...(input.archiveReplay ? { localPath: resolved } : {}),
        verificationStatus: "verified",
      } satisfies RetainedPolicyTextArtifactEvidence] as const;
    } catch (error) {
      return [reference.artifactId, {
        artifactId: reference.artifactId,
        fileName: reference.fileName,
        sha256: pointer.sha256 ?? undefined,
        sizeBytes: pointer.sizeBytes ?? undefined,
        uri: pointer.uri,
        verificationStatus: "verification_failed",
        failureReason: input.archiveReplay && (error as NodeJS.ErrnoException)?.code === "ENOENT"
          ? "policy_text_local_mirror_unavailable"
          : classifyPolicyTextArtifactVerificationFailure(error, "local_mirror"),
      } satisfies RetainedPolicyTextArtifactEvidence] as const;
    }
  }));
  return new Map<string, RetainedPolicyTextArtifactEvidence>(entries);
}

const LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES = {
  "local_v2:screenshot_pre_consent": "screenshot-pre-consent.png",
  "local_v2:screenshot_pre_consent_settled": "screenshot-pre-consent-settled.png",
  "local_v2:screenshot_pre_consent_full_page": "screenshot-pre-consent-full-page.jpg",
  "local_v2:screenshot_pre_consent_geometry_proof": "screenshot-pre-consent-geometry-proof.png",
  "local_v2:screenshot_pre_consent_cmp_controls": "screenshot-pre-consent-cmp-controls.png",
  "local_v2:screenshot_pre_consent_packet_recovery": "screenshot-pre-consent-packet-recovery.png",
  "local_v2:screenshot_pre_consent_cmp_empty": "screenshot-pre-consent-cmp-empty.png"
} as const;

const LOCAL_V2_VISUAL_EVIDENCE_ALTERNATE_FILE_NAMES: Partial<Record<
  keyof typeof LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES,
  readonly string[]
>> = {
  "local_v2:screenshot_pre_consent_full_page": [
    "screenshot-pre-consent-full-page.jpg",
    "screenshot-pre-consent-full-page.png",
  ],
};

function localV2VisualEvidenceFileNames(id: keyof typeof LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES) {
  return LOCAL_V2_VISUAL_EVIDENCE_ALTERNATE_FILE_NAMES[id] ?? [LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES[id]];
}

function localV2VisualEvidenceMimeType(fileName: string): "image/png" | "image/jpeg" {
  return fileName.toLowerCase().endsWith(".jpg") || fileName.toLowerCase().endsWith(".jpeg")
    ? "image/jpeg"
    : "image/png";
}

export type LocalV2DagVisualEvidencePointer = {
  bucket: string | null;
  id: keyof typeof LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES;
  key: string;
  mimeType: "image/png" | "image/jpeg";
  status: "available";
};

type RetainedReportPointer = { uri: string; sha256: string; sizeBytes: number };

type LocalHistoricalPrivacyNoticeInput = {
  scanId: string;
  bundlePath: string;
  manifestPath: string;
  bundlePointer: RetainedReportPointer;
  manifestPointer: RetainedReportPointer;
  customerProfile?: "sits";
};

/** Operator-only replay of local copies referenced by a retained completed result. */
export async function replayLocalHistoricalPrivacyNotice(input: LocalHistoricalPrivacyNoticeInput) {
  return (await loadLocalHistoricalPrivacyNoticeReplay(input)).review;
}

export async function loadLocalHistoricalPrivacyNoticeReplay(input: LocalHistoricalPrivacyNoticeInput) {
  const { scanId, bundlePath, manifestPath, bundlePointer, manifestPointer } = input;
  const readVerified = async (file: string, pointer: RetainedReportPointer, name: string) => {
    if (!pointer.uri.endsWith(`/${scanId}/${name}`) || !/^[a-f0-9]{64}$/.test(pointer.sha256) ||
        !Number.isSafeInteger(pointer.sizeBytes) || pointer.sizeBytes <= 0 ||
        (await stat(file)).size !== pointer.sizeBytes) throw new Error(`Invalid retained ${name} size or scan binding.`);
    return parseCanonicalEvidenceArtifact(verifyLocalV2DagLambdaArtifactBody({
      body: await readFile(file), expectedSha256: pointer.sha256, expectedSizeBytes: pointer.sizeBytes,
    }));
  };
  const [parsed, manifest] = await Promise.all([
    readVerified(bundlePath, bundlePointer, "CanonicalEvidenceBundle.json"),
    readVerified(manifestPath, manifestPointer, "LocalV2DagLambdaManifest.json"),
  ]);
  if (!isRecord(parsed) || !isRecord(manifest) || parsed.scanId !== scanId || manifest.scanId !== scanId ||
      !["certscore.v2.canonical-evidence-bundle.v1", "certscore.v2.alpha.1"].includes(String(parsed.schemaVersion)) ||
      !Array.isArray(parsed.policySurfaceObservations) ||
      getRecord(manifest, "pointers")?.scanArtifactUri !== bundlePointer.uri ||
      getRecord(manifest, "pointers")?.manifestUri !== manifestPointer.uri) {
    throw new Error("The retained manifest and bundle do not bind to this completed scan.");
  }
  const bundle = parsed as CanonicalEvidenceBundle;
  const archiveDir = path.dirname(path.resolve(manifestPath));
  const sourceBundle = { schemaVersion: bundle.schemaVersion, ...bundlePointer, verificationStatus: "verified" as const };
  const context: PolicyTextEvidenceContext = {
    scanId, generatedAt: bundle.completedAt, sourceBundle, verifiedReplayOnly: true,
    artifactsById: await loadVerifiedLocalPolicyTextArtifacts({ bundle, localOutDir: archiveDir, manifest, archiveReplay: true }),
  };
  const finalUrl = getLocalV2FinalDocumentUrl(bundle) ?? bundle.normalizedUrl;
  const postAcceptMetadata = getRecord(getRecord(manifest, "artifactMetadata"), "postAcceptPacketUri");
  const packetUri = getString(getRecord(manifest, "pointers")?.postAcceptPacketUri);
  const packetSha256 = getString(postAcceptMetadata?.sha256);
  const packetSize = postAcceptMetadata?.sizeBytes;
  const packetSuffix = "lanes/accept_observation/PostAcceptEvidencePacket.json";
  let afterAcceptPacketPath: string | null = null;
  let afterAcceptRegistration: string | null = null;
  let postAccept: ReturnType<typeof projectVerifiedPostAcceptForms> | null = null;
  if (packetUri && packetSha256 && typeof packetSize === "number") {
    // Result exports use a short basename. Lambda parity retains the lane path.
    const location = path.join(archiveDir, path.basename(manifestPath) === "manifest.json" ? "accept.json" : packetSuffix);
    try {
      const verified = await readVerified(location, { uri: packetUri, sha256: packetSha256, sizeBytes: packetSize }, packetSuffix);
      const retained = postAcceptEvidencePacketSchema.safeParse(verified);
      if (retained.success && retained.data.parentScanId === scanId &&
          (retained.data.scanId === scanId || retained.data.scanId === `${scanId}:accept_observation`) &&
          [finalUrl, bundle.normalizedUrl].includes(retained.data.normalizedUrl)) {
        afterAcceptPacketPath = location;
        afterAcceptRegistration = retained.data.acceptanceRegistration.status;
        postAccept = projectVerifiedPostAcceptForms(projectPostAcceptEvidenceForReport({
          packet: verifyPostAcceptPacketFormImages(retained.data), packetSha256,
        }), scanId);
      }
    } catch {
      // The notice and independently verified baseline inventory remain usable.
    }
  }
  const review = buildRetainedPrivacyNoticeReview({
    scanId, bundle, finalUrl, context, postAccept, afterAcceptPacketPath, afterAcceptRegistration, customerProfile: input.customerProfile,
  });
  const replay = {
    ...review, version: "certscore.historical-privacy-notice-review.v1",
    sourceBundle: { ...sourceBundle, path: path.resolve(bundlePath) },
    sourceManifest: { ...manifestPointer, path: path.resolve(manifestPath) },
  };
  return { bundle, policyTextEvidenceContext: context, review: replay };
}

/** Apply the existing notice checks to verified retained documents from either reader. */
export function buildRetainedPrivacyNoticeReview(input: {
  scanId: string;
  bundle: CanonicalEvidenceBundle;
  finalUrl: string;
  context: PolicyTextEvidenceContext;
  postAccept: ReturnType<typeof projectVerifiedPostAcceptForms> | null;
  afterAcceptPacketPath?: string | null;
  afterAcceptRegistration: string | null;
  customerProfile?: "sits";
}) {
  const { scanId, bundle, finalUrl, context, postAccept, afterAcceptPacketPath = null, afterAcceptRegistration } = input;
  const discovered = bundle.policySurfaceObservations;
  const rootDomain = registrableDomain(new URL(finalUrl).hostname);
  const governing = { surfaces: [] as LocalV2PolicySurface[], unresolvedSupplementIds: [] as string[] };
  const policyModules = (bundle.modulesRun ?? []).filter(row => /policySurfaceScanner/i.test(row.moduleName));
  const policyLane = bundle.scanLaneRuns?.find(row => row.laneId === "policy_evidence");
  const laneComplete = policyModules.some(row => row.status === "completed") &&
    policyModules.every(row => row.status === "completed") &&
    (!policyLane || policyLane.executionOutcome === "success");
  const homepageNoGo = bundle.scanNoGoAssessment?.decision === "no_go";
  const primaryLanguage = getLocalV2PrimaryLanguage(bundle);
  const summary = summarizePolicySurfaces(dedupePolicySurfaces(discovered, finalUrl), rootDomain, {
    discoveredPolicySurfaces: discovered, policyTextEvidenceContext: context, targetUrl: finalUrl,
    primaryLanguage, homepageNoGo, scanStartedAt: bundle.startedAt,
    policyEvidenceLaneStatus: laneComplete ? "complete" : "degraded",
    onGoverningPolicyReview: value => Object.assign(governing, value),
  });

  const primaryId = summary.selectedPrivacyPolicyDocument?.observationId;
  const possible = governing.surfaces.filter(surface => surface.documentRole === "policy_document" &&
    ["target_controller", "first_party_brand"].includes(surface.targetRelationship ?? ""));
  const primary = possible.find(surface => surface.observationId === primaryId) ??
    (possible.length === 1 ? possible[0] : undefined);
  const coverageIssues: string[] = [];
  if (!primary || homepageNoGo) coverageIssues.push("governing_scope_unverified");
  if (!laneComplete) coverageIssues.push("policy_lane_coverage_unverified");
  coverageIssues.push(...governing.unresolvedSupplementIds.map(id => `material_supplement_unavailable:${id}`));
  const documents: HistoricalNoticeDocument[] = possible.map(surface => {
    const retained = resolvePolicySurfaceTextEvidence(surface, context);
    const language = surface.documentLanguage?.toLowerCase().split("-")[0];
    // A supporting notice can be a different audience or language. Restrict
    // positive answers to the selected notice and explicitly applicable supplements.
    const applicable = !homepageNoGo && !!primary && (surface === primary ||
      surface.selectionReasonCodes?.includes("material_gdpr_notice_supplement") === true &&
      !!language && language === primary.documentLanguage?.toLowerCase().split("-")[0]);
    const projected = summary.policyTextEvidenceProjection.documents.find(row => row.observationId === surface.observationId);
    const limitations = [...(projected?.limitationKeys ?? []),
      ...(language !== "en" || (primaryLanguage && primaryLanguage.split("-")[0] !== "en") || surface.translationApplied
        ? ["applicable_english_language_unverified"] : []),
      ...(applicable ? [] : ["supporting_document_applicability_unverified"])];
    if (applicable && (limitations.length || projected?.extractionStatus !== "complete" ||
        surface.governingPolicyBodyAssessment?.state !== "substantive" ||
        surface.contentCoverage?.status !== "complete")) coverageIssues.push(`document_coverage_limited:${surface.observationId}`);
    if (surface !== primary && surface.selectionReasonCodes?.includes("material_gdpr_notice_supplement") && !applicable)
      coverageIssues.push(`material_supplement_applicability_unverified:${surface.observationId}`);
    const artifact = retained?.sha256 && retained.uri && retained.sizeBytes ? {
      id: retained.artifactId, ...(retained.localPath ? { path: retained.localPath } : {}), sha256: retained.sha256,
      uri: retained.uri, sizeBytes: retained.sizeBytes,
    } : null;
    return { surface, applicable, artifact, limitations, artifactVerificationStatus: retained?.verificationStatus ?? "missing_reference",
      text: retained?.verificationStatus === "verified" && !surface.translationApplied &&
        !["blocked", "low_quality", "thin"].includes(projected?.extractionStatus ?? "") ? retained.text ?? null : null };
  });

  const passive = deriveCollectionSurfaceAssessment({ bundle, canonicalDocumentUrl: finalUrl, scanId, assessedAt: bundle.completedAt });
  const forms = {
    rows: [...passive.forms.map((form): CollectionSurfaceTableRow => ({
      id: form.formRef, form, capturedAt: "", snapshot: { status: "unavailable" },
    })), ...(postAccept?.rows ?? [])],
    passiveStatus: passive.assessmentStatus,
    afterAcceptStatus: !postAccept ? "unavailable" : postAccept.limited ? "limited"
      : postAccept.rows.length ? "observed" : "unavailable",
    passiveEvidenceRef: passive.evidenceRefs[0] ?? null,
    passiveInventorySha256: passive.sourceHash,
    afterAcceptPacketPath, afterAcceptRegistration,
  };
  const isStartingPageVisit = (scenario?: string) =>
    scenario === "fresh_pre_consent" || scenario === "pre_consent";
  const events = new Map((bundle.networkEvents ?? [])
    .filter(event => event.documentUrl === finalUrl && isStartingPageVisit(event.scenario))
    .map(event => [event.eventId, event]));
  const services = (bundle.normalizedVendorObservations ?? []).map(vendor => {
    // A cookie carried by a request can identify the cookie's owner without
    // identifying the service contacted by that request.
    const endpointEventIds = (vendor.matchSources ?? []).flatMap(source =>
      source.sourceEventId && ["network_request", "script_url", "iframe_url", "endpoint_pattern"].includes(source.source) ? [source.sourceEventId] : []);
    const uses = [...new Set(endpointEventIds)].flatMap(eventId => {
      const event = events.get(eventId);
      return event ? [{ evidenceRef: `networkEvent:${eventId}`, pageUrl: finalUrl, phase: event.scenario ?? null }] : [];
    });
    return {
      label: vendor.product ?? vendor.vendor,
      aliases: uniqueStrings([vendor.product, vendor.vendor, vendor.entity]),
      purpose: vendor.servicePurpose ?? resolveCanonicalServicePurpose(vendor),
      evidenceRef: `normalizedVendorObservation:${vendor.observationId}`, uses,
      ...(!uses.length ? { unboundEvidenceRefs: (vendor.matchedEvidenceRefs ?? []).map(ref => ref.refId) } : {}),
    };
  });
  const complaintCoverage = summary.article13CoverageAssessments.some(row =>
    row.topic === "supervisory_authority" && row.coverageStatus === "sufficient");
  const governingUrls = primary
    ? uniqueStrings([primary.finalUrl, primary.normalizedUrl, primary.url, canonicalPolicySurfaceUrl(primary, finalUrl)]) : [];
  const governingTransferExcerpts = summary.article13DisclosureSignals.flatMap(signal =>
    signal.disclosureType === "international_transfers" && signal.status === "observed" && signal.evidenceText &&
    signal.selectedPolicySectionUrl && governingUrls.includes(signal.selectedPolicySectionUrl) ? [signal.evidenceText] : []);
  const review = buildHistoricalPrivacyNoticeReview({
    scanId, documents, governingDocumentId: primary?.observationId, governingTransferExcerpts, forms, services, coverageIssues, customerProfile: input.customerProfile,
    completeTopicIds: complaintCoverage ? ["DSE-017"] : [],
  });
  return {
    scanId, startingPageUrl: finalUrl, capturedAt: bundle.completedAt,
    governingDocumentId: primary?.observationId ?? null, coverageIssues,
    unresolvedSupplementCandidates: discovered.filter(surface => governing.unresolvedSupplementIds.includes(surface.observationId))
      .map(surface => ({ id: surface.observationId, url: surface.normalizedUrl ?? surface.url,
        finalUrl: surface.finalUrl ?? null, status: surface.status, selectionReasons: surface.selectionReasonCodes ?? [] })),
    offsetBasis: "zero-based UTF-16 offsets in the verified UTF-8 artifact; end is exclusive",
    recipientComparisonScope: "Named recipients and categories are notice statements. The starting-page baseline network service inventory is a separate comparison aid and does not establish recipient status or completeness.",
    serviceComparisonScope: "Canonical service identities retained in the bundle. Positive joins require a request bound to the starting-page document in the baseline visit. Frame-only or later observations can require additional evidence.",
    documents: documents.map(({ surface, text, applicable, artifact, limitations, artifactVerificationStatus }) => ({
      id: surface.observationId, selection: surface.governingPolicySelection, applicable, artifact,
      textVerified: text !== null, artifactVerificationStatus, textCoverage: surface.documentTextCoverage ?? null, limitations,
      sourceUrl: surface.url, sourcePageUrl: surface.linkSourcePageUrl ?? null,
      finalUrl: surface.finalUrl ?? null, retrievedAt: surface.retrievedAt ?? null,
      language: surface.documentLanguage ?? null, ownership: surface.targetRelationship ?? null,
    })),
    services, formCoverage: { ...forms, rows: forms.rows.map(row => ({
      id: row.id, formRef: row.form.formRef, label: row.form.title ?? null, surfaceType: row.form.surfaceType,
      pageUrl: row.form.pageUrl, phase: row.capturePhase ?? "pre_consent", captureProvenance: row.captureProvenance,
      evidenceRefs: row.form.evidenceRefs.map(ref => ref.refId),
    })) }, ...review,
  };
}

function projectMaterializedPrivacyNotice(input: {
  bundle: CanonicalEvidenceBundle;
  finalUrl: string;
  context: PolicyTextEvidenceContext;
  manifest: Record<string, unknown>;
  postAcceptReportProjection: Parameters<typeof projectVerifiedPostAcceptForms>[0];
}) {
  const { bundle, finalUrl, context, manifest, postAcceptReportProjection } = input;
  const bundleUri = context.sourceBundle.uri;
  if (context.sourceBundle.verificationStatus !== "verified" || !bundleUri) return undefined;
  const prefix = bundleUri.slice(0, bundleUri.lastIndexOf("/") + 1);
  const entries = Array.isArray(manifest.auxiliaryArtifacts) ? manifest.auxiliaryArtifacts : [];
  const artifactsById = new Map<string, RetainedPolicyTextArtifactEvidence>();
  for (const [id, artifact] of context.artifactsById ?? []) {
    if (artifact.uri === `${prefix}auxiliary/${artifact.fileName}` &&
        entries.filter(entry => isRecord(entry) && entry.fileName === artifact.fileName).length === 1) {
      artifactsById.set(id, { ...artifact, text: artifact.sourceText });
    }
  }
  const packet = bundle.postAcceptEvidence;
  const accept = packet?.parentScanId === bundle.scanId &&
    [bundle.scanId, `${bundle.scanId}:accept_observation`].includes(packet.scanId) &&
    [finalUrl, bundle.normalizedUrl].includes(packet.normalizedUrl) ? packet : null;
  const evidence = historicalPrivacyNoticeReportEvidence(buildRetainedPrivacyNoticeReview({
    scanId: bundle.scanId, bundle, finalUrl, context: { ...context, artifactsById, verifiedReplayOnly: true },
    postAccept: accept ? projectVerifiedPostAcceptForms(postAcceptReportProjection, bundle.scanId) : null,
    afterAcceptRegistration: accept?.acceptanceRegistration.status ?? null,
  }));
  return boundMaterializedPrivacyNoticeEvidence(evidence);
}

export async function resolveLocalV2DagVisualEvidencePointer(
  scanRecord: ScanDetailResponse,
  artifactId: string
): Promise<LocalV2DagVisualEvidencePointer | null> {
  const input = getLocalV2DagReportInput(scanRecord);
  if (
    !input ||
    scanRecord.scan.status !== "completed" ||
    !Object.prototype.hasOwnProperty.call(LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES, artifactId)
  ) {
    return null;
  }

  const id = artifactId as keyof typeof LOCAL_V2_VISUAL_EVIDENCE_FILE_NAMES;
  const fileNames = localV2VisualEvidenceFileNames(id);
  const shouldReadLocalOutDir = shouldReadLocalV2DagReportOutDir(input);
  if (shouldReadLocalOutDir && input.outDir) {
    for (const fileName of fileNames) {
      try {
        const localPath = path.join(resolveLocalV2OutDir(input.outDir), fileName);
        if (statSync(localPath).isFile()) {
          return {
            bucket: null,
            id,
            key: `local-v2-dag-scans/${scanRecord.scan.id}/${fileName}`,
            mimeType: localV2VisualEvidenceMimeType(fileName),
            status: "available"
          };
        }
      } catch {
        // Fall through to the verified manifest pointer when the local mirror is unavailable.
      }
    }
  }

  const localManifest = shouldReadLocalOutDir && input.outDir
    ? await readLocalV2DagManifest(input.outDir)
    : null;
  const manifest = localManifest ?? (input.manifestArtifactUri
    ? await readLocalV2DagManifestFromS3({
        expectedSha256: input.manifestArtifactSha256,
        expectedSizeBytes: input.manifestArtifactSizeBytes,
        uri: input.manifestArtifactUri
      })
    : null);
  const screenshotArtifact = fileNames
    .map((fileName) => getLocalV2DagAuxiliaryArtifact(manifest, fileName))
    .find((artifact): artifact is LocalV2DagLambdaArtifactPointer => Boolean(artifact));
  if (!screenshotArtifact) {
    return null;
  }

  try {
    const { bucket, key } = parseS3Uri(screenshotArtifact.uri);
    return {
      bucket,
      id,
      key,
      mimeType: localV2VisualEvidenceMimeType(screenshotArtifact.uri),
      status: "available"
    };
  } catch {
    return null;
  }
}

async function readLocalV2ConsentControlGeometryFromS3(
  artifact: LocalV2DagLambdaArtifactPointer
): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await readLocalV2DagJsonArtifactFromS3({
      expectedSha256: artifact.sha256,
      expectedSizeBytes: artifact.sizeBytes,
      uri: artifact.uri
    });
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function buildVendorResolverInputs(bundle: Partial<Pick<CanonicalEvidenceBundle, "networkEvents" | "scriptEvents" | "iframeEvents" | "cookieEvents">>): VendorResolverInput[] {
  return [
    ...(bundle.networkEvents ?? []).map((event) => ({
      consentStateAtTime: event.consentStateAtTime,
      evidenceId: event.eventId,
      evidenceRef: {
        refId: `ref_${event.eventId}`,
        eventId: event.eventId,
        eventType: event.eventType,
        url: sanitizeEvidenceRequestUrl(requestUrl(event as Record<string, unknown>))
      },
      hostname: event.hostname ?? hostnameFromUrl(requestUrl(event as Record<string, unknown>)) ?? undefined,
      matchSource: "network_request" as const,
      scenario: event.scenario,
      sourceEventType: event.eventType,
      sourceScanner: event.sourceScanner,
      type: "request" as const,
      url: requestUrl(event as Record<string, unknown>) ?? undefined
    })),
    ...(bundle.scriptEvents ?? []).map((event) => ({
      consentStateAtTime: event.consentStateAtTime,
      evidenceId: event.eventId,
      evidenceRef: {
        refId: `ref_${event.eventId}`,
        eventId: event.eventId,
        eventType: event.eventType,
        url: sanitizeEvidenceRequestUrl(firstString(event.scriptUrl, event.url))
      },
      hostname: event.hostname ?? hostnameFromUrl(firstString(event.scriptUrl, event.url)) ?? undefined,
      matchSource: "script_url" as const,
      scenario: event.scenario,
      sourceEventType: event.eventType,
      sourceScanner: event.sourceScanner,
      type: "script" as const,
      url: firstString(event.scriptUrl, event.url) ?? undefined
    })),
    ...(bundle.iframeEvents ?? []).map((event) => ({
      consentStateAtTime: event.consentStateAtTime,
      evidenceId: event.eventId,
      evidenceRef: {
        refId: `ref_${event.eventId}`,
        eventId: event.eventId,
        eventType: event.eventType,
        url: sanitizeEvidenceRequestUrl(firstString(event.frameUrl, event.url))
      },
      hostname: event.hostname ?? hostnameFromUrl(firstString(event.frameUrl, event.url)) ?? undefined,
      matchSource: "iframe_url" as const,
      scenario: event.scenario,
      sourceEventType: event.eventType,
      sourceScanner: event.sourceScanner,
      type: "iframe" as const,
      url: firstString(event.frameUrl, event.url) ?? undefined
    })),
    ...(bundle.cookieEvents ?? []).map((event) => ({
      consentStateAtTime: event.consentStateAtTime,
      cookieName: event.cookieName,
      evidenceId: event.eventId,
      evidenceRef: {
        refId: `ref_${event.eventId}`,
        eventId: event.eventId,
        eventType: event.eventType,
        url: event.url
      },
      hostname: event.cookieDomain ?? event.hostname,
      matchSource: "cookie_name" as const,
      scenario: event.scenario,
      sourceEventType: event.eventType,
      sourceScanner: event.sourceScanner,
      type: "cookie" as const,
      url: event.url
    }))
  ];
}

export function hasConcreteCanonicalVendorAnchor(vendor: NormalizedVendorObservation) {
    const matchedUrls = uniqueStrings([
      ...(vendor.matchedUrls ?? []),
      ...(vendor.matchedEvidenceRefs ?? []).map((ref) => ref.url)
    ]);
    const matchedHostnames = uniqueStrings([
      ...(vendor.matchedHostnames ?? []),
      ...matchedUrls.map(hostnameFromUrl)
    ]);
    const resolverInputs: VendorResolverInput[] = [
      ...matchedUrls.map((url) => ({
        type: "request" as const,
        url,
        hostname: hostnameFromUrl(url) ?? undefined,
        matchSource: "network_request" as const
      })),
      ...(vendor.matchedCookieNames ?? []).flatMap((cookieName) =>
        (matchedHostnames.length > 0 ? matchedHostnames : [undefined]).map((hostname) => ({
          type: "cookie" as const,
          cookieName,
          hostname,
          matchSource: "cookie_name" as const
        }))
      )
    ];
    const concreteMatches = resolveVendorObservations(resolverInputs);
    const retainedProductIdentity = firstString(vendor.product, vendor.vendor, vendor.entity);
    if (concreteMatches.some((match) =>
      match.entity === vendor.entity &&
      firstString(match.product, match.vendor, match.entity) === retainedProductIdentity
    )) {
      return true;
    }
    const nonLabelRuntimeBasis = (vendor.basis ?? []).some((basis) =>
      /(?:global|storage_key|dom_selector)_match/i.test(basis)
    );
    return nonLabelRuntimeBasis && (vendor.matchedEvidenceIds?.length ?? 0) > 0;
}

function buildVendorEvidence(bundle: Partial<Pick<CanonicalEvidenceBundle, "networkEvents" | "scriptEvents" | "iframeEvents" | "cookieEvents" | "normalizedVendorObservations" | "observedJourneys">>) {
  const eventsById = new Map([
    ...(bundle.networkEvents ?? []),
    ...(bundle.scriptEvents ?? []),
    ...(bundle.iframeEvents ?? []),
    ...(bundle.cookieEvents ?? [])
  ].map((event) => [event.eventId, event]));
  const retainedNormalizedVendors = (bundle.normalizedVendorObservations ?? [])
    .filter(hasConcreteCanonicalVendorAnchor);
  const vendors = [
    ...retainedNormalizedVendors,
    ...resolveVendorObservations(buildVendorResolverInputs(bundle))
  ];
  return vendors.map((vendor) => {
    const vendorName = firstString(vendor.product, vendor.vendor, vendor.entity) ?? "Unknown vendor";
    const category = purposeToCategory(firstString(vendor.purpose));
    const displayCategory = resolveVendorDisplayCategory({
      product: vendor.product,
      purpose: vendor.purpose,
      regulatoryRelevance: vendor.regulatoryRelevance,
      vendor: vendor.vendor
    });
    const matchedHostnames = uniqueStrings([
      ...(vendor.matchedHostnames ?? []),
      ...(vendor.matchedEvidenceRefs ?? []).map((ref) => hostnameFromUrl(ref.url ?? ref.label) ?? ref.label)
    ].map((value) => {
      if (!value || /^https?:\/\//i.test(value)) {
        return hostnameFromUrl(value);
      }
      return value.toLowerCase();
    }));
    const evidenceHost = matchedHostnames[0] ?? null;
    const relatedJourneyFirstSeenMs = minimumNumber(
      ...(bundle.observedJourneys ?? [])
        .filter((journey) =>
          journey.relatedVendorObservationIds?.includes(vendor.observationId) ||
          journey.relatedVendors?.some((value) => value === vendor.vendor || value === vendor.product || value === vendorName) ||
          journey.vendor === vendor.vendor ||
          journey.displayName === vendor.product ||
          journey.displayName === vendorName
        )
        .map((journey) => journey.firstObservedAtMs)
    );
    const matchedEventIds = new Set([
      ...(vendor.matchedEvidenceIds ?? []),
      ...(vendor.matchedEvidenceRefs ?? []).map((ref) => ref.eventId),
      // Legacy references used refId for the event identifier. Bind only to
      // an actual event, with an exact URL match when the reference retains one.
      ...(vendor.matchedEvidenceRefs ?? []).flatMap((ref) => {
        const event = eventsById.get(ref.refId);
        return event && (!ref.url || ref.url === event.url) ? [event.eventId] : [];
      })
    ].filter((value): value is string => typeof value === "string" && value.length > 0));
    const relatedEventFirstSeenMs = minimumNumber(
      ...[
        ...(bundle.networkEvents ?? []),
        ...(bundle.scriptEvents ?? []),
        ...(bundle.iframeEvents ?? [])
      ]
        .filter((event) => matchedEventIds.has(event.eventId))
        .map((event) => event.timestampMs)
    );
    const observedVia = uniqueStrings((vendor.matchSources ?? []).map((source) => {
      const matchSource = firstString(source.source, source.sourceEventType)?.toLowerCase();
      if (!matchSource) {
        return null;
      }
      if (/cookie/.test(matchSource)) {
        return "cookie";
      }
      if (/script/.test(matchSource)) {
        return "script";
      }
      if (/iframe|frame/.test(matchSource)) {
        return "iframe";
      }
      if (/storage/.test(matchSource)) {
        return "storage";
      }
      if (/request|response|url|host/.test(matchSource)) {
        return "request";
      }
      if (/cmp|dom|global/.test(matchSource)) {
        return "runtime probe";
      }
      return matchSource.replace(/_/g, " ");
    }));
    return {
      beforeConsent: true,
      collectionEndpointType: "direct_third_party",
      confidence: typeof vendor.confidence === "number" ? vendor.confidence : 0.85,
      detectionSource: "local_v2_dag_runtime",
      firstSeenMs: minimumNumber(relatedJourneyFirstSeenMs, relatedEventFirstSeenMs),
      firstPartyOrThirdParty: "third_party",
      matchedSignatureId: vendor.observationId ?? null,
      matchedEventIds,
      matchedHostnames,
      matchedCookieNames: vendor.matchedCookieNames ?? [],
      matchedUrls: vendor.matchedUrls ?? [],
      attributionSignatures: vendor.basis ?? [],
      observedVia,
      regulatoryRelevance: vendor.regulatoryRelevance ?? [],
      scriptHost: evidenceHost,
      vendorDisplayCategory: displayCategory,
      servicePurpose: resolveCanonicalServicePurpose(vendor),
      registryAttribution: vendor.registryAttribution,
      vendorCategory: category,
      vendorName
    };
  });
}

function vendorRowsForCategories(
  vendors: ReturnType<typeof buildVendorEvidence>,
  categories: string[]
) {
  const categorySet = new Set(categories);
  return vendors.filter((vendor) => categorySet.has(vendor.vendorCategory));
}

function uniqueVendorRows(vendors: ReturnType<typeof buildVendorEvidence>) {
  const selected = new Map<string, ReturnType<typeof buildVendorEvidence>[number]>();
  for (const vendor of vendors) {
    selected.set(`${vendor.vendorName}:${vendor.scriptHost ?? ""}:${vendor.vendorCategory}`, vendor);
  }
  return [...selected.values()];
}

function vendorRowsForBehavioralAdvertising(vendors: ReturnType<typeof buildVendorEvidence>) {
  return vendors.filter((vendor) => {
    const relevance = vendor.regulatoryRelevance.join(" ").toLowerCase();
    const label = `${vendor.vendorCategory} ${vendor.vendorName} ${vendor.scriptHost ?? ""}`.toLowerCase();
    return vendor.vendorCategory === "retargeting" ||
      /cross_site_tracking|identity_resolution|audience_management|audience_segmentation|audience_matching|profile_activation/.test(relevance) ||
      /\b(retarget|remarket|audience|identity sync|idsync|pixel|meta pixel|facebook pixel|linkedin insight|tiktok pixel|pinterest tag)\b/.test(label);
  });
}

function vendorRowsForAdvertisingInfrastructure(vendors: ReturnType<typeof buildVendorEvidence>) {
  return vendors.filter((vendor) => {
    const relevance = vendor.regulatoryRelevance.join(" ").toLowerCase();
    return vendor.vendorCategory === "advertising" ||
      /advertising|ad_measurement|ad_verification|brand_safety|programmatic_ads|content_recommendation|video_ad_measurement|audience_measurement|attribution|tv_attribution/.test(relevance);
  });
}

function sanitizeIframeEvents(bundle: Pick<CanonicalEvidenceBundle, "iframeEvents">, rootDomain: string | null) {
  return (bundle.iframeEvents ?? []).slice(0, 75).map((event) => {
    const frameUrl = firstString(event.frameUrl);
    const hostname = hostnameFromUrl(frameUrl);
    return {
      consentStateAtTime: event.consentStateAtTime,
      frameName: firstString(event.frameName),
      frameUrl: retainedRequestUrlSample(frameUrl),
      hostname,
      preConsent: event.consentStateAtTime === "pre_consent",
      thirdParty: hostname ? !sameSite(hostname, rootDomain) : false,
      timestampMs: event.timestampMs
    };
  });
}

const EMBEDDED_CONTENT_HOST_PATTERNS = [
  /(^|\.)youtube(?:-nocookie)?\.com$/i,
  /(^|\.)youtu\.be$/i,
  /(^|\.)vimeo\.com$/i,
  /(^|\.)google\.[a-z.]+$/i,
  /(^|\.)googleapis\.com$/i,
  /(^|\.)openstreetmap\.org$/i,
  /(^|\.)spotify\.com$/i,
  /(^|\.)soundcloud\.com$/i,
  /(^|\.)twitter\.com$/i,
  /(^|\.)x\.com$/i,
  /(^|\.)platform\.twitter\.com$/i,
  /(^|\.)static\.ads-twitter\.com$/i,
  /(^|\.)analytics\.twitter\.com$/i,
  /(^|\.)t\.co$/i,
  /(^|\.)instagram\.com$/i,
  /(^|\.)cdninstagram\.com$/i,
  /(^|\.)facebook\.com$/i,
  /(^|\.)connect\.facebook\.net$/i,
  /(^|\.)tiktok\.com$/i,
  /(^|\.)analytics\.tiktok\.com$/i,
  /(^|\.)tiktokw\.us$/i,
  /(^|\.)linkedin\.com$/i,
  /(^|\.)px\.ads\.linkedin\.com$/i,
  /(^|\.)dc\.ads\.linkedin\.com$/i,
  /(^|\.)pinterest\.com$/i,
  /(^|\.)assets\.pinterest\.com$/i,
  /(^|\.)ct\.pinterest\.com$/i,
  /(^|\.)reddit\.com$/i,
  /(^|\.)redditstatic\.com$/i,
  /(^|\.)pixel-config\.reddit\.com$/i,
  /(^|\.)alb\.reddit\.com$/i,
  /(^|\.)disqus\.com$/i,
  /(^|\.)ssp\.disqus\.com$/i,
  /(^|\.)pixel\.byspotify\.com$/i,
  /(^|\.)typeform\.com$/i,
  /(^|\.)calendly\.com$/i,
  /(^|\.)hubspot(?:usercontent)?\.com$/i
];

const EMBEDDED_CONTENT_PATH_PATTERN = /\/embed\/|\/plugins\/|\/maps\/embed|\/widgets?\//i;
const SESSION_REPLAY_URL_PATTERN =
  /clarity\.ms|hotjar\.com|hotjar\.io|fullstory\.com|logrocket\.com|mouseflow\.com|contentsquare\.(?:com|net)|smartlook\.com|inspectlet\.com|luckyorange\.com|quantummetric\.com|sessioncam\.com/i;
const SESSION_REPLAY_VENDOR_PATTERN =
  /microsoft clarity|clarity|hotjar|fullstory|logrocket|mouseflow|contentsquare|smartlook|inspectlet|lucky orange|quantum metric|sessioncam/i;

function classifyEmbeddedContentPurpose(hostname: string | null | undefined, url?: string | null) {
  const text = `${hostname ?? ""} ${url ?? ""}`.toLowerCase();
  if (/imasdk\.googleapis\.com|ima3\.js|googletagservices\.com|gampad|doubleclick\.net|googleads\.g\.doubleclick\.net|brightline\.tv|freewheel|ad[-.]tech|video.*ad|ad.*video/.test(text)) {
    return "videoAdSdk";
  }
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com|typekit\.net|use\.typekit\.net|ajax\.googleapis\.com|unpkg\.com|cdn\.jsdelivr\.net/.test(text)) {
    return "fontStaticResource";
  }
  if (/youtube(?:-nocookie)?\.com|youtu\.be|vimeo\.com|spotify\.com|soundcloud\.com/.test(text)) {
    return "mediaEmbed";
  }
  if (/maps\/embed|google\.[a-z.]+\/maps|openstreetmap\.org/.test(text)) {
    return "mapEmbed";
  }
  if (/facebook\.com|connect\.facebook\.net|instagram\.com|cdninstagram\.com|tiktok\.com|analytics\.tiktok\.com|tiktokw\.us|linkedin\.com|px\.ads\.linkedin\.com|dc\.ads\.linkedin\.com|twitter\.com|x\.com|platform\.twitter\.com|static\.ads-twitter\.com|analytics\.twitter\.com|t\.co|pinterest\.com|assets\.pinterest\.com|ct\.pinterest\.com|reddit\.com|redditstatic\.com|pixel-config\.reddit\.com|alb\.reddit\.com|disqus\.com|ssp\.disqus\.com/.test(text)) {
    return "socialEmbed";
  }
  if (/typeform\.com|calendly\.com|hubspot(?:usercontent)?\.com|chat|widget/.test(text)) {
    return "formOrChatWidget";
  }
  return "otherEmbeddedContent";
}

function buildEmbeddedContentPurposeBuckets(observations: Array<{ hostname: string | null; frameUrl?: string | null; requestUrl?: string | null }>) {
  const buckets: Record<string, string[]> = {
    fontStaticResource: [],
    formOrChatWidget: [],
    mapEmbed: [],
    mediaEmbed: [],
    otherEmbeddedContent: [],
    socialEmbed: [],
    videoAdSdk: []
  };
  const addBucketHost = (bucket: string, host: string) => {
    if (bucket === "otherEmbeddedContent") {
      const alreadyClassified = Object.entries(buckets).some(([existingBucket, existingHosts]) =>
        existingBucket !== "otherEmbeddedContent" && existingHosts.includes(host)
      );
      if (alreadyClassified) {
        return;
      }
    } else {
      buckets.otherEmbeddedContent = (buckets.otherEmbeddedContent ?? []).filter((existingHost) => existingHost !== host);
    }
    buckets[bucket] = uniqueStrings([...(buckets[bucket] ?? []), host]);
  };
  for (const observation of observations) {
    const host = observation.hostname;
    if (!host) {
      continue;
    }
    const bucket = classifyEmbeddedContentPurpose(host, observation.frameUrl ?? observation.requestUrl ?? null);
    addBucketHost(bucket, host);
  }
  return buckets;
}

function isKnownEmbeddedContentUrl(url: string | null | undefined, hostnameFallback?: string | null) {
  if (classifyEmbeddedContentPurpose(hostnameFallback, url) === "fontStaticResource") return false;
  const hostname = hostnameFromUrl(url) ?? hostnameFallback ?? null;
  if (!hostname || !EMBEDDED_CONTENT_HOST_PATTERNS.some((pattern) => pattern.test(hostname))) {
    return false;
  }
  return EMBEDDED_CONTENT_PATH_PATTERN.test(url ?? "") || !/(^|\.)google\.[a-z.]+$/i.test(hostname);
}

export function summarizeEmbeddedContentEvidence(
  preconsentIframeEvents: ReturnType<typeof sanitizeIframeEvents>,
  preconsentRequests: CanonicalEvidenceBundle["networkEvents"],
) {
  const iframeObservations = preconsentIframeEvents
    .filter((event) => event.thirdParty && isKnownEmbeddedContentUrl(event.frameUrl, event.hostname))
    .map((event) => ({
      evidenceType: "iframe",
      vendorName: findRuntimeRequestOwner(event.frameUrl)?.vendor ?? null,
      frameUrl: retainedRequestUrlSample(event.frameUrl),
      hostname: event.hostname,
      initiatorType: "iframe",
      resourceType: "iframe",
      timestampMs: event.timestampMs
    }));
  const networkObservations = (preconsentRequests ?? [])
    .filter((event) => event.thirdParty === true || event.isThirdParty === true)
    .filter((event) => isKnownEmbeddedContentUrl(requestUrl(event), event.hostname ?? null))
    .filter((event) => {
      const url = requestUrl(event);
      const host = event.hostname ?? hostnameFromUrl(url);
      if (!/(?:^|\.)youtube(?:-nocookie)?\.com$/i.test(host ?? "")) return true;
      return /\/embed(?:\/|\?|$)/i.test(url ?? "") || /^(?:iframe|media|subdocument|video)$/i.test(event.resourceType ?? event.initiatorType ?? "");
    })
    .map((event) => ({
      evidenceType: "network_request",
      vendorName: findRuntimeRequestOwner(requestUrl(event))?.vendor ?? null,
      hostname: event.hostname ?? hostnameFromUrl(requestUrl(event)),
      initiatorType: event.initiatorType ?? event.resourceType,
      pageUrlSharedViaReferrer: typeof event.requestHeaders?.referer === "string" &&
        Boolean(hostnameFromUrl(event.topLevelUrl) && event.requestHeaders.referer.includes(hostnameFromUrl(event.topLevelUrl) ?? "")),
      referrerSent: Boolean(event.requestHeaders?.referer),
      requestUrl: retainedRequestUrlSample(requestUrl(event)),
      resourceType: event.resourceType,
      timestampMs: event.timestampMs
    }));
  const observations = [...iframeObservations, ...networkObservations].slice(0, 25);
  const embeddedContentPurposeBuckets = buildEmbeddedContentPurposeBuckets(observations);

  return {
    coverageRetained: true,
    embeddedContentHosts: uniqueStrings(observations.map((event) => event.hostname)),
    embeddedContentObservationCount: observations.length,
    embeddedContentObserved: observations.length > 0,
    embeddedContentPurposeBuckets,
    embedded_content_purpose_buckets: embeddedContentPurposeBuckets,
    iframeObservationCount: iframeObservations.length,
    networkObservationCount: networkObservations.length,
    observations
  };
}

function browserApiAccessRows(bundle: Pick<CanonicalEvidenceBundle, "runtimeTimeline">) {
  return (bundle.runtimeTimeline ?? [])
    .filter((event) => event.eventType === "browser_api_access")
    .map((event) => {
      const ref = event.evidenceRefs?.[0];
      const apiName = firstString(ref?.label)?.replace(/^Browser API access:\s*/i, "") ?? "browser_api_access";
      const category = firstString(ref?.excerpt) ?? "browser_api";
      return {
        apiName,
        category,
        consentStateAtTime: event.consentStateAtTime,
        fingerprintAttributeCategories: [category],
        highEntropySignals: [apiName],
        host: event.hostname ?? hostnameFromUrl(event.url),
        preConsent: event.consentStateAtTime === "pre_consent",
        timestampMs: event.timestampMs
      };
    });
}

function browserApiProbeInstalled(bundle: Pick<CanonicalEvidenceBundle, "modulesRun">) {
  return (bundle.modulesRun ?? []).some((moduleRun) =>
    (moduleRun.timingBreakdown ?? []).some((timing) =>
      timing.label === "browser api probe install"
    )
  );
}

const DEVICE_DATA_QUERY_KEY_PATTERN = /^(?:canvas(?:_hash)?|webgl(?:_renderer)?|plugin(?:_count)?|mime(?:_type)?(?:_count)?|audio(?:_hash)?|device(?:_id|_memory)?|hardware_concurrency|ua_(?:architecture|bitness|model|platform_version))$/i;

function sanitizedRequestShape(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const keys = [...new Set([...url.searchParams.keys()])].sort();
    return `${url.origin}${url.pathname}${keys.length > 0 ? `?${keys.join("&")}` : ""}`;
  } catch {
    return null;
  }
}

export function summarizeFingerprintingEvidence(bundle: Pick<CanonicalEvidenceBundle, "runtimeTimeline" | "modulesRun" | "networkEvents">) {
  const rows = browserApiAccessRows(bundle);
  const apiProbeRetained = browserApiProbeInstalled(bundle) || rows.length > 0;
  const fingerprintAttributeCategories = uniqueStrings(
    rows.flatMap((row) => row.fingerprintAttributeCategories)
  ).map((category) => category.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const coordinatedSignalClusterObserved = fingerprintAttributeCategories.filter((category) =>
    ["audio", "canvas", "high_entropy_client_hints", "webgl"].includes(category)
  ).length >= 2;
  const deviceDataLikeRequests = (bundle.networkEvents ?? []).flatMap((event) => {
    const urlValue = requestUrl(event);
    if (!urlValue || event.consentStateAtTime !== "pre_consent") return [];
    try {
      const url = new URL(urlValue);
      const parameterNames = [...new Set([...url.searchParams.keys()])]
        .filter((key) => DEVICE_DATA_QUERY_KEY_PATTERN.test(key));
      return parameterNames.length >= 2
        ? [{
            eventId: event.eventId,
            parameterNames: parameterNames.slice(0, 12),
            requestShape: sanitizedRequestShape(urlValue),
            timestampMs: event.timestampMs,
          }]
        : [];
    } catch {
      return [];
    }
  }).slice(0, 12);
  // Browser API access remains inventory. Promotion requires a distinct
  // retained transmission/device-payload corroborator from the same captured
  // pre-consent runtime, without depending on raw query values.
  const entropyTransmissionObserved = coordinatedSignalClusterObserved && deviceDataLikeRequests.length > 0;
  const strongCorroboratorObserved = entropyTransmissionObserved;
  const assessmentStrength = strongCorroboratorObserved
    ? "corroborated_collection"
    : coordinatedSignalClusterObserved
      ? "coordinated_cluster"
      : rows.length > 0
        ? "contextual_only"
        : "none_observed";
  return {
    assessmentContractVersion: "fingerprinting_evidence_assessment.v1",
    assessmentStrength,
    apiProbeRetained,
    artifactCount: rows.length,
    coordinatedSignalClusterObserved,
    coverageRetained: apiProbeRetained,
    distinctAttributeFamilyCount: fingerprintAttributeCategories.length,
    deviceDataLikeRequestCount: deviceDataLikeRequests.length,
    deviceDataLikeRequests,
    entropyLinkedToIdentifier: false,
    entropyTransmissionObserved,
    fingerprintAttributeCategories,
    fingerprintingObserved: strongCorroboratorObserved,
    highEntropySignals: uniqueStrings(rows.flatMap((row) => row.highEntropySignals)).slice(0, 12),
    hosts: uniqueStrings(rows.map((row) => row.host)),
    preConsentObserved: strongCorroboratorObserved && rows.some((row) => row.preConsent),
    promotionEligible: strongCorroboratorObserved,
    strongCorroboratorObserved
  };
}

/** Reuse the homepage runtime evidence adapters for verified additional-page bundles. */
export function summarizeFullSiteRuntimeEvidence(
  bundle: Pick<CanonicalEvidenceBundle, "iframeEvents" | "networkEvents" | "runtimeTimeline" | "modulesRun" | "collectionSurfaceObservations">,
  requestRows: Array<Record<string, unknown>>,
  documentUrl: string,
) {
  const root = registrableDomain(hostnameFromUrl(documentUrl));
  const frames = sanitizeIframeEvents(bundle, root).filter(event => event.preConsent);
  const requests = bundle.networkEvents.filter(event => event.consentStateAtTime === "pre_consent" && (!event.scenario || event.scenario === "fresh_pre_consent"));
  return {
    embeddedContentSummary: summarizeEmbeddedContentEvidence(frames, requests),
    fingerprintingEvidenceSummary: summarizeFingerprintingEvidence(bundle),
    sessionReplayEvidenceSummary: summarizeSessionReplayEvidence(buildVendorEvidence({ networkEvents: requests }), requests, requestRows),
    sensitiveThirdPartyTrackingCorrelation: deriveSensitiveThirdPartyTrackingCorrelation({
      collectionSurfaceObservations: bundle.collectionSurfaceObservations,
      requestPurposeRows: requestRows,
      runtimeCoverageRetained: bundle.modulesRun.some(run => run.moduleName === "preConsentRuntimeScanner" && run.status === "completed"),
    }),
    iframeSummary: {
      frameHostnames: uniqueStrings(frames.map(event => event.hostname)),
      iframeEvents: frames,
      preConsentIframeCount: frames.length,
      thirdPartyPreConsentIframeCount: frames.filter(event => event.thirdParty).length,
    },
  };
}

function isSessionReplayRequestRow(row: Record<string, unknown>) {
  const vendor = firstString(row.vendorName, row.vendor);
  const url = requestUrl(row);
  const category = firstString(row.category, row.vendorCategory);
  return (
    category === "session_replay" ||
    SESSION_REPLAY_VENDOR_PATTERN.test(vendor ?? "") ||
    SESSION_REPLAY_URL_PATTERN.test(url ?? "")
  );
}

function summarizeSessionReplayEvidence(
  vendorRows: ReturnType<typeof buildVendorEvidence>,
  preconsentRequests: CanonicalEvidenceBundle["networkEvents"],
  requestPurposeRows: Array<Record<string, unknown>>,
) {
  const sessionReplayVendors = vendorRowsForCategories(vendorRows, ["session_replay"])
    .filter((vendor) => SESSION_REPLAY_VENDOR_PATTERN.test(vendor.vendorName) || vendor.vendorCategory === "session_replay");
  const requestRows = [
    ...(preconsentRequests ?? []).filter(isSessionReplayRequestRow),
    ...requestPurposeRows.filter(isSessionReplayRequestRow)
  ] as Array<Record<string, unknown>>;
  const requestUrls = uniqueStrings(requestRows.map((row) => requestUrl(row)));
  const vendors = uniqueStrings([
    ...sessionReplayVendors.map((vendor) => vendor.vendorName),
    ...requestRows.map((row) => firstString(row.vendorName, row.vendor))
  ]).filter((vendor) => SESSION_REPLAY_VENDOR_PATTERN.test(vendor));
  const firstSeenMs = minimumNumber(...requestRows.map((row) => minimumNumber(row.timestampMs, row.tsMs)));
  const observed = vendors.length > 0 || requestUrls.length > 0;

  return {
    artifactCount: Math.max(vendors.length, requestUrls.length),
    collectionEndpointObserved: requestUrls.some((url) => /\/collect|\/events?|\/track|\/ingest|clarity\.ms\/collect/i.test(url)),
    consentStates: observed ? ["pre_consent"] : [],
    coverageRetained: true,
    firstSeenMs,
    libraryOnly: observed && requestUrls.every((url) => /(?:script|tag|recorder|hotjar|fullstory|logrocket|clarity\.ms\/tag)/i.test(url)),
    preConsentObserved: observed,
    requestUrls: requestUrls.slice(0, 10).map(url => sanitizeEvidenceRequestUrl(url)).filter((url):url is string=>Boolean(url)),
    vendors: vendors.slice(0, 10)
  };
}

export function buildPolicyRuntimeComparisonProjection(
  policySummary: Record<string, unknown>,
  requestRows: Array<Record<string, unknown>>,
) {
  const policyText = firstString(
    policySummary.retainedPrivacyPolicyTextExcerpt,
    policySummary.retained_privacy_policy_text_excerpt,
  ) ?? "";
  const policySourceUrl = Array.isArray(policySummary.privacyPolicyUrls)
    ? firstString(...policySummary.privacyPolicyUrls)
    : null;
  const policySentence = policyText
    .split(/(?<=[.!?])\s+/)
    .find((sentence) =>
      /optional analytics/i.test(sentence) &&
      /(?:basis of consent|consent[- ]based|only after.{0,80}consent|controlled by.{0,80}consent)/i.test(sentence)
    ) ?? null;
  const runtimeRow = requestRows.find((row) => {
    const runtimePhase = firstString(
      row.runtimePhase,
      row.runtime_phase,
      row.timingStatus,
      row.timing_status,
    );
    const classification = firstString(row.classification);
    const nonEssentialClassification =
      row.collectionEndpointObserved === true &&
      classification !== null &&
      ["tracker_beacon", "ad_request", "identifier_synchronization"].includes(classification);
    return (
      ["pre_consent", "before_consent"].includes(runtimePhase ?? "") &&
      (firstString(row.essentiality) === "non_essential" || nonEssentialClassification) &&
      Boolean(firstString(row.requestUrl, row.request_url, row.url))
    );
  });
  const runtimeUrl = firstString(runtimeRow?.requestUrl, runtimeRow?.request_url, runtimeRow?.url);
  if (!policySentence || !policySourceUrl || !runtimeRow || !runtimeUrl) {
    return {
      contradictionAssessment: null,
      policyClaimCandidates: [],
      policyRuntimeBridgeCandidates: [],
      runtimeBehaviorArtifacts: [],
    };
  }
  const digest = createHash("sha256")
    .update(`${policySourceUrl}\u0000${policySentence}\u0000${runtimeUrl}`)
    .digest("hex")
    .slice(0, 20);
  const policyAnchorId = `policy_claim:cookie_preferences_available:${digest}`;
  const runtimeAnchorId = `runtime_artifact:request:pre_consent:${digest}`;
  const bridgeId = `policy_runtime_bridge:${digest}`;
  const vendor = firstString(runtimeRow.vendor, runtimeRow.vendorName, runtimeRow.vendor_name);
  const host = firstString(runtimeRow.hostname, runtimeRow.host) ?? hostnameFromUrl(runtimeUrl);
  const policyClaimCandidate = {
    claimType: "cookie_preferences_available",
    confidence: 0.95,
    documentType: "privacy_policy",
    extractedBy: "wc01.persisted_policy_runtime_projection",
    extractionStatus: "fetched",
    extractionVersion: "policy_claim_candidate:v1",
    id: policyAnchorId,
    normalizedClaim: "Optional analytics is controlled by consent.",
    snippet: policySentence.slice(0, 600),
    snippetHash: `sha256:${createHash("sha256").update(policySentence).digest("hex")}`,
    sourceUrl: policySourceUrl,
  };
  const runtimeBehaviorArtifact = {
    artifactType: "request",
    confidence: typeof runtimeRow.confidence === "number" ? runtimeRow.confidence : 0.9,
    consentActionObserved: false,
    host,
    id: runtimeAnchorId,
    observationType: "analytics_vendor_fired_pre_consent",
    phase: "pre_consent",
    sourceArtifactRef: firstString(runtimeRow.sourceArtifactRef, runtimeRow.source_artifact_ref) ?? runtimeUrl,
    timestampMs: minimumNumber(runtimeRow.timestampMs, runtimeRow.timestamp_ms, runtimeRow.tsMs, runtimeRow.ts_ms),
    url: runtimeUrl,
    vendor,
  };
  const policyRuntimeBridgeCandidate = {
    bridgeRuleId: "wc01.policy_runtime.optional_analytics_preconsent_request_v1",
    confidence: 0.95,
    conflictType: "declared_cookie_choices_available_but_non_essential_tracking_fired_pre_choice",
    generatedBy: "wc01.persisted_policy_runtime_projection",
    id: bridgeId,
    mappingType: "deterministic_policy_runtime_mapping",
    mappingVersion: "policy_behavior_conflict_map:v1",
    policyAnchorRef: policyAnchorId,
    reasoning: "The retained policy states that optional analytics is consent-based while retained runtime evidence shows a classified non-essential analytics request before consent.",
    runtimeAnchorRef: runtimeAnchorId,
    sourceEvidenceIds: [policyAnchorId, runtimeAnchorId],
    supportsPromotionCandidate: true,
  };
  const contradictionAssessment = {
    assessmentContractVersion: "policy_runtime_contradiction_assessment.v1",
    conflictBridge: policyRuntimeBridgeCandidate,
    evidenceSufficiency: {
      conflictBridgePresent: true,
      policyAnchorPresent: true,
      promotionEligible: true,
      reviewStatus: "complete",
      runtimeAnchorPresent: true,
    },
    policyAnchor: policyClaimCandidate,
    policyClaimCandidates: [policyClaimCandidate],
    policyRuntimeBridgeCandidates: [policyRuntimeBridgeCandidate],
    runtimeAnchor: runtimeBehaviorArtifact,
    runtimeBehaviorArtifacts: [runtimeBehaviorArtifact],
  };
  return {
    contradictionAssessment,
    policyClaimCandidates: [policyClaimCandidate],
    policyRuntimeBridgeCandidates: [policyRuntimeBridgeCandidate],
    runtimeBehaviorArtifacts: [runtimeBehaviorArtifact],
  };
}

export function summarizePolicySurfaces(
  policySurfaces: ReturnType<typeof dedupePolicySurfaces>,
  rootDomain: string | null,
  options: {
    discoveredPolicySurfaces?: readonly LocalV2PolicySurface[];
    gdprTransparencyEvidenceProfile?: GdprTransparencyProductionEvidenceProfile | string | null;
    homepageNoGo?: boolean;
    policyTextEvidenceContext?: PolicyTextEvidenceContext;
    policyEvidenceLaneStatus?: "complete" | "degraded" | null;
    primaryLanguage?: string | null;
    privacyPolicyObserved?: boolean | null;
    scanStartedAt?: string | null;
    targetUrl?: string | null;
    onGoverningPolicyReview?: (review: {
      surfaces: LocalV2PolicySurface[];
      unresolvedSupplementIds: string[];
    }) => void;
  } = {}
) {
  const gdprTransparencyEvidenceProfile = normalizeGdprTransparencyProductionEvidenceProfile(
    options.gdprTransparencyEvidenceProfile
  );
  const gdprTransparencyProductionEvidenceEnabled =
    gdprTransparencyProductionEvidenceProfileEnabled(gdprTransparencyEvidenceProfile);
  const privacySurfaces = policySurfaces.filter((row) => row.surface.surfaceType === "privacy_policy");
  const cookieSurfaces = policySurfaces.filter((row) =>
    (row.surface.surfaceType === "cookie_settings" ||
      row.surface.surfaceType === "cookie_policy" && hasReportableCookieDocument(row.surface)) &&
    !isGenericThirdPartyPrivacySurface(row, rootDomain, { homepageNoGo: options.homepageNoGo === true })
  );
  const cookiePolicyText = cookieSurfaces
    .map((row) => firstString(row.surface.textExcerpt))
    .filter(Boolean)
    .join("\n");
  const policyCookieDisclosures = [
    ...new Map(
      cookieSurfaces
        .flatMap((row) =>
          (row.surface.policyCookieDisclosures ?? []).map((disclosure) => ({
            ...disclosure,
            sourceUrl:
              firstString(
                disclosure.sourceUrl,
                row.pageUrl,
                row.surface.normalizedUrl,
                row.surface.url,
              ) ?? disclosure.sourceUrl,
          }))
        )
        .map((disclosure) => [
          `${disclosure.sourceUrl.toLowerCase()}|${disclosure.cookieName.toLowerCase()}`,
          disclosure,
        ])
    ).values(),
  ].slice(0, 250);
  const discoveredPrivacySurfaces = (options.discoveredPolicySurfaces ?? [])
    .filter((surface) => surface.surfaceType === "privacy_policy")
    .filter((surface) => {
      const observedLink = surface.linkObservationState === "observed";
      // A generated seed label is not an observed target link, even when a
      // fetched guessed URL was historically marked linkObservation=observed.
      // A substantive verified guessed document can qualify independently below.
      if (surface.discoveryMethod === "guessed_common_path") {
        return false;
      }
      if (surface.status === "failed" && !observedLink) {
        return false;
      }
      return true;
    });
  const hasExcludedPolicyAncestor = (surface: LocalV2PolicySurface) => {
    if (surface.targetRelationship && surface.targetRelationship !== "unknown") return false;
    const parent = (options.discoveredPolicySurfaces ?? []).find(row => row.observationId === surface.parentObservationId);
    return Boolean(parent && ["service_provider", "unrelated"].includes(parent.targetRelationship ?? ""));
  };
  const targetRelevantDiscoveredPrivacySurfaces = discoveredPrivacySurfaces.filter((surface) =>
    !hasExcludedPolicyAncestor(surface) &&
    !isGenericThirdPartyPrivacySurface({
      pageUrl: canonicalPolicySurfaceUrl(surface, null),
      surface,
    }, rootDomain, { homepageNoGo: options.homepageNoGo === true })
  );
  const evaluatedPrivacySurfaces = privacySurfaces.filter((row) =>
    !hasExcludedPolicyAncestor(row.surface) &&
    isEvaluatedPrivacyPolicySurface(row.surface) &&
    !isGenericThirdPartyPrivacySurface(row, rootDomain, { homepageNoGo: options.homepageNoGo === true })
  );
  const retainedTargetPrivacySurfaces = privacySurfaces.filter((row) =>
    !hasExcludedPolicyAncestor(row.surface) &&
    !isGenericThirdPartyPrivacySurface(row, rootDomain, { homepageNoGo: options.homepageNoGo === true })
  ).sort((left, right) =>
    Number(isEvaluatedPrivacyPolicySurface(right.surface)) -
    Number(isEvaluatedPrivacyPolicySurface(left.surface))
  );
  const article13Surfaces = selectArticle13PrivacySurfaces(
    evaluatedPrivacySurfaces.filter((row) =>
      !isSpecializedPrivacySurfaceForDifferentAudience(row, rootDomain)
    )
  );
  const text = article13Surfaces
    .map((row) => readPolicySurfaceTextArtifact(row.surface, options.policyTextEvidenceContext))
    .filter(Boolean)
    .join("\n");
  const policyLanguageSurfaces = article13Surfaces.filter((row) =>
    row.surface.documentRole !== "policy_index"
  );
  const policyPrimaryLanguage = guessPrimaryLanguage({
    matchedLocales: policyLanguageSurfaces.flatMap((row) => [
      ...(row.surface.gdprTransparencyTopicCandidates ?? []).map((candidate) => candidate.matchedLocale),
      ...(row.surface.article13DisclosureSignals ?? []).map((signal) => signal.matchedLocale),
    ]),
    textSamples: policyLanguageSurfaces.flatMap((row) => [
      row.surface.title,
      row.surface.linkText,
      row.surface.textExcerpt,
    ]),
    urls: policyLanguageSurfaces.flatMap((row) => [
      row.pageUrl,
      row.surface.normalizedUrl,
      row.surface.url,
    ]),
  });
  const observedPolicyTopicHints = uniqueStrings(article13Surfaces.flatMap((row) => row.surface.observedTopics ?? []));
  const article13SignalDispositions = article13Surfaces.flatMap((row) => {
    const fullPolicyText = readPolicySurfaceTextArtifact(row.surface, options.policyTextEvidenceContext);
    // A sibling document cannot supply or invalidate this document's quality.
    // The adapter separately preserves supported retained-section positives
    // when full text is unavailable; absence coverage keeps its aggregate guards.
    const documentQuality = assessArticle13PolicyTextQuality(fullPolicyText ?? "", { mode: "retained_report" });
    return (row.surface.article13DisclosureSignals ?? []).map((signal) => {
      const evidenceText = firstString(signal.evidenceText);
      const retainedSectionExcerpt = firstString(signal.selectedPolicySectionExcerpt);
      const sourceBoundSectionExcerpt = retainedSectionExcerpt && fullPolicyText &&
        fullPolicyText.replace(/\s+/g, " ").trim().includes(retainedSectionExcerpt.replace(/\s+/g, " ").trim())
        ? retainedSectionExcerpt
        : null;
      const retainedPolicyContext = evidenceText && fullPolicyText
        ? buildPolicyEvidenceContextExcerpt(fullPolicyText, evidenceText)
        : null;
      const supportingContactContext = signal.disclosureType === "supervisory_authority"
        ? extractSupervisoryAuthoritySupportingContactContext(retainedPolicyContext ?? evidenceText ?? "")
        : null;
      const candidate = {
        confidence: signal.confidence,
        disclosureType: signal.disclosureType,
        evidenceText,
        evidenceSource: signal.evidenceSource,
        source: signal.source,
        status: signal.status,
        selectedEvidenceStrength: retainedPolicyContext ? "strong" : signal.selectedEvidenceStrength,
        selectedPolicySectionExcerpt: sourceBoundSectionExcerpt ?? retainedPolicyContext ?? retainedSectionExcerpt,
        selectedPolicySectionHeading: sourceBoundSectionExcerpt
          ? firstString(signal.selectedPolicySectionHeading)
          : retainedPolicyContext ? "Policy text context" : firstString(signal.selectedPolicySectionHeading),
        selectedPolicySectionUrl: firstString(signal.selectedPolicySectionUrl) ?? row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url,
        supportingContactContext,
        surfaceUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url
      };
      return {
        candidate,
        rejectReason: documentQuality.usable
          ? retainedArticle13SignalRejectReason(evidenceText ?? "", signal.disclosureType)
          : "code_or_non_policy_excerpt" as const,
      };
    });
  });
  const gdprTransparencyAdapterResults = article13Surfaces.map((row) => {
    const fullPolicyText = readPolicySurfaceTextArtifact(row.surface, options.policyTextEvidenceContext);
    // Unavailable full text is not evidence of poor document quality. Verified
    // retained bundle sections can still support positives; full-text integrity
    // and completeness remain separately required for absence conclusions.
    // Quality from a different policy must not supply this document's verdict.
    const documentQuality = gdprTransparencyProductionEvidenceEnabled && fullPolicyText
      ? assessArticle13PolicyTextQuality(fullPolicyText, { mode: "retained_report" })
      : undefined;
    return {
      result: adaptGdprTransparencyTopicCandidatesForProduction({
        isTargetRelevantPrivacyPolicy: ["target_controller", "first_party_brand"].includes(
          row.surface.targetRelationship ?? "unknown",
        ),
        pageUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url,
        targetUrl: options.targetUrl,
        policyTextQuality: documentQuality ? { usable: documentQuality.usable } : undefined,
        profile: gdprTransparencyEvidenceProfile,
        surface: row.surface
      }),
      row
    };
  });
  const gdprTransparencyProductionEvidenceDiagnostics =
    gdprTransparencyAdapterDiagnostics(gdprTransparencyAdapterResults);
  const gdprTransparencyAcceptedArticle13Signals = gdprTransparencyAdapterResults.flatMap(({ result, row }) =>
    result.acceptedProductionSignals.map((signal) => ({
      classifierProvenance: signal.classifierProvenance,
      classifierReasonCodes: signal.classifierReasonCodes,
      confidence: signal.confidence,
      disclosureType: signal.disclosureType,
      evidenceSource: signal.evidenceSource,
      evidenceText: signal.evidenceText,
      matchStrength: signal.matchStrength,
      matchedLocale: signal.matchedLocale,
      matchedTerm: signal.matchedTerm,
      productionCredit: signal.productionCredit,
      productionCreditProfile: signal.productionCreditProfile,
      selectedEvidenceStrength: signal.selectedEvidenceStrength,
      selectedPolicySectionExcerpt: signal.selectedPolicySectionExcerpt,
      selectedPolicySectionHeading: retainedPolicySectionHeading(signal.selectedPolicySectionExcerpt, row.surface.retainedPolicySections),
      selectedPolicySectionUrl: signal.selectedPolicySectionUrl,
      source: signal.source,
      sourceCandidateProductionCredit: signal.sourceCandidateProductionCredit,
      status: signal.status,
      supportingContactContext: undefined,
      surfaceUrl: signal.sourceUrl
    }))
  );
  const validatedArticle13DisclosureSignals = [
    ...article13SignalDispositions.filter(({rejectReason}) => rejectReason === null).map(({candidate}) => candidate),
    ...gdprTransparencyAcceptedArticle13Signals
  ];
  const dedupedArticle13DisclosureSignals = dedupePolicyDisclosureRows(validatedArticle13DisclosureSignals, {
    excerptKeys: ["selectedPolicySectionExcerpt", "evidenceText"],
    typeKeys: ["disclosureType"]
  });
  const discardedArticle13DisclosureSignals = [
    ...retainedTargetPrivacySurfaces.filter(row => looksLikeArticle13CodeOrConfigText(row.surface.textExcerpt ?? ""))
      .flatMap(row => (row.surface.article13DisclosureSignals ?? []).map(signal => ({
        confidence: signal.confidence,
        disclosureType: signal.disclosureType,
        evidenceText: firstString(signal.evidenceText),
        rejectReason: "code_or_non_policy_excerpt" as const,
        source: signal.source,
        surfaceUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url,
      }))),
    ...article13Surfaces.flatMap((row) =>
      (row.surface.discardedArticle13DisclosureSignals ?? []).map((signal) => ({
        confidence: signal.confidence,
        disclosureType: signal.disclosureType,
        evidenceText: firstString(signal.evidenceText),
        rejectReason: signal.rejectReason,
        source: signal.source,
        surfaceUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url
      }))
    ),
    ...article13SignalDispositions.flatMap(({candidate: signal, rejectReason}) => {
      return rejectReason
        ? [{
            confidence: signal.confidence,
            disclosureType: signal.disclosureType,
            evidenceText: signal.evidenceText,
            rejectReason,
            source: signal.source,
            surfaceUrl: signal.surfaceUrl
          }]
        : [];
    })
  ].slice(0, 40);
  const mentionedControls = uniqueStrings(policySurfaces.flatMap((row) => row.surface.mentionedControls ?? []));
  const processingErrorObserved = /processing error|privacy center.*error/i.test(text);
  const policyTextEvidenceProjection = buildPolicyTextEvidenceProjection(
    retainedTargetPrivacySurfaces,
    options.policyTextEvidenceContext,
  );
  let embeddedCookieDisclosure: EmbeddedCookieDisclosure | undefined;
  if (policyTextEvidenceProjection.sourceBundle.verificationStatus === "verified") {
    for (const { surface } of article13Surfaces) {
      const document = policyTextEvidenceProjection.documents.find(({ observationId }) => observationId === surface.observationId);
      if (document?.artifactVerificationStatus !== "verified" || document.extractionStatus !== "complete" ||
          document.documentRole !== "policy_document") continue;
      const retainedText = readPolicySurfaceTextArtifact(surface, options.policyTextEvidenceContext);
      const passage = retainedText && findEmbeddedCookieDisclosure(retainedText);
      if (!passage) continue;
      const source = embeddedCookieDisclosureSchema.safeParse({
        ...passage,
        observationId: document.observationId,
        sourceUrl: document.finalUrl ?? document.requestedUrl,
      });
      if (source.success) {
        embeddedCookieDisclosure = source.data;
        break;
      }
    }
  }
  const policyTextExtractionHealth = buildPolicyTextExtractionHealth(
    retainedTargetPrivacySurfaces,
    text || retainedTargetPrivacySurfaces.map(row => readPolicySurfaceTextArtifact(row.surface, options.policyTextEvidenceContext)).filter(Boolean).join("\n"),
    processingErrorObserved,
    policyPrimaryLanguage,
    options.primaryLanguage,
    policyTextEvidenceProjection,
  );
  const article13CoverageTopics = [
    "automated_decision_making_or_profiling",
    "controller_contact",
    "data_retention",
    "data_subject_rights",
    "dpo_contact",
    "international_transfers",
    "legal_basis",
    "processing_purposes",
    "recipients_or_vendor_categories",
    "supervisory_authority",
  ] as const;
  const completeOwnedPolicyDocuments = policyTextEvidenceProjection.documents.filter((document) =>
    retainedTargetPrivacySurfaces.find(row => row.surface.observationId === document.observationId)?.surface.governingPolicyBodyAssessment?.state !== "insufficient" &&
    document.extractionStatus === "complete" &&
    document.artifactVerificationStatus === "verified" &&
    document.documentRole === "policy_document" &&
    ["target_controller", "first_party_brand"].includes(document.targetRelationship)
  );
  const explicitlyIrrelevantPolicyIndexChildReasonCodes = new Set([
    "policy_index_child_confirmed_irrelevant",
    "specialized_notice_for_different_audience",
    "not_material_to_target_privacy_notice",
  ]);
  const completeOwnedPolicyUrls = new Set(completeOwnedPolicyDocuments
    .flatMap((document) => [document.requestedUrl, document.finalUrl])
    .filter(Boolean)
    .map((url) => canonicalPolicySurfaceUrl({
      observationId: "article13_absence_coverage_url",
      surfaceType: "privacy_policy",
      confidence: 1,
      status: "fetched",
      url,
    } as LocalV2PolicySurface, null))
    .filter(Boolean));
  const unresolvedMaterialPolicyChildren = targetRelevantDiscoveredPrivacySurfaces.filter((surface) => {
    const reasonCodes = surface.selectionReasonCodes ?? [];
    const isMaterialLinkedPolicyChild =
      reasonCodes.includes("linked_from_retained_privacy_policy_index") ||
      reasonCodes.includes("material_gdpr_notice_supplement");
    if (
      surface.traversalDepth !== 1 ||
      !isMaterialLinkedPolicyChild ||
      reasonCodes.some((reasonCode) => explicitlyIrrelevantPolicyIndexChildReasonCodes.has(reasonCode))
    ) {
      return false;
    }
    const canonicalUrl = canonicalPolicySurfaceUrl(surface, null);
    return !canonicalUrl || !completeOwnedPolicyUrls.has(canonicalUrl);
  });
  options.onGoverningPolicyReview?.({
    surfaces: article13Surfaces.map(row => row.surface),
    unresolvedSupplementIds: unresolvedMaterialPolicyChildren.map(surface => surface.observationId),
  });
  const policyIndexRetainedAsGoverningDocument = policyTextEvidenceProjection.documents.some((document) =>
    document.documentRole === "policy_index"
  );
  const reason = TRANSFER_FRAMEWORK_REASON;
  let policyCoverageReasons = 0;
  if (policyTextEvidenceProjection.projectionStatus !== "verified_complete") policyCoverageReasons |= reason.projection_incomplete;
  if (policyTextExtractionHealth.policyTextExtractionStatus !== "ok") policyCoverageReasons |= reason.extraction_health_not_ok;
  if (policyTextExtractionHealth.gdprTransparencyLanguageSupported !== true) policyCoverageReasons |= reason.policy_language_unsupported_or_unverified;
  if (completeOwnedPolicyDocuments.length === 0) policyCoverageReasons |= reason.no_eligible_governing_document;
  if (completeOwnedPolicyDocuments.length !== policyTextEvidenceProjection.documents.length) policyCoverageReasons |= reason.projected_document_not_eligible;
  for (const document of completeOwnedPolicyDocuments) {
    if (!(document.retainedTextChars >= MIN_GDPR_TRANSPARENCY_ABSENCE_POLICY_TEXT_CHARS)) {
      policyCoverageReasons |= reason.document_text_below_minimum;
    }
    if (document.documentTextCoverage.status !== "complete") {
      policyCoverageReasons |= reason.document_extraction_coverage_incomplete;
    }
    if (document.contentCoverage?.status !== "complete") {
      policyCoverageReasons |= reason.document_content_scope_incomplete;
    }
  }
  if (policyIndexRetainedAsGoverningDocument) policyCoverageReasons |= reason.policy_index_in_governing_scope;
  if (unresolvedMaterialPolicyChildren.length > 0) policyCoverageReasons |= reason.unresolved_material_policy_supplements;
  if (options.policyEvidenceLaneStatus === "degraded") policyCoverageReasons |= reason.policy_evidence_lane_degraded;
  const absenceCoverageBaseSufficient = policyCoverageReasons === 0;
  const observedArticle13Types = new Set(dedupedArticle13DisclosureSignals
    .filter((signal) => signal.status === "observed")
    .map((signal) => signal.disclosureType));
  const article13CoverageAssessments = article13CoverageTopics.map((topic) => {
    const topicDiagnostics = completeOwnedPolicyDocuments.flatMap((document) =>
      (document.gdprTransparencyTopicCoverageDiagnostics ?? []).filter((diagnostic) =>
        diagnostic.topic === topic &&
        ["gdpr_transparency_topic_coverage_diagnostic.v1", "gdpr_transparency_topic_coverage_diagnostic.v2"].includes(diagnostic.contractVersion)
      )
    );
    const topicDiagnosticCoverageSufficient =
      completeOwnedPolicyDocuments.length > 0 &&
      topicDiagnostics.length === completeOwnedPolicyDocuments.length &&
      topicDiagnostics.every((diagnostic) => diagnostic.coverageState === "complete");
    const absenceCoverageSufficient =
      absenceCoverageBaseSufficient && topicDiagnosticCoverageSufficient;
    return {
      assessmentContractVersion: "gdpr_transparency_article13_coverage_assessment.v1",
      coverageStatus: absenceCoverageSufficient ? "sufficient" : "insufficient",
      policyDocumentIds: completeOwnedPolicyDocuments.map((document) => document.observationId),
      policyDocumentRoles: completeOwnedPolicyDocuments.map((document) => document.documentRole),
      policyDocumentSha256: completeOwnedPolicyDocuments.map((document) => document.retainedTextSha256).filter(Boolean),
      reasonCodes: observedArticle13Types.has(topic)
        ? ["row_specific_disclosure_observed"]
        : absenceCoverageSufficient
          ? [
              "verified_complete_owned_policy_reviewed",
              "typed_topic_coverage_diagnostic_verified",
              "row_specific_disclosure_not_observed",
            ]
          : [
              "policy_absence_coverage_preconditions_not_met",
              ...(!topicDiagnosticCoverageSufficient
                ? ["typed_topic_coverage_diagnostic_missing_or_limited"]
                : []),
              ...(completeOwnedPolicyDocuments.some(
                (document) => document.retainedTextChars < MIN_GDPR_TRANSPARENCY_ABSENCE_POLICY_TEXT_CHARS,
              ) ? ["policy_text_below_absence_coverage_minimum_length"] : []),
              ...(completeOwnedPolicyDocuments.some(
                (document) =>
                  document.documentTextCoverage.status !== "complete" ||
                  document.contentCoverage?.status !== "complete",
              ) ? ["policy_document_content_coverage_incomplete"] : []),
              ...(policyIndexRetainedAsGoverningDocument ? ["policy_index_is_not_substantive_policy_document"] : []),
              ...(unresolvedMaterialPolicyChildren.length > 0 ? ["material_linked_policy_supplements_not_fully_evaluated"] : []),
              ...(options.policyEvidenceLaneStatus === "degraded" ? ["policy_evidence_lane_degraded"] : []),
            ],
      sourceUrls: completeOwnedPolicyDocuments.map((document) => document.finalUrl ?? document.requestedUrl),
      status: observedArticle13Types.has(topic)
        ? "observed"
        : absenceCoverageSufficient
          ? "not_observed_with_sufficient_coverage"
          : "insufficient_retained_evidence",
      topic,
      unresolvedMaterialPolicyChildUrls: unresolvedMaterialPolicyChildren
        .map((surface) => firstString(surface.finalUrl, surface.normalizedUrl, surface.url))
        .filter(Boolean),
    };
  });
  const discoveredPrivacyPolicyUrls = uniqueStrings(targetRelevantDiscoveredPrivacySurfaces
    .map((surface) => firstString(surface.normalizedUrl, surface.url))
    .filter(Boolean));
  const discoveredPrivacyPolicyStatuses = uniqueStrings(targetRelevantDiscoveredPrivacySurfaces
    .map((surface) => firstString(surface.status))
    .filter(Boolean));
  const discoveredPrivacyPolicyDetails = targetRelevantDiscoveredPrivacySurfaces.map((surface) => ({
    targetRelationship: surface.targetRelationship ?? "unknown",
    documentEvaluationState: surface.documentEvaluationState ?? "not_attempted",
    documentFetchState: surface.documentFetchState ?? (
      surface.status === "fetched" ? "fetched" :
      surface.status === "failed" ? "failed" :
      surface.status === "skipped_budget" ? "skipped_budget" : "not_attempted"
    ),
    fetchFailureReason: surface.fetchFailureReason ?? null,
    linkObservationState: surface.linkObservationState ?? (
      surface.status === "observed" ? "observed" : "candidate"
    ),
    status: surface.status,
    url: firstString(surface.finalUrl, surface.normalizedUrl, surface.url),
  })).filter((surface) => Boolean(surface.url));
  const privacyPolicyEvaluationState = article13Surfaces.length > 0
    ? policyTextExtractionHealth.policyTextExtractionStatus === "ok"
      ? "fetched_usable"
      : "fetched_insufficient"
    : targetRelevantDiscoveredPrivacySurfaces.some((surface) =>
        surface.documentFetchState === "fetched" &&
        surface.documentEvaluationState === "insufficient"
      )
      ? "fetched_insufficient"
    : targetRelevantDiscoveredPrivacySurfaces.some((surface) => surface.status === "skipped_budget")
      ? "discovered_skipped_budget"
      : targetRelevantDiscoveredPrivacySurfaces.some((surface) => surface.status === "failed")
        ? "discovered_fetch_failed"
        : targetRelevantDiscoveredPrivacySurfaces.length > 0
          ? "discovered_not_evaluated"
          : "not_discovered";
  const retainedPolicySections = article13Surfaces.flatMap((row) =>
    (row.surface.retainedPolicySections ?? []).map((section) => ({
      charEnd: section.charEnd,
      charStart: section.charStart,
      heading: section.heading,
      quality: section.quality,
      sourceUrl: section.sourceUrl,
      textExcerpt: section.textExcerpt,
    }))
  ).slice(0, 80);
  const checkedTransferDocuments = new Map<number, {complete: boolean; signal: boolean}>();
  const legalFrameworkValidityMatches = [
    ...new Map(
      article13Surfaces.flatMap((row) => {
        const sourceUrl =
          row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url;
        const retainedPolicyText = resolvePolicySurfaceTextEvidence(row.surface, options.policyTextEvidenceContext);
        const verifiedPolicyText = retainedPolicyText?.text ?? null;
        const verifiedForAssessment = retainedPolicyText?.verificationStatus === "verified" &&
          options.policyTextEvidenceContext?.sourceBundle.verificationStatus === "verified" &&
          verifiedPolicyText && typeof retainedPolicyText.sha256 === "string" && /^[a-f0-9]{64}$/.test(retainedPolicyText.sha256) &&
          row.surface.documentTextCoverage?.status === "complete" && row.surface.targetRelationship === "target_controller";
        const transferCheck = verifiedForAssessment ? checkOutdatedTransferDisclosure({
          // The loader verified original bytes; its text may be whitespace-normalized.
          text: verifiedPolicyText, sourceDocumentSha256: retainedPolicyText!.sha256!,
          sourceUrl, scanDate: options.scanStartedAt,
        }) : null;
        const outdatedTransferDisclosureAssessment = transferCheck?.assessment ?? null;
        if (transferCheck?.ran) {
          const index = policyTextEvidenceProjection.documents.findIndex((document) =>
            document.observationId === row.surface.observationId &&
            document.artifactSha256 === retainedPolicyText?.sha256 &&
            document.extractionStatus === "complete" && document.documentRole === "policy_document" &&
            document.targetRelationship === "target_controller"
          );
          if (index >= 0) {
            checkedTransferDocuments.set(index, {
              complete: transferCheck.complete, signal: outdatedTransferDisclosureAssessment !== null,
            });
          }
        }
        const policyTexts = uniqueStrings([
          verifiedPolicyText,
          firstString(row.surface.textExcerpt),
          ...(row.surface.retainedPolicySections ?? []).map((section) =>
            firstString(section.textExcerpt)
          ),
          ...(row.surface.article13DisclosureSignals ?? []).map((signal) =>
            firstString(signal.evidenceText)
          ),
          ...(row.surface.discardedArticle13DisclosureSignals ?? []).map((signal) =>
            firstString(signal.evidenceText)
          ),
        ]);
        return policyTexts.flatMap((policyText) =>
          evaluateLegalFrameworkValidity(policyText, options.scanStartedAt).map((match) => ({
            ...match,
            ...(outdatedTransferDisclosureAssessment?.canonicalId === match.canonicalId ? { outdatedTransferDisclosureAssessment } : {}),
            evidenceText: outdatedTransferDisclosureAssessment?.canonicalId === match.canonicalId ? outdatedTransferDisclosureAssessment.evidenceText :
              buildPolicyEvidenceContextExcerpt(policyText, match.matchedAlias) ??
              match.matchedAlias,
            sourceUrl,
          }))
        );
      }).map((match) => [
        `${match.canonicalId}\u0000${match.statusAtScan}\u0000${match.sourceUrl}`,
        match,
      ])
    ).values(),
  ].slice(0, 20);
  let transferFrameworkAssessment: TransferFrameworkAssessment | undefined;
  if (policyTextEvidenceProjection.sourceBundle.verificationStatus === "verified") {
    const supplementMask = unresolvedMaterialPolicyChildren.reduce((mask, surface) => {
      const disposition = POLICY_SUPPLEMENT_DISPOSITION;
      const fetch = surface.documentFetchState ?? surface.status;
      if (fetch === "skipped_budget") return mask | disposition.skipped_budget;
      if (fetch === "failed") return mask | disposition.fetch_failed;
      if (fetch === "fetched") {
        const coverage = surface.documentTextCoverage?.status;
        return mask | (coverage && coverage !== "complete"
          ? disposition.fetched_incomplete_text
          : disposition.fetched_without_eligible_match);
      }
      if (surface.selectionReasonCodes?.includes("not_selected_for_bounded_fetch")) return mask | disposition.not_selected;
      return mask | disposition.disposition_unknown;
    }, 0);
    const checks = [...checkedTransferDocuments.entries()];
    const signalDocumentIndex = checks.find(([, check]) => check.signal)?.[0] ?? null;
    const hitMatcherLimit = checks.some(([, check]) => !check.complete);
    const matcherLanguageSupported = policyTextExtractionHealth.detectedPolicyLanguageSource === "policy_surface" &&
      (policyTextExtractionHealth.detectedPolicyLanguage === "en" || policyTextExtractionHealth.detectedPolicyLanguage === "de");
    let reasonMask = policyCoverageReasons;
    // The transfer matcher reads the verified full text. A bound on the
    // separately retained section excerpts does not limit that input.
    if ((reasonMask & reason.document_content_scope_incomplete) !== 0 &&
      completeOwnedPolicyDocuments.every(document => {
        if (document.contentCoverage?.status === "complete") return true;
        const coverage = document.contentCoverage;
        const text = document.documentTextCoverage;
        return coverage?.status === "truncated" &&
          (document.documentFormat === "html" || document.documentFormat === "text") &&
          text.status === "complete" &&
          text.limitationKeys.length === 0 &&
          text.sourceTextChars === document.retainedTextChars &&
          text.retainedTextChars === document.retainedTextChars &&
          coverage.sourceTextChars === document.retainedTextChars &&
          coverage.limitationKeys.some(key => key === "policy_section_inventory_bounded" || key === "policy_section_text_bounded") &&
          coverage.limitationKeys.every(key => key === "policy_section_inventory_bounded" ||
            key === "policy_section_text_bounded" || key === "limited_policy_sections_retained");
      })) {
      reasonMask &= ~reason.document_content_scope_incomplete;
    }
    if (!matcherLanguageSupported) reasonMask |= reason.policy_language_unsupported_or_unverified;
    if (checks.length !== policyTextEvidenceProjection.documents.length) reasonMask |= reason.projected_document_not_checked;
    if (hitMatcherLimit) reasonMask |= reason.matcher_limit;
    const completed = reasonMask === 0;
    let status: TransferFrameworkAssessment["status"];
    if (completed) status = signalDocumentIndex === null ? "checked_no_signal" : "checked_review_signal";
    else if (signalDocumentIndex !== null) status = "partial_review_signal";
    else if (hitMatcherLimit) status = "inconclusive_matcher_limit";
    else if (policyTextEvidenceProjection.documents.some(document => document.retainedTextChars > 0)) status = "inconclusive_policy_coverage";
    else status = "not_assessed_no_eligible_text";
    transferFrameworkAssessment = {
      version: "certscore.transfer-framework-assessment.v1",
      matcher: OUTDATED_TRANSFER_DISCLOSURE_POLICY,
      status,
      checkedDocumentIndexes: checks.map(([index]) => index),
      signalDocumentIndex,
      reasonMask,
      ...(supplementMask ? { supplementMask } : {}),
    };
  }
  const retainedArticle13SectionEvidence = dedupePolicyDisclosureRows(article13Surfaces.flatMap((row) =>
    (row.surface.retainedArticle13SectionEvidence ?? []).map((evidence) => ({
      coverageArea: evidence.coverageArea,
      evidenceSource: evidence.evidenceSource,
      extractionLimitation: evidence.extractionLimitation,
      selectedEvidenceStrength: evidence.selectedEvidenceStrength,
      selectedPolicySectionExcerpt: evidence.selectedPolicySectionExcerpt,
      selectedPolicySectionHeading: evidence.selectedPolicySectionHeading,
      selectedPolicySectionUrl: evidence.selectedPolicySectionUrl,
      signalObserved: evidence.signalObserved,
      surfaceUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url
    }))
  ), {
    excerptKeys: ["selectedPolicySectionExcerpt"],
    typeKeys: ["coverageArea"]
  }).slice(0, 40);
  const retainedPolicySectionHeadings = uniqueStrings(retainedPolicySections.map((section) => firstString(section.heading)).filter(Boolean));
  const policyLastUpdatedTexts = uniqueStrings(policySurfaces
    .map((row) => firstString(row.surface.lastUpdatedText))
    .filter(Boolean));
  const policyDocumentProvenance = article13Surfaces.map((row) => {
    const documentUrl = firstString(
      row.pageUrl,
      row.surface.finalUrl,
      row.surface.normalizedUrl,
      row.surface.url,
    );
    const directlyLinkedFromScannedPage =
      row.surface.traversalDepth !== 1 &&
      ["footer_link", "header_link", "page_text_link"].includes(row.surface.discoveryMethod) &&
      row.surface.linkObservationState !== "candidate" &&
      row.surface.linkObservationState !== "not_observed";
    return {
      artifactRefs: (row.surface.artifactRefs ?? []).map((ref) => ref.artifactId).slice(0, 8),
      detectedLanguage: firstString(
        row.surface.matchedLocale,
        policyPrimaryLanguage,
      ),
      directlyLinkedFromScannedPage: row.surface.directlyLinkedFromScannedPage ?? directlyLinkedFromScannedPage,
      discoveryMethod: row.surface.discoveryMethod,
      documentOwnerEntity: firstString(row.surface.documentOwnerEntity),
      documentHeading: row.surface.retainedPolicySections?.find(section => section.extractionMethod === "html_heading_hierarchy")?.heading,
      effectiveDate: firstString(row.surface.effectiveDate),
      lastUpdatedText: firstString(row.surface.lastUpdatedText),
      observationId: row.surface.observationId,
      ownershipConfidence: row.surface.ownershipConfidence ?? null,
      policyTitle: firstString(row.surface.title, row.surface.linkText),
      retrievalTimestamp: firstString(row.surface.retrievedAt),
      sourceUrl: documentUrl,
      targetRelationship: row.surface.targetRelationship ?? "unknown",
      translationApplied: row.surface.translationApplied ?? false,
      translationTargetLanguage: firstString(row.surface.translationTargetLanguage),
    };
  }).slice(0, 12);
  const selectedPrivacyPolicyDocument = article13Surfaces
    .filter((row) => row.surface.governingPolicySelection?.state === "primary")
    .sort((left, right) =>
      (left.surface.governingPolicySelection?.rank ?? Number.MAX_SAFE_INTEGER) -
      (right.surface.governingPolicySelection?.rank ?? Number.MAX_SAFE_INTEGER)
    )[0] ?? article13Surfaces
    .filter((row) =>
      row.surface.traversalDepth === 1 &&
      row.surface.documentEvaluationState === "usable"
    )
    .sort((left, right) => right.surface.confidence - left.surface.confidence)[0] ?? null;
  const selectedPrivacyPolicySizeDocument = article13Surfaces
    .filter((row) =>
      row.surface.documentRole !== "policy_index" &&
      row.surface.documentEvaluationState === "usable"
    )
    .sort((left, right) => right.surface.confidence - left.surface.confidence)[0] ?? null;
  const privacyPolicyEvidencePaths = article13Surfaces
    .filter((row) => row.surface.traversalDepth === 1)
    .map((row) => ({
      childObservationId: row.surface.observationId,
      documentEvaluationState: row.surface.documentEvaluationState ?? "not_attempted",
      documentFetchState: row.surface.documentFetchState ?? "not_attempted",
      documentUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url,
      parentObservationId: row.surface.parentObservationId ?? null,
      parentSurfaceUrl: row.surface.parentSurfaceUrl ?? null,
      selectionReasonCodes: row.surface.selectionReasonCodes ?? [],
      traversalDepth: row.surface.traversalDepth,
    }));
  const expectedPolicySectionHeadings = [
    "Your privacy controls",
    "Exporting and deleting your information",
    "Retaining your information",
    "Compliance and cooperation with regulators",
    "European requirements",
    "Data transfers"
  ];
  const missingExpectedPolicySections = expectedPolicySectionHeadings.filter((heading) =>
    !retainedPolicySectionHeadings.some((retainedHeading) => retainedHeading.toLowerCase().includes(heading.toLowerCase()))
  );
  const selectedPrivacyPolicySize = selectedPrivacyPolicySizeDocument
    ? {
        measurementScope: "selected_usable_privacy_policy" as const,
        url: selectedPrivacyPolicySizeDocument.pageUrl ??
          selectedPrivacyPolicySizeDocument.surface.finalUrl ??
          selectedPrivacyPolicySizeDocument.surface.normalizedUrl ??
          selectedPrivacyPolicySizeDocument.surface.url,
        documentFormat: selectedPrivacyPolicySizeDocument.surface.documentFormat ?? "unknown",
        compressedBytes: selectedPrivacyPolicySizeDocument.surface.compressedSizeBytes ?? null,
        decompressedBytes: selectedPrivacyPolicySizeDocument.surface.decompressedSizeBytes ?? null,
        completeness: selectedPrivacyPolicySizeDocument.surface.compressedSizeBytes !== undefined
          ? "complete" as const
          : "unavailable" as const,
      }
    : null;
  return {
    policySurfaceAdmissionVersion: "target_policy_surfaces.v1",
    article13CoverageAssessments,
    article13_coverage_assessments: article13CoverageAssessments,
    article13DisclosureSignals: dedupedArticle13DisclosureSignals,
    article13DisclosureTypesObserved: uniqueStrings(dedupedArticle13DisclosureSignals
      .filter((signal) => signal.status === "observed")
      .map((signal) => signal.disclosureType)),
    article13DisclosureTypesPartial: uniqueStrings(dedupedArticle13DisclosureSignals
      .filter((signal) => signal.status === "partial")
      .map((signal) => signal.disclosureType)),
    discardedArticle13DisclosureSignals,
    legalFrameworkValidityMatches,
    transferFrameworkAssessment,
    staleLegalFrameworkReferenceObserved:
      hasStaleLegalFrameworkReference(legalFrameworkValidityMatches),
    gdprTransparencyEvidenceProfile,
    gdprTransparencyProductionEvidenceDiagnostics,
    gdprTransparencyProductionEvidenceEnabled,
    retainedArticle13SectionEvidence,
    retainedPolicySections,
    mentionedControls,
    observedPolicyTopicHints,
    observedTopics: observedPolicyTopicHints,
    missingExpectedPolicySections,
    policySectionCount: retainedPolicySections.length,
    policyTextCoverageMode: retainedPolicySections.length > 1 ? "section_targeted" : text.length > 0 ? "front_loaded" : "none",
    retainedPolicySectionHeadings,
    policySurfaceCount: policySurfaces.length,
    privacyPolicySize: selectedPrivacyPolicySize,
    policyLastUpdatedTexts,
    policyDocumentProvenance,
    policyEvidenceProvenanceContractVersion: "certscore.policy-evidence-provenance.v1",
    policyPrimaryLanguage,
    scannedPageLanguage: options.primaryLanguage ?? null,
    // Keep the legacy key scoped to a dedicated document; disclosure in a
    // privacy notice is an independent presence fact.
    cookiePolicyPresent: cookieSurfaces.some(row => row.surface.surfaceType === "cookie_policy"),
    dedicatedCookiePolicyPresent: cookieSurfaces.some(row => row.surface.surfaceType === "cookie_policy"),
    cookieDisclosurePresent: Boolean(embeddedCookieDisclosure) || cookieSurfaces.length > 0 || article13Surfaces.some(row =>
      row.surface.observedTopics?.includes("cookies") || (row.surface.policyCookieDisclosures?.length ?? 0) > 0),
    ...(embeddedCookieDisclosure ? { embeddedCookieDisclosure } : {}),
    cookiePolicyUrls: uniqueStrings(cookieSurfaces.map((row) => row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url)),
    cookieDisclosures: policyCookieDisclosures,
    cookie_disclosures: policyCookieDisclosures,
    policyCookieDisclosures,
    policy_cookie_disclosures: policyCookieDisclosures,
    evaluatedPrivacyPolicySurfaceCount: evaluatedPrivacySurfaces.length,
    policyTextExtractionHealth,
    policy_text_extraction_health: policyTextExtractionHealth,
    policyTextEvidenceProjection,
    policy_text_evidence_projection: policyTextEvidenceProjection,
    privacyPolicyPresent: article13Surfaces.length > 0,
    privacyNoticeAvailabilityObserved:
      article13Surfaces.length > 0 || (options.privacyPolicyObserved === true &&
        targetRelevantDiscoveredPrivacySurfaces.some(surface => surface.linkObservationState === "observed")),
    privacyPolicyDiscovered: targetRelevantDiscoveredPrivacySurfaces.length > 0 || article13Surfaces.length > 0,
    privacyPolicyEvaluationState,
    privacyPolicyEvidencePaths,
    selectedPrivacyPolicyDocument: selectedPrivacyPolicyDocument ? {
      documentUrl:
        selectedPrivacyPolicyDocument.pageUrl ??
        selectedPrivacyPolicyDocument.surface.normalizedUrl ??
        selectedPrivacyPolicyDocument.surface.url,
      observationId: selectedPrivacyPolicyDocument.surface.observationId,
      parentObservationId: selectedPrivacyPolicyDocument.surface.parentObservationId ?? null,
      parentSurfaceUrl: selectedPrivacyPolicyDocument.surface.parentSurfaceUrl ?? null,
      selectionReasonCodes: selectedPrivacyPolicyDocument.surface.selectionReasonCodes ?? [],
      traversalDepth: selectedPrivacyPolicyDocument.surface.traversalDepth,
    } : null,
    discoveredPrivacyPolicyStatuses,
    discoveredPrivacyPolicyDetails,
    discoveredPrivacyPolicyUrls,
    privacyPolicyTextCharacterCount: text.length,
    privacyPolicyUrls: uniqueStrings(article13Surfaces.map((row) => row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url)),
    processingErrorObserved,
    scanStartedAt: options.scanStartedAt ?? null,
    retainedCookiePolicyTextExcerpt: buildRetainedPolicyDisclosureText(cookiePolicyText),
    retainedPrivacyPolicyTextExcerpt: buildRetainedPolicyDisclosureText(text),
    validatedDisclosureTypesObserved: uniqueStrings(dedupedArticle13DisclosureSignals
      .filter((signal) => signal.status === "observed")
      .map((signal) => signal.disclosureType)),
    validatedDisclosureTypesPartial: uniqueStrings(dedupedArticle13DisclosureSignals
      .filter((signal) => signal.status === "partial")
      .map((signal) => signal.disclosureType))
  };
}

const MAX_RETAINED_POLICY_DISCLOSURE_TEXT_CHARS = 40_000;

function gdprTransparencyAdapterDiagnostics(
  results: Array<{
    result: GdprTransparencyTopicEvidenceAdapterResult;
    row: { surface: { observationId: string } };
  }>,
): GdprTransparencyProductionEvidenceDiagnostics {
  const acceptedCandidateCount = results.reduce((count, result) =>
    count + result.result.dispositions.filter((disposition) => disposition.disposition === "accepted").length, 0);
  const diagnosticCandidateCount = results.reduce((count, result) =>
    count + result.result.dispositions.filter((disposition) => disposition.disposition === "diagnostic_only").length, 0);
  const discardedCandidateCount = results.reduce((count, result) =>
    count + result.result.dispositions.filter((disposition) => disposition.disposition === "discarded").length, 0);
  return {
    acceptedCandidateCount,
    candidateDispositions: results.flatMap(({ result, row }) =>
      result.dispositions.map((disposition) => ({
        confidence: disposition.candidate.confidence,
        disposition: disposition.disposition,
        matchStrength: disposition.candidate.matchStrength,
        matchedLocale: disposition.candidate.matchedLocale,
        rejectionReason: disposition.rejectReason ?? null,
        sourceObservationId: row.surface.observationId,
        topic: disposition.candidate.topic,
      })),
    ).slice(0, 160),
    diagnosticCandidateCount,
    discardedCandidateCount,
    productionCreditSignalCount: results.reduce((count, result) => count + result.result.acceptedProductionSignals.length, 0),
    rejectedCandidateCount: diagnosticCandidateCount + discardedCandidateCount,
    sourceCandidateCount: results.reduce((count, result) => count + result.result.dispositions.length, 0)
  };
}

function buildRetainedPolicyDisclosureText(text: string) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= MAX_RETAINED_POLICY_DISCLOSURE_TEXT_CHARS) {
    return normalized;
  }
  return normalized.slice(0, MAX_RETAINED_POLICY_DISCLOSURE_TEXT_CHARS).trimEnd();
}

/** Reuse the loaded artifact map; this positive-only handoff never expands
 * governing-policy ownership/coverage, source reads or the eight-doc signal cap. */
export function buildPositiveOptOutPolicyEvidence(bundle:CanonicalEvidenceBundle,canonicalDocumentUrl:string|null,context?:PolicyTextEvidenceContext){
  // Positive choice evidence reuses the existing loaded text map. Keep it
  // separate from governing policy coverage and never change general ownership.
  const optOutPolicySurfaces=[...new Map((bundle.policySurfaceObservations??[]).map(surface=>[surface.observationId,{surface,pageUrl:surface.finalUrl??surface.normalizedUrl??surface.url??null}])).values()].filter(row=>{
    const surface=row.surface,url=surface.finalUrl??surface.normalizedUrl??surface.url;
    if(!url||!canonicalDocumentUrl)return false;
    if(reviewedOptOutPolicyOwner(bundle.normalizedUrl,url,bundle.startedAt))return true;
    if(reviewedOptOutPolicyRedirect(canonicalDocumentUrl,surface.redirectChain??[],bundle.startedAt))return true;
    try {return ["privacy_policy","california_notice","cookie_policy"].includes(surface.surfaceType)&&
      ["target_controller","first_party_brand"].includes(surface.targetRelationship??"")&&
      new URL(url).hostname.replace(/^www\./,"")===new URL(canonicalDocumentUrl).hostname.replace(/^www\./,"");}catch{return false;}
  }).slice(0,8);
  const optOutPolicyProjection=buildPolicyTextEvidenceProjection(optOutPolicySurfaces,context);
  return {projection:optOutPolicyProjection,texts:optOutPolicySurfaces.flatMap(row=>{
    const retained=resolvePolicySurfaceTextEvidence(row.surface,context);
    return retained?.verificationStatus==="verified"&&retained.text?[{observationId:row.surface.observationId,text:retained.text}]:[];
  })};
}

function buildPolicyTextEvidenceProjection(
  article13Surfaces: ReturnType<typeof dedupePolicySurfaces>,
  context?: PolicyTextEvidenceContext,
): PolicyTextEvidenceProjection {
  const sourceBundle = context?.sourceBundle ?? {
    schemaVersion: "unknown",
    verificationStatus: "local_unverified" as const,
  };
  const documents: PolicyTextEvidenceProjection["documents"] = article13Surfaces.slice(0, 16).map((row) => {
    const surface = row.surface;
    const reference = policySurfaceTextArtifactReference(surface);
    const retained = resolvePolicySurfaceTextEvidence(surface, context);
    const text = retained?.text ?? "";
    const textQuality = assessArticle13PolicyTextQuality(text, { mode: "retained_report" });
    const relationship = surface.targetRelationship ?? "unknown";
    const documentFetchState = surface.documentFetchState ?? (
      surface.status === "fetched" ? "fetched" :
      surface.status === "failed" ? "failed" :
      surface.status === "skipped_budget" ? "skipped_budget" : "not_attempted"
    );
    const documentEvaluationState = surface.documentEvaluationState ?? (
      surface.status === "fetched" ? "usable" :
      surface.fetchFailureReason === "low_quality_access_challenge" ? "blocked" :
      surface.fetchFailureReason === "insufficient_policy_text" ||
        surface.fetchFailureReason === "consent_settings_shell" ? "insufficient" : "not_attempted"
    );
    const documentTextCoverage = surface.documentTextCoverage ?? {
      status: text && surface.contentCoverage?.sourceTextChars === text.length
        ? "complete" as const
        : text && (surface.contentCoverage?.sourceTextChars ?? 0) > text.length
          ? "truncated" as const
          : "unavailable" as const,
      sourceTextChars: surface.contentCoverage?.sourceTextChars ?? 0,
      retainedTextChars: text.length,
      limitationKeys: ["policy_document_text_coverage_derived_for_legacy_observation"],
    };
    const limitationKeys = uniqueStrings([
      !reference ? "policy_text_artifact_reference_missing" : null,
      retained?.failureReason,
      !text ? "policy_text_artifact_text_unavailable" : null,
      documentFetchState !== "fetched" ? `policy_document_fetch_${documentFetchState}` : null,
      documentEvaluationState !== "usable" ? `policy_document_evaluation_${documentEvaluationState}` : null,
      !["target_controller", "first_party_brand"].includes(relationship)
        ? "policy_document_target_ownership_unverified"
        : null,
      surface.documentRole === "policy_index"
        ? "policy_index_not_substantive_policy_document"
        : null,
      !surface.contentCoverage ? "policy_content_coverage_missing" : null,
      ...documentTextCoverage.limitationKeys,
      !firstString(surface.url, row.pageUrl) ? "policy_document_requested_url_missing" : null,
      ...(surface.contentCoverage?.limitationKeys ?? []),
      text.length > 0 && text.length < MIN_PRIVACY_POLICY_TEXT_CHARS_FOR_ARTICLE13
        ? "policy_text_below_minimum_length"
        : null,
      !textQuality.usable ? textQuality.reason : null,
    ]);
    const extractionStatus: PolicyTextEvidenceProjection["documents"][number]["extractionStatus"] =
      documentEvaluationState === "blocked"
        ? "blocked"
        : !text || retained?.verificationStatus === "verification_failed"
          ? "unavailable"
          : !textQuality.usable
            ? "low_quality"
            : documentTextCoverage.status === "truncated"
                ? "truncated"
              : documentTextCoverage.status === "unavailable"
                ? "unavailable"
                : text.length < MIN_PRIVACY_POLICY_TEXT_CHARS_FOR_ARTICLE13
                  ? "thin"
                : documentTextCoverage.status === "complete" &&
                    documentFetchState === "fetched" &&
                    documentEvaluationState === "usable" &&
                    ["target_controller", "first_party_brand"].includes(relationship) &&
                    text.length >= MIN_PRIVACY_POLICY_TEXT_CHARS_FOR_ARTICLE13
                    ? "complete"
                    : "unavailable";
    return {
      observationId: surface.observationId,
      artifactId: reference?.artifactId,
      artifactFileName: retained?.fileName ?? reference?.fileName,
      artifactSha256: retained?.sha256,
      artifactSizeBytes: retained?.sizeBytes,
      artifactUri: retained?.uri,
      artifactVerificationStatus: retained?.verificationStatus ?? "missing_reference",
      failureReason: retained?.failureReason,
      requestedUrl: firstString(surface.url, row.pageUrl) ?? "about:blank",
      finalUrl: surface.finalUrl,
      redirectChain: surface.redirectChain ?? [],
      documentFormat: surface.documentFormat ?? (/\.pdf(?:$|[?#])/i.test(surface.finalUrl ?? surface.url) ? "pdf" : "unknown"),
      contentType: surface.contentType,
      documentFetchState,
      documentEvaluationState,
      documentRole: surface.documentRole ?? "unknown",
      documentRoleReasonCodes: surface.documentRoleReasonCodes ?? [],
      governingPolicySelection: surface.governingPolicySelection,
      documentOwnerEntity: surface.documentOwnerEntity,
      targetRelationship: relationship,
      ownershipConfidence: surface.ownershipConfidence,
      contentCoverage: surface.contentCoverage,
      documentTextCoverage,
      gdprTransparencyTopicCoverageDiagnostics:
        surface.gdprTransparencyTopicCoverageDiagnostics ?? [],
      retainedTextChars: text.length,
      retainedTextSha256: text ? createHash("sha256").update(text).digest("hex") : undefined,
      extractionStatus,
      limitationKeys,
    };
  });
  const verifiedDocuments = documents.filter((document) => document.artifactVerificationStatus === "verified");
  const completeOwnedPolicyDocuments = documents.filter((document) =>
    document.extractionStatus === "complete" &&
    document.documentRole === "policy_document" &&
    ["target_controller", "first_party_brand"].includes(document.targetRelationship)
  );
  const projectionStatus: PolicyTextEvidenceProjection["projectionStatus"] =
    sourceBundle.verificationStatus === "verified"
      ? completeOwnedPolicyDocuments.length > 0 && verifiedDocuments.length === documents.length
        ? "verified_complete"
        : "verified_partial"
      : sourceBundle.verificationStatus === "local_unverified"
        ? "local_unverified"
        : "unavailable";
  return policyTextEvidenceProjectionSchema.parse({
    contractVersion: "certscore.policy-text-evidence-projection.v1",
    generatedAt: context?.generatedAt ?? "1970-01-01T00:00:00.000Z",
    scanId: context?.scanId ?? "unbound-policy-summary",
    sourceBundle,
    projectionStatus,
    documents,
    limitationKeys: uniqueStrings([
      ...documents.flatMap((document) => document.limitationKeys),
      sourceBundle.verificationStatus === "verified" && completeOwnedPolicyDocuments.length === 0
        ? "verified_owned_complete_policy_document_unavailable"
        : null,
    ]),
  });
}

function buildPolicyTextExtractionHealth(
  article13Surfaces: ReturnType<typeof dedupePolicySurfaces>,
  text: string,
  processingErrorObserved: boolean,
  policyPrimaryLanguage?: string | null,
  sitePrimaryLanguage?: string | null,
  projection?: PolicyTextEvidenceProjection,
) {
  const policySurfaceObserved = article13Surfaces.length > 0;
  const policyUrls = uniqueStrings(article13Surfaces.map((row) => row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url));
  const extractedTextLength = text.length;
  const nanoInvoked = article13Surfaces.some((row) =>
    (row.surface.assistMetadata ?? []).some((metadata) => metadata.modelAssistProvider === "nano")
  );
  const projectedDocuments = projection?.documents ?? [];
  const hasCompleteDocument = projectedDocuments.some((document) => document.extractionStatus === "complete");
  const hasRetainedDocumentText = projectedDocuments.some((document) => document.retainedTextChars > 0);
  const hasBlockedSurface = projectedDocuments.some((document) => document.extractionStatus === "blocked");
  const hasTruncatedDocument = projectedDocuments.some((document) => document.extractionStatus === "truncated");
  const hasPartialDocument = projectedDocuments.some((document) => document.extractionStatus === "partial");
  const hasThinDocument = projectedDocuments.some((document) => document.extractionStatus === "thin");
  const hasMalformedDocument = projectedDocuments.some((document) => document.extractionStatus === "malformed");
  const policyIndexRetainedWithoutGoverningDocument =
    projectedDocuments.some((document) => document.documentRole === "policy_index") &&
    !projectedDocuments.some((document) => document.documentRole === "policy_document");
  const textQuality = assessArticle13PolicyTextQuality(text, { mode: "retained_report" });
  const retainedTextQualityStatus = textQuality.reason === "empty_policy_text"
    ? "empty_policy_text"
    : textQuality.reason === "low_quality_access_challenge"
      ? "low_quality_access_challenge"
      : textQuality.reason === "low_quality_non_policy_text"
        ? "low_quality_non_policy_text"
        : "low_quality_extracted_code_or_config";
  const normalizedPolicyLanguage = policyPrimaryLanguage?.trim().toLowerCase().split(/[-_]/)[0] ?? null;
  const normalizedSiteLanguage = sitePrimaryLanguage?.trim().toLowerCase().split(/[-_]/)[0] ?? null;
  const detectedPolicyLanguage = normalizedPolicyLanguage ?? normalizedSiteLanguage;
  const detectedPolicyLanguageSource = normalizedPolicyLanguage
    ? "policy_surface"
    : normalizedSiteLanguage
      ? "site_fallback"
      : null;
  const transparencyLanguageSupported = detectedPolicyLanguage === null
    ? null
    : SUPPORTED_GDPR_TRANSPARENCY_LOCALES.includes(
      detectedPolicyLanguage as (typeof SUPPORTED_GDPR_TRANSPARENCY_LOCALES)[number],
    );
  const policyTextExtractionStatus =
    !policySurfaceObserved
      ? "not_attempted"
      : processingErrorObserved
        ? "errored"
        : hasBlockedSurface
          ? "blocked"
        : !hasRetainedDocumentText
          ? "artifact_unavailable"
        : policyIndexRetainedWithoutGoverningDocument
          ? "artifact_unavailable"
        : transparencyLanguageSupported === false
            ? "unsupported_language"
          : !textQuality.usable
            ? retainedTextQualityStatus
          : transparencyLanguageSupported === null
            ? "language_unknown"
          : hasCompleteDocument
            ? "ok"
          : hasMalformedDocument
            ? "malformed"
          : hasTruncatedDocument
            ? "truncated"
          : hasPartialDocument
            ? "partial"
          : hasThinDocument
            ? "thin"
            : "artifact_unavailable";
  const extractionFailureReason =
    policyTextExtractionStatus === "ok"
      ? undefined
      : policyTextExtractionStatus === "not_attempted"
        ? "privacy_policy_surface_not_observed"
        : policyTextExtractionStatus === "blocked"
          ? "privacy_policy_fetch_blocked"
        : policyIndexRetainedWithoutGoverningDocument
          ? "privacy_policy_index_governing_document_unresolved"
        : policyTextExtractionStatus === "errored"
          ? "privacy_policy_text_processing_error"
          : policyTextExtractionStatus === "unsupported_language"
            ? "privacy_policy_language_unsupported"
          : policyTextExtractionStatus === "language_unknown"
            ? "privacy_policy_language_unknown"
          : policyTextExtractionStatus === "empty_policy_text"
            ? "privacy_policy_text_not_retained"
          : policyTextExtractionStatus === "low_quality_access_challenge"
            ? "privacy_policy_access_challenge_retained"
          : policyTextExtractionStatus === "low_quality_extracted_code_or_config"
            ? "privacy_policy_text_extracted_code_or_config"
          : policyTextExtractionStatus === "low_quality_non_policy_text"
            ? "privacy_policy_text_non_policy_content"
          : policyTextExtractionStatus === "malformed"
            ? "privacy_policy_content_malformed"
          : policyTextExtractionStatus === "truncated"
            ? "privacy_policy_content_truncated"
          : policyTextExtractionStatus === "partial"
            ? "privacy_policy_content_partial"
          : policyTextExtractionStatus === "thin"
            ? "privacy_policy_text_below_minimum_length"
              : "privacy_policy_verified_text_artifact_unavailable";

  return {
    contractVersion: "certscore.policy-text-extraction-health.v2",
    extractedTextLength,
    extractionFailureReason,
    minimumTextLengthRequired: MIN_PRIVACY_POLICY_TEXT_CHARS_FOR_ARTICLE13,
    nanoInvoked,
    nanoSkipReason: policyTextExtractionStatus === "ok" || nanoInvoked ? undefined : "policy_text_input_limited",
    policySurfaceObserved,
    detectedPolicyLanguage,
    detectedPolicyLanguageSource,
    gdprTransparencyLanguageSupported: transparencyLanguageSupported,
    supportedGdprTransparencyLocales: [...SUPPORTED_GDPR_TRANSPARENCY_LOCALES],
    policyTextQuality: textQuality,
    policyTextExtractionStatus,
    policyTextEvidenceProjectionContractVersion: projection?.contractVersion ?? null,
    policyTextEvidenceProjectionStatus: projection?.projectionStatus ?? "unavailable",
    verifiedPolicyDocumentCount: projectedDocuments.filter((document) => document.artifactVerificationStatus === "verified").length,
    policyUrlRetained: policyUrls.length > 0,
    policyUrls
  };
}

function retainedArticle13SignalIsUsable(value: string, disclosureType: string | undefined) {
  return retainedArticle13SignalRejectReason(value, disclosureType) === null;
}

function retainedArticle13SignalRejectReason(value: string, disclosureType: string | undefined) {
  return sharedArticle13DisclosureRejectReason(value, disclosureType, { mode: "retained_report" });
}

function isGenericThirdPartyPrivacySurface(
  row: ReturnType<typeof dedupePolicySurfaces>[number],
  rootDomain: string | null,
  options: { homepageNoGo?: boolean } = {}
) {
  const relationship = row.surface.targetRelationship ?? "unknown";
  if (["service_provider", "unrelated"].includes(relationship)) {
    return true;
  }

  const hostname = hostnameFromUrl(row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url);
  if (!hostname || sameSite(hostname, rootDomain)) {
    return false;
  }

  if (options.homepageNoGo === true) {
    return true;
  }

  const canonicalBrandRelationship = canonicalPolicyDocumentBrandRelationship({
    targetUrl: rootDomain?.includes("://") ? rootDomain : `https://${rootDomain}`,
    documentUrl: row.pageUrl ?? row.surface.normalizedUrl ?? row.surface.url ?? "",
  });
  if (relationship === "first_party_brand" && canonicalBrandRelationship) {
    return false;
  }

  const linkContext = [
    row.surface.linkText,
    row.surface.title,
    row.surface.surroundingTextExcerpt,
  ].filter(Boolean).join(" ");

  if (
    /learn more about (?:this|the) (?:provider|vendor)/i.test(linkContext) ||
    /(?:provider|vendor)(?:'s|’s)? privacy (?:policy|notice)/i.test(linkContext) ||
    /powered by.{0,120}privacy (?:policy|notice)/i.test(linkContext)
  ) {
    return true;
  }

  return [
    "policies.google.com",
    "privacy.google.com",
    "privacy.truste.com",
    "trustarc.com",
    "privacy.trustarc.com",
    "www.trustarc.com"
  ].includes(hostname);
}

function selectArticle13PrivacySurfaces(
  privacySurfaces: ReturnType<typeof dedupePolicySurfaces>
) {
  const generalPrivacySurfaces = privacySurfaces.filter((row) => !isCookieSpecificPrivacySurface(row));
  const policyDocuments = generalPrivacySurfaces.filter((row) => row.surface.documentRole !== "policy_index");
  const scopedPrivacySurfaces = policyDocuments.length > 0 ? policyDocuments : generalPrivacySurfaces;
  const canonicalPrivacyNotices = scopedPrivacySurfaces.filter(isCanonicalPrivacyNoticeSurface);
  const prioritizeGeneralScope = (rows: typeof generalPrivacySurfaces) => rows
    .map((row, index) => ({ index, row }))
    .sort((left, right) =>
      governingPolicySelectionPriority(left.row) - governingPolicySelectionPriority(right.row) ||
      (left.row.surface.governingPolicySelection?.rank ?? Number.MAX_SAFE_INTEGER) -
        (right.row.surface.governingPolicySelection?.rank ?? Number.MAX_SAFE_INTEGER) ||
      Number(isExplicitGeneralPrivacyNotice(right.row)) - Number(isExplicitGeneralPrivacyNotice(left.row)) ||
      left.index - right.index
    )
    .map(({ row }) => row);
  if (canonicalPrivacyNotices.length > 0) {
    return prioritizeGeneralScope(scopedPrivacySurfaces.filter((row) =>
      !isPrivacyServiceMarketingSurface(row) &&
      !isNonPolicyEditorialSurface(row)
    ));
  }
  return prioritizeGeneralScope(scopedPrivacySurfaces.length > 0 ? scopedPrivacySurfaces : privacySurfaces);
}

function governingPolicySelectionPriority(
  row: ReturnType<typeof dedupePolicySurfaces>[number],
) {
  switch (row.surface.governingPolicySelection?.state) {
    case "primary": return 0;
    case "supporting": return 1;
    case undefined: return 2;
    case "ineligible": return 3;
    default: return 4;
  }
}

function isExplicitGeneralPrivacyNotice(row: ReturnType<typeof dedupePolicySurfaces>[number]) {
  return (row.surface.classifierReasonCodes ?? []).includes("variant_general_scope");
}

function isPrivacyServiceMarketingSurface(row: ReturnType<typeof dedupePolicySurfaces>[number]) {
  const evidence = [
    row.surface.title,
    row.surface.linkText,
    row.surface.textExcerpt,
    row.pageUrl,
    row.surface.normalizedUrl,
    row.surface.url,
  ].filter(Boolean).join(" ");
  return /(?:DPO|data protection officer)[-\s]*(?:as a service|service)|(?:data privacy|data protection)\s+(?:services?|solutions?|consulting)|(?:our|managed)\s+(?:DPO|data protection)\s+services?/i.test(evidence);
}

function isNonPolicyEditorialSurface(row: ReturnType<typeof dedupePolicySurfaces>[number]) {
  const url = [
    row.pageUrl,
    row.surface.normalizedUrl,
    row.surface.url,
  ].filter(Boolean).join(" ");
  const directLabel = [
    row.surface.title,
    row.surface.linkText,
  ].filter(Boolean).join(" ");
  const surroundingLabel = firstString(row.surface.surroundingTextExcerpt) ?? "";
  return /\/(?:customer-stories|customer-story|case-studies|case-study|success-stories|blog|news|insights)(?:\/|$)/i.test(url) ||
    /\b(?:customer story|case study|success story)\b/i.test(directLabel) ||
    (!directLabel && /\b(?:customer story|case study|success story)\b/i.test(surroundingLabel));
}

function isCanonicalPrivacyNoticeSurface(row: ReturnType<typeof dedupePolicySurfaces>[number]) {
  const evidence = [
    row.pageUrl,
    row.surface.normalizedUrl,
    row.surface.url,
    row.surface.title,
    row.surface.linkText,
  ].filter(Boolean).join(" ");
  return /(?:privacy|data[-_\s]*protection)[-_\s]*(?:policy|notice|statement)|datenschutzerkl[aä]rung|politique[-_\s]*de[-_\s]*confidentialit[eé]|pol[ií]tica[-_\s]*de[-_\s]*privacidad/i.test(evidence);
}

function isSpecializedPrivacySurfaceForDifferentAudience(
  row: ReturnType<typeof dedupePolicySurfaces>[number],
  rootDomain: string | null
) {
  const evidence = [
    row.surface.title,
    row.surface.linkText,
    row.pageUrl,
    row.surface.normalizedUrl,
    row.surface.url,
  ].filter(Boolean).join(" ").replace(/\s+/g, " ").toLowerCase();
  const target = (rootDomain ?? "").toLowerCase();
  const targetLooksChildDirected = /(?:^|[.-])(?:kids?|children|child|junior|cartoon)(?:[.-]|$)/i.test(target);
  if (!targetLooksChildDirected && (
    /children(?:'s)? privacy policy|child(?:ren)?-directed services|services aimed at children/.test(evidence)
  )) {
    return true;
  }
  return /employee privacy (?:notice|policy)|applicant privacy (?:notice|policy)|recruit(?:ment|ing) privacy (?:notice|policy)/.test(evidence);
}

function isCookieSpecificPrivacySurface(row: ReturnType<typeof dedupePolicySurfaces>[number]) {
  const reasonCodes = new Set([
    ...(row.surface.classifierReasonCodes ?? []),
    ...(row.surface.selectionReasonCodes ?? []),
  ]);
  const isCanonicalCombinedSurface =
    reasonCodes.has("variant_combined_privacy_cookie_surface") ||
    reasonCodes.has("combined_privacy_cookie_surface");
  const substantivePrivacyDisclosureTypes = new Set(
    (row.surface.article13DisclosureSignals ?? [])
      .filter((signal) => signal.status === "observed")
      .map((signal) => signal.disclosureType)
      .filter((disclosureType) => disclosureType !== "automated_decision_making_or_profiling"),
  );
  if (isCanonicalCombinedSurface && substantivePrivacyDisclosureTypes.size >= 2) {
    return false;
  }
  const url = [
    row.pageUrl,
    row.surface.normalizedUrl,
    row.surface.url
  ].filter(Boolean).join(" ");
  const title = firstString(row.surface.title);
  const linkText = firstString(row.surface.linkText);
  const combined = `${url} ${title} ${linkText}`.toLowerCase();
  return /(?:^|[/?#&._-])cookies?(?:$|[/?#&._-])|cookie[-_\s]*(?:policy|notice|statement|declaration)|(?:privacy|legal)[/?#&._-]+cookies?/i.test(combined);
}

function summarizeCollectionSurfaces(bundle: CanonicalEvidenceBundle) {
  const inventory = bundle.collectionSurfaceInventory;
  if (inventory) {
    const fields = inventory.forms.flatMap((form) => form.fields);
    return {
      collectionSurfaceCount: inventory.forms.length,
      collectionSurfacesObserved: inventory.forms.length > 0,
      fieldCount: fields.length,
      fieldTypes: uniqueStrings(fields.map((field) => field.inputType)),
      hasEmailField: fields.some((field) => field.semanticCategory === "email"),
      hasSensitiveFieldHint: fields.some((field) => [
        "password",
        "payment_card",
        "bank_account",
        "government_id",
        "social_security_number",
        "date_of_birth",
        "health",
      ].includes(field.semanticCategory)),
      inventoryRetained: true,
      inventoryVersion: inventory.contractVersion,
      labels: uniqueStrings(fields.map((field) => field.label)).slice(0, 12),
      surfaceTypes: uniqueStrings(inventory.forms.map((form) => form.surfaceType)),
    };
  }
  const inventoryRetained = Array.isArray(bundle.collectionSurfaceObservations);
  const observations = (bundle.collectionSurfaceObservations ?? []).slice(0, 25);
  const surfaceTypes = uniqueStrings(observations.map((row) => row.surfaceType));
  return {
    collectionSurfaceCount: observations.length,
    collectionSurfacesObserved: observations.length > 0,
    fieldTypes: uniqueStrings(observations.flatMap((row) => row.fieldTypes ?? [])),
    hasEmailField: observations.some((row) => row.hasEmailField),
    hasSensitiveFieldHint: observations.some((row) => row.hasSensitiveFieldHint),
    inventoryRetained,
    labels: uniqueStrings(observations.flatMap((row) => row.labels ?? [])).slice(0, 12),
    surfaceTypes
  };
}

function collectionSurfacePageMatches(left: string, right: string) {
  try {
    const normalize = (value: string) => {
      const parsed = new URL(value);
      return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/$/, "") || "/"}`;
    };
    return normalize(left) === normalize(right);
  } catch {
    return false;
  }
}

export function deriveCollectionSurfaceAssessment(input: {
  bundle: CanonicalEvidenceBundle;
  canonicalDocumentUrl: string | null;
  scanId: string;
  assessedAt?: string;
}): CollectionSurfaceAssessment {
  const inventory = input.bundle.collectionSurfaceInventory;
  const scanLaneRuns = input.bundle.scanLaneRuns ?? [];
  const runtimeLane = scanLaneRuns.find((lane) => lane.laneId === "runtime_evidence");
  if (!inventory) {
    return collectionSurfaceAssessmentSchema.parse({
      contractVersion: COLLECTION_SURFACE_ASSESSMENT_VERSION,
      scanId: input.scanId,
      assessedAt: input.assessedAt ?? new Date().toISOString(),
      assessmentStatus: "not_testable",
      sourceInventoryContractVersion: null,
      sourceHash: null,
      sourceLane: "runtime_evidence",
      pageUrl: null,
      coverage: null,
      forms: [],
      limitationKeys: ["collection_surface_inventory_unavailable"],
      evidenceRefs: [],
      productionProjectable: true,
    });
  }
  const sourceHash = createHash("sha256").update(JSON.stringify(inventory)).digest("hex");
  const laneFailed = runtimeLane?.executionOutcome === "failed";
  const laneUnverified = scanLaneRuns.length > 0 && !runtimeLane;
  const representativeAccessUnavailable = runtimeLane
    ? runtimeLane.accessOutcome !== "representative_page" || runtimeLane.challengeDetected === true
    : input.bundle.scanNoGoAssessment?.decision === "no_go" ||
      input.bundle.scanEvidenceLaneAssessment?.lanes.homepageRuntime === "unusable";
  const scanIdentityMismatch = input.bundle.scanId !== input.scanId;
  const documentMismatch = Boolean(
    input.canonicalDocumentUrl &&
    !collectionSurfacePageMatches(inventory.pageUrl, input.canonicalDocumentUrl)
  );
  const limitationKeys = uniqueStrings([
    ...inventory.coverage.reasonCodes,
    laneFailed ? "runtime_evidence_lane_failed" : null,
    laneUnverified ? "runtime_evidence_lane_unverified" : null,
    representativeAccessUnavailable ? "collection_surface_representative_access_unavailable" : null,
    scanIdentityMismatch ? "collection_surface_scan_identity_mismatch" : null,
    documentMismatch ? "collection_surface_document_mismatch" : null,
  ].filter((value): value is string => Boolean(value))).slice(0, 12);
  const assessmentStatus: CollectionSurfaceAssessment["assessmentStatus"] =
    inventory.coverage.status === "failed" || laneFailed || laneUnverified || representativeAccessUnavailable || scanIdentityMismatch || documentMismatch
      ? "not_testable"
      : inventory.coverage.status === "limited"
        ? "limited"
        : inventory.forms.length > 0
          ? "observed"
          : "not_observed";
  return collectionSurfaceAssessmentSchema.parse({
    contractVersion: COLLECTION_SURFACE_ASSESSMENT_VERSION,
    scanId: input.scanId,
    assessedAt: input.assessedAt ?? new Date().toISOString(),
    assessmentStatus,
    sourceInventoryContractVersion: inventory.contractVersion,
    sourceHash,
    sourceLane: "runtime_evidence",
    pageUrl: inventory.pageUrl,
    coverage: inventory.coverage,
    forms: assessmentStatus === "not_testable" ? [] : inventory.forms,
    limitationKeys,
    evidenceRefs: ["CanonicalEvidenceBundle.json#collectionSurfaceInventory"],
    productionProjectable: true,
  });
}

export function deriveSensitiveThirdPartyTrackingCorrelation(input: {
  collectionSurfaceObservations: Array<Record<string, unknown>> | null;
  requestPurposeRows: Array<Record<string, unknown>>;
  runtimeCoverageRetained: boolean;
}) {
  const inventoryRetained = Array.isArray(input.collectionSurfaceObservations);
  const sensitiveRows = (input.collectionSurfaceObservations ?? []).filter((row) => row.hasSensitiveFieldHint === true);
  const contextKey = (value: unknown) => {
    const url = firstString(value);
    if (!url) return null;
    try {
      const parsed = new URL(url);
      return `${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/$/, "") || "/"}`;
    } catch {
      return null;
    }
  };
  const sensitiveContextKeys = new Set(sensitiveRows.map((row) => contextKey(row.pageUrl)).filter(Boolean));
  const samePageTrackingRows = input.requestPurposeRows.filter((row) => {
    const key = contextKey(row.pageUrl);
    return Boolean(key && sensitiveContextKeys.has(key));
  });
  const coverageUsable = inventoryRetained && input.runtimeCoverageRetained;
  const labels = uniqueStrings(sensitiveRows.flatMap((row) =>
    Array.isArray(row.labels) ? row.labels.filter((value): value is string => typeof value === "string") : []
  )).slice(0, 12);
  const fieldTypes = uniqueStrings(sensitiveRows.flatMap((row) =>
    Array.isArray(row.fieldTypes) ? row.fieldTypes.filter((value): value is string => typeof value === "string") : []
  )).slice(0, 12);
  const sensitiveFormUrls = uniqueStrings(sensitiveRows.map((row) => firstString(row.pageUrl))).slice(0, 5);
  const trackingVendors = uniqueStrings(samePageTrackingRows.map((row) => firstString(row.vendor, row.vendorName))).slice(0, 8);
  const trackingDomains = uniqueStrings(samePageTrackingRows.map((row) => firstString(row.hostname))).slice(0, 8);
  const trackingCategories = uniqueStrings(samePageTrackingRows.map((row) => firstString(row.category))).slice(0, 8);

  return {
    analyticsObserved: trackingCategories.some((category) => /analytics|measurement/i.test(category)),
    correlationMethod: "direct",
    coverageStatus: coverageUsable ? "usable" : "limited",
    directVsInferred: "direct",
    eligibleSensitiveFieldCount: sensitiveRows.length,
    eligibleSensitiveFieldObserved: sensitiveRows.length > 0,
    evidenceConfidence: coverageUsable ? "moderate" : "low",
    evidenceStrengthFlags: coverageUsable ? ["direct_runtime"] : ["coverage_limited"],
    highSensitivityDataCollectionDetected: sensitiveRows.length > 0,
    rawSensitiveFieldCount: sensitiveRows.length,
    samePageOrFlow: samePageTrackingRows.length > 0,
    samePageTrackingObserved: samePageTrackingRows.length > 0,
    sensitiveCollectionSurfaceObserved: sensitiveRows.length > 0,
    sensitiveFieldLabels: labels,
    sensitiveFieldTypes: fieldTypes,
    sensitiveFormUrls,
    status: coverageUsable ? "ok" : "limited",
    tagManagerObserved: trackingCategories.some((category) => /tag[_ -]?manager/i.test(category)),
    thirdPartyTrackingActiveInSameContext: samePageTrackingRows.length > 0,
    thirdPartyTrackingCategories: trackingCategories,
    thirdPartyTrackingDomains: trackingDomains,
    thirdPartyTrackingRequestCount: samePageTrackingRows.length,
    thirdPartyTrackingVendors: trackingVendors
  };
}

function summarizeTransportSecurity(bundle: CanonicalEvidenceBundle) {
  const observation = (bundle.transportSecurityObservations ?? [])[0] ?? null;
  if (!observation) {
    return {
      evidenceRetained: false,
      evidenceRefs: [],
      formTransportCount: 0,
      httpProbeErrorCategory: null,
      httpProbeErrorMessage: null,
      httpProbeFinalScheme: null,
      httpProbeOutcome: null,
      httpProbeRedirectChain: [],
      httpProbeStatus: null,
      insecureFormTransportObserved: null,
      mixedContentObserved: null,
      observedCount: 0,
      pageHttpsObserved: null,
      sampledPageUrls: [],
      tlsCertificateObservations: [],
      validTlsCertificate: null,
      httpRedirectsToHttps: null,
    };
  }

  const mixedContent = observation.mixedContent ?? {
    blockedHttpSubresources: [],
    loadedHttpSubresources: [],
    observedCount: 0
  };
  const formTransports = observation.formTransports ?? [];
  const evidenceRefs = (observation.evidenceRefs ?? []).map((ref) => ref.refId).filter(Boolean);
  const retainedTransportEvidence =
    evidenceRefs.length > 0 ||
    observation.httpProbe?.attempted === true ||
    observation.tlsProbe?.attempted === true ||
    observation.finalScheme === "http" ||
    observation.finalScheme === "https";
  return {
    evidenceRetained: retainedTransportEvidence,
    evidenceRefs,
    finalScheme: observation.finalScheme,
    finalUrl: observation.finalUrl,
    formTransportCount: formTransports.length,
    formInventoryState: observation.summary?.formInventoryState ?? null,
    httpProbeAttempted: observation.httpProbe?.attempted === true,
    httpProbeErrorCategory: observation.httpProbe?.errorCategory,
    httpProbeErrorMessage: observation.httpProbe?.errorMessage,
    httpProbeFinalScheme: observation.httpProbe?.finalScheme,
    httpProbeFinalUrl: observation.httpProbe?.finalUrl,
    httpProbeOutcome: observation.httpProbe?.outcome ?? observation.summary?.httpProbeOutcome ?? classifyTransportHttpProbeOutcome({
      attempted: observation.httpProbe?.attempted === true,
      errorCategory: observation.httpProbe?.errorCategory,
      finalScheme: observation.httpProbe?.finalScheme,
      redirectedToHttps: observation.httpProbe?.redirectedToHttps,
      status: observation.httpProbe?.status,
    }),
    httpProbeRedirectChain: (observation.httpProbe?.redirectChain ?? []).slice(0, 12),
    httpProbeStatus: observation.httpProbe?.status,
    httpRedirectsToHttps: observation.summary?.httpRedirectsToHttps ?? null,
    insecureFormTransportObserved: observation.summary?.insecureFormTransportObserved ?? false,
    insecureFormTransports: formTransports
      .filter((form) => form.insecureTransportObserved)
      .slice(0, 12)
      .map((form) => ({
        actionScheme: form.actionScheme,
        actionUrl: form.actionUrl,
        fieldTypes: form.fieldTypes,
        hasEmailField: form.hasEmailField,
        hasSensitiveFieldHint: form.hasSensitiveFieldHint,
        method: form.method,
        pageScheme: form.pageScheme,
        pageUrl: form.pageUrl
      })),
    mixedContentObserved: observation.summary?.mixedContentObserved ?? false,
    mixedContentObservedCount: mixedContent.observedCount ?? 0,
    mixedContentSamples: [
      ...(mixedContent.loadedHttpSubresources ?? []),
      ...(mixedContent.blockedHttpSubresources ?? [])
    ].slice(0, 12).map((resource) => ({
      disposition: resource.disposition,
      evidenceSource: resource.evidenceSource,
      hostname: resource.hostname,
      pageUrl: resource.pageUrl,
      resourceType: resource.resourceType,
      url: resource.url
    })),
    observedCount: 1,
    pageHttpsObserved: observation.pageHttpsObserved,
    requestedScheme: observation.requestedScheme,
    sampledPageUrls: observation.sampledPageUrls ?? [],
    tlsProbeAttempted: observation.tlsProbe?.attempted === true,
    tlsProbeErrorCategory: observation.tlsProbe?.errorCategory,
    tlsProbeErrorMessage: observation.tlsProbe?.errorMessage,
    tlsCertificateObservations: (observation.tlsCertificateObservations ?? []).slice(0, 4),
    validTlsCertificate: observation.summary?.validTlsCertificate ?? null,
  };
}

function consentGeometrySummary(geometryEvidence: Record<string, unknown> | null | undefined) {
  return isRecord(geometryEvidence?.summary) ? geometryEvidence.summary : null;
}

type ConsentGeometryAssessmentStatus =
  | "complete"
  | "document_mismatch"
  | "incomplete";

function canonicalConsentDocumentIdentity(value: unknown) {
  const raw = getString(value);
  if (!raw) {
    return null;
  }
  try {
    const url = new URL(raw);
    if (!/^https?:$/.test(url.protocol)) {
      return null;
    }
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    return `${url.protocol}//${url.host.toLowerCase()}${pathname}`;
  } catch {
    return null;
  }
}

function consentGeometryAssessmentStatus(
  bundle: CanonicalEvidenceBundle,
  geometryEvidence: Record<string, unknown> | null | undefined
): ConsentGeometryAssessmentStatus {
  const summary = consentGeometrySummary(geometryEvidence);
  const access = getRecord(geometryEvidence, "access");
  const geometryDocument = canonicalConsentDocumentIdentity(geometryEvidence?.pageUrl);
  const finalDocument = canonicalConsentDocumentIdentity(getLocalV2FinalDocumentUrl(bundle));
  const complete =
    typeof summary?.firstLayerAccept === "boolean" &&
    typeof summary.firstLayerReject === "boolean" &&
    typeof summary.firstLayerOptions === "boolean" &&
    typeof summary.confidence === "number" &&
    summary.confidence > 0 &&
    Array.isArray(geometryEvidence?.candidates) &&
    (access === null || getString(access.status) === "loaded") &&
    geometryDocument !== null &&
    finalDocument !== null;
  if (!complete) {
    return "incomplete";
  }

  return geometryDocument !== finalDocument
    ? "document_mismatch"
    : "complete";
}

function consentGeometryCmpName(geometryEvidence: Record<string, unknown> | null | undefined) {
  const summary = consentGeometrySummary(geometryEvidence);
  if (summary?.cmpDetected !== true) {
    return null;
  }
  return getString(summary.cmpName);
}

function positiveGeometryBox(candidate: Record<string, unknown>) {
  const boundingBox = isRecord(candidate.boundingBox) ? candidate.boundingBox : null;
  return (
    typeof boundingBox?.width === "number" &&
    typeof boundingBox.height === "number" &&
    boundingBox.width > 0 &&
    boundingBox.height > 0
  );
}

function actionTypeFromRetainedGeometryCandidate(candidate: Record<string, unknown>, hasConsentContext: boolean) {
  const originalActionType = getString(candidate.actionType);
  const label = getString(candidate.label) ?? "";
  const classification = classifyConsentControlLabel({
    ariaLabel: getString(candidate.ariaLabel) ?? undefined,
    hasConsentContext,
    label,
    title: getString(candidate.title) ?? undefined,
    value: getString(candidate.value) ?? undefined
  });
  const classifiedActionType =
    classification.intent === "accept"
      ? "accept_all"
      : classification.intent === "reject"
        ? classification.variant === "reject_with_subscription" || classification.variant === "reject_with_payment"
          ? "other"
          : "reject_all"
        : classification.intent === "options"
          ? classification.variant === "save_preferences" ? "save_preferences" : "manage_preferences"
          : classification.intent === "privacy_opt_out"
            ? "do_not_sell_share"
            : null;
  return {
    actionType: classifiedActionType ?? originalActionType,
    classification
  };
}

function geometryCandidateMatchesDocument(
  candidate: Record<string, unknown>,
  geometryEvidence: Record<string, unknown>
) {
  const frameContext = getRecord(candidate, "frameContext");
  const frameDocument = canonicalConsentDocumentIdentity(frameContext?.frameUrl);
  const geometryDocument = canonicalConsentDocumentIdentity(geometryEvidence.pageUrl);
  return !frameDocument || !geometryDocument || frameDocument === geometryDocument;
}

function geometryCandidateIsConfirmedVisible(
  candidate: Record<string, unknown>,
  geometryEvidence: Record<string, unknown>
) {
  const computedStyle = getRecord(candidate, "computedStyle");
  return (
    isConsentControlInteractionEligible({
      tagName: getString(candidate.tagName), role: getString(candidate.role),
      consentContextConfirmed: typeof candidate.consentContextConfirmed === "boolean" ? candidate.consentContextConfirmed : undefined,
      semanticallyInteractive: typeof candidate.semanticallyInteractive === "boolean" ? candidate.semanticallyInteractive : undefined,
    }) &&
    getString(candidate.decisionStatus) === "confirmed_visible" &&
    candidate.enabled !== false &&
    candidate.intersectsViewport === true &&
    positiveGeometryBox(candidate) &&
    computedStyle?.display !== "none" &&
    computedStyle?.visibility !== "hidden" &&
    computedStyle?.pointerEvents !== "none" &&
    !(typeof computedStyle?.opacity === "string" && Number.parseFloat(computedStyle.opacity) <= 0.05) &&
    candidate.clippedByScrollableAncestor !== true &&
    geometryCandidateMatchesDocument(candidate, geometryEvidence)
  );
}

function hasStrongConsentModalContainerEvidence(container: Record<string, unknown>) {
  const context = [
    getString(container.selectorHint),
    getString(container.id),
    getString(container.classes),
    getString(container.role),
    getString(container.ariaLabel),
    getString(container.textExcerpt),
    getString(container.htmlExcerpt)
  ].filter(Boolean).join(" ");
  const hasConsentContext =
    /cookie|cookies|consent|privacy|preferences?|settings|choices?|tracking|advertising|marketing|personal data/i.test(context);
  const hasModalSemantics =
    /\b(?:alert)?dialog\b|aria-modal\s*=\s*["']?true|data-borlabs-cookie-consent-required/i.test(context);
  const hasOverlayStyling =
    /(?:position\s*:\s*fixed|\bfixed\b|w-screen|h-screen|inset-0|z-max|dialog-backdrop|cookiebox)/i.test(context);
  return hasConsentContext && (hasModalSemantics || hasOverlayStyling);
}

function reconciledConsentModalContainerIds(
  geometryEvidence: Record<string, unknown> | null | undefined
) {
  const reconciled = new Set<string>();
  if (!geometryEvidence) {
    return reconciled;
  }
  const summary = consentGeometrySummary(geometryEvidence);
  const hasConsentContext = summary?.cmpDetected === true ||
    getObjectArray(geometryEvidence.containers).some((container) =>
      /cookie|cookies|consent|privacy|preferences?|settings|choices?|tracking|advertising|marketing|personal data/i.test(
        getString(container.textExcerpt) ?? ""
      )
    );
  const containersById = new Map(
    getObjectArray(geometryEvidence.containers).flatMap((container) => {
      const containerId = getString(container.containerId);
      return containerId ? [[containerId, container] as const] : [];
    })
  );
  const actionsByContainer = new Map<string, Set<string>>();
  for (const candidate of getObjectArray(geometryEvidence.candidates)) {
    const containerId = getString(candidate.containerId);
    if (
      !containerId ||
      candidate.layer !== "page_body" ||
      !geometryCandidateIsConfirmedVisible(candidate, geometryEvidence)
    ) {
      continue;
    }
    const { actionType } = actionTypeFromRetainedGeometryCandidate(candidate, hasConsentContext);
    if (
      actionType !== "accept_all" &&
      actionType !== "reject_all" &&
      actionType !== "manage_preferences"
    ) {
      continue;
    }
    const actions = actionsByContainer.get(containerId) ?? new Set<string>();
    actions.add(actionType);
    actionsByContainer.set(containerId, actions);
  }
  for (const [containerId, actions] of actionsByContainer) {
    const container = containersById.get(containerId);
    if (
      container &&
      hasStrongConsentModalContainerEvidence(container) &&
      actions.has("accept_all") &&
      (actions.has("reject_all") || actions.has("manage_preferences"))
    ) {
      reconciled.add(containerId);
    }
  }
  return reconciled;
}

function hasAmbiguousVisibleConsentControlCandidate(
  geometryEvidence: Record<string, unknown> | null | undefined
) {
  if (!geometryEvidence) {
    return false;
  }
  const summary = consentGeometrySummary(geometryEvidence);
  const hasConsentContext = summary?.cmpDetected === true ||
    getObjectArray(geometryEvidence.containers).some((container) =>
      /cookie|cookies|consent|privacy|preferences?|settings|choices?|tracking|advertising|marketing|personal data/i.test(
        getString(container.textExcerpt) ?? ""
      )
    );
  const reconciledContainerIds = reconciledConsentModalContainerIds(geometryEvidence);
  return getObjectArray(geometryEvidence.candidates).some((candidate) => {
    const { actionType } = actionTypeFromRetainedGeometryCandidate(candidate, hasConsentContext);
    const containerId = getString(candidate.containerId);
    const canonicalAction =
      actionType === "accept_all" ||
      actionType === "reject_all" ||
      actionType === "manage_preferences" ||
      actionType === "save_preferences";
    return (
      canonicalAction &&
      candidate.layer !== "first_layer" &&
      (!containerId || !reconciledContainerIds.has(containerId)) &&
      geometryCandidateIsConfirmedVisible(candidate, geometryEvidence)
    );
  });
}

function summarizeGeometryFirstLayerConsentChoices(
  geometryEvidence: Record<string, unknown> | null | undefined
) {
  const summary = consentGeometrySummary(geometryEvidence);
  if (!geometryEvidence) {
    return null;
  }
  const hasConsentContext = summary?.cmpDetected === true ||
    getObjectArray(geometryEvidence?.containers).some((container) =>
      /cookie|cookies|consent|privacy|preferences?|settings|choices?|tracking|advertising|marketing|personal data/i.test(
        getString(container.textExcerpt) ?? ""
      )
    );
  const reconciledContainerIds = reconciledConsentModalContainerIds(geometryEvidence);
  const controls = getObjectArray(geometryEvidence?.candidates)
    .map((candidate) => {
      const label = getString(candidate.label);
      const { actionType, classification } = actionTypeFromRetainedGeometryCandidate(candidate, hasConsentContext);
      const containerId = getString(candidate.containerId);
      const geometryVisible =
        (
          candidate.layer === "first_layer" ||
          Boolean(containerId && reconciledContainerIds.has(containerId))
        ) &&
        geometryCandidateIsConfirmedVisible(candidate, geometryEvidence);
      const retainedDecision = getString(candidate.decisionStatus);
      const canonicalAction =
        actionType === "accept_all" ||
        actionType === "reject_all" ||
        actionType === "manage_preferences" ||
        actionType === "save_preferences"
          ? actionType
          : null;
      const visible =
        geometryVisible &&
        retainedDecision === "confirmed_visible";
      return label && visible && canonicalAction
        ? {
            actionType: canonicalAction,
            classifierReasonCodes: classification.reasonCodes,
            label,
            matchedLocale: classification.matchedLocale,
            matchedTerm: classification.matchedTerm,
            matchStrength: classification.matchStrength,
            presentationType: getString(candidate.presentationType) ?? "unknown",
            placementType: getString(candidate.placementType) ?? "unknown",
            role: getString(candidate.role) ?? undefined,
            selectorHint: getString(candidate.selectorHint) ?? undefined,
            tagName: getString(candidate.tagName) ?? undefined,
            variant: classification.variant
          }
        : null;
    })
    .filter((control): control is NonNullable<typeof control> => control !== null);
  const acceptLabels = uniqueStrings(controls
    .filter((control) => control.actionType === "accept_all")
    .map((control) => control.label));
  const rejectLabels = uniqueStrings(controls
    .filter((control) => control.actionType === "reject_all")
    .map((control) => control.label));
  const preferenceLabels = uniqueStrings(controls
    .filter((control) => control.actionType === "manage_preferences" || control.actionType === "save_preferences")
    .map((control) => control.label));
  const visibleChoiceLabels = uniqueStrings(controls.map((control) => control.label)).slice(0, 12);
  return {
    acceptControlObserved: acceptLabels.length > 0,
    acceptLabels,
    actionableControlInventoryRetained: controls.length > 0 || visibleChoiceLabels.length > 0,
    capturedBeforeInteraction: true,
    controls: controls.slice(0, 12),
    defaultTogglePurposeLabels: [],
    defaultToggleStatesObserved: null,
    layerInspected: controls.length > 0 ? "first_layer" : "unknown",
    managePreferencesControlObserved: preferenceLabels.length > 0,
    nonEssentialDefaultsOff: null,
    preferenceLabels,
    precheckedOptionalPurposeCount: 0,
    precheckedOptionalPurposeLabels: [],
    rejectControlObserved: rejectLabels.length > 0,
    rejectLabels,
    visibleChoiceLabels,
    geometryAssessment: "complete" as const
  };
}

function summarizeConsentDefaultToggleEvidence(observation: CanonicalEvidenceBundle["consentUiObservations"][number] | null | undefined) {
  const defaultToggleStatesObserved = typeof observation?.defaultToggleStatesObserved === "boolean"
    ? observation.defaultToggleStatesObserved
    : null;
  const nonEssentialDefaultsOff = typeof observation?.nonEssentialDefaultsOff === "boolean"
    ? observation.nonEssentialDefaultsOff
    : null;
  return {
    defaultTogglePurposeLabels: uniqueStrings(getStringArray(observation?.defaultTogglePurposeLabels)).slice(0, 12),
    defaultToggleStatesObserved,
    nonEssentialDefaultsOff,
    precheckedOptionalPurposeCount: typeof observation?.precheckedOptionalPurposeCount === "number"
      ? Math.max(0, observation.precheckedOptionalPurposeCount)
      : 0,
    precheckedOptionalPurposeLabels: uniqueStrings(getStringArray(observation?.precheckedOptionalPurposeLabels)).slice(0, 10)
  };
}

function hasCompletedCanonicalFirstLayerControlInventory(
  observation: CanonicalEvidenceBundle["consentUiObservations"][number] | null | undefined
) {
  if (
    !observation ||
    observation.likelyPresent !== true ||
    observation.layerInspected !== "first_layer"
  ) {
    return false;
  }

  const diagnostics = isRecord(observation.inventoryDiagnostics)
    ? observation.inventoryDiagnostics
    : null;
  const controls = (observation.controls ?? []).filter((control) =>
    isConsentControlInteractionEligible(control) &&
    control.visible !== false &&
    (
      control.actionType === "accept_all" ||
      control.actionType === "reject_all" ||
      control.actionType === "manage_preferences" ||
      control.actionType === "save_preferences"
    )
  );
  const retainedControlCount = diagnostics?.retainedControlCount;
  const rejectionReasons = Array.isArray(diagnostics?.rejectionReasons)
    ? diagnostics.rejectionReasons
    : null;

  return (
    controls.length > 0 &&
    typeof retainedControlCount === "number" &&
    retainedControlCount >= controls.length &&
    rejectionReasons !== null &&
    rejectionReasons.length === 0
  );
}

function mergeCompletedFirstLayerConsentChoices(
  canonicalChoices: Record<string, unknown>,
  geometryChoices: Record<string, unknown>
) {
  const controls = [
    ...getObjectArray(geometryChoices.controls),
    ...getObjectArray(canonicalChoices.controls)
  ].filter((control, index, all) => {
    const key = `${getString(control.actionType) ?? "other"}:${getString(control.label)?.toLowerCase() ?? ""}`;
    return all.findIndex((candidate) =>
      `${getString(candidate.actionType) ?? "other"}:${getString(candidate.label)?.toLowerCase() ?? ""}` === key
    ) === index;
  }).slice(0, 12);
  const labelsFor = (...actionTypes: string[]) => uniqueStrings(controls
    .filter((control) => actionTypes.includes(getString(control.actionType) ?? ""))
    .map((control) => getString(control.label)));
  const acceptLabels = labelsFor("accept_all");
  const rejectLabels = labelsFor("reject_all");
  const preferenceLabels = labelsFor("manage_preferences", "save_preferences");

  return {
    ...canonicalChoices,
    ...geometryChoices,
    acceptControlObserved: acceptLabels.length > 0,
    acceptLabels,
    actionableControlInventoryRetained: controls.length > 0,
    controls,
    layerInspected: "first_layer" as const,
    managePreferencesControlObserved: preferenceLabels.length > 0,
    preferenceLabels,
    rejectControlObserved: rejectLabels.length > 0,
    rejectLabels,
    visibleChoiceLabels: uniqueStrings(controls.map((control) => getString(control.label))).slice(0, 12)
  };
}

export function summarizeFirstLayerConsentChoices(
  bundle: CanonicalEvidenceBundle,
  geometryEvidence?: Record<string, unknown> | null
) {
  const observation = (bundle.consentUiObservations ?? []).find((row) => row.likelyPresent) ??
    (bundle.consentUiObservations ?? [])[0] ??
    null;
  const defaultToggleEvidence = summarizeConsentDefaultToggleEvidence(observation);
  const geometryChoices = summarizeGeometryFirstLayerConsentChoices(geometryEvidence);
  const geometryStatus = consentGeometryAssessmentStatus(bundle, geometryEvidence);
  const controls = (observation?.controls ?? []).flatMap((control) => {
    const label = getString(control?.label);
    return label && control?.visible !== false && isConsentControlInteractionEligible(control) ? [{ ...control, label }] : [];
  });
  const visibleChoiceLabels = uniqueStrings(controls.map((control) => control.label)).slice(0, 12);
  const acceptLabels = uniqueStrings(controls
    .filter((control) => control.actionType === "accept_all")
    .map((control) => control.label));
  const rejectLabels = uniqueStrings(controls
    .filter((control) => control.actionType === "reject_all")
    .map((control) => control.label));
  const preferenceLabels = uniqueStrings(controls
    .filter((control) => control.actionType === "manage_preferences" || control.actionType === "save_preferences")
    .map((control) => control.label));

  if (!observation) {
    return geometryChoices
      ? {
          ...geometryChoices,
          ...defaultToggleEvidence
        }
      : null;
  }

  const canonicalChoices = {
    acceptControlObserved: acceptLabels.length > 0,
    acceptLabels,
    actionableControlInventoryRetained: controls.length > 0 || visibleChoiceLabels.length > 0,
    capturedBeforeInteraction: true,
    controls: controls.slice(0, 12).map((control) => ({
      actionType: control.actionType,
      classifierReasonCodes: control.classifierReasonCodes,
      label: control.label,
      matchedLocale: control.matchedLocale,
      matchedTerm: control.matchedTerm,
      matchStrength: control.matchStrength,
      role: control.role,
      selectorHint: control.selectorHint,
      tagName: control.tagName,
      variant: control.classifierVariant,
      visible: control.visible === true
    })),
    ...defaultToggleEvidence,
    layerInspected: observation.layerInspected ?? (visibleChoiceLabels.length > 0 ? "first_layer" : "unknown"),
    managePreferencesControlObserved: preferenceLabels.length > 0,
    preferenceLabels,
    rejectControlObserved: rejectLabels.length > 0,
    rejectLabels,
    observedAtMs: observation.observedAtMs,
    policyLinks: uniqueStrings((observation.evidenceRefs ?? [])
      .map((evidenceRef) => evidenceRef.url)
      .filter((url): url is string => Boolean(url && /privacy|cookie|consent|policy/i.test(url))))
      .slice(0, 6),
    textSnippet: boundedTextExcerpt(observation.textExcerpt),
    visibleChoiceLabels
  };
  if (geometryStatus === "document_mismatch") {
    return {
      acceptControlObserved: false,
      acceptLabels: [],
      actionableControlInventoryRetained: false,
      capturedBeforeInteraction: true,
      controls: [],
      ...defaultToggleEvidence,
      geometryAssessment: "document_mismatch" as const,
      layerInspected: "unknown" as const,
      managePreferencesControlObserved: false,
      preferenceLabels: [],
      rejectControlObserved: false,
      rejectLabels: [],
      visibleChoiceLabels: []
    };
  }
  if (geometryStatus === "incomplete") {
    // Geometry is an auxiliary corroboration channel. A late or budget-limited
    // geometry capture must not erase an already completed canonical DOM
    // inventory from the same pre-consent document.
    if (hasCompletedCanonicalFirstLayerControlInventory(observation)) {
      return {
        ...canonicalChoices,
        geometryAssessment: "incomplete" as const
      };
    }
    return {
      acceptControlObserved: false,
      acceptLabels: [],
      actionableControlInventoryRetained: false,
      capturedBeforeInteraction: true,
      controls: [],
      defaultTogglePurposeLabels: [],
      defaultToggleStatesObserved: null,
      geometryAssessment: "incomplete" as const,
      layerInspected: "unknown" as const,
      managePreferencesControlObserved: false,
      nonEssentialDefaultsOff: null,
      preferenceLabels: [],
      precheckedOptionalPurposeCount: 0,
      precheckedOptionalPurposeLabels: [],
      rejectControlObserved: false,
      rejectLabels: [],
      visibleChoiceLabels: []
    };
  }
  if (geometryStatus === "complete" && geometryChoices) {
    if (hasCompletedCanonicalFirstLayerControlInventory(observation)) {
      return mergeCompletedFirstLayerConsentChoices(
        canonicalChoices,
        geometryChoices as Record<string, unknown>
      );
    }
    return {
      ...geometryChoices,
      ...defaultToggleEvidence
    };
  }
  return canonicalChoices;
}

export function reconcileConsentSurfaceInspectionWithGeometry(
  bundle: CanonicalEvidenceBundle,
  geometryEvidence: Record<string, unknown> | null | undefined,
  inspection: ReturnType<typeof deriveConsentSurfaceInspectionOutcome>
) {
  if (hasUnresolvedConsentDecision(geometryEvidence) || consentSessionAccessLimited(bundle, geometryEvidence)) {
    return {
      ...inspection,
      outcome: "indeterminate_limited_coverage" as const,
      coverageStatus: "limited" as const,
      inspectionCompleted: false,
      limitationKeys: uniqueStrings([
        ...inspection.limitationKeys,
        ...(hasUnresolvedConsentDecision(geometryEvidence) ? [UNRESOLVED_CONSENT_DECISION] : []),
        ...(consentSessionAccessLimited(bundle, geometryEvidence) ? ["consent_session_access_limited"] : []),
      ]),
    };
  }
  // The canonical bundle may already contain a completed, geometry-backed
  // consent observation. A missing optional auxiliary mirror must not erase
  // that retained structured evidence.
  if (!geometryEvidence) {
    const completedCanonicalFirstLayerInventory =
      inspection.inspectionCompleted === true &&
      inspection.coverageStatus === "complete" &&
      inspection.consentSurfaceObserved === true &&
      inspection.actionableControlObserved === true &&
      (bundle.consentUiObservations ?? []).some((observation) =>
        observation.likelyPresent === true &&
        observation.layerInspected === "first_layer" &&
        (observation.controls ?? []).some((control) =>
          isConsentControlInteractionEligible(control) &&
          control.visible !== false &&
          (
            control.actionType === "accept_all" ||
            control.actionType === "reject_all" ||
            control.actionType === "manage_preferences" ||
            control.actionType === "save_preferences"
          )
        )
      );
    if (
      completedCanonicalFirstLayerInventory ||
      (!inspection.consentSurfaceObserved && !inspection.actionableControlObserved)
    ) {
      return inspection;
    }
    return {
      ...inspection,
      outcome: "indeterminate_limited_coverage" as const,
      coverageStatus: "limited" as const,
      inspectionCompleted: false,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      limitationKeys: uniqueStrings([
        ...inspection.limitationKeys,
        "consent_control_geometry_incomplete"
      ])
    };
  }
  const geometryStatus = consentGeometryAssessmentStatus(bundle, geometryEvidence);
  if (geometryStatus === "incomplete") {
    const completedCanonicalFirstLayerInventory =
      (bundle.consentUiObservations ?? []).some((observation) =>
        hasCompletedCanonicalFirstLayerControlInventory(observation)
      );
    if (completedCanonicalFirstLayerInventory) {
      return {
        ...inspection,
        outcome: "actionable_surface_observed" as const,
        consentSurfaceObserved: true,
        actionableControlObserved: true
      };
    }
    if (!inspection.consentSurfaceObserved && !inspection.actionableControlObserved) {
      return inspection;
    }
    return {
      ...inspection,
      outcome: "indeterminate_limited_coverage" as const,
      coverageStatus: "limited" as const,
      inspectionCompleted: false,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      limitationKeys: uniqueStrings([
        ...inspection.limitationKeys,
        "consent_control_geometry_incomplete"
      ])
    };
  }
  if (geometryStatus === "document_mismatch") {
    return {
      ...inspection,
      outcome: "indeterminate_limited_coverage" as const,
      coverageStatus: "limited" as const,
      inspectionCompleted: false,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      limitationKeys: uniqueStrings([
        ...inspection.limitationKeys,
        "consent_control_geometry_document_mismatch"
      ])
    };
  }

  const choices = summarizeGeometryFirstLayerConsentChoices(geometryEvidence);
  const actionableControlObserved = choices?.actionableControlInventoryRetained === true;
  if (actionableControlObserved) {
    return {
      ...inspection,
      outcome: "actionable_surface_observed" as const,
      consentSurfaceObserved: true,
      actionableControlObserved: true
    };
  }

  const ambiguousVisibleConsentControlCandidate =
    hasAmbiguousVisibleConsentControlCandidate(geometryEvidence);
  if (ambiguousVisibleConsentControlCandidate) {
    return {
      ...inspection,
      outcome: "indeterminate_limited_coverage" as const,
      coverageStatus: "limited" as const,
      inspectionCompleted: false,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      limitationKeys: uniqueStrings([
        ...inspection.limitationKeys,
        "consent_control_geometry_visible_candidate_layer_ambiguous"
      ])
    };
  }

  const geometryResolvedLimitationKeys = new Set([
    "consent_ui_capture_timed_out",
    "cmp_runtime_without_actionable_surface",
    "consent_surface_inspection_observation_incomplete",
    "consent_surface_inspection_settled_inventory_missing"
  ]);
  const inspectionAlreadyComplete =
    inspection.inspectionCompleted &&
    inspection.coverageStatus === "complete";
  const geometryResolvesEveryLimitation =
    inspection.limitationKeys.length > 0 &&
    inspection.limitationKeys.every((key) => geometryResolvedLimitationKeys.has(key));
  if (!inspectionAlreadyComplete && !geometryResolvesEveryLimitation) {
    return {
      ...inspection,
      outcome: "indeterminate_limited_coverage" as const,
      consentSurfaceObserved: false,
      actionableControlObserved: false
    };
  }

  return {
    ...inspection,
    outcome: "no_surface_observed_complete_coverage" as const,
    coverageStatus: "complete" as const,
    inspectionCompleted: true,
    inspectedPreInteraction: true,
    consentSurfaceObserved: false,
    actionableControlObserved: false,
    evidenceSources: uniqueStrings([...inspection.evidenceSources, "geometry"]),
    limitationKeys: inspection.limitationKeys.filter((key) => !geometryResolvedLimitationKeys.has(key))
  };
}

function hasRetainedFirstLayerConsentControlInventory(choices: ReturnType<typeof summarizeFirstLayerConsentChoices>) {
  if (!choices) {
    return false;
  }
  return (
    choices.layerInspected === "first_layer" &&
    (
      choices.actionableControlInventoryRetained === true ||
      choices.acceptControlObserved === true ||
      choices.rejectControlObserved === true ||
      choices.managePreferencesControlObserved === true ||
      choices.visibleChoiceLabels.length > 0
    )
  );
}

export function selectBoundedPreconsentRequestPurposeRows(
  rows: Array<Record<string, unknown>>,
  limit = 25
) {
  if (rows.length <= limit) {
    return rows;
  }
  const promotionGradeRows = rows.filter(isPromotionGradePreconsentRequestRow);
  const otherRows = rows.filter((row) => !isPromotionGradePreconsentRequestRow(row));
  return [...promotionGradeRows, ...otherRows]
    .slice(0, limit)
    .sort((left, right) => {
      const leftTs = typeof left.tsMs === "number" ? left.tsMs : Number.POSITIVE_INFINITY;
      const rightTs = typeof right.tsMs === "number" ? right.tsMs : Number.POSITIVE_INFINITY;
      return leftTs - rightTs;
    });
}

export function firstPromotionGradePreconsentRequestMs(rows: Array<Record<string, unknown>>) {
  return firstNumber(
    ...rows
      .filter(isPromotionGradePreconsentRequestRow)
      .map((row) => row.tsMs)
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
      .sort((left, right) => left - right)
  );
}

/** Cookie carriage is not proof that the request destination is Google Analytics. */
export function hasRequestLocalGoogleAnalyticsAnchor(url: string | null, collectionEndpointObserved: boolean) {
  if (!url) return false;
  if (resolveVendorObservations([{ type: "request", url }]).some(row => row.product === "Google Analytics")) return true;
  try {
    return collectionEndpointObserved && ["/g/collect", "/collect", "/j/collect"].includes(new URL(url).pathname);
  } catch { return false; }
}

export function classifyRetainedRequestActivity(input: {
  category: string;
  collectionEndpointObserved: boolean;
  regulatoryRelevance?: string[];
  resourceType?: string | null;
  url?: string | null;
}) {
  const relevance = (input.regulatoryRelevance ?? []).join(" ").toLowerCase();
  const url = input.url ?? "";
  const hostname = hostnameFromUrl(url);
  const canonicalVendorEndpointObserved = Boolean(
    inferDirectEndpointVendorFromUrl(url) &&
    /^(?:beacon|fetch|xhr)$/i.test(input.resourceType ?? "")
  );
  const collectionEndpointObserved = input.collectionEndpointObserved || canonicalVendorEndpointObserved;
  if (
    isCanonicalIdSyncEndpoint(hostname) ||
    /identifier_sync|identity_resolution|cookie_sync/.test(relevance) ||
    /(?:^|\/)(?:(?:user|id|cookie)[_-]?sync|sync(?:\.gif)?|setuid|getuid)(?:[/?#]|$)/i.test(url)
  ) {
    return "identifier_synchronization";
  }
  if (collectionEndpointObserved && /advertising|adtech|retargeting|marketing/i.test(input.category)) {
    return "ad_request";
  }
  if (collectionEndpointObserved) {
    return "tracker_beacon";
  }
  return "library";
}

export function retainedRequestEssentiality(
  classification: ReturnType<typeof classifyRetainedRequestActivity>
) {
  return classification === "library" ? "unknown" as const : "non_essential" as const;
}

function retainedRequestPathSample(value: string | null | undefined) {
  if (!value) return null;
  try {
    return sanitizeEvidenceRequestPath(new URL(value).pathname).slice(0, 240);
  } catch {
    return null;
  }
}

function retainedRequestUrlSample(value: string | null | undefined) {
  return sanitizeEvidenceRequestUrl(value)?.slice(0,640) ?? null;
}

const LOCAL_V2_HARD_NO_GO_TEXT_PATTERN =
  /access to this site has been denied|access denied|forbidden|http\s*403|403\s*-\s*forbidden|unable to give you access to (?:our|this) site|unable to access (?:www\.)?[a-z0-9.-]+|security issue was automatically identified|security service to protect itself from online attacks|request blocked|bot protection|you(?:'|’)?ve been blocked|you have been blocked|cloudflare ray id|vercel security checkpoint|vercel sicherheitskontrollpunkt|checking your browser|wir überprüfen ihren browser|performing security verification|security check|protected by kasada|x-kpsdk|detected unusual behaviour[^.]{0,180}(?:bot|browser)|resembles that of a bot|verif(?:y|ies|ying)[^.]{0,120}not a bot|domain(?:s)? (?:is |are )?(?:for sale|may be for sale)|placeholder page|\bno company found\b|couldn['’]t find your company|missing (?:tenant|company|account) (?:slug|identifier)|(?:click|klicke)\s+(?:the|auf die)\s+(?:button|schaltfläche)\s+(?:below|unten)[^.]{0,140}(?:continue\s+(?:shopping|to proceed)|(?:mit dem )?einkauf\s+fortzufahren)/i;
const LOCAL_V2_CHALLENGE_NO_GO_TEXT_PATTERN = /(?:click|klicke)\s+(?:the|auf die)\s+(?:button|schaltfläche)\s+(?:below|unten)[^.]{0,140}(?:continue\s+(?:shopping|to proceed)|(?:mit dem )?einkauf\s+fortzufahren)/i;
const LOCAL_V2_VERCEL_SECURITY_CHALLENGE_PATTERN =
  /(?:^|\/)\.well-known\/vercel\/security\/|\/request-challenge(?:$|[?#])|challenge\.v2\.(?:min\.js|wasm)(?:$|[?#])|\/cdn-cgi\/challenge-platform\/|\/cdn-cgi\/challenge|challenges\.cloudflare\.com/i;
const LOCAL_V2_SCREENSHOT_PLACEHOLDER_PATTERN =
  /1x1 screenshot placeholder used|screenshot placeholder/i;
const LOCAL_V2_PAGE_CONTEXT_CLOSED_PATTERN =
  /page\/context closed|target page, context or browser has been closed|page\.screenshot: target page/i;

function boundedTextExcerpt(value: string | null | undefined) {
  return value ? value.replace(/\s+/g, " ").trim().slice(0, 240) : null;
}

// Only starting-page evidence can establish a fallback homepage denial. Keep
// the exact source index so later audits can distinguish a route from page text.
function findLocalV2NoGoEvidence(bundle: CanonicalEvidenceBundle) {
  for (const [source, items] of [
    ["domSnapshots", bundle.domSnapshots ?? []],
    ["consentUiObservations", bundle.consentUiObservations ?? []],
  ] as const) {
    for (const [index, item] of items.entries()) {
      if ("consentStateAtTime" in item && item.consentStateAtTime && item.consentStateAtTime !== "pre_consent") continue;
      const text = boundedTextExcerpt(item.textExcerpt);
      const shoppingInterstitial = source === "domSnapshots" && isAmazonShoppingInterstitial(item.textExcerpt);
      if (text && (shoppingInterstitial || LOCAL_V2_HARD_NO_GO_TEXT_PATTERN.test(text))) {
        return { text, shoppingInterstitial, ref: `CanonicalEvidenceBundle.json#${source}[${index}].textExcerpt` };
      }
    }
  }
  for (const [index, screenshot] of (bundle.screenshots ?? []).entries()) {
    if (screenshot.consentStateAtTime && screenshot.consentStateAtTime !== "pre_consent") continue;
    let url: URL;
    try { url = new URL(screenshot.url); } catch { continue; }
    if (!["https:", "http:"].includes(url.protocol)) continue;
    if (LOCAL_V2_HARD_NO_GO_TEXT_PATTERN.test(url.pathname)) {
      return { text: boundedTextExcerpt(url.origin + url.pathname)!, shoppingInterstitial: false, ref: `CanonicalEvidenceBundle.json#screenshots[${index}].url` };
    }
  }
  return null;
}

function collectLocalV2ModuleErrors(bundle: CanonicalEvidenceBundle) {
  return uniqueStrings((bundle.modulesRun ?? []).flatMap((moduleRun) => moduleRun.errors ?? []));
}

function getNetworkEventUrl(event: NonNullable<CanonicalEvidenceBundle["networkEvents"]>[number]) {
  return getString((event as { requestUrl?: unknown }).requestUrl) ?? getString(event.url);
}

function isLocalV2SecurityChallengeRequest(event: NonNullable<CanonicalEvidenceBundle["networkEvents"]>[number]) {
  const url = getNetworkEventUrl(event);
  return Boolean(url && LOCAL_V2_VERCEL_SECURITY_CHALLENGE_PATTERN.test(url));
}

function localV2VisualCapture(bundle: CanonicalEvidenceBundle) {
  const visualCapture = isRecord((bundle as { visualCapture?: unknown }).visualCapture)
    ? (bundle as { visualCapture?: Record<string, unknown> }).visualCapture
    : null;
  const status = getString(visualCapture?.status);
  const failureReason = getString(visualCapture?.failureReason);
  const captureMethod = getString(visualCapture?.captureMethod);
  const notes = Array.isArray(visualCapture?.notes)
    ? uniqueStrings(visualCapture.notes.map((note) => getString(note)).filter((note): note is string => Boolean(note)))
    : [];
  return {
    captureMethod,
    failureReason,
    notes,
    status
  };
}

const GEOMETRY_FALLBACK_PNG = "screenshot-pre-consent-geometry-proof.png";

/** Reuse an existing visual artifact on a verified local mirror. Only its
 * visual summary is repaired. The original evidence and other decisions stay intact. */
function withSameSessionScreenshotFallback(input: {
  bundle: CanonicalEvidenceBundle;
  manifest: Record<string, unknown>;
  localOutDir: string;
}): CanonicalEvidenceBundle {
  const { bundle, manifest, localOutDir } = input;
  const visual = localV2VisualCapture(bundle);
  if (manifest.scanId !== bundle.scanId ||
      !(visual.status === "placeholder" || visual.failureReason === "placeholder_used") ||
      (bundle.scan_no_go_assessment ?? bundle.scanNoGoAssessment)?.decision === "no_go") return bundle;

  const screenshot = bundle.screenshots?.find(shot =>
    shot.artifactId === "screenshot_pre_consent_geometry_proof" &&
    path.basename(shot.path) === GEOMETRY_FALLBACK_PNG &&
    shot.consentStateAtTime === "pre_consent" &&
    shot.retentionStatus === "available" && shot.displayStatus !== "withheld" &&
    (shot.captureMethod === "primary_viewport_fallback" || shot.captureMethod === "independent_visual_fallback_viewport") &&
    shot.documentIdentity?.source === "cdp_loader_id" && Boolean(shot.documentIdentity.token));
  if (!screenshot || isPreConsentErrorShellScreenshot(bundle, screenshot)) return bundle;

  const sameDocument = (item: { url: string; documentIdentity?: typeof screenshot.documentIdentity; consentStateAtTime: string }) =>
    item.consentStateAtTime === "pre_consent" && item.url === screenshot.url &&
    item.documentIdentity?.source === screenshot.documentIdentity?.source &&
    item.documentIdentity?.token === screenshot.documentIdentity?.token;
  const placeholder = bundle.screenshots.find(shot => shot.captureMethod === "primary_placeholder" && sameDocument(shot));
  if (!placeholder || placeholder.capturedAtMs >= screenshot.capturedAtMs ||
      !bundle.domSnapshots.some(sameDocument) ||
      getLocalV2FinalDocumentUrl(bundle) !== screenshot.url) return bundle;

  try {
    const target = new URL(bundle.normalizedUrl);
    const captured = new URL(screenshot.url);
    if (captured.protocol !== "https:" || captured.username || captured.password ||
        captured.port !== target.port || captured.hostname.replace(/^www\./, "") !== target.hostname.replace(/^www\./, "")) return bundle;
    const pointer = getLocalV2DagAuxiliaryArtifact(manifest, GEOMETRY_FALLBACK_PNG);
    if (!pointer || !pointer.sha256 || !/^[a-f0-9]{64}$/i.test(pointer.sha256) ||
        !pointer.uri.endsWith(`/${bundle.scanId}/auxiliary/${GEOMETRY_FALLBACK_PNG}`) ||
        pointer.sizeBytes === null || pointer.sizeBytes < 80_000 || pointer.sizeBytes > 4_000_000) return bundle;

    const file = path.join(localOutDir, GEOMETRY_FALLBACK_PNG);
    const stat = statSync(file);
    if (!stat.isFile() || stat.size !== pointer.sizeBytes) return bundle;
    const bytes = verifyLocalV2DagLambdaArtifactBody({
      body: readFileSync(file), expectedSha256: pointer.sha256, expectedSizeBytes: pointer.sizeBytes,
    });
    // The existing visual no-go review uses the same viewport size and encoded
    // density thresholds to reject blank or placeholder-sized PNGs.
    if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
        bytes.toString("ascii", 12, 16) !== "IHDR" ||
        bytes.subarray(-12).toString("hex") !== "0000000049454e44ae426082") return bundle;
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    if (width < 640 || height < 400 || bytes.length / (width * height) < 0.06) return bundle;

    return {
      ...bundle,
      screenshots: bundle.screenshots.map(shot => shot === screenshot ? { ...shot, path: file } : shot),
      visualCapture: {
        status: "available",
        captureMethod: screenshot.captureMethod,
        notes: ["Verified viewport image retained from the original pre-consent document."],
        artifactRefs: [{ artifactId: screenshot.artifactId, artifactType: "screenshot",
          path: file, sensitivity: "safe", redactionStatus: "not_needed", relatedEventIds: [] }],
      },
    };
  } catch {
    return bundle;
  }
}

function getProvidedLocalV2ScanNoGoAssessment(bundle: CanonicalEvidenceBundle) {
  const scanNoGoAssessment = bundle.scan_no_go_assessment ?? bundle.scanNoGoAssessment ?? null;
  const visualAccessReview = bundle.visual_access_review ?? bundle.visualAccessReview ?? null;
  if (scanNoGoAssessment?.decision !== "no_go" || visualAccessReview?.go_no_go !== "NO_GO") {
    return null;
  }
  const primaryReasonCode =
    scanNoGoAssessment.reasonCodes[0] ??
    visualAccessReview.reason_code ??
    "scan_no_go_assessment";
  const pageState = visualAccessReview.page_state;
  return {
    matchedText: visualAccessReview.short_explanation,
    pageState,
    primaryReasonCode,
    scanNoGoAssessment,
    visualAccessReview
  };
}

export function buildLocalV2ScanNoGoAssessment(input: {
  bundle: CanonicalEvidenceBundle;
  consentSurfaceLikelyPresent: boolean;
  finalUrl?: string | null;
  localOutDir?: string | null;
  runtimeActivityObserved: boolean;
  lowRuntimeActivity: boolean;
  requestedUrl?: string | null;
  sourceBundle?: { verificationStatus?: string; sha256?: string };
}) {
  const providedAssessment = input.bundle.scan_no_go_assessment ?? input.bundle.scanNoGoAssessment ?? null;
  const providedScanNoGo = getProvidedLocalV2ScanNoGoAssessment(input.bundle);
  if (providedScanNoGo) {
    return providedScanNoGo;
  }
  // Retained decisions are authoritative, including continue_with_diagnostics.
  // New capture rules must not reinterpret historical reports or their scores.
  if (providedAssessment) {
    return null;
  }

  // Consent may independently reach a destination after the runtime lane has
  // ended on a redirect notice. Only the verified, original runtime document
  // can establish this capture limitation; consent/policy text cannot supply it.
  const runtimeSnapshots = input.bundle.runtimeMetadataSnapshots ?? [];
  const runtimeSnapshot = [...runtimeSnapshots].sort((a, b) => b.capturedAtMs - a.capturedAtMs)[0];
  const runtimeVisit = assessRuntimeVisitSnapshot(input.bundle, runtimeSnapshots);
  const runtimePageState = classifyRuntimeErrorPage(runtimeSnapshot?.textExcerpt);
  if (input.sourceBundle?.verificationStatus === "verified" && /^[a-f0-9]{64}$/.test(input.sourceBundle.sha256 ?? "") &&
      runtimeVisit.status === "unavailable" && runtimeVisit.reasonCode === "runtime_error_page" &&
      (runtimePageState === "redirect_only_page" || runtimePageState === "captcha_or_challenge")) {
    const evidenceRef = "CanonicalEvidenceBundle.json#runtimeMetadataSnapshots";
    return {
      matchedText: runtimeSnapshot!.textExcerpt!,
      pageState: runtimePageState === "redirect_only_page" ? "blank_or_unusable" : "captcha_or_challenge",
      primaryReasonCode: runtimePageState,
      scanNoGoAssessment: {
        status: "available", version: "scan-no-go-assessment-v1", decision: "no_go", scanNoGoConfidence: 0.97,
        reasonCodes: [runtimePageState], corroboratorCodes: ["original_runtime_page_template"], contradictorCodes: [],
        supportingSignals: { runtimeRedirectNoticeOnly: runtimePageState === "redirect_only_page",
          runtimeChallengeShell: runtimePageState === "captcha_or_challenge", sourceHash: input.sourceBundle.sha256,
          sourceLane: "runtime_evidence", documentToken: runtimeSnapshot!.documentIdentity!.token },
        evidenceRefs: [evidenceRef],
      },
      visualAccessReview: null,
    };
  }

  const matchedEvidence = findLocalV2NoGoEvidence(input.bundle);
  const matchedText = matchedEvidence?.text;
  const isSecurityChallenge = Boolean(matchedText &&
    (matchedEvidence?.shoppingInterstitial || LOCAL_V2_CHALLENGE_NO_GO_TEXT_PATTERN.test(matchedText)));
  const matchedPlaceholderText = matchedText && /domain(?:s)? (?:is |are )?(?:for sale|may be for sale)|placeholder page/i.test(matchedText)
    ? matchedText
    : null;
  const matchedWrongSiteText = matchedText && /\bno company found\b|couldn['’]t find your company|missing (?:tenant|company|account) (?:slug|identifier)/i.test(matchedText)
    ? matchedText
    : null;
  const requestedRootDomain = registrableDomain(hostnameFromUrl(input.requestedUrl));
  const finalRootDomain = registrableDomain(hostnameFromUrl(input.finalUrl));
  const crossRegistrableDomainNavigation = Boolean(
    requestedRootDomain &&
    finalRootDomain &&
    requestedRootDomain !== finalRootDomain,
  );
  const crossDomainEvidenceText = crossRegistrableDomainNavigation
    ? `The scan landed on ${finalRootDomain} instead of the requested ${requestedRootDomain}.`
    : null;
  const moduleErrors = collectLocalV2ModuleErrors(input.bundle);
  const visualCapture = localV2VisualCapture(input.bundle);
  const screenshot = (input.bundle.screenshots ?? [])
    .filter(isPreConsentScreenshotArtifact)
    .sort((left, right) => preConsentScreenshotRank(left) - preConsentScreenshotRank(right))[0] ?? null;
  const representativeScreenshotIsPlaceholder = Boolean(
    screenshot && /placeholder/i.test(getString(screenshot.captureMethod) ?? "")
  );
  const screenshotPlaceholderUsed = visualCapture.status === "placeholder" ||
    visualCapture.failureReason === "placeholder_used" ||
    representativeScreenshotIsPlaceholder ||
    (visualCapture.status !== "available" &&
      moduleErrors.some((error) => LOCAL_V2_SCREENSHOT_PLACEHOLDER_PATTERN.test(error)));
  const pageContextClosed = moduleErrors.some((error) => LOCAL_V2_PAGE_CONTEXT_CLOSED_PATTERN.test(error));
  const visualCaptureFailed = screenshotPlaceholderUsed && (pageContextClosed || visualCapture.failureReason === "placeholder_used");
  const retainedVisualErrorShell = isLikelyRetainedVisualErrorShell({
    bundle: input.bundle,
    localOutDir: input.localOutDir,
    lowRuntimeActivity: input.lowRuntimeActivity,
    screenshot
  });
  if (!matchedText && !visualCaptureFailed && !retainedVisualErrorShell) {
    return null;
  }

  const primaryReasonCode = matchedPlaceholderText
    ? "parked_or_placeholder"
    : matchedWrongSiteText
      ? "wrong_site_or_soft_404"
      : matchedText
        ? isSecurityChallenge
          ? "captcha_or_challenge"
          : "access_denied_or_forbidden_page"
    : retainedVisualErrorShell
      ? "retained_visual_error_shell"
      : "visual_capture_failed_or_placeholder";
  const visualPageState = matchedPlaceholderText
    ? "parked_or_placeholder"
    : matchedWrongSiteText
      ? "wrong_site_or_soft_404"
      : matchedText
        ? isSecurityChallenge ? "captcha_or_challenge" : "access_blocked"
        : retainedVisualErrorShell ? "visual_error_shell" : "capture_failed";
  const evidenceText = matchedText ??
    crossDomainEvidenceText ??
    (retainedVisualErrorShell
      ? "The retained pre-consent screenshot appears to be a full-viewport visual error shell with negligible runtime evidence, not the normal public site."
      : pageContextClosed
        ? "The pre-consent runtime scanner retained only a 1x1 screenshot placeholder after page/context closure and screenshot capture failures."
        : "The pre-consent runtime scanner retained only a 1x1 screenshot placeholder after screenshot capture failures.");
  const evidenceRefs = [
    "scan_runtime_artifacts.scan_no_go_assessment",
    "scan_runtime_artifacts.visual_access_review",
    matchedEvidence?.ref,
    screenshot ? "scan_runtime_artifacts.visual_evidence_artifacts" : null
  ].filter((value): value is string => Boolean(value));
  const shortExplanation = matchedPlaceholderText
    ? `The retained initial-load evidence showed a parked or placeholder page instead of the normal public site: "${matchedPlaceholderText}"`
    : matchedWrongSiteText
      ? `The retained initial-load evidence showed an application error or wrong-site page instead of the normal public site: "${matchedWrongSiteText}"`
      : matchedText
    ? `The retained initial-load evidence showed a ${isSecurityChallenge ? "security challenge" : "access-denied or forbidden page"} instead of the normal public site: "${matchedText}"`
    : evidenceText;
  const visualAccessReview = {
    artifact_ref: screenshot ? "local_v2:screenshot_pre_consent" : null,
    confidence: 0.95,
    go_no_go: "NO_GO",
    key_visual_evidence: [evidenceText],
    page_state: visualPageState,
    reason_code: primaryReasonCode,
    short_explanation: shortExplanation,
    status: "available",
    version: "visual-access-review-v1"
  };
  const scanNoGoAssessment = {
    status: "available",
    version: "scan-no-go-assessment-v1",
    decision: "no_go",
    scanNoGoConfidence: 0.95,
    visualScreenshotNoGoConfidence: 0.95,
    reasonCodes: [primaryReasonCode, "scan_no_go_corroborated"],
    corroboratorCodes: [
      matchedText ? "access_block_text_observed" : null,
      crossRegistrableDomainNavigation ? "final_registrable_domain_differed" : null,
      visualCaptureFailed ? "visual_capture_failed" : null,
      screenshotPlaceholderUsed ? "screenshot_placeholder_used" : null,
      pageContextClosed ? "page_context_closed" : null,
      input.lowRuntimeActivity ? "low_runtime_activity" : null,
      input.runtimeActivityObserved && !input.lowRuntimeActivity ? "runtime_activity_observed_on_block_page" : null,
      screenshot ? "retained_visual_artifact_available" : null
    ].filter((value): value is string => Boolean(value)),
    contradictorCodes: [],
    supportingSignals: {
      challengeSignalsDetected: true,
      consentOrTrackerEvidenceObserved: input.consentSurfaceLikelyPresent,
      documentStatusBlocked: Boolean(matchedText),
      domContentLow: true,
      expectedOriginReached: !crossRegistrableDomainNavigation,
      firstPartyIdentityObserved: !crossRegistrableDomainNavigation,
      lowRuntimeActivity: input.lowRuntimeActivity,
      pageContextClosed,
      retainedVisualErrorShell,
      runtimeActivityObserved: input.runtimeActivityObserved,
      retainedVisualArtifactAvailable: Boolean(screenshot),
      screenshotPlaceholderUsed,
      visualCaptureFailed,
      visualCaptureFailureReason: visualCapture.failureReason,
      visualCaptureStatus: visualCapture.status,
      visualHardNoGoPageState: true,
      visualNoGo: true,
      visualPageState
    },
    evidenceRefs
  };

  return {
    matchedText: evidenceText,
    pageState: visualPageState,
    primaryReasonCode,
    scanNoGoAssessment,
    visualAccessReview
  };
}

export function buildLocalV2NoGoSnapshotFields(reasonCode: string, pageState: string) {
  const presentation = resolveScanNoGoPresentation(reasonCode, pageState);
  return {
    access_posture_class: "early_loss",
    block_page_classification: presentation.snapshotBlockPageClassification,
    blocked_flag: true,
    challenge_suspected: presentation.limitationKind === "scanner_access_limitation",
    coverage_level: "limited_none",
    homepage_fetch_status: presentation.snapshotHomepageFetchStatus,
    scan_outcome: presentation.snapshotScanOutcome,
    stop_reason_code: presentation.snapshotStopReasonCode,
    stop_reason_detail: presentation.snapshotStopReasonDetail,
    stop_reason_label: presentation.snapshotStopReasonLabel,
  } as const;
}

/** Shared retained-cookie projection used by materialization and read-only purpose replays. */
export function projectRetainedCookieObservations(
  cookieEvents: CanonicalEvidenceBundle["cookieEvents"],
  cookieSnapshots: CanonicalEvidenceBundle["cookieSnapshots"],
  findObservedVendor: (event: CanonicalEvidenceBundle["cookieEvents"][number]) =>
    Pick<ReturnType<typeof buildVendorEvidence>[number], "matchedHostnames" | "vendorName"> | null = () => null,
) {
  return cookieEvents.map((event) => {
    const matchedVendor = findObservedVendor(event);
    const snapshot = /^(?:browser_snapshot|periodic_cookie_snapshot|initial_cookie_snapshot)$/i.test(event.operation ?? "");
    const initialSnapshot = /^initial_cookie_snapshot$/i.test(event.operation ?? "") ||
      /^browser_snapshot$/i.test(event.operation ?? "") && minimumNumber(event.timestampMs) === null;
    const eventHost = hostnameFromUrl(event.url) ?? event.hostname ?? event.cookieDomain ?? null;
    const matchedVendorHostAligned = Boolean(matchedVendor && eventHost && matchedVendor.matchedHostnames.some((matchedHost) =>
      eventHost === matchedHost || eventHost.endsWith(`.${matchedHost}`) || matchedHost.endsWith(`.${eventHost}`)
    ));
    // Cookie purpose is a property of the retained cookie observation. A vendor
    // match can describe attribution, but it must not lend its broad category to
    // an otherwise unclassified cookie (for example, a session or WAF cookie on
    // an advertising-capable first-party domain).
    const category = event.cookiePurpose && event.cookiePurpose !== "unknown"
      ? event.cookiePurpose
      : "unknown";
    const essentiality = event.cookieEssentiality ?? "unknown";
    const initiatorUrl = event.setterScriptUrl ?? event.initiatorChain?.[0] ?? event.initiatorUrl ?? null;
    const initiatorDomain = hostnameFromUrl(initiatorUrl) ?? null;
    return {
      beforeConsent: event.consentStateAtTime === "pre_consent",
      category,
      cookieName: event.cookieName,
      cookieClassification: event.cookieClassification,
      cookiePath: event.cookiePath ?? "/",
      exactStorageIdentity: retainedCookieInventoryIdentity(event, cookieSnapshots),
      partitionKey: event.partitionKey,
      partitionContext: "unpartitioned_or_unknown",
      evidenceRefs: [event.eventId],
      domain: (event.cookieDomain ?? event.hostname)?.replace(/^\.+/, ""),
      expiresAt: event.expires ?? null,
      firstObservedAtMs: event.timestampMs,
      initiatorChain: event.initiatorChain ?? [],
      initiatorDomain,
      initiatorUrl,
      initiatorVendor: snapshot || !matchedVendorHostAligned ? null : matchedVendor?.vendorName ?? null,
      lifespanSeconds: event.lifespanSeconds ?? null,
      lifespanSource: event.lifespanSource ?? null,
      description: event.description ?? null,
      dataTypes: event.dataTypes ?? [],
      essentiality,
      essentialityConfidence: event.cookieEssentialityConfidence ?? null,
      essentialityReasonCodes: event.cookieEssentialityReasonCodes ?? [],
      essentialitySource: essentiality === "unknown" ? "unknown" : "canonical_registry",
      nonEssential: essentiality === "non_essential",
      party: event.cookieParty ?? (event.thirdParty ? "third_party" : "first_party"),
      setByThirdPartyScript: event.setByThirdPartyScript === true,
      set_by_third_party_script: event.setByThirdPartyScript === true,
      setterScriptUrl: event.setterScriptUrl ?? null,
      setAtMs: snapshot ? null : event.timestampMs,
      setMethod: event.operation ?? "cookie_event",
      thirdParty: event.thirdParty === true || event.cookieParty === "third_party",
      timestampMs: event.timestampMs,
      timingEvidence: snapshot
        ? initialSnapshot ? "initial_cookie_snapshot" : "periodic_cookie_snapshot"
        : event.consentStateAtTime === "pre_consent" ? "before_consent_cookie_write" : "observed_cookie_write"
    };
  });
}

/** Canonical materialization from an already verified retained bundle/text
 * context. Callers own original-byte verification; no publication or model call. */
export function buildMaterializedLocalV2Detail(
  scanRecord: ScanDetailResponse,
  bundle: CanonicalEvidenceBundle,
  options: {
    auditComparison?: AuditComparisonDelivery | null;
    consentControlGeometryEvidence?: Record<string, unknown> | null;
    gdprTransparencyEvidenceProfile?: GdprTransparencyProductionEvidenceProfile | string | null;
    localOutDir?: string | null;
    /** Already checksum-verified by the retained local artifact reader. */
    retainedScreenshotManifest?: Record<string, unknown> | null;
    policyTextEvidenceContext?: PolicyTextEvidenceContext;
    verifiedNoticeManifest?: Record<string, unknown>;
    scanArtifactUri?: string | null;
    gdprNoticeOmissionReview?: unknown;
    /** Local retained-evidence evaluation only; no production caller enables it. */
    onCaliforniaRestrictionShadow?: (result: import("@certscore/contracts").CaliforniaRestrictionShadow) => void;
  } = {}
): ScanDetailResponse {
  if (options.localOutDir && options.retainedScreenshotManifest &&
      options.policyTextEvidenceContext?.scanId === bundle.scanId &&
      options.policyTextEvidenceContext.sourceBundle.verificationStatus === "verified" &&
      bundle.scanId === scanRecord.scan.id) {
    bundle = withSameSessionScreenshotFallback({
      bundle, manifest: options.retainedScreenshotManifest, localOutDir: options.localOutDir,
    });
  }
  const requestedHost = scanRecord.scan.domainHostname ?? hostnameFromUrl(bundle.normalizedUrl ?? bundle.url);
  const finalDocumentUrl = getLocalV2FinalDocumentUrl(bundle);
  const requestedDocumentUrl = safeLocalV2DocumentUrl(
    bundle.normalizedUrl,
    bundle.url,
    requestedHost ? `https://${requestedHost}/` : null
  );
  const canonicalDocumentUrl = safeLocalV2DocumentUrl(
    finalDocumentUrl &&
      !isAuxiliaryNavigationContextUrl(finalDocumentUrl)
      ? finalDocumentUrl
      : null,
    requestedDocumentUrl,
    requestedHost ? `https://${requestedHost}/` : null
  );
  const documentHost = hostnameFromUrl(canonicalDocumentUrl) ?? requestedHost;
  const rootDomain = registrableDomain(documentHost);
  const networkEvents = (bundle.networkEvents ?? []).filter((event) =>
    isPrimaryAssessmentRuntimeEvent(event, canonicalDocumentUrl)
  );
  const networkResponseEvents = (bundle.networkResponseEvents ?? []).filter((event) =>
    isPrimaryAssessmentRuntimeEvent(event, canonicalDocumentUrl)
  );
  const cookieEvents = (bundle.cookieEvents ?? []).filter((event) =>
    isPrimaryAssessmentRuntimeEvent(event, canonicalDocumentUrl)
  );
  const allVendorRows = buildVendorEvidence(bundle);
  const vendorRows = allVendorRows.filter((vendor) => vendor.vendorCategory !== "cmp");
  const preconsentRuntimeRequests = networkEvents.filter((event) =>
    event.consentStateAtTime === "pre_consent"
  );
  const thirdPartyRequests = networkEvents.filter((event) =>
    isThirdPartyRuntimeEventForDocument(event, canonicalDocumentUrl)
  );
  const thirdPartyDomains = uniqueStrings(thirdPartyRequests.map((event) => event.hostname ?? hostnameFromUrl(event.url)));
  const preconsentRequests = thirdPartyRequests.filter((event) => event.consentStateAtTime === "pre_consent");
  const preconsentCookies = cookieEvents.filter((event) => event.consentStateAtTime === "pre_consent");
  const cookieNames = uniqueStrings(cookieEvents.map((event) => cookieName(event)));
  const preconsentCookieNames = uniqueStrings(preconsentCookies.map((event) => cookieName(event)));
  const cookieIdentityCount = countCanonicalCookieObservations(cookieEvents);
  const preconsentCookieIdentityCount = countCanonicalCookieObservations(preconsentCookies);
  const cookieEvidenceCounts = summarizeRuntimeCookieEvidenceCounts(cookieEvents);
  const initialSnapshotCookieEvents = cookieEvents.filter((event) =>
    /^initial_cookie_snapshot$/i.test(event.operation ?? "") ||
    /^browser_snapshot$/i.test(event.operation ?? "") && minimumNumber(event.timestampMs) === null
  );
  const iframeEvents = sanitizeIframeEvents(bundle, rootDomain);
  const preconsentIframeEvents = iframeEvents.filter((event) => event.preConsent);
  const cmp = bundle.cmpRuntimeObservations?.[0] ?? null;
  const geometryCmpName = consentGeometryCmpName(options.consentControlGeometryEvidence);
  const cmpVendorName = firstString(cmp?.product, cmp?.vendor, cmp?.entity, geometryCmpName);
  const cmpSignalLabels = uniqueStrings((cmp?.signals ?? []).map((signal) =>
    firstString(signal.matchedValueRedacted, signal.matchedField, signal.signalType)
  ).concat(geometryCmpName));
  const firstLayerConsentChoices = summarizeFirstLayerConsentChoices(bundle, options.consentControlGeometryEvidence);
  const firstLayerConsentControlInventoryRetained = hasRetainedFirstLayerConsentControlInventory(firstLayerConsentChoices);
  const retainedConsentSurfaceObservations = (bundle.consentUiObservations ?? []).filter(
    (observation) => observation.likelyPresent
  );
  const firstConsentSurfaceVisibleMs = firstNumber(
    ...retainedConsentSurfaceObservations
      .map((observation) => observation.observedAtMs)
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
      .sort((left, right) => left - right)
  );
  const consentSurfaceLikelyPresent = Boolean(
    bundle.derivedRuntimeSignals?.consentBannerLikelyPresent === true ||
    firstLayerConsentControlInventoryRetained ||
    retainedConsentSurfaceObservations.length > 0
  );
  const runtimeCoverageStatus = bundle.runtimeCoverage?.coverageStatus ?? null;
  const runtimeLimitationKeys = bundle.runtimeCoverage?.limitationKeys ?? [];
  const runtimeObservationCounts = bundle.runtimeCoverage?.observationCounts;
  const preConsentRuntimeFailed = runtimeLimitationKeys.includes("pre_consent_runtime_failed");
  const meaningfulRuntimeSignalsRetained =
    (runtimeObservationCounts?.thirdPartyRequests ?? 0) > 0 ||
    (runtimeObservationCounts?.cookiesBeforeConsent ?? 0) > 0 ||
    preconsentCookies.length > 0 ||
    (runtimeObservationCounts?.normalizedVendors ?? 0) > 0 ||
    (runtimeCoverageStatus === null && (preconsentRequests.length > 0 || vendorRows.length > 0));
  const visualCapture = localV2VisualCapture(bundle);
  const retainedPreConsentScreenshot = (bundle.screenshots ?? []).some(isPreConsentScreenshotArtifact);
  const preConsentRuntimeReliable = !preConsentRuntimeFailed || retainedPreConsentScreenshot || visualCapture.status === "available";
  const runtimeCountsRetained =
    !preConsentRuntimeFailed &&
    preConsentRuntimeReliable &&
    (runtimeCoverageStatus === "usable" || meaningfulRuntimeSignalsRetained);
  const successfulResponseObserved = networkResponseEvents.some((event) =>
    typeof event.status === "number" && event.status >= 200 && event.status < 400
  );
  const substantiveDomObserved = (bundle.domSnapshots ?? []).some((snapshot) =>
    (getString(snapshot.textExcerpt)?.replace(/\s+/g, " ").trim().length ?? 0) >= 80
  );
  const meaningfulDocumentEvidenceObserved = successfulResponseObserved || substantiveDomObserved;
  const runtimeActivityObserved =
    meaningfulDocumentEvidenceObserved ||
    preconsentCookies.length > 0 ||
    vendorRows.length > 0 ||
    thirdPartyRequests.length > 0 ||
    cookieEvents.length > 0;
  const lowRuntimeActivity =
    !meaningfulDocumentEvidenceObserved &&
    thirdPartyRequests.length === 0 &&
    vendorRows.length === 0 &&
    cookieEvents.every((event) => event.thirdParty !== true && event.cookieParty !== "third_party");
  const localV2NoGo = buildLocalV2ScanNoGoAssessment({
    bundle,
    consentSurfaceLikelyPresent,
    finalUrl: canonicalDocumentUrl,
    localOutDir: options.localOutDir,
    runtimeActivityObserved,
    lowRuntimeActivity,
    requestedUrl: requestedDocumentUrl,
    sourceBundle: bundle.scanId === scanRecord.scan.id ? options.policyTextEvidenceContext?.sourceBundle : undefined,
  });
  const providedScanNoGoAssessment = bundle.scan_no_go_assessment ?? bundle.scanNoGoAssessment ?? null;
  const providedVisualAccessReview = bundle.visual_access_review ?? bundle.visualAccessReview ?? null;
  const scanEvidenceLaneAssessment = bundle.scan_evidence_lane_assessment ?? bundle.scanEvidenceLaneAssessment ?? null;
  const policyOnlyPartial = Boolean(
    localV2NoGo && scanEvidenceLaneAssessment?.outcome === "partial_with_diagnostics"
  );
  const visualCaptureUnavailable = !localV2NoGo &&
    (visualCapture.status === "failed" || visualCapture.status === "unavailable") &&
    (bundle.screenshots ?? []).length === 0;
  const effectiveRuntimeCoverageStatus = localV2NoGo ? "limited_none" : runtimeCoverageStatus;
  const effectiveRuntimeCountsRetained = localV2NoGo ? false : runtimeCountsRetained;
  const effectiveRuntimeLimitationKeys = localV2NoGo
    ? uniqueStrings([...runtimeLimitationKeys, localV2NoGo.primaryReasonCode])
    : visualCaptureUnavailable || !preConsentRuntimeReliable
      ? uniqueStrings([...runtimeLimitationKeys, "visual_capture_unavailable"])
      : runtimeLimitationKeys;
  const consentRuntimeEvidenceReportable = !localV2NoGo && preConsentRuntimeReliable;
  const runtimeEvidenceReportable = !localV2NoGo && effectiveRuntimeCountsRetained;
  const consentSurfaceInspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    options.consentControlGeometryEvidence,
    deriveLaneOwnedConsentSurfaceInspection(bundle, options.consentControlGeometryEvidence, {
      cmpRuntimeObservations: bundle.cmpRuntimeObservations,
      consentUiObservations: bundle.consentUiObservations,
      domSnapshots: bundle.domSnapshots,
      modulesRun: bundle.modulesRun,
      runtimeCoverage: bundle.runtimeCoverage
        ? {
            ...bundle.runtimeCoverage,
            coverageStatus: effectiveRuntimeCoverageStatus ?? bundle.runtimeCoverage.coverageStatus,
            limitationKeys: effectiveRuntimeLimitationKeys,
          }
        : undefined,
      scanNoGoDecision: providedScanNoGoAssessment?.decision,
      screenshots: bundle.screenshots,
      visualCapture: bundle.visualCapture,
    })
  );
  const primaryAssessmentEventIds = new Set([
    ...networkEvents.map((event) => event.eventId),
    ...cookieEvents.map((event) => event.eventId),
  ]);
  const primaryAssessmentHosts = new Set(uniqueStrings([
    ...networkEvents.map((event) => event.hostname ?? hostnameFromUrl(event.url)),
    ...cookieEvents.map((event) => event.hostname ?? event.cookieDomain),
  ]));
  const vendorRowsForPrimaryContext = (rows: typeof vendorRows) => rows.filter((vendor) => {
    if ([...vendor.matchedEventIds].some((eventId) => primaryAssessmentEventIds.has(eventId))) return true;
    if (vendor.matchedEventIds.size > 0) return false;
    if (!vendor.scriptHost) return true;
    return [...primaryAssessmentHosts].some((host) =>
      host === vendor.scriptHost || host.endsWith(`.${vendor.scriptHost}`) || vendor.scriptHost?.endsWith(`.${host}`)
    );
  });
  const vendorEvidenceReportable = runtimeEvidenceReportable ||
    (!localV2NoGo && preConsentRuntimeReliable && runtimeCoverageStatus === null && meaningfulRuntimeSignalsRetained);
  const reportableVendorRows = vendorEvidenceReportable ? vendorRowsForPrimaryContext(vendorRows) : [];
  const inventoryVendorRows = vendorEvidenceReportable ? vendorRowsForPrimaryContext(allVendorRows) : [];
  const advertisingVendors = vendorRowsForAdvertisingInfrastructure(reportableVendorRows);
  const retargetingBehavioralAdvertisingVendors = vendorRowsForBehavioralAdvertising(reportableVendorRows);
  const advertisingRetargetingVendors = uniqueVendorRows([
    ...advertisingVendors,
    ...retargetingBehavioralAdvertisingVendors,
    ...vendorRowsForCategories(reportableVendorRows, ["adtech", "marketing"])
  ]);
  const analyticsVendors = vendorRowsForCategories(reportableVendorRows, ["analytics", "measurement"]);
  const retainedFirstLayerConsentChoices = firstLayerConsentChoices ?? {
    acceptControlObserved: false,
    acceptLabels: [],
    actionableControlInventoryRetained: false,
    capturedBeforeInteraction: true,
    defaultTogglePurposeLabels: [],
    defaultToggleStatesObserved: null,
    layerInspected: "unknown",
    managePreferencesControlObserved: false,
    nonEssentialDefaultsOff: null,
    preferenceLabels: [],
    precheckedOptionalPurposeCount: 0,
    precheckedOptionalPurposeLabels: [],
    rejectControlObserved: false,
    rejectLabels: [],
    visibleChoiceLabels: []
  };
  const completeFirstLayerConsentChoices = {
    ...retainedFirstLayerConsentChoices,
    postClickEnforcementTested: false,
    controlInventoryComplete:
      consentSurfaceInspection.inspectionCompleted === true &&
      retainedFirstLayerConsentChoices.layerInspected === "first_layer" &&
      retainedFirstLayerConsentChoices.actionableControlInventoryRetained === true,
    screenshotRefs: (bundle.screenshots ?? [])
      .filter(isPreConsentScreenshotArtifact)
      .slice(0, 6)
      .map((screenshot) => ({
        capturedAtMs: screenshot.capturedAtMs,
        id: localV2VisualEvidenceArtifactId(screenshot),
        url: safeLocalV2DocumentUrl(screenshot.url, canonicalDocumentUrl)
      }))
  };
  const consentControlAssessment: ConsentControlAssessment = deriveMaterializedConsentControlAssessment({
    bundle,
    consentControlGeometryEvidence: options.consentControlGeometryEvidence,
    consentSurfaceInspection,
    finalUrl: canonicalDocumentUrl,
    noGo: isMaterializedScanNoGo({
      derivedNoGo: Boolean(localV2NoGo),
      scanNoGoAssessment: providedScanNoGoAssessment,
      visualAccessReview: providedVisualAccessReview,
    }),
    noGoReasonCodes: uniqueStrings([
      ...(localV2NoGo?.scanNoGoAssessment.reasonCodes ?? []),
      ...(providedScanNoGoAssessment?.reasonCodes ?? []),
    ]),
    requestedUrl: requestedDocumentUrl,
    scanId: scanRecord.scan.id,
  });
  const policySurfaces = dedupePolicySurfaces(
    bundle.policySurfaceObservations ?? [],
    canonicalDocumentUrl
  );
  const gdprTransparencyEvidenceProfile = normalizeGdprTransparencyProductionEvidenceProfile(
    options.gdprTransparencyEvidenceProfile
  );
  const policySurfaceInspection = bundle.policySurfaceInspection ?? derivePolicySurfaceInspectionOutcome({
    modulesRun: bundle.modulesRun,
    policySurfaceObservations: bundle.policySurfaceObservations,
  });
  const policySurfaceSummary = summarizePolicySurfaces(policySurfaces, rootDomain, {
    discoveredPolicySurfaces: bundle.policySurfaceObservations ?? [],
    gdprTransparencyEvidenceProfile,
    homepageNoGo: Boolean(localV2NoGo),
    policyTextEvidenceContext: options.policyTextEvidenceContext,
    policyEvidenceLaneStatus: bundle.modulesRun
      .filter((moduleRun) => /policySurfaceScanner/i.test(moduleRun.moduleName))
      .some((moduleRun) => moduleRun.status !== "completed")
        ? "degraded"
        : "complete",
    primaryLanguage: getLocalV2PrimaryLanguage(bundle),
    privacyPolicyObserved: policySurfaceInspection.privacyPolicyObserved,
    scanStartedAt: bundle.startedAt,
    targetUrl: canonicalDocumentUrl,
  });
  const policyTextProjection = policySurfaceSummary.policyTextEvidenceProjection;
  const selectedPolicyIds = new Set(policyTextProjection.documents.map(document => document.observationId));
  const californiaPolicySurfaces = policySurfaces.filter(row => selectedPolicyIds.has(row.surface.observationId) ||
    ["california_notice","notice_at_collection"].includes(row.surface.surfaceType));
  const californiaPolicyProjection = buildPolicyTextEvidenceProjection(californiaPolicySurfaces,options.policyTextEvidenceContext);
  const positiveOptOutPolicyEvidence=buildPositiveOptOutPolicyEvidence(bundle,canonicalDocumentUrl,options.policyTextEvidenceContext);
  // Inventory coverage and score availability are independent. A verified
  // usable starting-page visit does not need a tracker/cookie observation to
  // carry the existing v10 score basis through the canonical assessment.
  const verifiedRuntimeScoreBasis = !preConsentRuntimeFailed && canonicalDocumentUrl &&
    bundle.policySurfaceInspection?.californiaReviewPolicy === "california-privacy-review.v10"
      ? projectCaliforniaObservedScoreBasis(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl)
      : undefined;
  const californiaPrivacyReview = !localV2NoGo && (runtimeEvidenceReportable || verifiedRuntimeScoreBasis) && !consentControlAssessment.scan.noGo
    ? projectCaliforniaPrivacyReview(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl, {
      projection:californiaPolicyProjection,
      texts:californiaPolicySurfaces.slice(0,8).flatMap(row => {
        const retained = resolvePolicySurfaceTextEvidence(row.surface,options.policyTextEvidenceContext);
        return retained?.verificationStatus === "verified" && retained.text ? [{observationId:row.surface.observationId,text:retained.text}] : [];
      }),
    },positiveOptOutPolicyEvidence,{onRestrictionShadow: options.onCaliforniaRestrictionShadow}) : null;
  if (californiaPrivacyReview && consentControlAssessment.artifactVersion === "2.2") consentControlAssessment.californiaPrivacyReview = californiaPrivacyReview;
  const policyTextProjectionDocuments = policyTextProjection.documents;
  console.warn(JSON.stringify({
    event: "app.scan_detail.policy_text_projection",
    scanId: scanRecord.scan.id,
    sourceBundleVerificationStatus: policyTextProjection.sourceBundle.verificationStatus,
    projectionStatus: policyTextProjection.projectionStatus,
    policyDocumentCount: policyTextProjectionDocuments.length,
    verifiedPolicyDocumentCount: policyTextProjectionDocuments.filter((document) =>
      document.artifactVerificationStatus === "verified"
    ).length,
    completePolicyDocumentCount: policyTextProjectionDocuments.filter((document) =>
      document.extractionStatus === "complete"
    ).length,
    unavailablePolicyDocumentCount: policyTextProjectionDocuments.filter((document) =>
      document.extractionStatus === "unavailable"
    ).length,
    pdfPolicyDocumentCount: policyTextProjectionDocuments.filter((document) =>
      document.documentFormat === "pdf"
    ).length,
    failedPdfPolicyDocumentCount: policyTextProjectionDocuments.filter((document) =>
      document.documentFormat === "pdf" && document.extractionStatus !== "complete"
    ).length,
    limitationKeys: policyTextProjection.limitationKeys,
  }));
  const verifiedPolicySurfaces = policySurfaces.filter((row) =>
    row.surface.surfaceType !== "privacy_policy" || isEvaluatedPrivacyPolicySurface(row.surface)
  );
  const targetRelevantVerifiedPolicySurfaces = verifiedPolicySurfaces.filter((row) =>
    row.surface.surfaceType !== "privacy_policy" ||
    !isGenericThirdPartyPrivacySurface(row, rootDomain, { homepageNoGo: Boolean(localV2NoGo) })
  );
  const collectionSurfaceSummary = summarizeCollectionSurfaces(bundle);
  const collectionSurfaceAssessment = deriveCollectionSurfaceAssessment({
    bundle,
    canonicalDocumentUrl,
    scanId: scanRecord.scan.id,
  });
  const transportSecuritySummary = summarizeTransportSecurity(bundle);
  const privacySurface = targetRelevantVerifiedPolicySurfaces.find((row) => row.surface.surfaceType === "privacy_policy");
  const termsSurface = verifiedPolicySurfaces.find((row) => row.surface.surfaceType === "terms" ||
    row.surface.classifierReasonCodes?.includes("variant_combined_privacy_terms_surface"));
  const cookieSurface = verifiedPolicySurfaces.find((row) =>
    (row.surface.surfaceType === "cookie_policy" && hasReportableCookieDocument(row.surface)) ||
    row.surface.surfaceType === "cookie_settings"
  );
  const findObservedVendor = (
    event: (typeof networkEvents)[number] | (typeof cookieEvents)[number],
    candidates = reportableVendorRows,
  ) =>
    // Resolver matches are event-bound. A cookie on the document's hostname
    // must not classify unrelated navigation, stylesheet, or script requests.
    candidates.find((vendor) => vendor.matchedEventIds.has(event.eventId) &&
      (vendor.vendorName !== "Google Analytics" || "cookieName" in event ||
        hasRequestLocalGoogleAnalyticsAnchor(requestUrl(event as (typeof networkEvents)[number]),
          "collectionEndpointObserved" in event && event.collectionEndpointObserved === true))) ?? null;
  const thirdPartyRequestCount = countCanonicalNetworkEvents(thirdPartyRequests);
  // Customer-facing cookie totals use canonical domain + path + name identity.
  // Raw Set-Cookie and browser-snapshot events remain available as evidence.
  const cookiesBeforeConsentCount = preconsentCookieIdentityCount;
  const vendorCategoryCounts = reportableVendorRows.reduce<Record<string, number>>((counts, vendor) => {
    counts[vendor.vendorCategory] = (counts[vendor.vendorCategory] ?? 0) + 1;
    return counts;
  }, {});
  const responseEventsByRequestId = new Map<string, typeof networkResponseEvents>();
  for (const responseEvent of networkResponseEvents) {
    if (!responseEvent.requestId) continue;
    const existing = responseEventsByRequestId.get(responseEvent.requestId) ?? [];
    existing.push(responseEvent);
    responseEventsByRequestId.set(responseEvent.requestId, existing);
  }
  // Tracking eligibility is purpose- and evidence-based, not party-based. Keep
  // third-party request metrics separate, but classify concrete same-site
  // analytics collection events as well. A same-site library/bootstrap request
  // remains `library` and therefore cannot pass the promotion-grade contract.
  const requestPurposeRows = (preconsentRuntimeRequests
    .map((event) => {
      const matchedVendor = findObservedVendor(event);
      const url = requestUrl(event);
      const hostname = event.hostname ?? hostnameFromUrl(url);
      const relationships = hostname ? retainedRequestRelationships(hostname, rootDomain) : null;
      const classification = matchedVendor && url
        ? classifyRetainedRequestActivity({
            category: matchedVendor.vendorCategory,
            collectionEndpointObserved: event.collectionEndpointObserved === true,
            regulatoryRelevance: matchedVendor.regulatoryRelevance,
            resourceType: event.resourceType,
            url
          })
        : "library";
      const correlatedResponses = responseEventsByRequestId.get(event.requestId) ?? [];
      const responseCookieNamesSet = uniqueStrings(correlatedResponses.flatMap((response) => response.cookieNamesSet ?? [])).slice(0, 24);
      const googleConsentMode = projectGoogleConsentModeRequest(event);
      return matchedVendor && url && hostname
        ? {
            category: matchedVendor.vendorCategory,
            classification,
            ...(googleConsentMode ? { googleConsentMode, requestId: event.requestId, eventId: event.eventId } : {}),
            classificationBasis: "local_v2_dag_runtime_vendor_observation",
            collectionEndpointObserved: event.collectionEndpointObserved === true,
            collectionEndpointType: matchedVendor.collectionEndpointType,
            confidence: matchedVendor.confidence,
            essentiality: retainedRequestEssentiality(classification),
            essentialityReasonCodes: classification === "library"
              ? ["vendor_library_request_without_collection_proof"]
              : [`retained_request_classification:${classification}`],
            method: event.method,
            pathSample: retainedRequestPathSample(url),
            cookieHeaderPresent: event.cookieHeaderPresent === true || event.requestHeaders?.cookieHeaderPresent === true,
            cookieNamesSent: uniqueStrings([
              ...(event.cookieNamesSent ?? []),
              ...(event.requestHeaders?.cookieNames ?? [])
            ]).slice(0, 24),
            identifierLikeParametersObserved: event.hasIdentifierLikeParameters === true,
            identifierParameterNames: (event.identifierParamNames ?? []).slice(0, 24),
            initiatorUrl: retainedRequestUrlSample(event.responsibleScriptUrl ?? event.iframeAttributionUrl),
            directVsInferred: event.directVsInferred,
            evidenceRefs: uniqueStrings([
              event.eventId,
              ...(event.evidenceRefs ?? []).map((ref) => ref.artifactId),
              ...(event.relatedEvidenceRefs ?? []).map((ref) => ref.artifactId)
            ]).slice(0, 24),
            firstPartyOrThirdParty: sameSite(hostname, rootDomain) ? "first_party" : "third_party",
            siteRelationship: relationships?.siteRelationship ?? "unknown",
            entityRelationship: relationships?.entityRelationship ?? "unknown",
            relationshipBasis: relationships?.relationshipBasis ?? "entity_registry_incomplete",
            hostname,
            initiatorType: event.initiatorType ?? event.resourceType,
            matchedSignatureId: matchedVendor.matchedSignatureId,
            pageUrl: safeLocalV2DocumentUrl(event.documentUrl, event.topLevelUrl, canonicalDocumentUrl),
            pageUrlSharedViaReferrer: typeof event.requestHeaders?.referer === "string" &&
              Boolean(hostnameFromUrl(event.topLevelUrl) && event.requestHeaders.referer.includes(hostnameFromUrl(event.topLevelUrl) ?? "")),
            referrerSent: Boolean(event.requestHeaders?.referer),
            requestUrl: retainedRequestUrlSample(url),
            regulatoryRelevance: matchedVendor.regulatoryRelevance,
            resourceType: event.resourceType,
            responseObserved: correlatedResponses.length > 0,
            responseEventIds: correlatedResponses.map((response) => response.eventId).slice(0, 12),
            responseStatusCodes: [...new Set(correlatedResponses
              .map((response) => response.status)
              .filter((status): status is number => typeof status === "number"))].slice(0, 8),
            responseStorageAttempted: responseCookieNamesSet.length > 0,
            responseCookieNamesSet,
            runtimePhase: "pre_consent",
            tsMs: event.timestampMs,
            vendor: matchedVendor.vendorName,
            vendorName: matchedVendor.vendorName
          }
        : null;
    })
    .filter((row) => row !== null) as Array<Record<string, unknown>>);
  const endpointJurisdictionEvidence = deriveEndpointJurisdictionEvidence(
    networkEvents as Array<Record<string, unknown>>,
    reportableVendorRows.map((vendor) => ({
      category: vendor.vendorCategory,
      hostnames: vendor.matchedHostnames,
      vendorName: vendor.vendorName
    }))
  );
  const boundedRequestPurposeRows = selectBoundedPreconsentRequestPurposeRows(requestPurposeRows, 50);
  const rtbCookieSyncObservations = boundedRequestPurposeRows
    .filter((row) => row.classification === "identifier_synchronization")
    .map((row) => {
      const hostname = firstString(row.hostname);
      const knownEndpoint = isCanonicalIdSyncEndpoint(hostname);
      return {
        category: "identity_sync",
        consentStateAtTime: "pre_consent",
        hostname,
        pathSample: retainedRequestPathSample(firstString(row.requestUrl)),
        queryKeysSample: (() => {
        const value = firstString(row.requestUrl);
        if (!value) return [];
        try {
          return [...new URL(value).searchParams.keys()].slice(0, 16);
        } catch {
          return [];
        }
        })(),
        reason: knownEndpoint ? "known_sync_endpoint" : "sync_path",
        registrableDomain: registrableDomain(hostname),
        requestUrl: retainedRequestUrlSample(firstString(row.requestUrl)),
        timestampMs: row.tsMs,
        vendorName: row.vendorName ?? null,
        evidenceBasis: knownEndpoint ? "canonical_id_sync_endpoint" : "retained_sync_request_shape",
      };
    });
  const promotionGradeRequestPurposeRows = boundedRequestPurposeRows.filter(isPromotionGradePreconsentRequestRow);
  const sensitiveThirdPartyTrackingCorrelation = deriveSensitiveThirdPartyTrackingCorrelation({
    collectionSurfaceObservations: Array.isArray(bundle.collectionSurfaceObservations)
      ? bundle.collectionSurfaceObservations as Array<Record<string, unknown>>
      : null,
    requestPurposeRows: promotionGradeRequestPurposeRows,
    runtimeCoverageRetained: runtimeCountsRetained
  });
  const promotionGradePreconsentRequestUrls = uniqueStrings(
    promotionGradeRequestPurposeRows.map((row) => firstString(row.requestUrl)).filter(Boolean)
  );
  const promotionGradeVendorNames = uniqueStrings(
    promotionGradeRequestPurposeRows.map((row) => firstString(row.vendor, row.vendorName)).filter(Boolean)
  );
  const hasPromotionGradePreconsentTracking = promotionGradeRequestPurposeRows.length > 0;
  const promotionGradePreconsentCookieNames = uniqueStrings(preconsentCookies
    .filter((event) => event.cookiePurpose === "analytics" || event.cookiePurpose === "advertising")
    .map((event) => cookieName(event)));
  const hasPromotionGradePreconsentCookies = promotionGradePreconsentCookieNames.length > 0;
  const unresolvedObservedPrivacyPolicyCandidates = (bundle.policySurfaceObservations ?? [])
    .filter((surface) =>
      surface.surfaceType === "privacy_policy" &&
      surface.linkObservationState === "observed" &&
      surface.status !== "fetched" &&
      surface.status !== "observed"
    );
  const consentCoverageComplete = consentSurfaceInspection.inspectionCompleted === true &&
    consentSurfaceInspection.coverageStatus === "complete";
  const assessedConsentSurfaceObserved = consentSurfaceInspection.consentSurfaceObserved === true
    ? true
    : consentCoverageComplete
      ? false
      : null;
  const assessedConsentActionableChoiceObserved = consentSurfaceInspection.actionableControlObserved === true
    ? true
    : consentCoverageComplete
      ? false
      : null;
  const transportCoverageComplete = transportSecuritySummary.evidenceRetained === true &&
    transportSecuritySummary.pageHttpsObserved !== null &&
    transportSecuritySummary.httpProbeAttempted === true &&
    transportSecuritySummary.tlsProbeAttempted === true;
  const applicablePolicyCoverageComplete = deriveApplicablePolicyCoverageComplete({
    policySurfaceInspection,
    privacyPolicyPresent: policySurfaceSummary.privacyPolicyPresent === true,
    unresolvedObservedPrivacyPolicyCandidateCount: unresolvedObservedPrivacyPolicyCandidates.length,
  });
  const criticalCoverageLimitationKeys = deriveCriticalCoverageLimitationKeys({
    applicablePolicyCoverageComplete,
    consentCoverageComplete,
    transportCoverageComplete,
  });
  const criticalCoverageComplete = criticalCoverageLimitationKeys.length === 0;
  const scoreConfidence = !runtimeCountsRetained
    ? "withheld_incomplete_runtime_coverage"
    : !criticalCoverageComplete
      ? "withheld_incomplete_critical_coverage"
      : "supported_by_retained_runtime_evidence";
  const score =
    !runtimeCountsRetained || !criticalCoverageComplete
      ? null
      : hasPromotionGradePreconsentTracking || hasPromotionGradePreconsentCookies
        ? Math.max(35, Math.min(72, 82 - Math.min(24, promotionGradeRequestPurposeRows.length) - Math.min(18, promotionGradePreconsentCookieNames.length)))
        : 88;
  const embeddedContentSummary = summarizeEmbeddedContentEvidence(preconsentIframeEvents, preconsentRequests);
  const fingerprintingRuntimeEvidence = browserApiAccessRows(bundle);
  const fingerprintingEvidenceSummary = summarizeFingerprintingEvidence(bundle);
  const sessionReplayEvidenceSummary = summarizeSessionReplayEvidence(reportableVendorRows, preconsentRequests, boundedRequestPurposeRows);
  const policyRuntimeComparison = buildPolicyRuntimeComparisonProjection(
    policySurfaceSummary as Record<string, unknown>,
    boundedRequestPurposeRows,
  );
  console.warn(JSON.stringify({
    event: "app.scan_detail.policy_runtime_comparison_projection",
    scanId: scanRecord.scan.id,
    assessmentProjected: policyRuntimeComparison.contradictionAssessment !== null,
    policyClaimCandidateCount: policyRuntimeComparison.policyClaimCandidates.length,
    retainedRequestPurposeRowCount: boundedRequestPurposeRows.length,
    runtimeBehaviorArtifactCount: policyRuntimeComparison.runtimeBehaviorArtifacts.length,
  }));
  const cookieWriteObservations = projectRetainedCookieObservations(cookieEvents, bundle.cookieSnapshots,
    event => findObservedVendor(event, inventoryVendorRows));
  const hybridRuntimeEvidence = {
    consentControlAssessment,
    consent_control_assessment: consentControlAssessment,
    consentSummary: {
      bannerPresent: assessedConsentSurfaceObserved,
      consentSurfaceObserved: assessedConsentSurfaceObserved,
      firstVisibleMs: consentControlAssessment.surface.firstObservedAtMs,
      cmpFrameworkSignalObserved: Boolean(cmpVendorName),
      cmpDetected: Boolean(cmpVendorName),
      cmpName: cmpVendorName,
      cmpRuntimeSignalLabels: cmpSignalLabels,
      cookieNoticeObserved: assessedConsentSurfaceObserved,
      requestsBeforeAnyConsentAction: preconsentRequests.length > 0,
      postClickEnforcementTested: false,
      userConsentActionObserved: false
    },
    consentSurfaceInspection,
    cookieNoticeObserved: assessedConsentSurfaceObserved,
    cmpFrameworkSignalObserved: Boolean(cmpVendorName),
    cmpRuntimeSignalLabels: cmpSignalLabels,
    ...(consentRuntimeEvidenceReportable ? {
      firstLayerConsentChoices: completeFirstLayerConsentChoices,
      first_layer_consent_choices: completeFirstLayerConsentChoices
    } : {}),
    cookieWriteObservations,
    rtbCookieSyncObserved: rtbCookieSyncObservations.length > 0,
    rtb_cookie_sync_observed: rtbCookieSyncObservations.length > 0,
    rtbCookieSyncObservations,
    rtb_cookie_sync_observations: rtbCookieSyncObservations,
    networkSummary: {
      metricBasis: "retained_unique_request_events",
      siteResourceSizeSummary: bundle.siteResourceSizeSummary ?? null,
      observedRawRequestEventCount: runtimeObservationCounts?.networkEvents ?? null,
      preConsentRequestCount: networkEvents.filter((event) => event.consentStateAtTime === "pre_consent").length,
      preConsentThirdPartyRequestCount: countCanonicalNetworkEvents(preconsentRequests),
      retainedRequestEventCount: networkEvents.length,
      thirdPartyDomainCount: thirdPartyDomains.length,
      thirdPartyRequestCount,
      totalRequestCount: networkEvents.length
    },
    requestObservations: networkEvents.slice(0, 200).map((event) => ({
      collectionEndpointObserved: event.collectionEndpointObserved === true,
      idSyncEndpoint: event.idSyncEndpoint === true,
      networkDestination: event.networkDestination ?? null,
      domain: event.hostname ?? hostnameFromUrl(event.url),
      initiatorType: event.initiatorType ?? event.resourceType,
      documentUrl: safeLocalV2DocumentUrl(event.documentUrl, event.topLevelUrl, canonicalDocumentUrl),
      pageContextId: event.frameContext?.isMainFrame === false ? "subframe" : "primary_document",
      pageUrlSharedViaReferrer: typeof event.requestHeaders?.referer === "string" &&
        Boolean(hostnameFromUrl(event.topLevelUrl) && event.requestHeaders.referer.includes(hostnameFromUrl(event.topLevelUrl) ?? "")),
      preConsent: event.consentStateAtTime === "pre_consent",
      referrerSent: Boolean(event.requestHeaders?.referer),
      requestUrl: retainedRequestUrlSample(requestUrl(event)),
      resourceType: event.resourceType,
      thirdParty: event.thirdParty === true || event.isThirdParty === true,
      timestampMs: event.timestampMs,
      url: retainedRequestUrlSample(requestUrl(event))
    })),
    endpointJurisdictionEvidence,
    sensitiveThirdPartyTrackingCorrelation,
    requestPurposeClassificationConfidence: boundedRequestPurposeRows,
    requestToVendorObservations: reportableVendorRows.map((vendor) => ({
      category: vendor.vendorCategory,
      servicePurpose: vendor.servicePurpose,
      registryAttribution: vendor.registryAttribution,
      hostname: vendor.scriptHost,
      observedVia: vendor.observedVia,
      preConsent: true,
      regulatoryRelevance: vendor.regulatoryRelevance,
      vendor: vendor.vendorName
    })),
    embeddedContentSummary,
    embedded_content_summary: embeddedContentSummary,
    policyClaimCandidates: policyRuntimeComparison.policyClaimCandidates,
    policy_claim_candidates: policyRuntimeComparison.policyClaimCandidates,
    policyRuntimeBridgeCandidates: policyRuntimeComparison.policyRuntimeBridgeCandidates,
    policy_runtime_bridge_candidates: policyRuntimeComparison.policyRuntimeBridgeCandidates,
    runtimeBehaviorArtifacts: policyRuntimeComparison.runtimeBehaviorArtifacts,
    runtime_behavior_artifacts: policyRuntimeComparison.runtimeBehaviorArtifacts,
    policyRuntimeContradictionAssessment: policyRuntimeComparison.contradictionAssessment,
    policy_runtime_contradiction_assessment: policyRuntimeComparison.contradictionAssessment,
    fingerprintingEvidenceSummary,
    fingerprinting_evidence_summary: fingerprintingEvidenceSummary,
    fingerprintingRuntimeEvidence,
    fingerprinting_runtime_evidence: fingerprintingRuntimeEvidence,
    iframeSummary: {
      frameHostnames: uniqueStrings(preconsentIframeEvents.map((event) => event.hostname)),
      iframeEvents: preconsentIframeEvents,
      preConsentIframeCount: preconsentIframeEvents.length,
      thirdPartyPreConsentIframeCount: preconsentIframeEvents.filter((event) => event.thirdParty).length
    },
    sessionReplayEvidenceSummary,
    session_replay_evidence_summary: sessionReplayEvidenceSummary,
    storageSummary: {
      originBoundProjection: options.policyTextEvidenceContext?.sourceBundle.verificationStatus === "verified" && options.policyTextEvidenceContext.sourceBundle.sha256
        ? projectOriginBoundBrowserStorage({ snapshots: bundle.storageSnapshots ?? [], scanId: scanRecord.scan.id,
            sourceHash: options.policyTextEvidenceContext.sourceBundle.sha256 }) : undefined,
      metricBasis: "unique_cookie_domain_path_name_identity",
      cookiesBeforeConsentCount,
      cookiesSeenCount: cookieIdentityCount,
      ...cookieEvidenceCounts,
      localStorageKeys: uniqueStrings(
        (bundle.storageSnapshots ?? [])
          .filter((snapshot) => snapshot.consentStateAtTime === "pre_consent")
          .flatMap((snapshot) => snapshot.localStorageKeys),
      ).slice(0, 100),
      localStorageObserved: (bundle.storageSnapshots ?? []).some((snapshot) =>
        snapshot.consentStateAtTime === "pre_consent" && snapshot.localStorageKeys.length > 0
      ),
      retainedCookieEventCount: cookieEvents.length,
      retainedStorageSnapshotCount: (bundle.storageSnapshots ?? []).length,
      sessionStorageKeys: uniqueStrings(
        (bundle.storageSnapshots ?? [])
          .filter((snapshot) => snapshot.consentStateAtTime === "pre_consent")
          .flatMap((snapshot) => snapshot.sessionStorageKeys),
      ).slice(0, 100),
      sessionStorageObserved: (bundle.storageSnapshots ?? []).some((snapshot) =>
        snapshot.consentStateAtTime === "pre_consent" && snapshot.sessionStorageKeys.length > 0
      ),
      storageConsentState: "pre_interaction",
      storageFirstObservedAtMs: minimumNumber(
        ...(bundle.storageSnapshots ?? [])
          .filter((snapshot) => snapshot.consentStateAtTime === "pre_consent")
          .map((snapshot) => snapshot.capturedAtMs),
      ),
      thirdPartyCookieBeforeConsentCount: uniqueStrings(preconsentCookies
        .filter((event) => event.cookieParty === "third_party" || event.thirdParty === true)
        .map((event) => cookieIdentity(event))).length
    },
    timelineMarkers: {
      // CMP technology detection is not proof that a banner appeared.
      firstCmpVisibleMs: consentControlAssessment.surface.firstObservedAtMs,
      firstConsentSurfaceVisibleMs: consentControlAssessment.surface.firstObservedAtMs,
      firstNonEssentialRequestMs: firstPromotionGradePreconsentRequestMs(requestPurposeRows),
      firstThirdPartyRequestMs: minimumNumber(...thirdPartyRequests.map((event) => event.timestampMs)),
      firstRequestMs: minimumNumber(...networkEvents.map((event) => event.timestampMs)),
      // Snapshot presence is an observation, not proof of a tracking-cookie write.
      firstCookieObservedMs: minimumNumber(...preconsentCookies.map((event) => event.timestampMs)),
      timelineConfidence: "direct_v2_runtime"
    },
    navigationSummary: {
      effectiveScannedPageUrl: canonicalDocumentUrl,
      finalUrl: canonicalDocumentUrl,
      landedOnDifferentHost: Boolean(
        requestedDocumentUrl && canonicalDocumentUrl &&
        hostnameFromUrl(requestedDocumentUrl) !== hostnameFromUrl(canonicalDocumentUrl)
      ),
      redirectChain: uniqueStrings([
        requestedDocumentUrl,
        ...(bundle.transportSecurityObservations ?? []).flatMap((observation) =>
          observation.httpProbe?.redirectChain ?? []
        ),
        canonicalDocumentUrl
      ]),
      requestedUrl: requestedDocumentUrl,
      status: canonicalDocumentUrl ? "completed" : "not_testable"
    },
    vendorSummary: {
      advertisingVendors: uniqueStrings(advertisingVendors.map((vendor) => vendor.vendorName)),
      advertisingRetargetingVendors: uniqueStrings(advertisingRetargetingVendors.map((vendor) => vendor.vendorName)),
      analyticsVendors: uniqueStrings(analyticsVendors.map((vendor) => vendor.vendorName)),
      normalizedVendors: uniqueStrings(reportableVendorRows.map((vendor) => vendor.vendorName)),
      preConsentVendorCount: reportableVendorRows.length,
      retargetingBehavioralAdvertisingVendors: uniqueStrings(retargetingBehavioralAdvertisingVendors.map((vendor) => vendor.vendorName)),
      rawThirdPartyDomains: thirdPartyDomains,
      vendorCategoryCounts
    }
  };
  const timingArtifacts = buildLocalV2DagTimingArtifacts(bundle);
  const diagnosticSource = bundle.scanId === scanRecord.scan.id ? options.policyTextEvidenceContext?.sourceBundle : undefined;
  const diagnosticSourceHash = diagnosticSource?.verificationStatus === "verified" &&
    /^[a-f0-9]{64}$/.test(diagnosticSource.sha256 ?? "") ? diagnosticSource.sha256 : undefined;
  const clickReceiptProjection = (receipt: VerifiedChoiceClickReceipt | undefined) => {
    if (!receipt || localV2NoGo || bundle.scanId !== receipt.scanId || !diagnosticSourceHash ||
        receipt.completedAtMs < Date.parse(bundle.startedAt)) return null;
    const pointer = getLocalV2DagLambdaArtifactPointer(scanRecord, "scanArtifactUri");
    if (!pointer?.verificationRequired || pointer.sha256 !== diagnosticSourceHash) return null;
    const target = new URL(bundle.url);
    target.hash = "";
    if (receipt.requestedTargetSha256 !== createHash("sha256").update(target.href).digest("hex")) return null;
    return {
      verifiedClickReceipt: { policyVersion: receipt.policyVersion, action: receipt.action, receiptSha256: receipt.receiptSha256 },
      completedAt: new Date(receipt.completedAtMs).toISOString(),
      status: "unconfirmed" as const,
      registrationStatus: "unconfirmed" as const,
      productionProjectable: false,
      evidenceDisposition: "indeterminate" as const,
      indeterminateReason: CLICK_RECEIPT_OBSERVATION_UNAVAILABLE,
      limitations: [CLICK_RECEIPT_OBSERVATION_UNAVAILABLE],
      observationCount: 0,
      observationWindowMs: 0,
      contradictionObserved: false,
      resolverMethod: "verified_click_receipt" as const,
      execution: {
        policyVersion: CHOICE_PATH_EXECUTION_POLICY, status: "limited" as const,
        clickCompleted: true, observationCompleted: false, consentConfirmed: false,
      },
    };
  };
  const rejectReceipt = clickReceiptProjection(bundle.postRefusalLaneOutcome?.verifiedClickReceipt);
  const acceptReceipt = clickReceiptProjection(bundle.postAcceptLaneOutcome?.verifiedClickReceipt);
  const postRefusalPacketPointer = getLocalV2DagLambdaArtifactPointer(
    scanRecord,
    "postRefusalPacketUri",
  );
  const postRefusalReportProjection = withPropertySaleSharingSource(bundle.postRefusalEvidence
    ? projectScoredPostRefusalEvidence({
        packet: bundle.postRefusalEvidence,
        ...(postRefusalPacketPointer?.sha256
          ? { packetSha256: postRefusalPacketPointer.sha256 }
          : {}),
      })
    : getReconciledPostRefusalReportProjection(scanRecord) ?? (rejectReceipt ? postRefusalReportProjectionSchema.parse({
        ...rejectReceipt, contractVersion: POST_REFUSAL_REPORT_PROJECTION_VERSION,
        refusalExercised: false, postRefusalActivity: [], preConsentStorageNotCleared: [],
      }) : null), bundle, options.policyTextEvidenceContext?.sourceBundle);
  const postRefusalRuntimeProjection = buildPostRefusalRuntimeProjection(
    postRefusalReportProjection,
    bundle.postRefusalLaneOutcome,
  );
  const postAcceptPacketPointer = getLocalV2DagLambdaArtifactPointer(
    scanRecord,
    "postAcceptPacketUri",
  );
  const postAcceptReportProjection = bundle.postAcceptEvidence
    ? projectPostAcceptEvidenceForReport({
        packet: verifyPostAcceptPacketFormImages(bundle.postAcceptEvidence),
        ...(postAcceptPacketPointer?.sha256
          ? { packetSha256: postAcceptPacketPointer.sha256 }
          : {}),
      })
    : acceptReceipt ? postAcceptReportProjectionSchema.parse({
        ...acceptReceipt, contractVersion: POST_ACCEPT_REPORT_PROJECTION_VERSION,
        acceptanceExercised: false, postAcceptActivity: [],
      }) : null;
  const noticeContext = options.policyTextEvidenceContext;
  const noticeManifest = options.verifiedNoticeManifest;
  const noticeCapture = !consentControlAssessment.scan.noGo && !localV2NoGo && canonicalDocumentUrl &&
    noticeContext?.scanId === scanRecord.scan.id && noticeManifest && bundle.scanId === scanRecord.scan.id
    ? projectMaterializedPrivacyNotice({ bundle, finalUrl: canonicalDocumentUrl, context: noticeContext, manifest: noticeManifest,
        postAcceptReportProjection })
    : undefined;
  const { acceptPathDiagnostic, ...postAcceptRuntimeProjection } = buildPostAcceptRuntimeProjection(
    postAcceptReportProjection,
    bundle.postAcceptLaneOutcome,
  );
  // A joined packet has its own parent identity even when the containing bundle is verified.
  const acceptDiagnosticBound = !bundle.postAcceptEvidence || bundle.postAcceptEvidence.parentScanId === bundle.scanId;
  const cms = runtimeEvidenceReportable
    ? assessCmsSecurityProjection(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl) : null;
  const cmsDiagnostic = runtimeEvidenceReportable ? cms?.reason : "cms_runtime_unavailable";
  const inheritedRuntimeArtifacts = providedScanNoGoAssessment || localV2NoGo
    ? { ...(scanRecord.runtimeArtifacts ?? {}) }
    : withoutStaleLocalV2NoGoArtifacts(scanRecord.runtimeArtifacts);
  const viewportSnapshot = bundle.runtimeMetadataSnapshots?.find(row => row.runtimeDocumentCapture?.viewport);
  const runtimeShot = viewportSnapshot && reviewedRuntimeViewport(bundle, viewportSnapshot);
  const retentionSource = options.policyTextEvidenceContext?.sourceBundle;
  const retention = runtimeEvidenceReportable && scanRecord.scan.id === bundle.scanId &&
    options.policyTextEvidenceContext?.scanId === bundle.scanId && retentionSource?.verificationStatus === "verified" &&
    /^[a-f0-9]{64}$/.test(retentionSource.sha256 ?? "")
    ? projectRetainedCookieRetention(bundle, finalDocumentUrl) : undefined;
  const runtimeArtifacts = {
    ...inheritedRuntimeArtifacts,
    withdrawalAfterAccept: !localV2NoGo && bundle.postAcceptEvidence && scanRecord.scan.id === bundle.scanId &&
      postAcceptPacketPointer?.sha256 && canonicalDocumentUrl
      ? projectStandardWithdrawal(bundle.postAcceptEvidence, bundle.scanId, scanRecord.scan.id,
        canonicalDocumentUrl, postAcceptReportProjection) : undefined,
    individualSelection: !localV2NoGo && bundle.scanId === scanRecord.scan.id && bundle.resourceInventoryContext &&
      bundle.individualSelection?.url === canonicalDocumentUrl &&
      options.policyTextEvidenceContext?.sourceBundle.verificationStatus === "verified" ? bundle.individualSelection : undefined,
    retainedCookieRetention: retention ? { ...retention, sourceHash: retentionSource?.sha256 } : undefined,
    auditNavigationBlock: diagnosticSourceHash && scanRecord.events.filter(e => e.eventType === "v2_lambda_result.received").length === 1 &&
      getLocalV2DagLambdaArtifactPointer(scanRecord, "scanArtifactUri")?.sha256 === diagnosticSourceHash
      ? projectAuditNavigationBlock(bundle.scanLaneRuns ?? []) ?? undefined : undefined,
    // Never inherit stale comparison metadata into a newly materialized report.
    auditComparison: options.auditComparison?.scanId===scanRecord.scan.id &&
      Date.parse(options.auditComparison.createdAt)===Date.parse(scanRecord.scan.createdAt) &&
      ('reason' in options.auditComparison || options.policyTextEvidenceContext?.sourceBundle.verificationStatus==='verified' &&
      options.auditComparison.bundle===options.policyTextEvidenceContext.sourceBundle.sha256)
        ? readAuditComparisonDelivery(options.auditComparison) : null,
    gdprNarrowPosture: runtimeEvidenceReportable && !consentControlAssessment.scan.noGo ? projectGdprNarrowPosture({
      bundle, source: options.policyTextEvidenceContext?.sourceBundle, documentUrl: canonicalDocumentUrl,
      geometry: options.consentControlGeometryEvidence,
      noticeReview: options.gdprNoticeOmissionReview,
      resolvePolicyText: observationId => {
        const surface = bundle.policySurfaceObservations.find(s => s.observationId === observationId);
        if (!surface) return null;
        const retained = resolvePolicySurfaceTextEvidence(surface, options.policyTextEvidenceContext);
        return retained?.verificationStatus === "verified" ? retained.text ?? null : null;
      },
    }) : null,
    gdprNarrowPostureSource: { verificationStatus: options.policyTextEvidenceContext?.sourceBundle.verificationStatus,
      sha256: options.policyTextEvidenceContext?.sourceBundle.sha256, scanId: bundle.scanId, targetUrl: canonicalDocumentUrl },
    accessibilityAudit: projectAccessibilityAudit(bundle, options.policyTextEvidenceContext?.sourceBundle,
      runtimeEvidenceReportable ? getLocalV2AccessibilityDocumentUrl(bundle, canonicalDocumentUrl) : null),
    preferenceAccessibilityAudit: projectPreferenceAccessibilityAudit(bundle, options.policyTextEvidenceContext?.sourceBundle),
    privacyAuditEvidence: runtimeEvidenceReportable ? projectPrivacyAuditEvidenceForMaterialization(
      bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl,
      inheritedRuntimeArtifacts.privacyAuditEvidence,
    ) : null,
    formSnapshots: verifiedFormSnapshots(bundle).map(({ snapshot: { data: _data, ...metadata } }) => metadata),
    siteIntegrity: runtimeEvidenceReportable ? projectSiteIntegrity(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl) : null,
    californiaTransportSecurity: runtimeEvidenceReportable && bundle.scanId === scanRecord.scan.id
      ? projectCaliforniaTransport(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl) : null,
    documentHstsEvidence: runtimeEvidenceReportable && bundle.scanId === scanRecord.scan.id
      ? projectDocumentHstsEvidence(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl) : null,
    formDestinations: runtimeEvidenceReportable ? projectFormDestinations(bundle, options.policyTextEvidenceContext?.sourceBundle) : null,
    cmsSecurity: cms?.projection ?? null,
    cmsProjectionDiagnostic: diagnosticSourceHash && !localV2NoGo && cmsDiagnostic ? [diagnosticSourceHash, cmsDiagnostic] : null,
    acceptPathDiagnostic: diagnosticSourceHash && !localV2NoGo && acceptDiagnosticBound && acceptPathDiagnostic
      ? [diagnosticSourceHash, acceptPathDiagnostic] : null,
    siteMetadata: projectSiteMetadata(bundle, options.policyTextEvidenceContext?.sourceBundle, canonicalDocumentUrl),
    runtimeEvidenceGraphProjection: projectRuntimeEvidenceGraphs({
      bundle, scanId: scanRecord.scan.id, source: options.policyTextEvidenceContext?.sourceBundle,
      policyDocuments: policyTextProjection.documents.flatMap(document => {
        const retained = document.artifactId ? options.policyTextEvidenceContext?.artifactsById?.get(document.artifactId) : undefined;
        if (!retained?.text || !document.retainedTextSha256 || !document.artifactSha256 || !policyTextProjection.sourceBundle.sha256) return [];
        return [{ text: retained.text, evidenceRef: `policy-text:${document.artifactId}:${document.artifactSha256}`,
          textSha256: document.retainedTextSha256, sourceBundleSha256: policyTextProjection.sourceBundle.sha256,
          verified: retained.verificationStatus === "verified" && document.artifactVerificationStatus === "verified",
          targetOwned: ["target_controller", "first_party_brand"].includes(document.targetRelationship) && document.documentRole === "policy_document",
          coverage: document.extractionStatus === "complete" ? "complete" as const : "partial" as const }];
      }),
    }),
    ...timingArtifacts,
    ...postRefusalRuntimeProjection,
    crossPageRejectEvidence: !localV2NoGo && canonicalDocumentUrl &&
      options.policyTextEvidenceContext?.sourceBundle.verificationStatus === "verified"
      ? crossPageRejectEvidenceForScan(bundle.crossPageRejectEvidence, scanRecord.scan.id, canonicalDocumentUrl)
      : undefined,
    fullSiteCrossPageReject: !localV2NoGo && canonicalDocumentUrl && bundle.resourceInventoryContext &&
      options.policyTextEvidenceContext?.sourceBundle.verificationStatus === "verified"
      ? fullSiteCrossPageRejectForScan(bundle.fullSiteCrossPageReject, scanRecord.scan.id, crawlDisplayUrl(canonicalDocumentUrl))
      : undefined,
    ...postAcceptRuntimeProjection,
    ...buildGpcResponseRuntimeProjection(bundle),
    saleSharingOptOutLaneOutcome: bundle.scanId === scanRecord.scan.id &&
      options.policyTextEvidenceContext?.sourceBundle.verificationStatus === "verified"
      ? projectOptOutLaneOutcome(bundle) : undefined,
    scanLaneRuns: bundle.scanLaneRuns,
    local_v2_dag_scan_core_duration_ms: durationMsFromTimestamps(bundle.startedAt, bundle.completedAt),
    wc01ProductionProjection: {
      approved: true,
      artifactBoundaryPreserved: true,
      mode: LOCAL_V2_DAG_WC01_PROJECTION_MODE,
      pipeline: "normalized_concern_policy_unified_finding",
      scannerExecutionMode: LOCAL_V2_DAG_SCANNER_EXECUTION_MODE,
      scope: [
        "gdpr_transparency_observed_topics",
        "post_accept_review",
        "post_refusal_enforcement",
        ...(bundle.gpcResponseAssessment ? ["gpc_response"] : []),
      ],
      source: "verified_canonical_evidence_bundle",
      version: LOCAL_V2_DAG_WC01_PROJECTION_VERSION
    },
    ...(providedScanNoGoAssessment ? {
      scanNoGoAssessment: providedScanNoGoAssessment,
      scan_no_go_assessment: providedScanNoGoAssessment,
    } : {}),
    ...(providedVisualAccessReview ? {
      visualAccessReview: providedVisualAccessReview,
      visual_access_review: providedVisualAccessReview,
    } : {}),
    ...(scanEvidenceLaneAssessment ? {
      scanEvidenceLaneAssessment,
      scan_evidence_lane_assessment: scanEvidenceLaneAssessment,
    } : {}),
    ...(localV2NoGo ? {
      scanNoGoAssessment: localV2NoGo.scanNoGoAssessment,
      scan_no_go_assessment: localV2NoGo.scanNoGoAssessment,
      visualAccessReview: localV2NoGo.visualAccessReview,
      visual_access_review: localV2NoGo.visualAccessReview
    } : {}),
    consent_audit_completed: consentControlAssessment.assessmentStatus === "complete",
    consentControlAssessment,
    consent_control_assessment: consentControlAssessment,
    consent_baseline_tracker_evidence_urls: runtimeEvidenceReportable ? promotionGradePreconsentRequestUrls : [],
    consent_baseline_tracker_vendor_names: runtimeEvidenceReportable ? promotionGradeVendorNames : [],
    consent_preconsent_violation_count: runtimeEvidenceReportable ? promotionGradeRequestPurposeRows.length : 0,
    collection_surface_count: collectionSurfaceSummary.collectionSurfaceCount,
    collection_surface_observed: collectionSurfaceSummary.collectionSurfacesObserved,
    collectionSurfaceAssessment,
    collection_surface_assessment: collectionSurfaceAssessment,
    collectionSurfaceSummary,
    collection_surface_summary: collectionSurfaceSummary,
    transportSecuritySummary,
    transport_security_summary: transportSecuritySummary,
    consentActionableChoiceObserved: consentRuntimeEvidenceReportable ? assessedConsentActionableChoiceObserved : null,
    consentSurfaceObserved: consentRuntimeEvidenceReportable ? assessedConsentSurfaceObserved : null,
    consentSurfaceInspection,
    consent_actionable_choice_observed: consentRuntimeEvidenceReportable ? assessedConsentActionableChoiceObserved : null,
    consent_surface_observed: consentRuntimeEvidenceReportable ? assessedConsentSurfaceObserved : null,
    consent_surface_inspection: consentSurfaceInspection,
    cookieNoticeObserved: consentRuntimeEvidenceReportable ? assessedConsentSurfaceObserved : null,
    cookie_notice_observed: consentRuntimeEvidenceReportable ? assessedConsentSurfaceObserved : null,
    cookiePolicyPresent: policySurfaceSummary.cookiePolicyPresent,
    cookie_policy_present: policySurfaceSummary.cookiePolicyPresent,
    dedicatedCookiePolicyPresent: policySurfaceSummary.dedicatedCookiePolicyPresent,
    cookieDisclosurePresent: policySurfaceSummary.cookieDisclosurePresent,
    ...(consentRuntimeEvidenceReportable && cmpVendorName ? {
      consentPlatform: cmpVendorName,
      consent_platform: cmpVendorName,
      cmpFrameworkSignalObserved: true,
      cmpRuntimeSignalLabels: cmpSignalLabels,
      cmp_framework_signal_observed: true,
      cmp_runtime_signal_labels: cmpSignalLabels,
      cmp_vendor_name: cmpVendorName
    } : {}),
    ...(consentRuntimeEvidenceReportable ? {
      consentSummary: hybridRuntimeEvidence.consentSummary,
      consent_summary: hybridRuntimeEvidence.consentSummary,
      firstLayerConsentChoices: completeFirstLayerConsentChoices,
      first_layer_consent_choices: completeFirstLayerConsentChoices,
      ...buildFirstLayerRejectPathProjection(completeFirstLayerConsentChoices, firstLayerConsentControlInventoryRetained)
    } : {}),
    consentTimeline: hybridRuntimeEvidence.timelineMarkers,
    consent_timeline: hybridRuntimeEvidence.timelineMarkers,
    advertising_vendor_count: advertisingVendors.length,
    advertising_vendor_names: uniqueStrings(advertisingVendors.map((vendor) => vendor.vendorName)),
    advertisingRetargetingVendorCount: advertisingRetargetingVendors.length,
    advertisingRetargetingVendorNames: uniqueStrings(advertisingRetargetingVendors.map((vendor) => vendor.vendorName)),
    advertising_retargeting_vendor_count: advertisingRetargetingVendors.length,
    advertising_retargeting_vendor_names: uniqueStrings(advertisingRetargetingVendors.map((vendor) => vendor.vendorName)),
    retargeting_behavioral_advertising_vendor_count: retargetingBehavioralAdvertisingVendors.length,
    retargeting_behavioral_advertising_vendor_names: uniqueStrings(retargetingBehavioralAdvertisingVendors.map((vendor) => vendor.vendorName)),
    retargetingBehavioralAdvertisingVendorCount: retargetingBehavioralAdvertisingVendors.length,
    retargetingBehavioralAdvertisingVendorNames: uniqueStrings(retargetingBehavioralAdvertisingVendors.map((vendor) => vendor.vendorName)),
    analytics_vendor_count: analyticsVendors.length,
    analytics_vendor_names: uniqueStrings(analyticsVendors.map((vendor) => vendor.vendorName)),
    domainVendorRegistry: reportableVendorRows.map((vendor) => ({
      endpointHostname: vendor.scriptHost,
      observedVia: vendor.observedVia,
      servicePurpose: vendor.servicePurpose,
      registryAttribution: vendor.registryAttribution,
      vendorDisplayCategory: vendor.vendorDisplayCategory,
      vendorCategory: vendor.vendorCategory,
      vendorName: vendor.vendorName
    })),
    embeddedContentSummary,
    embedded_content_summary: embeddedContentSummary,
    policyClaimCandidates: policyRuntimeComparison.policyClaimCandidates,
    policy_claim_candidates: policyRuntimeComparison.policyClaimCandidates,
    policyRuntimeBridgeCandidates: policyRuntimeComparison.policyRuntimeBridgeCandidates,
    policy_runtime_bridge_candidates: policyRuntimeComparison.policyRuntimeBridgeCandidates,
    runtimeBehaviorArtifacts: policyRuntimeComparison.runtimeBehaviorArtifacts,
    runtime_behavior_artifacts: policyRuntimeComparison.runtimeBehaviorArtifacts,
    policyRuntimeContradictionAssessment: policyRuntimeComparison.contradictionAssessment,
    policy_runtime_contradiction_assessment: policyRuntimeComparison.contradictionAssessment,
    fingerprintingEvidenceSummary,
    fingerprinting_evidence_summary: fingerprintingEvidenceSummary,
    fingerprintingRuntimeEvidence,
    fingerprinting_runtime_evidence: fingerprintingRuntimeEvidence,
    hybridRuntimeEvidence: hybridRuntimeEvidence,
    hybrid_runtime_evidence: hybridRuntimeEvidence,
    navigationSummary: hybridRuntimeEvidence.navigationSummary,
    navigation_summary: hybridRuntimeEvidence.navigationSummary,
    networkSummary: hybridRuntimeEvidence.networkSummary,
    network_summary: hybridRuntimeEvidence.networkSummary,
    storageSummary: hybridRuntimeEvidence.storageSummary,
    storage_summary: hybridRuntimeEvidence.storageSummary,
    iframeEvents,
    iframe_events: iframeEvents,
    initial_cookie_count: cookieEvidenceCounts.initialCookieSnapshotCount,
    initial_cookie_domains: uniqueStrings(initialSnapshotCookieEvents.map((event) => event.cookieDomain ?? event.hostname)),
    initial_cookie_names: uniqueStrings(initialSnapshotCookieEvents.map((event) => cookieName(event))),
    cookies_before_consent_count: cookiesBeforeConsentCount,
    cookieWriteObservations,
    cookie_write_observations: cookieWriteObservations,
    key_page_discovery_summary: {
      pageSummaries: [privacySurface, termsSurface, cookieSurface]
        .filter((row): row is NonNullable<typeof row> => Boolean(row))
        .map(({ pageUrl, surface, aliasUrls }) => ({
          bestCandidateUrl: pageUrl ?? surface.normalizedUrl ?? surface.url,
          ...(surface.surfaceType === "cookie_policy" &&
            surface.discoveryMethod === "footer_link" &&
            surface.linkObservationState === "observed" &&
            surface.directlyLinkedFromScannedPage === true
            ? { bestDiscoverySource: "footer_link" }
            : {}),
          pageType: surface.surfaceType,
          successfulUrl: pageUrl ?? surface.normalizedUrl ?? surface.url,
          aliasUrls,
          surfaceDetected: true,
          surfaceState: "linked_and_verified"
        }))
    },
    requestPurposeClassificationConfidence: requestPurposeRows,
    request_purpose_classification_confidence: requestPurposeRows,
    sessionReplayEvidenceSummary,
    session_replay_evidence_summary: sessionReplayEvidenceSummary,
    gdprTransparencyEvidenceProfile: policySurfaceSummary.gdprTransparencyEvidenceProfile,
    gdprTransparencyProductionEvidenceDiagnostics: policySurfaceSummary.gdprTransparencyProductionEvidenceDiagnostics,
    gdprTransparencyProductionEvidenceEnabled: policySurfaceSummary.gdprTransparencyProductionEvidenceEnabled,
    gdpr_transparency_evidence_profile: policySurfaceSummary.gdprTransparencyEvidenceProfile,
    gdpr_transparency_production_evidence_diagnostics: policySurfaceSummary.gdprTransparencyProductionEvidenceDiagnostics,
    gdpr_transparency_production_evidence_enabled: policySurfaceSummary.gdprTransparencyProductionEvidenceEnabled,
    policyDisclosureSummary: policySurfaceSummary,
    policy_disclosure_summary: policySurfaceSummary,
    policySurfaceInspection,
    policy_surface_inspection: policySurfaceInspection,
    runtimeCoverageStatus: effectiveRuntimeCoverageStatus,
    runtime_coverage_status: effectiveRuntimeCoverageStatus,
    runtimeCountsRetained: effectiveRuntimeCountsRetained,
    runtime_counts_retained: effectiveRuntimeCountsRetained,
    runtimeLimitationKeys: effectiveRuntimeLimitationKeys,
    runtime_limitation_keys: effectiveRuntimeLimitationKeys,
    criticalCoverageComplete,
    criticalCoverageLimitationKeys,
    critical_coverage_complete: criticalCoverageComplete,
    critical_coverage_limitation_keys: criticalCoverageLimitationKeys,
    scoreConfidence,
    score_confidence: scoreConfidence,
    visualCaptureFailureReason: visualCapture.failureReason,
    visualCaptureMethod: visualCapture.captureMethod,
    visualCaptureNotes: visualCapture.notes,
    visualCaptureStatus: visualCapture.status,
    visual_capture_failure_reason: visualCapture.failureReason,
    visual_capture_method: visualCapture.captureMethod,
    visual_capture_notes: visualCapture.notes,
    visual_capture_status: visualCapture.status,
    visual_capture_technical_limit: visualCaptureUnavailable,
    ...(bundle.homepageScreenshot
      ? {
          homepageScreenshot: bundle.homepageScreenshot,
          homepage_screenshot: bundle.homepageScreenshot,
        }
      : {}),
    thirdPartyRequestCount: thirdPartyRequestCount,
    thirdPartyRequestDomains: thirdPartyDomains,
    third_party_request_count: thirdPartyRequestCount,
    third_party_request_domains: thirdPartyDomains,
    visual_evidence_artifacts: (bundle.screenshots ?? [])
      .filter(shot => isPreConsentScreenshotArtifact(shot) || shot === runtimeShot)
      .sort((left, right) => {
        const recovered = providedScanNoGoAssessment?.supportingSignals.verifiedRuntimeViewport;
        if (left.artifactId === recovered) return -1;
        if (right.artifactId === recovered) return 1;
        return preConsentScreenshotRank(left) - preConsentScreenshotRank(right);
      })
      .flatMap((screenshot) => {
      const runtimeViewport = screenshot === runtimeShot;
      const capturedErrorShell = isPreConsentErrorShellScreenshot(bundle, screenshot);
      const screenshotWithheld = screenshot.displayStatus === "withheld" ||
        (screenshot.displayStatus === undefined && screenshot.retentionStatus === "withheld");
      const storagePointer = localV2ScreenshotStoragePointer({
        scanArtifactUri: options.scanArtifactUri,
        scanId: scanRecord.scan.id,
        screenshotPath: screenshot.path
      });
      return [{
        bucket: storagePointer.bucket,
        capture_method: getString((screenshot as { captureMethod?: unknown }).captureMethod) ?? visualCapture.captureMethod ?? null,
        ...(runtimeViewport ? { sha256: viewportSnapshot?.runtimeDocumentCapture?.viewport?.sha256,
          byte_size: viewportSnapshot?.runtimeDocumentCapture?.viewport?.sizeBytes } : {}),
        capture_step: runtimeViewport ? "runtime_viewport" : "initial_load",
        consent_state: screenshot.consentStateAtTime ?? "pre_consent",
        final_url: safeLocalV2DocumentUrl(screenshot.url, canonicalDocumentUrl),
        id: localV2VisualEvidenceArtifactId(screenshot),
        interaction_state: "none",
        key: capturedErrorShell || screenshotWithheld ? null : storagePointer.key,
        mime_type: runtimeViewport ? "image/jpeg" : "image/png",
        ...(runtimeViewport || capturedErrorShell || screenshotWithheld ? {} : deriveConsentScreenshotCrops({ assessment: consentControlAssessment,
          geometry: options.consentControlGeometryEvidence, screenshot })),
        page_url: safeLocalV2DocumentUrl(screenshot.url, canonicalDocumentUrl),
        status: screenshotWithheld ? "withheld" : capturedErrorShell ? "capture_failed" : "available",
        status_reason: screenshotWithheld
          ? screenshot.displayWithheldReason ?? screenshot.withheldReason ?? "safety_check_unavailable"
          : capturedErrorShell ? "pre_consent_error_shell_captured" : null
      }];
    })
  };
  const snapshot = {
    ...(scanRecord.snapshot ?? {}),
    certscore_overall: localV2NoGo ? null : score,
    consent_maturity_score: localV2NoGo || score === null ? null : Math.max(0, score - 5),
    consent_score: localV2NoGo || score === null ? null : Math.max(0, score - 10),
    cookie_banner_present: consentRuntimeEvidenceReportable ? assessedConsentSurfaceObserved : null,
    cookie_count_total: runtimeEvidenceReportable ? cookieIdentityCount : 0,
    cookies_before_consent_count: runtimeEvidenceReportable ? cookiesBeforeConsentCount : 0,
    data_collection_risk_score: runtimeEvidenceReportable ? Math.min(100, Math.max(20, thirdPartyRequestCount)) : null,
    domain: requestedHost,
    final_effective_url: canonicalDocumentUrl,
    final_url: canonicalDocumentUrl,
    ...(policyOnlyPartial ? {
      access_posture_class: "homepage_limited_policy_verified",
      block_page_classification: localV2NoGo?.pageState ?? "access_blocked",
      blocked_flag: true,
      challenge_suspected: localV2NoGo?.primaryReasonCode === "captcha_or_challenge",
      coverage_level: "limited_partial",
      homepage_fetch_status: "blocked",
      scan_outcome: "completed_partial",
      stop_reason_code: "homepage_unavailable_policy_evidence_retained",
      stop_reason_detail: "Homepage runtime was unavailable, but independently fetched first-party policy evidence was retained.",
      stop_reason_label: "Homepage unavailable; policy evidence retained",
    } : localV2NoGo
      ? buildLocalV2NoGoSnapshotFields(localV2NoGo.primaryReasonCode, localV2NoGo.pageState)
      : buildFinalMaterializedAccessFields({
          existingOutcome: scanRecord.snapshot?.scan_outcome,
          runtimeCoverageStatus: effectiveRuntimeCoverageStatus,
        })),
    legal_coverage_score: localV2NoGo ? null : score,
    pages_scanned: localV2NoGo ? 0 : Math.max(scanRecord.scan.pagesScanned, 1),
    partial_scan: true,
    preconsent_tracking_detected: runtimeEvidenceReportable ? hasPromotionGradePreconsentTracking : false,
    privacy_policy_present: policySurfaceSummary.privacyNoticeAvailabilityObserved === true,
    privacy_score: localV2NoGo ? null : score,
    score_confidence: scoreConfidence,
    site_language_primary: getLocalV2PrimaryLanguage(bundle),
    registered_domain: rootDomain,
    runtime_counts_retained: effectiveRuntimeCountsRetained,
    runtime_coverage_status: effectiveRuntimeCoverageStatus,
    runtime_limitation_keys: effectiveRuntimeLimitationKeys,
    third_party_cookie_count: runtimeEvidenceReportable ? uniqueStrings(preconsentCookies
      .filter((event) => event.cookieParty === "third_party" || event.thirdParty === true)
      .map((event) => cookieIdentity(event))).length : 0,
    third_party_cookie_set_before_consent: runtimeEvidenceReportable
      ? preconsentCookies.some((event) => event.cookieParty === "third_party" || event.thirdParty === true)
      : false,
    third_party_request_count: runtimeEvidenceReportable ? thirdPartyRequestCount : 0,
    third_party_script_domain_count: runtimeEvidenceReportable ? thirdPartyDomains.length : 0,
    tracker_count_total: runtimeEvidenceReportable ? promotionGradeRequestPurposeRows.length : 0,
    tracker_vendor_count: runtimeEvidenceReportable ? promotionGradeVendorNames.length : 0,
    tracking_before_consent_detected: runtimeEvidenceReportable ? hasPromotionGradePreconsentTracking : false,
    verified_public_surfaces_count: localV2NoGo && !policyOnlyPartial
      ? 0
      : uniqueStrings([
          ...(!localV2NoGo ? [canonicalDocumentUrl] : []),
          ...verifiedPolicySurfaces.map(({ pageUrl, surface }) => pageUrl ?? surface.normalizedUrl ?? surface.url)
        ]).length,
    ...(consentRuntimeEvidenceReportable && cmpVendorName ? { cmp_vendor_name: cmpVendorName } : {}),
    ...(cookieSurface ? { cookie_policy_present: true } : {}),
    ...(termsSurface ? { terms_of_service_present: true } : {})
  };
  const policyEnrichmentRows = verifiedPolicySurfaces.map(({ pageUrl, surface, aliasUrls }) => ({
    id: `local-v2-${surface.observationId}`,
    pageType: normalizePolicyPageType(surface.surfaceType),
    pageUrl: pageUrl ?? surface.normalizedUrl ?? surface.url,
    page_type: normalizePolicyPageType(surface.surfaceType),
    page_url: pageUrl ?? surface.normalizedUrl ?? surface.url,
    policyAliasUrls: aliasUrls,
    policy_alias_urls: aliasUrls,
    parentObservationId: surface.parentObservationId ?? null,
    parent_observation_id: surface.parentObservationId ?? null,
    parentSurfaceUrl: surface.parentSurfaceUrl ?? null,
    parent_surface_url: surface.parentSurfaceUrl ?? null,
    traversalDepth: surface.traversalDepth,
    traversal_depth: surface.traversalDepth,
    selectionReasonCodes: surface.selectionReasonCodes ?? [],
    selection_reason_codes: surface.selectionReasonCodes ?? [],
    lastUpdatedText: surface.lastUpdatedText ?? null,
    policy_last_updated_text: surface.lastUpdatedText ?? null,
    policyActionableFlags: surface.mentionedControls ?? [],
    policyMentions: (surface.observedTopics ?? []).map((topic) => ({ topic })),
    gdprTransparencyTopicCandidateSummary: (surface.gdprTransparencyTopicCandidates ?? []).slice(0, 16).map((candidate) => ({
      classifierProvenance: candidate.classifierProvenance,
      confidence: candidate.confidence,
      matchedLocale: candidate.matchedLocale,
      matchStrength: candidate.matchStrength,
      productionCredit: candidate.productionCredit,
      topic: candidate.topic
    })),
    policySummaryShort: surface.textExcerpt ?? `${policySurfaceLabel(surface.surfaceType)} retained by local v2 DAG scan.`,
    policy_actionable_flags: surface.mentionedControls ?? [],
    policy_mentions: (surface.observedTopics ?? []).map((topic) => ({ topic })),
    policy_summary_short: surface.textExcerpt ?? `${policySurfaceLabel(surface.surfaceType)} retained by local v2 DAG scan.`
  }));
  const signalRows = (runtimeEvidenceReportable && hasPromotionGradePreconsentTracking ? [
    {
      category: "privacy",
      key: "privacy.preconsent_tracking_detected",
      label: "Pre-consent tracking detected",
      primaryCategory: "privacy_consent_user_choice",
      primaryCategoryDescription: "Consent, preference, and user-choice signals",
      primaryCategoryLabel: "Privacy consent & user choice",
      subcategory: "consent",
      value: true,
      valueType: "boolean"
    },
    {
      category: "privacy",
      key: "tracking_before_consent_detected",
      label: "Tracking before consent detected",
      primaryCategory: "privacy_consent_user_choice",
      primaryCategoryDescription: "Consent, preference, and user-choice signals",
      primaryCategoryLabel: "Privacy consent & user choice",
      subcategory: "consent",
      value: true,
      valueType: "boolean"
    }
  ] : []) satisfies ScanDetailResponse["signals"];
  const unreliableRuntimeSignalKeys = new Set([
    "privacy.preconsent_tracking_detected",
    "tracking_before_consent_detected",
    "third_party_cookie_set_before_consent"
  ]);
  const baseSignals = runtimeEvidenceReportable
    ? scanRecord.signals
    : scanRecord.signals.filter((signal) => !unreliableRuntimeSignalKeys.has(signal.key));
  const existingSignalKeys = new Set(baseSignals.map((signal) => signal.key));
  const materializedSignals = [
    ...baseSignals,
    ...signalRows.filter((signal) => !existingSignalKeys.has(signal.key))
  ];
  const preconsentViolations = runtimeEvidenceReportable ? reportableVendorRows
    .filter((vendor) => promotionGradeVendorNames.includes(vendor.vendorName))
    .map((vendor) => ({
    collectionEndpointType: vendor.collectionEndpointType,
    confidence: vendor.confidence,
    detectionSource: vendor.detectionSource,
    evidenceUrls: promotionGradePreconsentRequestUrls
      .filter((url) => vendor.scriptHost && url.includes(vendor.scriptHost))
      .slice(0, 5),
    firstPartyOrThirdParty: vendor.firstPartyOrThirdParty,
    matchedSignatureId: vendor.matchedSignatureId,
    observedVia: vendor.observedVia,
    scriptHost: vendor.scriptHost,
    vendorDisplayCategory: vendor.vendorDisplayCategory,
    vendorCategory: vendor.vendorCategory,
    vendorName: vendor.vendorName
  })) : [];

  return {
    ...scanRecord,
    accessPostureSummary: !localV2NoGo
      ? {
          ...scanRecord.accessPostureSummary,
          accessPostureClass: "tolerant",
          blockPageClassification: null,
          blockVendorGuess: null,
          homepageFetchStatus: "success",
          pagesScanned: Math.max(scanRecord.scan.pagesScanned, 1),
          finalEffectiveUrl: canonicalDocumentUrl,
          stopTier: null,
          stopOutcomeTitle: null,
          stopReason: null,
          stopReviewTitle: null,
          whatThisMeans: [],
          interruptionLabel: null,
          interruptionReason: null
        }
      : scanRecord.accessPostureSummary,
    pageEvidence: scanRecord.pageEvidence,
    policyEnrichment: mergePolicyEnrichmentRows(
      [...scanRecord.policyEnrichment, ...policyEnrichmentRows],
      canonicalDocumentUrl,
    ),
    preconsentViolations: runtimeEvidenceReportable
      ? (scanRecord.preconsentViolations.length > 0 ? scanRecord.preconsentViolations : preconsentViolations)
      : [],
    primaryPolicyEnrichment: scanRecord.primaryPolicyEnrichment ?? policyEnrichmentRows.find((row) => row.pageType === "privacy_policy") ?? policyEnrichmentRows[0] ?? null,
    runtimeArtifacts,
    retainedPrivacyNotice: noticeCapture,
    ...(runtimeArtifacts.accessibilityAudit ? {
      accessibilityRuleExamples: accessibilityExamples(runtimeArtifacts.accessibilityAudit.observation),
      accessibilityRuleCounts: accessibilityExamples(runtimeArtifacts.accessibilityAudit.observation).map(example => ({
        ruleCode: example.ruleCode, ruleGroup: example.ruleGroup, severity: example.severity, instanceCount: example.nodeCount,
      })),
    } : {}),
    scan: {
      ...scanRecord.scan,
      pagesScanned: localV2NoGo ? 0 : Math.max(scanRecord.scan.pagesScanned, 1)
    },
    signals: materializedSignals,
    snapshot,
    trackerVendors: runtimeEvidenceReportable
      ? (inventoryVendorRows.length > 0 ? inventoryVendorRows : scanRecord.trackerVendors)
      : []
  };
}

export function buildGpcResponseRuntimeProjection(
  bundle: Pick<CanonicalEvidenceBundle, "gpcResponseAssessment" | "gpcMeasurementInventory" | "gpcActivityComparison" | "gpcCmpStateComparison" | "gpcCmpPairBlocker"> & Partial<Pick<CanonicalEvidenceBundle, "scanId">>,
): {
  gpcResponseAssessment?: CanonicalEvidenceBundle["gpcResponseAssessment"];
  gpcMeasurementInventory?: CanonicalEvidenceBundle["gpcMeasurementInventory"];
  gpc_response_assessment?: CanonicalEvidenceBundle["gpcResponseAssessment"];
  californiaGpcPotentialRiskAssessment?: CaliforniaPotentialRiskAssessment | null;
  gpcActivityComparison?: CanonicalEvidenceBundle["gpcActivityComparison"];
  gpcCmpStateComparison?: CanonicalEvidenceBundle["gpcCmpStateComparison"];
  gpcCmpPairBlocker?: CanonicalEvidenceBundle["gpcCmpPairBlocker"];
} {
  const activityComparison = bundle.gpcResponseAssessment && bundle.scanId
    ? readGpcActivityComparison(bundle.gpcActivityComparison, bundle.gpcResponseAssessment, bundle.scanId) : undefined;
  const cmpStateComparison = bundle.gpcResponseAssessment && bundle.scanId
    ? readBoundGpcCmpStateComparison(bundle.gpcCmpStateComparison, bundle.gpcResponseAssessment, bundle.scanId) : undefined;
  const cmpBlocker = cmpStateComparison ? undefined : bundle.gpcCmpStateComparison
    ? "report_binding_rejected" : bundle.gpcCmpPairBlocker;
  const potentialRisk = assessGpcPotentialRisk(bundle.gpcResponseAssessment);
  return bundle.gpcResponseAssessment
    ? {
        gpcResponseAssessment: bundle.gpcResponseAssessment,
        gpc_response_assessment: bundle.gpcResponseAssessment,
        ...(bundle.gpcResponseAssessment.contractVersion === "certscore.gpc-response-assessment.v3" &&
          bundle.gpcMeasurementInventory && bundle.gpcMeasurementInventory.scanId === bundle.scanId &&
          bundle.gpcMeasurementInventory.sourceSha256 === bundle.gpcResponseAssessment.observation?.sourceSha256
          ? {gpcMeasurementInventory: bundle.gpcMeasurementInventory} : {}),
        ...(potentialRisk ? {californiaGpcPotentialRiskAssessment:potentialRisk} : {}),
        ...(cmpStateComparison ? {gpcCmpStateComparison: cmpStateComparison} : {}),
        ...(cmpBlocker ? {gpcCmpPairBlocker: cmpBlocker} : {}),
        ...(activityComparison ? { gpcActivityComparison: activityComparison } : {}),
      }
    : {};
}

// Bump whenever materialization semantics change. This cache contains the
// fully derived report detail, so retaining an older entry can cause a
// projection repair to persist stale evidence even after the projector is
// deployed.
const LOCAL_V2_DAG_REPORT_MATERIALIZATION_CACHE_VERSION = "local-v2-report-materialization-v53";
const LOCAL_V2_DAG_REPORT_MATERIALIZATION_CACHE_TTL_MS = 60 * 60 * 1_000;
const LOCAL_V2_DAG_REPORT_MATERIALIZATION_CACHE_MAX_ENTRIES = 6;
const localV2DagReportMaterializationCache = new BoundedPromiseCache<string, ScanDetailResponse>({
  maxEntries: LOCAL_V2_DAG_REPORT_MATERIALIZATION_CACHE_MAX_ENTRIES,
  onEvent: ({ key, outcome, size }) => {
    console.warn(JSON.stringify({
      cacheKeyHash: createHash("sha256").update(key).digest("hex").slice(0, 12),
      cacheSize: size,
      event: "app.scan_detail.local_v2_cache",
      outcome
    }));
  },
  ttlMs: LOCAL_V2_DAG_REPORT_MATERIALIZATION_CACHE_TTL_MS
});

async function loadLocalV2DagRemoteArtifacts(input: {
  readBundle: () => Promise<CanonicalEvidenceBundle | null>;
  readGeometry: (manifest: Record<string, unknown> | null) => Promise<Record<string, unknown> | null>;
  readManifest: () => Promise<Record<string, unknown> | null>;
  readPolicyTextArtifacts?: (
    bundle: CanonicalEvidenceBundle,
    manifest: Record<string, unknown> | null
  ) => Promise<ReadonlyMap<string, RetainedPolicyTextArtifactEvidence>>;
}) {
  // Start the largest object immediately. The geometry pointer depends on the
  // small manifest, but geometry itself does not depend on the bundle. Starting
  // it as soon as the manifest resolves removes a full S3 request from the
  // critical path.
  const bundlePromise = input.readBundle();
  const manifestPromise = input.readManifest();
  const geometryPromise = manifestPromise.then((manifest) => input.readGeometry(manifest));
  const policyTextArtifactsPromise = input.readPolicyTextArtifacts
    ? Promise.all([bundlePromise, manifestPromise]).then(([bundle, manifest]) =>
        bundle ? input.readPolicyTextArtifacts!(bundle, manifest) : undefined
      )
    : Promise.resolve(undefined);
  const [bundle, consentControlGeometryEvidence, manifest, policyTextArtifactsById] = await Promise.all([
    bundlePromise,
    geometryPromise,
    manifestPromise,
    policyTextArtifactsPromise
  ]);
  return {
    bundle,
    consentControlGeometryEvidence,
    manifest,
    ...(policyTextArtifactsById ? { policyTextArtifactsById } : {})
  };
}

async function materializeLocalV2DagScanDetailUncached(
  scanRecord: ScanDetailResponse,
  options: { requireBundle?: boolean; artifactTransfer?: unknown } = {}
): Promise<ScanDetailResponse> {
  const timed = <T>(label: string, operation: () => Promise<T>) =>
    withServerTiming(label, operation, { scanId: scanRecord.scan.id });
  const input = getLocalV2DagReportInput(scanRecord);
  if (!input || scanRecord.scan.status !== "completed") {
    return scanRecord;
  }
  const transferStartedAt = performance.now();
  const transferredBytes = verifyReportArtifactTransfer({
    transfer: options.artifactTransfer, scanId: scanRecord.scan.id,
    bundle: input.scanArtifactUri && input.scanArtifactSha256 && input.scanArtifactSizeBytes
      ? { uri: input.scanArtifactUri, sha256: input.scanArtifactSha256, sizeBytes: input.scanArtifactSizeBytes } : null,
    manifest: input.manifestArtifactUri && input.manifestArtifactSha256 && input.manifestArtifactSizeBytes
      ? { uri: input.manifestArtifactUri, sha256: input.manifestArtifactSha256, sizeBytes: input.manifestArtifactSizeBytes } : null,
  });
  if (options.artifactTransfer !== undefined) console.info(JSON.stringify({
    event: "scan.report_artifact_transfer", scanId: scanRecord.scan.id,
    verifiedArtifacts: transferredBytes.size, durationMs: Math.round(performance.now() - transferStartedAt),
  }));
  const shouldReadLocalOutDir = shouldReadLocalV2DagReportOutDir(input);
  let bundle: CanonicalEvidenceBundle | null;
  let consentControlGeometryEvidence: Record<string, unknown> | null;
  let remoteManifest: Record<string, unknown> | null = null;
  let policyTextArtifactsById: ReadonlyMap<string, RetainedPolicyTextArtifactEvidence> | undefined;
  const verifiedArtifactChainAvailable = hasVerifiedRemoteReportArtifactChain(input);
  if (shouldReadLocalOutDir && input.outDir) {
    [bundle, consentControlGeometryEvidence, remoteManifest] = await timed(
      "app.scan_detail.local_v2_artifacts.local",
      async () => {
        const localManifestPromise = readLocalV2DagManifest(input.outDir!, verifiedArtifactChainAvailable ? {
          expectedSha256: input.manifestArtifactSha256,
          expectedSizeBytes: input.manifestArtifactSizeBytes,
          strictPublication: options.requireBundle,
        } : {});
        const [localBundle, localGeometryEvidence, localManifest] = await Promise.all([
          readLocalV2DagBundle(input.outDir!, verifiedArtifactChainAvailable ? {
            expectedSha256: input.scanArtifactSha256,
            expectedSizeBytes: input.scanArtifactSizeBytes,
            strictPublication: options.requireBundle,
          } : {}),
          localManifestPromise.then(manifest => readLocalV2ConsentControlGeometry(input.outDir!, manifest, verifiedArtifactChainAvailable)),
          localManifestPromise,
        ]);
        return [localBundle, localGeometryEvidence, localManifest] as const;
      }
    );
    if (bundle && remoteManifest && verifiedArtifactChainAvailable) {
      const verifiedLocalBundle = bundle;
      const verifiedLocalManifest = remoteManifest;
      policyTextArtifactsById = await timed(
        "app.scan_detail.local_v2_artifact.policy_text_mirror",
        () => loadVerifiedLocalPolicyTextArtifacts({
          bundle: verifiedLocalBundle,
          localOutDir: input.outDir!,
          manifest: verifiedLocalManifest,
        }),
      );
    }
  } else {
    const remoteArtifacts = await timed(
      "app.scan_detail.local_v2_artifacts.remote",
      () => loadLocalV2DagRemoteArtifacts({
        readBundle: () => input.scanArtifactUri
          ? timed("app.scan_detail.local_v2_artifact.bundle", () =>
              readLocalV2DagBundleFromS3({
                expectedSha256: input.scanArtifactSha256,
                expectedSizeBytes: input.scanArtifactSizeBytes,
                uri: input.scanArtifactUri!,
                transferredBytes,
                strictPublication: options.requireBundle,
              })
            )
          : Promise.resolve(null),
        readGeometry: (manifest) => {
          const geometryArtifact = getLocalV2DagAuxiliaryArtifact(
            manifest,
            "ConsentControlGeometryEvidence.json"
          );
          return geometryArtifact
            ? timed("app.scan_detail.local_v2_artifact.geometry", async () =>
                bindNarrowGeometry(withVerifiedConsentVisualSource(await readLocalV2ConsentControlGeometryFromS3(geometryArtifact), manifest, geometryArtifact.sha256 ?? null),
                  verifiedArtifactChainAvailable ? manifest : null, geometryArtifact.sha256 ?? null, geometryArtifact.sizeBytes ?? null)
              )
            : Promise.resolve(null);
        },
        readManifest: () => input.manifestArtifactUri
          ? timed("app.scan_detail.local_v2_artifact.manifest", () =>
              readLocalV2DagManifestFromS3({
                expectedSha256: input.manifestArtifactSha256,
                expectedSizeBytes: input.manifestArtifactSizeBytes,
                uri: input.manifestArtifactUri!,
                transferredBytes,
                strictPublication: options.requireBundle,
              })
            )
          : Promise.resolve(null),
        readPolicyTextArtifacts: (verifiedBundle, manifest) => timed(
          "app.scan_detail.local_v2_artifact.policy_text",
          () => loadVerifiedPolicyTextArtifacts({ bundle: verifiedBundle, manifest })
        )
      })
    );
    bundle = remoteArtifacts.bundle;
    consentControlGeometryEvidence = remoteArtifacts.consentControlGeometryEvidence;
    remoteManifest = remoteArtifacts.manifest;
    policyTextArtifactsById = remoteArtifacts.policyTextArtifactsById;
  }
  if (
    !bundle &&
    (
      options.requireBundle ||
      (!shouldReadLocalOutDir && Boolean(input.scanArtifactUri && input.scanArtifactSha256))
    )
  ) {
    throw new Error(`Required local v2 DAG evidence bundle was unavailable for scan ${scanRecord.scan.id}.`);
  }
  return bundle
    ? timed("app.scan_detail.local_v2_projection", async () =>
        buildMaterializedLocalV2Detail(scanRecord, bundle, {
          auditComparison: buildAuditComparisonDelivery({
            sourcesVerified:verifiedArtifactChainAvailable && remoteManifest!==null,
            scanId:scanRecord.scan.id,createdAt:scanRecord.scan.createdAt,bundle,manifest:remoteManifest,
            bundleSha256:input.scanArtifactSha256,manifestSha256:input.manifestArtifactSha256,
          }),
          consentControlGeometryEvidence,
          ...(!shouldReadLocalOutDir && verifiedArtifactChainAvailable && remoteManifest &&
            remoteManifest.scanId === scanRecord.scan.id &&
            getRecord(remoteManifest, "pointers")?.manifestUri === input.manifestArtifactUri &&
            getRecord(remoteManifest, "pointers")?.scanArtifactUri === input.scanArtifactUri &&
            input.scanArtifactUri?.endsWith(`/${scanRecord.scan.id}/CanonicalEvidenceBundle.json`) &&
            input.manifestArtifactUri?.endsWith(`/${scanRecord.scan.id}/LocalV2DagLambdaManifest.json`) &&
            input.scanArtifactUri.slice(0, input.scanArtifactUri.lastIndexOf("/")) ===
              input.manifestArtifactUri.slice(0, input.manifestArtifactUri.lastIndexOf("/"))
            ? { verifiedNoticeManifest: remoteManifest } : {}),
          gdprTransparencyEvidenceProfile: input.gdprTransparencyEvidenceProfile,
          retainedScreenshotManifest: shouldReadLocalOutDir && verifiedArtifactChainAvailable ? remoteManifest : null,
          localOutDir: shouldReadLocalOutDir ? input.outDir : null,
          policyTextEvidenceContext: {
            artifactsById: policyTextArtifactsById,
            generatedAt: bundle.completedAt,
            localOutDir: shouldReadLocalOutDir ? input.outDir : null,
            scanId: bundle.scanId,
            sourceBundle: shouldReadLocalOutDir && verifiedArtifactChainAvailable
              ? {
                  schemaVersion: bundle.schemaVersion,
                  sha256: input.scanArtifactSha256!,
                  sizeBytes: input.scanArtifactSizeBytes!,
                  uri: input.scanArtifactUri!,
                  verificationStatus: "verified",
                }
              : shouldReadLocalOutDir
              ? {
                  schemaVersion: bundle.schemaVersion,
                  verificationStatus: "local_unverified",
                }
              : input.scanArtifactSha256 && input.scanArtifactSizeBytes !== null && input.scanArtifactUri
                ? {
                    schemaVersion: bundle.schemaVersion,
                    sha256: input.scanArtifactSha256,
                    sizeBytes: input.scanArtifactSizeBytes,
                    uri: input.scanArtifactUri,
                    verificationStatus: "verified",
                  }
                : {
                    schemaVersion: bundle.schemaVersion,
                    verificationStatus: "unavailable",
                  },
          },
          scanArtifactUri: input.scanArtifactUri
        })
      )
    : scanRecord;
}

export async function materializeLocalV2DagScanDetail(
  scanRecord: ScanDetailResponse,
  options: { requireBundle?: boolean; artifactTransfer?: unknown } = {}
): Promise<ScanDetailResponse> {
  const input = getLocalV2DagReportInput(scanRecord);
  if (!input || scanRecord.scan.status !== "completed") {
    return scanRecord;
  }

  // Production Lambda artifacts are immutable once their verified SHA is
  // recorded. Deduplicate the derived report in-process by scan and artifact
  // version so report navigation does not reread S3 and repeat the full
  // projection. The record is intentionally not sent through Next's data cache:
  // evidence-rich scans can exceed that cache's 2 MB item limit. Local/test
  // records without a verified artifact identity stay uncached so fixtures and
  // local out-dir development remain fully deterministic.
  const unverifiedLocalOutDirActive =
    shouldReadLocalV2DagReportOutDir(input) &&
    !hasVerifiedRemoteReportArtifactChain(input);
  if (unverifiedLocalOutDirActive || !input.scanArtifactUri || !input.scanArtifactSha256) {
    return materializeLocalV2DagScanDetailUncached(scanRecord, options);
  }

  const reportGeneration = getScanReportProjectionGeneration(scanRecord);
  const cacheKey = [
    LOCAL_V2_DAG_REPORT_MATERIALIZATION_CACHE_VERSION,
    scanRecord.scan.id,
    input.scanArtifactSha256,
    input.manifestArtifactSha256 ?? "no-manifest",
    getProductionPolicyModelReviewRevision(scanRecord.runtimeArtifacts),
    createHash("sha256").update(JSON.stringify(scanRecord.runtimeArtifacts?.privacyAuditEvidence ?? null)).digest("hex").slice(0, 16),
    reportGeneration.eventCount,
    reportGeneration.latestEventId ?? "no-events",
    options.requireBundle === true ? "required" : "optional"
  ].join(":");
  return localV2DagReportMaterializationCache.getOrCreate(
    cacheKey,
    () => materializeLocalV2DagScanDetailUncached(scanRecord, options)
  );
}

export async function loadSinglePageFormSnapshot(scanRecord: ScanDetailResponse, formRef: string) {
  if (!/^(?:after_accept:)?collection_form_\d+$/.test(formRef) || scanRecord.scan.status !== "completed") return null;
  const input = getLocalV2DagReportInput(scanRecord);
  if (!input?.scanArtifactSha256 || !input.scanArtifactSizeBytes) return null;
  const verification = { expectedSha256: input.scanArtifactSha256, expectedSizeBytes: input.scanArtifactSizeBytes };
  const bundle = shouldReadLocalV2DagReportOutDir(input) && input.outDir
    ? await readLocalV2DagBundle(input.outDir, verification)
    : input.scanArtifactUri ? await readLocalV2DagBundleFromS3({ ...verification, uri: input.scanArtifactUri }) : null;
  if (!bundle || bundle.scanId !== scanRecord.scan.id) return null;
  if (formRef.startsWith("after_accept:")) {
    const row = projectPostAcceptForms(scanRecord).rows.find(row => row.form.formRef === formRef.slice("after_accept:".length));
    if (row?.snapshot.status !== "available" || !bundle.postAcceptEvidence || bundle.postAcceptEvidence.parentScanId !== scanRecord.scan.id) return null;
    const pointer = getLocalV2DagLambdaArtifactPointer(scanRecord, "postAcceptPacketUri");
    if (!pointer?.sha256 || !pointer.sizeBytes || pointer.sha256 !== row.captureProvenance?.packetSha256) return null;
    const raw = shouldReadLocalV2DagReportOutDir(input) && input.outDir
      ? JSON.parse(verifyLocalV2DagLambdaArtifactBody({
          body: await readFile(path.join(input.outDir, "lanes", "accept_observation", "PostAcceptEvidencePacket.json")),
          expectedSha256: pointer.sha256, expectedSizeBytes: pointer.sizeBytes,
        }).toString("utf8")) as unknown
      : await readLocalV2DagJsonArtifactFromS3({ uri:pointer.uri, expectedSha256:pointer.sha256, expectedSizeBytes:pointer.sizeBytes });
    const packet = postAcceptEvidencePacketSchema.safeParse(raw);
    if (!packet.success || packet.data.parentScanId !== scanRecord.scan.id) return null;
    return verifiedPostAcceptFormSnapshotForRow(packet.data, row);
  }
  return verifiedFormSnapshots(bundle).find(item => item.snapshot.formRef === formRef)?.bytes ?? null;
}

export const localV2DagReportPerformanceTestHelpers = {
  loadLocalV2DagRemoteArtifacts,
  readLocalV2DagBundleFromS3,
  readLocalV2DagManifestFromS3,
  shouldReadLocalV2DagReportOutDir
};
