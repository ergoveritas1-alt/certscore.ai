import { readBoundGpcCmpStateComparison } from "@certscore/contracts";
import { GPC_REQUEST_FINDINGS, type GpcRequestFindingId } from "@certscore/contracts";
import { deriveGpcRequestFindings } from "./gpc-request-finding-policy";
import { CALIFORNIA_AGENT_REGISTRATION_ID } from "@certscore/contracts";
import {CALIFORNIA_COMBINED_OPT_OUT_POLICY} from "@certscore/contracts";
import { GDPR_NARROW_RULES, gdprNarrowFindingId, GDPR_NARROW_SIGNAL, isActiveGdprNarrowKind } from "@certscore/contracts";
import { readBoundGdprNarrow, gdprNarrowSummary } from "./gdpr-narrow-evidence";
import {BROAD_OPT_OUT_FINDING_ID} from "@certscore/contracts";
import {OPT_OUT_SIGNAL_FINDING_ID,OPT_OUT_ABSENCE_FINDING_ID} from "@certscore/contracts";
import {FRICTIONLESS_GPC_FINDING_ID} from "@certscore/contracts";
import {POLICY_CHOICE_METHOD_FINDING_ID} from "@certscore/contracts";
import { readSaleSharingLinkPresence, PRIVACY_CHOICE_PRESENCE_SIGNAL } from "@certscore/contracts";
import {retainedPotentialRisk, CA_POTENTIAL_RISK_FINDING} from "./california-potential-risk-policy";
import { gpcVendorFindingSummary } from "./choice-vendor-findings";
import {retainedCaliforniaPostReject} from "./california-post-reject-policy";
import {deriveGppPropagationPolicy} from "./gpp-propagation-policy";
import { AFTER_REJECT_SCORING_POLICY, afterRejectScoringNarrative, retainedAfterRejectScoringAssessment } from "./after-reject-scoring-policy";
import { C3_REJECT_PRESENCE_POLICY, VENDOR_COVERAGE_REJECT_PRESENCE_POLICY } from "./after-reject-scoring-contract";
import { assessConsentProminenceMateriality } from "./consent-prominence-materiality";
import { readOutdatedTransferDisclosureAssessment } from "./outdated-transfer-disclosure-policy";
import { readAccessibilityAudit, readPreferenceAccessibilityAudit, accessibilityExamples } from "./accessibility-audit-evidence";
import { describeAccessibilityEvidence, getAccessibilityFindingIdForRuleCode } from "./accessibility-evidence";
import { formDestinationProjectionSchema, formDestinationCopy, qualifiesFormDestinationReview, FORM_DESTINATION_FINDING_ID, FORM_DESTINATION_SIGNAL } from "@certscore/contracts";
import { cmsSecurityProjectionSchema, cmsSecurityCopy, CALIFORNIA_POLICY_DATE_FINDING, CMS_SECURITY_FINDING_ID, CMS_SECURITY_SIGNAL, readCaliforniaPrivacyReviewFromConsent, californiaPrivacyReviewFindingIds, californiaPrivacyReviewCopy, CALIFORNIA_PRIVACY_REVIEW_SIGNAL } from "@certscore/contracts";
import { projectConsentControlBehavior } from "./consent-control-behavior";
import { siteIntegrityProjectionSchema, SITE_INTEGRITY_FINDING_ID, SITE_INTEGRITY_SIGNAL, SITE_INTEGRITY_COPY, SITE_INTEGRITY_POLICY_VERSION, LEGACY_SITE_INTEGRITY_POLICY_VERSION, SITE_INTEGRITY_SEVERITY } from "@certscore/contracts";
import { CALIFORNIA_TRANSPORT_FINDING_ID, CALIFORNIA_TRANSPORT_SIGNAL, CALIFORNIA_TRANSPORT_SUMMARY,
  CALIFORNIA_TRANSPORT_TITLE, californiaTransportProjectionSchema } from "@certscore/contracts";
import { describeGpcBoundedObservation } from "@certscore/contracts";
import { readGpcActivityComparison } from "./gpc-activity-comparison";
import { REJECT_CLICK_TRACKING_COPY } from "./consent-action-copy";
import { assessRejectClickTracking, readRejectClickTrackingAssessment, REJECT_CLICK_TRACKING_SIGNAL } from "./reject-click-tracking-policy";
import {
  classifyGdprTransparencyTopics,
  article13CrossTopicRejectReason,
  collectionSurfaceAssessmentSchema,
  consentControlAssessmentSchema,
  projectConsentVisualProminence,
  hasTypedConsentVisualProminence,
  hasVerifiedConsentControlAbsence,
  evaluateLegalFrameworkValidity,
  hasStaleLegalFrameworkReference,
  hasSubstantiveProcessingPurposesEvidence,
  isDataSubjectRightsDisclosureEvidenceUsable,
  isArticle13DisclosureEvidenceUsable,
  hasUnsupportedGenericPrivacyContact,
  policyModelReviewArtifactSchema,
  gpcResponseAssessmentSchema,
} from "@certscore/contracts";
import {
  getReportUnifiedFinding,
  getReportUnifiedFindingByAlias,
  getReportUnifiedFindingForSignal,
  getReportUnifiedFindingForValidationRule,
  getKnownCmpVendorName,
  resolveScanNoGoPresentation,
  type ReportSignalSource
} from "@website-signal-risk-scanner/shared";
import {
  hasConcreteRtbCookieSyncEvidence,
  hasDirectSensitiveCollectionSurfaceArtifact,
  hasConcreteSensitiveThirdPartyTrackingArtifact,
  hasScanLevelSensitiveSessionReplayCoPresenceArtifact,
  hasSensitiveSessionReplaySurfaceCooccurrenceArtifact
} from "./promotion-evidence-contracts";
import {
  derivePolicyPageTypeFromEvidence,
  derivePolicyPrimarySourceFromEvidence
} from "./policy-evidence-metadata";
import {
  getContradictionEvidenceBundle,
  isSpecificPolicyBehaviorPolicySnippet
} from "./contradiction-evidence-contract";
import {
  hasBehaviorReproducedFocusManagementEvidence,
  hasDocumentMetadataAccessibilityExamples,
  inferSplitAccessibilityFindingIdFromEvidence
} from "./accessibility-evidence";
import {
  evaluateCookieRetentionReview,
  getCookieRetentionEvidence
} from "./cookie-retention-review";
import {
  getRuntimeVendorDisclosureEvidence,
  RUNTIME_VENDOR_DISCLOSURE_SUBTYPE
} from "./runtime-vendor-disclosure";
import {
  CONSENT_CONTROL_LIFECYCLE_SUBTYPE,
  evaluateConsentControlLifecycleEvidence,
  getConsentControlLifecycleEvidence
} from "./consent-control-lifecycle";
import {
  CONSENT_GOVERNANCE_DISCLOSURE_CONCERN_ID,
  getConsentGovernanceDisclosureEvidence,
  evaluateConsentGovernanceDisclosureEvidence
} from "./consent-governance-disclosure";
import { buildPreConsentStorageAssessment } from "./runtime-cookie-evidence";
import {
  isRuntimeRequestEvidenceUrl,
  stripReportUrlAnnotation
} from "./report-facing-page-url";
import {
  evaluateChatVendorRequestUrlCoherence,
  evaluateControlPathVerificationCoherence,
  evaluatePolicySnippetContextCoherence,
  evaluateSessionReplayVendorRequestUrlCoherence
} from "./evidence-coherence";

import type { ReviewFindingSeverity } from "./canonical-review-finding";
import { deriveConcernPolicy } from "./concern-policy";
import { GDPR_TRANSPARENCY_MULTILINGUAL_ARTICLE13_PROFILE } from "./gdpr-transparency-production-profile";
import type { FetchQuality } from "./signal-fallback-evidence";
import { normalizeScanValidationFinding, type ScanValidationFinding } from "./validation-review-linking";
import { buildPromotionGradePreconsentRequests } from "./preconsent-public-evidence";
const MAX_POLICY_SNIPPET_LENGTH = 600;

function truncatePolicySnippet(value: string): string {
  if (value.length <= MAX_POLICY_SNIPPET_LENGTH) {
    return value;
  }
  const slicePoint = value.lastIndexOf(" ", MAX_POLICY_SNIPPET_LENGTH);
  const endIndex = slicePoint > 0 ? slicePoint : MAX_POLICY_SNIPPET_LENGTH;
  return `${value.slice(0, endIndex).trimEnd()}...`;
}

function isBlockedOrInterstitialCaliforniaChoiceText(value: string | null | undefined) {
  if (!value) {
    return false;
  }
  return /\b(?:blocked|access denied|security solution|confirm you are human|verify you are human|challenge page|captcha|email the site owner|waf|bot detection)\b/i.test(value) ||
    /(?:^|[/?&#_-])(?:blocked|captcha|challenge|interstitial|access-denied|access_denied|verify-human|confirm-human)(?:$|[/?&#=_-])/i.test(value);
}

function isCpraSaleShareChoiceCandidate(input: {
  label: string | null;
  url: string | null;
  selectionBasis: string | null;
  contextualText?: string[];
}) {
  const haystack = `${input.label ?? ""} ${input.url ?? ""} ${input.selectionBasis ?? ""} ${(input.contextualText ?? []).join(" ")}`;
  if (isBlockedOrInterstitialCaliforniaChoiceText(haystack)) {
    return false;
  }
  if (/\bdo not sell(?: or share)?|do not share|sell or share|sale\/share|ccpa|cpra|california privacy|limit the use of my sensitive/i.test(haystack)) {
    return true;
  }
  if (/\b(?:ad choices|privacy choices|your privacy choices|opt[- ]?out|targeted advertising|interest[- ]based ads?|cross[- ]context behavioral)\b/i.test(haystack)) {
    return /\b(?:ad choices|targeted advertising|interest[- ]based ads?|cross[- ]context behavioral|sale|share|sell|ccpa|cpra|california)\b/i.test(haystack);
  }
  return false;
}

export type NormalizedConcernOriginType =
  | "snapshot_signal"
  | "compatibility_signal"
  | "runtime_artifact"
  | "policy_enrichment"
  | "document_semantic"
  | "section_review"
  | "policy_review_queue"
  | "validation_rule";

export type NormalizedConcernEvidenceStrengthFlag =
  | "direct_runtime"
  | "policy_text"
  | "page_attributed"
  | "structured_validation"
  | "concrete_payload"
  | "key_page_discovery"
  | "fallback_only";

export type NormalizedConcernPageScope = "domain" | "page" | "multi_page" | "policy_page";
export type NormalizedConcernPolicyPageType =
  | "privacy_policy"
  | "cookie_policy"
  | "terms_of_service"
  | "accessibility_statement"
  | "contact_page"
  | "unknown_policy"
  | "non_policy"
  | null;

export type NormalizedConcernPromotionEligibility = "eligible" | "internal_only" | "blocked";

export type NormalizedConcernExternalSurfacingEligibility = "eligible" | "audit_only" | "suppress";

export type NormalizedConcernAssertionLevel = "weak" | "moderate" | "strong";

export type NormalizedConcernRegulatoryChecklistEligibility =
  | "gap_observed"
  | "no_match_found"
  | "observed"
  | "review_signal"
  | "none";

export type NormalizedConcernScoreEffect = {
  appliesTo: "certscore_overall" | "california_posture";
  deductionPoints: number;
  evidenceRefs: string[];
  framework: "california" | "site_integrity" | "accessibility";
  observedActivity: string[];
  policyKey: string;
  policyVersion: string;
  reasonCode: string;
};

export type ConsentOptionsControlProminenceState =
  | "dedicated_button"
  | "first_layer_control"
  | "inline_link_action_cluster"
  | "inline_link_first_layer_body"
  | "inline_link"
  | "persistent_link"
  | "balanced_accept_decline_no_first_layer_settings"
  | "accept_without_refusal_or_settings"
  | "no_granular_controls_retained"
  | "insufficient_retained_evidence";

export type NormalizedConcernNegativeEvidenceFlag =
  | "no_consent_surface_observed"
  | "no_consent_actionable_choice_observed"
  | "no_direct_runtime_replay_artifact_observed"
  | "no_direct_runtime_retargeting_artifact_observed"
  | "blocked_or_interstitial_evidence_observed"
  | "positive_surface_content_unverified"
  | "policy_rights_language_observed"
  | "policy_target_retrievable"
  | "policy_target_parsing_incomplete"
  | "missing_behavior_side_evidence"
  | "missing_policy_side_evidence"
  | "missing_contradiction_mapping"
  | "missing_policy_runtime_alignment_bridge"
  | "missing_explicit_contradiction_basis"
  | "missing_contradiction_bridge"
  | "missing_bridge_provenance"
  | "missing_specific_policy_anchor"
  | "missing_specific_runtime_anchor"
  | "missing_runtime_anchor"
  | "missing_runtime_request_url_evidence"
  | "missing_privacy_specific_contact_channel"
  | "unsupported_contradiction_mapping"
  | "unsupported_policy_runtime_mapping"
  | "weak_policy_anchor"
  | "boilerplate_policy_anchor"
  | "policy_semantic_review_incomplete"
  | "stale_legal_framework_reference_observed"
  | "runtime_tracking_review_incomplete"
  | "runtime_page_context_invalid"
  | "possible_policy_runtime_mismatch"
  | "policy_runtime_alignment_review_signal"
  | "insufficient_evidence_for_policy_behavior_conflict"
  | "model_suspicion_without_structured_support"
  | "producer_claim_failed_revalidation"
  | "missing_specific_runtime_artifact"
  | "missing_concrete_preconsent_artifact"
  | "missing_preconsent_sequence_evidence"
  | "missing_cookie_duration"
  | "missing_runtime_vendor_disclosure_evidence"
  | "missing_unmatched_runtime_vendor"
  | "missing_consent_control_lifecycle_evidence"
  | "missing_consent_governance_disclosure_evidence"
  | "missing_consent_governance_relevance_trigger"
  | "missing_consent_governance_gap_signal"
  | "missing_consent_governance_coverage_anchor"
  | "consent_governance_absence_only"
  | "strictly_necessary_storage_only"
  | "tag_manager_only_without_consent_context"
  | "consent_revisit_control_observed"
  | "incomplete_consent_control_lifecycle_coverage"
  | "canonical_consent_control_evidence_insufficient"
  | "missing_consent_tracking_context"
  | "prior_consent_state_may_hide_control"
  | "shallow_consent_control_search_scope"
  | "missing_post_reject_timing_evidence"
  | "post_choice_flow_deferred_from_core"
  | "ccpa_cpra_deferred_from_core"
  | "missing_concrete_sensitive_payload"
  | "missing_third_party_tracking_artifact"
  | "runtime_cookie_inventory_ignored_only"
  | "ordinary_cookie_banner_only"
  | "missing_material_scan_blocking_overlay"
  | "missing_consent_specific_blocking_evidence"
  | "missing_concrete_dark_pattern_child_finding"
  | "consent_surface_not_present"
  | "privacy_choice_surface_only"
  | "prior_consent_or_suppressed_banner_suspected"
  | "consent_surface_unstable_or_not_evaluable"
  | "reject_present_first_layer"
  | "reject_absent_first_layer"
  | "missing_privacy_choice_control_search_scope"
  | "clear_pricing_terms_context_observed"
  | "missing_representative_accessibility_examples"
  | "document_metadata_rule_not_top_finding_eligible"
  | "accessibility_examples_below_promotion_threshold";

export type NormalizedConcernEvidenceBundle = {
  counts: Record<string, number>;
  entities: Record<string, string[]>;
  fetchQuality: FetchQuality | null;
  flags: string[];
  pageUrls: string[];
  policyIsPrimarySource: boolean | null;
  policyPageType: NormalizedConcernPolicyPageType;
  policySnippets: string[];
  rawEvidence: Record<string, unknown> | null;
  runtimeArtifacts: string[];
  sourceUrls: string[];
};

export type NormalizedConcern = {
  allowedNarrativeTier: NormalizedConcernAssertionLevel;
  categoryId?: string;
  canonicalConcernKey: string;
  description: string;
  evidenceBundle: NormalizedConcernEvidenceBundle;
  evidenceStrengthFlags: NormalizedConcernEvidenceStrengthFlag[];
  externalSurfacingEligibility: NormalizedConcernExternalSurfacingEligibility;
  linkedValidationFinding?: ScanValidationFinding | null;
  linkedValidationRuleKeys?: string[];
  negativeEvidenceFlags: NormalizedConcernNegativeEvidenceFlag[];
  observedValue: string | null;
  originKey: string;
  originType: NormalizedConcernOriginType;
  pageScope: NormalizedConcernPageScope;
  policyIsPrimarySource: boolean | null;
  policyPageType: NormalizedConcernPolicyPageType;
  promotionEligibility: NormalizedConcernPromotionEligibility;
  regulatoryChecklistEligibility?: NormalizedConcernRegulatoryChecklistEligibility;
  scoreEffects?: NormalizedConcernScoreEffect[];
  severity: ReviewFindingSeverity;
  signalKey?: string;
  signalLabel?: string;
  signalSource?: ReportSignalSource;
  sourceType: "issue" | "signal" | "validation";
  suggestedUnifiedFindingId?: string;
  title: string;
};

export type GdprTransparencyArticle13ConcernState =
  | "sufficient"
  | "no_match_found"
  | "partial"
  | "ambiguous"
  | "missing";

export type ReviewFindingCandidateInput = {
  categoryId?: string;
  description: string;
  evidence?: string[];
  fallbackEvidence?: Record<string, unknown>;
  linkedValidationFinding?: ScanValidationFinding | null;
  observedValue: string | null;
  severity: ReviewFindingSeverity;
  signalKey?: string;
  signalLabel?: string;
  signalSource?: ReportSignalSource;
  sourceType: "issue" | "signal";
  title: string;
};

export type ConcernBackedUnifiedFindingCandidate = ReviewFindingCandidateInput & {
  normalizedConcern: NormalizedConcern;
};

export type PolicyReviewConcernInput = {
  categoryId?: string;
  description: string;
  evidence: Record<string, unknown> | null | undefined;
  observedValue?: string | null;
  pageUrl?: string | null;
  reason: string;
  ruleKey: string;
  severity: ReviewFindingSeverity;
  title: string;
};

function uniqueStrings(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => typeof value === "string" && value.trim().length > 0))];
}

function normalizeTitleKey(title: string) {
  return title.trim().toLowerCase();
}

function addEntity(target: Record<string, string[]>, key: string, values: string[]) {
  const cleaned = uniqueStrings(values);
  if (cleaned.length === 0) {
    return;
  }

  target[key] = uniqueStrings([...(target[key] ?? []), ...cleaned]);
}

function getStringArrayEvidence(value: unknown) {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
    : [];
}

function getNestedStringEvidence(value: unknown): string[] {
  if (typeof value === "string" && value.trim().length > 0) {
    return [value.trim()];
  }
  if (Array.isArray(value)) {
    return value.flatMap(getNestedStringEvidence);
  }
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).flatMap(getNestedStringEvidence);
  }
  return [];
}

function getStringValue(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function getPlainRecordArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object" && !Array.isArray(entry))
    : [];
}

function compactJsonRows(rows: Array<Record<string, unknown>>, limit = 12) {
  return rows.flatMap((entry) => {
    try {
      return [JSON.stringify(entry)];
    } catch {
      return [];
    }
  }).slice(0, limit);
}

function getBooleanValue(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

function getNumberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function hasConcretePayloadEvidence(rawEvidence: Record<string, unknown> | null | undefined) {
  if (!Array.isArray(rawEvidence?.sensitivePayloadViolations) && !Array.isArray(rawEvidence?.sensitive_payload_violations)) {
    return false;
  }

  const rows = Array.isArray(rawEvidence?.sensitivePayloadViolations)
    ? rawEvidence.sensitivePayloadViolations
    : Array.isArray(rawEvidence?.sensitive_payload_violations)
      ? rawEvidence.sensitive_payload_violations
      : [];

  return rows.some(
    (row): boolean =>
      Boolean(row) &&
      typeof row === "object" &&
      (row as { evidenceStrength?: unknown }).evidenceStrength !== "detector_only"
  );
}

function hasThirdPartyTrackingEvidence(rawEvidence: Record<string, unknown> | null | undefined) {
  if (!rawEvidence) {
    return false;
  }

  if (hasConcreteSensitiveThirdPartyTrackingArtifact(rawEvidence)) {
    return true;
  }

  return false;
}

function hasRetainedSessionReplayRuntimeArtifactForSpecialization(rawEvidence: Record<string, unknown> | null | undefined) {
  if (!rawEvidence) {
    return false;
  }
  if (rawEvidence.session_replay_runtime_detected === true || rawEvidence.sessionReplayRuntimeDetected === true) {
    return true;
  }
  if (rawEvidence.session_replay_vendor_artifact_present === true || rawEvidence.sessionReplayVendorArtifactPresent === true) {
    return true;
  }
  const runtimeValues = [
    ...getStringArrayEvidence(rawEvidence.session_replay_runtime_artifacts),
    ...getStringArrayEvidence(rawEvidence.sessionReplayRuntimeArtifacts),
    ...getStringArrayEvidence(rawEvidence.session_replay_runtime_vendors),
    ...getStringArrayEvidence(rawEvidence.sessionReplayRuntimeVendors),
    ...getStringArrayEvidence(rawEvidence.runtimeVendors)
  ].join(" ");
  return /fullstory|hotjar|clarity|contentsquare|mouseflow|smartlook|logrocket|sessioncam|quantummetric|glassbox|session[_ -]?replay/i.test(runtimeValues);
}

function hasSensitiveSessionReplayCorrelationLabel(rawEvidence: Record<string, unknown> | null | undefined) {
  return getPlainRecordArray(rawEvidence?.sensitivePayloadViolations)
    .some((row) => getStringValue(row.evidenceSource ?? row.evidence_source) === "sensitive_field_session_replay_correlation");
}

function getPolicyArrayValue(rawEvidence: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    const value = rawEvidence?.[key];
    if (Array.isArray(value)) {
      return value;
    }
  }

  return null;
}

function getPolicyBooleanValue(rawEvidence: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    if (typeof rawEvidence?.[key] === "boolean") {
      return rawEvidence[key] as boolean;
    }
  }

  return null;
}

function getPolicyStringValue(rawEvidence: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    if (typeof rawEvidence?.[key] === "string" && String(rawEvidence[key]).trim().length > 0) {
      return String(rawEvidence[key]).trim();
    }
  }

  return null;
}

function getPolicyNumberValue(rawEvidence: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    if (typeof rawEvidence?.[key] === "number" && Number.isFinite(rawEvidence[key] as number)) {
      return rawEvidence[key] as number;
    }
  }

  return null;
}

function normalizePolicySemanticEvidence(rawEvidence: Record<string, unknown> | null | undefined) {
  if (!rawEvidence) {
    return null;
  }

  const normalized = { ...rawEvidence };

  const assignString = (canonicalKey: string, legacyKeys: string[]) => {
    if (typeof normalized[canonicalKey] === "string" && String(normalized[canonicalKey]).trim().length > 0) {
      return;
    }

    const value = getPolicyStringValue(rawEvidence, legacyKeys);
    if (value !== null) {
      normalized[canonicalKey] = value;
    }
  };

  const assignNumber = (canonicalKey: string, legacyKeys: string[]) => {
    if (typeof normalized[canonicalKey] === "number" && Number.isFinite(normalized[canonicalKey] as number)) {
      return;
    }

    const value = getPolicyNumberValue(rawEvidence, legacyKeys);
    if (value !== null) {
      normalized[canonicalKey] = value;
    }
  };

  const assignBoolean = (canonicalKey: string, legacyKeys: string[]) => {
    if (typeof normalized[canonicalKey] === "boolean") {
      return;
    }

    const value = getPolicyBooleanValue(rawEvidence, legacyKeys);
    if (value !== null) {
      normalized[canonicalKey] = value;
    }
  };

  const assignArray = (canonicalKey: string, legacyKeys: string[]) => {
    if (Array.isArray(normalized[canonicalKey])) {
      return;
    }

    const value = getPolicyArrayValue(rawEvidence, legacyKeys);
    if (Array.isArray(value)) {
      normalized[canonicalKey] = value;
    }
  };

  assignString("policyExtractionStatus", ["policyExtractionStatus", "policy_extraction_status"]);
  assignNumber("policySemanticConfidence", ["policySemanticConfidence", "policy_semantic_confidence"]);
  assignNumber("policyCoverageRatio", ["policyCoverageRatio", "policy_coverage_ratio"]);
  assignNumber("policySnippetCount", ["policySnippetCount", "policy_snippet_count"]);
  assignString("policyDsarMechanism", ["policyDsarMechanism", "policy_dsar_mechanism"]);
  assignArray("policyRightsSignals", ["policyRightsSignals", "policy_rights_signals"]);
  assignArray("policyDataCategories", ["policyDataCategories", "policy_data_categories"]);
  assignBoolean("policySubprocessorsListed", ["policySubprocessorsListed", "policy_subprocessors_listed"]);
  assignBoolean("subscriptionCancellationPolicyPresent", [
    "subscriptionCancellationPolicyPresent",
    "subscription_cancellation_policy_present"
  ]);
  assignBoolean("cancellationTermsPresent", ["cancellationTermsPresent", "cancellation_terms_present"]);
  assignBoolean("policyCancellationOrRefundPresent", [
    "policyCancellationOrRefundPresent",
    "policy_cancellation_or_refund_present"
  ]);
  assignBoolean("accountClosureTermsPresent", ["accountClosureTermsPresent", "account_closure_terms_present"]);
  assignString("pageType", ["pageType", "page_type"]);
  assignString("pageUrl", ["pageUrl", "page_url"]);
  assignString("sourceUrl", ["sourceUrl", "source_url"]);
  assignBoolean("policyIsPrimarySource", [
    "policyIsPrimarySource",
    "policy_is_primary_source",
    "isPrimaryPolicy",
    "is_primary_policy",
    "isPrimaryPolicyEnrichment",
    "is_primary_policy_enrichment"
  ]);
  assignString("policySourceRole", ["policySourceRole", "policy_source_role"]);

  if (!normalized.policyFieldCoverage && rawEvidence.policy_field_coverage && typeof rawEvidence.policy_field_coverage === "object") {
    normalized.policyFieldCoverage = rawEvidence.policy_field_coverage;
  }

  return normalized;
}

function getPolicyFieldCoverage(rawEvidence: Record<string, unknown> | null | undefined) {
  const value =
    rawEvidence?.policyFieldCoverage && typeof rawEvidence.policyFieldCoverage === "object"
      ? rawEvidence.policyFieldCoverage
      : null;

  return value as Record<string, { confidence?: unknown; found?: unknown; snippetHash?: unknown }> | null;
}

function hasStructuredPolicySupport(rawEvidence: Record<string, unknown> | null | undefined) {
  const extractionStatus = getPolicyStringValue(rawEvidence, ["policyExtractionStatus"]);
  const semanticConfidence = getPolicyNumberValue(rawEvidence, ["policySemanticConfidence"]);
  const coverageRatio = getPolicyNumberValue(rawEvidence, ["policyCoverageRatio"]);
  const snippetCount = getPolicyNumberValue(rawEvidence, ["policySnippetCount"]);

  return (
    extractionStatus === "fetched" &&
    typeof semanticConfidence === "number" &&
    semanticConfidence >= 0.6 &&
    ((typeof coverageRatio === "number" && coverageRatio >= 0.35) ||
      (typeof snippetCount === "number" && snippetCount >= 1))
  );
}

function getFieldCoverageState(
  rawEvidence: Record<string, unknown> | null | undefined,
  pattern: RegExp
) {
  const coverage = getPolicyFieldCoverage(rawEvidence);
  if (!coverage) {
    return null;
  }

  const entries = Object.entries(coverage).filter(([key]) => pattern.test(key));
  if (entries.length === 0) {
    return null;
  }

  const foundValues = entries.map(([, value]) => value?.found).filter((value) => typeof value === "boolean") as boolean[];
  if (foundValues.length === 0) {
    return null;
  }

  return foundValues.some(Boolean);
}

