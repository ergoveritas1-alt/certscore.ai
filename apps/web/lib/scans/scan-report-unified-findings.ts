import {
  REPORT_PRIMARY_PILLARS,
  getReportEvidenceCategoriesForSection,
  getReportSectionsForPillar,
  getReportSignalsForEvidenceCategory,
  type PreviewSampleFinding,
  type ReportEvidenceCategoryDefinition,
  type ReportPrimaryPillarDefinition,
  type ReportSectionDefinition
} from "@website-signal-risk-scanner/shared";
import { classifyConsentControlLabel, consentControlAssessmentSchema } from "@certscore/contracts";
import type { ScanDetailResponse } from "../../server/scans/get-scan-by-id";
import { buildValidationFindingLookup } from "./validation-review-linking";
import { buildUnifiedFindingDisplayPackets } from "./unified-findings";
import type { UnifiedFindingDisplayPacket } from "./unified-findings";
import type { NormalizedConcern } from "./normalized-concerns";
import {
  dedupeHeadlineFindings,
  deriveConsentAuditFindings
} from "./consent-audit-findings";
import {
  buildPreconsentEvidenceQualityFallback,
  createHybridRuntimeEvidenceProjectionCache,
  getHybridDerivedSignalValue,
  getHybridSignalFallbackEvidence,
  type HybridRuntimeEvidenceProjectionCache
} from "./hybrid-runtime-evidence";
import { deriveHighRiskTrackingContext } from "./high-risk-tracking-context";
import {
  evaluatePolicyBehaviorContradictionEvidence,
  evaluatePolicyRuntimeAlignmentReviewEvidence,
  getAllowedConflictType,
  getContradictionEvidenceBundle,
  isSpecificPolicyBehaviorPolicySnippet,
  type PolicyBehaviorConflictClaimType,
  type PolicyBehaviorConflictType,
  type PolicyBehaviorRuntimeObservationType
} from "./contradiction-evidence-contract";
import { REJECT_TRACKING_CONFIRMATION_MIN_MS } from "./reject-tracking-policy";
import {
  createReportSignalValueIndexes,
  findMergedSignalValue,
  getReportSignalValue,
  isSignalValuePopulated
} from "./report-signal-values";
import {
  getPolicyEvidenceSnippets,
  getPolicyPageType,
  getPolicyPageUrl,
  getPolicySummaryText
} from "./policy-enrichment-row";
import { normalizePolicySnippet } from "./policy-snippet-normalization";
import { isPromotionGradePreconsentRequestRow } from "./preconsent-public-evidence";
import { evaluateConsentSurfaceGate } from "./promotion-evidence-contracts";
import {
  buildReviewFindings,
  buildSectionReviewIssues,
  createScanReportReviewFindingContext,
  formatReviewIssueDescription,
  type AccessibilityIssueRow,
  type AccessibilityRuleEvidenceRow,
  type CanonicalReviewFinding,
  type CanonicalSignalItem,
  type PolicyBehaviorContradiction,
  type PreconsentViolationRow,
  type ScanReportReviewIssueRow
} from "./scan-report-review-findings";
import { groupSnapshotFieldsByPrimaryCategory } from "./signal-taxonomy";
import { buildRuntimeCookieInventory, type RuntimeCookieEvidenceRow } from "./runtime-cookie-evidence";
import { evaluateCookieRetentionReview } from "./cookie-retention-review";
import { MAX_RETAINED_COOKIE_RETENTION_ROWS, RETAINED_COOKIE_RETENTION_VERSION } from "./retained-cookie-retention-evidence";
import { evaluateRuntimeVendorDisclosureEvidence, getRuntimeVendorDisclosureEvidence } from "./runtime-vendor-disclosure";

export type ScanReportUnifiedFindingSectionDraft = {
  categories?: Array<{
    category: ReportEvidenceCategoryDefinition;
    emptySignalCount?: number;
    items: CanonicalSignalItem[];
    reviewFindings: CanonicalReviewFinding[];
  }>;
  issueFindings?: CanonicalReviewFinding[];
  pillar?: ReportPrimaryPillarDefinition;
  section?: ReportSectionDefinition;
  sectionCategoryIds: Set<string>;
};

export type ScanReportUnifiedFindingState = {
  allReviewFindingCandidates?: CanonicalReviewFinding[];
  derivedContext: {
    accessibilityIssueRows: AccessibilityIssueRow[];
    accessibilityRuleEvidenceRows: AccessibilityRuleEvidenceRow[];
    consentAuditFindings: PreviewSampleFinding[];
    policyBehaviorContradictions: PolicyBehaviorContradiction[];
    preconsentViolationRows: PreconsentViolationRow[];
    prioritizedAccessibilityRuleRows: AccessibilityRuleEvidenceRow[];
    scanReportReviewIssues: ScanReportReviewIssueRow[];
    taxonomySnapshotSections: Array<{ description: string; fields: string[]; title: string }>;
  };
  globalUnifiedFindings: UnifiedFindingDisplayPacket[];
  normalizedConcerns?: NormalizedConcern[];
  sectionDrafts: Array<{
    pillar?: ReportPrimaryPillarDefinition;
    sections: ScanReportUnifiedFindingSectionDraft[];
  }>;
};

export type ScanReportUnifiedFindingStateDependencies = {
  createHybridRuntimeEvidenceProjectionCache?: (
    runtimeArtifacts: Record<string, unknown> | null | undefined
  ) => HybridRuntimeEvidenceProjectionCache;
  deriveAccessibilityIssueRows: (snapshot: Record<string, unknown>) => AccessibilityIssueRow[];
  deriveAccessibilityRuleEvidenceRows: (input: {
    examples: NonNullable<ScanDetailResponse["accessibilityRuleExamples"]>;
    ruleCounts: NonNullable<ScanDetailResponse["accessibilityRuleCounts"]>;
    runtimeArtifacts?: Record<string, unknown> | null;
  }) => AccessibilityRuleEvidenceRow[];
  deriveConsentAuditFindings: (
    snapshot: Record<string, unknown> | null,
    runtimeArtifacts: Record<string, unknown> | null
  ) => PreviewSampleFinding[];
  derivePolicyBehaviorContradictions: (input: {
    mergedSignals: ScanDetailResponse["mergedSignals"];
    primaryPolicyEnrichment: ScanDetailResponse["primaryPolicyEnrichment"];
    policyEnrichments: ScanDetailResponse["policyEnrichment"];
    preconsentViolations: PreconsentViolationRow[];
    runtimeArtifacts: Record<string, unknown> | null;
    snapshot: Record<string, unknown> | null;
    trackerVendors: ScanDetailResponse["trackerVendors"];
  }) => PolicyBehaviorContradiction[];
  derivePreconsentViolationRows: (input: {
    persistedViolations: ScanDetailResponse["preconsentViolations"];
    runtimeArtifacts: Record<string, unknown> | null;
    trackerVendors: ScanDetailResponse["trackerVendors"];
  }) => PreconsentViolationRow[];
  filterContradictoryPositiveSurfaceFindings: (findings: UnifiedFindingDisplayPacket[]) => UnifiedFindingDisplayPacket[];
  onPhase?: (phase: string, durationMs: number) => void;
};

function uniqueStrings(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => typeof value === "string" && value.trim().length > 0))];
}

function firstPresent<T>(...values: Array<T | null | undefined>): T | null {
  for (const value of values) {
    if (value !== null && value !== undefined) {
      return value;
    }
  }
  return null;
}

function mergeEvidenceRecords(
  base: Record<string, unknown> | undefined,
  supplement: Record<string, unknown> | undefined
) {
  if (!base && !supplement) {
    return undefined;
  }
  if (!base) {
    return supplement;
  }
  if (!supplement) {
    return base;
  }

  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(supplement)) {
    const existing = merged[key];
    if (Array.isArray(existing) || Array.isArray(value)) {
      merged[key] = uniqueStrings([
        ...(Array.isArray(existing) ? existing.map((entry) => JSON.stringify(entry)) : existing === undefined ? [] : [JSON.stringify(existing)]),
        ...(Array.isArray(value) ? value.map((entry) => JSON.stringify(entry)) : value === undefined ? [] : [JSON.stringify(value)])
      ]).map((entry) => {
        try {
          return JSON.parse(entry) as unknown;
        } catch {
          return entry;
        }
      });
      continue;
    }
    if (
      existing &&
      typeof existing === "object" &&
      !Array.isArray(existing) &&
      value &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      merged[key] = { ...(existing as Record<string, unknown>), ...(value as Record<string, unknown>) };
      continue;
    }
    if (existing === undefined || existing === null || existing === "" || (typeof existing === "number" && !Number.isFinite(existing))) {
      merged[key] = value;
    }
  }

  return merged;
}

function mergeRuntimeCandidateIntoExisting(
  existing: CanonicalReviewFinding,
  runtimeCandidate: CanonicalReviewFinding
): CanonicalReviewFinding {
  return {
    ...existing,
    evidence: uniqueStrings([...(existing.evidence ?? []), ...(runtimeCandidate.evidence ?? [])]),
    fallbackEvidence: mergeEvidenceRecords(existing.fallbackEvidence, runtimeCandidate.fallbackEvidence),
    observedValue: existing.observedValue ?? runtimeCandidate.observedValue,
    severity:
      existing.severity === "high" || runtimeCandidate.severity === "high"
        ? "high"
        : existing.severity === "medium" || runtimeCandidate.severity === "medium"
          ? "medium"
          : existing.severity,
    signalLabel: existing.signalLabel ?? runtimeCandidate.signalLabel,
    signalSource: existing.signalSource ?? runtimeCandidate.signalSource,
    title: existing.title || runtimeCandidate.title
  };
}

function mergeRuntimeDerivedCandidates(
  candidates: CanonicalReviewFinding[],
  runtimeCandidates: CanonicalReviewFinding[]
) {
  const merged = [...candidates];
  for (const runtimeCandidate of runtimeCandidates) {
    const runtimeSignalKey = runtimeCandidate.signalKey ?? runtimeCandidate.fallbackEvidence?.signalKey;
    const existingIndex = merged.findIndex((candidate) => {
      const candidateSignalKey = candidate.signalKey ?? candidate.fallbackEvidence?.signalKey;
      return typeof runtimeSignalKey === "string" && candidateSignalKey === runtimeSignalKey;
    });
    if (existingIndex >= 0) {
      merged[existingIndex] = mergeRuntimeCandidateIntoExisting(merged[existingIndex]!, runtimeCandidate);
    } else {
      merged.push(runtimeCandidate);
    }
  }
  return merged;
}

function getLinkedValidationFindingIds(candidates: CanonicalReviewFinding[]) {
  return new Set(
    candidates
      .map((candidate) => candidate.linkedValidationFinding?.id)
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
  );
}

function getValidationFindingRuleKey(finding: Record<string, unknown>) {
  const ruleKey = finding.ruleKey ?? finding.rule_key;
  return typeof ruleKey === "string" ? ruleKey : null;
}

function getFiniteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function getSnapshotNumber(snapshot: Record<string, unknown>, key: string) {
  return getFiniteNumber(snapshot[key]) ?? 0;
}

function getRecordStringArray(record: Record<string, unknown> | null | undefined, key: string) {
  const value = record?.[key];
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function getRecordArray(record: Record<string, unknown> | null | undefined, key: string) {
  const value = record?.[key];
  return Array.isArray(value) ? value.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)) : [];
}