export function inferSpecializedUnifiedFindingId(input: {
  currentSuggestedId?: string;
  originType?: NormalizedConcernOriginType;
  rawEvidence?: Record<string, unknown> | null;
  signalKey?: string;
  title?: string;
}) {
  const rawEvidence = input.rawEvidence ?? null;
  const currentId = input.currentSuggestedId ?? null;
  const title = (input.title ?? "").toLowerCase();

  const keyboardIssueCount =
    getNumberValue(rawEvidence?.wcagKeyboardNavigationIssueCount) ??
    getNumberValue(rawEvidence?.wcag_keyboard_navigation_issue_count);
  if (
    typeof keyboardIssueCount === "number" &&
    keyboardIssueCount >= 3 &&
    (input.signalKey?.startsWith("accessibility.") || /keyboard|accessibility|wcag/i.test(title))
  ) {
    return "keyboard_only_task_completion_blocked";
  }

  const formLabelIssueCount =
    getNumberValue(rawEvidence?.wcagFormLabelErrorCount) ??
    getNumberValue(rawEvidence?.wcag_form_label_error_count);
  if (
    typeof formLabelIssueCount === "number" &&
    formLabelIssueCount >= 3 &&
    (input.signalKey?.startsWith("accessibility.") || /form|label|accessibility|wcag/i.test(title))
  ) {
    return "critical_form_completion_barrier";
  }

  if (hasBehaviorReproducedFocusManagementEvidence(rawEvidence)) {
    return "focus_management_issue";
  }

  if (
    hasDocumentMetadataAccessibilityExamples(rawEvidence) &&
    (currentId === "accessibility_risk_score" ||
      currentId === "wcag_issue_summary" ||
      currentId === "form_label_issues" ||
      currentId === "link_name_issues" ||
      currentId === "aria_issues" ||
      input.signalKey?.startsWith("accessibility.") ||
      /accessibility|axe|wcag|semantic|label|language|document title|document-title|html-has-lang/i.test(title))
  ) {
    return "semantic_labeling_accessibility_issue";
  }

  const splitAccessibilityFindingId = inferSplitAccessibilityFindingIdFromEvidence(rawEvidence);
  if (
    splitAccessibilityFindingId &&
    (currentId === "accessibility_risk_score" ||
      currentId === "form_label_issues" ||
      currentId === "link_name_issues" ||
      currentId === "keyboard_navigation_issues" ||
      currentId === "focus_indicator_issues" ||
      currentId === "aria_issues" ||
      input.signalKey?.startsWith("accessibility.") ||
      /accessibility|axe|wcag|contrast|keyboard|label|aria|alt text|alternative text/.test(title))
  ) {
    return splitAccessibilityFindingId;
  }

  const attributedUrls = [
    ...getStringArrayEvidence(rawEvidence?.pageUrls),
    ...getStringArrayEvidence(rawEvidence?.sourceUrls),
    getStringValue(rawEvidence?.pageUrl),
    getStringValue(rawEvidence?.sourceUrl)
  ].filter((value): value is string => Boolean(value));
  const policySnippets = [
    ...getStringArrayEvidence(rawEvidence?.policySnippets),
    getStringValue(rawEvidence?.policySummaryShort)
  ].filter((value): value is string => Boolean(value));

  const runtimeRequestUrlsForSpecialization = uniqueStrings([
    ...getStringArrayEvidence(rawEvidence?.runtimeRequestUrls),
    ...getStringArrayEvidence(rawEvidence?.runtime_request_urls),
    ...getStringArrayEvidence(rawEvidence?.sourceUrls).filter(isRuntimeRequestEvidenceUrl),
    ...getStringArrayEvidence(rawEvidence?.source_urls).filter(isRuntimeRequestEvidenceUrl),
    ...getStringArrayEvidence(rawEvidence?.requestUrls),
    ...getStringArrayEvidence(rawEvidence?.request_urls),
    ...getPlainRecordArray(rawEvidence?.sensitivePayloadViolations)
      .flatMap((row) => getStringValue(row.requestUrl ?? row.request_url) ?? [])
  ]).map(stripReportUrlAnnotation);
  const specializationEvidence =
    runtimeRequestUrlsForSpecialization.length > 0
      ? {
          ...(rawEvidence ?? {}),
          runtimeRequestUrls: runtimeRequestUrlsForSpecialization
        }
      : rawEvidence;
  const hasSensitiveSurface = hasDirectSensitiveCollectionSurfaceArtifact(specializationEvidence);
  if (
    hasSensitiveSurface &&
    (input.signalKey === "commerce.high_sensitivity_data_collection_detected" ||
      input.signalKey === "commerce.form_collects_health_information" ||
      input.signalKey === "commerce.form_collects_financial_information" ||
      input.signalKey === "commerce.form_collects_government_id" ||
      input.signalKey === "commerce.form_collects_geolocation" ||
      input.signalKey === "commerce.form_collects_ssn")
  ) {
    if (
      hasSensitiveSessionReplaySurfaceCooccurrenceArtifact(specializationEvidence) ||
      hasSensitiveSessionReplayCorrelationLabel(specializationEvidence)
    ) {
      return "possible_session_replay_on_sensitive_input_surface";
    }

    if (
      hasScanLevelSensitiveSessionReplayCoPresenceArtifact(specializationEvidence) ||
      (
        rawEvidence?.signalKey === undefined &&
        hasRetainedSessionReplayRuntimeArtifactForSpecialization(specializationEvidence)
      )
    ) {
      return "session_replay_present_with_sensitive_surfaces_observed";
    }

    if (hasThirdPartyTrackingEvidence(specializationEvidence)) {
      return "sensitive_data_collection_with_third_party_tracking_present";
    }

    return "sensitive_collection_surface_observed";
  }

  if (currentId === "account_exit_terms_missing") {
    const subscriptionCancellationPolicyPresent = getPolicyBooleanValue(rawEvidence, [
      "subscriptionCancellationPolicyPresent"
    ]);
    const cancellationTermsPresent = getPolicyBooleanValue(rawEvidence, [
      "cancellationTermsPresent"
    ]);
    const policyCancellationOrRefundPresent = getPolicyBooleanValue(rawEvidence, [
      "policyCancellationOrRefundPresent"
    ]);
    const accountClosureTermsPresent = getPolicyBooleanValue(rawEvidence, [
      "accountClosureTermsPresent"
    ]);

    if (
      (subscriptionCancellationPolicyPresent === false || policyCancellationOrRefundPresent === false) &&
      cancellationTermsPresent !== true &&
      accountClosureTermsPresent !== true
    ) {
      return "cancellation_method_disclosure_missing";
    }
  }

  if ((!currentId || currentId === "low_confidence_policy_extraction") && hasStructuredPolicySupport(rawEvidence)) {
    const policyDataCategories = getPolicyArrayValue(rawEvidence, [
      "policyDataCategories"
    ]);
    const policySubprocessorsListed = getPolicyBooleanValue(rawEvidence, [
      "policySubprocessorsListed"
    ]);
    const dataCategoriesCoverage = getFieldCoverageState(rawEvidence, /data[_-]?categor|category|categories/i);
    const purposeCoverage = getFieldCoverageState(rawEvidence, /purpose|processing[_-]?purpose|data[_-]?use|use[_-]?of[_-]?data/i);

    if (
      Array.isArray(policyDataCategories) &&
      policyDataCategories.length === 0 &&
      dataCategoriesCoverage !== true
    ) {
      return "data_categories_disclosure_missing";
    }

    if (policySubprocessorsListed === false) {
      return "third_party_recipient_disclosure_missing";
    }

    if (purposeCoverage === false) {
      return "purpose_of_use_disclosure_missing";
    }
  }

  if (currentId === "targeted_advertising_choices_present") {
    const isGuessedOnly = rawEvidence?.keyPageGuessedOnly === true || rawEvidence?.key_page_guessed_only === true;
    const hasExplicitControlUrl = attributedUrls.some((value) => {
      if (!/privacy-choices|privacy_choices|your-privacy-choices|do-not-sell|do-not-share|opt-?out|ad-choices|cookie/i.test(value)) {
        return false;
      }

      if (!isGuessedOnly) {
        return true;
      }

      return !/\/(?:legal\/)?cookies\/?$/i.test(value);
    });
    const hasExplicitControlSnippet = policySnippets.some((value) =>
      /privacy choices|your privacy choices|do not sell|do not share|ad choices|manage cookies|cookie settings|global privacy control|\bgpc\b/i.test(
        value
      )
    );
    const hasRightsLikeSnippet = policySnippets.some((value) =>
      /privacy rights|ccpa privacy rights|the right to access|the right to request|delete request|access request|correction request/i.test(
        value
      )
    );
    if (!hasExplicitControlUrl && isGuessedOnly && hasRightsLikeSnippet) {
      return "privacy_rights_path_present";
    }
  }

  return currentId ?? undefined;
}

function extractEvidenceFromRaw(rawEvidence: Record<string, unknown> | null | undefined) {
  if (!rawEvidence) {
    return {
      counts: {} as Record<string, number>,
      entities: {} as Record<string, string[]>,
      fetchQuality: null as FetchQuality | null,
      flags: [] as string[],
      pageUrls: [] as string[],
      policyIsPrimarySource: null,
      policyPageType: null as NormalizedConcernPolicyPageType,
      policySnippets: [] as string[],
      rawEvidence: null as Record<string, unknown> | null,
      runtimeArtifacts: [] as string[],
      sourceUrls: [] as string[]
    };
  }

  const counts: Record<string, number> = {};
  const entities: Record<string, string[]> = {};
  if (hasTypedConsentVisualProminence(rawEvidence.consentVisualProminence) &&
    (rawEvidence.consentProminenceMateriality as { outcome?: string } | undefined)?.outcome !== "styling_only") {
    addEntity(entities, "consentVisualProminence", [JSON.stringify(rawEvidence.consentVisualProminence)]);
  }
  const flags = new Set<string>();
  const pageUrls = new Set<string>();
  const sourceUrls = new Set<string>();
  const policySnippets = new Set<string>();
  const runtimeArtifacts = new Set<string>();
  const cookieRetentionEvidence = getCookieRetentionEvidence(rawEvidence);
  const runtimeVendorDisclosureEvidence = getRuntimeVendorDisclosureEvidence(rawEvidence);
  const consentControlLifecycleEvidence = getConsentControlLifecycleEvidence(rawEvidence);
  const consentControlLifecycleReview = evaluateConsentControlLifecycleEvidence(rawEvidence);
  const consentGovernanceDisclosureEvidence = getConsentGovernanceDisclosureEvidence(rawEvidence);
  const addPageUrl = (value: string | null | undefined) => {
    if (!value) {
      return;
    }
    const normalizedValue = stripReportUrlAnnotation(value);
    if (/^https?:\/\//i.test(normalizedValue) && !isRuntimeRequestEvidenceUrl(normalizedValue)) {
      pageUrls.add(normalizedValue);
    }
  };
  const addSourceUrl = (value: string | null | undefined) => {
    if (!value) {
      return;
    }
    const normalizedValue = stripReportUrlAnnotation(value);
    if (!/^https?:\/\//i.test(normalizedValue)) {
      return;
    }
    if (isRuntimeRequestEvidenceUrl(normalizedValue)) {
      addEntity(entities, "runtimeRequestUrls", [normalizedValue]);
      return;
    }
    sourceUrls.add(normalizedValue);
  };
  for (const artifact of getStringArrayEvidence(rawEvidence.runtimeEvidenceArtifacts ?? rawEvidence.runtime_evidence_artifacts)) {
    runtimeArtifacts.add(artifact);
  }

  for (const cookie of cookieRetentionEvidence) {
    addPageUrl(cookie.pageUrl);
    addEntity(entities, "cookieRetentionEvidence", [JSON.stringify(cookie)]);
    addEntity(entities, "runtime_cookie_names", [cookie.name]);
    addEntity(entities, "runtime_cookie_categories", [cookie.classification ?? cookie.category]);
    addEntity(entities, "runtimeCookieDomains", [cookie.domain]);
    if (cookie.vendor) {
      addEntity(entities, "runtimeVendors", [cookie.vendor]);
    }
    if (cookie.sourceRequestUrl) {
      addSourceUrl(cookie.sourceRequestUrl);
      addEntity(entities, "runtimeRequestUrls", [cookie.sourceRequestUrl]);
    }
    runtimeArtifacts.add(
      `${cookie.name} on ${cookie.domain} was observed on ${cookie.pageUrl} with an expiry around ${Math.round(cookie.durationDays ?? 0)} days (${cookie.classification ?? cookie.category}).`
    );
  }
  if (cookieRetentionEvidence.length > 0) {
    counts.cookieRetentionEvidenceCount = cookieRetentionEvidence.length;
  }
  for (const evidence of runtimeVendorDisclosureEvidence) {
    addEntity(entities, "findingSubtype", [RUNTIME_VENDOR_DISCLOSURE_SUBTYPE]);
    addEntity(entities, "runtimeVendorDisclosureEvidence", [JSON.stringify(evidence)]);
    addEntity(entities, "observedRuntimeVendors", evidence.observedRuntimeVendors);
    addEntity(entities, "observedRuntimeDomains", evidence.observedRuntimeDomains);
    addEntity(entities, "runtimeVendors", evidence.observedRuntimeVendors);
    addEntity(entities, "runtimeDomains", evidence.observedRuntimeDomains);
    addEntity(entities, "unmatchedRuntimeVendors", evidence.unmatchedRuntimeVendors);
    addEntity(entities, "unmatchedRuntimeDomains", evidence.unmatchedRuntimeDomains);
    addEntity(entities, "policySurfacesSearched", evidence.policySurfacesSearched.map((surface) => JSON.stringify(surface)));
    addEntity(entities, "mismatchRationale", [evidence.mismatchRationale]);
    addEntity(entities, "runtimeVendorCategories", evidence.categories ?? []);
    if (evidence.cookiePolicyUrl) {
      addSourceUrl(evidence.cookiePolicyUrl);
      addEntity(entities, "policySourceUrl", [evidence.cookiePolicyUrl]);
    }
    if (evidence.privacyPolicyUrl) {
      addSourceUrl(evidence.privacyPolicyUrl);
      addEntity(entities, "policySourceUrl", [evidence.privacyPolicyUrl]);
    }
    for (const surface of evidence.policySurfacesSearched) {
      if (surface.url) {
        addSourceUrl(surface.url);
      }
    }
    if (evidence.mismatchRationale) {
      runtimeArtifacts.add(evidence.mismatchRationale);
    }
    const unmatchedEntryCount = Math.max(evidence.unmatchedRuntimeVendors.length, evidence.unmatchedRuntimeDomains.length);
    if (unmatchedEntryCount > 0 && evidence.mismatchRationale.trim().length > 0) {
      runtimeArtifacts.add(
        `Disclosure alignment note: ${unmatchedEntryCount} observed runtime vendor/domain entr${unmatchedEntryCount === 1 ? "y was" : "ies were"} not clearly reflected in retained disclosure evidence.`
      );
    }
    counts.matchedVendorDisclosureCount = (counts.matchedVendorDisclosureCount ?? 0) + evidence.matchedVendorDisclosureCount;
    counts.unmatchedVendorDisclosureCount = (counts.unmatchedVendorDisclosureCount ?? 0) + evidence.unmatchedVendorDisclosureCount;
  }
  if (runtimeVendorDisclosureEvidence.length > 0) {
    counts.runtimeVendorDisclosureEvidenceCount = runtimeVendorDisclosureEvidence.length;
    flags.add(RUNTIME_VENDOR_DISCLOSURE_SUBTYPE);
  }

  if (consentControlLifecycleEvidence) {
    addEntity(entities, "consentControlLifecycleEvidence", [JSON.stringify(consentControlLifecycleEvidence)]);
    addEntity(entities, "consentControlPagesChecked", consentControlLifecycleEvidence.pagesChecked);
    addEntity(entities, "consentControlsSearched", consentControlLifecycleEvidence.controlsSearched);
    addEntity(entities, "consentFooterLinksInspected", consentControlLifecycleEvidence.footerLinksInspected);
    for (const pageUrl of consentControlLifecycleEvidence.pagesChecked) {
      addPageUrl(pageUrl);
    }
    addEntity(
      entities,
      "consentObservedReopenControls",
      (consentControlLifecycleEvidence.observedControls ?? [])
        .map((control) => typeof control.text === "string" ? control.text : null)
        .filter((value): value is string => Boolean(value))
    );
    addEntity(entities, "consentControlCoverageStatus", [consentControlLifecycleEvidence.coverageStatus]);
  }

  if (consentControlLifecycleEvidence && consentControlLifecycleReview.disposition === "eligible") {
    addEntity(entities, "findingSubtype", [CONSENT_CONTROL_LIFECYCLE_SUBTYPE, "consent_control_not_reopenable"]);
    counts.consentControlPagesChecked = consentControlLifecycleEvidence.pagesChecked.length;
    counts.consentControlsSearched = consentControlLifecycleEvidence.controlsSearched.length;
    counts.consentFooterLinksInspected = consentControlLifecycleEvidence.footerLinksInspected.length;
    flags.add(CONSENT_CONTROL_LIFECYCLE_SUBTYPE);
    runtimeArtifacts.add(
      "No obvious cookie preferences, privacy settings, or consent-preference reopen control was observed on the scanned public pages."
    );
  }

  if (consentGovernanceDisclosureEvidence &&
      evaluateConsentGovernanceDisclosureEvidence(rawEvidence).disposition === "eligible") {
    addEntity(entities, "findingSubtype", [CONSENT_GOVERNANCE_DISCLOSURE_CONCERN_ID]);
    addEntity(entities, "consentGovernanceDisclosureEvidence", [JSON.stringify(consentGovernanceDisclosureEvidence)]);
    addEntity(entities, "observedConsentVendors", consentGovernanceDisclosureEvidence.supportingAnchors.observedConsentVendors ?? []);
    addEntity(entities, "observedTrackingVendors", consentGovernanceDisclosureEvidence.supportingAnchors.observedTrackingVendors ?? []);
    addEntity(entities, "consentGovernancePolicyUrls", consentGovernanceDisclosureEvidence.supportingAnchors.policyUrls ?? []);
    addEntity(entities, "consentGovernanceCookiePolicyUrls", consentGovernanceDisclosureEvidence.supportingAnchors.cookiePolicyUrls ?? []);
    addEntity(entities, "consentGovernancePreferenceCenterUrls", consentGovernanceDisclosureEvidence.supportingAnchors.preferenceCenterUrls ?? []);
    for (const url of [
      ...(consentGovernanceDisclosureEvidence.supportingAnchors.policyUrls ?? []),
      ...(consentGovernanceDisclosureEvidence.supportingAnchors.cookiePolicyUrls ?? []),
      ...(consentGovernanceDisclosureEvidence.supportingAnchors.preferenceCenterUrls ?? [])
    ]) {
      addSourceUrl(url);
    }
    for (const anchor of consentGovernanceDisclosureEvidence.supportingAnchors.textAnchors ?? []) {
      addSourceUrl(anchor.url);
      if (anchor.snippet) {
        policySnippets.add(truncatePolicySnippet(anchor.snippet));
      }
    }
    counts.consentGovernancePolicySurfaceCount = [
      ...(consentGovernanceDisclosureEvidence.supportingAnchors.policyUrls ?? []),
      ...(consentGovernanceDisclosureEvidence.supportingAnchors.cookiePolicyUrls ?? []),
      ...(consentGovernanceDisclosureEvidence.supportingAnchors.preferenceCenterUrls ?? [])
    ].length;
    flags.add(CONSENT_GOVERNANCE_DISCLOSURE_CONCERN_ID);
    runtimeArtifacts.add(
      "Consent governance disclosure note: retained public materials did not clearly explain how users can revisit, change, withdraw, retain, renew, expire, or understand consent choices."
    );
  }

  const policyClaimCandidates = getPlainRecordArray(rawEvidence.policyClaimCandidates ?? rawEvidence.policy_claim_candidates);
  const runtimeBehaviorArtifacts = getPlainRecordArray(rawEvidence.runtimeBehaviorArtifacts ?? rawEvidence.runtime_behavior_artifacts);
  const policyRuntimeBridgeCandidates = getPlainRecordArray(
    rawEvidence.policyRuntimeBridgeCandidates ?? rawEvidence.policy_runtime_bridge_candidates
  );

  if (policyClaimCandidates.length > 0) {
    addEntity(entities, "policyClaimCandidates", compactJsonRows(policyClaimCandidates, 12));
    addEntity(
      entities,
      "policyClaimTypes",
      policyClaimCandidates.flatMap((claim) => getStringValue(claim.claimType ?? claim.claim_type) ?? [])
    );
    for (const claim of policyClaimCandidates) {
      const sourceUrl = getStringValue(claim.sourceUrl ?? claim.source_url);
      const snippet = getStringValue(claim.snippet);
      if (sourceUrl) {
        addSourceUrl(sourceUrl);
        addEntity(entities, "policySourceUrl", [sourceUrl]);
      }
      if (snippet) {
        policySnippets.add(truncatePolicySnippet(snippet));
      }
    }
    counts.policyClaimCandidateCount = policyClaimCandidates.length;
  }

  if (runtimeBehaviorArtifacts.length > 0) {
    addEntity(entities, "runtimeBehaviorArtifacts", compactJsonRows(runtimeBehaviorArtifacts, 12));
    addEntity(
      entities,
      "runtimeVendors",
      runtimeBehaviorArtifacts.flatMap((artifact) => getStringValue(artifact.vendor) ?? [])
    );
    addEntity(
      entities,
      "runtimeDomains",
      runtimeBehaviorArtifacts.flatMap((artifact) => getStringValue(artifact.host ?? artifact.hostname ?? artifact.domain) ?? [])
    );
    for (const artifact of runtimeBehaviorArtifacts) {
      const url = getStringValue(artifact.url ?? artifact.requestUrl ?? artifact.request_url);
      const host = getStringValue(artifact.host ?? artifact.hostname ?? artifact.domain);
      const vendor = getStringValue(artifact.vendor);
      const artifactType = getStringValue(artifact.artifactType ?? artifact.artifact_type);
      const cookieName = getStringValue(artifact.cookieName ?? artifact.cookie_name);
      const storageKey = getStringValue(artifact.storageKey ?? artifact.storage_key);
      if (url) {
        addSourceUrl(url);
        addEntity(entities, "runtimeRequestUrls", [url]);
      }
      if (host || vendor || url || cookieName || storageKey) {
        runtimeArtifacts.add(
          [
            artifactType ? `Runtime ${artifactType}` : "Runtime artifact",
            vendor ? `for ${vendor}` : null,
            host ? `on ${host}` : null,
            cookieName ? `cookie ${cookieName}` : null,
            storageKey ? `storage ${storageKey}` : null,
            url ? `(${stripReportUrlAnnotation(url)})` : null
          ].filter(Boolean).join(" ")
        );
      }
    }
    counts.runtimeBehaviorArtifactCount = runtimeBehaviorArtifacts.length;
  }

  if (policyRuntimeBridgeCandidates.length > 0) {
    addEntity(entities, "policyRuntimeBridgeCandidates", compactJsonRows(policyRuntimeBridgeCandidates, 12));
    addEntity(
      entities,
      "policyRuntimeBridgeRuleIds",
      policyRuntimeBridgeCandidates.flatMap((bridge) => getStringValue(bridge.bridgeRuleId ?? bridge.bridge_rule_id) ?? [])
    );
    const hasAlignmentReviewBridge = policyRuntimeBridgeCandidates.some((bridge) => {
      const mappingType = getStringValue(bridge.mappingType ?? bridge.mapping_type);
      const supportsPromotionCandidate = getBooleanValue(bridge.supportsPromotionCandidate ?? bridge.supports_promotion_candidate);
      return mappingType === "deterministic_policy_runtime_review_mapping" && supportsPromotionCandidate === true;
    });
    if (hasAlignmentReviewBridge) {
      flags.add("policy_runtime_alignment_review_signal");
      runtimeArtifacts.add("Policy/runtime alignment review bridge retained between policy disclosure text and concrete runtime behavior.");
    }
    counts.policyRuntimeBridgeCandidateCount = policyRuntimeBridgeCandidates.length;
  }

  const preSubmitTextCaptureRows = [
    ...(
      Array.isArray(rawEvidence.preSubmitTextCaptureEvidence)
        ? rawEvidence.preSubmitTextCaptureEvidence
        : Array.isArray(rawEvidence.pre_submit_text_capture_evidence)
          ? rawEvidence.pre_submit_text_capture_evidence
          : []
    ),
    ...(
      Array.isArray(rawEvidence.signalValue) &&
      rawEvidence.signalKey === "privacy.pre_submit_text_capture_detected"
        ? rawEvidence.signalValue
        : []
    )
  ].filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object");
  for (const row of preSubmitTextCaptureRows) {
    const pageUrl = getStringValue(row.pageUrl ?? row.page_url);
    const requestDomain = getStringValue(row.requestDomain ?? row.request_domain);
    const requestUrl = getStringValue(row.requestUrl ?? row.request_url);
    const destinationClassification = getStringValue(row.destinationClassification ?? row.destination_classification);
    const matchType = getStringValue(row.matchType ?? row.match_type);
    if (pageUrl) {
      addPageUrl(pageUrl);
    }
    addEntity(entities, "preSubmitTextCaptureRequestDomains", requestDomain ? [requestDomain] : []);
    addEntity(entities, "preSubmitTextCaptureClassifications", destinationClassification ? [destinationClassification] : []);
    if (requestDomain && destinationClassification && matchType) {
      runtimeArtifacts.add(
        `Pre-submit probe observed ${matchType} sentinel in ${destinationClassification} request to ${requestDomain}${requestUrl ? ` (${requestUrl})` : ""}.`
      );
    }
  }
  if (preSubmitTextCaptureRows.length > 0) {
    counts.preSubmitTextCaptureEvidenceCount = preSubmitTextCaptureRows.length;
  }

  if (Array.isArray(rawEvidence.accessibilityRuleExamples)) {
    for (const entry of rawEvidence.accessibilityRuleExamples) {
      if (!entry || typeof entry !== "object") {
        continue;
      }

      const example = entry as Record<string, unknown>;
      const pageUrl = getStringValue(example.pageUrl ?? example.page_url);
      const ruleCode = getStringValue(example.ruleCode ?? example.rule_code);
      const ruleGroup = getStringValue(example.ruleGroup ?? example.rule_group);
      const help = getStringValue(example.help ?? example.label);
      const impact = getStringValue(example.impact ?? example.axeImpact ?? example.axe_impact);
      const severity = getStringValue(example.severity);
      const nodeCount = getNumberValue(example.nodeCount ?? example.node_count ?? example.affectedNodeCount ?? example.affected_node_count);
      const selectors = [
        ...getStringArrayEvidence(example.representativeSelectors),
        ...getStringArrayEvidence(example.representative_selectors)
      ];
      const representativeNodes = [
        ...getPlainRecordArray(example.representativeNodes),
        ...getPlainRecordArray(example.representative_nodes)
      ];

      if (pageUrl) {
        addPageUrl(pageUrl);
      }
      addEntity(entities, "accessibilityRuleCodes", ruleCode ? [ruleCode] : []);
      addEntity(entities, "accessibilityRuleGroups", ruleGroup ? [ruleGroup] : []);
      addEntity(entities, "accessibilitySelectors", selectors.slice(0, 3));
      addEntity(entities, "accessibilityImpacts", impact ? [impact] : []);
      addEntity(entities, "accessibilitySeverities", severity ? [severity] : []);
      if (typeof nodeCount === "number") {
        counts.accessibilityExampleNodeCount = (counts.accessibilityExampleNodeCount ?? 0) + nodeCount;
      }
      if (pageUrl && ruleCode) {
        addEntity(entities, "accessibilityAxeEvidence", [
          JSON.stringify({
            description: getStringValue(example.description),
            failureSummaries: representativeNodes
              .flatMap((node) => getStringValue(node.failureSummary ?? node.failure_summary) ?? [])
              .slice(0, 3),
            help,
            helpUrl: getStringValue(example.helpUrl ?? example.help_url),
            impact,
            nodeCount,
            pageUrl,
            representativeNodes: representativeNodes.slice(0, 3),
            representativeSelectors: selectors.slice(0, 3),
            ruleId: ruleCode,
            severity
          })
        ]);
      }
      if (pageUrl && ruleCode && ruleGroup && selectors[0] && typeof nodeCount === "number" && impact && severity && help) {
        runtimeArtifacts.add(
          `Axe example: ${ruleCode}/${ruleGroup} on ${pageUrl}; selector ${selectors[0]}; nodes ${nodeCount}; impact ${impact}; severity ${severity}; help: ${help}.`
        );
      }
    }
  }

  for (const [key, value] of Object.entries(rawEvidence)) {
    if (typeof value === "string") {
      if (/^https?:\/\//i.test(value.trim())) {
        if (/pageurl|page_url/i.test(key)) {
          addPageUrl(value);
        } else {
          addSourceUrl(value);
        }
      } else if (/crossBorderDisclosureGapBasis|cross_border_disclosure_gap_basis/i.test(key)) {
        addEntity(entities, "crossBorderDisclosureGapBasis", [value]);
      } else if (/policyDsarMechanism|policy_dsar_mechanism/i.test(key)) {
        addEntity(entities, "policyDsarMechanism", [value]);
      } else if (/claim|policy|disclosure|summary|snippet|description|rationale/i.test(key)) {
        policySnippets.add(truncatePolicySnippet(value));
      } else if (/runtime|request|network|artifact/i.test(key)) {
        runtimeArtifacts.add(value);
      }
      continue;
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      if (/count|score|confidence|delta|attempt/i.test(key)) {
        counts[key] = value;
      }
      continue;
    }

    if (value === true) {
      flags.add(key);
      continue;
    }

    if (/policy.*snippets?|evidence_snippets/i.test(key)) {
      for (const entry of getNestedStringEvidence(value).slice(0, 12)) {
        policySnippets.add(truncatePolicySnippet(entry));
      }
      continue;
    }

    if (/crossBorderDisclosureGapBasis|cross_border_disclosure_gap_basis/i.test(key) && Array.isArray(value)) {
      addEntity(entities, "crossBorderDisclosureGapBasis", getStringArrayEvidence(value));
      continue;
    }

    if (/rtbCookieSyncObservations|rtb_cookie_sync_observations|rtb_cookie_sync_evidence/i.test(key) && Array.isArray(value)) {
      const compactRows = compactJsonRows(getPlainRecordArray(value));
      addEntity(entities, "rtbCookieSyncEvidence", compactRows.slice(0, 12));
      runtimeArtifacts.add(`${compactRows.length} compact RTB cookie-sync request observation${compactRows.length === 1 ? "" : "s"} retained.`);
      continue;
    }

    if (/endpointJurisdictionEvidence|endpoint_jurisdiction_evidence|crossBorderEndpointEvidence|cross_border_endpoint_evidence/i.test(key) && Array.isArray(value)) {
      const rows = getPlainRecordArray(value);
      const compactRows = compactJsonRows(rows, 20);
      addEntity(entities, "endpointJurisdictionEvidence", compactRows);
      addEntity(
        entities,
        "endpointTransferReviewHosts",
        rows.flatMap((row) => getStringValue(row.host) ?? [])
      );
      addEntity(
        entities,
        "endpointTransferReviewCountries",
        rows.flatMap((row) => getStringValue(row.inferredCountryCode ?? row.inferred_country_code) ?? [])
      );
      addEntity(
        entities,
        "endpointTransferReviewRegions",
        rows.flatMap((row) => getStringValue(row.inferredRegion ?? row.inferred_region) ?? [])
      );
      addEntity(
        entities,
        "endpointTransferReviewVendors",
        rows.flatMap((row) => getStringValue(row.matchedVendorName ?? row.matched_vendor_name) ?? [])
      );
      if (compactRows.length > 0) {
        runtimeArtifacts.add(`${compactRows.length} endpoint jurisdiction evidence row${compactRows.length === 1 ? "" : "s"} retained for transfer review.`);
      }
      continue;
    }

    if (/runtimeHostInventory|runtime_host_inventory|runtimeHostInventoryContext/i.test(key) && Array.isArray(value)) {
      const rows = getPlainRecordArray(value).slice(0, 20);
      const compactRows = compactJsonRows(rows, 20);
      addEntity(entities, "runtimeHostInventory", compactRows);
      addEntity(
        entities,
        "runtimeHostInventoryHosts",
        rows.flatMap((row) => getStringValue(row.host) ?? [])
      );
      addEntity(
        entities,
        "runtimeHostInventoryVendors",
        rows.flatMap((row) => getStringValue(row.matchedVendorName ?? row.matched_vendor_name) ?? [])
      );
      if (compactRows.length > 0) {
        runtimeArtifacts.add(`${compactRows.length} compact runtime host inventor${compactRows.length === 1 ? "y row" : "y rows"} retained as context.`);
      }
      continue;
    }

    if (/fingerprint(?:ing)?RuntimeEvidence|fingerprint(?:ing)?_runtime_evidence/i.test(key) && Array.isArray(value)) {
      const rows = getPlainRecordArray(value);
      const compactRows = compactJsonRows(rows);
      addEntity(entities, "fingerprintingRuntimeEvidence", compactRows);
      addEntity(
        entities,
        "fingerprintingCallSites",
        rows.flatMap((row) => getStringArrayEvidence(row.callSites ?? row.call_sites))
      );
      addEntity(
        entities,
        "fingerprintingRequestHosts",
        rows.flatMap((row) => getStringValue(row.host) ?? [])
      );
      addEntity(
        entities,
        "fingerprintingScriptUrls",
        rows.flatMap((row) => getStringValue(row.initiatorUrl ?? row.initiator_url ?? row.scriptUrl ?? row.script_url) ?? [])
      );
      if (compactRows.length > 0) {
        runtimeArtifacts.add(`${compactRows.length} fingerprinting runtime evidence artifact${compactRows.length === 1 ? "" : "s"} retained.`);
      }
      continue;
    }

    if (/fingerprintSummary|fingerprint_summary/i.test(key) && value && typeof value === "object" && !Array.isArray(value)) {
      const summary = value as Record<string, unknown>;
      const tier = getNumberValue(summary.tier);
      const confidence = getStringValue(summary.confidence);
      const summaryText = getStringValue(summary.summary);
      const reasons = getStringArrayEvidence(summary.reasons);
      const categoryNames = uniqueStrings([
        ...getPlainRecordArray(summary.attributeCategories ?? summary.attribute_categories)
        .map((entry) => getStringValue(entry.name))
          .filter((entry): entry is string => Boolean(entry)),
        ...getStringArrayEvidence(summary.attributeCategories),
        ...getStringArrayEvidence(summary.attribute_categories),
        ...getStringArrayEvidence(summary.fingerprintingSignals),
        ...getStringArrayEvidence(summary.fingerprinting_signals),
        ...getStringArrayEvidence(summary.highEntropySignals),
        ...getStringArrayEvidence(summary.high_entropy_signals)
      ]);
      addEntity(entities, "fingerprintAttributeCategories", categoryNames);
      addEntity(entities, "fingerprintingSignals", categoryNames);
      addEntity(entities, "fingerprintingSummaryReasons", reasons.slice(0, 6));
      if (typeof tier === "number") {
        counts.fingerprintTier = tier;
      }
      const identifierLikeRequestCount = getNumberValue(summary.identifierLikeRequestCount ?? summary.identifier_like_request_count);
      const deviceDataLikeRequestCount = getNumberValue(summary.deviceDataLikeRequestCount ?? summary.device_data_like_request_count);
      if (typeof identifierLikeRequestCount === "number") {
        counts.identifierLikeRequestCount = identifierLikeRequestCount;
      }
      if (typeof deviceDataLikeRequestCount === "number") {
        counts.deviceDataLikeRequestCount = deviceDataLikeRequestCount;
      }
      if (confidence) {
        addEntity(entities, "fingerprintConfidence", [confidence]);
      }
      if (summaryText) {
        runtimeArtifacts.add(`Fingerprint summary: ${summaryText}`);
      }
      if (typeof tier === "number" || categoryNames.length > 0 || reasons.length > 0) {
        runtimeArtifacts.add(
          `Fingerprint summary retained${typeof tier === "number" ? ` at tier ${tier}` : ""}${categoryNames.length > 0 ? ` for ${categoryNames.slice(0, 5).join(", ")}` : ""}.`
        );
      }
      continue;
    }

    const stringValues = getStringArrayEvidence(value);
    if (stringValues.length === 0) {
      continue;
    }

    if (/fingerprintAttributeCategories|fingerprint_attribute_categories|fingerprintingSignals|fingerprinting_signals|highEntropySignals|high_entropy_signals/i.test(key)) {
      addEntity(entities, "fingerprintAttributeCategories", stringValues);
      addEntity(entities, "fingerprintingSignals", stringValues);
      runtimeArtifacts.add(`${key}: ${stringValues.slice(0, 5).join(", ")}`);
      continue;
    }

    if (/fingerprintArtifactRefs|fingerprint_artifact_refs/i.test(key)) {
      addEntity(entities, "fingerprintArtifactRefs", stringValues);
      for (const entry of stringValues) {
        runtimeArtifacts.add(entry);
      }
      continue;
    }

    if (/evidenceFlags|supportingSignals|financialEvidenceFlags|signalKeys/i.test(key)) {
      const financialFlags = stringValues.filter((entry) => /^(?:financial|commercial|entity|regulatory)\./.test(entry));
      if (financialFlags.length > 0) {
        for (const entry of financialFlags) {
          flags.add(entry);
        }
        continue;
      }
    }

    if (stringValues.some((entry) => /^https?:\/\//i.test(entry.trim()))) {
      for (const entry of stringValues) {
        if (/pageurl|page_url/i.test(key)) {
          addPageUrl(entry);
        } else {
          addSourceUrl(entry);
        }
      }
      continue;
    }

    if (/runtime_vendors?|sessionReplayRuntimeVendors|relatedVendors/i.test(key)) {
      addEntity(entities, key, stringValues);
      continue;
    }

    if (/videoTitleSnippets|video_title_snippets|videoPageUrls|video_page_urls|metaPixelPayloadFieldHints|meta_pixel_payload_field_hints|metaPixelRuntimePhases|meta_pixel_runtime_phases/i.test(key)) {
      addEntity(entities, key, stringValues);
      continue;
    }

    if (/runtime|request|network|artifact/i.test(key)) {
      for (const entry of stringValues) {
        runtimeArtifacts.add(entry);
      }
      continue;
    }

    if (/operator_relationship|policyRightsSignals|rights_signals?|policyBoilerplateSignals|policyPositiveSnippetKeys|policy_positive_snippet_keys|classifierReasonCodes|classifier_reason_codes|reasonCodes|reason_codes/i.test(key)) {
      addEntity(entities, key, stringValues);
      continue;
    }

    if (/^signalValue$/i.test(key)) {
      continue;
    }

    if (/mergedSignalSources/i.test(key)) {
      continue;
    }

    if (/vendor|cookie|selector|url|page|rule|entity/i.test(key)) {
      addEntity(entities, key, stringValues);
      continue;
    }

    addEntity(entities, key, stringValues);
  }

  return {
    counts,
    entities,
    fetchQuality:
      rawEvidence.fetchQuality === "verified_content" ||
      rawEvidence.fetchQuality === "thin_content" ||
      rawEvidence.fetchQuality === "blocked_interstitial" ||
      rawEvidence.fetchQuality === "unreachable"
        ? rawEvidence.fetchQuality
        : rawEvidence.fetch_quality === "verified_content" ||
            rawEvidence.fetch_quality === "thin_content" ||
            rawEvidence.fetch_quality === "blocked_interstitial" ||
            rawEvidence.fetch_quality === "unreachable"
          ? rawEvidence.fetch_quality
          : null,
    flags: [...flags],
    pageUrls: [...pageUrls],
    policyIsPrimarySource: derivePolicyPrimarySource(rawEvidence),
    policyPageType: derivePolicyPageType({
      pageUrls: [...pageUrls],
      rawEvidence,
      sourceUrls: [...sourceUrls]
    }),
    policySnippets: [...policySnippets],
    rawEvidence,
    runtimeArtifacts: [...runtimeArtifacts],
    sourceUrls: [...sourceUrls]
  };
}

function extractEvidenceFromValidationFinding(finding?: ScanValidationFinding | null) {
  return extractEvidenceFromRaw(finding?.evidence ?? null);
}

function normalizeFetchQuality(value: unknown): FetchQuality | null {
  return value === "verified_content" ||
    value === "thin_content" ||
    value === "blocked_interstitial" ||
    value === "unreachable"
    ? value
    : null;
}

function mergeConcernEvidenceBundles(
  left: ReturnType<typeof extractEvidenceFromRaw>,
  right: ReturnType<typeof extractEvidenceFromValidationFinding>,
  candidateEvidence?: string[]
): NormalizedConcernEvidenceBundle {
  const normalizedCandidateEvidence = (candidateEvidence ?? []).filter(
    (entry): entry is string => typeof entry === "string" && entry.trim().length > 0
  );

  return {
    counts: { ...left.counts, ...right.counts },
    entities: { ...left.entities, ...right.entities },
    fetchQuality: normalizeFetchQuality(left.fetchQuality ?? right.fetchQuality),
    flags: uniqueStrings([...left.flags, ...right.flags]),
    pageUrls: uniqueStrings([
      ...left.pageUrls,
      ...right.pageUrls,
      ...normalizedCandidateEvidence.filter((entry) => /^https?:\/\//i.test(entry.trim()))
    ]),
    policyIsPrimarySource: left.policyIsPrimarySource ?? right.policyIsPrimarySource,
    policyPageType: left.policyPageType ?? right.policyPageType,
    policySnippets: uniqueStrings([
      ...left.policySnippets,
      ...right.policySnippets,
      ...normalizedCandidateEvidence.filter((entry) => !/^https?:\/\//i.test(entry.trim())).slice(0, 3)
    ]),
    rawEvidence:
      left.rawEvidence || right.rawEvidence
        ? {
            ...(left.rawEvidence ?? {}),
            ...(right.rawEvidence ?? {})
          }
        : null,
    runtimeArtifacts: uniqueStrings([...left.runtimeArtifacts, ...right.runtimeArtifacts]),
    sourceUrls: uniqueStrings([...left.sourceUrls, ...right.sourceUrls])
  };
}

function getRecordValue(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function mergeRawEvidenceWithConcernBundle(
  rawEvidence: Record<string, unknown>,
  bundle: NormalizedConcernEvidenceBundle
) {
  const existingEntities = getRecordValue(rawEvidence.entities);
  const runtimeRequestUrls = uniqueStrings([
    ...getStringArrayEvidence(existingEntities.runtimeRequestUrls),
    ...getStringArrayEvidence(rawEvidence.runtimeRequestUrls),
    ...getStringArrayEvidence(rawEvidence.requestUrls),
    ...getStringArrayEvidence(rawEvidence.preconsent_tracker_evidence_urls),
    ...getStringArrayEvidence(rawEvidence.sourceUrls).filter(isRuntimeRequestEvidenceUrl),
    ...bundle.sourceUrls.filter(isRuntimeRequestEvidenceUrl)
  ]).map(stripReportUrlAnnotation);
  const sourceUrls = uniqueStrings([...getStringArrayEvidence(rawEvidence.sourceUrls), ...bundle.sourceUrls])
    .map(stripReportUrlAnnotation)
    .filter((url) => /^https?:\/\//i.test(url) && !isRuntimeRequestEvidenceUrl(url));
  const pageUrls = uniqueStrings([...getStringArrayEvidence(rawEvidence.pageUrls), ...bundle.pageUrls])
    .map(stripReportUrlAnnotation)
    .filter((url) => /^https?:\/\//i.test(url) && !isRuntimeRequestEvidenceUrl(url));

  return {
    ...rawEvidence,
    ...(Object.keys(bundle.entities).length > 0 || Object.keys(existingEntities).length > 0 || runtimeRequestUrls.length > 0
      ? { entities: { ...existingEntities, ...bundle.entities, ...(runtimeRequestUrls.length > 0 ? { runtimeRequestUrls } : {}) } }
      : {}),
    ...(pageUrls.length > 0 ? { pageUrls } : {}),
    ...(sourceUrls.length > 0 ? { sourceUrls } : {})
  };
}

function isPolicyLikeUrl(url: string) {
  return derivePolicyPageTypeFromUrl(url) !== "non_policy";
}

function derivePolicyPageTypeFromUrl(url: string): Exclude<NormalizedConcernPolicyPageType, null> {
  const lowered = url.toLowerCase();
  let pathname = lowered;

  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    pathname = lowered;
  }

  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const pathSegments = normalizedPath.split("/").filter(Boolean);
  const leaf = pathSegments[pathSegments.length - 1] ?? "";
  const legalLeafPattern =
    /^(privacy|privacy-policy|privacy_notice|privacy-notice|cookie-policy|cookies|cookie-notice|cookie_notice|terms|terms-of-service|terms_of_service|tos|accessibility|accessibility-statement|accessibility_statement|contact|contact-us|contact_us)$/;

  if (pathSegments.length > 0 && !legalLeafPattern.test(leaf)) {
    return "non_policy";
  }

  if (/\/privacy(?:[-_/]policy|[-_/]notice)?$|^\/privacy(?:[-_/]policy|[-_/]notice)?$/i.test(normalizedPath)) {
    return "privacy_policy";
  }
  if (/\/(?:cookie-policy|cookie_notice|cookie-notice|cookies)$/.test(normalizedPath)) {
    return "cookie_policy";
  }
  if (/\/(?:terms|terms-of-service|terms_of_service|tos|conditions)$/.test(normalizedPath)) {
    return "terms_of_service";
  }
  if (/\/(?:accessibility|accessibility-statement|accessibility_statement)$/.test(normalizedPath)) {
    return "accessibility_statement";
  }
  if (/\/(?:contact|contact-us|contact_us)$/.test(normalizedPath)) {
    return "contact_page";
  }
  if (/\/(?:policy|notice|legal)$/.test(normalizedPath)) {
    return "unknown_policy";
  }
  return "non_policy";
}

function normalizePolicyPageType(value: unknown): NormalizedConcernPolicyPageType {
  const normalized = getStringValue(value)?.toLowerCase();
  switch (normalized) {
    case "privacy_policy":
    case "cookie_policy":
    case "terms_of_service":
    case "accessibility_statement":
    case "contact_page":
    case "unknown_policy":
    case "non_policy":
      return normalized;
    default:
      return null;
  }
}

function derivePolicyPageType(input: {
  pageUrls: string[];
  rawEvidence: Record<string, unknown>;
  sourceUrls: string[];
}): NormalizedConcernPolicyPageType {
  const explicitType = normalizePolicyPageType(derivePolicyPageTypeFromEvidence(input.rawEvidence));

  if (explicitType) {
    return explicitType;
  }

  const urls = uniqueStrings([...input.pageUrls, ...input.sourceUrls]);
  if (urls.length === 0) {
    return null;
  }

  return derivePolicyPageTypeFromUrl(urls[0]!);
}

function derivePolicyPrimarySource(rawEvidence: Record<string, unknown>) {
  const explicit = derivePolicyPrimarySourceFromEvidence(rawEvidence);

  if (explicit !== null) {
    return explicit;
  }

  return null;
}

function derivePageScope(bundle: NormalizedConcernEvidenceBundle): NormalizedConcernPageScope {
  const urls = uniqueStrings([...bundle.pageUrls, ...bundle.sourceUrls]);
  if (urls.length === 0) {
    return "domain";
  }
  if (urls.length > 1) {
    return "multi_page";
  }
  return isPolicyLikeUrl(urls[0]!) ? "policy_page" : "page";
}

function deriveOriginTypeFromCandidate(candidate: ReviewFindingCandidateInput): NormalizedConcernOriginType {
  if (candidate.sourceType === "signal") {
    if (candidate.signalSource === "snapshot_signal") {
      return "snapshot_signal";
    }
    if (candidate.signalSource === "policy_enrichment_signal" || candidate.signalSource === "document_semantic_signal") {
      return candidate.signalSource === "document_semantic_signal" ? "document_semantic" : "policy_enrichment";
    }
    return "compatibility_signal";
  }

  if (candidate.linkedValidationFinding?.findingSource === "policy_review_queue") {
    return "policy_review_queue";
  }

  if (candidate.linkedValidationFinding) {
    return "validation_rule";
  }

  if (
    candidate.fallbackEvidence?.sectionReviewIssue === true ||
    candidate.fallbackEvidence?.section_review_issue === true
  ) {
    return "section_review";
  }

  return "compatibility_signal";
}

function resolveSuggestedUnifiedFindingId(input: {
  originType: NormalizedConcernOriginType;
  originKey: string;
  rawEvidence?: Record<string, unknown> | null;
  signalKey?: string;
  signalSource?: ReportSignalSource;
  title: string;
  linkedValidationFinding?: ScanValidationFinding | null;
}) {
  const explicitFindingId =
    typeof input.rawEvidence?.familyPacketFindingId === "string"
      ? input.rawEvidence.familyPacketFindingId
      : typeof input.rawEvidence?.unifiedFindingId === "string"
        ? input.rawEvidence.unifiedFindingId
        : null;
  if (explicitFindingId) {
    const explicitFinding = getReportUnifiedFinding(explicitFindingId);
    if (explicitFinding) {
      return inferSpecializedUnifiedFindingId({
        currentSuggestedId: explicitFinding.id,
        originType: input.originType,
        rawEvidence: input.rawEvidence,
        signalKey: input.signalKey,
        title: input.title
      });
    }
  }

  if (input.signalKey && input.signalSource) {
    const signalMatch =
      getReportUnifiedFindingForSignal(input.signalSource, input.signalKey) ??
      (input.signalSource === "policy_enrichment_signal"
        ? getReportUnifiedFindingForSignal("document_semantic_signal", input.signalKey)
        : null);
    if (signalMatch) {
      return inferSpecializedUnifiedFindingId({
        currentSuggestedId: signalMatch.id,
        originType: input.originType,
        rawEvidence: input.rawEvidence,
        signalKey: input.signalKey,
        title: input.title
      });
    }
  }

  if (input.linkedValidationFinding) {
    const validationRuleKey = normalizeScanValidationFinding(input.linkedValidationFinding)?.ruleKey ?? null;
    const validationMatch = validationRuleKey ? getReportUnifiedFindingForValidationRule(validationRuleKey) : null;
    if (validationMatch) {
      return inferSpecializedUnifiedFindingId({
        currentSuggestedId: validationMatch.id,
        originType: input.originType,
        rawEvidence: input.rawEvidence,
        signalKey: input.signalKey,
        title: input.title
      });
    }
  }

  const originValidationMatch =
    input.originType === "validation_rule" || input.originType === "policy_review_queue"
      ? getReportUnifiedFindingForValidationRule(input.originKey)
      : null;
  if (originValidationMatch) {
    return inferSpecializedUnifiedFindingId({
      currentSuggestedId: originValidationMatch.id,
      originType: input.originType,
      rawEvidence: input.rawEvidence,
      signalKey: input.signalKey,
      title: input.title
    });
  }

  return inferSpecializedUnifiedFindingId({
    currentSuggestedId: getReportUnifiedFindingByAlias(input.title)?.id,
    originType: input.originType,
    rawEvidence: input.rawEvidence,
    signalKey: input.signalKey,
    title: input.title
  });
}

function deriveCanonicalConcernKey(input: {
  originKey: string;
  originType: NormalizedConcernOriginType;
  suggestedUnifiedFindingId?: string;
  title: string;
}) {
  return (
    input.suggestedUnifiedFindingId ??
    `${input.originType}:${input.originKey || normalizeTitleKey(input.title)}`
  );
}

function deriveEvidenceStrengthFlags(input: {
  bundle: NormalizedConcernEvidenceBundle;
  linkedValidationFinding?: ScanValidationFinding | null;
  originType: NormalizedConcernOriginType;
  rawEvidence?: Record<string, unknown> | null;
}) {
  const flags = new Set<NormalizedConcernEvidenceStrengthFlag>();

  if (input.bundle.runtimeArtifacts.length > 0) {
    flags.add("direct_runtime");
  }
  if (hasConcreteRtbCookieSyncEvidence(input.rawEvidence)) {
    flags.add("direct_runtime");
  }
  if (evaluateCookieRetentionReview(input.rawEvidence).evidence.length > 0) {
    flags.add("direct_runtime");
  }
  if (hasSensitiveSessionReplaySurfaceCooccurrenceArtifact(input.rawEvidence)) {
    flags.add("direct_runtime");
  }
  if (hasSensitiveSessionReplayCorrelationLabel(input.rawEvidence)) {
    flags.add("direct_runtime");
  }
  if (input.bundle.policySnippets.length > 0) {
    flags.add("policy_text");
  }
  if (input.bundle.pageUrls.length > 0 || input.bundle.sourceUrls.length > 0) {
    flags.add("page_attributed");
  }
  if (input.linkedValidationFinding || input.originType === "validation_rule") {
    flags.add("structured_validation");
  }
  if (hasConcretePayloadEvidence(input.rawEvidence)) {
    flags.add("concrete_payload");
  }
  if (
    Array.isArray(input.rawEvidence?.keyPageAttemptedUrls) ||
    typeof input.rawEvidence?.keyPageAttemptCount === "number" ||
    typeof input.rawEvidence?.keyPageDiscoverySource === "string" ||
    typeof input.rawEvidence?.keyPageStopReason === "string"
  ) {
    flags.add("key_page_discovery");
  }
  if (!input.linkedValidationFinding && input.originType !== "validation_rule") {
    flags.add("fallback_only");
  }

  return [...flags];
}


import type { ScanDomainContext } from "./scan-domain-context";

function buildConcernFromSharedInput(input: {
  californiaRuntimeGpcAssessment?: unknown;
  consentControlAssessment?: unknown;
  categoryId?: string;
  description: string;
  domainContext?: ScanDomainContext;
  evidence?: string[];
  linkedValidationFinding?: ScanValidationFinding | null;
  observedValue: string | null;
  originKey: string;
  originType: NormalizedConcernOriginType;
  rawEvidence?: Record<string, unknown> | null;
  severity: ReviewFindingSeverity;
  signalKey?: string;
  signalLabel?: string;
  signalSource?: ReportSignalSource;
  sourceType: "issue" | "signal" | "validation";
  title: string;
}) {
  const normalizedRawEvidence = normalizePolicySemanticEvidence(input.rawEvidence ?? null) ?? {};

  // Inject domain-level classification into rawEvidence so deriveConcernPolicy
  // can access it regardless of which code path created the concern.
  if (input.domainContext?.domainIndustryPrimary) {
    normalizedRawEvidence.domainIndustryPrimary = input.domainContext.domainIndustryPrimary;
  }
  if (input.domainContext?.investorOrSecuritiesPromotion !== null && input.domainContext?.investorOrSecuritiesPromotion !== undefined) {
    normalizedRawEvidence.investorOrSecuritiesPromotion = input.domainContext.investorOrSecuritiesPromotion;
  }
  const typedCmpAudit = input.originType === "runtime_artifact" && input.originKey.startsWith("consent.cmp_audit.");
  const fallbackBundle = extractEvidenceFromRaw(typedCmpAudit ? null : normalizedRawEvidence);
  const validationBundle = extractEvidenceFromValidationFinding(input.linkedValidationFinding ?? null);
  const mergedEvidenceBundle = typedCmpAudit
    ? { ...fallbackBundle, fetchQuality: normalizeFetchQuality(fallbackBundle.fetchQuality), rawEvidence: normalizedRawEvidence, runtimeArtifacts: uniqueStrings(input.evidence ?? []) }
    : mergeConcernEvidenceBundles(fallbackBundle, validationBundle, input.evidence);
  const policyRawEvidence = mergeRawEvidenceWithConcernBundle(normalizedRawEvidence, mergedEvidenceBundle);
  const evidenceBundle = {
    ...mergedEvidenceBundle,
    rawEvidence: policyRawEvidence
  };
  const suggestedUnifiedFindingId = resolveSuggestedUnifiedFindingId({
    linkedValidationFinding: input.linkedValidationFinding,
    originKey: input.originKey,
    originType: input.originType,
    rawEvidence: normalizedRawEvidence,
    signalKey: input.signalKey,
    signalSource: input.signalSource,
    title: input.title
  });
  // Carry only bounded provenance into the concern; policy receives the original
  // typed assessment so compatibility evidence cannot upgrade an unknown control.
  if (input.consentControlAssessment !== undefined &&
      (suggestedUnifiedFindingId === "reject_button_missing" || suggestedUnifiedFindingId === "accept_more_prominent_than_reject")) {
    const parsed = consentControlAssessmentSchema.safeParse(input.consentControlAssessment);
    Object.assign(policyRawEvidence, {
      consentControlAssessmentContractVersion: parsed.success ? parsed.data.artifactVersion : null,
      consentControlAssessmentSourceHash: parsed.success ? parsed.data.provenance.sourceHash : null,
      consentControlAssessmentStatus: parsed.success ? parsed.data.assessmentStatus : "invalid",
      firstLayerRejectState: parsed.success ? parsed.data.controls.reject.state : "unknown",
    });
  }
  const canonicalConcernKey = deriveCanonicalConcernKey({
    originKey: input.originKey,
    originType: input.originType,
    suggestedUnifiedFindingId,
    title: input.title
  });
  const evidenceStrengthFlags = deriveEvidenceStrengthFlags({
    bundle: evidenceBundle,
    linkedValidationFinding: input.linkedValidationFinding,
    originType: input.originType,
    rawEvidence: policyRawEvidence
  });
  const eligibility = deriveConcernPolicy({
    californiaRuntimeGpcAssessment: input.californiaRuntimeGpcAssessment,
    consentControlAssessment: input.consentControlAssessment,
    concern: {
      canonicalConcernKey,
      originKey: input.originKey,
      originType: input.originType,
      policyIsPrimarySource: evidenceBundle.policyIsPrimarySource,
      policyPageType: evidenceBundle.policyPageType,
      suggestedUnifiedFindingId,
      title: input.title
    },
    evidenceStrengthFlags,
    rawEvidence: policyRawEvidence
  });

  return {
    allowedNarrativeTier: eligibility.allowedNarrativeTier,
    categoryId: input.categoryId,
    canonicalConcernKey,
    description: input.description,
    evidenceBundle,
    evidenceStrengthFlags,
    externalSurfacingEligibility: eligibility.externalSurfacingEligibility,
    linkedValidationFinding: input.linkedValidationFinding ?? null,
    negativeEvidenceFlags: eligibility.negativeEvidenceFlags,
    observedValue: input.observedValue,
    originKey: input.originKey,
    originType: input.originType,
    pageScope: derivePageScope(evidenceBundle),
    policyIsPrimarySource: evidenceBundle.policyIsPrimarySource,
    policyPageType: evidenceBundle.policyPageType,
    promotionEligibility: eligibility.promotionEligibility,
    regulatoryChecklistEligibility: eligibility.regulatoryChecklistEligibility,
    ...(eligibility.scoreEffects && eligibility.scoreEffects.length > 0
      ? { scoreEffects: eligibility.scoreEffects }
      : {}),
    severity: input.severity,
    signalKey: input.signalKey,
    signalLabel: input.signalLabel,
    signalSource: input.signalSource,
    sourceType: input.sourceType,
    suggestedUnifiedFindingId,
    title: input.title
  } satisfies NormalizedConcern;
}

export function normalizeConcernFromReviewFindingCandidate(
  candidate: ReviewFindingCandidateInput,
  domainContext?: ScanDomainContext,
  consentControlAssessment?: unknown
): NormalizedConcern {
  const originType = deriveOriginTypeFromCandidate(candidate);
  const linkedValidationFinding = candidate.linkedValidationFinding
    ? normalizeScanValidationFinding(candidate.linkedValidationFinding)
    : null;
  const originKey =
    candidate.sourceType === "signal" && candidate.signalKey
      ? candidate.signalKey
      : linkedValidationFinding?.ruleKey ?? normalizeTitleKey(candidate.title);

  return buildConcernFromSharedInput({
    consentControlAssessment,
    categoryId: candidate.categoryId,
    description: candidate.description,
    domainContext,
    evidence: candidate.evidence,
    linkedValidationFinding,
    observedValue: candidate.observedValue,
    originKey,
    originType,
    rawEvidence: candidate.fallbackEvidence ?? null,
    severity: candidate.severity,
    signalKey: candidate.signalKey,
    signalLabel: candidate.signalLabel,
    signalSource: candidate.signalSource,
    sourceType: candidate.sourceType,
    title: candidate.title
  });
}

export function normalizeConcernFromValidationFinding(
  finding: ScanValidationFinding | Record<string, unknown>,
  domainContext?: ScanDomainContext,
  consentControlAssessment?: unknown
): NormalizedConcern {
  const normalizedFinding = normalizeScanValidationFinding(finding);
  const fallbackTitle = typeof finding.title === "string" && finding.title.trim().length > 0 ? finding.title : "Validation finding";
  const ruleKey = normalizedFinding?.ruleKey ?? normalizeTitleKey(fallbackTitle);
  const title = normalizedFinding?.title ?? fallbackTitle;
  const description = normalizedFinding?.description ?? title;
  return buildConcernFromSharedInput({
    consentControlAssessment,
    description,
    domainContext,
    evidence: [],
    linkedValidationFinding: normalizedFinding,
    observedValue: null,
    originKey: ruleKey,
    originType: "validation_rule",
    rawEvidence: normalizedFinding?.evidence ?? null,
    severity:
      normalizedFinding?.severity === "high" || normalizedFinding?.severity === "medium" || normalizedFinding?.severity === "low"
        ? normalizedFinding.severity
        : "medium",
    sourceType: "validation",
    title
  });
}

export function normalizeConcernFromPolicyReviewQueue(
  input: PolicyReviewConcernInput,
  domainContext?: ScanDomainContext
): NormalizedConcern {
  const rawEvidence = {
    ...(input.evidence ?? {}),
    pageUrl: input.pageUrl ?? null,
    policy_review_reason: input.reason
  };

  return buildConcernFromSharedInput({
    categoryId: input.categoryId,
    description: input.description,
    domainContext,
    evidence: [],
    linkedValidationFinding: null,
    observedValue: input.observedValue ?? null,
    originKey: input.ruleKey,
    originType: "policy_review_queue",
    rawEvidence,
    severity: input.severity,
    sourceType: "issue",
    title: input.title
  });
}

type FinancialCompanionDefinition = {
  description: string;
  id: string;
  severity: ReviewFindingSeverity;
  title: string;
};

const FINANCIAL_COMPANION_DEFINITIONS: Record<string, FinancialCompanionDefinition> = {};

function getFinancialConcernFlags(concern: NormalizedConcern) {
  return new Set(
    [
      ...concern.evidenceBundle.flags,
      ...getStringArrayEvidence(concern.evidenceBundle.rawEvidence?.evidenceFlags),
      ...getStringArrayEvidence(concern.evidenceBundle.rawEvidence?.financialEvidenceFlags),
      ...getStringArrayEvidence(concern.evidenceBundle.rawEvidence?.supportingSignals),
      getStringValue(concern.evidenceBundle.rawEvidence?.signalKey),
      concern.signalKey
    ].filter((value): value is string => Boolean(value))
  );
}

function hasAnyFlag(flags: Set<string>, values: string[]) {
  return values.some((value) => flags.has(value));
}

function hasAggregateFinancialFlagEvidence(concern: NormalizedConcern) {
  return [
    ...getStringArrayEvidence(concern.evidenceBundle.rawEvidence?.evidenceFlags),
    ...getStringArrayEvidence(concern.evidenceBundle.rawEvidence?.financialEvidenceFlags)
  ].some((flag) => /^(?:financial|commercial|entity)\./.test(flag));
}

const FINANCIAL_REGISTRATION_DISCLOSURE_PATTERN =
  /\b(?:NFA\s*(?:member\s*)?(?:ID|registration|number)|CFTC\s+registration|registered\s+(?:CTA|CPO|FCM)|commodity trading advisor|commodity pool operator|SEC\s+(?:RIA|registered investment adviser|registered investment advisor)|Form\s+ADV|CRD\s*(?:number|#)|FCA\s+(?:registration|reference)\s*(?:number|no\.?)|FRN\s*\d|ASIC\s+(?:AFS|license|licence|registration)|AFSL\s*\d|FSCA\s+(?:FSP|registration)|FSP\s*(?:number|no\.?)|MAS\s+(?:regulated|license|licence|registration))\b/i;

function hasConcreteRegistrationDisclosureEvidence(concern: NormalizedConcern) {
  const registrationEvidenceText = uniqueStrings([
    ...concern.evidenceBundle.policySnippets,
    ...getNestedStringEvidence(concern.evidenceBundle.rawEvidence)
  ]).join(" ");

  return FINANCIAL_REGISTRATION_DISCLOSURE_PATTERN.test(registrationEvidenceText);
}

function deriveFinancialCompanionFindingIds(concern: NormalizedConcern) {
  void concern;
  return [];
}

function expandFinancialCompanionConcerns(concern: NormalizedConcern): NormalizedConcern[] {
  const companionIds = deriveFinancialCompanionFindingIds(concern);
  if (companionIds.length === 0) {
    return [concern];
  }

  const flags = [...getFinancialConcernFlags(concern)];
  const companions = companionIds.flatMap((id) => {
    const definition = FINANCIAL_COMPANION_DEFINITIONS[id];
    const unifiedFinding = getReportUnifiedFinding(id);
    if (!definition || !unifiedFinding) {
      return [];
    }

    return buildConcernFromSharedInput({
      categoryId: concern.categoryId,
      description: definition.description,
      evidence: uniqueStrings([...concern.evidenceBundle.pageUrls, ...concern.evidenceBundle.sourceUrls]),
      linkedValidationFinding: concern.linkedValidationFinding ?? null,
      observedValue: concern.observedValue,
      originKey: `${concern.originKey}#${id}`,
      originType: concern.originType,
      rawEvidence: {
        ...(concern.evidenceBundle.rawEvidence ?? {}),
        evidenceFlags: flags,
        financialEvidenceFlags: flags,
        sourceConcernKey: concern.canonicalConcernKey,
        unifiedFindingId: id
      },
      severity: definition.severity,
      signalKey: concern.signalKey,
      signalLabel: concern.signalLabel,
      signalSource: concern.signalSource,
      sourceType: concern.sourceType,
      title: definition.title
    });
  });

  return [concern, ...companions];
}

function normalizeMatchToken(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/[^a-z0-9.]+/g, "");
}

function isTransferReviewEndpointEvidenceRow(row: Record<string, unknown>) {
  const transferReviewSignal = getBooleanValue(row.transferReviewSignal ?? row.transfer_review_signal);
  const firstPartyStatus = getStringValue(row.firstPartyStatus ?? row.first_party_status);
  const inferredRegion = getStringValue(row.inferredRegion ?? row.inferred_region);
  const inferredCountryCode = getStringValue(row.inferredCountryCode ?? row.inferred_country_code);
  const confidence = getStringValue(row.confidence);

  return (
    transferReviewSignal === true &&
    firstPartyStatus === "third_party" &&
    Boolean(inferredRegion || inferredCountryCode) &&
    (confidence === "medium" || confidence === "high" || confidence === "strong")
  );
}

function getEndpointJurisdictionEvidenceRowsFromConcern(concern: NormalizedConcern) {
  const rawEvidence = concern.evidenceBundle.rawEvidence;
  if (!rawEvidence) {
    return [];
  }
  const hybridRuntimeEvidence =
    rawEvidence.hybridRuntimeEvidence && typeof rawEvidence.hybridRuntimeEvidence === "object" && !Array.isArray(rawEvidence.hybridRuntimeEvidence)
      ? rawEvidence.hybridRuntimeEvidence as Record<string, unknown>
      : null;

  return [
    ...getPlainRecordArray(rawEvidence.endpointJurisdictionEvidence),
    ...getPlainRecordArray(rawEvidence.endpoint_jurisdiction_evidence),
    ...getPlainRecordArray(rawEvidence.crossBorderEndpointEvidence),
    ...getPlainRecordArray(rawEvidence.cross_border_endpoint_evidence),
    ...getPlainRecordArray(hybridRuntimeEvidence?.endpointJurisdictionEvidence),
    ...getPlainRecordArray(hybridRuntimeEvidence?.endpoint_jurisdiction_evidence),
    ...getPlainRecordArray(hybridRuntimeEvidence?.crossBorderEndpointEvidence),
    ...getPlainRecordArray(hybridRuntimeEvidence?.cross_border_endpoint_evidence)
  ].filter(isTransferReviewEndpointEvidenceRow);
}

function getEndpointMatchTokens(row: Record<string, unknown>) {
  const host = getStringValue(row.host);
  const etldPlusOne = getStringValue(row.etldPlusOne ?? row.etld_plus_one);
  const vendor = getStringValue(row.matchedVendorName ?? row.matched_vendor_name);
  return uniqueStrings([host, etldPlusOne, vendor]).map(normalizeMatchToken).filter(Boolean);
}

function getDisclosureMismatchTokens(row: ReturnType<typeof getRuntimeVendorDisclosureEvidence>[number]) {
  return uniqueStrings([
    ...row.unmatchedRuntimeVendors,
    ...row.unmatchedRuntimeDomains,
    ...row.observedRuntimeVendors,
    ...row.observedRuntimeDomains
  ]).map(normalizeMatchToken).filter(Boolean);
}

function tokensIntersect(left: string[], right: string[]) {
  return left.some((leftToken) =>
    right.some((rightToken) =>
      leftToken === rightToken ||
      leftToken.endsWith(`.${rightToken}`) ||
      rightToken.endsWith(`.${leftToken}`) ||
      (leftToken.length >= 4 && rightToken.includes(leftToken)) ||
      (rightToken.length >= 4 && leftToken.includes(rightToken))
    )
  );
}

function buildCrossBorderTransferDisclosureGapCompanions(concerns: NormalizedConcern[], domainContext?: ScanDomainContext) {
  const endpointRows = concerns.flatMap(getEndpointJurisdictionEvidenceRowsFromConcern);
  if (endpointRows.length === 0) {
    return [];
  }

  const disclosureRows = concerns.flatMap((concern) => getRuntimeVendorDisclosureEvidence(concern.evidenceBundle.rawEvidence));
  const eligiblePairs = endpointRows.flatMap((endpoint) => {
    const endpointTokens = getEndpointMatchTokens(endpoint);
    return disclosureRows
      .filter((disclosure) => {
        const reachedReviewableSurface = disclosure.policySurfacesSearched.some(
          (surface) => surface.reached && Boolean(surface.url) && Boolean(surface.snippet)
        );
        return (
          reachedReviewableSurface &&
          (disclosure.unmatchedRuntimeVendors.length > 0 || disclosure.unmatchedRuntimeDomains.length > 0) &&
          disclosure.unmatchedVendorDisclosureCount > 0 &&
          tokensIntersect(endpointTokens, getDisclosureMismatchTokens(disclosure))
        );
      })
      .map((disclosure) => ({ disclosure, endpoint }));
  });

  if (eligiblePairs.length === 0) {
    return [];
  }

  const endpointEvidence = eligiblePairs.map((pair) => pair.endpoint);
  const disclosureEvidence = eligiblePairs.map((pair) => pair.disclosure);
  const vendors = uniqueStrings(endpointEvidence.map((row) => getStringValue(row.matchedVendorName ?? row.matched_vendor_name)));
  const hosts = uniqueStrings(endpointEvidence.map((row) => getStringValue(row.host)));
  const regions = uniqueStrings(endpointEvidence.map((row) => getStringValue(row.inferredRegion ?? row.inferred_region)));
  const unmatchedVendors = uniqueStrings(disclosureEvidence.flatMap((row) => row.unmatchedRuntimeVendors));

  return [
    buildConcernFromSharedInput({
      categoryId: "data_handling_disclosures",
      description:
        "Transfer-relevant third-party endpoint evidence intersected with retained public disclosure-search evidence showing a matching runtime vendor or domain was not clearly disclosed.",
      domainContext,
      evidence: hosts,
      observedValue:
        `International-transfer disclosure alignment gap observed for ${uniqueStrings([...vendors, ...unmatchedVendors]).slice(0, 3).join(", ") || hosts.slice(0, 3).join(", ")}.`,
      originKey: "privacy.cross_border_endpoint_disclosure_gap",
      originType: "compatibility_signal",
      rawEvidence: {
        crossBorderDisclosureGapBasis: "transfer_endpoint_runtime_vendor_not_disclosed",
        endpointJurisdictionEvidence: endpointEvidence,
        endpointTransferReviewHosts: hosts,
        endpointTransferReviewRegions: regions,
        endpointTransferReviewVendors: vendors,
        runtime_vendor_disclosure_evidence: disclosureEvidence,
        runtimeVendorDisclosureEvidence: disclosureEvidence,
        supportingSignals: [
          "privacy.cross_border_endpoint_transfer_review_signal",
          "privacy.runtime_vendor_not_disclosed"
        ],
        transferDisclosureGapObserved: true,
        unifiedFindingId: "cross_border_vendor_disclosure_gap"
      },
      severity: "medium",
      signalKey: "privacy.cross_border_endpoint_disclosure_gap",
      signalLabel: "Cross-border vendor disclosure gap observed",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Cross-border vendor disclosure gap observed"
    })
  ];
}

function getRuntimeRecord(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  keys: string[]
): Record<string, unknown> | null {
  for (const key of keys) {
    const value = runtimeArtifacts?.[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return null;
}

function getRuntimeBoolean(record: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    const value = record?.[key];
    if (typeof value === "boolean") {
      return value;
    }
  }
  return null;
}

function getRuntimeString(record: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    const value = getStringValue(record?.[key]);
    if (value) {
      return value;
    }
  }
  return null;
}

function getRuntimeStringArray(record: Record<string, unknown> | null | undefined, keys: string[]) {
  return uniqueStrings(keys.flatMap((key) => {
    const value = record?.[key];
    if (typeof value === "string") {
      return [value];
    }
    return getStringArrayEvidence(value);
  }));
}

function getRuntimeNumber(record: Record<string, unknown> | null | undefined, keys: string[]) {
  for (const key of keys) {
    const value = getNumberValue(record?.[key]);
    if (value !== null) {
      return value;
    }
  }
  return null;
}

function getRuntimeObjectArray(record: Record<string, unknown> | null | undefined, keys: string[]) {
  return keys.flatMap((key) => getPlainRecordArray(record?.[key]));
}

function getHostnameFromUrl(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}

function getCmpLoadOrderSeverity(gapMs: number): ReviewFindingSeverity {
  if (gapMs > 3000) {
    return "high";
  }
  if (gapMs > 500) {
    return "medium";
  }
  return "low";
}

function buildCmpLoadOrderConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const hybridRuntimeEvidence = getRuntimeRecord(runtimeArtifacts, ["hybridRuntimeEvidence", "hybrid_runtime_evidence"]);
  const consentTimeline =
    getRuntimeRecord(runtimeArtifacts, ["consentTimeline", "consent_timeline"]) ??
    getRuntimeRecord(hybridRuntimeEvidence, ["consentTimeline", "consent_timeline"]);
  const requestRows = [
    ...getRuntimeObjectArray(runtimeArtifacts, ["requestPurposeClassificationConfidence", "request_purpose_classification_confidence"]),
    ...getRuntimeObjectArray(hybridRuntimeEvidence, ["requestPurposeClassificationConfidence", "request_purpose_classification_confidence"])
  ];
  const classifiedTrackerRequests = buildPromotionGradePreconsentRequests({
    rows: requestRows,
    consentTimeline,
    maxItems: 12
  });
  const firstClassifiedTrackerAtMs = classifiedTrackerRequests
    .map((request) => request.firstSeenMs)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    .sort((left, right) => left - right)[0] ?? null;

  const allRuntimeRequestRows = [
    ...getRuntimeObjectArray(runtimeArtifacts, ["requestObservations", "request_observations", "networkRequests", "network_requests"]),
    ...getRuntimeObjectArray(hybridRuntimeEvidence, ["requestObservations", "request_observations", "networkRequests", "network_requests"]),
    // CMP requests are classification context rather than tracker evidence, but some
    // retained captures only carry their concrete URL/timestamp in this typed table.
    ...requestRows
  ];
  const cmpRequestRows = allRuntimeRequestRows.flatMap((row) => {
    const requestUrl = getRuntimeString(row, ["requestUrl", "request_url", "url", "src"]);
    const host = getRuntimeString(row, ["hostname", "host", "domain"]) ?? getHostnameFromUrl(requestUrl);
    const resourceType = getRuntimeString(row, ["resourceType", "resource_type", "type"]);
    const cmpVendorName = getKnownCmpVendorName({
      domains: host ? [host] : [],
      urls: requestUrl ? [requestUrl] : []
    });
    const observedAtMs = getRuntimeNumber(row, ["firstSeenMs", "first_seen_ms", "firstObservedMs", "first_observed_ms", "timestampMs", "timestamp_ms", "tsMs", "ts_ms"]);
    if (!cmpVendorName || observedAtMs === null) {
      return [];
    }
    return [{
      cmpVendorName,
      host,
      requestUrl,
      resourceType,
      observedAtMs
    }];
  }).sort((left, right) => left.observedAtMs - right.observedAtMs);

  const firstCmpRequest = cmpRequestRows[0] ?? null;
  const cmpScriptLoadedAtMs = firstCmpRequest?.observedAtMs ?? null;
  const cmpReadyAtMs =
    getRuntimeNumber(consentTimeline, [
      "cmpReadyAtMs",
      "cmp_ready_at_ms",
      "firstConsentCookieSetMs",
      "first_consent_cookie_set_ms",
      "firstConsentActionMs",
      "first_consent_action_ms",
      "firstCmpVisibleMs",
      "first_cmp_visible_ms"
    ]) ?? cmpScriptLoadedAtMs;

  if (firstClassifiedTrackerAtMs === null || cmpScriptLoadedAtMs === null) {
    return [];
  }

  const cmpGapMs = cmpScriptLoadedAtMs - firstClassifiedTrackerAtMs;
  if (cmpGapMs <= 0) {
    return [];
  }

  const hasConcreteExecutionOrder = Boolean(
    firstCmpRequest &&
    allRuntimeRequestRows.some((row) => {
      const requestUrl = getRuntimeString(row, ["requestUrl", "request_url", "url", "src"]);
      if (!requestUrl || requestUrl !== firstCmpRequest.requestUrl) {
        return false;
      }
      return Boolean(
        getRuntimeString(row, ["initiatorUrl", "initiator_url", "parentRequestId", "parent_request_id", "initiatorRequestId", "initiator_request_id"]) ||
        getRuntimeNumber(row, ["sequence", "sequenceNumber", "sequence_number", "eventSequence", "event_sequence"]) !== null
      );
    })
  );
  // Near-simultaneous browser events do not establish JavaScript execution order
  // by timestamp alone. Retain both events in inventory, but do not promote a gap.
  if (cmpGapMs < 100 && !hasConcreteExecutionOrder) {
    return [];
  }

  const trackerVendors = uniqueStrings(classifiedTrackerRequests.map((request) => request.vendorName)).slice(0, 8);
  const trackerHosts = uniqueStrings(classifiedTrackerRequests.map((request) => request.hostname)).slice(0, 8);
  const cmpVendorName = firstCmpRequest?.cmpVendorName ?? null;
  const rawEvidence = {
    cmpLoadOrderObserved: true,
    firstClassifiedTrackerAtMs,
    cmpScriptLoadedAtMs,
    cmpReadyAtMs,
    cmpGapMs,
    executionOrderProven: hasConcreteExecutionOrder,
    cmpVendorName,
    cmpRequestHost: firstCmpRequest?.host ?? null,
    cmpRequestResourceType: firstCmpRequest?.resourceType ?? null,
    trackerVendors,
    trackerHosts,
    consentTimeline,
    requestPurposeClassificationConfidence: requestRows,
    signalKey: "privacy.cmp_load_order_gap",
    signalLabel: "CMP load-order gap observed",
    signalValue: true,
    unifiedFindingId: "consent_infrastructure__cmp_load_order"
  };

  return [
    buildConcernFromSharedInput({
      categoryId: "preconsent_tracking_incidents",
      description: `Classified tracker activity was first observed at ${Math.round(firstClassifiedTrackerAtMs)}ms, before CMP infrastructure was observed at ${Math.round(cmpScriptLoadedAtMs)}ms.`,
      domainContext,
      evidence: [
        `First classified tracker: ${Math.round(firstClassifiedTrackerAtMs)}ms.`,
        `First CMP infrastructure request${cmpVendorName ? ` (${cmpVendorName})` : ""}: ${Math.round(cmpScriptLoadedAtMs)}ms.`
      ],
      observedValue: `${Math.round(cmpGapMs)}ms CMP load-order gap`,
      originKey: "privacy.cmp_load_order_gap",
      originType: "runtime_artifact",
      rawEvidence,
      severity: getCmpLoadOrderSeverity(cmpGapMs),
      signalKey: "privacy.cmp_load_order_gap",
      signalLabel: "CMP load-order gap observed",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Consent infrastructure loaded after tracker activity"
    })
  ];
}

function buildRtbCookieSyncConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const hybridRuntimeEvidence = getRuntimeRecord(runtimeArtifacts, [
    "hybridRuntimeEvidence",
    "hybrid_runtime_evidence"
  ]);
  const rows = [
    ...getRuntimeObjectArray(runtimeArtifacts, [
      "rtbCookieSyncObservations",
      "rtb_cookie_sync_observations",
      "rtb_cookie_sync_evidence"
    ]),
    ...getRuntimeObjectArray(hybridRuntimeEvidence, [
      "rtbCookieSyncObservations",
      "rtb_cookie_sync_observations",
      "rtb_cookie_sync_evidence"
    ])
  ];
  const dedupedRows = rows.filter((row, index, allRows) => {
    const identity = (candidate: Record<string, unknown>) => JSON.stringify([
      getRuntimeString(candidate, ["hostname", "host", "domain"]),
      getRuntimeString(candidate, ["pathSample", "path_sample"]),
      getRuntimeNumber(candidate, ["timestampMs", "timestamp_ms", "tsMs", "ts_ms"])
    ]);
    return allRows.findIndex((candidate) => identity(candidate) === identity(row)) === index;
  }).slice(0, 12);
  const consentTimeline =
    getRuntimeRecord(runtimeArtifacts, ["consentTimeline", "consent_timeline"]) ??
    getRuntimeRecord(hybridRuntimeEvidence, ["timelineMarkers", "timeline_markers"]);
  const rawEvidence = {
    consentSurfaceObserved:
      getRuntimeBoolean(runtimeArtifacts, ["consentSurfaceObserved", "consent_surface_observed"]) ??
      getRuntimeBoolean(hybridRuntimeEvidence, ["consentSurfaceObserved", "consent_surface_observed"]),
    consentTimeline,
    preconsent_tracking_detected: dedupedRows.length > 0,
    rtb_cookie_sync_evidence: dedupedRows,
    rtb_cookie_sync_observations: dedupedRows,
    rtb_cookie_sync_vendors: uniqueStrings(
      dedupedRows.map((row) => getRuntimeString(row, ["vendorName", "vendor_name", "vendor"]))
    )
  };
  if (!hasConcreteRtbCookieSyncEvidence(rawEvidence)) {
    return [];
  }
  const endpoints = uniqueStrings(
    dedupedRows.map((row) => getRuntimeString(row, ["hostname", "host", "domain"]))
  );
  return [buildConcernFromSharedInput({
    categoryId: "preconsent_tracking_incidents",
    description: "A known advertising identity-sync endpoint was observed during the retained pre-consent request sequence.",
    domainContext,
    evidence: endpoints.map((endpoint) => `Pre-consent identity-sync endpoint: ${endpoint}`),
    observedValue: `${dedupedRows.length} endpoint${dedupedRows.length === 1 ? "" : "s"}`,
    originKey: "runtime_privacy.rtb_cookie_sync_observed",
    originType: "runtime_artifact",
    rawEvidence,
    severity: "high",
    signalKey: "privacy.rtb_cookie_sync_observed",
    signalLabel: "Adtech identity sync-like request observed",
    signalSource: "runtime_artifact_signal",
    sourceType: "signal",
    title: "Adtech identity sync-like request observed"
  })];
}

function getPolicyDisclosureSummaryForGdprTransparency(
  runtimeArtifacts: Record<string, unknown> | null | undefined
) {
  return getRuntimeRecord(runtimeArtifacts, ["policyDisclosureSummary", "policy_disclosure_summary"]);
}

function getGdprTransparencyArticle13Signals(summary: Record<string, unknown> | null | undefined) {
  return getPlainRecordArray(summary?.article13DisclosureSignals ?? summary?.article13_disclosure_signals);
}

function getGdprTransparencyScanDate(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
) {
  const scanMetadata = getRuntimeRecord(runtimeArtifacts, [
    "scanMetadata",
    "scan_metadata",
  ]);
  const policySummary = getPolicyDisclosureSummaryForGdprTransparency(runtimeArtifacts);
  return (
    getRuntimeString(runtimeArtifacts, [
      "scanStartedAt",
      "scan_started_at",
      "startedAt",
      "started_at",
    ]) ??
    getRuntimeString(scanMetadata, ["startedAt", "started_at"]) ??
    getRuntimeString(policySummary, ["scanStartedAt", "scan_started_at"]) ??
    null
  );
}

function getGdprTransparencyArticle13ConcernState(
  signal: Record<string, unknown>
): Exclude<GdprTransparencyArticle13ConcernState, "missing"> {
  const status = getStringValue(signal.status);
  const selectedEvidenceStrength = getStringValue(signal.selectedEvidenceStrength ?? signal.selected_evidence_strength);
  const matchStrength = getStringValue(signal.matchStrength ?? signal.match_strength);

  if (
    status === "observed" &&
    selectedEvidenceStrength === "strong" &&
    (matchStrength === "direct" || matchStrength === "equivalent")
  ) {
    return "sufficient";
  }
  if (status === "partial") {
    return "partial";
  }
  return "ambiguous";
}

function isAdapterApprovedGdprTransparencyArticle13Signal(signal: Record<string, unknown>) {
  return signal.productionCredit === true &&
    getStringValue(signal.productionCreditProfile ?? signal.production_credit_profile) ===
      GDPR_TRANSPARENCY_MULTILINGUAL_ARTICLE13_PROFILE &&
    getStringValue(signal.classifierProvenance ?? signal.classifier_provenance) ===
      "gdpr_transparency_topic_classifier.v1";
}

function buildGdprTransparencyArticle13Concerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const summary = getPolicyDisclosureSummaryForGdprTransparency(runtimeArtifacts);
  const profile = getStringValue(summary?.gdprTransparencyEvidenceProfile ?? summary?.gdpr_transparency_evidence_profile);
  const productionEvidenceEnabled =
    getRuntimeBoolean(summary, [
      "gdprTransparencyProductionEvidenceEnabled",
      "gdpr_transparency_production_evidence_enabled"
    ]) === true;

  if (profile !== GDPR_TRANSPARENCY_MULTILINGUAL_ARTICLE13_PROFILE || !productionEvidenceEnabled) {
    return [];
  }

  return getGdprTransparencyArticle13Signals(summary)
    .filter(isAdapterApprovedGdprTransparencyArticle13Signal)
    .map((signal) => {
      const topic = getStringValue(signal.disclosureType ?? signal.disclosure_type) ?? "unknown";
      const evidenceText =
        getStringValue(signal.selectedPolicySectionExcerpt ?? signal.selected_policy_section_excerpt) ??
        getStringValue(signal.evidenceText ?? signal.evidence_text);
      const sourceUrl =
        getStringValue(signal.selectedPolicySectionUrl ?? signal.selected_policy_section_url) ??
        getStringValue(signal.surfaceUrl ?? signal.surface_url);
      const locale = getStringValue(signal.matchedLocale ?? signal.matched_locale);
      const frameworkValidityMatches = evaluateLegalFrameworkValidity(
        evidenceText ?? "",
        getGdprTransparencyScanDate(runtimeArtifacts),
      );
      const staleLegalFrameworkReferenceObserved =
        hasStaleLegalFrameworkReference(frameworkValidityMatches);
      const processingPurposesEvidenceSubstantive =
        topic !== "processing_purposes" ||
        hasSubstantiveProcessingPurposesEvidence(evidenceText ?? "") ||
        classifyGdprTransparencyTopics({
          text: evidenceText ?? "",
        }).matches.some((match) => match.topic === "processing_purposes");
      // Revalidate retained topic evidence, including historical adapter signals.
      // A privacy mailbox is controller contact, not a DPO designation.
      const dpoDesignationConfirmed = topic !== "dpo_contact" ||
        classifyGdprTransparencyTopics({ text: evidenceText ?? "" }).matches.some((match) => match.topic === "dpo_contact");
      const controllerContactConfirmed = topic !== "controller_contact" ||
        !hasUnsupportedGenericPrivacyContact(evidenceText ?? "");
      const crossTopicWitness = article13CrossTopicRejectReason(evidenceText ?? "", topic);
      const extractedState = getGdprTransparencyArticle13ConcernState(signal);
      const state =
        extractedState === "sufficient" && (!evidenceText || !sourceUrl)
          ? "ambiguous"
          : (!processingPurposesEvidenceSubstantive || !dpoDesignationConfirmed || !controllerContactConfirmed || crossTopicWitness !== null) && extractedState === "sufficient"
          ? "ambiguous"
          : extractedState;
      const evidence = uniqueStrings([evidenceText, sourceUrl]);

      return buildConcernFromSharedInput({
        categoryId: "privacy",
        description: [
          "Adapter-approved GDPR Transparency classifier evidence was retained as structured Article 13 topic evidence.",
          locale ? `Locale: ${locale}.` : null
        ].filter((part): part is string => Boolean(part)).join(" "),
        domainContext,
        evidence,
        observedValue: state,
        originKey: `gdpr_transparency.article13.${topic}`,
        originType: "runtime_artifact",
        rawEvidence: {
          classifierProvenance: signal.classifierProvenance ?? signal.classifier_provenance,
          classifierReasonCodes: getRuntimeStringArray(signal, ["classifierReasonCodes", "classifier_reason_codes"]),
          confidence: getNumberValue(signal.confidence),
          gdprTransparencyArticle13ConcernState: state,
          gdprTransparencyArticle13Evidence: true,
          gdprTransparencyArticle13Topic: topic,
          gdprTransparencyEvidenceProfile: profile,
          legalFrameworkValidityMatches: frameworkValidityMatches,
          matchStrength: getStringValue(signal.matchStrength ?? signal.match_strength),
          matchedLocale: locale,
          matchedTerm: getStringValue(signal.matchedTerm ?? signal.matched_term),
          selectedPolicySectionHeading: getStringValue(signal.selectedPolicySectionHeading ?? signal.selected_policy_section_heading),
          pageType: "privacy_policy",
          policyIsPrimarySource: true,
          productionCredit: true,
          productionCreditProfile: GDPR_TRANSPARENCY_MULTILINGUAL_ARTICLE13_PROFILE,
          selectedEvidenceStrength: getStringValue(signal.selectedEvidenceStrength ?? signal.selected_evidence_strength),
          signalKey: `privacy.gdpr_transparency.article13.${topic}`,
          sourceUrl,
          sourceUrls: sourceUrl ? [sourceUrl] : [],
          policySnippets: evidenceText ? [evidenceText] : [],
          processingPurposesEvidenceSubstantive,
          dpoDesignationConfirmed,
          controllerContactConfirmed,
          staleLegalFrameworkReferenceObserved
        },
        severity: "low",
        signalKey: `privacy.gdpr_transparency.article13.${topic}`,
        signalLabel: `GDPR Transparency Article 13 topic observed: ${topic}`,
        signalSource: "runtime_artifact_signal",
        sourceType: "signal",
        title: `GDPR Transparency Article 13 topic observed: ${topic}`
      });
    });
}

const GDPR_TRANSPARENCY_DETERMINISTIC_ABSENCE_PROFILE =
  "gdpr_transparency_deterministic_absence_v1";

function buildGdprTransparencyArticle13AbsenceConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const summary = getPolicyDisclosureSummaryForGdprTransparency(runtimeArtifacts);
  const assessments = getPlainRecordArray(
    summary?.article13CoverageAssessments ?? summary?.article13_coverage_assessments
  );

  return assessments.flatMap((assessment) => {
    const contractVersion = getRuntimeString(assessment, [
      "assessmentContractVersion",
      "assessment_contract_version"
    ]);
    const coverageStatus = getRuntimeString(assessment, ["coverageStatus", "coverage_status"]);
    const status = getRuntimeString(assessment, ["status"]);
    const topic = getRuntimeString(assessment, ["topic"]);
    const sourceUrls = getRuntimeStringArray(assessment, ["sourceUrls", "source_urls"]);
    const policyDocumentSha256 = getRuntimeStringArray(assessment, [
      "policyDocumentSha256",
      "policy_document_sha256"
    ]);
    const policyDocumentIds = getRuntimeStringArray(assessment, [
      "policyDocumentIds",
      "policy_document_ids"
    ]);
    const policyDocumentRoles = getRuntimeStringArray(assessment, [
      "policyDocumentRoles",
      "policy_document_roles"
    ]);
    const reasonCodes = getRuntimeStringArray(assessment, ["reasonCodes", "reason_codes"]);
    if (
      contractVersion !== "gdpr_transparency_article13_coverage_assessment.v1" ||
      coverageStatus !== "sufficient" ||
      status !== "not_observed_with_sufficient_coverage" ||
      !topic ||
      sourceUrls.length === 0 ||
      policyDocumentSha256.length === 0 ||
      policyDocumentSha256.some((hash) => !/^[a-f0-9]{64}$/i.test(hash)) ||
      policyDocumentIds.length === 0 ||
      policyDocumentRoles.length === 0 ||
      policyDocumentRoles.some((role) => role !== "policy_document") ||
      !reasonCodes.includes("verified_complete_owned_policy_reviewed") ||
      !reasonCodes.includes("row_specific_disclosure_not_observed")
    ) {
      return [];
    }

    return [buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "A verified, complete, target-owned policy was reviewed for this GDPR Transparency topic and no sufficiently direct matching passage was found. This is a neutral no-match result, not an observed gap.",
      domainContext,
      evidence: sourceUrls,
      observedValue: "no_match_found",
      originKey: `gdpr_transparency.article13.${topic}`,
      originType: "runtime_artifact",
      rawEvidence: {
        article13CoverageAssessment: assessment,
        classifierProvenance: "gdpr_transparency_absence_coverage.v1",
        gdprTransparencyArticle13ConcernState: "no_match_found",
        gdprTransparencyArticle13Evidence: true,
        gdprTransparencyArticle13Topic: topic,
        gdprTransparencyEvidenceProfile: GDPR_TRANSPARENCY_DETERMINISTIC_ABSENCE_PROFILE,
        pageType: "privacy_policy",
        policyDocumentIds,
        policyDocumentRoles,
        policyDocumentSha256,
        policyIsPrimarySource: true,
        productionCredit: true,
        productionCreditProfile: GDPR_TRANSPARENCY_DETERMINISTIC_ABSENCE_PROFILE,
        selectedEvidenceStrength: "strong",
        signalKey: `privacy.gdpr_transparency.article13.${topic}`,
        sourceUrl: sourceUrls[0],
        sourceUrls
      },
      severity: "low",
      signalKey: `privacy.gdpr_transparency.article13.${topic}`,
      signalLabel: `GDPR Transparency Article 13 topic not observed: ${topic}`,
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: `GDPR Transparency Article 13 topic not observed: ${topic}`
    })];
  });
}

function buildPolicyRuntimeContradictionConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const hybrid = getRuntimeRecord(runtimeArtifacts, ["hybridRuntimeEvidence", "hybrid_runtime_evidence"]);
  const assessment =
    getRuntimeRecord(runtimeArtifacts, [
      "policyRuntimeContradictionAssessment",
      "policy_runtime_contradiction_assessment"
    ]) ??
    getRuntimeRecord(hybrid, [
      "policyRuntimeContradictionAssessment",
      "policy_runtime_contradiction_assessment"
    ]);
  const sufficiency = getRuntimeRecord(assessment, ["evidenceSufficiency", "evidence_sufficiency"]);
  if (
    getRuntimeString(assessment, ["assessmentContractVersion", "assessment_contract_version"]) !==
      "policy_runtime_contradiction_assessment.v1" ||
    getRuntimeString(sufficiency, ["reviewStatus", "review_status"]) !== "complete" ||
    getRuntimeBoolean(sufficiency, ["promotionEligible", "promotion_eligible"]) !== true
  ) {
    return [];
  }
  const policyClaimCandidates = [
    ...getRuntimeObjectArray(assessment, ["policyClaimCandidates", "policy_claim_candidates"])
  ];
  const runtimeBehaviorArtifacts = [
    ...getRuntimeObjectArray(assessment, ["runtimeBehaviorArtifacts", "runtime_behavior_artifacts"])
  ];
  const policyRuntimeBridgeCandidates = [
    ...getRuntimeObjectArray(assessment, ["policyRuntimeBridgeCandidates", "policy_runtime_bridge_candidates"])
  ];
  if (
    policyClaimCandidates.length === 0 ||
    runtimeBehaviorArtifacts.length === 0 ||
    policyRuntimeBridgeCandidates.length === 0
  ) {
    return [];
  }

  const evidence = uniqueStrings([
    ...policyClaimCandidates.flatMap((row) => getRuntimeString(row, ["sourceUrl", "source_url"]) ?? []),
    ...runtimeBehaviorArtifacts.flatMap((row) => getRuntimeString(row, ["url"]) ?? [])
  ]);
  return [buildConcernFromSharedInput({
    categoryId: "privacy",
    description:
      "A retained policy claim and a directly comparable pre-consent runtime behavior were linked by a deterministic typed comparison bridge.",
    domainContext,
    evidence,
    observedValue: "material_contradiction_retained",
    originKey: "policy_runtime.deterministic_contradiction",
    originType: "runtime_artifact",
    rawEvidence: {
      contradictionEvidence: assessment,
      policyClaimCandidates,
      policyRuntimeBridgeCandidates,
      runtimeBehaviorArtifacts,
      unifiedFindingId: "policy_behavior_conflict"
    },
    severity: "high",
    signalKey: "privacy.policy_runtime_contradiction",
    signalLabel: "Policy/runtime contradiction retained",
    signalSource: "runtime_artifact_signal",
    sourceType: "signal",
    title: "Policy/runtime contradiction detected"
  })];
}