function getNestedRecord(record: Record<string, unknown> | null | undefined, key: string) {
  const value = record?.[key];
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function getRecordString(row: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    const value = row?.[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function isConcreteHttpEvidenceUrl(value: unknown) {
  if (typeof value !== "string") {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function hostFromUrl(value: string | null) {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function confidenceToNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.min(1, value));
  }
  if (typeof value === "string") {
    if (/^high$/i.test(value)) {
      return 0.9;
    }
    if (/^medium$/i.test(value)) {
      return 0.75;
    }
    if (/^low$/i.test(value)) {
      return 0.45;
    }
  }
  return null;
}

function isPromotionGradeTrackerCategory(value: string | null | undefined) {
  return Boolean(value && /analytics|advertising|marketing|retargeting|session_replay|personalization|tag_manager|tag_management|tracking/i.test(value));
}

function compactPreconsentCookieEvidenceRow(row: RuntimeCookieEvidenceRow) {
  return {
    cookieName: row.cookieName,
    domain: row.domain,
    party: row.party,
    category: row.category,
    initiatorDomain: row.initiatorDomain,
    initiatorVendor: row.initiatorVendor,
    initiatorUrl: row.initiatorUrl,
    responseUrl: row.responseUrl,
    setAtMs: row.setAtMs,
    setMethod: row.setMethod,
    timingBasis: row.timingBasis,
    evidenceGrade: row.evidenceGrade,
    explicitPreconsentEvidence: row.explicitPreconsentEvidence === true,
    timingEvidence:
      row.explicitPreconsentEvidence === true && row.timingEvidence === "initial_cookie_snapshot"
        ? "initial_cookie_snapshot_with_visible_cmp"
        : row.timingEvidence
  };
}

function compactPreconsentViolationEvidenceRow(row: PreconsentViolationRow) {
  return {
    vendorName: row.vendorName,
    vendorCategory: row.vendorCategory,
    scriptHost: row.scriptHost,
    detectionSource: row.detectionSource,
    confidence: row.confidence,
    firstPartyOrThirdParty: row.firstPartyOrThirdParty,
    collectionEndpointType: row.collectionEndpointType,
    matchedSignatureId: row.matchedSignatureId,
    timingEvidence: "before_consent_request",
    evidenceUrls: row.evidenceUrls
  };
}

function getPolicySnippetValues(row: Record<string, unknown> | null) {
  if (!row) {
    return [];
  }

  const snippets = getPolicyEvidenceSnippets(row);
  const snippetValues = snippets && typeof snippets === "object" ? Object.values(snippets) : [];

  return uniqueStrings([
    ...snippetValues.map((value) => (typeof value === "string" ? normalizePolicySnippet(value) : null)),
    getPolicySummaryText(row) ? normalizePolicySnippet(getPolicySummaryText(row) ?? "") : null
  ]);
}

function getPolicyRowNumber(row: Record<string, unknown> | null, keys: string[]) {
  for (const key of keys) {
    const value = row?.[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }

  return null;
}

function getPolicyRowString(row: Record<string, unknown> | null, keys: string[]) {
  for (const key of keys) {
    const value = row?.[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
}

function hasContradictionGradePolicyExtraction(row: Record<string, unknown> | null) {
  const policyPageUrl = row ? getPolicyPageUrl(row) : null;
  const semanticConfidence = getPolicyRowNumber(row, ["policy_semantic_confidence", "policySemanticConfidence"]);
  const coverageRatio = getPolicyRowNumber(row, ["policy_coverage_ratio", "policyCoverageRatio"]);
  const extractionStatus = getPolicyRowString(row, ["policy_extraction_status", "policyExtractionStatus"]) ?? "fetched";
  const snippetCount = getPolicyRowNumber(row, ["policy_snippet_count", "policySnippetCount"]);

  return Boolean(
    policyPageUrl &&
      extractionStatus === "fetched" &&
      (semanticConfidence === null || semanticConfidence >= 0.55) &&
      (coverageRatio === null || coverageRatio >= 0.25) &&
      (snippetCount === null || snippetCount > 0)
  );
}

function deriveConsentGatingPolicyAnchor(row: Record<string, unknown> | null) {
  const snippets = getPolicySnippetValues(row);
  const policyPageUrl = row ? getPolicyPageUrl(row) : null;
  const semanticConfidence = getPolicyRowNumber(row, ["policy_semantic_confidence", "policySemanticConfidence"]);

  if (!hasContradictionGradePolicyExtraction(row)) {
    return null;
  }

  for (const snippet of snippets) {
    const lowerSnippet = snippet.toLowerCase();
    // A clipped excerpt or mere co-occurrence of tracking and consent words
    // cannot support a policy/runtime contradiction.
    if (/(?:\.\.\.|…)$/.test(snippet)) {
      continue;
    }
    const mentionsNonEssential =
      /optional|non[-\s]?essential|analytics|measurement|advertis(?:e|ing)|marketing|tracking|targeting|performance/.test(lowerSnippet);
    const mentionsConsent = /consent|choice|choose|preferences|permission|opt[-\s]?in|accept|agree/.test(lowerSnippet);
    const necessaryOnly =
      /(only|solely|strictly)\s+(necessary|required|essential)/.test(lowerSnippet) ||
      /necessary cookies? (?:only|until|before)/.test(lowerSnippet);
    const necessaryUntilChoice =
      necessaryOnly && /(?:until|before|without|unless).{0,55}(?:consent|choice|permission|opt[-\s]?in)/.test(lowerSnippet);
    const optionalConsentGate =
      /\b(?:only|solely|exclusively)\s+(?:after|with|on\s+(?:the\s+)?basis\s+of)\s+.{0,55}(?:consent|choice|permission|opt[-\s]?in)/.test(lowerSnippet) ||
      /\b(?:analytics|measurement|advertis(?:e|ing)|marketing|tracking|non[-\s]?essential).{0,55}\b(?:requires?|subject to)\s+(?:prior\s+|affirmative\s+|your\s+)?consent/.test(lowerSnippet) ||
      /\b(?:choose|decide)\s+whether.{0,90}(?:analytics|measurement|advertis(?:e|ing)|marketing|tracking|optional).{0,45}(?:enabled|used|activated)/.test(lowerSnippet) ||
      /\b(?:analytics|measurement|advertis(?:e|ing)|marketing|tracking|optional).{0,55}consent[-\s]?based/.test(lowerSnippet);
    let claimType: PolicyBehaviorConflictClaimType | null = null;
    if (necessaryUntilChoice && mentionsConsent) {
      claimType = "only_necessary_cookies_before_choice";
    } else if (mentionsNonEssential && mentionsConsent && optionalConsentGate) {
      const analyticsOnly = /\b(?:analytics|measurement)\b/.test(lowerSnippet) &&
        !/\b(?:marketing|advertis(?:e|ing)|tracking|targeting)\b/.test(lowerSnippet);
      if (analyticsOnly) {
        claimType = isSpecificPolicyBehaviorPolicySnippet(snippet, "no_optional_analytics_before_consent")
          ? "no_optional_analytics_before_consent"
          : null;
      } else {
        claimType = "no_marketing_tracking_before_consent";
      }
    }

    if (!claimType) {
      continue;
    }

    return {
      claimType,
      confidence: semanticConfidence ?? 0.82,
      extractionStatus: "fetched",
      normalizedClaim: snippet,
      snippet,
      sourceUrl: policyPageUrl
    };
  }

  return null;
}

export function deriveConsentGatingPolicyAnchorFromRows(rows: Array<Record<string, unknown>>) {
  const privacyPolicyAnchor = rows
    .filter((row) => getPolicyPageType(row) === "privacy_policy" || getPolicyPageType(row) === "cookie_policy")
    .map((row) => deriveConsentGatingPolicyAnchor(row))
    .find(Boolean);
  if (privacyPolicyAnchor) {
    return privacyPolicyAnchor;
  }

  return rows.map((row) => deriveConsentGatingPolicyAnchor(row)).find(Boolean) ?? null;
}

function derivePreconsentObservationType(
  preconsentRows: Array<{ vendorCategory: string; vendorName: string }>
): PolicyBehaviorRuntimeObservationType | null {
  const categories = preconsentRows
    .map((row) => (typeof row.vendorCategory === "string" ? row.vendorCategory.toLowerCase() : ""))
    .filter((value) => value.length > 0);
  const vendorNames = preconsentRows
    .map((row) => (typeof row.vendorName === "string" ? row.vendorName.toLowerCase() : ""))
    .filter((value) => value.length > 0);
  const haystack = [...categories, ...vendorNames].join(" ");

  if (/advertis|marketing|adtech|retarget|targeting|social|doubleclick|facebook|linkedin|reddit|tiktok|snap/.test(haystack)) {
    return "marketing_vendor_fired_pre_consent";
  }
  if (/analytics|measurement|session[_\s-]?replay|replay|hotjar|clarity|fullstory|google analytics|ga4/.test(haystack)) {
    return "analytics_vendor_fired_pre_consent";
  }

  return null;
}

function derivePolicyBehaviorContradictions(input: {
  mergedSignals?: Array<{
    key: string;
    value: boolean | number | string | string[] | null;
    selectedPopulation?: { value?: boolean | number | string | string[] | null } | null;
  }>;
  primaryPolicyEnrichment?: Record<string, unknown> | null;
  policyEnrichments: Array<Record<string, unknown>>;
  preconsentViolations: Array<{
    evidenceUrls: string[];
    scriptHost?: string | null;
    vendorCategory: string;
    vendorName: string;
  }>;
  runtimeArtifacts: Record<string, unknown> | null;
  snapshot: Record<string, unknown> | null;
  trackerVendors: Array<{
    beforeConsent: boolean | null;
    vendorCategory: string;
    vendorName: string;
  }>;
}): PolicyBehaviorContradiction[] {
  const privacyEnrichment =
    input.primaryPolicyEnrichment ??
    input.policyEnrichments.find((row) => getPolicyPageType(row) === "privacy_policy") ??
    input.policyEnrichments[0] ??
    null;
  const contradictions: PolicyBehaviorContradiction[] = [];
  const trackerVendors = input.trackerVendors.map((tracker) => tracker.vendorName);
  const advertisingVendors = input.trackerVendors
    .filter((tracker) => tracker.vendorCategory === "advertising")
    .map((tracker) => tracker.vendorName);
  const sessionReplayVendors = input.trackerVendors
    .filter((tracker) => tracker.vendorCategory === "session_replay")
    .map((tracker) => tracker.vendorName);
  const preconsentVendors = input.preconsentViolations.map((row) => row.vendorName);
  const preconsentEvidence = [...new Set(input.preconsentViolations.flatMap((row) => row.evidenceUrls))];
  const hasPolicyBehaviorConflict =
    input.snapshot?.policy_behavior_conflict_detected === true || input.snapshot?.policyBehaviorConflictDetected === true;
  const mergedPolicyFlags = findMergedSignalValue(input.mergedSignals, "policyActionableFlags");
  const policyFlags = Array.isArray(mergedPolicyFlags)
    ? mergedPolicyFlags.filter((value): value is string => typeof value === "string")
    : [];
  const mergedPolicyDoNotSell = findMergedSignalValue(input.mergedSignals, "policyDoNotSell");
  const policyDoNotSell = typeof mergedPolicyDoNotSell === "string" ? mergedPolicyDoNotSell : "unknown";
  const policyPageUrl = privacyEnrichment ? getPolicyPageUrl(privacyEnrichment) : null;
  const policySummary = privacyEnrichment ? getPolicySummaryText(privacyEnrichment) : null;
  const consentGatingAnchor = deriveConsentGatingPolicyAnchorFromRows(input.policyEnrichments);

  if (preconsentVendors.length > 0) {
    const conflictRows = consentGatingAnchor?.claimType === "no_optional_analytics_before_consent"
      ? input.preconsentViolations.filter((row) => derivePreconsentObservationType([row]) === "analytics_vendor_fired_pre_consent")
      : input.preconsentViolations;
    const conflictVendors = conflictRows.map((row) => row.vendorName);
    const conflictEvidence = [...new Set(conflictRows.flatMap((row) => row.evidenceUrls))];
    const runtimeObservationType = derivePreconsentObservationType(conflictRows);
    const conflictType = consentGatingAnchor
      ? getAllowedConflictType(consentGatingAnchor.claimType, runtimeObservationType)
      : null;
    const hasConcreteRuntimeRequest = conflictEvidence.some((url) => /^https?:\/\//i.test(url));
    const preconsentScriptHosts = uniqueStrings(conflictRows.map((row) => row.scriptHost));
    const conflictSupportsPromotion = Boolean(
      consentGatingAnchor?.sourceUrl &&
        consentGatingAnchor.snippet &&
        runtimeObservationType &&
        conflictType &&
        hasConcreteRuntimeRequest &&
        conflictVendors.length > 0
    );
    const policyClaim =
      consentGatingAnchor?.normalizedClaim ??
      "The policy and consent surface imply tracking should begin only after a valid consent interaction.";
    const runtimeSummary = conflictVendors.length > 0
      ? `Trackers fired on first render before consent interaction: ${conflictVendors.join(", ")}.`
      : "No classified runtime request matched the retained policy claim.";

    contradictions.push({
      title: "Consent-gated tracking claim conflicts with runtime behavior",
      status: "violation risk",
      severity: "high",
      claim: policyClaim,
      observedBehavior: runtimeSummary,
      evidence: conflictEvidence.slice(0, 3),
      policyPageUrl: consentGatingAnchor?.sourceUrl ?? policyPageUrl,
      policyClaimType: consentGatingAnchor?.claimType ?? null,
      policyConfidence: consentGatingAnchor?.confidence ?? null,
      policyExtractionStatus: consentGatingAnchor?.extractionStatus ?? null,
      policySnippet: consentGatingAnchor?.snippet ?? null,
      policySummary,
      relatedVendors: conflictVendors,
      runtimeConfidence: hasConcreteRuntimeRequest ? 0.82 : 0.5,
      runtimeObservationType,
      runtimePhase: "pre_consent",
      runtimeScriptHosts: preconsentScriptHosts,
      runtimeSummary,
      runtimeVendors: conflictVendors,
      conflictReasoning:
        consentGatingAnchor && runtimeObservationType
          ? "The policy anchor describes consent-gated non-essential tracking, while runtime evidence shows tracker requests before consent."
          : runtimeSummary,
      conflictSupportsPromotion,
      conflictType,
      supportingSignals: uniqueStrings([
        "consent_gating_claim",
        ...preconsentScriptHosts.map((host) => `preconsent_script_host:${host}`)
      ])
    });
  }

  if ((policyDoNotSell === "present_link" || policyDoNotSell === "present_text") && advertisingVendors.length > 0) {
    contradictions.push({
      title: "Do-not-sell / sharing disclosure conflicts with observed adtech stack",
      status: "likely contradiction",
      severity: "medium",
      claim: "The policy makes an explicit do-not-sell or sharing disclosure, which raises the bar for consistency around third-party marketing data use.",
      observedBehavior: `Advertising or retargeting vendors were observed at runtime: ${advertisingVendors.join(", ")}.`,
      evidence: advertisingVendors.slice(0, 4),
      policyPageUrl,
      policySnippet: "The policy makes an explicit do-not-sell or sharing disclosure, which raises the bar for consistency around third-party marketing data use.",
      policySummary,
      relatedVendors: advertisingVendors,
      runtimeSummary: `Advertising or retargeting vendors were observed at runtime: ${advertisingVendors.join(", ")}.`,
      runtimeVendors: advertisingVendors,
      supportingSignals: [policyDoNotSell]
    });
  }

  if (hasPolicyBehaviorConflict || policyFlags.includes("policy_behavior_conflict_candidate")) {
    const relatedVendors = uniqueStrings([...advertisingVendors, ...sessionReplayVendors, ...preconsentVendors]).slice(0, 6);

    contradictions.push({
      title: "Policy/behavior conflict detected",
      status: "contradiction",
      severity: "high",
      claim: "Observed runtime behavior appears to conflict with policy representations about tracking or third-party data use.",
      observedBehavior:
        advertisingVendors.length > 0
          ? `Observed adtech vendors include ${advertisingVendors.join(", ")}${sessionReplayVendors.length > 0 ? `; session replay tooling includes ${sessionReplayVendors.join(", ")}.` : "."}`
          : trackerVendors.length > 0
            ? `Observed tracker vendors include ${trackerVendors.slice(0, 6).join(", ")}.`
            : "The scan flagged a policy/behavior conflict based on runtime evidence and policy semantics.",
      evidence: [...preconsentEvidence.slice(0, 2), ...advertisingVendors.slice(0, 2), ...sessionReplayVendors.slice(0, 1)].slice(0, 4),
      policyPageUrl,
      policySnippet: "Observed runtime behavior appears to conflict with policy representations about tracking or third-party data use.",
      policySummary,
      relatedVendors,
      runtimeSummary:
        advertisingVendors.length > 0
          ? `Observed adtech vendors include ${advertisingVendors.join(", ")}${sessionReplayVendors.length > 0 ? `; session replay tooling includes ${sessionReplayVendors.join(", ")}.` : "."}`
          : trackerVendors.length > 0
            ? `Observed tracker vendors include ${trackerVendors.slice(0, 6).join(", ")}.`
            : "The scan flagged a policy/behavior conflict based on runtime evidence and policy semantics.",
      runtimeVendors: relatedVendors,
      supportingSignals: uniqueStrings([
        hasPolicyBehaviorConflict ? "policy_behavior_conflict_detected" : null,
        policyFlags.includes("policy_behavior_conflict_candidate") ? "policy_behavior_conflict_candidate" : null
      ])
    });
  }

  return contradictions.filter(
    (row, index, rows) =>
      rows.findIndex((candidate) => candidate.title === row.title && candidate.observedBehavior === row.observedBehavior) === index
  );
}

function derivePreconsentViolationRows(input: {
  persistedViolations: ScanDetailResponse["preconsentViolations"];
  runtimeArtifacts: Record<string, unknown> | null;
  trackerVendors: ScanDetailResponse["trackerVendors"];
}): PreconsentViolationRow[] {
  const runtimeRows = deriveRuntimePreconsentViolationRows(input);
  const persistedRows = input.persistedViolations.map(normalizePreconsentViolationRow).filter(
    (row): row is PreconsentViolationRow => row !== null
  );
  if (persistedRows.length === 0) {
    return runtimeRows;
  }

  const mergedRows = mergePreconsentViolationRows(persistedRows, runtimeRows);
  // A vendor/category label without a retained request anchor is review context,
  // not promotion-grade proof of pre-consent tracking. Runtime-derived rows can
  // supply that anchor only after passing the canonical request evidence gate.
  return mergedRows.filter((row) => row.evidenceUrls.some(isConcreteHttpEvidenceUrl));
}

function normalizePreconsentViolationRow(value: unknown): PreconsentViolationRow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const row = value as Record<string, unknown>;
  const vendorName = getRecordString(row, ["vendorName", "vendor_name"]);
  const vendorCategory = getRecordString(row, ["vendorCategory", "vendor_category"]) ?? "unknown";
  if (!vendorName) {
    return null;
  }

  return {
    collectionEndpointType: getRecordString(row, ["collectionEndpointType", "collection_endpoint_type"]),
    confidence: confidenceToNumber(row.confidence),
    detectionSource: getRecordString(row, ["detectionSource", "detection_source"]),
    evidenceUrls: uniqueStrings(getRecordStringArray(row, "evidenceUrls").concat(getRecordStringArray(row, "evidence_urls"))),
    firstPartyOrThirdParty: getRecordString(row, ["firstPartyOrThirdParty", "first_party_or_third_party"]),
    matchedSignatureId: getRecordString(row, ["matchedSignatureId", "matched_signature_id"]),
    scriptHost: getRecordString(row, ["scriptHost", "script_host"]),
    vendorCategory,
    vendorName
  };
}

function deriveRuntimePreconsentViolationRows(input: {
  runtimeArtifacts: Record<string, unknown> | null;
  trackerVendors: ScanDetailResponse["trackerVendors"];
}): PreconsentViolationRow[] {
  const runtimeArtifactRows = deriveRuntimeArtifactPreconsentViolationRows(input.runtimeArtifacts);
  const baselineTrackerVendors = getRecordStringArray(input.runtimeArtifacts, "consent_baseline_tracker_vendor_names");
  const baselineEvidenceUrls = getRecordStringArray(input.runtimeArtifacts, "consent_baseline_tracker_evidence_urls");
  const baselineScriptHosts = getRecordStringArray(input.runtimeArtifacts, "consent_baseline_tracker_script_hosts");
  const highRiskContext = deriveHighRiskTrackingContext({
    runtimeArtifacts: input.runtimeArtifacts,
    evidenceUrls: baselineEvidenceUrls
  });
  const synthesizedHighRiskVendors = highRiskContext.highRiskVendors.filter(
    (vendor) => !baselineTrackerVendors.some((name) => name.toLowerCase() === vendor.name.toLowerCase())
  );
  const vendorNames = uniqueStrings([
    ...baselineTrackerVendors,
    ...synthesizedHighRiskVendors.map((vendor) => vendor.name)
  ]);

  const baselineRows = vendorNames.map((vendorName) => {
    const tracker = input.trackerVendors.find((candidate) => candidate.vendorName === vendorName);
    const highRiskVendor = synthesizedHighRiskVendors.find((candidate) => candidate.name === vendorName);
    const vendorEvidenceUrls = baselineEvidenceUrls.filter((url) => {
      const lowerUrl = url.toLowerCase();
      const lowerVendor = vendorName.toLowerCase();

      if (lowerVendor.includes("linkedin")) {
        return lowerUrl.includes("linkedin") || lowerUrl.includes("licdn");
      }
      if (lowerVendor.includes("google")) {
        return lowerUrl.includes("google") || lowerUrl.includes("doubleclick") || lowerUrl.includes("googletagmanager");
      }
      if (lowerVendor.includes("marketo")) {
        return lowerUrl.includes("marketo") || lowerUrl.includes("munchkin");
      }
      if (lowerVendor.includes("reddit")) {
        return lowerUrl.includes("reddit");
      }
      if (lowerVendor.includes("clarity")) {
        return lowerUrl.includes("clarity");
      }

      if (highRiskVendor) {
        return highRiskVendor.evidence.some((evidence) => lowerUrl.includes(evidence.toLowerCase())) ||
          lowerUrl.includes(lowerVendor.replace(/\s+|\/.*/g, ""));
      }

      return lowerUrl.includes(lowerVendor.replace(/\s+/g, ""));
    });

    return {
      collectionEndpointType: tracker?.collectionEndpointType ?? "unknown",
      confidence: tracker?.confidence ?? (highRiskVendor ? 0.86 : 0),
      detectionSource: tracker?.detectionSource ?? "runtime_audit",
      evidenceUrls: vendorEvidenceUrls.length > 0 ? vendorEvidenceUrls : highRiskVendor?.evidence.filter((value) => /^https?:\/\//i.test(value)) ?? [],
      firstPartyOrThirdParty: "unknown",
      matchedSignatureId: tracker?.matchedSignatureId ?? null,
      scriptHost:
        tracker?.scriptHost ??
        baselineScriptHosts.find((host) => host && host.toLowerCase().includes(vendorName.toLowerCase().replace(/\s+/g, ""))) ??
        highRiskVendor?.evidence.find((value) => !/^https?:\/\//i.test(value)) ??
        null,
      vendorCategory: tracker?.vendorCategory ?? highRiskVendor?.category ?? "unknown",
      vendorName
    };
  });

  return mergePreconsentViolationRows(runtimeArtifactRows, baselineRows);
}

function deriveRuntimeArtifactPreconsentViolationRows(runtimeArtifacts: Record<string, unknown> | null): PreconsentViolationRow[] {
  const hybridRuntimeEvidence =
    getNestedRecord(runtimeArtifacts, "hybridRuntimeEvidence") ??
    getNestedRecord(runtimeArtifacts, "hybrid_runtime_evidence");
  const fallback = buildPreconsentEvidenceQualityFallback(runtimeArtifacts);
  const requestPurposeRows = [
    ...getRecordArray(runtimeArtifacts, "requestPurposeClassificationConfidence"),
    ...getRecordArray(runtimeArtifacts, "request_purpose_classification_confidence"),
    ...getRecordArray(hybridRuntimeEvidence, "requestPurposeClassificationConfidence"),
    ...getRecordArray(hybridRuntimeEvidence, "request_purpose_classification_confidence"),
    ...getRecordArray(fallback, "requestPurposeClassificationConfidence")
  ];
  const state0Rows = [
    ...getRecordArray(hybridRuntimeEvidence, "preconsentState0RequestObservations"),
    ...getRecordArray(hybridRuntimeEvidence, "preconsent_state0_request_observations")
  ];

  const requestViolationRows = requestPurposeRows.flatMap((row) => {
    const requestUrl = getRecordString(row, ["requestUrl", "request_url", "url"]);
    const vendorName = getRecordString(row, ["vendor", "vendorName", "vendor_name"]);
    const vendorCategory = getRecordString(row, ["category", "vendorCategory", "vendor_category"]) ?? "unknown";
    const confidence = confidenceToNumber(row.confidence ?? row.score) ?? 0;
    const essentiality = getRecordString(row, ["essentiality"]);
    const runtimePhase = getRecordString(row, ["runtimePhase", "runtime_phase", "timingStatus", "timing_status"]);

    const promotionGrade = isPromotionGradePreconsentRequestRow({
      ...row,
      category: vendorCategory,
      confidence,
      essentiality,
      requestUrl,
      runtimePhase,
      vendor: vendorName
    });
    if (!promotionGrade) {
      return [];
    }
    const concreteRequestUrl = requestUrl ?? "";
    const concreteVendorName = vendorName ?? "";
    const numericConfidence = confidence ?? 0.8;

    return [
      {
        collectionEndpointType: "direct_third_party",
        confidence: numericConfidence,
        detectionSource: getRecordString(row, ["classificationBasis", "classification_basis", "evidenceSource", "evidence_source"]) ?? "request_purpose_classification",
        evidenceUrls: [concreteRequestUrl],
        firstPartyOrThirdParty: "third_party",
        matchedSignatureId: getRecordString(row, ["matchedSignatureId", "matched_signature_id"]),
        scriptHost: getRecordString(row, ["hostname", "host"]) ?? hostFromUrl(concreteRequestUrl),
        vendorCategory,
        vendorName: concreteVendorName
      }
    ];
  });
  const state0ViolationRows = state0Rows.flatMap((row) => {
    const requestUrl = getRecordString(row, ["requestUrl", "request_url", "url"]);
    const vendorName = getRecordString(row, ["vendor", "vendorName", "vendor_name"]);
    const vendorCategory = getRecordString(row, ["category", "vendorCategory", "vendor_category"]) ?? "unknown";
    const confidence = confidenceToNumber(row.confidence ?? row.score) ?? 0;
    const classification = getRecordString(row, ["classification"]);
    const runtimePhase = getRecordString(row, ["runtimePhase", "runtime_phase"]);

    if (
      !requestUrl ||
      !isConcreteHttpEvidenceUrl(requestUrl) ||
      !vendorName ||
      classification === "service_classified" ||
      confidence < 0.7 ||
      runtimePhase !== "pre_consent" ||
      !isPromotionGradeTrackerCategory(vendorCategory)
    ) {
      return [];
    }
    const concreteRequestUrl = requestUrl;
    const concreteVendorName = vendorName;

    return [
      {
        collectionEndpointType: "direct_third_party",
        confidence,
        detectionSource: getRecordString(row, ["evidenceSource", "evidence_source"]) ?? "state0_request_capture",
        evidenceUrls: [concreteRequestUrl],
        firstPartyOrThirdParty: "third_party",
        matchedSignatureId: getRecordString(row, ["matchedSignatureId", "matched_signature_id"]),
        scriptHost: getRecordString(row, ["hostname", "host"]) ?? hostFromUrl(concreteRequestUrl),
        vendorCategory,
        vendorName: concreteVendorName
      }
    ];
  });
  return mergePreconsentViolationRows(requestViolationRows, state0ViolationRows);
}

function mergePreconsentViolationRows(...rowSets: PreconsentViolationRow[][]) {
  const rows = new Map<string, PreconsentViolationRow>();
  for (const row of rowSets.flat()) {
    const vendorName = typeof row.vendorName === "string" ? row.vendorName.trim() : "";
    if (!vendorName) {
      continue;
    }
    const key = vendorName.toLowerCase();
    const existing = rows.get(key);
    if (!existing) {
      rows.set(key, {
        ...row,
        evidenceUrls: uniqueStrings(row.evidenceUrls),
        vendorName
      });
      continue;
    }

    rows.set(key, {
      ...existing,
      collectionEndpointType:
        existing.collectionEndpointType && existing.collectionEndpointType !== "unknown"
          ? existing.collectionEndpointType
          : row.collectionEndpointType,
      confidence: Math.max(existing.confidence ?? 0, row.confidence ?? 0),
      detectionSource:
        existing.detectionSource && existing.detectionSource !== "runtime_audit"
          ? existing.detectionSource
          : row.detectionSource,
      evidenceUrls: uniqueStrings([...existing.evidenceUrls, ...row.evidenceUrls]),
      firstPartyOrThirdParty:
        existing.firstPartyOrThirdParty && existing.firstPartyOrThirdParty !== "unknown"
          ? existing.firstPartyOrThirdParty
          : row.firstPartyOrThirdParty,
      matchedSignatureId: existing.matchedSignatureId ?? row.matchedSignatureId,
      scriptHost: existing.scriptHost ?? row.scriptHost,
      vendorCategory: existing.vendorCategory !== "unknown" ? existing.vendorCategory : row.vendorCategory,
      vendorName: existing.vendorName || vendorName
    });
  }

  return [...rows.values()];
}

function deriveAccessibilityIssueRows(snapshot: Record<string, unknown>): AccessibilityIssueRow[] {
  const rows = [
    {
      key: "contrast",
      count: getSnapshotNumber(snapshot, "wcag_contrast_failures_count"),
      description: "Contrast failures can make text and controls hard to perceive for low-vision users.",
      label: "Contrast failures"
    },
    {
      key: "alt",
      count: getSnapshotNumber(snapshot, "wcag_missing_alt_count"),
      description: "Missing alt text reduces screen-reader access to informative images.",
      label: "Missing alt text"
    },
    {
      key: "navigation",
      count: getSnapshotNumber(snapshot, "wcag_keyboard_navigation_issue_count") + getSnapshotNumber(snapshot, "wcag_focus_indicator_issue_count"),
      description: "Keyboard/focus issues make navigation harder without a mouse.",
      label: "Navigation issues"
    },
    {
      key: "aria",
      count: getSnapshotNumber(snapshot, "wcag_aria_error_count"),
      description: "ARIA issues can break semantics or assistive-technology interpretation.",
      label: "ARIA problems"
    },
    {
      key: "labels",
      count: getSnapshotNumber(snapshot, "wcag_form_label_error_count"),
      description: "Form label issues make inputs less understandable and harder to complete.",
      label: "Form label issues"
    }
  ].filter((row) => row.count > 0);

  return rows.sort((left, right) => right.count - left.count);
}

function getAccessibilityRuleMetadata(ruleCode: string, ruleGroup: string) {
  const metadataByRuleCode: Record<string, { criteria: string[]; family: string; impact: string; remediation: string }> = {
    "color-contrast": {
      criteria: ["WCAG 1.4.3", "WCAG 1.4.11"],
      family: "Contrast",
      impact: "Low-vision users may struggle to read text or distinguish controls.",
      remediation: "Adjust foreground, background, and focus-state contrast on primary UI elements."
    },
    "image-alt": {
      criteria: ["WCAG 1.1.1"],
      family: "Alt text",
      impact: "Screen-reader users may miss meaningful image content.",
      remediation: "Add descriptive alt text for informative images and empty alt text for decorative images."
    },
    label: {
      criteria: ["WCAG 1.3.1", "WCAG 3.3.2"],
      family: "Form labels",
      impact: "Inputs become harder to understand and complete with assistive technology.",
      remediation: "Associate visible labels or robust accessible names with every user-input control."
    },
    "aria-valid-attr-value": {
      criteria: ["WCAG 4.1.2"],
      family: "ARIA",
      impact: "Broken ARIA values can confuse assistive technologies or invalidate semantics.",
      remediation: "Correct invalid ARIA attributes and values to restore reliable semantics."
    },
    "aria-required-attr": {
      criteria: ["WCAG 4.1.2"],
      family: "ARIA",
      impact: "Missing required ARIA attributes can break expected component behavior for assistive technology.",
      remediation: "Add the required ARIA attributes for each custom widget pattern."
    },
    "button-name": {
      criteria: ["WCAG 4.1.2", "WCAG 2.4.4"],
      family: "Navigation",
      impact: "Unnamed controls create ambiguity for screen-reader and keyboard users.",
      remediation: "Ensure every actionable control has a clear accessible name."
    },
    "link-name": {
      criteria: ["WCAG 2.4.4", "WCAG 4.1.2"],
      family: "Navigation",
      impact: "Links without names make navigation and page comprehension harder.",
      remediation: "Provide descriptive visible or accessible names for each link target."
    }
  };

  const metadataByRuleGroup: Record<string, { criteria: string[]; family: string; impact: string; remediation: string }> = {
    alt: {
      criteria: ["WCAG 1.1.1"],
      family: "Alt text",
      impact: "Non-text content is less accessible to screen-reader users.",
      remediation: "Add or repair alternative text coverage on meaningful image content."
    },
    contrast: {
      criteria: ["WCAG 1.4.3", "WCAG 1.4.11"],
      family: "Contrast",
      impact: "Insufficient contrast reduces readability and control discoverability.",
      remediation: "Raise text, icon, and control contrast across affected UI states."
    },
    aria: {
      criteria: ["WCAG 4.1.2"],
      family: "ARIA",
      impact: "ARIA implementation issues can break semantics and announcements.",
      remediation: "Repair custom component semantics and invalid ARIA usage."
    },
    label: {
      criteria: ["WCAG 1.3.1", "WCAG 3.3.2"],
      family: "Form labels",
      impact: "Users may not understand what a form control expects.",
      remediation: "Add explicit labels and stable accessible names for each form input."
    },
    keyboard: {
      criteria: ["WCAG 2.1.1", "WCAG 2.4.7"],
      family: "Keyboard",
      impact: "Keyboard users can lose navigation flow or focus visibility.",
      remediation: "Fix keyboard navigation traps, missing focus styles, and tab order issues."
    },
    focus: {
      criteria: ["WCAG 2.4.7"],
      family: "Keyboard",
      impact: "Users may lose sight of where focus is on the page.",
      remediation: "Restore strong visible focus indicators on interactive elements."
    },
    landmark: {
      criteria: ["WCAG 1.3.1"],
      family: "Navigation",
      impact: "Missing landmarks reduce efficient page navigation for assistive technology.",
      remediation: "Add and validate landmark roles for major page regions."
    },
    heading: {
      criteria: ["WCAG 1.3.1", "WCAG 2.4.6"],
      family: "Structure",
      impact: "Heading structure problems make pages harder to navigate and understand.",
      remediation: "Repair heading levels and page outline consistency."
    },
    link: {
      criteria: ["WCAG 2.4.4"],
      family: "Navigation",
      impact: "Weak or missing link names make navigation ambiguous.",
      remediation: "Use descriptive link text and accessible names."
    }
  };

  return (
    metadataByRuleCode[ruleCode] ??
    metadataByRuleGroup[ruleGroup] ?? {
      criteria: ["WCAG review needed"],
      family: "Other",
      impact: "Automated accessibility issues were detected in this rule family.",
      remediation: "Review the affected components and validate the issue against the relevant WCAG success criteria."
    }
  );
}

function deriveAccessibilityRuleEvidenceRows(input: {
  examples: NonNullable<ScanDetailResponse["accessibilityRuleExamples"]>;
  ruleCounts: NonNullable<ScanDetailResponse["accessibilityRuleCounts"]>;
  runtimeArtifacts?: Record<string, unknown> | null;
}): AccessibilityRuleEvidenceRow[] {
  const axeEvidenceRows = getRuntimeObjectArray(input.runtimeArtifacts ?? null, [
    "accessibilityAxeEvidence",
    "accessibility_axe_evidence"
  ]);
  const axeEvidenceByRuleAndPage = new Map<string, Record<string, unknown>>();
  for (const row of axeEvidenceRows) {
    const ruleId = getRuntimeString(row, ["ruleId", "rule_id", "ruleCode", "rule_code"]);
    const pageUrl = getRuntimeString(row, ["pageUrl", "page_url"]);
    if (ruleId && pageUrl) {
      axeEvidenceByRuleAndPage.set(`${ruleId.toLowerCase()}|${pageUrl.toLowerCase()}`, row);
    }
  }

  if (input.examples.length > 0) {
    return input.examples.map((example) => {
      const metadata = getAccessibilityRuleMetadata(example.ruleCode, example.ruleGroup);
      const weightedPriority =
        (example.severity === "high" ? 30 : example.severity === "medium" ? 20 : 10) + Math.min(example.nodeCount, 25);
      const ruleCode = typeof example.ruleCode === "string" ? example.ruleCode : "";
      const pageUrl = typeof example.pageUrl === "string" ? example.pageUrl : "";
      const axeEvidence = ruleCode && pageUrl
        ? axeEvidenceByRuleAndPage.get(`${ruleCode.toLowerCase()}|${pageUrl.toLowerCase()}`)
        : undefined;
      const representativeNodes = getRuntimeObjectArray(axeEvidence ?? null, [
        "representativeNodes",
        "representative_nodes"
      ]);

      return {
        ...example,
        ...metadata,
        instanceCount: example.nodeCount,
        ...(representativeNodes.length > 0 ? { representativeNodes } : {}),
        weightedPriority
      };
    });
  }

  return input.ruleCounts.map((rule) => {
    const metadata = getAccessibilityRuleMetadata(rule.ruleCode, rule.ruleGroup);
    const weightedPriority =
      (rule.severity === "high" ? 30 : rule.severity === "medium" ? 20 : 10) + Math.min(rule.instanceCount, 25);

    return {
      ...rule,
      ...metadata,
      description: null,
      help: null,
      helpUrl: null,
      impact: null,
      nodeCount: rule.instanceCount,
      pageUrl: null,
      representativeSelectors: [],
      severity: rule.severity,
      weightedPriority
    };
  });
}

function getRuntimeObject(input: Record<string, unknown> | null, keys: string[]) {
  for (const key of keys) {
    const value = input?.[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return null;
}

function getRuntimeObjectArray(input: Record<string, unknown> | null, keys: string[]) {
  for (const key of keys) {
    const value = input?.[key];
    if (Array.isArray(value)) {
      return value.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object" && !Array.isArray(entry));
    }
  }
  return [];
}

function getRuntimeNumber(row: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function normalizeRequestPurposeClassificationRow(row: Record<string, unknown>) {
  const requestUrl = getRuntimeString(row, ["requestUrl", "request_url", "url"]);
  const confidence = getRuntimeNumber(row, ["confidence", "score"]);
  const runtimePhase = getRuntimeString(row, ["runtimePhase", "runtime_phase", "timingStatus", "timing_status"]);
  return {
    ...row,
    category: getRuntimeString(row, ["category", "vendorCategory", "vendor_category"]) ?? row.category,
    classification: getRuntimeString(row, ["classification"]),
    classificationBasis:
      getRuntimeString(row, ["classificationBasis", "classification_basis", "evidenceSource", "evidence_source"]) ??
      row.classificationBasis,
    confidence,
    essentiality: getRuntimeString(row, ["essentiality"]),
    hostname: getRuntimeString(row, ["hostname", "host"]) ?? row.hostname,
    requestUrl,
    runtimePhase,
    tsMs: getRuntimeNumber(row, ["tsMs", "ts_ms", "firstSeenMs", "first_seen_ms", "timestampMs", "timestamp_ms"]) ?? row.tsMs,
    vendor: getRuntimeString(row, ["vendor", "vendorName", "vendor_name", "name"]) ?? row.vendor
  };
}

function getNativeContradictionPacketSources(runtimeArtifacts: Record<string, unknown> | null) {
  return [
    runtimeArtifacts,
    getRuntimeObject(runtimeArtifacts, ["hybridRuntimeEvidence", "hybrid_runtime_evidence"]),
    getRuntimeObject(runtimeArtifacts, ["sanitizedNetworkEvidence", "sanitized_network_evidence"])
  ].filter((source): source is Record<string, unknown> => Boolean(source));
}

function hasNativeContradictionPacketTriplet(source: Record<string, unknown>) {
  return (
    getRuntimeObjectArray(source, ["policyClaimCandidates", "policy_claim_candidates"]).length > 0 &&
    getRuntimeObjectArray(source, ["runtimeBehaviorArtifacts", "runtime_behavior_artifacts"]).length > 0
  );
}

function hasPolicyRuntimeAlignmentReviewBridge(source: Record<string, unknown>) {
  return evaluatePolicyRuntimeAlignmentReviewEvidence(source).eligible;
}

function hasRejectPathUnavailableClassification(path: Record<string, unknown> | null) {
  const classification = getRuntimeString(path, [
    "rejectPathAvailabilityClassification",
    "reject_path_availability_classification"
  ]);
  return (
    classification === "complete_reject_path_not_detected" ||
    classification === "reject_path_test_failed" ||
    getRuntimeBoolean(path, ["completeRejectPathDetected", "complete_reject_path_detected"]) === false ||
    getRuntimeBoolean(path, ["completeRejectPathAvailable", "complete_reject_path_available"]) === false ||
    getRuntimeBoolean(path, ["rejectEquivalentFound", "reject_equivalent_found"]) === false
  );
}

function hasConcreteRejectPathShape(path: Record<string, unknown> | null) {
  if (!path) {
    return false;
  }
  const layerInspected = getRuntimeString(path, ["layerInspected", "layer_inspected"]);
  const choiceAsymmetry = getRuntimeString(path, ["choiceAsymmetry", "choice_asymmetry"]);
  const rejectClickDepth = getRuntimeNumber(path, ["rejectClickDepth", "reject_click_depth", "observedRejectPathDepth", "observed_reject_path_depth"]);
  const preferencesRequiredBeforeReject = getRuntimeBoolean(path, [
    "preferencesRequiredBeforeReject",
    "preferences_required_before_reject"
  ]);
  return (
    layerInspected === "deeper_layer" ||
    choiceAsymmetry === "material" ||
    choiceAsymmetry === "minor" ||
    preferencesRequiredBeforeReject === true ||
    hasRejectPathUnavailableClassification(path) ||
    rejectClickDepth !== null
  );
}

function selectBestRejectPathEvidence(input: {
  retainedConsentUiPathEvidence: Record<string, unknown> | null;
  rejectPath: Record<string, unknown> | null;
}) {
  const rejectAvailability = getRuntimeString(input.rejectPath, ["availability"]);
  const rejectConcrete = hasConcreteRejectPathShape(input.rejectPath);
  const retainedConcrete = hasConcreteRejectPathShape(input.retainedConsentUiPathEvidence);
  if (retainedConcrete && (!rejectConcrete || rejectAvailability === "untested")) {
    return input.retainedConsentUiPathEvidence;
  }
  return input.rejectPath ?? input.retainedConsentUiPathEvidence;
}

function getRuntimeStringArray(input: Record<string, unknown> | null, keys: string[]) {
  const values: string[] = [];
  for (const key of keys) {
    const value = input?.[key];
    if (Array.isArray(value)) {
      values.push(...value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0));
    }
  }
  return [...new Set(values)];
}

function getRuntimeBoolean(input: Record<string, unknown> | null, keys: string[]) {
  for (const key of keys) {
    if (typeof input?.[key] === "boolean") {
      return input[key] as boolean;
    }
  }
  return null;
}

function getRuntimeString(input: Record<string, unknown> | null, keys: string[]) {
  for (const key of keys) {
    const value = input?.[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

function isCredibleRejectControlLabel(label: string | null) {
  if (!label) {
    return false;
  }
  const classification = classifyConsentControlLabel({
    label,
    hasConsentContext: true,
    hasPreferenceContext: true,
  });
  return classification.intent === "reject" && classification.confidence >= 0.5;
}

function hasCredibleRejectInteractionAttribution(
  attribution: Record<string, unknown> | null,
  consentInteraction: Record<string, unknown> | null = null
) {
  const source = attribution ?? consentInteraction;
  if (!source) {
    return false;
  }
  if (getRuntimeBoolean(source, ["finalUrlHostChanged", "final_url_host_changed"]) === true) {
    return false;
  }
  const label = getRuntimeString(source, [
    "clickedLabel",
    "clicked_label",
    "clickedText",
    "clicked_text",
    "controlText",
    "control_text",
    "text",
    "visibleText"
  ]);
  if (label) {
    return isCredibleRejectControlLabel(label);
  }
  const controlRole = getRuntimeString(source, ["controlRole", "control_role"]);
  const controlSource = getRuntimeString(source, ["controlSource", "control_source"]);
  const consentSurfaceDetected =
    getRuntimeBoolean(source, ["consentSurfaceDetected", "consent_surface_detected"]) === true ||
    /cmp_|consent|cookie|privacy/i.test(controlSource ?? "");
  if (consentSurfaceDetected && /^(reject|toggle|save)$/i.test(controlRole ?? "")) {
    return true;
  }
  const actionType = getRuntimeString(source, ["actionType", "action_type", "consentActionType"]);
  return /^(reject_all|opt_out|essential_only|save_preferences)$/i.test(actionType ?? "");
}

export function buildRuntimeDerivedReviewFindingCandidates(input: {
  hybridEvidenceCache?: HybridRuntimeEvidenceProjectionCache;
  preconsentViolations: PreconsentViolationRow[];
  runtimeArtifacts: Record<string, unknown> | null;
  scanId?: string;
}): CanonicalReviewFinding[] {
  const candidates: CanonicalReviewFinding[] = [];
  const scanNoGoAssessment = getRuntimeObject(input.runtimeArtifacts, [
    "scanNoGoAssessment",
    "scan_no_go_assessment"
  ]);
  if (scanNoGoAssessment) {
    return candidates;
  }
  const retention = getRuntimeObject(input.runtimeArtifacts, ["retainedCookieRetention"]);
  if (input.scanId && retention?.version === RETAINED_COOKIE_RETENTION_VERSION && retention.scanId === input.scanId &&
      typeof retention.sourceHash === "string" && /^[a-f0-9]{64}$/.test(retention.sourceHash) &&
      Array.isArray(retention.rows) && retention.rows.length <= MAX_RETAINED_COOKIE_RETENTION_ROWS) {
    const fallbackEvidence = { cookieRetentionEvidence: retention.rows, signalKey: "privacy.cookie_retention_lifetime_review_signal" };
    const review = evaluateCookieRetentionReview(fallbackEvidence);
    if (review.disposition === "eligible") {
      candidates.push({
        categoryId: "third_party_network_cookie_surface",
        description: "Long-lived cookie retention review",
        fallbackEvidence,
        id: "runtime-derived-signal-privacy.cookie_retention_lifetime_review_signal",
        linkedValidationFinding: null,
        observedValue: null,
        severity: review.severity,
        signalKey: fallbackEvidence.signalKey,
        signalLabel: "Long-lived cookie retention review",
        signalSource: "runtime_artifact_signal",
        sourceType: "signal",
        title: "Long-lived cookie retention review",
      });
    }
  }
  const visualAccessReview = getRuntimeObject(input.runtimeArtifacts, ["visualAccessReview", "visual_access_review"]);
  const visualAccessGoNoGo = getRuntimeString(visualAccessReview, ["goNoGo", "go_no_go"]);
  const visualAccessPageState = getRuntimeString(visualAccessReview, ["pageState", "page_state"]);
  const visualAccessStatus = getRuntimeString(visualAccessReview, ["status"]);
  if (
    visualAccessReview &&
    visualAccessStatus === "available" &&
    visualAccessPageState === "degraded_but_useful" &&
    visualAccessGoNoGo === "GO"
  ) {
    const ruleKey = "scan_quality.visual_degraded_but_useful";
    const reasonCode = getRuntimeString(visualAccessReview, ["reasonCode", "reason_code"]) ?? ruleKey;
    const shortExplanation =
      getRuntimeString(visualAccessReview, ["shortExplanation", "short_explanation"]) ??
      "Visual access review indicated that the captured page state limits normal scan interpretation.";
    candidates.push({
      categoryId: "manual_review_triggers",
      description: shortExplanation,
      fallbackEvidence: {
        ...visualAccessReview,
        artifactRef: getRuntimeString(visualAccessReview, ["artifactRef", "artifact_ref"]),
        runtimeEvidenceArtifacts: ["scan_runtime_artifacts.visual_access_review"],
        signalKey: ruleKey,
        visualAccessPageState,
        visualAccessReasonCode: reasonCode,
        visualAccessReviewVersion: getRuntimeString(visualAccessReview, ["version"])
      },
      id: `runtime-derived-signal-context.${ruleKey}`,
      linkedValidationFinding: null,
      observedValue: visualAccessGoNoGo,
      severity: visualAccessPageState === "degraded_but_useful" ? "medium" : "high",
      signalKey: ruleKey,
      signalLabel: "Visual access review",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title:
        visualAccessPageState === "degraded_but_useful"
          ? "Visual evidence degraded but usable"
          : "Visual access review no-go"
    });
  }
  const nativeContradictionPacketSource = getNativeContradictionPacketSources(input.runtimeArtifacts).find((source) => {
    if (!hasNativeContradictionPacketTriplet(source)) {
      return false;
    }
    const decision = evaluatePolicyBehaviorContradictionEvidence(source);
    return (
      !decision.eligible &&
      decision.negativeEvidenceFlags.includes("missing_bridge_provenance") &&
      !decision.negativeEvidenceFlags.includes("missing_policy_side_evidence") &&
      !decision.negativeEvidenceFlags.includes("missing_runtime_anchor") &&
      !decision.negativeEvidenceFlags.includes("missing_specific_runtime_artifact") &&
      !decision.negativeEvidenceFlags.includes("boilerplate_policy_anchor") &&
      !decision.negativeEvidenceFlags.includes("weak_policy_anchor")
    );
  });
  const nativeContradictionBundle = getContradictionEvidenceBundle(nativeContradictionPacketSource);
  if (nativeContradictionPacketSource && nativeContradictionBundle) {
    const policyAnchorId = nativeContradictionBundle.conflictBridge.provenance.policyAnchorRef || nativeContradictionBundle.policyAnchor.sourceUrl || "policy";
    const runtimeAnchorId =
      nativeContradictionBundle.conflictBridge.provenance.runtimeAnchorRef ||
      nativeContradictionBundle.runtimeAnchor.requests[0] ||
      nativeContradictionBundle.runtimeAnchor.cookies[0] ||
      nativeContradictionBundle.runtimeAnchor.storageArtifacts[0] ||
      "runtime";
    candidates.push({
      categoryId: "policy_clarity_consistency_review",
      description:
        "Scanner retained a specific policy claim and concrete runtime behavior anchor, but no stable bridge provenance was retained for promotion.",
      fallbackEvidence: {
        ...nativeContradictionPacketSource,
        candidateReviewStatus: "candidate_insufficient_bridge_provenance",
        signalKey: "context.policy_behavior_conflict_detected",
        signalLabel: "Policy/behavior conflict detected",
        signalValue: true,
        unifiedFindingId: "policy_behavior_conflict"
      },
      id: `runtime-derived-signal-context.policy_behavior_conflict_detected.${policyAnchorId}.${runtimeAnchorId}`,
      linkedValidationFinding: null,
      observedValue: "Candidate missing stable bridge provenance",
      severity: "high",
      signalKey: "context.policy_behavior_conflict_detected",
      signalLabel: "Policy/behavior conflict detected",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Policy/behavior conflict detected"
    });
  }

  const nativeAlignmentPacketSource = getNativeContradictionPacketSources(input.runtimeArtifacts).find((source) => {
    if (!hasNativeContradictionPacketTriplet(source)) {
      return false;
    }
    return hasPolicyRuntimeAlignmentReviewBridge(source);
  });
  if (nativeAlignmentPacketSource) {
    candidates.push({
      categoryId: "policy_clarity_consistency_review",
      description:
        "Scanner retained policy disclosure anchors and concrete runtime behavior anchors for policy/runtime alignment review.",
      fallbackEvidence: {
        ...nativeAlignmentPacketSource,
        signalKey: "context.policy_behavior_conflict_detected",
        signalLabel: "Policy/runtime alignment review",
        signalValue: true,
        unifiedFindingId: "policy_behavior_conflict"
      },
      id: "runtime-derived-signal-context.policy_behavior_conflict_detected.policy_runtime_alignment",
      linkedValidationFinding: null,
      observedValue: "Policy/runtime alignment bridge retained",
      severity: "medium",
      signalKey: "context.policy_behavior_conflict_detected",
      signalLabel: "Policy/runtime alignment review",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Policy/runtime alignment review"
    });
  }

  const runtimeVendorDisclosureEvidence = getRuntimeVendorDisclosureEvidence(input.runtimeArtifacts);
  const runtimeVendorDisclosureReview = evaluateRuntimeVendorDisclosureEvidence(
    input.runtimeArtifacts,
    "policy_behavior_conflict"
  );
  if (runtimeVendorDisclosureReview.disposition === "eligible" && runtimeVendorDisclosureReview.evidence.length > 0) {
    const policyUrls = uniqueStrings(
      runtimeVendorDisclosureReview.evidence.flatMap((row) =>
        row.policySurfacesSearched.map((surface) => surface.url ?? null)
      )
    );
    const runtimeVendors = uniqueStrings(
      runtimeVendorDisclosureReview.evidence.flatMap((row) => row.observedRuntimeVendors)
    );
    candidates.push({
      categoryId: "policy_clarity_consistency_review",
      description:
        "Retained policy-search evidence did not clearly match observed runtime vendors or domains, creating a policy/runtime disclosure alignment review signal.",
      fallbackEvidence: {
        runtime_vendor_disclosure_evidence: runtimeVendorDisclosureEvidence,
        consentRelevantTrackingObserved: true,
        observedTrackingVendors: runtimeVendors,
        policyUrls,
        policyPageReviewed: policyUrls.length > 0,
        findingSubtype: ["runtime_vendor_not_disclosed"],
        signalKey: "context.policy_behavior_conflict_detected",
        signalLabel: "Runtime vendor disclosure mismatch",
        signalValue: true,
        unifiedFindingId: "policy_behavior_conflict"
      },
      id: "runtime-derived-signal-context.policy_behavior_conflict_detected.vendor_disclosure",
      linkedValidationFinding: null,
      observedValue: runtimeVendors.join(", ") || "Runtime vendor disclosure mismatch",
      severity: "medium",
      signalKey: "context.policy_behavior_conflict_detected",
      signalLabel: "Runtime vendor disclosure mismatch",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Runtime vendor disclosure mismatch"
    });
  }

  const preconsentEvidenceQuality = buildPreconsentEvidenceQualityFallback(input.runtimeArtifacts);
  const preconsentEvidenceRecord = preconsentEvidenceQuality as Record<string, unknown> | null;
  const hybridRuntimeEvidenceRecord = getRuntimeObject(input.runtimeArtifacts, ["hybridRuntimeEvidence", "hybrid_runtime_evidence"]);
  const consentSurfaceInspection =
    getRuntimeObject(input.runtimeArtifacts, ["consentSurfaceInspection", "consent_surface_inspection"]) ??
    getRuntimeObject(hybridRuntimeEvidenceRecord, ["consentSurfaceInspection", "consent_surface_inspection"]);
  const runtimeCookieInventory = buildRuntimeCookieInventory({
    hybridRuntimeEvidence: hybridRuntimeEvidenceRecord,
    runtimeArtifacts: input.runtimeArtifacts
  });
  const preconsentCookieEvidenceRows = runtimeCookieInventory.beforeConsentRows.map(compactPreconsentCookieEvidenceRow);
  const preconsentViolationEvidenceRows = input.preconsentViolations.map(compactPreconsentViolationEvidenceRow);
  const directConsentTimeline =
    getRuntimeObject(input.runtimeArtifacts, ["consentTimeline", "consent_timeline"]) ??
    getRuntimeObject(hybridRuntimeEvidenceRecord, ["consentTimeline", "consent_timeline"]);
  const derivedConsentTimeline = getRuntimeObject(preconsentEvidenceRecord, ["consentTimeline", "consent_timeline"]);
  const consentTimeline: Record<string, unknown> | null = directConsentTimeline || derivedConsentTimeline
    ? {
        ...derivedConsentTimeline,
        ...directConsentTimeline,
        firstAcceptActionMs: firstPresent(
          directConsentTimeline?.firstAcceptActionMs,
          directConsentTimeline?.first_accept_action_ms,
          derivedConsentTimeline?.firstAcceptActionMs,
          derivedConsentTimeline?.first_accept_action_ms
        ),
        firstCmpVisibleMs: firstPresent(
          directConsentTimeline?.firstCmpVisibleMs,
          directConsentTimeline?.first_cmp_visible_ms,
          derivedConsentTimeline?.firstCmpVisibleMs,
          derivedConsentTimeline?.first_cmp_visible_ms
        ),
        firstConsentSurfaceVisibleMs: firstPresent(
          directConsentTimeline?.firstConsentSurfaceVisibleMs,
          directConsentTimeline?.first_consent_surface_visible_ms,
          derivedConsentTimeline?.firstConsentSurfaceVisibleMs,
          derivedConsentTimeline?.first_consent_surface_visible_ms
        ),
        firstConsentActionMs: firstPresent(
          directConsentTimeline?.firstConsentActionMs,
          directConsentTimeline?.first_consent_action_ms,
          derivedConsentTimeline?.firstConsentActionMs,
          derivedConsentTimeline?.first_consent_action_ms
        ),
        firstNonEssentialRequestMs: firstPresent(
          directConsentTimeline?.firstNonEssentialRequestMs,
          directConsentTimeline?.first_non_essential_request_ms,
          derivedConsentTimeline?.firstNonEssentialRequestMs,
          derivedConsentTimeline?.first_non_essential_request_ms
        ),
        firstRejectActionMs: firstPresent(
          directConsentTimeline?.firstRejectActionMs,
          directConsentTimeline?.first_reject_action_ms,
          derivedConsentTimeline?.firstRejectActionMs,
          derivedConsentTimeline?.first_reject_action_ms
        ),
        firstTrackingCookieSetMs: firstPresent(
          directConsentTimeline?.firstTrackingCookieSetMs,
          directConsentTimeline?.first_tracking_cookie_set_ms,
          derivedConsentTimeline?.firstTrackingCookieSetMs,
          derivedConsentTimeline?.first_tracking_cookie_set_ms
        ),
        firstUserActionMs: firstPresent(
          directConsentTimeline?.firstUserActionMs,
          directConsentTimeline?.first_user_action_ms,
          derivedConsentTimeline?.firstUserActionMs,
          derivedConsentTimeline?.first_user_action_ms
        ),
        timelineConfidence: firstPresent(
          directConsentTimeline?.timelineConfidence,
          directConsentTimeline?.timeline_confidence,
          derivedConsentTimeline?.timelineConfidence,
          derivedConsentTimeline?.timeline_confidence
        )
      }
    : null;
  const directRequestClassifications = [
    ...getRuntimeObjectArray(input.runtimeArtifacts, [
      "requestPurposeClassificationConfidence",
      "request_purpose_classification_confidence"
    ]),
    ...getRuntimeObjectArray(hybridRuntimeEvidenceRecord, [
      "requestPurposeClassificationConfidence",
      "request_purpose_classification_confidence"
    ])
  ];
  const fallbackRequestClassifications = getRuntimeObjectArray(preconsentEvidenceRecord, [
    "requestPurposeClassificationConfidence",
    "request_purpose_classification_confidence"
  ]);
  const requestClassifications =
    (directRequestClassifications.length > 0 ? directRequestClassifications : fallbackRequestClassifications)
      .map(normalizeRequestPurposeClassificationRow);
  const retainedConsentUiPathEvidence = getRuntimeObject(hybridRuntimeEvidenceRecord, [
    "consentUiPathEvidence",
    "consent_ui_path_evidence"
  ]);
  const consentControlAssessmentCandidate =
    getRuntimeObject(input.runtimeArtifacts, ["consentControlAssessment", "consent_control_assessment"]) ??
    getRuntimeObject(hybridRuntimeEvidenceRecord, ["consentControlAssessment", "consent_control_assessment"]);
  const parsedConsentControlAssessment = consentControlAssessmentSchema.safeParse(consentControlAssessmentCandidate);
  const consentControlAssessment = parsedConsentControlAssessment.success
    ? parsedConsentControlAssessment.data
    : null;
  const assessmentControlState = (key: "accept" | "reject" | "options") => {
    const state = consentControlAssessment?.controls[key].state;
    return state === "observed" ? true : state === "not_observed" ? false : undefined;
  };
  const assessmentFirstLayerConsentChoices: Record<string, unknown> | null =
    consentControlAssessment
    ? {
        acceptControlObserved: assessmentControlState("accept"),
        acceptVisibleOnFirstLayer: assessmentControlState("accept"),
        capturedBeforeInteraction: true,
        controlInventoryComplete: consentControlAssessment.coverage.status === "complete",
        layerInspected: consentControlAssessment.coverage.status === "complete" ? "first_layer" : "unknown",
        managePreferencesControlObserved: assessmentControlState("options"),
        rejectControlObserved: assessmentControlState("reject"),
        rejectVisibleOnFirstLayer: assessmentControlState("reject"),
        settingsVisibleOnFirstLayer: assessmentControlState("options"),
      }
    : null;
  const firstLayerConsentChoices =
    assessmentFirstLayerConsentChoices ??
    getRuntimeObject(hybridRuntimeEvidenceRecord, ["firstLayerConsentChoices", "first_layer_consent_choices"]) ??
    getRuntimeObject(retainedConsentUiPathEvidence, ["firstLayerConsentChoices", "first_layer_consent_choices"]) ??
    getRuntimeObject(input.runtimeArtifacts, ["firstLayerConsentChoices", "first_layer_consent_choices"]) ??
    getRuntimeObject(
      getRuntimeObject(input.runtimeArtifacts, ["rejectPathDepthAndAvailability", "reject_path_depth_and_availability"]),
      ["firstLayerConsentChoices", "first_layer_consent_choices"]
    );
  const rejectPath = selectBestRejectPathEvidence({
    retainedConsentUiPathEvidence,
    rejectPath: getRuntimeObject(input.runtimeArtifacts, [
      "rejectPathDepthAndAvailability",
      "reject_path_depth_and_availability"
    ])
  });
  const botBlockChallengeEvidence = getRuntimeObject(input.runtimeArtifacts, [
    "botBlockChallengeEvidence",
    "bot_block_challenge_evidence"
  ]);
  const firstNonEssentialRequestMs = getFiniteNumber(
    consentTimeline?.firstNonEssentialRequestMs ?? consentTimeline?.first_non_essential_request_ms
  );
  const firstCmpVisibleMs = getFiniteNumber(consentTimeline?.firstCmpVisibleMs ?? consentTimeline?.first_cmp_visible_ms);
  const firstConsentSurfaceVisibleMs = getFiniteNumber(
    consentTimeline?.firstConsentSurfaceVisibleMs ?? consentTimeline?.first_consent_surface_visible_ms
  );
  const firstConsentActionMs = getFiniteNumber(consentTimeline?.firstConsentActionMs ?? consentTimeline?.first_consent_action_ms);
  const firstRejectActionMs = getFiniteNumber(consentTimeline?.firstRejectActionMs ?? consentTimeline?.first_reject_action_ms);
  const firstAcceptActionMs = getFiniteNumber(consentTimeline?.firstAcceptActionMs ?? consentTimeline?.first_accept_action_ms);
  const firstUserActionMs = getFiniteNumber(consentTimeline?.firstUserActionMs ?? consentTimeline?.first_user_action_ms);
  const consentSurfaceObserved =
    consentControlAssessment
      ? consentControlAssessment.surface.status === "observed_actionable" ||
        consentControlAssessment.surface.status === "observed_non_actionable"
      : getRuntimeBoolean(input.runtimeArtifacts, [
      "consentSurfaceObserved",
      "consent_surface_observed"
    ]) ??
    getRuntimeBoolean(preconsentEvidenceRecord, [
      "consentSurfaceObserved",
      "consent_surface_observed"
    ]);
  const consentActionableChoiceObserved =
    getRuntimeBoolean(input.runtimeArtifacts, [
      "consentActionableChoiceObserved",
      "consent_actionable_choice_observed"
    ]) ??
    getRuntimeBoolean(preconsentEvidenceRecord, [
      "consentActionableChoiceObserved",
      "consent_actionable_choice_observed"
    ]);
  const consentSurfaceObservedForPath =
    consentSurfaceObserved === true ||
    rejectPath?.unrelatedOverlayClassifier === "consent_surface" ||
    rejectPath?.unrelated_overlay_classifier === "consent_surface" ||
    (
      typeof rejectPath?.blockingEvidenceSource === "string" &&
      /consent/i.test(rejectPath.blockingEvidenceSource)
    ) ||
    (
      typeof rejectPath?.blocking_evidence_source === "string" &&
      /consent/i.test(rejectPath.blocking_evidence_source)
    );
  const consentActionableChoiceObservedForPath =
    consentActionableChoiceObserved === true ||
    Array.isArray(rejectPath?.acceptLabels) && rejectPath.acceptLabels.length > 0 ||
    Array.isArray(rejectPath?.accept_labels) && rejectPath.accept_labels.length > 0 ||
    Array.isArray(rejectPath?.rejectLabels) && rejectPath.rejectLabels.length > 0 ||
    Array.isArray(rejectPath?.reject_labels) && rejectPath.reject_labels.length > 0 ||
    Array.isArray(rejectPath?.preferenceLabels) && rejectPath.preferenceLabels.length > 0 ||
    Array.isArray(rejectPath?.preference_labels) && rejectPath.preference_labels.length > 0 ||
    firstLayerConsentChoices?.settingsVisibleOnFirstLayer === true ||
    firstLayerConsentChoices?.settings_visible_on_first_layer === true ||
    (
      Array.isArray(firstLayerConsentChoices?.normalizedChoices) &&
      firstLayerConsentChoices.normalizedChoices.some((choice) => getRuntimeString(choice, ["action"]) === "settings")
    ) ||
    (
      Array.isArray(firstLayerConsentChoices?.normalized_choices) &&
      firstLayerConsentChoices.normalized_choices.some((choice) => getRuntimeString(choice, ["action"]) === "settings")
    ) ||
    rejectPath?.forcedActionRequired === true ||
    rejectPath?.forced_action_required === true;
  // A scan-level milestone cannot establish when a particular request occurred.
  // Keep untimed classifications untimed so they remain review evidence instead
  // of inheriting the timestamp of an unrelated request.
  const requestClassificationsWithDerivedTiming = requestClassifications;
  const nonEssentialRequestRows = requestClassificationsWithDerivedTiming.filter(isPromotionGradePreconsentRequestRow);
  const concretePreconsentRuntimeUrls = [
    ...new Set(nonEssentialRequestRows.map((row) => String(row.requestUrl)))
  ];
  const unverifiedState0RequestRows = Array.isArray(preconsentEvidenceRecord?.preconsent_state0_request_observations)
    ? (preconsentEvidenceRecord.preconsent_state0_request_observations as unknown[]).filter(
        (value): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value)
      )
    : [];
  const retainedState0RequestRows = unverifiedState0RequestRows.filter(isPromotionGradePreconsentRequestRow);
  const unverifiedState0RequestUrls = unverifiedState0RequestRows
    .flatMap((row) => getRuntimeString(row, ["requestUrl", "request_url", "url"]))
    .filter((value): value is string => Boolean(value && /^https?:\/\//i.test(value)));
  const retainedState0RequestUrls = retainedState0RequestRows
    .flatMap((row) => getRuntimeString(row, ["requestUrl", "request_url", "url"]))
    .filter((value): value is string => Boolean(value && /^https?:\/\//i.test(value)));
  const hasPreconsentSequence =
    firstNonEssentialRequestMs !== null &&
    ((firstConsentSurfaceVisibleMs !== null && firstNonEssentialRequestMs < firstConsentSurfaceVisibleMs) ||
      (firstCmpVisibleMs !== null && firstNonEssentialRequestMs < firstCmpVisibleMs) ||
      (firstConsentActionMs !== null && firstNonEssentialRequestMs < firstConsentActionMs) ||
      (
        consentSurfaceObserved === true &&
        consentActionableChoiceObserved === true &&
        firstConsentActionMs === null &&
        firstRejectActionMs === null &&
        firstAcceptActionMs === null &&
        firstUserActionMs === null
      ) ||
      (
        consentSurfaceInspection?.outcome === "no_surface_observed_complete_coverage" &&
        consentSurfaceInspection?.coverageStatus === "complete" &&
        consentSurfaceInspection?.inspectionCompleted === true &&
        consentSurfaceInspection?.inspectedPreInteraction === true &&
        typeof consentSurfaceInspection?.observedAtMs === "number" &&
        firstNonEssentialRequestMs <= consentSurfaceInspection.observedAtMs &&
        firstConsentActionMs === null &&
        firstRejectActionMs === null &&
        firstAcceptActionMs === null &&
        firstUserActionMs === null
      ));
  const hasCompleteNoSurfaceObservation =
    consentSurfaceInspection?.outcome === "no_surface_observed_complete_coverage" &&
    consentSurfaceInspection?.coverageStatus === "complete" &&
    consentSurfaceInspection?.inspectionCompleted === true;

  if (
    (nonEssentialRequestRows.length > 0 && firstNonEssentialRequestMs !== null) ||
    retainedState0RequestRows.length > 0 ||
    unverifiedState0RequestRows.length > 0 ||
    preconsentCookieEvidenceRows.length > 0 ||
    preconsentViolationEvidenceRows.length > 0
  ) {
    const hasPromotionReadyRequestEvidence = nonEssentialRequestRows.length > 0 && firstNonEssentialRequestMs !== null;
    candidates.push({
      categoryId: "preconsent_tracking_incidents",
      description: hasPromotionReadyRequestEvidence && hasPreconsentSequence
        ? hasCompleteNoSurfaceObservation
          ? "A retained non-essential request occurred during initial load, and the completed pre-interaction inspection observed no consent surface."
          : "A retained consent timeline places a non-essential request before the consent surface was visible or before a consent action."
        : hasPromotionReadyRequestEvidence
          ? "A retained non-essential request classification exists, but the timing sequence is incomplete or ambiguous."
          : preconsentCookieEvidenceRows.length > 0 || preconsentViolationEvidenceRows.length > 0
            ? "Retained pre-consent runtime evidence exists, but the complete promotion sequence is incomplete or ambiguous."
            : "A retained state-0 pre-consent request artifact exists, but request purpose, vendor attribution, or timing sequence evidence is incomplete.",
      fallbackEvidence: {
        ...(preconsentEvidenceQuality ?? {}),
        consentTimeline,
        consentSurfaceInspection,
        consentActionableChoiceObserved,
        consentSurfaceObserved,
        requestPurposeClassificationConfidence: requestClassificationsWithDerivedTiming,
        runtimeRequestUrls: uniqueStrings([
          ...concretePreconsentRuntimeUrls,
          ...retainedState0RequestUrls,
          ...unverifiedState0RequestUrls
        ]),
        preconsent_tracker_evidence_urls: concretePreconsentRuntimeUrls,
        unverifiedState0RequestObservationCount: unverifiedState0RequestRows.length - retainedState0RequestRows.length,
        preconsent_tracker_vendors: nonEssentialRequestRows
          .map((row) => (typeof row.vendor === "string" ? row.vendor : null))
          .filter((value): value is string => Boolean(value))
          .concat(preconsentViolationEvidenceRows.flatMap((row) => row.vendorName ?? [])),
        preconsent_cookie_evidence: preconsentCookieEvidenceRows,
        preconsent_cookie_names: uniqueStrings(preconsentCookieEvidenceRows.map((row) => row.cookieName)),
        preconsent_cookie_categories: uniqueStrings(preconsentCookieEvidenceRows.map((row) => row.category)),
        preconsent_cookie_initiator_domains: uniqueStrings(preconsentCookieEvidenceRows.map((row) => row.initiatorDomain)),
        preconsent_cookie_initiator_urls: uniqueStrings(preconsentCookieEvidenceRows.map((row) => row.initiatorUrl)),
        preconsent_cookie_initiator_vendors: uniqueStrings(preconsentCookieEvidenceRows.map((row) => row.initiatorVendor)),
        preconsent_cookie_timing_evidence: uniqueStrings(preconsentCookieEvidenceRows.map((row) => row.timingEvidence)),
        preconsent_violation_evidence: preconsentViolationEvidenceRows,
        signalKey: "privacy.preconsent_tracking_detected",
        signalLabel: "Pre-consent tracking detected",
        signalValue: true,
        unifiedFindingId: "preconsent_tracking"
      },
      id: "runtime-derived-signal-privacy.preconsent_tracking_detected.evidence_quality",
      linkedValidationFinding: null,
      observedValue: hasPromotionReadyRequestEvidence
        ? `${nonEssentialRequestRows.length} classified non-essential request(s)`
        : preconsentViolationEvidenceRows.length > 0
          ? `${preconsentViolationEvidenceRows.length} classified pre-consent request artifact(s)`
          : preconsentCookieEvidenceRows.length > 0
            ? `${preconsentCookieEvidenceRows.length} before-consent cookie timing artifact(s)`
            : `${unverifiedState0RequestRows.length} state-0 pre-consent request artifact(s) with incomplete classification`,
      severity: hasPromotionReadyRequestEvidence && hasPreconsentSequence ? "high" : "medium",
      signalKey: "privacy.preconsent_tracking_detected",
      signalLabel: "Pre-consent tracking detected",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Pre-consent tracking detected"
    });
  }

  const rejectInteractionSucceeded =
    rejectPath?.rejectInteractionSucceeded === true ||
    rejectPath?.reject_interaction_succeeded === true ||
    getRuntimeObject(input.runtimeArtifacts, [
      "postRejectTrackingReductionEvidence",
      "post_reject_tracking_reduction_evidence"
    ])?.rejectInteractionConfirmed === true ||
    getRuntimeObject(input.runtimeArtifacts, [
      "postRejectTrackingReductionEvidence",
      "post_reject_tracking_reduction_evidence"
    ])?.reject_interaction_confirmed === true ||
    getRuntimeBoolean(input.runtimeArtifacts, [
      "consentRejectInteractionSucceeded",
      "consent_reject_interaction_succeeded"
    ]) === true;
  const postRejectReductionEvidence = getRuntimeObject(input.runtimeArtifacts, [
    "postRejectTrackingReductionEvidence",
    "post_reject_tracking_reduction_evidence"
  ]);
  const postRejectRows = getRuntimeObjectArray(input.runtimeArtifacts, [
    "consentRejectPostRejectNonEssentialRequests",
    "consent_reject_post_reject_non_essential_requests"
  ]);
  if (rejectInteractionSucceeded && postRejectRows.length > 0) {
    const suppressionChecks = getRuntimeObject(input.runtimeArtifacts, [
      "consentRejectSuppressionChecks",
      "consent_reject_suppression_checks"
    ]);
    const rejectInteractionAttribution = getRuntimeObject(input.runtimeArtifacts, [
      "consentRejectInteractionAttribution",
      "consent_reject_interaction_attribution"
    ]);
    const consentInteraction = getRuntimeObject(input.runtimeArtifacts, [
      "consentRejectInteractionTrace",
      "consent_reject_interaction_trace",
      "consentInteraction",
      "consent_interaction"
    ]);
    const promotionGradeRows = postRejectRows.filter((row) => {
      const category = typeof row.category === "string" ? row.category : "";
      const url = typeof row.url === "string" ? row.url : typeof row.requestUrl === "string" ? row.requestUrl : "";
      const vendor = typeof row.vendor === "string" ? row.vendor : "";
      const msAfterReject = row.ms_after_reject ?? row.msAfterReject;
      const tsMs = row.ts_ms ?? row.tsMs;
      return (
        typeof tsMs === "number" &&
        typeof msAfterReject === "number" &&
        msAfterReject >= REJECT_TRACKING_CONFIRMATION_MIN_MS &&
        /^(advertising|analytics|session_replay|marketing_automation|tag_manager)$/i.test(category) &&
        vendor.trim().length > 0 &&
        /^https?:\/\//i.test(url)
      );
    });
    const baselineTrackerEvidenceUrls = getRuntimeStringArray(input.runtimeArtifacts, [
      "consentBaselineTrackerEvidenceUrls",
      "consent_baseline_tracker_evidence_urls"
    ]);
    const postRejectTrackerEvidenceUrls = getRuntimeStringArray(input.runtimeArtifacts, [
      "consentPostRejectTrackerEvidenceUrls",
      "consent_post_reject_tracker_evidence_urls"
    ]);
    const postRejectRequestUrls = postRejectRows
      .map((row) => (typeof row.url === "string" ? row.url : typeof row.requestUrl === "string" ? row.requestUrl : null))
      .filter((url): url is string => Boolean(url && /^https?:\/\//i.test(url)));
    const persistedTrackerVendors = getRuntimeStringArray(input.runtimeArtifacts, [
      "consentRejectPersistedTrackerVendorNames",
      "consent_reject_persisted_tracker_vendor_names"
    ]);
    const postRejectTrackerVendors = getRuntimeStringArray(input.runtimeArtifacts, [
      "consentPostRejectTrackerVendorNames",
      "consent_post_reject_tracker_vendor_names"
    ]);
    const attributionClearsNavigationAmbiguity =
      rejectInteractionAttribution?.finalUrlHostChanged === false &&
      (
        !Array.isArray(rejectInteractionAttribution.navigationEventsAfterClick) ||
        rejectInteractionAttribution.navigationEventsAfterClick.length === 0
      );
    const navigationOrReloadAmbiguous =
      suppressionChecks?.navigation_or_reload_ambiguous === true && !attributionClearsNavigationAmbiguity;
    const credibleRejectAttribution =
      hasCredibleRejectInteractionAttribution(rejectInteractionAttribution, consentInteraction) ||
      suppressionChecks?.reject_click_confirmed === true;
    const confirmed = promotionGradeRows.length > 0 &&
      credibleRejectAttribution &&
      suppressionChecks?.cmp_initialization_only !== true &&
      !navigationOrReloadAmbiguous &&
      suppressionChecks?.baseline_contradiction_detected !== true;
    const runtimeEvidenceUrls = [
      ...baselineTrackerEvidenceUrls,
      ...postRejectTrackerEvidenceUrls,
      ...postRejectRequestUrls
    ];

    candidates.push({
      categoryId: "enforcement_outcomes_after_user_choice",
      description: "A refusal-state transition was confirmed, and non-essential request activity was retained after confirmation.",
      fallbackEvidence: {
        consentBaselineTrackerEvidenceUrls: baselineTrackerEvidenceUrls,
        consentOptOutEvidenceLog: getRuntimeObjectArray(input.runtimeArtifacts, [
          "consentOptOutEvidenceLog",
          "consent_opt_out_evidence_log"
        ]),
        consentPostRejectTrackerEvidenceUrls: postRejectTrackerEvidenceUrls,
        consentRejectInteractionSucceeded: true,
        consentInteraction,
        persisted_tracker_vendors: [...new Set([...persistedTrackerVendors, ...postRejectTrackerVendors])],
        post_reject_tracker_vendors: postRejectTrackerVendors,
        postRejectTrackingReductionEvidence: postRejectReductionEvidence,
        promotionDecision: {
          promoted: confirmed,
          reason: confirmed
            ? "Reject click, post-reject timing, vendor classification, and retained request URL satisfied promotion requirements."
            : "Retained post-reject request rows did not satisfy promotion-grade timing, consent-control attribution, or classification checks."
        },
        reject_did_not_reduce_tracking: true,
        rejectEvidenceConfidence: confirmed ? "confirmed" : "review",
        rejectInteractionAttribution,
        rejectPathDepthAndAvailability: rejectPath,
        runtimeEvidenceUrls,
        runtimeRequestUrls: postRejectRequestUrls,
        runtimeVendors: [...new Set([...postRejectTrackerVendors, ...persistedTrackerVendors])],
        postRejectNonEssentialRequests: postRejectRows,
        suppressionChecks,
        signalKey: "consent_reject_reduced_tracking",
        signalLabel: "Reject path did not reduce tracking",
        signalValue: false
      },
      id: "runtime-derived-signal-privacy.reject_did_not_reduce_tracking.evidence_quality",
      linkedValidationFinding: null,
      observedValue: `${postRejectRows.length} post-reject non-essential request(s)`,
      severity: "high",
      signalKey: "consent_reject_reduced_tracking",
      signalLabel: "Reject path did not reduce tracking",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Reject path did not reduce tracking"
    });
  }

  const preSubmitTextCaptureRows = getRuntimeObjectArray(input.runtimeArtifacts, [
    "preSubmitTextCaptureEvidence",
    "pre_submit_text_capture_evidence"
  ]);
  const strongPreSubmitTextCaptureRows = preSubmitTextCaptureRows.filter((row) => {
    const classification = String(row.destinationClassification ?? row.destination_classification ?? "");
    const submitObserved = row.submitObserved ?? row.submit_observed;
    return (
      submitObserved === false &&
      (classification === "third_party_tracking_hashed_identifier" ||
        classification === "third_party_tracking_raw_identifier")
    );
  });
  if (strongPreSubmitTextCaptureRows.length > 0) {
    candidates.push({
      categoryId: "sensitive_data_runtime_exposure",
      description: "A retained runtime probe observed typed text in a third-party tracking request before form submission.",
      fallbackEvidence: {
        preSubmitTextCaptureEvidence: strongPreSubmitTextCaptureRows,
        pre_submit_text_capture_evidence: strongPreSubmitTextCaptureRows,
        signalKey: "privacy.pre_submit_text_capture_detected",
        signalLabel: "Pre-submit text capture detected",
        signalValue: true
      },
      id: "runtime-derived-signal-privacy.pre_submit_text_capture_detected",
      linkedValidationFinding: null,
      observedValue: `${strongPreSubmitTextCaptureRows.length} pre-submit capture observation(s)`,
      severity: "high",
      signalKey: "privacy.pre_submit_text_capture_detected",
      signalLabel: "Pre-submit text capture detected",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Pre-submit text capture detected"
    });
  }

  const rejectAvailableOnFirstLayer =
    rejectPath?.rejectAvailableOnFirstLayer === true || rejectPath?.reject_available_on_first_layer === true;
  const firstLayerCapturedBeforeInteraction =
    firstLayerConsentChoices?.capturedBeforeInteraction === true ||
    firstLayerConsentChoices?.captured_before_interaction === true;
  const firstLayerRejectVisible =
    firstLayerCapturedBeforeInteraction &&
    (firstLayerConsentChoices?.rejectVisibleOnFirstLayer === true ||
      firstLayerConsentChoices?.reject_visible_on_first_layer === true);
  const firstLayerRejectAbsent =
    firstLayerCapturedBeforeInteraction &&
    (firstLayerConsentChoices?.rejectVisibleOnFirstLayer === false ||
      firstLayerConsentChoices?.reject_visible_on_first_layer === false);
  const choiceAsymmetry = String(rejectPath?.choiceAsymmetry ?? rejectPath?.choice_asymmetry ?? "unknown");
  const rejectPathUnavailable = hasRejectPathUnavailableClassification(rejectPath);
  const effectiveChoiceAsymmetry = rejectPathUnavailable && choiceAsymmetry === "unknown" ? "material" : choiceAsymmetry;
  const acceptClickDepth = getFiniteNumber(rejectPath?.acceptClickDepth ?? rejectPath?.accept_click_depth);
  const rejectClickDepth = getFiniteNumber(rejectPath?.rejectClickDepth ?? rejectPath?.reject_click_depth);
  const preferencesRequiredBeforeReject =
    rejectPath?.preferencesRequiredBeforeReject === true || rejectPath?.preferences_required_before_reject === true;
  const concreteRejectPathObserved =
    consentSurfaceObservedForPath &&
    consentActionableChoiceObservedForPath &&
    (acceptClickDepth !== null || rejectClickDepth !== null || preferencesRequiredBeforeReject || rejectPathUnavailable);
  const consentSurfaceDiagnostics =
    getRuntimeObject(input.runtimeArtifacts, ["consentSurfaceDiagnostics", "consent_surface_diagnostics"]) ??
    getRuntimeObject(rejectPath, ["consentSurfaceDiagnostics", "consent_surface_diagnostics"]);
  const consentControlLifecycleEvidence =
    getRuntimeObject(input.runtimeArtifacts, ["consentControlLifecycleEvidence", "consent_control_lifecycle_evidence"]) ??
    getRuntimeObject(hybridRuntimeEvidenceRecord, ["consentControlLifecycleEvidence", "consent_control_lifecycle_evidence"]);
  const hybridConsentSummary = getRuntimeObject(input.runtimeArtifacts, ["hybridConsentSummary", "hybrid_consent_summary"]);
  const hybridUiSummary = getRuntimeObject(input.runtimeArtifacts, ["hybridUiSummary", "hybrid_ui_summary"]);
  const pageAccessBlockedUntilChoice =
    rejectPath?.pageAccessBlockedUntilChoice === true ||
    rejectPath?.page_access_blocked_until_choice === true ||
    hybridConsentSummary?.pageInteractionBlocked === true ||
    hybridConsentSummary?.page_interaction_blocked === true ||
    hybridUiSummary?.forcedActionRequired === true ||
    hybridUiSummary?.forced_action_required === true;
  const consentSurfaceGateEvidence = {
    consentActionableChoiceObserved: consentActionableChoiceObservedForPath,
    consentSurfaceDiagnostics,
    consentSurfaceObserved: consentSurfaceObservedForPath,
    consentControlLifecycleEvidence,
    rejectPathDepthAndAvailability: rejectPath,
    firstLayerConsentChoices,
    hybridConsentSummary,
    hybridConsentVisual: getRuntimeObject(input.runtimeArtifacts, ["hybridConsentVisual", "hybrid_consent_visual"]),
    hybridUiSummary
  };
  const consentSurfaceGate = evaluateConsentSurfaceGate(consentSurfaceGateEvidence);
  const overlayClassifier = String(
    rejectPath?.unrelatedOverlayClassifier ??
    rejectPath?.unrelated_overlay_classifier ??
    ""
  );
  const consentSpecificBlockingInteraction =
    pageAccessBlockedUntilChoice &&
    !/paywall|bot_challenge|age_gate|login_wall/.test(overlayClassifier) &&
    (
      rejectPath?.pageInteractionBlocked === true ||
      rejectPath?.page_interaction_blocked === true ||
      rejectPath?.blockedPageInteraction === true ||
      rejectPath?.blocked_page_interaction === true ||
      rejectPath?.forcedActionRequired === true ||
      rejectPath?.forced_action_required === true ||
      rejectPath?.contentObstructed === true ||
      rejectPath?.content_obstructed === true ||
      typeof rejectPath?.blockingEvidenceSource === "string" ||
      typeof rejectPath?.blocking_evidence_source === "string"
    );
  if (rejectPath && consentSurfaceObservedForPath && consentSpecificBlockingInteraction) {
    const blockingConsentUiPathEvidence = {
      ...rejectPath,
      pageAccessBlockedUntilChoice,
      forcedActionRequired: rejectPath.forcedActionRequired === true || rejectPath.forced_action_required === true || pageAccessBlockedUntilChoice,
      blockingEvidenceSource:
        typeof rejectPath.blockingEvidenceSource === "string"
          ? rejectPath.blockingEvidenceSource
          : typeof rejectPath.blocking_evidence_source === "string"
            ? rejectPath.blocking_evidence_source
            : "runtime_consent_ui_probe"
    };
    candidates.push({
      categoryId: "choice_symmetry_dark_pattern_indicators",
      description: "The retained consent prompt blocked page access or interaction until a consent choice was made.",
      fallbackEvidence: {
        consentActionableChoiceObserved: consentActionableChoiceObservedForPath,
        consentSurfaceDecisionStates: consentSurfaceGate.states,
        consentSurfaceDiagnostics,
        consentSurfaceObserved: consentSurfaceObservedForPath,
        consentUiPathEvidence: blockingConsentUiPathEvidence,
        forced_consent_wall: true,
        hybridConsentSummary: {
          ...(hybridConsentSummary ?? {})
        },
        hybridUiSummary: {
          ...(hybridUiSummary ?? {})
        },
        overlayKind: "consent_modal",
        pageAccessBlockedUntilChoice,
        rejectPathDepthAndAvailability: blockingConsentUiPathEvidence,
        runtimeEvidenceArtifacts: ["scan_runtime_artifacts.hybrid_runtime_evidence.consentUiPathEvidence"],
        signalKey: "privacy.dark_pattern_forced_consent_wall",
        signalLabel: "Forced consent interaction",
        signalValue: true,
        snippets: ["The retained consent UI evidence showed page access or interaction was blocked until a consent choice."],
        unifiedFindingId: "forced_consent_wall"
      },
      id: "runtime-derived-signal-privacy.dark_pattern_forced_consent_wall.blocking_evidence",
      linkedValidationFinding: null,
      observedValue: "page_access_blocked_until_choice",
      severity: "high",
      signalKey: "privacy.dark_pattern_forced_consent_wall",
      signalLabel: "Forced consent interaction",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Forced consent interaction"
    });
  }
  if (
    rejectPath &&
    concreteRejectPathObserved &&
    !rejectAvailableOnFirstLayer &&
    (firstLayerRejectAbsent || rejectPathUnavailable) &&
    !firstLayerRejectVisible &&
    (
      consentSurfaceGate.eligibleForConsentUxPromotion ||
      consentSurfaceGate.eligibleForRetainedRejectPathPromotion
    ) &&
    (effectiveChoiceAsymmetry === "material" || effectiveChoiceAsymmetry === "minor")
  ) {
    candidates.push({
      categoryId: "choice_symmetry_dark_pattern_indicators",
      description: "The retained consent interaction structure shows reject was not available on the first layer.",
      fallbackEvidence: {
        consentActionableChoiceObserved,
        consentSurfaceDecisionStates: consentSurfaceGate.states,
        consentSurfaceDiagnostics,
        consentSurfaceObserved,
        rejectPathDepthAndAvailability: rejectPath,
        firstLayerConsentChoices,
        reject_button_missing: effectiveChoiceAsymmetry === "material",
        runtimeEvidenceArtifacts: ["scan_runtime_artifacts.reject_path_depth_and_availability"],
        signalKey: "privacy.dark_pattern_reject_button_missing",
        signalLabel: "Reject button missing",
        signalValue: true,
        snippets: [
          rejectClickDepth !== null && acceptClickDepth !== null
            ? `Reject required ${rejectClickDepth} interaction step(s), while accept required ${acceptClickDepth}.`
            : rejectPathUnavailable
              ? "The retained consent interaction structure did not detect a complete reject-all or equivalent path."
            : "Reject was not available on the first consent layer in the retained consent interaction structure."
        ],
        unifiedFindingId: "reject_button_missing"
      },
      id: "runtime-derived-signal-privacy.dark_pattern_reject_button_missing.evidence_quality",
      linkedValidationFinding: null,
      observedValue: effectiveChoiceAsymmetry,
      severity: effectiveChoiceAsymmetry === "material" ? "high" : "medium",
      signalKey: "privacy.dark_pattern_reject_button_missing",
      signalLabel: "Reject button missing",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Reject button missing"
    });

    // Structural refusal asymmetry supports Reject-missing, not a visual comparison.

    if (
      consentSpecificBlockingInteraction &&
      (
        preferencesRequiredBeforeReject ||
        (
          acceptClickDepth !== null &&
          rejectClickDepth !== null &&
          rejectClickDepth > acceptClickDepth
        )
      )
    ) {
      candidates.push({
        categoryId: "choice_symmetry_dark_pattern_indicators",
        description: "The retained consent interaction structure required additional interaction before reject was available.",
        fallbackEvidence: {
          consentActionableChoiceObserved,
          consentSurfaceDecisionStates: consentSurfaceGate.states,
          consentSurfaceDiagnostics,
          consentSurfaceObserved,
          forced_consent_wall: true,
          hybridConsentSummary: {
            ...(hybridConsentSummary ?? {})
          },
          hybridUiSummary: {
            ...(hybridUiSummary ?? {})
          },
          consentUiPathEvidence: {
            ...rejectPath,
            pageAccessBlockedUntilChoice,
            forcedActionRequired: rejectPath.forcedActionRequired === true || rejectPath.forced_action_required === true || pageAccessBlockedUntilChoice,
            blockingEvidenceSource:
              typeof rejectPath.blockingEvidenceSource === "string"
                ? rejectPath.blockingEvidenceSource
                : typeof rejectPath.blocking_evidence_source === "string"
                  ? rejectPath.blocking_evidence_source
                  : "runtime_consent_ui_probe"
          },
          overlayKind: "consent_modal",
          pageAccessBlockedUntilChoice,
          rejectPathDepthAndAvailability: {
            ...rejectPath,
            pageAccessBlockedUntilChoice,
            forcedActionRequired: rejectPath.forcedActionRequired === true || rejectPath.forced_action_required === true || pageAccessBlockedUntilChoice,
            blockingEvidenceSource:
              typeof rejectPath.blockingEvidenceSource === "string"
                ? rejectPath.blockingEvidenceSource
                : typeof rejectPath.blocking_evidence_source === "string"
                  ? rejectPath.blocking_evidence_source
                  : "runtime_consent_ui_probe"
          },
          runtimeEvidenceArtifacts: ["scan_runtime_artifacts.reject_path_depth_and_availability"],
          signalKey: "privacy.dark_pattern_forced_consent_wall",
          signalLabel: "Forced consent interaction",
          signalValue: true,
          snippets: [
            rejectClickDepth !== null && acceptClickDepth !== null
              ? `Reject required ${rejectClickDepth} interaction step(s), while accept required ${acceptClickDepth}.`
              : "Reject required a preferences or manage-choices path before the user could refuse."
          ],
          unifiedFindingId: "forced_consent_wall"
        },
        id: "runtime-derived-signal-privacy.dark_pattern_forced_consent_wall.evidence_quality",
        linkedValidationFinding: null,
        observedValue: preferencesRequiredBeforeReject ? "preferences_required_before_reject" : choiceAsymmetry,
        severity: "high",
        signalKey: "privacy.dark_pattern_forced_consent_wall",
        signalLabel: "Forced consent interaction",
        signalSource: "runtime_artifact_signal",
        sourceType: "signal",
        title: "Forced consent interaction"
      });
    }
  }

  const coverageImpact = String(botBlockChallengeEvidence?.coverageImpact ?? botBlockChallengeEvidence?.coverage_impact ?? "none");
  if (botBlockChallengeEvidence?.blocked === true && (coverageImpact === "material" || coverageImpact === "severe")) {
    candidates.push({
      categoryId: "manual_review_triggers",
      description: "Bot-management or challenge evidence limited scan coverage, so absence-style findings should be treated conservatively.",
      fallbackEvidence: {
        botBlockChallengeEvidence,
        coverageLimitationEvidence: getRuntimeObject(input.runtimeArtifacts, [
          "coverageLimitationEvidence",
          "coverage_limitation_evidence"
        ]),
        keyPageAttemptedUrls: getRuntimeStringArray(input.runtimeArtifacts, [
          "passivePublicVerificationAttemptedUrls",
          "passive_public_verification_attempted_urls"
        ]),
        signalKey: "disclosure.key_page_discovery_unresolved_after_bounded_search",
        signalLabel: "Bounded key-page discovery unresolved",
        signalValue: true,
        unifiedFindingId: "bounded_key_page_discovery_unresolved"
      },
      id: "runtime-derived-signal-disclosure.key_page_discovery_unresolved_after_bounded_search.evidence_quality",
      linkedValidationFinding: null,
      observedValue: coverageImpact,
      severity: coverageImpact === "severe" ? "high" : "medium",
      signalKey: "disclosure.key_page_discovery_unresolved_after_bounded_search",
      signalLabel: "Bounded key-page discovery unresolved",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Bounded key-page discovery unresolved"
    });
  }

  const consentControlSignalKey = "privacy.consent_control_not_reopenable";
  const consentControlSignalLabel = "Consent controls may be hard to revisit";
  const consentControlSignalValue = input.hybridEvidenceCache
    ? input.hybridEvidenceCache.getDerivedSignalValue(consentControlSignalKey)
    : getHybridDerivedSignalValue(input.runtimeArtifacts, consentControlSignalKey);
  if (consentControlSignalValue === true) {
    const fallbackInput = {
      signalKey: consentControlSignalKey,
      signalLabel: consentControlSignalLabel,
      signalValue: consentControlSignalValue
    };
    const fallbackEvidence = input.hybridEvidenceCache
      ? input.hybridEvidenceCache.getSignalFallbackEvidence(fallbackInput)
      : getHybridSignalFallbackEvidence({ runtimeArtifacts: input.runtimeArtifacts, ...fallbackInput });
    if (fallbackEvidence) {
      candidates.push({
        categoryId: "choice_symmetry_dark_pattern_indicators",
        description:
          "No obvious cookie preferences, privacy settings, or consent-preference reopen control was observed on the scanned public pages.",
        fallbackEvidence,
        id: `runtime-derived-signal-${consentControlSignalKey}`,
        linkedValidationFinding: null,
        observedValue: "not_observed",
        severity: "medium",
        signalKey: consentControlSignalKey,
        signalLabel: consentControlSignalLabel,
        signalSource: "runtime_artifact_signal",
        sourceType: "signal",
        title: consentControlSignalLabel
      });
    }
  }

  const consentGovernanceSignalKey = "privacy.consent_governance_disclosure_gap";
  const consentGovernanceSignalLabel = "Consent preferences and withdrawal process not clearly explained";
  const consentGovernanceSignalValue = input.hybridEvidenceCache
    ? input.hybridEvidenceCache.getDerivedSignalValue(consentGovernanceSignalKey)
    : getHybridDerivedSignalValue(input.runtimeArtifacts, consentGovernanceSignalKey);
  if (consentGovernanceSignalValue === true) {
    const fallbackInput = {
      signalKey: consentGovernanceSignalKey,
      signalLabel: consentGovernanceSignalLabel,
      signalValue: consentGovernanceSignalValue
    };
    const fallbackEvidence = input.hybridEvidenceCache
      ? input.hybridEvidenceCache.getSignalFallbackEvidence(fallbackInput)
      : getHybridSignalFallbackEvidence({ runtimeArtifacts: input.runtimeArtifacts, ...fallbackInput });
    if (fallbackEvidence) {
      candidates.push({
        categoryId: "data_handling_disclosures",
        description:
          "Public consent or cookie materials did not clearly explain how consent choices can be changed, withdrawn, retained, refreshed, or managed, despite retained consent-relevant runtime evidence.",
        fallbackEvidence,
        id: `runtime-derived-signal-${consentGovernanceSignalKey}`,
        linkedValidationFinding: null,
        observedValue: "supporting_disclosure_context",
        severity: "medium",
        signalKey: consentGovernanceSignalKey,
        signalLabel: consentGovernanceSignalLabel,
        signalSource: "runtime_artifact_signal",
        sourceType: "signal",
        title: consentGovernanceSignalLabel
      });
    }
  }

  const signalKey = "privacy.cross_domain_identifier_sharing_observed";
  const signalLabel = "Identifiers shared across domains";
  const signalValue = input.hybridEvidenceCache
    ? input.hybridEvidenceCache.getDerivedSignalValue(signalKey)
    : getHybridDerivedSignalValue(input.runtimeArtifacts, signalKey);

  if (signalValue !== true) {
    return candidates;
  }

  const fallbackInput = {
    signalKey,
    signalLabel,
    signalValue
  };
  const fallbackEvidence = input.hybridEvidenceCache
    ? input.hybridEvidenceCache.getSignalFallbackEvidence(fallbackInput)
    : getHybridSignalFallbackEvidence({ runtimeArtifacts: input.runtimeArtifacts, ...fallbackInput });

  if (!fallbackEvidence) {
    return candidates;
  }

  const crossDomainIdentifierDestinations = uniqueStrings([
    ...(Array.isArray(fallbackEvidence.crossDomainIdentifierSharingDestinationEtlds)
      ? (fallbackEvidence.crossDomainIdentifierSharingDestinationEtlds as string[])
      : []),
    ...(Array.isArray(fallbackEvidence.cross_domain_identifier_sharing_destination_etlds)
      ? (fallbackEvidence.cross_domain_identifier_sharing_destination_etlds as string[])
      : [])
  ]);
  const crossDomainIdentifierDescription = crossDomainIdentifierDestinations.length >= 2
    ? "Identifier-like values were observed in requests to multiple external domains."
    : crossDomainIdentifierDestinations.length === 1
      ? "Identifier-like values were observed in a retained request to an external identity, RTB, or adtech destination."
      : "Identifier-like values were observed in retained requests to external identity, RTB, or adtech destinations.";

  candidates.push({
      categoryId: "adtech_analytics_replay_footprint",
      description: crossDomainIdentifierDescription,
      fallbackEvidence,
      id: `runtime-derived-signal-${signalKey}`,
      linkedValidationFinding: null,
      observedValue: signalLabel,
      severity: "high",
      signalKey,
      signalLabel,
      signalSource: "snapshot_signal",
      sourceType: "signal",
      title: signalLabel
    });

  return candidates;
}

export function buildScanReportUnifiedFindingState(
  scanRecord: ScanDetailResponse,
  dependencies: ScanReportUnifiedFindingStateDependencies
): ScanReportUnifiedFindingState {
  const snapshot = scanRecord.snapshot;
  if (!snapshot) {
    return {
      allReviewFindingCandidates: [],
      derivedContext: {
        accessibilityIssueRows: [],
        accessibilityRuleEvidenceRows: [],
        consentAuditFindings: [],
        policyBehaviorContradictions: [],
        preconsentViolationRows: [],
        prioritizedAccessibilityRuleRows: [],
        scanReportReviewIssues: [],
        taxonomySnapshotSections: []
      },
      globalUnifiedFindings: [],
      normalizedConcerns: [],
      sectionDrafts: []
    };
  }

  const runtimeArtifacts = scanRecord.runtimeArtifacts;
  let phaseStartedAtMs = globalThis.performance?.now?.() ?? Date.now();
  const recordPhase = (phase: string) => {
    const completedAtMs = globalThis.performance?.now?.() ?? Date.now();
    dependencies.onPhase?.(phase, Math.max(0, completedAtMs - phaseStartedAtMs));
    phaseStartedAtMs = completedAtMs;
  };
  const hybridEvidenceCache = (dependencies.createHybridRuntimeEvidenceProjectionCache ?? createHybridRuntimeEvidenceProjectionCache)(
    runtimeArtifacts
  );
  const reportSignalValueIndexes = createReportSignalValueIndexes({
    mergedSignals: scanRecord.mergedSignals,
    signals: scanRecord.signals
  });
  const reportSignalValueCache = new Map<string, { value: unknown }>();
  const getProjectedSignalValue = (signal: Parameters<typeof getReportSignalValue>[0]["signal"]) => {
    const cacheKey = `${signal.source}\u0000${signal.key}`;
    const cached = reportSignalValueCache.get(cacheKey);
    if (cached) {
      return cached.value;
    }

    const value = getReportSignalValue({
      getHybridDerivedSignalValue: hybridEvidenceCache.getDerivedSignalValue,
      indexes: reportSignalValueIndexes,
      mergedSignals: scanRecord.mergedSignals,
      policyEnrichment: scanRecord.policyEnrichment,
      runtimeArtifacts: scanRecord.runtimeArtifacts,
      signals: scanRecord.signals,
      snapshot: scanRecord.snapshot,
      signal
    });
    reportSignalValueCache.set(cacheKey, { value });
    return value;
  };
  const policyEnrichmentById = new Map(scanRecord.policyEnrichment.map((row) => [String(row.id ?? ""), row]));
  const scanReportReviewIssues = scanRecord.policyReviewQueue.map((row, index) => {
    const enrichment = policyEnrichmentById.get(String(row.policyEnrichmentId ?? row.policy_enrichment_id ?? "")) ?? null;

    return {
      description: formatReviewIssueDescription(String(row.reason ?? "")),
      key: String(row.id ?? `${row.reason ?? "review"}-${index}`),
      pageType: String(enrichment?.pageType ?? enrichment?.page_type ?? "unknown"),
      pageUrl:
        typeof (enrichment?.pageUrl ?? enrichment?.page_url) === "string"
          ? String(enrichment?.pageUrl ?? enrichment?.page_url)
          : null,
      reason: String(row.reason ?? ""),
      reviewStatus: String(row.reviewStatus ?? row.review_status ?? "pending"),
      reviewVerdict: row.reviewVerdict ?? row.review_verdict ?? null,
      summary: enrichment?.policySummaryShort ?? enrichment?.policy_summary_short ?? null
    };
  });
  const preconsentViolationRows = dependencies.derivePreconsentViolationRows({
    persistedViolations: scanRecord.preconsentViolations,
    runtimeArtifacts,
    trackerVendors: scanRecord.trackerVendors
  });
  const policyBehaviorContradictions = dependencies.derivePolicyBehaviorContradictions({
    mergedSignals: scanRecord.mergedSignals,
    primaryPolicyEnrichment: scanRecord.primaryPolicyEnrichment,
    policyEnrichments: scanRecord.policyEnrichment,
    preconsentViolations: preconsentViolationRows,
    runtimeArtifacts,
    snapshot,
    trackerVendors: scanRecord.trackerVendors
  });
  const consentAuditFindings = dependencies.deriveConsentAuditFindings(snapshot, runtimeArtifacts);
  const accessibilityIssueRows = dependencies.deriveAccessibilityIssueRows(snapshot);
  const accessibilityRuleEvidenceRows = dependencies.deriveAccessibilityRuleEvidenceRows({
    examples: scanRecord.accessibilityRuleExamples ?? [],
    ruleCounts: scanRecord.accessibilityRuleCounts ?? [],
    runtimeArtifacts
  });
  const prioritizedAccessibilityRuleRows = [...accessibilityRuleEvidenceRows]
    .sort((left, right) => right.weightedPriority - left.weightedPriority)
    .slice(0, 6);
  const taxonomySnapshotSections = groupSnapshotFieldsByPrimaryCategory(Object.keys(snapshot)).map((group) => ({
    title: group.category.label,
    description: group.category.description,
    fields: group.entries.map((entry) => entry.key)
  }));
  const validationFindingLookup = buildValidationFindingLookup(scanRecord.validationFindings);
  const reviewContext = createScanReportReviewFindingContext({
    allSignals: scanRecord.signals,
    macroEnrichment: scanRecord.macroEnrichment,
    mergedSignals: scanRecord.mergedSignals,
    policyEnrichment: scanRecord.policyEnrichment,
    prioritizedAccessibilityRuleRows,
    runtimeArtifacts: scanRecord.runtimeArtifacts,
    signalHitRows: scanRecord.signalHits,
    snapshot
  });
  recordPhase("input_indexes_and_derived_context");
  const sectionDrafts = REPORT_PRIMARY_PILLARS.map((pillar) => {
    const sections = getReportSectionsForPillar(pillar.id).map((section) => {
      const sectionCategoryDefinitions = getReportEvidenceCategoriesForSection(section.id);
      const sectionCategoryIds = new Set(sectionCategoryDefinitions.map((category) => category.id));
      const categories = sectionCategoryDefinitions.map((category) => {
        const categorySignalDefinitions = getReportSignalsForEvidenceCategory(category.id);
        const items = categorySignalDefinitions
          .map(({ relation, signal }) => ({
            key: signal.key,
            label: signal.label,
            relation,
            source: signal.source,
            value: getProjectedSignalValue(signal)
          }))
          .filter((item) => isSignalValuePopulated(item.key, item.value))
          .sort((left, right) => {
            const relationOrder = { primary: 0, secondary: 1, overlay: 2 } as const;
            return relationOrder[left.relation] - relationOrder[right.relation] || left.label.localeCompare(right.label);
          });

        const reviewFindings = buildReviewFindings({
          allSignals: scanRecord.signals,
          categoryId: category.id,
          hybridEvidenceCache,
          issues: [],
          macroEnrichment: scanRecord.macroEnrichment,
          mergedSignals: scanRecord.mergedSignals,
          policyEnrichment: scanRecord.policyEnrichment,
          prioritizedAccessibilityRuleRows,
          runtimeArtifacts: scanRecord.runtimeArtifacts,
          signalHitRows: scanRecord.signalHits,
          snapshot,
          sectionId: section.id,
          sectionItems: items,
          trackerVendors: scanRecord.trackerVendors,
          validationFindingLookup,
          reviewContext
        });

        return {
          category,
          emptySignalCount: categorySignalDefinitions.length - items.length,
          items,
          reviewFindings
        };
      });

      const issues = buildSectionReviewIssues({
        accessibilityIssueRows,
        consentAuditFindings,
        pageEvidenceRows: scanRecord.pageEvidence,
        policyBehaviorContradictions,
        preconsentViolationRows,
        runtimeArtifacts,
        scanReportReviewIssues,
        sectionId: section.id,
        signalHitRows: scanRecord.signalHits,
        snapshot
      });
      const issueFindings = buildReviewFindings({
        allSignals: scanRecord.signals,
        hybridEvidenceCache,
        issues,
        macroEnrichment: scanRecord.macroEnrichment,
        mergedSignals: scanRecord.mergedSignals,
        policyEnrichment: scanRecord.policyEnrichment,
        prioritizedAccessibilityRuleRows,
        runtimeArtifacts: scanRecord.runtimeArtifacts,
        signalHitRows: scanRecord.signalHits,
        snapshot,
        sectionId: section.id,
        sectionItems: [],
        trackerVendors: scanRecord.trackerVendors,
        validationFindingLookup,
        reviewContext
      });

      return {
        categories,
        issueFindings,
        pillar,
        section,
        sectionCategoryIds
      };
    });

    return { pillar, sections };
  });
  recordPhase("taxonomy_section_projection");

  const allReviewFindingCandidates = sectionDrafts.flatMap(({ sections }) =>
    sections.flatMap((section) => [
      ...section.categories.flatMap((category) => category.reviewFindings),
      ...section.issueFindings
    ])
  );
  const runtimeDerivedReviewFindingCandidates = buildRuntimeDerivedReviewFindingCandidates({
    hybridEvidenceCache,
    preconsentViolations: preconsentViolationRows,
    runtimeArtifacts,
    scanId: scanRecord.scan.id
  });
  const reviewFindingCandidates = mergeRuntimeDerivedCandidates(
    allReviewFindingCandidates,
    runtimeDerivedReviewFindingCandidates
  );
  const linkedValidationFindingIds = getLinkedValidationFindingIds(reviewFindingCandidates);
  const coversPreconsentTrackingValidation = reviewFindingCandidates.some((candidate) =>
    (candidate.signalKey ?? candidate.fallbackEvidence?.signalKey) === "privacy.preconsent_tracking_detected"
  );
  const unlinkedValidationFindings = scanRecord.validationFindings.filter(
    (finding) =>
      !linkedValidationFindingIds.has(String(finding.id ?? "")) &&
      !(
        coversPreconsentTrackingValidation &&
        getValidationFindingRuleKey(finding as Record<string, unknown>) === "runtime_privacy.preconsent_tracking_observed"
      )
  );
  recordPhase("candidate_merge_and_linking");
  let normalizedConcerns: NormalizedConcern[] = [];
  const globalUnifiedFindings = dependencies.filterContradictoryPositiveSurfaceFindings(buildUnifiedFindingDisplayPackets({
    captureNormalizedConcerns: (concerns) => {
      normalizedConcerns = concerns;
    },
    coverageSummary: {
      legalCoverageScore: getFiniteNumber(scanRecord.snapshot?.legal_coverage_score),
      pagesScanned: getFiniteNumber(scanRecord.snapshot?.pages_scanned),
      policyEnrichmentCount: scanRecord.policyEnrichment.length,
      verifiedPublicSurfacesCount: getFiniteNumber(scanRecord.snapshot?.verified_public_surfaces_count)
    },
    macroEnrichment: scanRecord.macroEnrichment,
    mergedSignals: scanRecord.mergedSignals,
    policyEnrichment: scanRecord.policyEnrichment,
    reviewFindingCandidates,
    runtimeArtifacts,
    scanEvents: scanRecord.events,
    validationFindings: unlinkedValidationFindings,
    validationFindingLookup
  }).filter((finding) => finding.presentationDecision.status !== "suppress"));
  recordPhase("normalized_concerns_and_unified_packets");

  return {
    allReviewFindingCandidates: reviewFindingCandidates,
    derivedContext: {
      accessibilityIssueRows,
      accessibilityRuleEvidenceRows,
      consentAuditFindings,
      policyBehaviorContradictions,
      preconsentViolationRows,
      prioritizedAccessibilityRuleRows,
      scanReportReviewIssues,
      taxonomySnapshotSections
    },
    globalUnifiedFindings,
    normalizedConcerns,
    sectionDrafts
  };
}

export function selectOwnerUnifiedFindingsForSection(
  findings: UnifiedFindingDisplayPacket[],
  sectionCategoryIds: Set<string>
) {
  const reviewFindings = findings.filter((finding) =>
    finding.categoryAlignments.some((alignment) => sectionCategoryIds.has(alignment.evidenceCategoryId))
  );

  return reviewFindings.filter((finding) => {
    const ownerCategoryId = finding.categoryAlignments.find((alignment) => alignment.relation === "owner")?.evidenceCategoryId;
    return ownerCategoryId ? sectionCategoryIds.has(ownerCategoryId) : false;
  });
}

export function selectOwnerUnifiedFindings(state: ScanReportUnifiedFindingState) {
  return [
    ...new Map(
      state.sectionDrafts
        .flatMap(({ sections }) =>
          sections.flatMap((section) =>
            selectOwnerUnifiedFindingsForSection(state.globalUnifiedFindings, section.sectionCategoryIds)
          )
        )
        .map((finding) => [finding.unifiedFindingId, finding])
    ).values()
  ];
}

export function buildScanReportUnifiedFindings(state: ScanReportUnifiedFindingState) {
  return selectOwnerUnifiedFindings(state);
}

function normalizeFindingTopicText(value: string | null | undefined) {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";
}

function getPositiveSurfaceTopicKey(finding: Pick<UnifiedFindingDisplayPacket, "title" | "unifiedFindingId">) {
  switch (finding.unifiedFindingId) {
    case "privacy_contact_path_present":
      return "privacy_contact_path";
    case "accessibility_support_path_present":
      return "accessibility_support_path";
    case "privacy_policy_present":
      return "privacy_policy";
    case "terms_of_service_present":
      return "terms_of_service";
    case "cookie_policy_present":
      return "cookie_policy";
    default:
      break;
  }

  const normalizedTitle = normalizeFindingTopicText(finding.title);
  if (normalizedTitle === "privacy contact path present") {
    return "privacy_contact_path";
  }
  if (normalizedTitle === "accessibility support path present") {
    return "accessibility_support_path";
  }
  if (normalizedTitle === "privacy policy present") {
    return "privacy_policy";
  }
  if (normalizedTitle === "terms of service present") {
    return "terms_of_service";
  }
  if (normalizedTitle === "cookie policy present") {
    return "cookie_policy";
  }

  return null;
}

function getContradictoryPositiveTopicKey(finding: Pick<UnifiedFindingDisplayPacket, "title" | "unifiedFindingId">) {
  switch (finding.unifiedFindingId) {
    case "privacy_contact_channel_missing":
      return "privacy_contact_path";
    case "accessibility_support_path_missing":
      return "accessibility_support_path";
    case "privacy_policy_missing_surface":
      return "privacy_policy";
    case "terms_missing_surface":
      return "terms_of_service";
    case "cookie_policy_missing_surface":
      return "cookie_policy";
    default:
      break;
  }

  const normalizedTitle = normalizeFindingTopicText(finding.title);
  if (normalizedTitle === "privacy contact path missing") {
    return "privacy_contact_path";
  }
  if (normalizedTitle === "accessibility support path missing") {
    return "accessibility_support_path";
  }
  if (normalizedTitle === "privacy policy missing") {
    return "privacy_policy";
  }
  if (normalizedTitle === "terms missing") {
    return "terms_of_service";
  }
  if (normalizedTitle === "cookie policy missing") {
    return "cookie_policy";
  }

  return null;
}

export function filterContradictoryPositiveSurfaceFindings(findings: UnifiedFindingDisplayPacket[]) {
  const contradictoryPositiveFindingIdByNegative = new Map<string, string>([
    ["privacy_contact_channel_missing", "privacy_contact_path_present"],
    ["accessibility_support_path_missing", "accessibility_support_path_present"],
    ["privacy_policy_missing_surface", "privacy_policy_present"],
    ["terms_missing_surface", "terms_of_service_present"],
    ["cookie_policy_missing_surface", "cookie_policy_present"]
  ]);
  const presentFindingIds = new Set(findings.map((finding) => finding.unifiedFindingId));
  const normalizedPositiveTopicKeys = new Set(
    findings.flatMap((finding) => {
      const topicKey = getPositiveSurfaceTopicKey(finding);
      return topicKey ? [topicKey] : [];
    })
  );

  return findings.filter((finding) => {
    const contradictoryPositiveFindingId = contradictoryPositiveFindingIdByNegative.get(finding.unifiedFindingId);
    if (contradictoryPositiveFindingId && presentFindingIds.has(contradictoryPositiveFindingId)) {
      return false;
    }

    const contradictoryPositiveTopicKey = getContradictoryPositiveTopicKey(finding);
    return !contradictoryPositiveTopicKey || !normalizedPositiveTopicKeys.has(contradictoryPositiveTopicKey);
  });
}

export function debugBuildScanReportUnifiedFindingStateForScan(
  scanRecord: Record<string, unknown>,
  options: Pick<ScanReportUnifiedFindingStateDependencies, "createHybridRuntimeEvidenceProjectionCache" | "onPhase"> = {}
): ScanReportUnifiedFindingState {
  const snapshot = scanRecord.snapshot;
  if (!snapshot) {
    return {
      allReviewFindingCandidates: [],
      derivedContext: {
        accessibilityIssueRows: [],
        accessibilityRuleEvidenceRows: [],
        consentAuditFindings: [],
        policyBehaviorContradictions: [],
        preconsentViolationRows: [],
        prioritizedAccessibilityRuleRows: [],
        scanReportReviewIssues: [],
        taxonomySnapshotSections: []
      },
      globalUnifiedFindings: [],
      normalizedConcerns: [],
      sectionDrafts: []
    };
  }

  try {
    return buildScanReportUnifiedFindingState(scanRecord as ScanDetailResponse, {
      createHybridRuntimeEvidenceProjectionCache: options.createHybridRuntimeEvidenceProjectionCache,
      onPhase: options.onPhase,
      deriveAccessibilityIssueRows,
      deriveAccessibilityRuleEvidenceRows,
      deriveConsentAuditFindings: (candidateSnapshot, runtimeArtifacts) =>
        dedupeHeadlineFindings(deriveConsentAuditFindings(candidateSnapshot, runtimeArtifacts)),
      derivePolicyBehaviorContradictions: (input) =>
        derivePolicyBehaviorContradictions(input as Parameters<typeof derivePolicyBehaviorContradictions>[0]),
      derivePreconsentViolationRows,
      filterContradictoryPositiveSurfaceFindings
    });
  } catch (error) {
    console.error("Failed to build scan report unified finding state", error);
    return {
      allReviewFindingCandidates: [],
      derivedContext: {
        accessibilityIssueRows: [],
        accessibilityRuleEvidenceRows: [],
        consentAuditFindings: [],
        policyBehaviorContradictions: [],
        preconsentViolationRows: [],
        prioritizedAccessibilityRuleRows: [],
        scanReportReviewIssues: [],
        taxonomySnapshotSections: []
      },
      globalUnifiedFindings: [],
      normalizedConcerns: [],
      sectionDrafts: []
    };
  }
}

export function buildScanReportUnifiedFindingsForScan(scanRecord: Record<string, unknown>) {
  const snapshot = scanRecord.snapshot;
  if (!snapshot) {
    return [] as UnifiedFindingDisplayPacket[];
  }

  try {
    const state = debugBuildScanReportUnifiedFindingStateForScan(scanRecord);
    const ownerFindings = buildScanReportUnifiedFindings(state);

    return filterContradictoryPositiveSurfaceFindings(ownerFindings);
  } catch (error) {
    console.error("Failed to build scan report unified findings", error);
    return [] as UnifiedFindingDisplayPacket[];
  }
}