const GDPR_TRANSPARENCY_MINI_REVIEW_PROFILE =
  "gdpr_transparency_mini_review_v1";

const POLICY_MODEL_TOPIC_TO_GDPR_TRANSPARENCY_TOPIC = {
  processing_purposes: "processing_purposes",
  legal_basis: "legal_basis",
  data_retention: "data_retention",
  international_transfers: "international_transfers",
  vendor_disclosures: "recipients_or_vendor_categories",
  data_subject_rights: "data_subject_rights",
} as const;

function modelReviewEvidenceMatchesKnownCrossTopicFalsePositive(
  topic: (typeof POLICY_MODEL_TOPIC_TO_GDPR_TRANSPARENCY_TOPIC)[keyof typeof POLICY_MODEL_TOPIC_TO_GDPR_TRANSPARENCY_TOPIC],
  evidenceText: string,
) {
  switch (topic) {
    case "processing_purposes":
      return (
        /\bpersonal data means any information\b/i.test(evidenceText) ||
        /\bcookies? (?:are|is) (?:simple )?text files?\b/i.test(evidenceText) ||
        /\b(?:where|how) we store your information\b/i.test(evidenceText) ||
        /\bretention of personal information\b|\bonly retain\b.{0,160}\bas long as\b/i.test(evidenceText) ||
        (/\b(?:security|technical and organizational measures|technical measures|protect the security)\b/i.test(evidenceText) &&
          !/\b(?:use|collect|process)(?:d|ing)?\b.{0,120}\b(?:to|for the purpose|in order to)\b/i.test(evidenceText))
      );
    case "data_retention":
      return /\b(?:browser|cookie) (?:settings?|preferences?)\b|\bcookie storage preferences?\b/i.test(evidenceText) &&
        /\b(?:storage|store|erase|clear|delete)\b/i.test(evidenceText) &&
        !/\b(?:retain|retention period|as long as necessary|no longer needed)\b/i.test(evidenceText);
    case "international_transfers":
      return /\b(?:services?|servers?) (?:are )?(?:available|operate) (?:around|throughout) the world\b/i.test(evidenceText) &&
        !/\b(?:personal data|personal information|your data|your information)\b.{0,180}\btransfer/i.test(evidenceText);
    case "recipients_or_vendor_categories":
      return (
        /\bgoogle tag manager loads google analytics(?: and microsoft clarity)?\b/i.test(evidenceText) ||
        /\bnever sell user-provided data for financial gain\b/i.test(evidenceText) ||
        /\bnot responsible for (?:the )?(?:terms|privacy polic(?:y|ies)|safety)\b.{0,160}\bthird[- ]part/i.test(evidenceText)
      );
    case "data_subject_rights":
      return (
        /\b(?:(?:you|individuals?|data subjects?) (?:may|might) have|(?:may|might) (?:mean )?(?:you|individuals?|data subjects?) have) certain rights\b/i.test(evidenceText) &&
          !/\b(?:access|delete|erasure|rectification|correct|object|restrict|portability)\b/i.test(evidenceText) ||
        /\bright to (?:make|lodge|file) a complaint\b/i.test(evidenceText) &&
          /\b(?:supervisory|data protection|privacy) authority\b/i.test(evidenceText) &&
          !/\b(?:access|delete|erasure|rectification|correct|object|restrict|portability)\b/i.test(evidenceText)
      );
    default:
      return false;
  }
}

function buildGdprTransparencyModelReviewConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const rawArtifact = getRuntimeRecord(runtimeArtifacts, [
    "policyModelReviewArtifact",
    "policy_model_review_artifact"
  ]);
  const parsed = policyModelReviewArtifactSchema.safeParse(rawArtifact);
  if (
    !parsed.success ||
    parsed.data.mode !== "enforced" ||
    parsed.data.status !== "completed" ||
    !parsed.data.productionEligible ||
    !parsed.data.provenance.usedForProductionProjection
  ) {
    return [];
  }

  return parsed.data.rows.flatMap((row) => {
    const topic =
      POLICY_MODEL_TOPIC_TO_GDPR_TRANSPARENCY_TOPIC[
        row.topic as keyof typeof POLICY_MODEL_TOPIC_TO_GDPR_TRANSPARENCY_TOPIC
      ];
    if (
      !topic ||
      row.status !== "observed" ||
      row.confidence < 0.85 ||
      row.evidenceExcerpts.length === 0 ||
      !row.reasonCodes.includes("policy_review_invariants_applied_v1")
    ) {
      return [];
    }

    // Revalidate cached semantic rows using the same rights-passage contract
    // as the producer. Keep the original artifact intact for internal audit.
    const evidenceText = row.evidenceExcerpts.find(excerpt =>
      !modelReviewEvidenceMatchesKnownCrossTopicFalsePositive(topic, excerpt) &&
      (topic === "data_subject_rights" ? isDataSubjectRightsDisclosureEvidenceUsable(excerpt) :
        isArticle13DisclosureEvidenceUsable(excerpt, topic, { mode: "retained_report" }) ||
        isArticle13DisclosureEvidenceUsable(excerpt, topic, { mode: "multilingual_classifier" }))) ?? null;
    const sourceUrl = row.sourceUrls[0] ?? null;
    if (!evidenceText || modelReviewEvidenceMatchesKnownCrossTopicFalsePositive(topic, evidenceText)) {
      return [];
    }
    return [buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "Mini-assisted policy review retained a directly relevant passage that passed deterministic topic, ownership, coverage, and evidence invariants.",
      domainContext,
      evidence: uniqueStrings([evidenceText, sourceUrl]),
      observedValue: "sufficient",
      originKey: `gdpr_transparency.article13.${topic}`,
      originType: "runtime_artifact",
      rawEvidence: {
        classifierProvenance: "mini_policy_semantic_review.v2",
        classifierReasonCodes: row.reasonCodes,
        confidence: row.confidence,
        gdprTransparencyArticle13ConcernState: "sufficient",
        gdprTransparencyArticle13Evidence: true,
        gdprTransparencyArticle13Topic: topic,
        gdprTransparencyEvidenceProfile:
          GDPR_TRANSPARENCY_MINI_REVIEW_PROFILE,
        gdprTransparencyModelReviewEvidence: true,
        modelRequested: parsed.data.provenance.requestedModel,
        modelResolved: parsed.data.provenance.resolvedModel,
        pageType: "privacy_policy",
        policyIsPrimarySource: true,
        policySnippets: [evidenceText],
        productionCredit: true,
        productionCreditProfile: GDPR_TRANSPARENCY_MINI_REVIEW_PROFILE,
        selectedEvidenceStrength: "strong",
        signalKey: `privacy.gdpr_transparency.article13.${topic}`,
        sourceDocumentIds: row.sourceDocumentIds,
        sourceUrl,
        sourceUrls: row.sourceUrls,
      },
      severity: "low",
      signalKey: `privacy.gdpr_transparency.article13.${topic}`,
      signalLabel: `GDPR Transparency policy topic observed: ${topic}`,
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: `GDPR Transparency policy topic observed: ${topic}`
    })];
  });
}

function buildGdprTransparencyLegalFrameworkValidityConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const summary = getPolicyDisclosureSummaryForGdprTransparency(runtimeArtifacts);
  const matches = getPlainRecordArray(
    summary?.legalFrameworkValidityMatches ??
    summary?.legal_framework_validity_matches
  );

  return matches.flatMap((match) => {
    const statusAtScan = getStringValue(match.statusAtScan ?? match.status_at_scan);
    if (
      statusAtScan !== "invalidated" &&
      statusAtScan !== "superseded" &&
      statusAtScan !== "not_yet_effective"
    ) {
      return [];
    }

    const canonicalId =
      getStringValue(match.canonicalId ?? match.canonical_id) ?? "unknown";
    const canonicalName =
      getStringValue(match.canonicalName ?? match.canonical_name) ??
      "time-sensitive legal framework";
    const evidenceText = getStringValue(match.evidenceText ?? match.evidence_text);
    const sourceUrl = getStringValue(match.sourceUrl ?? match.source_url);
    const reviewMessage = getStringValue(match.reviewMessage ?? match.review_message);

    return [buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        reviewMessage ??
        `A ${statusAtScan.replaceAll("_", " ")} legal-framework reference was retained and requires policy review.`,
      domainContext,
      evidence: uniqueStrings([evidenceText, sourceUrl]),
      observedValue: statusAtScan,
      originKey: `gdpr_transparency.legal_framework_validity.${canonicalId}`,
      originType: "runtime_artifact",
      rawEvidence: {
        gdprTransparencyLegalFrameworkValidityEvidence: true,
        outdatedTransferDisclosureAssessment: readOutdatedTransferDisclosureAssessment(match.outdatedTransferDisclosureAssessment),
        legalFrameworkValidityMatch: match,
        legalFrameworkValidityMatches: [match],
        pageType: "privacy_policy",
        policyIsPrimarySource: true,
        policySnippets: evidenceText ? [evidenceText] : [],
        signalKey: "privacy.gdpr_transparency.stale_legal_framework_reference",
        sourceUrl,
        sourceUrls: sourceUrl ? [sourceUrl] : [],
        staleLegalFrameworkReferenceObserved: true,
      },
      severity: "medium",
      signalKey: "privacy.gdpr_transparency.stale_legal_framework_reference",
      signalLabel: `Stale legal-framework reference observed: ${canonicalName}`,
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: `Stale legal-framework reference observed: ${canonicalName}`,
    })];
  });
}

const SCAN_NO_GO_CONFIDENCE_THRESHOLD = 0.9;

function getScanNoGoAssessment(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  return getRuntimeRecord(runtimeArtifacts, ["scanNoGoAssessment", "scan_no_go_assessment"]);
}

function buildCollectionSurfaceAssessmentConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext,
): NormalizedConcern[] {
  const candidate = getRuntimeRecord(runtimeArtifacts, [
    "collectionSurfaceAssessment",
    "collection_surface_assessment",
  ]);
  const parsed = collectionSurfaceAssessmentSchema.safeParse(candidate);
  if (
    !parsed.success ||
    (parsed.data.assessmentStatus !== "observed" && parsed.data.assessmentStatus !== "limited") ||
    parsed.data.forms.length === 0
  ) {
    return [];
  }
  const fieldCount = parsed.data.forms.reduce((total, form) => total + form.fields.length, 0);
  const concern = buildConcernFromSharedInput({
    categoryId: "privacy",
    description: "Bounded public data-entry form and field metadata was retained from the rendered main document.",
    domainContext,
    evidence: parsed.data.evidenceRefs,
    observedValue: `${parsed.data.forms.length} forms, ${fieldCount} fields`,
    originKey: "collection_surface.inventory.observed",
    originType: "runtime_artifact",
    rawEvidence: {
      collectionSurfaceAssessment: parsed.data,
      collectionSurfaceInventoryObserved: true,
      evidenceRefs: parsed.data.evidenceRefs,
      pageUrl: parsed.data.pageUrl,
      runtimeCoverageStatus: parsed.data.coverage?.status ?? "failed",
    },
    severity: "low",
    signalKey: "privacy.collection_surface_inventory_observed",
    signalLabel: "Public data collection surfaces observed",
    signalSource: "runtime_artifact_signal",
    sourceType: "signal",
    title: "Public data collection surfaces observed",
  });
  return [{
    ...concern,
    allowedNarrativeTier: parsed.data.assessmentStatus === "observed" ? "strong" : "moderate",
    externalSurfacingEligibility: "suppress",
    promotionEligibility: "internal_only",
    regulatoryChecklistEligibility: "observed",
    suggestedUnifiedFindingId: undefined,
  }];
}

function getRuntimeCoverageSummary(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  return getRuntimeRecord(runtimeArtifacts, [
    "runtimeCoverage",
    "runtime_coverage",
    "runtimeCoverageSummary",
    "runtime_coverage_summary"
  ]);
}

function getScanNoGoSignalKey(pageState: string | null) {
  return pageState === "captcha_or_challenge"
    ? "scan_quality.visual_access_challenge"
    : pageState === "access_blocked"
      ? "scan_quality.visual_access_blocked"
      : pageState === "auth_or_login_wall"
        ? "scan_quality.visual_auth_or_login_wall"
        : pageState === "maintenance_or_unavailable"
          ? "scan_quality.visual_maintenance_or_unavailable"
          : pageState === "blank_or_unusable"
            ? "scan_quality.visual_blank_or_unusable"
            : pageState === "wrong_site_or_soft_404"
              ? "scan_quality.visual_wrong_site_or_soft_404"
              : pageState === "parked_or_placeholder"
                ? "scan_quality.visual_parked_or_placeholder"
                : "scan_quality.visual_access_blocked";
}

function buildScanNoGoAssessmentConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getScanNoGoAssessment(runtimeArtifacts);
  const decision = getRuntimeString(assessment, ["decision"]);
  const scanNoGoConfidence = getRuntimeNumber(assessment, [
    "scanNoGoConfidence",
    "scan_no_go_confidence"
  ]);
  if (decision !== "no_go" || scanNoGoConfidence === null || scanNoGoConfidence < SCAN_NO_GO_CONFIDENCE_THRESHOLD) {
    return [];
  }

  const supportingSignals = getRuntimeRecord(assessment, ["supportingSignals", "supporting_signals"]);
  const visualAccessReview = getRuntimeRecord(runtimeArtifacts, ["visualAccessReview", "visual_access_review"]);
  const visualPageState =
    getRuntimeString(supportingSignals, ["visualPageState", "visual_page_state"]) ??
    getRuntimeString(assessment, ["visualPageState", "visual_page_state"]) ??
    getRuntimeString(visualAccessReview, ["pageState", "page_state"]);
  const signalKey = getScanNoGoSignalKey(visualPageState);
  const evidenceRefs = getRuntimeStringArray(assessment, ["evidenceRefs", "evidence_refs"]);
  const reasonCodes = getRuntimeStringArray(assessment, ["reasonCodes", "reason_codes"]);
  const corroboratorCodes = getRuntimeStringArray(assessment, ["corroboratorCodes", "corroborator_codes"]);
  const contradictorCodes = getRuntimeStringArray(assessment, ["contradictorCodes", "contradictor_codes"]);
  const primaryReasonCode =
    reasonCodes.find((code) => code !== "scan_no_go_corroborated") ??
    getRuntimeString(visualAccessReview, ["reasonCode", "reason_code"]);
  const presentation = resolveScanNoGoPresentation(primaryReasonCode, visualPageState);
  const description = presentation.reportSummary;

  return [
    buildConcernFromSharedInput({
      categoryId: "manual_review_triggers",
      description,
      domainContext,
      evidence: evidenceRefs,
      observedValue: decision,
      originKey: "scan_quality.scan_no_go_assessment.no_go",
      originType: "runtime_artifact",
      rawEvidence: {
        ...assessment,
        runtimeEvidenceArtifacts: evidenceRefs.length > 0
          ? evidenceRefs
          : ["scan_runtime_artifacts.scan_no_go_assessment"],
        scanNoGoConfidence,
        scanNoGoDecision: decision,
        scanNoGoReasonCodes: reasonCodes,
        scanNoGoPrimaryReasonCode: primaryReasonCode,
        scanNoGoCorroboratorCodes: corroboratorCodes,
        scanNoGoContradictorCodes: contradictorCodes,
        scanNoGoCustomerTitle: presentation.customerTitle,
        scanNoGoCustomerExplanation: presentation.explanation,
        scanNoGoReportSummary: presentation.reportSummary,
        scanNoGoRecommendedNextAction: presentation.recommendedNextAction,
        scanNoGoLimitationKind: presentation.limitationKind,
        scanNoGoRetryLikelyToHelp: presentation.retryLikelyToHelp,
        signalKey,
        unifiedFindingId: "scan_quality_visual_no_go"
      },
      severity: "high",
      signalKey,
      signalLabel: presentation.customerTitle,
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: presentation.customerTitle
    })
  ];
}

function buildRuntimeCoverageLimitationConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const runtimeCoverage = getRuntimeCoverageSummary(runtimeArtifacts);
  const coverageStatus = getRuntimeString(runtimeCoverage, ["coverageStatus", "coverage_status"]);
  if (coverageStatus !== "limited_none" && coverageStatus !== "limited_partial") {
    return [];
  }

  const observationCounts = getRuntimeRecord(runtimeCoverage, ["observationCounts", "observation_counts"]) ?? {};
  const limitationKeys = getRuntimeStringArray(runtimeCoverage, ["limitationKeys", "limitation_keys"]);
  const fallbackModesUsed = getRuntimeStringArray(runtimeCoverage, ["fallbackModesUsed", "fallback_modes_used"]);
  const notes = getRuntimeStringArray(runtimeCoverage, ["notes"]);
  const silentEmpty = getRuntimeBoolean(runtimeCoverage, ["silentEmpty", "silent_empty"]) === true;
  const evidence = uniqueStrings([
    ...limitationKeys.map((key) => `runtime coverage limitation: ${key}`),
    ...fallbackModesUsed.map((mode) => `runtime fallback used: ${mode}`),
    ...notes
  ]);
  const description =
    coverageStatus === "limited_none"
      ? "Scanner runtime coverage retained no usable runtime observation; absence of runtime tracking signals should not be treated as a clean result."
      : "Scanner runtime coverage retained only partial runtime observation; absence of runtime tracking signals requires review.";

  return [
    buildConcernFromSharedInput({
      categoryId: "manual_review_triggers",
      description,
      domainContext,
      evidence,
      observedValue: coverageStatus,
      originKey: `scan_quality.runtime_coverage.${coverageStatus}`,
      originType: "runtime_artifact",
      rawEvidence: {
        runtimeCoverage,
        runtimeCoverageStatus: coverageStatus,
        runtimeCoverageLimitationKeys: limitationKeys,
        runtimeCoverageFallbackModesUsed: fallbackModesUsed,
        runtimeCoverageObservationCounts: observationCounts,
        runtimeCoverageSilentEmpty: silentEmpty,
        runtimeEvidenceArtifacts: evidence.length > 0
          ? evidence
          : ["scan_runtime_artifacts.runtime_coverage"],
        signalKey: "scan_quality.runtime_coverage_limited"
      },
      severity: coverageStatus === "limited_none" ? "medium" : "low",
      signalKey: "scan_quality.runtime_coverage_limited",
      signalLabel: "Runtime coverage limited",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: coverageStatus === "limited_none"
        ? "Runtime coverage retained no usable observation"
        : "Runtime coverage was partial"
    })
  ];
}

function getConsentControlAssessmentForConcern(
  runtimeArtifacts: Record<string, unknown> | null | undefined
) {
  const hybridRuntimeEvidence = getRuntimeRecord(runtimeArtifacts, [
    "hybridRuntimeEvidence",
    "hybrid_runtime_evidence"
  ]);
  for (const candidate of [
    getRuntimeRecord(runtimeArtifacts, [
      "consentControlAssessment",
      "consent_control_assessment"
    ]),
    getRuntimeRecord(hybridRuntimeEvidence, [
      "consentControlAssessment",
      "consent_control_assessment"
    ])
  ]) {
    const parsed = consentControlAssessmentSchema.safeParse(candidate);
    if (parsed.success) {
      return parsed.data;
    }
  }
  return null;
}

function buildConsentSurfaceAssessmentConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  if (!assessment) return [];

  const assessmentUsable =
    ((assessment.assessmentStatus === "complete" && assessment.coverage.status === "complete") ||
      (assessment.surface.status === "observed_actionable" &&
        [assessment.controls.accept, assessment.controls.reject, assessment.controls.options].some((control) => control.state === "observed"))) &&
    assessment.document.identityStatus === "matched" &&
    assessment.scan.noGo === false;
  const privacyChoiceOnly =
    assessment.controls.privacyOptOut.state === "observed" &&
    assessment.controls.accept.state !== "observed" &&
    assessment.controls.reject.state !== "observed" &&
    assessment.controls.options.state !== "observed" &&
    !assessment.evidence.some((row) =>
      row.layer === "first_layer" &&
      (row.intent === "accept" || row.intent === "reject" || row.intent === "options" || row.intent === "save_preferences")
    );
  const projectedSurfaceState = assessmentUsable
    ? assessment.surface.status
    : "unknown";
  const runtimeEvidenceArtifacts = uniqueStrings([
    ...assessment.surface.evidenceRefs,
    ...assessment.controls.accept.evidenceRefs,
    ...assessment.controls.reject.evidenceRefs,
    ...assessment.controls.options.evidenceRefs,
    "scan_runtime_artifacts.consent_control_assessment"
  ]).slice(0, 12);

  return [buildConcernFromSharedInput({
    categoryId: "privacy",
    description: assessmentUsable
      ? "The persisted ConsentControlAssessment v2 projected the verified pre-interaction consent-surface state."
      : "The persisted ConsentControlAssessment v2 was limited, so consent-surface presence remains unknown.",
    domainContext,
    evidence: runtimeEvidenceArtifacts,
    observedValue: projectedSurfaceState,
    originKey: `consent.surface_assessment.${projectedSurfaceState}`,
    originType: "runtime_artifact",
    rawEvidence: {
      consentSurfaceAssessmentProjectionEvidence: true,
      consentControlAssessmentContractVersion: assessment.artifactVersion,
      consentControlAssessmentSourceHash: assessment.provenance.sourceHash,
      consentControlAssessmentStatus: assessment.assessmentStatus,
      consentControlCoverageStatus: assessment.coverage.status,
      consentDocumentIdentityStatus: assessment.document.identityStatus,
      consentPrivacyChoiceOnlyEvidence: privacyChoiceOnly,
      consentSurfaceState: projectedSurfaceState,
      consentSurfaceEvidenceRefs: assessment.surface.evidenceRefs,
      runtimeEvidenceArtifacts,
      scanNoGo: assessment.scan.noGo
    },
    severity: "low",
    signalKey: "privacy.consent_surface_assessment",
    signalLabel: "Consent surface assessment",
    signalSource: "runtime_artifact_signal",
    sourceType: "signal",
    title: "Consent surface assessment projection"
  })];
}

function buildConsentNoSurfaceConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  if (
    !assessment ||
    assessment.assessmentStatus !== "complete" ||
    assessment.coverage.status !== "complete" ||
    assessment.document.identityStatus !== "matched" ||
    assessment.scan.noGo !== false ||
    assessment.surface.status !== "not_observed" &&
    assessment.surface.status !== "observed_non_actionable"
  ) {
    return [];
  }

  const hybridRuntimeEvidence = getRuntimeRecord(runtimeArtifacts, [
    "hybridRuntimeEvidence",
    "hybrid_runtime_evidence"
  ]);
  const consentSummary = getRuntimeRecord(hybridRuntimeEvidence, [
    "consentSummary",
    "consent_summary"
  ]);
  const cmpVendorName = getRuntimeString(runtimeArtifacts, ["cmpVendorName", "cmp_vendor_name"]);
  const cmpRuntimeSignalLabels = getRuntimeStringArray(runtimeArtifacts, [
    "cmpRuntimeSignalLabels",
    "cmp_runtime_signal_labels"
  ]).slice(0, 8);
  const cmpInfrastructureObserved = Boolean(cmpVendorName) ||
    cmpRuntimeSignalLabels.length > 0 ||
    getRuntimeBoolean(runtimeArtifacts, ["cmpFrameworkSignalObserved", "cmp_framework_signal_observed"]) === true ||
    getRuntimeBoolean(hybridRuntimeEvidence, ["cmpFrameworkSignalObserved", "cmp_framework_signal_observed"]) === true ||
    getRuntimeBoolean(consentSummary, ["cmpFrameworkSignalObserved", "cmp_framework_signal_observed"]) === true;
  const runtimeEvidenceArtifacts = uniqueStrings([
    ...assessment.surface.evidenceRefs,
    ...assessment.controls.accept.evidenceRefs,
    ...assessment.controls.reject.evidenceRefs,
    ...assessment.controls.options.evidenceRefs,
    "scan_runtime_artifacts.consent_control_assessment"
  ]).slice(0, 12);
  const privacyChoiceOnly =
    assessment.controls.privacyOptOut.state === "observed" &&
    assessment.controls.accept.state !== "observed" &&
    assessment.controls.reject.state !== "observed" &&
    assessment.controls.options.state !== "observed" &&
    !assessment.evidence.some((row) =>
      row.layer === "first_layer" &&
      (row.intent === "accept" || row.intent === "reject" || row.intent === "options" || row.intent === "save_preferences")
    );
  const sharedEvidence = {
    cmpInfrastructureObserved,
    cmpRuntimeSignalLabels,
    cmpVendorName,
    consentControlAssessmentContractVersion: assessment.artifactVersion,
    consentControlAssessmentSourceHash: assessment.provenance.sourceHash,
    consentControlAssessmentStatus: assessment.assessmentStatus,
    consentControlCoverageStatus: assessment.coverage.status,
    consentDocumentIdentityStatus: assessment.document.identityStatus,
    consentOperationalSurfaceEvidence: true,
    consentPrivacyChoiceOnlyEvidence: privacyChoiceOnly,
    consentSurfaceStatus: assessment.surface.status,
    runtimeEvidenceArtifacts
  };
  const concerns = assessment.surface.status === "not_observed" || privacyChoiceOnly ? [
    buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "A complete, same-document pre-interaction consent-control assessment retained no operational consent surface in the tested context.",
      domainContext,
      evidence: runtimeEvidenceArtifacts,
      observedValue: "not_observed",
      originKey: "consent.operational_surface.not_observed",
      originType: "runtime_artifact",
      rawEvidence: sharedEvidence,
      severity: "low",
      signalKey: "privacy.consent_operational_surface_not_observed",
      signalLabel: "Operational consent surface not observed",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Operational consent surface not observed"
    })
  ] : [];

  const storageAssessment = buildPreConsentStorageAssessment({ runtimeArtifacts });
  const consentTimeline =
    getRuntimeRecord(runtimeArtifacts, ["consentTimeline", "consent_timeline"]) ??
    getRuntimeRecord(hybridRuntimeEvidence, ["consentTimeline", "consent_timeline"]);
  const requestRows = [
    ...getRuntimeObjectArray(runtimeArtifacts, ["requestPurposeClassificationConfidence", "request_purpose_classification_confidence"]),
    ...getRuntimeObjectArray(hybridRuntimeEvidence, ["requestPurposeClassificationConfidence", "request_purpose_classification_confidence"])
  ];
  const classifiedRequests = buildPromotionGradePreconsentRequests({
    rows: requestRows,
    consentTimeline,
    maxItems: 12
  });
  if (
    storageAssessment.status === "classified_nonessential_observed" ||
    classifiedRequests.length > 0
  ) {
    concerns.push(buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        assessment.surface.status === "observed_non_actionable"
          ? "Classified non-essential pre-consent activity was retained, while the complete first-layer inventory retained a non-actionable consent surface and no observable refusal path."
          : "Classified non-essential pre-consent activity was retained, while the complete consent-control assessment retained no observable refusal path.",
      domainContext,
      evidence: uniqueStrings([
        ...runtimeEvidenceArtifacts,
        ...classifiedRequests.flatMap((request) => request.evidenceRefs),
        ...storageAssessment.evidenceRows.map((row) => `storage:${row.name}${row.domain ? `@${row.domain}` : ""}`)
      ]).slice(0, 12),
      observedValue: "unavailable_before_nonessential_activity",
      originKey: "consent.refusal_path.unavailable_before_nonessential_activity",
      originType: "runtime_artifact",
      rawEvidence: {
        ...sharedEvidence,
        consentRefusalPathBeforeNonessentialActivityEvidence: true,
        preConsentStorageAssessment: storageAssessment,
        promotionGradePreconsentRequests: classifiedRequests.map((request) => ({
          evidenceRefs: request.evidenceRefs.slice(0, 6),
          firstSeenMs: request.firstSeenMs,
          hostname: request.hostname,
          requestUrl: request.requestUrl,
          vendorCategory: request.vendorCategory,
          vendorName: request.vendorName
        })),
        rejectControlState: assessment.controls.reject.state
      },
      severity: "medium",
      signalKey: "privacy.consent_refusal_path_unavailable_before_nonessential_activity",
      signalLabel: "No observable refusal path before non-essential activity",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "No observable refusal path before non-essential activity"
    }));
  }

  return concerns;
}

function buildCmpAuditConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined, domainContext?: ScanDomainContext) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  const audit = assessment?.cmpAudit;
  if (!assessment || !audit || audit.scanId !== assessment.scan.scanId) return [];
  return audit.rows.map(row => buildConcernFromSharedInput({ consentControlAssessment: assessment,
    categoryId: "privacy", domainContext, description: row.detail, evidence: row.evidenceRefs,
    observedValue: row.status, originKey: `consent.cmp_audit.${row.id}`, originType: "runtime_artifact",
    severity: "low", sourceType: "signal", signalSource: "runtime_artifact_signal",
    signalKey: `privacy.cmp_audit.${row.id}`, title: `CMP audit: ${row.id}`,
    rawEvidence: { cmpAuditRow: row, cmpAuditSourceSha256: audit.sourceSha256, runtimeEvidenceArtifacts: row.evidenceRefs },
  }));
}

function buildConsentVisualProminenceConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  const projection = projectConsentVisualProminence(assessment);
  if (!projection) return [];
  if (!hasTypedConsentVisualProminence(projection)) {
    const refs = ["scan_runtime_artifacts.consent_control_assessment", "ConsentControlGeometryEvidence.json",
      `sha256:${projection.comparison.screenshotSha256}`];
    return [buildConcernFromSharedInput({ consentControlAssessment: assessment,
      categoryId: "privacy", domainContext, description: "Accept and Reject were compared in the captured view. No material prominence difference met the review threshold.",
      evidence: refs, observedValue: "comparison_observed", originKey: "consent.visual_comparison.observed",
      originType: "runtime_artifact", severity: "low", sourceType: "signal", signalSource: "runtime_artifact_signal",
      signalKey: "privacy.consent_visual_comparison", title: "Accept / Reject comparison",
      rawEvidence: { consentVisualProminence: projection, runtimeEvidenceArtifacts: refs },
    })];
  }
  const materiality = assessConsentProminenceMateriality(projection)!;
  const comparison = projection.comparison;
  const refs = ["scan_runtime_artifacts.consent_control_assessment", "ConsentControlGeometryEvidence.json",
    `sha256:${comparison.screenshotSha256}`];
  return [buildConcernFromSharedInput({
    consentControlAssessment: assessment,
    categoryId: "privacy", domainContext,
    description: materiality.outcome === "material"
      ? "The retained comparison shows stronger styling on Accept together with substantially less button area for Reject."
      : "Visual styling difference observed. No additional material disadvantage for Reject was established by the retained comparison.",
    evidence: refs, observedValue: "accept_more_prominent", originKey: "consent.visual_prominence.observed",
    originType: "runtime_artifact", severity: "medium", signalKey: "privacy.dark_pattern_accept_button_prominence",
    signalLabel: "Accept action more prominent than reject", signalSource: "runtime_artifact_signal", sourceType: "signal",
    title: "Accept action more prominent than reject",
    rawEvidence: { unifiedFindingId: "accept_more_prominent_than_reject", consentVisualProminence: projection, consentProminenceMateriality: materiality, runtimeEvidenceArtifacts: refs,
      pageUrl: assessment!.document.canonicalDocumentId },
  })];
}

function buildConsentOptionsControlProminenceConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  if (!assessment) {
    return [];
  }

  const firstLayerOptions = assessment.evidence.filter(
    (evidence) => evidence.intent === "options" && evidence.layer === "first_layer"
  );
  const persistentOptions = assessment.evidence.filter(
    (evidence) =>
      evidence.intent === "options" &&
      evidence.layer === "deeper_layer" &&
      evidence.presentationType === "persistent_link"
  );
  const assessmentComplete = assessment.surface.status === "observed_actionable" && (
    (assessment.assessmentStatus === "complete" && assessment.coverage.status === "complete") ||
    (assessment.artifactVersion === "2.2" && assessment.document.identityStatus === "matched" && !assessment.scan.noGo &&
      (assessment.controls.options.state === "observed" || hasVerifiedConsentControlAbsence(assessment, "options")))
  );
  const state: ConsentOptionsControlProminenceState =
    !assessmentComplete
      ? "insufficient_retained_evidence"
      : firstLayerOptions.some((evidence) => evidence.presentationType === "dedicated_button")
      ? "dedicated_button"
      : firstLayerOptions.some(
          (evidence) =>
            evidence.presentationType === "inline_link" &&
            evidence.placementType === "action_cluster"
        )
        ? "inline_link_action_cluster"
        : firstLayerOptions.some(
            (evidence) =>
              evidence.presentationType === "inline_link" &&
              evidence.placementType === "first_layer_body"
          )
          ? "inline_link_first_layer_body"
          : firstLayerOptions.some((evidence) => evidence.presentationType === "inline_link")
            ? "inline_link"
            : firstLayerOptions.length > 0
              ? "first_layer_control"
              : persistentOptions.length > 0
                ? "persistent_link"
              : assessment.controls.accept.state === "observed" &&
                      assessment.controls.reject.state === "observed"
                    ? "balanced_accept_decline_no_first_layer_settings"
                    : assessment.controls.accept.state === "observed" &&
                        assessment.controls.reject.state === "not_observed"
                      ? "accept_without_refusal_or_settings"
                      : "no_granular_controls_retained";
  const retainedControls = [...firstLayerOptions, ...persistentOptions]
    .slice(0, 8)
    .map((evidence) => ({
      artifactRefs: evidence.artifactRefs.slice(0, 8),
      evidenceId: evidence.evidenceId,
      label: evidence.label,
      layer: evidence.layer,
      presentationType: evidence.presentationType,
      placementType: evidence.placementType
    }));
  const runtimeEvidenceArtifacts = uniqueStrings([
    ...retainedControls.flatMap((control) => control.artifactRefs),
    "scan_runtime_artifacts.consent_control_assessment"
  ]);

  return [
    buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "Typed consent-control observations were assessed for first-layer settings availability and control prominence before GDPR/ePrivacy checklist projection.",
      domainContext,
      evidence: retainedControls
        .map((control) => control.label)
        .filter((label): label is string => Boolean(label)),
      observedValue: state,
      originKey: `consent.options_control_prominence.${state}`,
      originType: "runtime_artifact",
      rawEvidence: {
        consentControlAssessmentContractVersion: assessment.artifactVersion,
        consentControlAssessmentSourceHash: assessment.provenance.sourceHash,
        consentControlAssessmentStatus: assessment.assessmentStatus,
        consentControlCoverageStatus: assessment.coverage.status,
        consentOptionsControlProminenceEvidence: true,
        consentOptionsControlProminenceState: state,
        consentSurfaceStatus: assessment.surface.status,
        firstLayerAcceptState: assessment.controls.accept.state,
        firstLayerOptionsState: assessment.controls.options.state,
        firstLayerRejectState: assessment.controls.reject.state,
        retainedConsentOptionsControls: retainedControls,
        runtimeEvidenceArtifacts
      },
      severity: state === "no_granular_controls_retained" ? "medium" : "low",
      signalKey: "privacy.consent_options_control_prominence",
      signalLabel: "Consent options control prominence",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Consent options control prominence"
    })
  ];
}

function buildConsentControlInventoryConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  if (
    !assessment ||
    assessment.document.identityStatus !== "matched" ||
    assessment.scan.noGo !== false
  ) {
    return [];
  }

  const inventoryComplete =
    assessment.assessmentStatus === "complete" &&
    assessment.coverage.status === "complete";
  const projectControlState = (key: "accept" | "reject" | "options") =>
    assessment.controls[key].state === "observed" || hasVerifiedConsentControlAbsence(assessment, key)
      ? assessment.controls[key].state : "unknown";
  const acceptState = projectControlState("accept");
  const rejectState = projectControlState("reject");
  const optionsState = projectControlState("options");

  const runtimeEvidenceArtifacts = uniqueStrings([
    ...assessment.surface.evidenceRefs,
    ...assessment.controls.accept.evidenceRefs,
    ...assessment.controls.reject.evidenceRefs,
    ...assessment.controls.options.evidenceRefs,
    "scan_runtime_artifacts.consent_control_assessment"
  ]).slice(0, 16);

  return [
    buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        inventoryComplete
          ? "A complete, same-document first-layer consent-control inventory retained factual Accept, Reject, and Options observation states."
          : "A same-document assessment retained each control state with its own inspection coverage; unresolved controls remain limited.",
      domainContext,
      evidence: runtimeEvidenceArtifacts,
      observedValue: [
        `accept:${acceptState}`,
        `reject:${rejectState}`,
        `options:${optionsState}`
      ].join("|"),
      originKey: inventoryComplete
        ? "consent.control_inventory.complete_first_layer"
        : "consent.control_inventory.partial_first_layer",
      originType: "runtime_artifact",
      rawEvidence: {
        consentControlAssessmentContractVersion: assessment.artifactVersion,
        consentControlAssessmentSourceHash: assessment.provenance.sourceHash,
        consentControlAssessmentStatus: assessment.assessmentStatus,
        consentControlCoverageStatus: assessment.coverage.status,
        consentControlBehavior: projectConsentControlBehavior(assessment),
        consentControlInventoryEvidence: true,
        consentControlInventoryComplete: inventoryComplete,
        consentSurfaceStatus: assessment.surface.status,
        firstLayerAcceptState: acceptState,
        firstLayerOptionsState: optionsState,
        firstLayerRejectState: rejectState,
        consentControlInspections: assessment.artifactVersion === "2.2"
          ? Object.fromEntries(Object.entries(assessment.controls).map(([key, control]) => [key, control.inspection])) : undefined,
        runtimeEvidenceArtifacts
      },
      severity: "low",
      signalKey: "privacy.consent_control_inventory",
      signalLabel: "Consent control inventory",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Consent control inventory"
    })
  ];
}

function buildCaliforniaCollectionReviewConcerns(runtimeArtifacts:Record<string,unknown>|null|undefined,domainContext?:ScanDomainContext) {
 const assessments=retainedPotentialRisk(runtimeArtifacts);
 const rows=assessments.flatMap(a=>a.rows.filter(r=>r.treatment==="potential_risk").map(r=>({...r,path:a.path,sourceSha256:a.sourceSha256})));
 const sent=assessments.find(a=>a.identifierTransmission)?.identifierTransmission;
 if(!rows.length&&!sent)return [];
 const refs=[...new Set(rows.flatMap(r=>[`choice-source:sha256:${r.sourceSha256}`,r.presenceBasis==="cookie_snapshot"?r.evidenceId:`request:${r.evidenceId}`]))];
 if (sent) refs.push(`choice-source:sha256:${sent.packetSha256}`,`request:${sent.requestId}`);
 const hasPresence=rows.some(r=>r.presenceBasis);
 const underGpc = rows.some(row => row.path === "gpc");
 const afterReject = Boolean(sent) || rows.some(row => row.path === "reject");
 let title = "Tracking identifiers sent after Reject";
 if (rows.length) {
   const visit = afterReject && underGpc ? "after Reject click and under GPC" : underGpc ? "under GPC" : "after Reject click";
   title = `Non-essential activity ${visit}`;
 }
 const signalCopy:Record<string,string>={google_npa:"non-personalized ads declared",processing_declarations_not_retained:"processing declarations unavailable",
  gpp_unresolved:"GPP interpretation unresolved",privacy_signal_invalid:"invalid privacy signal",privacy_signal_conflict:"conflicting privacy signals"};
 const groups=rows.filter((r,i)=>rows.findIndex(x=>x.entityId===r.entityId&&x.path===r.path)===i);
 const observations=groups.slice(0,16).map(r=>{
   const matched=rows.filter(x=>x.entityId===r.entityId&&x.path===r.path),first=Math.min(...matched.map(x=>x.msFromAnchor));
   const signals=[...new Set(matched.flatMap(x=>x.processingSignals))].map(s=>signalCopy[s]??s.replaceAll("_"," "));
   if (matched.some(row=>row.presenceBasis==="cookie_snapshot")) {
     const cookies=matched.filter(row=>row.presenceBasis==="cookie_snapshot").length;
     const requests = matched.length - cookies;
     const counts = [`${cookies} retained cookie snapshot observation${cookies===1?"":"s"}`];
     if (requests) counts.push(`${requests} request${requests===1?"":"s"}`);
     return `${r.entity} (${r.purpose}): ${counts.join(" and ")} ${r.path==="gpc"?"under GPC":"after the Reject click"}${signals.length ? `, ${signals.join(", ")}` : ""}`;
   }
   return `${r.entity} (${r.purpose}): ${matched.length} retained request${matched.length===1?"":"s"}, first at +${first} ms ${r.path==="gpc"?"from GPC visit start":"after the Reject click"}${signals.length?`; ${signals.join(", ")}`:""}`;
 });
 return [buildConcernFromSharedInput({categoryId:"privacy",domainContext,title,
  description:`${sent ? `After Reject, the browser sent the identifier from ${sent.cookieName} to ${sent.endpoint}. ` : ""}${observations.length ? observations.join("; ")+". " : ""}${hasPresence?"The sale/sharing purpose of this activity remains unresolved.":"Collection was observed; the sale/sharing purpose of these specific requests remains unresolved."} Review recipient purposes, effective settings, processing arrangements and privacy-choice enforcement. A cookie Reject click does not establish a California sale/sharing opt-out. These observations do not establish a legal violation.`,
  evidence:refs,observedValue:"observed",originKey:`privacy.${CA_POTENTIAL_RISK_FINDING}`,originType:"runtime_artifact",
  rawEvidence:{californiaGpcPotentialRiskAssessment:runtimeArtifacts?.californiaGpcPotentialRiskAssessment,
    californiaRejectPotentialRiskAssessment:runtimeArtifacts?.californiaRejectPotentialRiskAssessment,gpcResponseAssessment:runtimeArtifacts?.gpcResponseAssessment,
    postRefusalEvidenceProjection:runtimeArtifacts?.postRefusalEvidenceProjection,runtimeEvidenceArtifacts:refs},
  severity:"low",signalKey:`privacy.${CA_POTENTIAL_RISK_FINDING}`,signalLabel:title,signalSource:"runtime_artifact_signal",sourceType:"signal"})];
}

function buildCaliforniaPostRejectConcerns(runtimeArtifacts:Record<string,unknown>|null|undefined,domainContext?:ScanDomainContext) {
 const a=retainedCaliforniaPostReject(runtimeArtifacts);if(!a || a.status!=="qualified_collection")return [];
 const declared=a.requests.some(r=>r.reason==="qualified_collection"&&r.propertyEvidence);
 const title=declared?"Sale/sharing-related collection after Reject":"Advertising collection after Reject";
 const refs=[`post-refusal-packet:sha256:${a.sourcePacketSha256}`,...a.requests.filter(r=>r.reason==="qualified_collection").flatMap(r=>[`request:${r.requestId}`,...(r.propertyEvidence?[`policy-source:sha256:${r.propertyEvidence.sourceBundleSha256}`,`property-declaration:sha256:${r.propertyEvidence.declarationId}`]:[])])];
 return [buildConcernFromSharedInput({categoryId:"privacy",domainContext,title,
  description:`${declared?"Identified collection with property-specific sale/sharing or advertising-audience declarations, or independently qualifying advertising/identity collection":"Qualifying advertising or identity collection"} was observed after a cookie-tracking rejection: ${a.requests.filter(r=>r.reason==="qualified_collection").map(r=>`${r.entity} at +${r.msAfterClick} ms`).join("; ")}. This observation does not determine legal sale/sharing or recipient use.`,
  evidence:refs,observedValue:"observed",originKey:"privacy.california_post_reject_collection",originType:"runtime_artifact",
  rawEvidence:{californiaPostRejectAssessment:a,postRefusalEvidenceProjection:runtimeArtifacts?.postRefusalEvidenceProjection,runtimeEvidenceArtifacts:refs},
  severity:"low",signalKey:"privacy.california_post_reject_collection",signalLabel:title,signalSource:"runtime_artifact_signal",sourceType:"signal"})];
}

function buildGppPropagationConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined, domainContext?: ScanDomainContext) {
  const assessment=runtimeArtifacts?.gpcResponseAssessment ?? runtimeArtifacts?.gpc_response_assessment;
  const policy=deriveGppPropagationPolicy(assessment);
  if (!policy.rows.length) return [];
  const parsed=gpcResponseAssessmentSchema.parse(assessment);
  const refs=[parsed.comparison.gpcArtifact?.uri ?? "",...parsed.comparison.evidenceRefs].filter(Boolean).slice(0,32);
  const samples=policy.rows.map(row=>{
    const recipient=policy.recipients.find(r=>r.evidenceId===row.evidenceId);
    return `${recipient?.label ?? "Recipient"} at +${row.observedAtMs} ms: ${row.reason === "applicable_section_missing" ? "declared GPP section missing from the request payload" : "empty GPP fields after a usable same-document GPP state was observed"}`;
  });
  return [buildConcernFromSharedInput({categoryId:"privacy",domainContext,
    title:"GPP propagation inconsistency",description:`${samples.join("; ")}. This observation does not establish recipient processing or a legal violation.`,
    evidence:refs,observedValue:"observed",originKey:"privacy.gpp_propagation_inconsistency",originType:"runtime_artifact",
    rawEvidence:{gpcResponseAssessment:parsed,legalInterpretation:"not_assessed",scoreEffect:"none",runtimeEvidenceArtifacts:refs},
    severity:"low",signalKey:"privacy.gpp_propagation_inconsistency",signalLabel:"GPP propagation inconsistency",
    signalSource:"runtime_artifact_signal",sourceType:"signal"})];
}

function buildGpcRequestConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined, domainContext?: ScanDomainContext) {
  const findings = deriveGpcRequestFindings(runtimeArtifacts?.gpcResponseAssessment ?? runtimeArtifacts?.gpc_response_assessment);
  if (!findings) return [];
  const {assessment, evidence} = findings;
  const {requests} = assessment.observation;
  const label = (requestId: string) => requests.advertisingCollectionRecipients?.rows.find(r => r.evidenceId === requestId)?.label ??
    requests.collectionReview?.rows.find(r => r.evidenceId === requestId)?.label ?? "Recipient";
  const messages = {
    gpc_collection_after_recorded_opt_out: evidence.gpc_collection_after_recorded_opt_out.map(r => `${label(r.evidenceId)} (${r.evidenceId}) responded after a same-document CMP reading recorded an opt-out.`),
    gpc_outbound_gpp_opt_out_conflict: evidence.gpc_outbound_gpp_opt_out_conflict.map(({row,sectionId,fields}) => `${label(row.evidenceId)} (${row.evidenceId}) received GPP section ${sectionId} with the ${fields.join(" and ")} opt-out unset after the CMP recorded it.`),
    gpc_cross_recipient_identity_sync: evidence.gpc_cross_recipient_identity_sync.map(r => `${label(r.fromEvidenceId)} (${r.fromEvidenceId}) redirected to ${label(r.toEvidenceId)} (${r.toEvidenceId}) with a matched identifier.`),
  };
  const refs = [assessment.comparison.gpcArtifact?.uri ?? "", ...assessment.comparison.evidenceRefs].filter(Boolean).slice(0,32);
  return (Object.keys(messages) as GpcRequestFindingId[]).flatMap(id => messages[id].length ? [buildConcernFromSharedInput({
    categoryId:"privacy", domainContext, title:GPC_REQUEST_FINDINGS[id], description:messages[id].slice(0, 5).join(" "),
    evidence:refs, observedValue:"observed", originKey:`privacy.${id}`, originType:"runtime_artifact",
    rawEvidence:{gpcResponseAssessment:assessment, scoreEffect:"none", runtimeEvidenceArtifacts:refs},
    severity:"low", signalKey:`privacy.${id}`, signalLabel:GPC_REQUEST_FINDINGS[id], signalSource:"runtime_artifact_signal", sourceType:"signal",
  })] : []);
}

function buildGpcResponseConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext,
) {
  const parsed = gpcResponseAssessmentSchema.safeParse(
    runtimeArtifacts?.gpcResponseAssessment ?? runtimeArtifacts?.gpc_response_assessment,
  );
  if (!parsed.success) return [];
  const assessment = parsed.data;
  const title = assessment.status === "no_observable_response"
    ? "No observable GPC response"
    : "GPC response";
  const evidenceArtifacts = uniqueStrings([
    assessment.comparison.baselineArtifact?.uri ?? "",
    assessment.comparison.gpcArtifact?.uri ?? "",
    ...assessment.comparison.evidenceRefs,
    ...(assessment.contractVersion==="certscore.gpc-response-assessment.v3" && assessment.observation.requests.propertySaleSharingSource
      ? [`policy-source:sha256:${assessment.observation.requests.propertySaleSharingSource.sourceBundleSha256}`,...assessment.observation.requests.propertySaleSharingSource.declarations.map(d=>`property-declaration:sha256:${d.declarationId}`)] : []),
  ]).slice(0, 32);
  return [buildConcernFromSharedInput({
    categoryId: "privacy",
    description: assessment.contractVersion === "certscore.gpc-response-assessment.v3"
      ? `${gpcVendorFindingSummary(assessment)} ${describeGpcBoundedObservation(assessment.observation)} Paired activity comparison: ${assessment.status.replaceAll("_", " ")}.`
      : assessment.contractVersion === "certscore.gpc-response-assessment.v2"
      ? assessment.status === "responsive"
        ? "Less canonically classified tracking activity was observed within the matched passive GPC window, with verified signal delivery. This bounded comparison does not establish causation or legal compliance."
        : assessment.status === "no_observable_response"
          ? "Verified passive GPC delivery did not produce a qualifying activity reduction within the matched observation window. Unrelated cookie or CMP variation is not treated as a privacy response. This is not a legal conclusion."
          : "GPC delivery or comparison coverage could not be fully verified. Other verified scan evidence remains available; this GPC limitation is not a successful response or an observed gap."
      : assessment.status === "responsive"
      ? "The passive GPC condition produced observable baseline deltas in cookies, trackers, advertising or measurement activity, or consent/CMP behavior. This is an operational observation, not a legal conclusion."
      : assessment.status === "no_observable_response"
        ? "No observable baseline delta was retained under the otherwise equivalent passive GPC condition. This does not determine whether any law was satisfied."
        : "The paired passive baseline and GPC evidence was not sufficiently comparable to determine an observable response.",
    domainContext,
    evidence: evidenceArtifacts,
    observedValue: assessment.status,
    originKey: `privacy.gpc_response.${assessment.status}`,
    originType: "runtime_artifact",
    rawEvidence: {
      gpcResponseAssessment: assessment,
      gpcActivityComparison: readGpcActivityComparison(runtimeArtifacts?.gpcActivityComparison, assessment),
      gpcCmpStateComparison: readBoundGpcCmpStateComparison(runtimeArtifacts?.gpcCmpStateComparison, assessment),
      gpcResponseAssessmentContractVersion: assessment.contractVersion,
      gpcResponseStatus: assessment.status,
      gpcComparisonComparable: assessment.comparison.comparable,
      gpcEnabledProof: assessment.comparison.enabledProof,
      gpcBaselineDeltas: assessment.comparison.deltas,
      legalInterpretation: "not_assessed",
      runtimeEvidenceArtifacts: evidenceArtifacts,
      scoreEffect: "none",
    },
    severity: "low",
    signalKey: "privacy.gpc_response",
    signalLabel: title,
    signalSource: "runtime_artifact_signal",
    sourceType: "signal",
    title,
  })];
}

function buildConsentDismissWithoutRejectConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  if (
    !assessment ||
    !hasVerifiedConsentControlAbsence(assessment, "reject") ||
    assessment.document.identityStatus !== "matched" ||
    assessment.scan.noGo !== false ||
    assessment.surface.status !== "observed_actionable" ||
    assessment.controls.reject.state !== "not_observed" ||
    // A dismissible information notice is not, by itself, proof that the
    // visitor was offered optional processing requiring a refusal choice.
    assessment.controls.accept.state !== "observed"
  ) {
    return [];
  }

  const retainedDismissControls = assessment.evidence
    .filter((evidence) =>
      evidence.intent === "dismiss" &&
      evidence.layer === "first_layer" &&
      evidence.visible === true &&
      evidence.actionable === true
    )
    .slice(0, 8)
    .map((evidence) => ({
      artifactRefs: evidence.artifactRefs.slice(0, 8),
      evidenceId: evidence.evidenceId,
      label: evidence.label,
      observedAtMs: evidence.observedAtMs,
    }));
  if (retainedDismissControls.length === 0) {
    return [];
  }

  const runtimeEvidenceArtifacts = uniqueStrings([
    ...assessment.surface.evidenceRefs,
    ...retainedDismissControls.flatMap((control) => [control.evidenceId, ...control.artifactRefs]),
    "scan_runtime_artifacts.consent_control_assessment",
  ]).slice(0, 16);

  return [
    buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "A complete, same-document first-layer consent inventory retained a dismissal control but no reject, decline, necessary-only, or equivalent refusal control.",
      domainContext,
      evidence: retainedDismissControls
        .map((control) => control.label)
        .filter((label): label is string => Boolean(label)),
      observedValue: "dismiss_without_reject",
      originKey: "consent.dismiss_without_reject.complete_first_layer",
      originType: "runtime_artifact",
      rawEvidence: {
        consentControlAssessmentContractVersion: assessment.artifactVersion,
        consentControlAssessmentSourceHash: assessment.provenance.sourceHash,
        consentControlAssessmentStatus: assessment.assessmentStatus,
        consentControlCoverageStatus: assessment.coverage.status,
        consentRejectInspectionComplete: hasVerifiedConsentControlAbsence(assessment, "reject"),
        consentDismissWithoutRejectEvidence: true,
        consentSurfaceObserved: true,
        consentSurfaceDiagnostics: {
          consentSurfaceDecisionStates: ["consent_surface_observed", "reject_absent_first_layer"],
          preChoiceState: true,
          sameSurfaceCandidates: true,
          stableRenderedState: true,
          visibleInViewport: true,
        },
        consentUiPathEvidence: {
          firstLayerCookieConsentBannerObserved: true,
          gdprEprivacyConsentSurfaceObserved: "confirmed",
          layerInspected: "first_layer",
        },
        dismiss_without_reject: true,
        firstLayerAcceptState: assessment.controls.accept.state,
        firstLayerOptionsState: assessment.controls.options.state,
        firstLayerRejectState: assessment.controls.reject.state,
        retainedDismissControls,
        runtimeEvidenceArtifacts,
      },
      severity: "medium",
      signalKey: "privacy.dark_pattern_dismiss_without_reject",
      signalLabel: "Dismiss without reject",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Dismiss without reject",
    }),
  ];
}

function buildConsentPaidDeclinePathConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = getConsentControlAssessmentForConcern(runtimeArtifacts);
  if (!assessment) {
    return [];
  }

  const retainedControls = assessment.evidence
    .filter((evidence) =>
      (
        evidence.controlVariant === "reject_with_subscription" ||
        evidence.controlVariant === "reject_with_payment"
      ) &&
      evidence.layer === "first_layer" &&
      evidence.visible === true &&
      evidence.actionable === true
    )
    .slice(0, 8)
    .map((evidence) => ({
      artifactRefs: evidence.artifactRefs.slice(0, 8),
      evidenceId: evidence.evidenceId,
      label: evidence.label,
      layer: evidence.layer,
      controlVariant: evidence.controlVariant
    }));
  if (retainedControls.length === 0) {
    return [];
  }

  const paidDeclineState = retainedControls.some((control) =>
    control.controlVariant === "reject_with_subscription"
  )
    ? "reject_with_subscription"
    : "reject_with_payment";

  return [
    buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "A typed first-layer decline control was retained as a payment-conditioned variant rather than a free reject-all control.",
      domainContext,
      evidence: retainedControls
        .map((control) => control.label)
        .filter((label): label is string => Boolean(label)),
      observedValue: paidDeclineState,
      originKey: `consent.paid_decline_path.${paidDeclineState}`,
      originType: "runtime_artifact",
      rawEvidence: {
        consentControlAssessmentContractVersion: assessment.artifactVersion,
        consentControlAssessmentSourceHash: assessment.provenance.sourceHash,
        consentControlAssessmentStatus: assessment.assessmentStatus,
        consentControlCoverageStatus: assessment.coverage.status,
        consentRejectInspectionComplete: hasVerifiedConsentControlAbsence(assessment, "reject"),
        consentControlDocumentIdentityStatus: assessment.document.identityStatus,
        consentControlNoGo: assessment.scan.noGo,
        consentControlSurfaceStatus: assessment.surface.status,
        consentPaidDeclinePathEvidence: true,
        consentPaidDeclinePathState: paidDeclineState,
        freeRejectControlState: assessment.controls.reject.state,
        scoreEffect: "none",
        retainedConsentPaidDeclineControls: retainedControls,
        runtimeEvidenceArtifacts: uniqueStrings([
          ...retainedControls.flatMap((control) => control.artifactRefs),
          "scan_runtime_artifacts.consent_control_assessment"
        ])
      },
      severity: "medium",
      signalKey: "privacy.consent_paid_decline_path",
      signalLabel: "Paid decline path",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Paid alternative required to decline tracking"
    })
  ];
}

function buildPreConsentStorageAssessmentConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const assessment = buildPreConsentStorageAssessment({ runtimeArtifacts });
  const evidence = assessment.evidenceRows
    .slice(0, 12)
    .map((row) => `storage:${row.name}${row.domain ? `@${row.domain}` : ""}`);
  const runtimeEvidenceArtifacts = evidence.length > 0
    ? evidence
    : assessment.aggregateObservedCount !== null
      ? ["scan_runtime_artifacts.hybrid_runtime_evidence.storage_summary"]
      : [];

  if (
    assessment.status === "insufficient_evidence" &&
    runtimeEvidenceArtifacts.length === 0
  ) {
    return [];
  }

  return [
    buildConcernFromSharedInput({
      categoryId: "privacy",
      description:
        "Verified retained storage evidence was reconciled into one typed pre-consent storage assessment before concern policy and checklist projection.",
      domainContext,
      evidence,
      observedValue: assessment.status,
      originKey: `storage.preconsent_assessment.${assessment.status}`,
      originType: "runtime_artifact",
      rawEvidence: {
        preConsentStorageAssessment: assessment,
        preConsentStorageAssessmentEvidence: true,
        runtimeEvidenceArtifacts
      },
      severity: assessment.status === "classified_nonessential_observed"
        ? "medium"
        : "low",
      signalKey: "privacy.preconsent_storage_assessment",
      signalLabel: "Pre-consent storage assessment",
      signalSource: "runtime_artifact_signal",
      sourceType: "signal",
      title: "Pre-consent storage assessment"
    })
  ];
}

function buildRejectClickTrackingConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const scoring=retainedAfterRejectScoringAssessment(runtimeArtifacts);
  if (scoring && [AFTER_REJECT_SCORING_POLICY,C3_REJECT_PRESENCE_POLICY,VENDOR_COVERAGE_REJECT_PRESENCE_POLICY].some(version=>version===scoring.policyVersion) && scoring.deductionPoints>0 &&
    (scoring.cookieRefs?.length || scoring.requestIds.length)) {
    const narrative=afterRejectScoringNarrative(scoring)!;
    const refs=[`post-refusal-packet:sha256:${scoring.sourcePacketSha256}`,
      ...scoring.requestIds.map(id=>`request:${id}`),...(scoring.cookieRefs??[]).map(row=>`cookie:${row.name}@${row.hostname??""}`)];
    return [buildConcernFromSharedInput({categoryId:"enforcement_outcomes_after_user_choice",description:narrative.description,
      domainContext,evidence:refs,observedValue:`${scoring.cookieRefs?.length??0} non-essential cookie(s); ${scoring.requestIds.length} non-essential service request(s)`,
      originKey:REJECT_CLICK_TRACKING_SIGNAL,originType:"runtime_artifact",rawEvidence:{afterRejectScoringAssessment:scoring,
        runtimeEvidenceArtifacts:refs,storagePresenceDoesNotEstablishActiveUse:true},severity:"medium",signalKey:REJECT_CLICK_TRACKING_SIGNAL,
      signalLabel:narrative.title,signalSource:"runtime_artifact_signal",sourceType:"signal",title:narrative.title})];
  }
  const assessment = readRejectClickTrackingAssessment(runtimeArtifacts?.rejectClickTrackingAssessment);
  if (!assessment) return [];
  const retained = assessRejectClickTracking(runtimeArtifacts?.postRefusalEvidenceProjection);
  if (!retained || JSON.stringify(retained) !== JSON.stringify(assessment)) return [];
  const urls = assessment.requests.map((row) => row.url);
  return [buildConcernFromSharedInput({
    categoryId: "enforcement_outcomes_after_user_choice",
    description: REJECT_CLICK_TRACKING_COPY.description,
    domainContext,
    evidence: urls,
    observedValue: `${assessment.eligibleRequestCount} tracking request(s) observed after Reject`,
    originKey: REJECT_CLICK_TRACKING_SIGNAL,
    originType: "runtime_artifact",
    rawEvidence: {
      afterRejectScoringAssessment: retainedAfterRejectScoringAssessment(runtimeArtifacts),
      rejectClickTrackingAssessment: assessment,
      runtimeEvidenceArtifacts: [`post-refusal-packet:sha256:${assessment.sourcePacketSha256}`, ...urls],
      runtimeRequestUrls: urls,
      runtimeVendors: uniqueStrings(assessment.requests.map((row) => row.vendor)),
    },
    severity: "medium",
    signalKey: REJECT_CLICK_TRACKING_SIGNAL,
    signalLabel: REJECT_CLICK_TRACKING_COPY.label,
    signalSource: "runtime_artifact_signal",
    sourceType: "signal",
    title: REJECT_CLICK_TRACKING_COPY.label,
  })];
}

function buildPostRefusalObservationConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const projection = getRuntimeRecord(runtimeArtifacts, [
    "postRefusalEvidenceProjection",
    "post_refusal_evidence_projection"
  ]);
  if (
    !projection ||
    getRuntimeBoolean(projection, ["productionProjectable"]) !== true ||
    getRuntimeBoolean(projection, ["refusalExercised"]) !== true ||
    getRuntimeString(projection, ["registrationStatus"]) !== "confirmed"
  ) {
    return [];
  }

  const activityRows = getRuntimeObjectArray(projection, ["postRefusalActivity"]);
  const persistedStorageRows = getRuntimeObjectArray(projection, ["preConsentStorageNotCleared"]);
  const contradictionObserved = getRuntimeBoolean(projection, ["contradictionObserved"]) === true;
  const packetSha256 = getRuntimeString(projection, ["packetSha256"]);
  const runtimeRequestUrls = activityRows.flatMap((row) => {
    const url = getStringValue(row.url);
    return url ? [url] : [];
  });
  const runtimeVendors = uniqueStrings([
    ...activityRows.map((row) => getStringValue(row.vendor)),
    ...persistedStorageRows.map((row) => getStringValue(row.vendor))
  ]);
  const scoringAssessment = retainedAfterRejectScoringAssessment(runtimeArtifacts);
  const presenceProjected=scoringAssessment && [AFTER_REJECT_SCORING_POLICY,C3_REJECT_PRESENCE_POLICY,VENDOR_COVERAGE_REJECT_PRESENCE_POLICY].some(version=>version===scoringAssessment.policyVersion) && scoringAssessment.deductionPoints>0 &&
    (!!scoringAssessment.cookieRefs?.length || scoringAssessment.requestIds.length>0);
  const narrative = afterRejectScoringNarrative(scoringAssessment);
  const commonEvidence = {
    afterRejectScoringAssessment: scoringAssessment,
    directPostRefusalRuntimeEvidence: activityRows.length > 0 || contradictionObserved,
    exactUnchangedStoragePersistenceEvidence:
      persistedStorageRows.length > 0 &&
      persistedStorageRows.every((row) =>
        row.exactIdentityVerified === true && row.sameValueHashVerified === true
      ),
    postRefusalPacketSha256: packetSha256,
    postRefusalProductionProjectable: true,
    refusalExercised: true,
    refusalRegistrationStatus: "confirmed",
    runtimeEvidenceArtifacts: [
      ...(packetSha256 ? [`post-refusal-packet:sha256:${packetSha256}`] : []),
      ...runtimeRequestUrls,
      ...persistedStorageRows.slice(0, 8).map((row) =>
        `storage:${getStringValue(row.name) ?? "unknown"}`
      )
    ],
    runtimeRequestUrls,
    runtimeVendors
  };

  return [
    ...(activityRows.length > 0 && !presenceProjected
      ? [buildConcernFromSharedInput({
          categoryId: "enforcement_outcomes_after_user_choice",
          description: narrative?.description ??
            "A confirmed reject action was followed by classified non-essential network or storage-write activity in the retained post-refusal window.",
          domainContext,
          evidence: runtimeRequestUrls,
          observedValue: `${activityRows.length} post-refusal non-essential event(s)`,
          originKey: "privacy.post_refusal_non_essential_activity",
          originType: "runtime_artifact",
          rawEvidence: {
            ...commonEvidence,
            postRefusalNonEssentialActivity: activityRows,
            post_refusal_non_essential_activity: activityRows
          },
          severity: scoringAssessment?.deductionPoints === 0 ? "low" : scoringAssessment?.deductionPoints === 5 ? "medium" : "high",
          signalKey: "privacy.post_refusal_non_essential_activity",
          signalLabel: "Non-essential activity after refusal",
          signalSource: "runtime_artifact_signal",
          sourceType: "signal",
          title: narrative?.title ?? "Non-essential activity continued after refusal"
        })]
      : []),
    ...(persistedStorageRows.length > 0 && !presenceProjected
      ? [buildConcernFromSharedInput({
          categoryId: "enforcement_outcomes_after_user_choice",
          description:
            "The exact same classified non-essential storage value was present before the reject action and in the settled snapshot after confirmed refusal. Stored presence alone does not establish active post-refusal use.",
          domainContext,
          evidence: persistedStorageRows.slice(0, 12).map((row) =>
            `storage:${getStringValue(row.name) ?? "unknown"}`
          ),
          observedValue: `${persistedStorageRows.length} non-essential storage item(s) persisted`,
          originKey: "privacy.pre_consent_storage_not_cleared",
          originType: "runtime_artifact",
          rawEvidence: {
            ...commonEvidence,
            preConsentStorageNotCleared: persistedStorageRows,
            pre_consent_storage_not_cleared: persistedStorageRows,
            scoreEffect: "none",
            storagePresenceDoesNotEstablishActiveUse: true
          },
          severity: "low",
          signalKey: "privacy.pre_consent_storage_not_cleared",
          signalLabel: "Same non-essential identifier remained stored after refusal",
          signalSource: "runtime_artifact_signal",
          sourceType: "signal",
          title: "Same non-essential identifier remained stored after refusal"
        })]
      : []),
    ...(contradictionObserved
      ? [buildConcernFromSharedInput({
          categoryId: "enforcement_outcomes_after_user_choice",
          description:
            "The retained post-refusal TCF state encoded one or more purpose grants after a separately confirmed reject action.",
          domainContext,
          evidence: packetSha256 ? [`post-refusal-packet:sha256:${packetSha256}`] : [],
          observedValue: "refusal signal contradicted confirmed action",
          originKey: "privacy.refusal_signal_contradicts_action",
          originType: "runtime_artifact",
          rawEvidence: {
            ...commonEvidence,
            refusalSignalContradictsAction: true,
            refusal_signal_contradicts_action: true
          },
          severity: "high",
          signalKey: "privacy.refusal_signal_contradicts_action",
          signalLabel: "Refusal signal contradicted action",
          signalSource: "runtime_artifact_signal",
          sourceType: "signal",
          title: "Consent signal contradicted the confirmed refusal"
        })]
      : [])
  ];
}

function postActionActivityIdentity(row: Record<string, unknown>) {
  const activityType = getStringValue(row.activityType);
  const category = getStringValue(row.category) ?? "unknown";
  const hostname = getStringValue(row.hostname) ?? "";
  const vendor = getStringValue(row.vendor) ?? "";
  if (activityType === "network_request") {
    const url = getStringValue(row.url);
    return url ? `request:${url}|${hostname}|${vendor}|${category}` : null;
  }
  if (activityType === "storage_write") {
    const storageType = getStringValue(row.storageType);
    const storageIdentityHash = getStringValue(row.storageIdentityHash);
    return storageType && storageIdentityHash
      ? `storage:${storageType}|${storageIdentityHash}|${hostname}|${vendor}|${category}`
      : null;
  }
  return null;
}

function buildPostAcceptObservationConcerns(
  runtimeArtifacts: Record<string, unknown> | null | undefined,
  domainContext?: ScanDomainContext
) {
  const projection = getRuntimeRecord(runtimeArtifacts, [
    "postAcceptEvidenceProjection",
    "post_accept_evidence_projection"
  ]);
  if (
    !projection ||
    getRuntimeBoolean(projection, ["productionProjectable"]) !== true ||
    getRuntimeBoolean(projection, ["acceptanceExercised"]) !== true ||
    getRuntimeString(projection, ["registrationStatus"]) !== "confirmed"
  ) {
    return [];
  }

  const activityRows = getRuntimeObjectArray(projection, ["postAcceptActivity"]);
  const contradictionObserved = getRuntimeBoolean(projection, ["contradictionObserved"]) === true;
  const packetSha256 = getRuntimeString(projection, ["packetSha256"]);
  const requestUrls = activityRows.flatMap((row) => {
    const url = getStringValue(row.url);
    return url ? [url] : [];
  });
  const commonEvidence = {
    acceptanceExercised: true,
    acceptanceRegistrationStatus: "confirmed",
    postAcceptPacketSha256: packetSha256,
    postAcceptProductionProjectable: true,
    runtimeEvidenceArtifacts: [
      ...(packetSha256 ? [`post-accept-packet:sha256:${packetSha256}`] : []),
      ...requestUrls,
    ],
    runtimeRequestUrls: requestUrls,
    scoreEffect: "none",
  };

  const rejectProjection = getRuntimeRecord(runtimeArtifacts, [
    "postRefusalEvidenceProjection",
    "post_refusal_evidence_projection"
  ]);
  const rejectRows = rejectProjection &&
    getRuntimeBoolean(rejectProjection, ["productionProjectable"]) === true &&
    getRuntimeBoolean(rejectProjection, ["refusalExercised"]) === true &&
    getRuntimeString(rejectProjection, ["registrationStatus"]) === "confirmed"
    ? getRuntimeObjectArray(rejectProjection, ["postRefusalActivity"])
    : [];
  const rejectIdentities = new Set(rejectRows.flatMap((row) => {
    const identity = postActionActivityIdentity(row);
    return identity ? [identity] : [];
  }));
  const sharedActivityRows = activityRows.filter((row) => {
    const identity = postActionActivityIdentity(row);
    return identity !== null && rejectIdentities.has(identity);
  });
  const sharedRequestUrls = uniqueStrings(sharedActivityRows.map((row) => getStringValue(row.url)));
  const rejectPacketSha256 = getRuntimeString(rejectProjection, ["packetSha256"]);
  const sharedEvidenceArtifacts = [
    ...(packetSha256 ? [`post-accept-packet:sha256:${packetSha256}`] : []),
    ...(rejectPacketSha256 ? [`post-refusal-packet:sha256:${rejectPacketSha256}`] : []),
    ...sharedRequestUrls,
  ];

  return [
    ...(activityRows.length > 0
      ? [buildConcernFromSharedInput({
          categoryId: "enforcement_outcomes_after_user_choice",
          description:
            "A confirmed Accept action was followed by classified non-essential activity in the retained post-accept window. This is an informational behavior record and does not affect score.",
          domainContext,
          evidence: requestUrls,
          observedValue: `${activityRows.length} post-accept non-essential event(s)`,
          originKey: "privacy.post_accept_consent_dependent_activity",
          originType: "runtime_artifact",
          rawEvidence: {
            ...commonEvidence,
            postAcceptConsentDependentActivity: activityRows,
            post_accept_consent_dependent_activity: activityRows,
          },
          severity: "low",
          signalKey: "privacy.post_accept_consent_dependent_activity",
          signalLabel: "Consent-dependent activity after acceptance",
          signalSource: "runtime_artifact_signal",
          sourceType: "signal",
          title: "Consent-dependent activity observed after acceptance"
        })]
      : []),
    ...(sharedActivityRows.length > 0
      ? [buildConcernFromSharedInput({
          categoryId: "enforcement_outcomes_after_user_choice",
          description:
            "Some sanitized request identities or exact storage identities appeared after both confirmed choices. This is partial overlap, not equivalent outcomes: observation windows can differ and request query values are redacted. It corroborates review without adding a second score effect.",
          domainContext,
          evidence: sharedEvidenceArtifacts,
          observedValue: `${sharedActivityRows.length} shared retained activity identity match(es)`,
          originKey: "privacy.accept_reject_outcomes_indistinguishable",
          originType: "runtime_artifact",
          rawEvidence: {
            ...commonEvidence,
            postRefusalPacketSha256: rejectPacketSha256,
            runtimeEvidenceArtifacts: sharedEvidenceArtifacts,
            runtimeRequestUrls: sharedRequestUrls,
            acceptRejectOutcomeMatches: sharedActivityRows,
            accept_reject_shared_observed_activity: true,
            corroboratesPostRefusalFinding: true,
          },
          severity: "low",
          signalKey: "privacy.accept_reject_outcomes_indistinguishable",
          signalLabel: "Shared observed activity after Accept and Reject",
          signalSource: "runtime_artifact_signal",
          sourceType: "signal",
          title: "Shared observed activity after Accept and Reject"
        })]
      : []),
    ...(contradictionObserved
      ? [buildConcernFromSharedInput({
          categoryId: "enforcement_outcomes_after_user_choice",
          description:
            "The visitor clicked Accept, but the consent record saved afterward still showed the relevant optional purposes as denied.",
          domainContext,
          evidence: packetSha256 ? [`post-accept-packet:sha256:${packetSha256}`] : [],
          observedValue: "acceptance signal contradicted confirmed action",
          originKey: "privacy.acceptance_signal_contradicts_action",
          originType: "runtime_artifact",
          rawEvidence: {
            ...commonEvidence,
            acceptanceSignalContradictsAction: true,
            acceptance_signal_contradicts_action: true,
          },
          severity: "low",
          signalKey: "privacy.acceptance_signal_contradicts_action",
          signalLabel: "Saved consent did not match Accept",
          signalSource: "runtime_artifact_signal",
          sourceType: "signal",
          title: "Saved consent did not match the confirmed Accept choice"
        })]
      : [])
  ];
}

function getGdprTransparencyConcernState(concern: NormalizedConcern) {
  const rawEvidence = concern.evidenceBundle.rawEvidence;
  const value = rawEvidence?.gdprTransparencyArticle13ConcernState ??
    rawEvidence?.gdpr_transparency_article13_concern_state;
  return typeof value === "string" ? value : null;
}

function getGdprTransparencyConcernDocumentIds(concern: NormalizedConcern) {
  const rawEvidence = concern.evidenceBundle.rawEvidence;
  const values = [
    rawEvidence?.sourceDocumentIds,
    rawEvidence?.source_document_ids,
    rawEvidence?.policyDocumentIds,
    rawEvidence?.policy_document_ids,
  ];
  return new Set(values.flatMap((value) =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string" && item.length > 0)
      : [],
  ));
}

function concernsReferenceSameRetainedPolicy(
  left: NormalizedConcern,
  right: NormalizedConcern,
) {
  const leftDocumentIds = getGdprTransparencyConcernDocumentIds(left);
  const rightDocumentIds = getGdprTransparencyConcernDocumentIds(right);
  if ([...leftDocumentIds].some((id) => rightDocumentIds.has(id))) {
    return true;
  }
  const leftHashes = new Set(getRuntimeStringArray(
    left.evidenceBundle.rawEvidence,
    ["policyDocumentSha256", "policy_document_sha256"],
  ));
  const rightHashes = new Set(getRuntimeStringArray(
    right.evidenceBundle.rawEvidence,
    ["policyDocumentSha256", "policy_document_sha256"],
  ));
  return [...leftHashes].some((hash) => rightHashes.has(hash));
}

/**
 * Produces one canonical GDPR Transparency concern per topic while retaining
 * superseded evidence inside that concern. A direct observed passage wins only
 * when it is bound to the same retained policy as the sufficient-coverage
 * absence assessment. Cross-document conflicts fail closed to Not confirmed.
 */
function resolveGdprTransparencyConcernConflicts(concerns: NormalizedConcern[]) {
  const article13Concerns = concerns.filter((concern) =>
    concern.originKey.startsWith("gdpr_transparency.article13.")
  );
  const replacements = new Map<NormalizedConcern, NormalizedConcern | null>();

  for (const observed of article13Concerns.filter((concern) =>
    getGdprTransparencyConcernState(concern) === "sufficient" &&
    concern.regulatoryChecklistEligibility === "observed"
  )) {
    const absences = article13Concerns.filter((concern) =>
      concern.originKey === observed.originKey &&
      getGdprTransparencyConcernState(concern) === "no_match_found"
    );
    if (absences.length === 0) continue;

    const comparableAbsences = absences.filter((absence) =>
      concernsReferenceSameRetainedPolicy(observed, absence)
    );
    if (comparableAbsences.length === absences.length) {
      const supersededAssessments = comparableAbsences.flatMap((absence) => {
        const assessment = absence.evidenceBundle.rawEvidence?.article13CoverageAssessment ??
          absence.evidenceBundle.rawEvidence?.article13_coverage_assessment;
        return assessment && typeof assessment === "object" ? [assessment] : [];
      });
      replacements.set(observed, {
        ...observed,
        evidenceBundle: {
          ...observed.evidenceBundle,
          rawEvidence: {
            ...(observed.evidenceBundle.rawEvidence ?? {}),
            supersededArticle13CoverageAssessments: supersededAssessments,
          },
        },
      });
      for (const absence of comparableAbsences) replacements.set(absence, null);
      continue;
    }

    const conflictEvidence = absences.map((absence) =>
      absence.evidenceBundle.rawEvidence?.article13CoverageAssessment ??
      absence.evidenceBundle.rawEvidence?.article13_coverage_assessment ??
      absence.evidenceBundle.rawEvidence
    );
    replacements.set(observed, {
      ...observed,
      allowedNarrativeTier: "weak",
      externalSurfacingEligibility: "audit_only",
      observedValue: "ambiguous",
      promotionEligibility: "internal_only",
      regulatoryChecklistEligibility: "none",
      evidenceBundle: {
        ...observed.evidenceBundle,
        rawEvidence: {
          ...(observed.evidenceBundle.rawEvidence ?? {}),
          gdprTransparencyArticle13ConcernState: "ambiguous",
          retainedConflictingArticle13Assessments: conflictEvidence,
        },
      },
    });
    for (const absence of absences) replacements.set(absence, null);
  }

  return concerns.flatMap((concern) => {
    const replacement = replacements.get(concern);
    return replacement === null ? [] : [replacement ?? concern];
  });
}


function buildAccessibilityAuditConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const projections=[readAccessibilityAudit(runtimeArtifacts?.accessibilityAudit),readPreferenceAccessibilityAudit(runtimeArtifacts?.preferenceAccessibilityAudit)].filter((p):p is NonNullable<typeof p>=>Boolean(p));
  return projections.flatMap(projection=>{
  const scopeKey=projection.observation.scope === "opened_preference_panel"?"preferences":"runtime";
  const grouped = new Map<string, ReturnType<typeof accessibilityExamples>>();
  for (const example of accessibilityExamples(projection.observation)) {
    const id = getAccessibilityFindingIdForRuleCode(example.ruleCode);
    if (!id) continue;
    grouped.set(id, [...(grouped.get(id) ?? []), example]);
  }
  return [...grouped].map(([id, examples]) => {
    const title = getReportUnifiedFinding(id)?.label ?? "Automated accessibility issue";
    const description = describeAccessibilityEvidence(id, examples) ?? "Automated accessibility checks found failures on the tested page.";
    return buildConcernFromSharedInput({
      categoryId: "accessibility", originType: "runtime_artifact", originKey: `accessibility.audit.${id}${scopeKey==="preferences"?".preferences":""}`,
      title, description, observedValue: description, severity: examples.some(example => example.severity === "high") ? "high" : "medium",
      sourceType: "signal", signalSource: "runtime_artifact_signal", signalKey: `accessibility.audit.${id}${scopeKey==="preferences"?".preferences":""}`, signalLabel: title,
      evidence: [projection.observation.documentUrl],
      rawEvidence: { unifiedFindingId: id, findingSubtype: id, accessibilityAuditProvenance: {
        contractVersion: projection.contractVersion, verificationStatus: projection.verificationStatus,
        sourceHash: projection.sourceHash, evidenceRef: projection.evidenceRef,
        scope:projection.observation.scope, sourceLane:projection.observation.sourceLane,
        engine: projection.observation.engine, engineVersion: projection.observation.engineVersion,
        scanId: projection.observation.scanId, documentUrl: projection.observation.documentUrl,
        documentToken: projection.observation.documentToken, status: projection.observation.status,
        evaluatedRules: examples.map(example => example.ruleCode),
      }, accessibilityRuleExamples: examples,
        ...(["text_alternative_accessibility_issue", "semantic_labeling_accessibility_issue"].includes(id) ? {
          accessibilityImageLinkExamples: accessibilityExamples(projection.observation).filter(example => ["image-alt", "link-name"].includes(example.ruleCode)),
        } : {}),
        pageUrl: projection.observation.documentUrl, runtimeEvidenceArtifacts: [projection.evidenceRef] },
    });
  });
  });
}

function buildFormDestinationConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const result = formDestinationProjectionSchema.safeParse(runtimeArtifacts?.formDestinations);
  if (!result.success || !qualifiesFormDestinationReview(result.data)) return [];
  const projection = result.data, copy = formDestinationCopy(projection);
  return [buildConcernFromSharedInput({
    categoryId: "privacy", originType: "runtime_artifact", originKey: FORM_DESTINATION_SIGNAL,
    title: copy.title, description: copy.description, observedValue: copy.description,
    severity: copy.severity, sourceType: "signal", signalSource: "runtime_artifact_signal",
    signalKey: FORM_DESTINATION_SIGNAL, signalLabel: copy.title, evidence: [projection.trace.events[0]!.documentUrl],
    rawEvidence: { formDestinations: projection, unifiedFindingId: FORM_DESTINATION_FINDING_ID, pageUrl: projection.trace.events[0]!.documentUrl },
  })];
}

function buildPrivacyChoicePresenceConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const assessment = runtimeArtifacts?.consentControlAssessment;
  const presence = readSaleSharingLinkPresence(assessment);
  if (!presence) return [];
  const description = `Observed: ${presence.links.map(link => `“${link.label}”`).join("; ")}.`;
  return [buildConcernFromSharedInput({categoryId:"privacy",originType:"runtime_artifact",originKey:PRIVACY_CHOICE_PRESENCE_SIGNAL,
    title:presence.title,description,observedValue:description,severity:"low",sourceType:"signal",
    signalSource:"runtime_artifact_signal",signalKey:PRIVACY_CHOICE_PRESENCE_SIGNAL,signalLabel:presence.title,
    evidence:[presence.review.documentUrl],rawEvidence:{consentControlAssessment:assessment,
      unifiedFindingId:"targeted_advertising_choices_present",pageUrl:presence.review.documentUrl,
      runtimeEvidenceArtifacts:presence.links.map(link=>link.evidenceRef)}})];
}

function buildCaliforniaPrivacyReviewConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const assessment = runtimeArtifacts?.consentControlAssessment;
  const projection = readCaliforniaPrivacyReviewFromConsent(assessment);
  if (!projection) return [];
  return californiaPrivacyReviewFindingIds(projection).map(id => {
    const copy = californiaPrivacyReviewCopy(id, projection);
    const policyUrl = id === CALIFORNIA_POLICY_DATE_FINDING && projection.contractVersion === "certscore.california-privacy-review.v10"
      ? projection.policyDateAssessment?.document?.url : undefined;
    const registration = id === CALIFORNIA_AGENT_REGISTRATION_ID && projection.contractVersion === "certscore.california-privacy-review.v10"
      ? projection.agentRegistrationAssessment : undefined;
    return buildConcernFromSharedInput({categoryId: "privacy", originType: "runtime_artifact", originKey: `${CALIFORNIA_PRIVACY_REVIEW_SIGNAL}.${id}`,
      ...(registration ? {consentControlAssessment: assessment} : {}),
      californiaRuntimeGpcAssessment:runtimeArtifacts?.gpcResponseAssessment ?? runtimeArtifacts?.gpc_response_assessment,
      title: copy.title, description: copy.description, observedValue: copy.description, severity: id==="california_privacy_choice_not_observed" && projection.contractVersion==="certscore.california-privacy-review.v10" &&
        projection.disclosureChoiceAssessment?.policyVersion===CALIFORNIA_COMBINED_OPT_OUT_POLICY && projection.disclosureChoiceAssessment.optOutRisk?.status==="gpc_contradiction" ? "high"
        : [CALIFORNIA_POLICY_DATE_FINDING,BROAD_OPT_OUT_FINDING_ID,POLICY_CHOICE_METHOD_FINDING_ID,FRICTIONLESS_GPC_FINDING_ID,OPT_OUT_SIGNAL_FINDING_ID,OPT_OUT_ABSENCE_FINDING_ID].includes(id) ? "low" : "medium",
      sourceType: "signal", signalSource: "runtime_artifact_signal", signalKey: `${CALIFORNIA_PRIVACY_REVIEW_SIGNAL}.${id}`, signalLabel: copy.title,
      evidence: [policyUrl ?? projection.documentUrl], rawEvidence: registration
        ? {agentRegistrationProjection: {assessment: registration, documentUrl: projection.documentUrl}, unifiedFindingId: id, pageUrl: projection.documentUrl}
        : {consentControlAssessment: assessment, californiaPrivacyReview: projection, gpcResponseAssessment:runtimeArtifacts?.gpcResponseAssessment ?? runtimeArtifacts?.gpc_response_assessment, unifiedFindingId: id, pageUrl: projection.documentUrl}});
  });
}

function buildCmsSecurityConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const result = cmsSecurityProjectionSchema.safeParse(runtimeArtifacts?.cmsSecurity);
  if (!result.success || !result.data.assessment.matches.length) return [];
  const projection = result.data, copy = cmsSecurityCopy(projection);
  return [buildConcernFromSharedInput({
    categoryId: "site_integrity", originType: "runtime_artifact", originKey: CMS_SECURITY_SIGNAL,
    title: copy.title, description: copy.description, observedValue: copy.description,
    severity: copy.severity, sourceType: "signal", signalSource: "runtime_artifact_signal",
    signalKey: CMS_SECURITY_SIGNAL, signalLabel: copy.title, evidence: [projection.documentUrl],
    rawEvidence: { cmsSecurity: projection, unifiedFindingId: CMS_SECURITY_FINDING_ID, pageUrl: projection.documentUrl },
  })];
}

function buildSiteIntegrityConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const result = siteIntegrityProjectionSchema.safeParse(runtimeArtifacts?.siteIntegrity);
  if (!result.success) return [];
  const projection = result.data;
  return [buildConcernFromSharedInput({
    categoryId: "site_integrity", originType: "runtime_artifact", originKey: SITE_INTEGRITY_SIGNAL,
    title: SITE_INTEGRITY_COPY.title, description: SITE_INTEGRITY_COPY.description,
    observedValue: `${projection.observation.links.length} retained concealed outbound links`,
    severity: SITE_INTEGRITY_SEVERITY, sourceType: "signal", signalSource: "runtime_artifact_signal",
    signalKey: SITE_INTEGRITY_SIGNAL, signalLabel: SITE_INTEGRITY_COPY.title,
    evidence: [projection.observation.documentUrl],
    rawEvidence: { siteIntegrity: projection, siteIntegrityPolicyVersion: runtimeArtifacts?.siteIntegrityPolicyVersion === LEGACY_SITE_INTEGRITY_POLICY_VERSION
      ? LEGACY_SITE_INTEGRITY_POLICY_VERSION : SITE_INTEGRITY_POLICY_VERSION,
      unifiedFindingId: SITE_INTEGRITY_FINDING_ID, pageUrl: projection.observation.documentUrl,
      runtimeEvidenceArtifacts: [projection.evidenceRef, ...projection.observation.links.map(link => link.evidenceRef)] },
  })];
}

function buildCaliforniaTransportConcerns(runtimeArtifacts: Record<string, unknown> | null | undefined) {
  const parsed = californiaTransportProjectionSchema.safeParse(runtimeArtifacts?.californiaTransportSecurity);
  if (!parsed.success) return [];
  const projection = parsed.data;
  return [buildConcernFromSharedInput({
    categoryId: "privacy", originType: "runtime_artifact", originKey: CALIFORNIA_TRANSPORT_SIGNAL,
    title: CALIFORNIA_TRANSPORT_TITLE, description: CALIFORNIA_TRANSPORT_SUMMARY, observedValue: "verified_personal_data_form_transport",
    severity: "high", sourceType: "signal", signalSource: "runtime_artifact_signal", signalKey: CALIFORNIA_TRANSPORT_SIGNAL,
    signalLabel: CALIFORNIA_TRANSPORT_TITLE, evidence: [projection.documentUrl],
    rawEvidence: { californiaTransportSecurity: projection, unifiedFindingId: CALIFORNIA_TRANSPORT_FINDING_ID, pageUrl: projection.documentUrl },
  })];
}

function buildGdprNarrowConcerns(runtime: Record<string, unknown> | null | undefined) {
  const assessment = readBoundGdprNarrow(runtime);
  if (!assessment) return [];
  return assessment.issues.filter(issue => isActiveGdprNarrowKind(issue.kind)).map(issue => buildConcernFromSharedInput({
    categoryId: "privacy", originType: "runtime_artifact", originKey: `${GDPR_NARROW_SIGNAL}.${issue.kind}`,
    title: GDPR_NARROW_RULES[issue.kind].title, description: gdprNarrowSummary(issue),
    observedValue: "supported_narrow_review", severity: GDPR_NARROW_RULES[issue.kind].consent ? "high" : "medium",
    sourceType: "signal", signalSource: "runtime_artifact_signal", signalKey: `${GDPR_NARROW_SIGNAL}.${issue.kind}`,
    signalLabel: GDPR_NARROW_RULES[issue.kind].title, evidence: [issue.sourceUrl],
    rawEvidence: { unifiedFindingId: gdprNarrowFindingId(issue.kind), gdprNarrowPosture: assessment,
      gdprNarrowPostureSource: runtime?.gdprNarrowPostureSource, gdprNarrowKind: issue.kind,
      sourceUrl: issue.sourceUrl, sourceUrls: [issue.sourceUrl], runtimeEvidenceArtifacts: [issue.evidenceRef],
      ...(GDPR_NARROW_RULES[issue.kind].consent ? {} : { policyIsPrimarySource: true, pageType: "privacy_policy" }) },
  }));
}

export function buildNormalizedConcerns(input: {
  domainContext?: ScanDomainContext;
  reviewFindingCandidates: ReviewFindingCandidateInput[];
  runtimeArtifacts?: Record<string, unknown> | null;
  validationFindings: Array<ScanValidationFinding | Record<string, unknown>>;
}) {
  const hybrid = getRuntimeRecord(input.runtimeArtifacts, ["hybridRuntimeEvidence", "hybrid_runtime_evidence"]);
  const consentControlAssessment = [
    input.runtimeArtifacts?.consentControlAssessment,
    input.runtimeArtifacts?.consent_control_assessment,
    hybrid?.consentControlAssessment,
    hybrid?.consent_control_assessment,
  ].find((assessment) => assessment !== undefined);
  const concerns = [
    ...buildGdprNarrowConcerns(input.runtimeArtifacts),
    ...input.reviewFindingCandidates.map((candidate) =>
      normalizeConcernFromReviewFindingCandidate(candidate, input.domainContext, consentControlAssessment)
    ),
    ...input.validationFindings.flatMap((finding) => {
      const normalizedFinding = normalizeScanValidationFinding(finding);
      return normalizedFinding ? [normalizeConcernFromValidationFinding(normalizedFinding, input.domainContext, consentControlAssessment)] : [];
    }),
    ...buildSiteIntegrityConcerns(input.runtimeArtifacts),
    ...buildCaliforniaTransportConcerns(input.runtimeArtifacts),
    ...buildAccessibilityAuditConcerns(input.runtimeArtifacts),
    ...buildFormDestinationConcerns(input.runtimeArtifacts),
    ...buildCmsSecurityConcerns(input.runtimeArtifacts),
    ...buildPrivacyChoicePresenceConcerns(input.runtimeArtifacts),
    ...buildCaliforniaPrivacyReviewConcerns(input.runtimeArtifacts),
    ...buildScanNoGoAssessmentConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildRuntimeCoverageLimitationConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildCollectionSurfaceAssessmentConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentSurfaceAssessmentConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentNoSurfaceConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentControlInventoryConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildGpcResponseConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildGppPropagationConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildGpcRequestConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildCaliforniaPostRejectConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildCaliforniaCollectionReviewConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentDismissWithoutRejectConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentOptionsControlProminenceConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentVisualProminenceConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildCmpAuditConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildConsentPaidDeclinePathConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildPreConsentStorageAssessmentConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildPostRefusalObservationConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildRejectClickTrackingConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildPostAcceptObservationConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildCmpLoadOrderConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildRtbCookieSyncConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildGdprTransparencyArticle13Concerns(input.runtimeArtifacts, input.domainContext),
    ...buildGdprTransparencyArticle13AbsenceConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildGdprTransparencyModelReviewConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildGdprTransparencyLegalFrameworkValidityConcerns(input.runtimeArtifacts, input.domainContext),
    ...buildPolicyRuntimeContradictionConcerns(input.runtimeArtifacts, input.domainContext)
  ];

  const resolvedConcerns = resolveGdprTransparencyConcernConflicts(concerns);

  return [
    ...resolvedConcerns,
    ...buildCrossBorderTransferDisclosureGapCompanions(resolvedConcerns, input.domainContext)
  ].flatMap(expandFinancialCompanionConcerns);
}

function isPolicyBehaviorMissingBridgeReviewConcern(concern: NormalizedConcern) {
  if (
    concern.suggestedUnifiedFindingId !== "policy_behavior_conflict" ||
    concern.promotionEligibility !== "internal_only" ||
    concern.externalSurfacingEligibility !== "audit_only" ||
    concern.originType !== "compatibility_signal"
  ) {
    return false;
  }

  const negativeFlags = new Set(concern.negativeEvidenceFlags);
  if (
    !negativeFlags.has("missing_bridge_provenance") ||
    negativeFlags.has("missing_policy_side_evidence") ||
    negativeFlags.has("missing_runtime_anchor") ||
    negativeFlags.has("missing_specific_runtime_artifact") ||
    negativeFlags.has("boilerplate_policy_anchor") ||
    negativeFlags.has("weak_policy_anchor")
  ) {
    return false;
  }

  const bundle = getContradictionEvidenceBundle(concern.evidenceBundle.rawEvidence);
  if (!bundle) {
    return false;
  }

  const policyAnchor = bundle.policyAnchor;
  const runtimeAnchor = bundle.runtimeAnchor;
  const concreteRuntimeAnchor =
    runtimeAnchor.requests.length > 0 ||
    runtimeAnchor.cookies.length > 0 ||
    runtimeAnchor.storageArtifacts.length > 0 ||
    bundle.runtimeEvidenceArtifacts.some((artifact) => /^https?:\/\//i.test(artifact) || /^(cookie|storage):/i.test(artifact));

  return (
    Boolean(policyAnchor.claimType) &&
    policyAnchor.extractionStatus === "fetched" &&
    typeof policyAnchor.confidence === "number" &&
    policyAnchor.confidence >= 0.55 &&
    Boolean(policyAnchor.sourceUrl) &&
    isSpecificPolicyBehaviorPolicySnippet(policyAnchor.snippet, policyAnchor.claimType) &&
    Boolean(runtimeAnchor.observationType) &&
    runtimeAnchor.phase !== "unknown" &&
    typeof runtimeAnchor.confidence === "number" &&
    runtimeAnchor.confidence >= 0.55 &&
    concreteRuntimeAnchor
  );
}

export function buildUnifiedFindingCandidatesFromConcerns(concerns: NormalizedConcern[]): ConcernBackedUnifiedFindingCandidate[] {
  return concerns
    .filter((concern) => {
      if (concern.promotionEligibility === "blocked") {
        return false;
      }

      // Generic policy/behavior conflicts should never assemble into a unified packet
      // unless the contradiction-grade concern gate already marked them promotion-eligible.
      if (
        concern.suggestedUnifiedFindingId === "policy_behavior_conflict" &&
        concern.promotionEligibility !== "eligible" &&
        !isPolicyBehaviorMissingBridgeReviewConcern(concern)
      ) {
        return false;
      }

      return true;
    })
    .map((concern) => ({
      categoryId: concern.categoryId,
      description: concern.description,
      evidence: [...concern.evidenceBundle.pageUrls, ...concern.evidenceBundle.sourceUrls],
      fallbackEvidence: {
        ...(concern.evidenceBundle.rawEvidence ?? {}),
        normalizedConcernAllowedNarrativeTier: concern.allowedNarrativeTier,
        normalizedConcernCanonicalKey: concern.canonicalConcernKey,
        normalizedConcernOriginType: concern.originType,
        normalizedConcernPageScope: concern.pageScope,
        normalizedConcernPolicyIsPrimarySource: concern.policyIsPrimarySource,
        normalizedConcernPolicyPageType: concern.policyPageType,
        normalizedConcernPromotionEligibility: concern.promotionEligibility,
        normalizedConcernExternalSurfacingEligibility: concern.externalSurfacingEligibility,
        normalizedConcernEvidenceStrengthFlags: concern.evidenceStrengthFlags,
        normalizedConcernFetchQuality: concern.evidenceBundle.fetchQuality,
        normalizedConcernNegativeEvidenceFlags: concern.negativeEvidenceFlags,
        runtimeEvidenceArtifacts: concern.evidenceBundle.runtimeArtifacts,
        policySnippets: concern.evidenceBundle.policySnippets,
        pageUrls: concern.evidenceBundle.pageUrls,
        sourceUrls: concern.evidenceBundle.sourceUrls,
        counts: concern.evidenceBundle.counts,
        entities: concern.evidenceBundle.entities,
        flags: concern.evidenceBundle.flags
      },
      linkedValidationFinding: concern.linkedValidationFinding ?? null,
      normalizedConcern: concern,
      observedValue: concern.observedValue,
      severity: concern.severity,
      signalKey: concern.signalKey,
      signalLabel: concern.signalLabel,
      signalSource: concern.signalSource,
      sourceType: concern.sourceType === "validation" ? "issue" : concern.sourceType,
      title: concern.title
    }));
}
