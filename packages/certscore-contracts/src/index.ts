import { localIndividualSelectionSchema } from "./individual-selection";
import {localVendorPostSchema} from "./local-vendor-post";
import { crossPageRejectEvidenceSchema, fullSiteCrossPageRejectSchema } from "./cross-page-reject";
export * from "./cross-page-reject";
export * from "./ergoveritas-production-journeys";
import { gpcMeasurementInventorySchema, type GpcMeasurementInventory } from "./choice-request-role";
export * from "./choice-request-role";
import { gpcCmpPairBlockerSchema } from "./gpc-cmp-pair-coverage";
import { gpcNavigationRecoverySchema } from "./gpc-navigation-recovery";
import {consentCaptureDiagnosticSchema} from "./consent-capture-diagnostic";
export * from "./consent-capture-diagnostic";
export * from "./gpc-navigation-recovery";
export * from "./gpc-guidance";
import { runtimeEvidenceClockSchema, resolveRuntimeEvidenceClock } from "./runtime-evidence-clock";
import { documentSecurityHeadersSchema } from "./document-security-headers";
import { boundRuntimeDocumentStatus } from "./usable-runtime-visit";
export * from "./document-security-headers";
export * from "./runtime-evidence-clock";
import {domOptOutSearchSchema} from "./scoped-opt-out-search";
import {consentFooterOptOutObservationSchema} from "./consent-footer-opt-out";
import {consentFooterOptOutCaptureSchema} from "./consent-footer-opt-out-capture";
import {originalInitialOptOutSwitchesSchema} from "./initial-opt-out-switch";
import {originalOneTrustSettingsEntranceSchema} from "./explicit-opt-out-control";
export * from "./consent-footer-opt-out-capture";
export * from "./consent-footer-opt-out";
export * from "./scoped-opt-out-search";
export * from "./broad-opt-out-assessment";
export * from "./reviewed-opt-out-routes";
export * from "./reviewed-opt-out-policy-redirect";
import {domOptOutLabelSchema} from "./dom-opt-out-label";
export * from "./dom-opt-out-label";
import {californiaDisclosureChoiceCapturePolicySchema, type CaliforniaDisclosureChoiceAssessment} from "./california-disclosure-choice-assessment";
export * from "./california-disclosure-choice-assessment";
export * from "./exact-cookie-write-evidence";
import { gpcCookieReadBindingSchema } from "./gpc-cookie-read-binding";
export * from "./gpc-cookie-read-binding";
import {captureFailureDiagnosticSchema, type CaptureFailureDiagnostic} from "./capture-failure-diagnostic";
export * from "./capture-failure-diagnostic";
import {storageReadTraceSchema} from "./storage-read-trace";
export * from "./storage-read-trace";
import {runtimeScriptEvidenceSchema} from "./runtime-storage-purpose";
export * from "./runtime-storage-purpose";
import { verifiedSaleSharingOptOutSchema, saleSharingOptOutLaneOutcomeSchema, type SaleSharingOptOutLaneOutcome, type VerifiedSaleSharingOptOut } from "./sale-sharing-opt-out";
export * from "./sale-sharing-opt-out";
import { cookieClassificationSchema } from "./cookie-classification";
import { CALIFORNIA_RIGHTS_REVIEW_SCORE_VERSION, privacyChoiceInspectionSchema, type PrivacyChoiceInspection } from "./california-privacy-review";
import { definitiveTransportCertificateErrorSchema, transportPersonalDataCategorySchema } from "./california-transport-security";
export * from "./california-privacy-review";
export * from "./california-additional-review";
import { CALIFORNIA_POLICY_DATE_VERSION } from "./california-policy-date";
export * from "./california-policy-date";
import { CALIFORNIA_ADDITIONAL_REVIEW_VERSION, californiaChoiceBarrierObservationSchema } from "./california-additional-review";
export * from "./california-restriction-shadow";
export * from "./california-opt-out-shadow";
import { consentAccessibilityDomBindingSchema } from "./consent-accessibility-dom-binding";
export * from "./consent-accessibility-dom-binding";
export * from "./cookie-classification";
export * from "./cookie-disclosure-column";
export * from "./cookie-policy-prose";
import { googleConsentModeObservationSchema } from "./google-consent-mode";
export * from "./google-consent-mode";
import { cmpBasicEvidenceSchema, type CmpBasicEvidence, cmpPreferencesEvidenceSchema, type CmpPreferencesEvidence } from "./cmp-audit-evidence";
export * from "./cmp-audit-evidence";
export * from "./cmp-visible-inventory";
export * from "./cmp-loaded-inventory";
export * from "./cmp-sdk-service-inventory";
export * from "./consent-main-frame-visual-capture";
export * from "./cmp-inventory-manifest";
import { collectionSurfaceSnapshotSchema } from "./collection-surface-snapshot";
export * from "./collection-surface-snapshot";
export * from "./post-accept-form-snapshots";
import { COLLECTION_SURFACE_INVENTORY_VERSION, COLLECTION_SURFACE_ASSESSMENT_VERSION, MAX_COLLECTION_SURFACE_FORMS, MAX_COLLECTION_SURFACE_FIELDS_PER_FORM, MAX_COLLECTION_SURFACE_FIELDS, MAX_COLLECTION_SURFACE_CONTROL_INDEX, MAX_COLLECTION_SURFACE_INVENTORY_BYTES, collectionSurfaceSemanticCategorySchema, collectionSurfaceEvidenceRefSchema, collectionSurfaceFieldSchema, formPrivacyDisclosureSchema, collectionSurfaceFormSchema } from "./collection-surface-form";
export * from "./post-accept-form-capture";
import { formDestinationTraceSchema } from "./form-destination-trace";
import { siteIntegrityObservationSchema } from "./site-integrity";
export * from "./site-integrity";
export * from "./policy-date-evidence";
import { gpcObservationSessionSchema, type GpcObservationSession, gpcPrototypeSessionBindingSchema } from "./gpc-observation-session";
import { gpcImpactCaptureSchema } from "./gpc-impact";
import { gpcActivityComparisonSchema, type GpcActivityComparison } from "./gpc-activity-comparison";
export * from "./gpc-activity-comparison";
export * from "./gpc-identity";
import { gpcRequestGppSchema, saleSharingRequestQualificationSchema } from "./gpc-bounded-observation";
import { metaPixelFieldsSchema, googleRemarketingFlagsSchema, gpcIdentityVisitSchema, type GpcIdentityVisit } from "./gpc-identity";
const identityVisit: z.ZodType<GpcIdentityVisit> = gpcIdentityVisitSchema;
import { gpcCmpStateComparisonSchema, type GpcCmpStateComparison } from "./gpc-cmp-state-comparison";
export * from "./gpc-cmp-state-comparison";
const canonicalGpcCmpStateComparisonSchema: z.ZodType<GpcCmpStateComparison> = gpcCmpStateComparisonSchema;
const canonicalGpcActivityComparisonSchema: z.ZodType<GpcActivityComparison> = gpcActivityComparisonSchema;
import { gpcOptOutObservationSchema } from "./gpc-opt-out-prototype";
export { terminalLaneEvidenceSchema, runtimeVisitEligibilityDiagnosticSchema, retainedRuntimeNoGoReasonSchema, type TerminalLaneEvidence, type RuntimeVisitEligibilityDiagnostic } from "./terminal-lane-evidence";
export { classifyRuntimeErrorPage, isAmazonShoppingInterstitial } from "./runtime-error-page";
export * from "./gpc-impact";
export * from "./collection-field-review";
export * from "./collection-field-labels";
import { siteMetadataSchema } from "./site-metadata";
import { runtimeCmsMetadataSnapshotSchema } from "./runtime-cms-metadata";
export { retainRuntimeCmsMetadataSnapshot, runtimeCmsMetadataMatchesTerminal, runtimeCmsMetadataSnapshotSchema } from "./runtime-cms-metadata";
export * from "./site-metadata";
export * from "./technology-inventory";
export * from "./google-tag-context";
export * from "./property-sale-sharing";
import { accessibilityAuditObservationSchema, type AccessibilityAuditObservation } from "./accessibility-audit";
export * from "./accessibility-audit";
const canonicalAccessibilityAuditSchema: z.ZodType<AccessibilityAuditObservation> = accessibilityAuditObservationSchema;
export * from "./cms-version-evidence";
import { z } from "zod";
export { runtimeViewportCandidate, reviewedRuntimeViewport, RUNTIME_VIEWPORT_ID, RUNTIME_VIEWPORT_FILENAME, isBoundRuntimeAuthenticationPage, boundRuntimeDocumentStatus, hasBoundRuntimeVisualContent, hasRepresentativeRuntimeText, getUsableRuntimeVisitSnapshot, assessRuntimeVisitSnapshot, RUNTIME_VISIT_REJECTION_REASONS, type RuntimeVisitRejectionReason } from "./usable-runtime-visit";
import { consentControlLinkDestinationSchema } from "./consent-control-link";
import { vendorServicePurposeSchema } from "./vendor-service-purpose";
import { vendorRegistryAttributionSchema } from "./vendor-registry-attribution";
export * from "./vendor-registry-attribution";
export { vendorServicePurposeSchema, type VendorServicePurpose } from "./vendor-service-purpose";
import { runtimeEvidenceGraphSchema, runtimeGraphVerificationDiagnosticSchema, withRuntimeGraphCompatibility, RUNTIME_EVIDENCE_GRAPH_LIMITS, type RuntimeEvidenceGraph, type RuntimeGraphVerificationDiagnostic } from "./runtime-evidence-graph";
const canonicalRuntimeEvidenceGraphSchema: z.ZodType<RuntimeEvidenceGraph> = runtimeEvidenceGraphSchema;
export * from "./runtime-evidence-graph";
import {
  SUPPORTED_GDPR_TRANSPARENCY_LOCALES,
  SUPPORTED_PRIVACY_EVIDENCE_LOCALES,
} from "./supported-languages";
import {
  postRefusalEvidencePacketSchema,
  postRefusalLaneOutcomeSchema,
  type PostRefusalEvidencePacket,
  type PostRefusalEvidencePacketInput,
  type PostRefusalLaneOutcome,
} from "./post-refusal-observation";
import {
  postAcceptEvidencePacketSchema,
  postAcceptLaneOutcomeSchema,
  type PostAcceptEvidencePacket,
  type PostAcceptEvidencePacketInput,
  type PostAcceptLaneOutcome,
} from "./post-accept-observation";
const canonicalPostRefusalPacketSchema: z.ZodType<PostRefusalEvidencePacket, z.ZodTypeDef, PostRefusalEvidencePacketInput> = postRefusalEvidencePacketSchema;
const canonicalPostAcceptPacketSchema: z.ZodType<PostAcceptEvidencePacket, z.ZodTypeDef, PostAcceptEvidencePacketInput> = postAcceptEvidencePacketSchema;
const canonicalPostRefusalLaneSchema: z.ZodType<PostRefusalLaneOutcome, z.ZodTypeDef, z.input<typeof postRefusalLaneOutcomeSchema>> = postRefusalLaneOutcomeSchema;
const canonicalPostAcceptLaneSchema: z.ZodType<PostAcceptLaneOutcome, z.ZodTypeDef, z.input<typeof postAcceptLaneOutcomeSchema>> = postAcceptLaneOutcomeSchema;
import {
  gpcResponseAssessmentSchema,
  gpcSignalObservationSchema,
  type GpcResponseAssessment,
} from "./gpc-observation";
export * from "./consent-control-label-classifier";
export * from "./consent-control-link";
export * from "./consent-control-evidence-policy";
export * from "./consent-control-inspection";
import { UNRESOLVED_CONSENT_DECISION, isConsentControlInteractionEligible } from "./consent-control-evidence-policy";
export * from "./consent-action-control-proof";
export * from "./choice-path-evidence-disposition";
export * from "./consent-preference-category-classifier";
export * from "./consent-language-classifier";
export * from "./gdpr-transparency-topic-classifier";
export * from "./gdpr-supplement-link-classifier";
export * from "./gdpr-transparency-policy-thresholds";
export * from "./article13-disclosure-rejection";
export * from "./legal-framework-validity";
export * from "./privacy-surface-classifier";
export * from "./privacy-evidence-locale-registry";
export * from "./policy-controller-scope";
export * from "./policy-document-brand-relationships";
export * from "./supported-languages";
export * from "./model-assistance";
export * from "./consent-control-assessment";
export * from "./consent-control-visual-comparison";
export * from "./consent-control-calibration";
export * from "./lambda-result-disposition";
export * from "./pre-consent-browser-storage-projection";
export * from "./post-refusal-observation";
export * from "./post-accept-observation";
export * from "./post-action-dispatch";
export * from "./gpc-observation";
export * from "./gpc-opt-out-prototype";
export * from "./gpc-observation-session";
export * from "./gpc-bounded-observation";
const canonicalGpcSessionSchema: z.ZodType<GpcObservationSession> = gpcObservationSessionSchema;
const canonicalImpactSemanticSchema: z.ZodType<import("./gpc-opt-out-prototype").GpcOptOutObservation> = gpcOptOutObservationSchema;
const canonicalImpactCaptureSchema: z.ZodType<import("./gpc-impact").GpcImpactCapture> = gpcImpactCaptureSchema;

const canonicalBundleGpcSignalObservationSchema: z.ZodType<import("./gpc-observation").GpcSignalObservation> = gpcSignalObservationSchema;
const canonicalBundleGpcResponseAssessmentSchema: z.ZodType<GpcResponseAssessment> =
  gpcResponseAssessmentSchema;

export const directVsInferredSchema = z.enum([
  "direct",
  "inferred",
  "mixed",
  "unknown",
]);

export const confidenceSchema = z.number().min(0).max(1);
export const supportedPrivacyEvidenceLocaleSchema = z.enum(SUPPORTED_PRIVACY_EVIDENCE_LOCALES);
export const supportedGdprTransparencyLocaleSchema = z.enum(SUPPORTED_GDPR_TRANSPARENCY_LOCALES);
export const consentControlLocaleSchema = z.union([supportedPrivacyEvidenceLocaleSchema, z.literal("mk")]);
export const consentControlMatchStrengthSchema = z.enum(["direct", "equivalent", "contextual", "weak"]);
export const consentControlSemanticRoleSchema = z.enum([
  "explicit_accept",
  "ambiguous_acknowledgment",
  "reject",
  "necessary_only",
  "preferences",
  "dismiss",
  "unknown",
]);
export const consentControlClassifierReasonCodesSchema = z.array(z.string().max(80)).max(16).optional();
export const consentControlInventorySourceSchema = z.enum([
  "viewport",
  "cmp_container",
  "generic_consent_surface",
  "shadow_root",
  "same_origin_frame",
  "accessibility_tree",
]);
export const consentControlInventoryRejectionReasonSchema = z.enum([
  "hidden",
  "outside_eligible_surface",
  "no_consent_context",
  "footer_nav_page_chrome",
  "classifier_other_unknown",
  "composite_control_container",
  "generic_container_fewer_than_two_classified_controls",
  "frame_inaccessible",
  "inventory_probe_failed",
  "timing_expired_before_controls_surfaced",
]);

export const endpointAttributionStatusSchema = z.enum([
  "resolved",
  "unresolved_meaningful",
  "site_owned_infrastructure",
  "ignored_noise",
]);

export const endpointGeographyStatusSchema = z.enum([
  "not_evaluated",
  "unknown",
  "region_observed",
]);
export const endpointGeographyPrecisionSchema = z.enum([
  "provider_region",
]);

export const endpointSubtypeSchema = z.enum([
  "google_analytics_collection",
  "google_ads_or_measurement",
  "google_consent_or_tag_support",
  "google_recaptcha_or_security",
  "google_owned_unresolved_meaningful",
  "google_owned_infrastructure",
]);

export const consentStateSchema = z.enum([
  "unknown",
  "not_applicable",
  "pre_consent",
  "post_accept",
  "post_reject",
  "no_ui_observed",
]);

export const pagePhaseSchema = z.enum([
  "initial_navigation",
  "dom_content_loaded",
  "network_idle",
  "post_interaction",
]);

export const scanProfileSchema = z.object({
  profileId: z.enum(["tiny", "quick", "policy", "standard", "consent", "consent_flow", "full"]),
  label: z.string(),
  targetDurationMs: z.number().int().positive(),
  internalBudgetMs: z.number().int().positive(),
  enabledModules: z.array(z.string()),
});

export const evidenceRefSchema = z.object({
  refId: z.string(),
  eventId: z.string().optional(),
  artifactId: z.string().optional(),
  eventType: z.string().optional(),
  label: z.string().optional(),
  path: z.string().optional(),
  url: z.string().optional(),
  excerpt: z.string().optional(),
});

export const vendorMatchSourceTypeSchema = z.enum([
  "network_request",
  "network_response",
  "script_url",
  "iframe_url",
  "cookie_name",
  "set_cookie",
  "request_cookie",
  "endpoint_pattern",
  "query_param_name",
  "storage_key",
  "consent_ui",
  "cmp_runtime_probe",
  "policy_surface_placeholder",
]);

export const scanMetadataSchema = z.object({
  scanId: z.string(),
  url: z.string(),
  normalizedUrl: z.string(),
  startedAt: z.string(),
  completedAt: z.string().optional(),
  region: z.string().optional(),
  scanProfile: scanProfileSchema,
  scannerVersion: z.string(),
  schemaVersion: z.string(),
});

export const scannerBuildProvenanceSchema = z.object({
  contractVersion: z.literal("scanner_build_provenance.v1"),
  gitSha: z.string().min(1).max(80).optional(),
  imageTag: z.string().min(1).max(160).optional(),
  runtimeVersion: z.string().min(1).max(80).optional(),
}).strict().refine(
  (value) => Boolean(value.gitSha || value.imageTag || value.runtimeVersion),
  { message: "Scanner build provenance must retain at least one build identifier." },
);

export const siteFacingNavigationDiagnosticsSchema = z.object({
  terminalHttpStatus: z.number().int().min(100).max(599).nullable().optional(),
  terminalAccess: z.enum(["representative_page", "access_denied", "bot_challenge", "unknown"]).optional(),
  requestedUrl: z.string().max(500),
  firstResponseAt: z.string().datetime().nullable(),
  firstResponseOffsetMs: z.number().int().nonnegative().nullable(),
  firstHttpStatus: z.number().int().min(100).max(599).nullable(),
  firstEffectiveUrl: z.string().max(500).nullable(),
  navigationCount: z.number().int().nonnegative(),
  challengeDetected: z.boolean(),
  challengeType: z.string().max(120).nullable(),
}).strict().superRefine((value, ctx) => {
  if (value.terminalAccess === "representative_page" &&
      (value.terminalHttpStatus == null || value.terminalHttpStatus < 200 || value.terminalHttpStatus >= 300)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Representative terminal access requires a successful terminal response." });
  }
});

const securityChallengeRecoveryDecisionSchema = z.enum([
  "challenge_markers_detected",
  "inventory_only",
  "no_navigation_response",
  "ineligible_status",
  "insufficient_budget",
  "body_read_failed",
  "substantive_body",
  "challenge_markers_absent",
]);

const mainDocumentHttpStatusSchema = z.number().int().min(100).max(599);
const sameSessionReloadSchema = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal("response"), httpStatus: mainDocumentHttpStatusSchema }).strict(),
  z.object({
    outcome: z.enum([
      "body_read_failed",
      "substantive_body",
      "challenge_markers_absent",
      "transient_status_already_retried",
      "insufficient_budget",
      "in_progress",
      "no_response",
    ]),
  }).strict(),
]);

export interface SecurityChallengeRecovery {
  initialHttpStatus: number | null;
  decision: z.infer<typeof securityChallengeRecoveryDecisionSchema>;
  sameSessionReload?: z.infer<typeof sameSessionReloadSchema>;
}

const securityChallengeRecoverySchema: z.ZodType<SecurityChallengeRecovery> = z.object({
  initialHttpStatus: mainDocumentHttpStatusSchema.nullable(),
  decision: securityChallengeRecoveryDecisionSchema,
  sameSessionReload: sameSessionReloadSchema.optional(),
}).strict();

// Bounded observations from a failed entry navigation. Historical attempts omit these fields.
export const navigationFailureCodeSchema = z.enum([
  "timeout", "download", "page_closed", "other", "ERR_ABORTED", "ERR_BLOCKED_BY_CLIENT",
  "ERR_CERT_AUTHORITY_INVALID", "ERR_CERT_COMMON_NAME_INVALID", "ERR_CERT_DATE_INVALID",
  "ERR_CONNECTION_CLOSED", "ERR_CONNECTION_REFUSED", "ERR_CONNECTION_RESET", "ERR_CONNECTION_TIMED_OUT",
  "ERR_EMPTY_RESPONSE", "ERR_HTTP2_PROTOCOL_ERROR", "ERR_HTTP_RESPONSE_CODE_FAILURE",
  "ERR_INVALID_AUTH_CREDENTIALS", "ERR_NAME_NOT_RESOLVED", "ERR_NETWORK_CHANGED", "ERR_PROXY_CONNECTION_FAILED",
  "ERR_SSL_PROTOCOL_ERROR", "ERR_SSL_VERSION_OR_CIPHER_MISMATCH", "ERR_TIMED_OUT",
  "ERR_TOO_MANY_REDIRECTS", "ERR_TUNNEL_CONNECTION_FAILED", "ERR_ADDRESS_UNREACHABLE",
]);
const navigationGuardDecisionSchema = z.object({
  reason: z.enum(["invalid_url", "unsupported_url", "disallowed_hostname", "non_public_literal",
    "dns_resolution_failed", "dns_no_answers", "non_public_dns_answer", "redirect_limit", "unspecified",
    "navigation_host_denied", "navigation_route_denied"]),
  resolverCode: z.enum(["EAI_AGAIN", "ENOTFOUND", "ETIMEOUT", "ESERVFAIL", "ECONNREFUSED", "ECANCELLED", "other"]).optional(),
}).strict();
export type NavigationGuardDecision = z.infer<typeof navigationGuardDecisionSchema>;
/** Internal audit projection of one runtime lane. Only typed codes leave the bundle. */
export const auditNavigationBlockSchema = z.object({
  initial: navigationFailureCodeSchema.nullable(),
  terminal: z.literal("ERR_BLOCKED_BY_CLIENT"),
  mode: z.enum(["initial_https_navigation", "https_apex_www_recovery", "http_transport_fallback"]),
  guard: navigationGuardDecisionSchema.nullable(),
}).strict().refine(b => (!b.guard?.resolverCode || b.guard.reason === "dns_resolution_failed") &&
  (b.mode !== "initial_https_navigation" || b.initial === b.terminal));
export type AuditNavigationBlock = z.infer<typeof auditNavigationBlockSchema>;

export function projectAuditNavigationBlock(lanes: NonNullable<CanonicalEvidenceBundle["scanLaneRuns"]>): AuditNavigationBlock | null {
  const runtime = lanes.filter(lane => lane.laneId === "runtime_evidence");
  if (runtime.length !== 1 || runtime[0]!.accessOutcome !== "navigation_failed") return null;
  const attempts = runtime[0]!.navigationAttempts;
  const first = attempts[0], last = attempts.at(-1);
  if (first?.sequence !== 1 || first.mode !== "initial_https_navigation" || first.outcome !== "transport_error" ||
      last?.outcome !== "transport_error" || last.failureCode !== "ERR_BLOCKED_BY_CLIENT" ||
      attempts.some((a, i) => a.sequence !== i + 1)) return null;
  return auditNavigationBlockSchema.safeParse({ initial: first.failureCode ?? null, terminal: last.failureCode,
    mode: last.mode, guard: last.guardDecision ?? null }).data ?? null;
}
const navigationFailureFields = {
  failureCode: navigationFailureCodeSchema.optional(),
  guardDecision: navigationGuardDecisionSchema.optional(),
};

export const scanLaneRunSchema = z.object({
  laneId: z.enum(["consent_proof", "runtime_evidence", "policy_evidence", "gpc_observation"]),
  physicalInvocationId: z.string().min(1).max(160),
  region: z.string().min(1).max(80),
  phaseName: z.enum(["preConsentRuntimeScanner", "policySurfaceScanner"]),
  startedAt: z.string().datetime(),
  firstResponseAt: z.string().datetime().nullable(),
  firstResponseOffsetMs: z.number().int().nonnegative().nullable(),
  firstHttpStatus: z.number().int().min(100).max(599).nullable(),
  firstEffectiveUrl: z.string().max(500).nullable(),
  navigationCount: z.number().int().nonnegative(),
  navigationAttempts: z.array(z.object({
    ...navigationFailureFields,
    sequence: z.number().int().positive(),
    mode: z.string().min(1).max(80),
    outcome: z.enum(["success", "http_error", "transport_error", "committed_timeout"]),
    httpStatus: z.number().int().min(100).max(599).nullable(),
    durationMs: z.number().int().nonnegative(),
    effectiveUrl: z.string().max(500).nullable(),
  }).strict()).max(8).default([]),
  securityChallengeRecovery: securityChallengeRecoverySchema.optional(),
  challengeDetected: z.boolean(),
  challengeType: z.string().max(120).nullable(),
  executionOutcome: z.enum(["success", "degraded", "failed"]),
  accessOutcome: z.enum([
    "representative_page",
    "bot_challenge",
    "access_denied",
    "blank_or_unusable",
    "navigation_failed",
    "unknown",
  ]),
  completedAt: z.string().datetime().nullable(),
  durationMs: z.number().int().nonnegative(),
}).strict();

export const scanModuleRunSchema = z.object({
  moduleName: z.string(),
  status: z.enum(["not_run", "completed", "partial", "failed", "skipped_budget", "not_testable"]),
  startedAt: z.string(),
  completedAt: z.string().optional(),
  durationMs: z.number().int().nonnegative().optional(),
  timingBreakdown: z.array(z.object({
    label: z.string().min(1).max(80),
    durationMs: z.number().int().nonnegative(),
    detail: z.string().max(240).optional(),
    outcome: z.enum(["completed", "timed_out", "failed", "recovered", "skipped"]).optional(),
  })).max(40).optional(),
  recoveryDiagnostics: z.object({
    attempted: z.boolean(),
    attemptCount: z.number().int().nonnegative(),
    modes: z.array(z.string().min(1).max(80)).max(12).default([]),
    durationMs: z.number().int().nonnegative(),
    attempts: z.array(z.object({
      ...navigationFailureFields,
      url: z.string().max(500),
      mode: z.string().min(1).max(80),
      outcome: z.enum(["success", "http_error", "transport_error", "committed_timeout"]),
      httpStatus: z.number().int().optional(),
      durationMs: z.number().int().nonnegative(),
    })).max(8).optional(),
    securityChallenge: securityChallengeRecoverySchema.optional(),
  }).optional(),
  siteFacingNavigation: siteFacingNavigationDiagnosticsSchema.optional(),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  errors: z.array(z.string()).default([]),
});

const frameContextSchema = z.object({
  frameId: z.string().optional(),
  frameUrl: z.string().optional(),
  parentFrameId: z.string().optional(),
  isMainFrame: z.boolean(),
  isSubFrame: z.boolean().optional(),
});

export const safeRequestHeadersSchema = z.object({
  userAgent: z.string().optional(),
  referer: z.string().optional(),
  origin: z.string().optional(),
  secFetchSite: z.string().optional(),
  secFetchMode: z.string().optional(),
  secFetchDest: z.string().optional(),
  secGpc: z.string().optional(),
  dnt: z.string().optional(),
  cookieHeaderPresent: z.boolean().default(false),
  cookieNames: z.array(z.string()).default([]),
  authorizationHeaderPresent: z.boolean().default(false),
});

export const safeResponseHeadersSchema = z.object({
  cfMitigated: z.literal("challenge").optional(),
  retryAfter: z.string().max(120).optional(),
  contentType: z.string().optional(),
  cacheControl: z.string().optional(),
  expires: z.string().optional(),
  etagPresent: z.boolean().optional(),
  location: z.string().optional(),
  accessControlAllowOrigin: z.string().optional(),
  accessControlAllowCredentials: z.string().optional(),
  accessControlExposeHeaders: z.string().optional(),
});

export const automatedAccessObservationSchema = z.object({
  status: z.literal("available"),
  version: z.literal("automated-access-observation-v1"),
  productionProjectable: z.literal(false),
  webBotAuth: z.object({
    enabled: z.boolean(),
    signingOutcome: z.enum(["disabled", "configured_no_https_request", "applied"]),
    signedHttpsRequestCount: z.number().int().nonnegative().max(100_000),
    signedNavigationRequestCount: z.number().int().nonnegative().max(10_000),
  }),
  targetInfrastructure: z.object({
    cloudflareObserved: z.boolean(),
    providerCandidates: z.array(z.enum([
      "akamai",
      "cloudflare",
      "fastly",
      "imperva",
      "kasada",
    ])).max(5).default([]),
    signalCodes: z.array(z.string().max(120)).max(16).default([]),
  }),
});

export const requestPayloadSignalsSchema = z.object({
  bodyPresent: z.boolean().default(false),
  bodySizeBytes: z.number().int().nonnegative().optional(),
  bodyFieldNames: z.array(z.string()).default([]),
});

export const responseTimingSchema = z.object({
  startTime: z.number().optional(),
  domainLookupStart: z.number().optional(),
  domainLookupEnd: z.number().optional(),
  connectStart: z.number().optional(),
  connectEnd: z.number().optional(),
  secureConnectionStart: z.number().optional(),
  requestStart: z.number().optional(),
  responseStart: z.number().optional(),
  responseEnd: z.number().optional(),
});

export const responseSizeSchema = z.object({
  requestBodySize: z.number().int().nonnegative().optional(),
  requestHeadersSize: z.number().int().nonnegative().optional(),
  responseBodySize: z.number().int().nonnegative().optional(),
  responseHeadersSize: z.number().int().nonnegative().optional(),
});

export const siteResourceSizeSummarySchema = z.object({
  measurementScope: z.literal("pre_consent_initial_navigation"),
  responseCount: z.number().int().nonnegative(),
  responsesWithSize: z.number().int().nonnegative(),
  responseBodyBytes: z.number().int().nonnegative(),
  responseHeaderBytes: z.number().int().nonnegative(),
  totalTransferBytes: z.number().int().nonnegative(),
  completeness: z.enum(["complete", "partial", "unavailable"]),
});

export const networkDestinationSchema = z.object({
  ip: z.string().max(64),
  country: z.string().length(2).optional(),
  countryCode: z.string().length(2).optional(),
  city: z.string().max(120).optional(),
  asn: z.number().int().positive().optional(),
  provider: z.string().max(160).optional(),
  source: z.enum(["cdp_remote_ip", "cdp_remote_ip_geolite2", "response_server_addr", "response_server_addr_geolite2", "response_server_addr_iplocate", "cdp_remote_ip_iplocate", "proxy_connect", "proxy_connect_iplocate"]),
  proxyConnection: z.object({
    version: z.literal("chromium_connection.v1"),
    connectionId: z.number().int().positive(),
    tunnelId: z.string().uuid(),
    authority: z.string().max(260),
    recordHash: z.string().regex(/^[a-f0-9]{64}$/),
  }).optional(),
  enrichment: z.object({
    country: z.enum(["resolved", "database_unavailable", "database_stale", "not_found"]),
    network: z.enum(["resolved", "database_unavailable", "database_stale", "not_found"]),
    countryDatabaseBuiltAt: z.string().datetime().optional(),
    networkDatabaseBuiltAt: z.string().datetime().optional(),
  }).optional(),
  locationLabel: z.literal("server location (may be CDN edge)"),
}).refine(value => value.source.startsWith("proxy_connect") === Boolean(value.proxyConnection), { message: "Proxy destinations require exact connection provenance", path: ["proxyConnection"] });

export const networkConnectionSchema = z.object({
  source: z.literal("response_request_binding"),
  status: z.enum(["server_observed", "ip_not_exposed", "service_worker", "unavailable"]),
  requestId: z.string().max(200),
  redirectedFromRequestId: z.string().max(200).optional(),
  fromServiceWorker: z.boolean(),
});

export const setCookieMetadataSchema = z.object({
  name: z.string(),
  domain: z.string().optional(),
  path: z.string().optional(),
  expires: z.string().optional(),
  maxAge: z.string().optional(),
  sameSite: z.string().optional(),
  secure: z.boolean().default(false),
  httpOnly: z.boolean().default(false),
  firstParty: z.boolean().optional(),
  thirdParty: z.boolean().optional(),
});

// Opaque browser-native identity for one committed main-frame document.
// It is meaningful only inside the retained scan/browser session.
export const browserDocumentIdentitySchema = z.object({
  source: z.literal("cdp_loader_id"),
  token: z.string().min(1).max(160),
});

export const runtimeEvidenceEventSchema = z.object({
  eventId: z.string(),
  eventType: z.string(),
  timestampMs: z.number().int().nonnegative(),
  sourceScanner: z.string(),
  scenario: z.string(),
  consentStateAtTime: consentStateSchema,
  pagePhase: pagePhaseSchema,
  url: z.string().optional(),
  hostname: z.string().optional(),
  registrableDomain: z.string().optional(),
  firstParty: z.boolean().optional(),
  thirdParty: z.boolean().optional(),
  topLevelUrl: z.string().optional(),
  documentUrl: z.string().optional(),
  frameContext: frameContextSchema.optional(),
  initiatorType: z.string().optional(),
  initiatorUrl: z.string().optional(),
  initiatorStack: z.array(z.string()).optional(),
  normalizedVendorRef: z.string().optional(),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
});

export const networkEventSchema = runtimeEvidenceEventSchema.extend({
  eventType: z.literal("network_request"),
  requestId: z.string(),
  method: z.string(),
  resourceType: z.string().optional(),
  requestUrl: z.string(),
  normalizedUrl: z.string().optional(),
  requestHostname: z.string().optional(),
  path: z.string().optional(),
  queryParamNames: z.array(z.string()).default([]),
  identifierParamNames: z.array(z.string()).default([]),
  advertisingClickIdParamNames: z.array(z.string()).default([]),
  tagContainerParamNames: z.array(z.string()).default([]),
  hasIdentifierLikeParameters: z.boolean().default(false),
  hasAdvertisingClickIdParameters: z.boolean().default(false),
  hasTagContainerParameters: z.boolean().default(false),
  isMainFrame: z.boolean().optional(),
  isSubFrame: z.boolean().optional(),
  isThirdParty: z.boolean().optional(),
  idSyncEndpoint: z.boolean().optional(),
  networkDestination: networkDestinationSchema.optional(),
  networkConnection: networkConnectionSchema.optional(),
  parentRequestId: z.string().optional(),
  redirectChainRequestIds: z.array(z.string()).default([]),
  responsibleScriptUrl: z.string().optional(),
  iframeAttributionUrl: z.string().optional(),
  requestHeaders: safeRequestHeadersSchema.optional(),
  cookieHeaderPresent: z.boolean().default(false),
  cookieNamesSent: z.array(z.string()).default([]),
  authorizationHeaderPresent: z.boolean().default(false),
  collectionEndpointObserved: z.boolean().default(false),
  endpointCategory: z.string().optional(),
  endpointSubtype: endpointSubtypeSchema.optional(),
  attributionStatus: endpointAttributionStatusSchema.optional(),
  attributionReason: z.string().optional(),
  resolverBasis: z.array(z.string()).optional(),
  endpointGeographyStatus: endpointGeographyStatusSchema.optional(),
  endpointGeographyRegion: z.string().max(80).optional(),
  endpointGeographyProvider: z.string().max(80).optional(),
  endpointGeographyLocationLabel: z.string().max(120).optional(),
  endpointGeographyJurisdiction: z.string().max(24).optional(),
  endpointGeographyPrecision: endpointGeographyPrecisionSchema.optional(),
  endpointGeographyBasis: z.array(z.string().max(120)).optional(),
  relatedEvidenceRefs: z.array(evidenceRefSchema).optional(),
  requestPayloadSignals: requestPayloadSignalsSchema.optional(),
  googleConsentMode: googleConsentModeObservationSchema.optional(),
  sharedRequestId: z.string().regex(/^[a-f0-9]{32}$/).optional(),
  localCmpRequestStart: z.object({atMs:z.number().int().nonnegative(), loaderRef:z.string().regex(/^[a-f0-9]{32}$/)}).strict().optional(),
  localRedirectIdentityMatch: z.literal(true).optional(),
  localHttpOutcome: z.object({hopRef:z.string().regex(/^[a-f0-9]{32}$/),status:z.number().int().min(100).max(599).optional(),
    source:z.enum(["browser_response","disk_cache","service_worker"]).optional(),failure:z.enum(["blocked","failed","canceled"]).optional()}).strict().optional(),
  localVendorPost: localVendorPostSchema.optional(),
  localChildMetaPixel: metaPixelFieldsSchema.optional(),
  localBodyGpp: z.object({coverage:z.enum(["inspected","query_body_disagreement","body_unavailable","unsupported","limited","inspection_cap"]), decoded:gpcRequestGppSchema.optional()}).strict().optional(),
  localPublisherClock: z.object({atMs:z.number().int().nonnegative(), loaderRef:z.string().regex(/^[a-f0-9]{32}$/)}).strict().optional(),
  metaPixel: metaPixelFieldsSchema.optional(),
  metaPixelUrlQualification: saleSharingRequestQualificationSchema.optional(),
  googleRemarketingFlags: googleRemarketingFlagsSchema.optional(),
});

export const networkResponseEventSchema = runtimeEvidenceEventSchema.extend({
  sharedRequestId: z.string().regex(/^[a-f0-9]{32}$/).optional(),
  eventType: z.literal("network_response"),
  metadataCapture: z.enum(["pending", "complete", "limited"]).optional(),
  requestId: z.string().optional(),
  responseUrl: z.string(),
  normalizedUrl: z.string().optional(),
  status: z.number().int().optional(),
  contentType: z.string().optional(),
  mimeType: z.string().optional(),
  setCookieHeaders: z.array(z.string()).default([]),
  setCookieMetadata: z.array(setCookieMetadataSchema).default([]),
  cookieNamesSet: z.array(z.string()).default([]),
  networkDestination: networkDestinationSchema.optional(),
  networkConnection: networkConnectionSchema.optional(),
  responseHeaders: safeResponseHeadersSchema.optional(),
  cacheHeaders: z.record(z.string()).default({}),
  locationRedirectHeader: z.string().optional(),
  accessControlHeaders: z.record(z.string()).default({}),
  timing: responseTimingSchema.optional(),
  sizes: responseSizeSchema.optional(),
});

export const cookieEventSchema = runtimeEvidenceEventSchema.extend({
  eventType: z.literal("cookie"),
  cookieName: z.string(),
  cookieDomain: z.string().optional(),
  cookiePath: z.string().optional(),
  partitionKey: z.string().optional(),
  expires: z.string().optional(),
  maxAge: z.string().optional(),
  sameSite: z.string().optional(),
  secure: z.boolean().optional(),
  httpOnly: z.boolean().optional(),
  sourceRequestId: z.string().optional(),
  sourceResponseEventId: z.string().optional(),
  setByThirdPartyScript: z.boolean().optional(),
  setterScriptUrl: z.string().max(2_000).optional(),
  initiatorChain: z.array(z.string().max(2_000)).max(12).optional(),
  lifespanSeconds: z.number().int().nonnegative().optional(),
  lifespanSource: z.enum(["max_age", "expires", "browser_expiry", "session"]).optional(),
  description: z.string().max(500).optional(),
  dataTypes: z.array(z.string().max(120)).max(12).optional(),
  cookieParty: z.enum(["first_party", "third_party", "unknown"]).default("unknown"),
  vendorAssociated: z.boolean().default(false),
  associatedVendorRef: z.string().optional(),
  cookiePurpose: z.enum([
    "analytics",
    "advertising",
    "marketing",
    "personalization",
    "session_replay",
    "consent_management",
    "tag_management",
    "infrastructure",
    "security",
    "performance_monitoring",
    "customer_support",
    "unknown",
  ]).default("unknown"),
  cookieEssentiality: z.enum(["essential", "non_essential", "unknown"]).default("unknown"),
  cookieEssentialityConfidence: z.number().min(0).max(1).optional(),
  cookieEssentialityReasonCodes: z.array(z.string().max(120)).max(12).default([]),
  cookieClassificationBasis: z.array(z.string()).default([]),
  cookieClassification: cookieClassificationSchema.optional(),
  operation: z.enum(["set_cookie_header", "browser_snapshot"]),
  valueRedacted: z.boolean().default(true),
});

export const cookieSnapshotSchema = z.object({
  gpcReadBinding: gpcCookieReadBindingSchema.optional(),
  captureCoverage:z.object({
    version:z.literal("bound_cookie_snapshot.v1"),scope:z.literal("browser_context_point_in_time"),
    documentBindingPolicy:z.literal("passive_final_document.v1").optional(),
    targetUrl:z.string().url().max(2000),documentUrl:z.string().url().max(2000),documentToken:z.string().min(1).max(160),
    startedAtMs:z.number().int().nonnegative(),completedAtMs:z.number().int().nonnegative(),
    status:z.literal("completed"),
  }).strict().refine(value=>(value.targetUrl===value.documentUrl || value.documentBindingPolicy==="passive_final_document.v1" && /^https?:$/.test(new URL(value.documentUrl).protocol)) && value.completedAtMs>=value.startedAtMs,
    "Cookie coverage requires an exact stable target and ordered capture.").optional(),
  artifactId: z.string(),
  capturedAtMs: z.number().int().nonnegative(),
  consentStateAtTime: consentStateSchema,
  cookies: z.array(
    z.object({
      name: z.string(),
      domain: z.string(),
      path: z.string().optional(),
      partitionKey: z.string().optional(),
      expires: z.number().optional(),
      httpOnly: z.boolean().optional(),
      secure: z.boolean().optional(),
      sameSite: z.string().optional(),
      sourceEventId: z.string().optional(),
    }),
  ),
  cookieNames: z.array(z.string()).default([]),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
});

export const storageCaptureContextSchema = z.object({
  contractVersion: z.literal("storage-capture-context.v1"),
  origin: z.string().refine(value => {
    try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) && url.origin === value; }
    catch { return false; }
  }),
  localStorageReadComplete: z.boolean(),
  sessionStorageReadComplete: z.boolean(),
});

export const storageSnapshotSchema = z.object({
  scenario:z.string().min(1).max(80).optional(),
  captureContext: storageCaptureContextSchema.optional(),
  artifactId: z.string(),
  capturedAtMs: z.number().int().nonnegative(),
  consentStateAtTime: consentStateSchema,
  url: z.string(),
  localStorage: z.record(z.string()),
  sessionStorage: z.record(z.string()),
  localStorageKeys: z.array(z.string()).default([]),
  sessionStorageKeys: z.array(z.string()).default([]),
  valuesRedacted: z.boolean().default(true),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
});

export const scriptEventSchema = runtimeEvidenceEventSchema.extend({
  eventType: z.literal("script"),
  scriptUrl: z.string().optional(),
  inline: z.boolean().default(false),
  async: z.boolean().optional(),
  defer: z.boolean().optional(),
});

export const iframeEventSchema = runtimeEvidenceEventSchema.extend({
  eventType: z.literal("iframe"),
  frameUrl: z.string().optional(),
  frameName: z.string().optional(),
});

export const consentUiObservationSchema = z.object({
  captureDiagnostic: consentCaptureDiagnosticSchema.optional(),
  observationId: z.string(),
  observedAtMs: z.number().int().nonnegative(),
  // Main-frame document that produced this observation. New scanner output
  // should always retain it so ordinary redirects cannot detach typed
  // controls from the document on which they were actually observed.
  // Consent proof is bound to the committed browser document URL. Preserve
  // ordinary long redirect URLs instead of failing the whole evidence lane.
  // The 2,000-character cap matches other retained canonical URL surfaces.
  documentUrl: z.string().max(2_000).optional(),
  documentIdentity: browserDocumentIdentitySchema.optional(),
  // Taken atomically with the DOM inventory, never inferred from a screenshot.
  // Loading documents cannot establish absence; visible positive evidence is
  // still eligible through the existing structured geometry proof.
  documentReadyState: z.enum(["loading", "interactive", "complete"]).optional(),
  // Explicitly distinguishes a completed negative from an incomplete capture.
  // Older bundles may omit these fields and continue using basis/timing data.
  captureStatus: z.enum(["observed", "no_evidence", "incomplete"]).optional(),
  // Typed outcome of the bounded first-layer inventory itself. This is kept
  // separate from the eventual WC01 assessment because geometry, document
  // binding, and coordinator verification still govern whether an empty
  // inventory can become a factual `not_observed` result.
  inventoryOutcome: z.enum([
    "complete_with_controls",
    "complete_empty",
    "partial",
    "timed_out",
    "frame_inaccessible",
    "document_mismatch",
    "geometry_unavailable",
    "no_go",
  ]).optional(),
  captureDiagnostics: z.object({
    completedChannels: z.array(z.enum([
      "screenshot",
      "accessibility_tree",
      "dom_inventory",
      "dom_snapshot",
      "geometry",
      "network_cmp",
    ])).max(8).default([]),
    timedOutChannels: z.array(z.enum([
      "screenshot",
      "accessibility_tree",
      "dom_inventory",
      "dom_snapshot",
      "geometry",
      "network_cmp",
    ])).max(8).default([]),
    failedChannels: z.array(z.enum([
      "screenshot",
      "accessibility_tree",
      "dom_inventory",
      "dom_snapshot",
      "geometry",
      "network_cmp",
    ])).max(8).default([]),
  }).optional(),
  boundedSameSessionRecoveryOutcome: z.enum([
    "completed",
    "screenshot_failed",
    "inventory_incomplete",
    "geometry_incomplete",
    "geometry_budget_unavailable",
  ]).optional(),
  likelyPresent: z.boolean(),
  basis: z.array(z.string()),
  textExcerpt: z.string().optional(),
  layerInspected: z.enum(["first_layer", "unknown"]).optional(),
  visibleChoiceLabels: z.array(z.string().max(120)).default([]),
  defaultToggleStatesObserved: z.boolean().nullable().optional(),
  nonEssentialDefaultsOff: z.boolean().nullable().optional(),
  defaultTogglePurposeLabels: z.array(z.string().max(120)).default([]),
  necessaryPreferenceSelectionObserved: z.boolean().nullable().optional(),
  necessaryPreferenceLabels: z.array(z.string().max(120)).optional(),
  precheckedOptionalPurposeCount: z.number().int().nonnegative().default(0),
  precheckedOptionalPurposeLabels: z.array(z.string().max(120)).default([]),
  acceptControlObserved: z.boolean().default(false),
  rejectControlObserved: z.boolean().default(false),
  managePreferencesControlObserved: z.boolean().default(false),
  controls: z.array(z.object({
    label: z.string().max(120),
    actionType: z.enum(["accept_all", "reject_all", "manage_preferences", "save_preferences", "do_not_sell_share", "other"]),
    tagName: z.string().max(32).optional(),
    semanticallyInteractive: z.boolean().optional(),
    domBinding: consentAccessibilityDomBindingSchema.optional(),
    role: z.string().max(64).optional(),
    presentationType: z.enum(["dedicated_button", "inline_link", "persistent_link", "unknown"]).optional(),
    placementType: z.enum(["action_cluster", "first_layer_body", "persistent_surface", "unknown"]).optional(),
    selectorHint: z.string().max(160).optional(),
    visible: z.boolean().default(true),
    layer: z.enum(["first_layer", "unknown"]).optional(),
    semanticRole: consentControlSemanticRoleSchema.optional(),
    confidence: confidenceSchema.optional(),
    nearbyConsentText: z.string().max(500).optional(),
    visibilityEvidence: z.enum(["box_model_verified", "unverified"]).optional(),
    consentContextEvidence: z.enum(["local_surface", "unverified"]).optional(),
    artifactRef: z.string().max(240).optional(),
    matchedTerm: z.string().max(120).optional(),
    matchedLocale: consentControlLocaleSchema.optional(),
    matchStrength: consentControlMatchStrengthSchema.optional(),
    classifierRegistryVersion: z.string().max(80).optional(),
    classifierReasonCodes: consentControlClassifierReasonCodesSchema,
    classifierVariant: z.string().max(80).optional(),
    linkDestination: consentControlLinkDestinationSchema.optional(),
    labelBinding: z.object({
      version: z.literal("adjacent_text_node.v1"),
      text: z.string().max(320),
    }).optional(),
  }).superRefine((control, ctx) => {
    if (control.domBinding && (control.tagName !== control.domBinding.tagName ||
        control.selectorHint !== `ax:${control.domBinding.axNodeId}` ||
        Boolean(control.domBinding.optOutControl && control.domBinding.optOutControl.accessibleLabel !== control.label) ||
        control.visibilityEvidence !== "box_model_verified" || control.consentContextEvidence !== "local_surface"))
      ctx.addIssue({code: z.ZodIssueCode.custom, message: "Native AX binding must match its exact observed control."});
  })).default([]),
  impliedConsentLanguageObserved: z.boolean().default(false).optional(),
  impliedConsentLanguageEvidence: z.array(z.object({
    classifierId: z.string().max(120),
    matchedExcerpt: z.string().max(240),
    confidence: confidenceSchema,
    observedLayer: z.enum(["first_layer", "unknown"]),
    observedAtMs: z.number().int().nonnegative().nullable().optional(),
    sourceArtifactRef: z.string().max(240),
  })).max(12).default([]).optional(),
  inventoryDiagnostics: z.object({
    candidateContainerCount: z.number().int().nonnegative(),
    candidateControlCount: z.number().int().nonnegative(),
    retainedControlCount: z.number().int().nonnegative(),
    inspectedFrameCount: z.number().int().nonnegative().optional(),
    inaccessibleFrameCount: z.number().int().nonnegative().optional(),
    blockingInaccessibleFrameCount: z.number().int().nonnegative().optional(),
    nonBlockingInaccessibleFrameCount: z.number().int().nonnegative().optional(),
    nonBlockingInaccessibleFrameReasonCodes: z.array(z.enum([
      "detached_frame",
      "canonical_embedded_media",
    ])).max(8).default([]).optional(),
    inventorySources: z.array(consentControlInventorySourceSchema).default([]),
    candidateLabels: z.array(z.string().max(120)).max(24).default([]),
    rejectionReasons: z.array(consentControlInventoryRejectionReasonSchema).default([]),
    timingMarkers: z.array(z.string().max(80)).default([]),
  }).optional(),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  confidence: confidenceSchema,
}).superRefine((observation, ctx) => {
  const diagnostic = observation.captureDiagnostic;
  if (diagnostic && (diagnostic.observationId !== observation.observationId ||
      diagnostic.inventoryObservedAtMs !== observation.observedAtMs ||
      diagnostic.documentToken !== (observation.documentIdentity?.token ?? null)))
    ctx.addIssue({code: z.ZodIssueCode.custom, message: "Capture diagnostic must bind the exact retained observation.", path: ["captureDiagnostic"]});
  if (observation.controls.some(control => control.domBinding && (
      control.domBinding.documentUrl !== observation.documentUrl ||
      control.domBinding.documentIdentity.source !== observation.documentIdentity?.source ||
      control.domBinding.documentIdentity.token !== observation.documentIdentity?.token)))
    ctx.addIssue({code: z.ZodIssueCode.custom, message: "Native AX binding must retain the observed document identity.",
      path:["controls"],params:{invariant:"native_ax_observation_document_binding"}});
});

export const collectionSurfaceObservationSchema = z.object({
  observationId: z.string(),
  observedAtMs: z.number().int().nonnegative(),
  sourceScanner: z.string(),
  scenario: z.string(),
  consentStateAtTime: consentStateSchema,
  pageUrl: z.string(),
  surfaceType: z.enum(["search", "newsletter", "contact", "account", "checkout", "generic_form", "other"]),
  controlCount: z.number().int().nonnegative(),
  fieldTypes: z.array(z.string()).default([]),
  labels: z.array(z.string()).default([]),
  hasEmailField: z.boolean().default(false),
  hasSensitiveFieldHint: z.boolean().default(false),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
});

export { COLLECTION_SURFACE_INVENTORY_VERSION, COLLECTION_SURFACE_ASSESSMENT_VERSION, MAX_COLLECTION_SURFACE_FORMS, MAX_COLLECTION_SURFACE_FIELDS_PER_FORM, MAX_COLLECTION_SURFACE_FIELDS, MAX_COLLECTION_SURFACE_CONTROL_INDEX, MAX_COLLECTION_SURFACE_INVENTORY_BYTES, collectionSurfaceSemanticCategorySchema, collectionSurfaceEvidenceRefSchema, collectionSurfaceFieldSchema, formPrivacyDisclosureSchema, collectionSurfaceFormSchema } from "./collection-surface-form";

export const collectionSurfaceInventoryCoverageSchema = z.object({
  status: z.enum(["complete", "limited", "failed"]),
  documentScope: z.literal("main_document"),
  interactionMode: z.literal("none"),
  candidateFormCount: z.number().int().nonnegative(),
  retainedFormCount: z.number().int().nonnegative().max(MAX_COLLECTION_SURFACE_FORMS),
  candidateFieldCount: z.number().int().nonnegative(),
  retainedFieldCount: z.number().int().nonnegative().max(MAX_COLLECTION_SURFACE_FIELDS),
  inspectedFormCandidateCount: z.number().int().nonnegative().max(50),
  inspectedFieldCandidateCount: z.number().int().nonnegative().max(250),
  candidateScanTruncated: z.boolean(),
  retentionTruncated: z.boolean(),
  reasonCodes: z.array(z.string().min(1).max(80)).max(12).default([]),
}).strict();

export const collectionSurfaceInventorySchema = z.object({
  contractVersion: z.literal(COLLECTION_SURFACE_INVENTORY_VERSION),
  inventoryId: z.string().min(1).max(120),
  sourceLane: z.literal("runtime_evidence"),
  sourceScanner: z.string().min(1).max(80),
  scenario: z.string().min(1).max(80),
  observedAtMs: z.number().int().nonnegative(),
  consentStateAtTime: consentStateSchema,
  pageUrl: z.string().min(1).max(500),
  coverage: collectionSurfaceInventoryCoverageSchema,
  forms: z.array(collectionSurfaceFormSchema).max(MAX_COLLECTION_SURFACE_FORMS),
  evidenceRefs: z.array(collectionSurfaceEvidenceRefSchema).max(8).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
}).strict().superRefine((inventory, context) => {
  const retainedFieldCount = inventory.forms.reduce((total, form) => total + form.fields.length, 0);
  const disclosureBytes = inventory.forms.reduce((total, form) => total + (form.privacyDisclosure ? new TextEncoder().encode(JSON.stringify(form.privacyDisclosure)).byteLength : 0), 0);
  if (disclosureBytes > 1024) context.addIssue({ code: z.ZodIssueCode.custom, message: "Form disclosures exceed the page byte limit", path: ["forms"] });
  if (inventory.coverage.retainedFormCount !== inventory.forms.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "coverage.retainedFormCount must equal the retained forms array length",
      path: ["coverage", "retainedFormCount"],
    });
  }
  if (inventory.coverage.retainedFieldCount !== retainedFieldCount) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "coverage.retainedFieldCount must equal all retained form fields",
      path: ["coverage", "retainedFieldCount"],
    });
  }
  if (retainedFieldCount > MAX_COLLECTION_SURFACE_FIELDS) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Collection surface inventory cannot retain more than ${MAX_COLLECTION_SURFACE_FIELDS} fields`,
      path: ["forms"],
    });
  }
  if (new TextEncoder().encode(JSON.stringify(inventory)).byteLength > MAX_COLLECTION_SURFACE_INVENTORY_BYTES) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Collection surface inventory exceeds ${MAX_COLLECTION_SURFACE_INVENTORY_BYTES} serialized bytes`,
    });
  }
});

export const collectionSurfaceAssessmentSchema = z.object({
  contractVersion: z.literal(COLLECTION_SURFACE_ASSESSMENT_VERSION),
  scanId: z.string().min(1).max(160),
  assessedAt: z.string().datetime(),
  assessmentStatus: z.enum(["observed", "not_observed", "limited", "not_testable"]),
  sourceInventoryContractVersion: z.literal(COLLECTION_SURFACE_INVENTORY_VERSION).nullable(),
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  sourceLane: z.literal("runtime_evidence"),
  pageUrl: z.string().min(1).max(500).nullable(),
  coverage: collectionSurfaceInventoryCoverageSchema.nullable(),
  forms: z.array(collectionSurfaceFormSchema).max(MAX_COLLECTION_SURFACE_FORMS),
  limitationKeys: z.array(z.string().min(1).max(80)).max(12).default([]),
  evidenceRefs: z.array(z.string().min(1).max(240)).max(12).default([]),
  productionProjectable: z.literal(true),
}).strict();

const transportUrlSchema = z.string().max(500);
const transportSchemeSchema = z.enum(["http", "https", "other", "unknown"]);
const transportProbeErrorCategorySchema = z.enum([
  "dns_failure",
  "connection_failure",
  "tls_or_certificate_failure",
  "timeout",
  "http_error",
  "unsupported_url",
  "unknown",
]);
export const transportHttpProbeOutcomeSchema = z.enum([
  "redirected_to_https",
  "plaintext_response_served",
  "http_request_rejected",
  "probe_failed",
]);

export const transportSecuritySubresourceSchema = z.object({
  url: transportUrlSchema,
  hostname: z.string().max(255).optional(),
  pageUrl: transportUrlSchema.optional(),
  resourceType: z.string().max(80).optional(),
  disposition: z.enum(["loaded", "blocked"]),
  evidenceSource: z.enum(["network_request", "request_failed", "console", "dom"]),
});

export { CALIFORNIA_TRANSPORT_ACTION, CALIFORNIA_TRANSPORT_FINDING_ID, CALIFORNIA_TRANSPORT_SIGNAL, CALIFORNIA_TRANSPORT_SUMMARY,
  CALIFORNIA_TRANSPORT_TITLE, californiaTransportProjectionSchema, definitiveTransportCertificateErrorSchema, transportPersonalDataCategories,
  type CaliforniaTransportDefect, type CaliforniaTransportProjection } from "./california-transport-security";
export const transportSecurityFormObservationSchema = z.object({
  formId: z.string(),
  pageUrl: transportUrlSchema,
  pageScheme: transportSchemeSchema,
  method: z.string().max(16),
  actionPresent: z.boolean(),
  actionUrl: transportUrlSchema.optional(),
  actionScheme: transportSchemeSchema,
  resolvesToHttps: z.boolean(),
  insecureTransportObserved: z.boolean(),
  fieldTypes: z.array(z.string().max(40)).max(24).default([]),
  personalDataFieldCategories: z.array(transportPersonalDataCategorySchema).max(12).optional(),
  hasEmailField: z.boolean().default(false),
  hasSensitiveFieldHint: z.boolean().default(false),
});

const transportCertificateObservationSchema = z.object({
  inputUrl: transportUrlSchema,
  validCertificate: z.boolean().optional(),
  negotiatedProtocol: z.enum(["TLSv1", "TLSv1.1", "TLSv1.2", "TLSv1.3"]).optional(),
  validationError: definitiveTransportCertificateErrorSchema.optional(),
  subject: z.string().max(240).optional(),
  issuer: z.string().max(240).optional(),
  validFrom: z.string().max(40).optional(),
  validTo: z.string().max(40).optional(),
  chainCertificateCount: z.number().int().nonnegative().max(32).optional(),
});

export const transportSecurityObservationSchema = z.object({
  observationId: z.string(),
  observedAtMs: z.number().int().nonnegative(),
  sourceScanner: z.string(),
  scenario: z.string(),
  requestedUrl: transportUrlSchema,
  normalizedUrl: transportUrlSchema,
  requestedScheme: transportSchemeSchema,
  finalUrl: transportUrlSchema.optional(),
  finalScheme: transportSchemeSchema,
  sampledPageUrls: z.array(transportUrlSchema).max(20).default([]),
  pageHttpsObserved: z.boolean(),
  httpProbe: z.object({
    attempted: z.boolean(),
    inputUrl: transportUrlSchema.optional(),
    status: z.number().int().optional(),
    finalUrl: transportUrlSchema.optional(),
    finalScheme: transportSchemeSchema.optional(),
    redirectChain: z.array(transportUrlSchema).max(12).default([]),
    redirectedToHttps: z.boolean().optional(),
    outcome: transportHttpProbeOutcomeSchema.optional(),
    errorCategory: transportProbeErrorCategorySchema.optional(),
    errorMessage: z.string().max(240).optional(),
  }),
  tlsProbe: z.object({
    attempted: z.boolean(),
    inputUrl: transportUrlSchema.optional(),
    validCertificate: z.boolean().optional(),
    negotiatedProtocol: transportCertificateObservationSchema.shape.negotiatedProtocol,
    finalUrl: transportUrlSchema.optional(),
    certificateSubject: z.string().max(240).optional(),
    certificateIssuer: z.string().max(240).optional(),
    certificateValidFrom: z.string().max(40).optional(),
    certificateValidTo: z.string().max(40).optional(),
    certificateChainCount: z.number().int().nonnegative().max(32).optional(),
    errorCategory: transportProbeErrorCategorySchema.optional(),
    errorMessage: z.string().max(240).optional(),
  }),
  tlsCertificateObservations: z.array(transportCertificateObservationSchema).max(4).default([]),
  mixedContent: z.object({
    activeFormResources: z.array(z.object({
      documentUrl: transportUrlSchema, resourceUrl: transportUrlSchema, kind: z.enum(["script", "stylesheet"]),
      requestId: z.string().min(1).max(160),
    }).strict()).max(25).optional(),
    loadedHttpSubresources: z.array(transportSecuritySubresourceSchema).max(25).default([]),
    blockedHttpSubresources: z.array(transportSecuritySubresourceSchema).max(25).default([]),
    observedCount: z.number().int().nonnegative(),
  }),
  formTransports: z.array(transportSecurityFormObservationSchema).max(40).default([]),
  summary: z.object({
    scannedPagesUseHttps: z.boolean().optional(),
    validTlsCertificate: z.boolean().optional(),
    httpRedirectsToHttps: z.boolean().optional(),
    httpProbeOutcome: transportHttpProbeOutcomeSchema.optional(),
    formInventoryState: z.enum(["complete", "limited"]).optional(),
    mixedContentObserved: z.boolean(),
    insecureFormTransportObserved: z.boolean(),
  }),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
});

export function classifyTransportHttpProbeOutcome(input: {
  attempted: boolean;
  errorCategory?: z.infer<typeof transportProbeErrorCategorySchema>;
  finalScheme?: z.infer<typeof transportSchemeSchema>;
  redirectedToHttps?: boolean;
  status?: number;
}): z.infer<typeof transportHttpProbeOutcomeSchema> {
  if (!input.attempted || input.errorCategory) {
    return "probe_failed";
  }
  if (input.redirectedToHttps === true || input.finalScheme === "https") {
    return "redirected_to_https";
  }
  if (
    input.finalScheme === "http" &&
    typeof input.status === "number" &&
    input.status >= 200 &&
    input.status < 300
  ) {
    return "plaintext_response_served";
  }
  if (typeof input.status === "number") {
    return "http_request_rejected";
  }
  return "probe_failed";
}

export const consentInteractionEventSchema = runtimeEvidenceEventSchema.extend({
  eventType: z.literal("consent_interaction"),
  action: z.enum(["accept", "reject", "settings", "close", "unknown"]),
  selector: z.string().optional(),
  text: z.string().optional(),
});

export const artifactRefSchema = z.object({
  artifactId: z.string(),
  artifactType: z.enum(["screenshot", "dom_snapshot", "json", "cookie_snapshot", "storage_snapshot", "network_archive", "console_debug", "other"]),
  path: z.string().optional(),
  storageKey: z.string().optional(),
  createdAt: z.string().optional(),
  observedAtMs: z.number().int().nonnegative().optional(),
  sourceScanner: z.string().optional(),
  scenario: z.string().optional(),
  sensitivity: z.enum(["safe", "redacted", "internal_only"]).default("safe"),
  redactionStatus: z.enum(["not_needed", "redacted", "internal_only"]).default("not_needed"),
  relatedEventIds: z.array(z.string()).default([]),
  label: z.string().optional(),
});

export const consentFlowScenarioSchema = z.enum([
  "baseline_pre_consent",
  "reject_all_flow",
  "accept_all_flow",
  "preference_center",
  "gpc_enabled",
  "privacy_opt_out_flow",
  "form_collection_probe",
  "accessibility_probe",
]);

export const consentScenarioPlanningModeSchema = z.enum([
  "legacy_sequential",
  "planned_parallel",
]);

export const consentScenarioPolicyPlanningStatusSchema = z.enum([
  "policy_surface_ready_for_planning",
  "policy_surface_not_ready_for_planning",
  "policy_surface_unavailable",
]);

export const consentScenarioStatusSchema = z.enum([
  "planned",
  "completed",
  "failed",
  "skipped",
]);

export const consentScenarioSkipReasonSchema = z.enum([
  "baseline_required",
  "cmp_or_banner_not_observed",
  "action_candidate_not_observed",
  "privacy_control_not_observed",
  "profile_not_enabled",
  "capture_replay_not_enabled",
  "budget_exhausted",
  "deadline_hit",
  "policy_surface_not_ready_for_planning",
  "unsupported_in_legacy_mode",
]);

export const consentActionTypeSchema = z.enum([
  "accept_all",
  "reject_all",
  "manage_preferences",
  "save_preferences",
  "close_banner",
  "reopen_preferences",
  "do_not_sell_share",
  "unknown",
]);

export const consentActionCandidateSchema = z.object({
  actionId: z.string(),
  actionType: consentActionTypeSchema,
  labelText: z.string(),
  normalizedLabel: z.string(),
  selectorSummary: z.string().optional(),
  domLocation: z.string().optional(),
  contextTextExcerpt: z.string().max(500).optional(),
  frameContext: z.object({
    frameKind: z.enum(["main_frame", "sub_frame"]),
    frameUrl: z.string().optional(),
    frameName: z.string().optional(),
  }).optional(),
  visible: z.boolean().default(true),
  enabled: z.boolean().default(true),
  confidence: confidenceSchema,
  semanticRole: consentControlSemanticRoleSchema.optional(),
  matchedTerm: z.string().max(120).optional(),
  matchedLocale: consentControlLocaleSchema.optional(),
  matchStrength: consentControlMatchStrengthSchema.optional(),
  classifierReasonCodes: consentControlClassifierReasonCodesSchema,
  classifierVariant: z.string().max(80).optional(),
  detectionMethod: z.enum([
    "deterministic_text",
    "role_button",
    "aria_label",
    "css_selector",
    "nano_assisted_ui_classification",
    "manual_fixture",
  ]),
  shouldClick: z.boolean().default(false),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  screenshotArtifactRefs: z.array(artifactRefSchema).default([]),
  assistMetadata: z.array(z.object({
    assistId: z.string(),
    modelAssistProvider: z.string().min(1).max(120),
    modelAssistRole: z.enum(["extraction", "review", "escalation"]).optional(),
    requestedModel: z.string().min(1).max(120).optional(),
    resolvedModel: z.string().min(1).max(120).optional(),
    assistType: z.literal("consent_ui_classification"),
    confidence: confidenceSchema,
    uncertaintyNotes: z.array(z.string()).default([]),
    usedForFinalFinding: z.literal(false).default(false),
  })).default([]),
});

export const consentActionAttemptSchema = z.object({
  attemptId: z.string(),
  actionType: consentActionTypeSchema,
  attempted: z.boolean(),
  succeeded: z.boolean(),
  failureReason: z.string().optional(),
  actionProof: z.object({
    proofVersion: z.literal("consent_action_proof.v1").default("consent_action_proof.v1"),
    candidateObserved: z.boolean(),
    candidateActionId: z.string().optional(),
    candidateLabelText: z.string().optional(),
    candidateNormalizedActionType: consentActionTypeSchema.optional(),
    candidateSelectorSummary: z.string().optional(),
    candidateConfidence: confidenceSchema.optional(),
    candidateDetectionMethod: z.string().optional(),
    actionPath: z.enum([
      "direct_action",
      "preference_center_reject_all_save",
      "preference_center_toggle_save",
      "preference_center_unresolved",
      "privacy_opt_out_form",
      "not_attempted",
    ]).optional(),
    cmpFamily: z.string().optional(),
    cmpProvider: z.string().optional(),
    frameContext: z.object({
      frameKind: z.enum(["main_frame", "sub_frame"]),
      frameUrl: z.string().optional(),
      frameName: z.string().optional(),
    }).optional(),
    attemptedStatus: z.enum(["not_attempted", "attempted_succeeded", "attempted_failed"]),
    failureReason: z.string().optional(),
    actionTimestampMs: z.number().int().nonnegative().optional(),
    postClickSettleMs: z.number().int().nonnegative().optional(),
    beforeScreenshotRef: artifactRefSchema.optional(),
    afterScreenshotRef: artifactRefSchema.optional(),
    beforeDomRef: artifactRefSchema.optional(),
    afterDomRef: artifactRefSchema.optional(),
    beforeDomExcerpt: z.string().max(1000).optional(),
    afterDomExcerpt: z.string().max(1000).optional(),
    preActionConsentStateMarkers: z.array(z.string().max(180)).default([]),
    postActionConsentStateMarkers: z.array(z.string().max(180)).default([]),
    evidenceRefs: z.array(evidenceRefSchema).default([]),
  }).optional(),
  viaPreferenceCenter: z.boolean().optional(),
  preferenceCenterTraversal: z.object({
    traversalId: z.string(),
    firstLayerActionId: z.string().optional(),
    opened: z.boolean(),
    openSucceeded: z.boolean(),
    secondLayerObserved: z.boolean(),
    secondLayerControlCount: z.number().int().nonnegative(),
    rejectAllControlObserved: z.boolean(),
    saveChoicesControlObserved: z.boolean(),
    acceptAllControlObserved: z.boolean(),
    categoryTogglesObserved: z.number().int().nonnegative(),
    attemptedDisableCategoryToggles: z.boolean().default(false),
    disabledCategoryToggles: z.number().int().nonnegative().default(0),
    attemptedRejectViaPreferenceCenter: z.boolean(),
    attemptedSaveChoices: z.boolean(),
    succeeded: z.boolean(),
    failureReason: z.string().optional(),
    confidence: confidenceSchema,
    evidenceRefs: z.array(evidenceRefSchema).default([]),
    screenshotArtifactRefs: z.array(artifactRefSchema).default([]),
    domArtifactRefs: z.array(artifactRefSchema).default([]),
  }).optional(),
  beforeScreenshotRef: artifactRefSchema.optional(),
  afterScreenshotRef: artifactRefSchema.optional(),
  beforeDomRef: artifactRefSchema.optional(),
  afterDomRef: artifactRefSchema.optional(),
  bannerPresentBefore: z.boolean().optional(),
  bannerPresentAfter: z.boolean().optional(),
  timestampMs: z.number().int().nonnegative(),
  scenario: consentFlowScenarioSchema,
  evidenceRefs: z.array(evidenceRefSchema).default([]),
});

export const journeyPhaseDeltaSchema = z.object({
  journeyKey: z.string(),
  displayName: z.string().optional(),
  vendor: z.string().optional(),
  product: z.string().optional(),
  cookieName: z.string().optional(),
  endpointHostname: z.string().optional(),
  observedPreConsent: z.boolean().default(false),
  observedAfterReject: z.boolean().default(false),
  observedAfterAccept: z.boolean().default(false),
  persistedAfterReject: z.boolean().default(false),
  suppressedAfterReject: z.boolean().default(false),
  appearedOnlyAfterAccept: z.boolean().default(false),
  expandedAfterAccept: z.boolean().default(false),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
});

export const consentFlowComparisonSchema = z.object({
  comparisonId: z.string(),
  comparedScenarios: z.enum([
    "fresh_pre_consent_vs_after_reject",
    "fresh_pre_consent_vs_after_accept",
    "after_reject_vs_after_accept",
    "fresh_pre_consent_vs_gpc_enabled",
    "fresh_pre_consent_vs_privacy_opt_out",
  ]),
  vendorsPersistingAfterReject: z.array(z.string()).default([]),
  vendorsSuppressedAfterReject: z.array(z.string()).default([]),
  vendorsAppearingOnlyAfterAccept: z.array(z.string()).default([]),
  vendorsPersistingAfterGpc: z.array(z.string()).default([]),
  vendorsSuppressedAfterGpc: z.array(z.string()).default([]),
  cookiesPersistingAfterReject: z.array(z.string()).default([]),
  cookiesSetAfterAccept: z.array(z.string()).default([]),
  cookiesPersistingAfterGpc: z.array(z.string()).default([]),
  cookiesSuppressedAfterGpc: z.array(z.string()).default([]),
  collectionEndpointsPersistingAfterReject: z.array(z.string()).default([]),
  collectionEndpointsSuppressedAfterReject: z.array(z.string()).default([]),
  collectionEndpointsAppearingOnlyAfterAccept: z.array(z.string()).default([]),
  collectionEndpointsPersistingAfterGpc: z.array(z.string()).default([]),
  collectionEndpointsSuppressedAfterGpc: z.array(z.string()).default([]),
  requestCountDeltaByVendor: z.record(z.number()).default({}),
  cookieCountDeltaByVendor: z.record(z.number()).default({}),
  journeyPhaseDeltas: z.array(journeyPhaseDeltaSchema).default([]),
  comparableMeasurement: z.object({
    comparable: z.boolean(),
    reason: z.string().optional(),
    preActionWindow: z.object({
      scenario: consentFlowScenarioSchema,
      consentStateAtEnd: consentStateSchema,
      startedAtMs: z.number().int().nonnegative(),
      completedAtMs: z.number().int().nonnegative(),
      networkEventCount: z.number().int().nonnegative(),
      cookieEventCount: z.number().int().nonnegative(),
    }),
    postActionWindow: z.object({
      scenario: consentFlowScenarioSchema,
      consentStateAtEnd: consentStateSchema,
      startedAtMs: z.number().int().nonnegative(),
      completedAtMs: z.number().int().nonnegative(),
      networkEventCount: z.number().int().nonnegative(),
      cookieEventCount: z.number().int().nonnegative(),
    }),
    rejectActionEvent: z.object({
      attemptId: z.string().optional(),
      attempted: z.boolean(),
      succeeded: z.boolean(),
      failureReason: z.string().optional(),
      actionTimestampMs: z.number().int().nonnegative().optional(),
      postClickSettleMs: z.number().int().nonnegative().optional(),
      proofAvailable: z.boolean(),
    }).optional(),
  }).optional(),
  confidence: confidenceSchema,
  coverageLimitations: z.array(z.object({
    limitationKey: z.string(),
    description: z.string(),
    affectedFindingKeys: z.array(z.string()).default([]),
    sourceModulesRequired: z.array(z.string()).default([]),
    sourceModulesPresent: z.array(z.string()).default([]),
  })).default([]),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
});

export const consentFlowObservationSchema = z.object({
  observationId: z.string(),
  sourceScanner: z.string().default("consent_flow_runtime"),
  scenario: consentFlowScenarioSchema,
  consentStateAtTime: consentStateSchema,
  bannerLikelyPresent: z.boolean(),
  actionCandidates: z.array(consentActionCandidateSchema).default([]),
  actionAttempts: z.array(consentActionAttemptSchema).default([]),
  textExcerpt: z.string().optional(),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  artifactRefs: z.array(artifactRefSchema).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema.default("direct"),
});

const consentScenarioNodeBaseSchema = z.object({
  scenario: consentFlowScenarioSchema,
  actionType: consentActionTypeSchema.optional(),
  targetUrl: z.string().optional(),
  reasonCodes: z.array(z.string().max(120)).default([]),
});

export const consentScenarioPlanArtifactSchema = z.object({
  artifactVersion: z.literal("consent_scenario_plan.v1"),
  sourceScanner: z.literal("consent_flow_runtime"),
  planningMode: consentScenarioPlanningModeSchema,
  generatedAt: z.string(),
  sourceUrl: z.string(),
  normalizedUrl: z.string(),
  policyPlanningStatus: consentScenarioPolicyPlanningStatusSchema,
  deadlines: z.object({
    policyPlanningDeadlineMs: z.number().int().nonnegative().optional(),
    consentFlowDeadlineMs: z.number().int().positive().optional(),
    scenarioConcurrency: z.number().int().positive().optional(),
  }),
  plannedScenarios: z.array(consentScenarioNodeBaseSchema),
  skippedScenarios: z.array(consentScenarioNodeBaseSchema.extend({
    skipReason: consentScenarioSkipReasonSchema,
  })).default([]),
  plannerInputs: z.object({
    baselineScenario: consentFlowScenarioSchema,
    captureReplay: z.boolean().default(false),
    seededPrivacyControlUrlCount: z.number().int().nonnegative().default(0),
    policyPrivacyControlUrlCount: z.number().int().nonnegative().default(0),
    baselineActionCandidateCount: z.number().int().nonnegative().default(0),
    baselineLikelyBannerPresent: z.boolean().default(false),
    baselineCmpEvidenceObserved: z.boolean().default(false),
  }),
  notes: z.array(z.string().max(240)).default([]),
});

export const consentScenarioExecutionArtifactSchema = z.object({
  artifactVersion: z.literal("consent_scenario_execution.v1"),
  sourceScanner: z.literal("consent_flow_runtime"),
  planningMode: consentScenarioPlanningModeSchema,
  generatedAt: z.string(),
  sourceUrl: z.string(),
  normalizedUrl: z.string(),
  policyPlanningStatus: consentScenarioPolicyPlanningStatusSchema,
  healthSummary: z.object({
    completed: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
    comparisonEligible: z.number().int().nonnegative(),
    deadlineHit: z.boolean(),
    policyLate: z.boolean(),
  }),
  scenarios: z.array(consentScenarioNodeBaseSchema.extend({
    status: consentScenarioStatusSchema,
    startedAtMs: z.number().int().nonnegative().optional(),
    completedAtMs: z.number().int().nonnegative().optional(),
    durationMs: z.number().int().nonnegative().optional(),
    phaseTimings: z.array(z.object({
      label: z.string().min(1).max(80),
      durationMs: z.number().int().nonnegative(),
      detail: z.string().max(240).optional(),
    })).max(40).default([]),
    actionProofStatus: z.enum([
      "not_required",
      "attempted_succeeded",
      "attempted_failed",
      "not_attempted",
      "not_available",
    ]),
    comparisonEligible: z.boolean().default(false),
    deadlineHit: z.boolean().default(false),
    failureReason: z.string().max(240).optional(),
    error: z.string().max(500).optional(),
  })),
  notes: z.array(z.string().max(240)).default([]),
});

export const consentFlowTraceArtifactSchema = z.object({
  artifactVersion: z.literal("consent_flow_trace.v1"),
  sourceScanner: z.literal("consent_flow_runtime"),
  generatedAt: z.string(),
  sourceUrl: z.string(),
  normalizedUrl: z.string(),
  planningMode: consentScenarioPlanningModeSchema,
  scenarioNodes: z.array(z.object({
    scenario: consentFlowScenarioSchema,
    status: consentScenarioStatusSchema,
    plannedReasonCodes: z.array(z.string().max(120)).default([]),
    actionProofStatus: z.string().max(80),
    comparisonEligible: z.boolean(),
    coverageAreas: z.array(z.string().max(120)).default([]),
    evidenceRefIds: z.array(z.string().max(160)).default([]),
    artifactRefIds: z.array(z.string().max(160)).default([]),
    signalSummary: z.object({
      networkEvents: z.number().int().nonnegative().default(0),
      cookieEvents: z.number().int().nonnegative().default(0),
      actionCandidates: z.number().int().nonnegative().default(0),
      actionAttempts: z.number().int().nonnegative().default(0),
    }),
  })),
  decisionEdges: z.array(z.object({
    from: consentFlowScenarioSchema,
    to: consentFlowScenarioSchema,
    decision: z.enum(["planned", "skipped", "failed"]),
    reasonCodes: z.array(z.string().max(120)).default([]),
  })).default([]),
  coverageTrace: z.array(z.object({
    coverageArea: z.string().max(120),
    status: z.enum(["testable", "not_testable", "not_observed", "skipped"]),
    supportingScenarios: z.array(consentFlowScenarioSchema).default([]),
    supportingComparisonIds: z.array(z.string().max(160)).default([]),
    limitationKeys: z.array(z.string().max(160)).default([]),
  })).default([]),
  artifactRefIds: z.array(z.string().max(160)).default([]),
  notes: z.array(z.string().max(240)).default([]),
});

export const consentScenarioShadowCompareArtifactSchema = z.object({
  artifactVersion: z.literal("consent_scenario_shadow_compare.v1"),
  sourceScanner: z.literal("consent_flow_runtime"),
  generatedAt: z.string(),
  profile: z.string(),
  summary: z.object({
    urlsScanned: z.number().int().nonnegative(),
    succeeded: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
    truePlannedRegressionSites: z.number().int().nonnegative().default(0),
    stalePairSites: z.number().int().nonnegative().default(0),
    liveVarianceSuspectedSites: z.number().int().nonnegative().default(0),
    unstablePairRefreshSites: z.number().int().nonnegative().default(0),
    p50DurationDeltaMs: z.number().int().optional(),
    p90DurationDeltaMs: z.number().int().optional(),
    p50DurationImprovementPct: z.number().optional(),
    p90DurationImprovementPct: z.number().optional(),
    sameOrBetterLaneCoverage: z.boolean(),
    noNewProductionFacingOutputs: z.boolean(),
    completePlannedArtifacts: z.boolean(),
    traceComplete: z.boolean(),
    increasedAmbiguitySites: z.number().int().nonnegative(),
  }),
  sites: z.array(z.object({
    url: z.string(),
    normalizedUrl: z.string().optional(),
    legacyScanId: z.string().optional(),
    plannedScanId: z.string().optional(),
    status: z.enum(["completed", "failed"]),
    failureReason: z.string().max(500).optional(),
    durationMs: z.object({
      legacy: z.number().int().nonnegative().optional(),
      planned: z.number().int().nonnegative().optional(),
      delta: z.number().int().optional(),
      improvementPct: z.number().optional(),
    }),
    moduleStatuses: z.object({
      legacyConsentFlow: z.string().optional(),
      plannedConsentFlow: z.string().optional(),
    }),
    pairFreshness: z.object({
      legacyStartedAt: z.string().optional(),
      plannedStartedAt: z.string().optional(),
      legacyCompletedAt: z.string().optional(),
      plannedCompletedAt: z.string().optional(),
      captureGapMs: z.number().int().nonnegative().optional(),
      maxFreshPairGapMs: z.number().int().nonnegative(),
      status: z.enum(["fresh_pair", "stale_pair", "unknown_pair"]),
      reasonCodes: z.array(z.string().max(120)).default([]),
    }),
    laneCoverage: z.object({
      legacy: z.array(z.string().max(120)).default([]),
      planned: z.array(z.string().max(120)).default([]),
      missingInPlanned: z.array(z.string().max(120)).default([]),
      additionalInPlanned: z.array(z.string().max(120)).default([]),
      sameOrBetter: z.boolean(),
    }),
    actionAttempts: z.object({
      legacy: z.object({
        total: z.number().int().nonnegative(),
        attempted: z.number().int().nonnegative(),
        succeeded: z.number().int().nonnegative(),
        failed: z.number().int().nonnegative(),
        notAttempted: z.number().int().nonnegative(),
      }),
      planned: z.object({
        total: z.number().int().nonnegative(),
        attempted: z.number().int().nonnegative(),
        succeeded: z.number().int().nonnegative(),
        failed: z.number().int().nonnegative(),
        notAttempted: z.number().int().nonnegative(),
      }),
    }),
    comparisons: z.object({
      legacyComparable: z.number().int().nonnegative(),
      plannedComparable: z.number().int().nonnegative(),
      plannedNotComparableReasons: z.array(z.string().max(160)).default([]),
      increasedAmbiguity: z.boolean(),
    }),
    artifacts: z.object({
      plan: z.boolean(),
      execution: z.boolean(),
      trace: z.boolean(),
      allInternalOnly: z.boolean(),
      pathsUnique: z.boolean(),
    }),
    trace: z.object({
      scenarioNodeCount: z.number().int().nonnegative(),
      coverageAreaCount: z.number().int().nonnegative(),
      complete: z.boolean(),
    }),
    notTestableReasons: z.array(z.string().max(160)).default([]),
    productionOutputInvariant: z.object({
      noNewProductionFacingOutputs: z.boolean(),
      blockingReasons: z.array(z.string().max(240)).default([]),
    }),
    validationOutcome: z.object({
      category: z.enum([
        "healthy",
        "long_tail_only",
        "scanner_failure",
        "stale_pair",
        "live_variance_suspected",
        "true_planned_regression",
      ]),
      refreshRecommended: z.boolean(),
      reasonCodes: z.array(z.string().max(160)).default([]),
    }),
    longTailDiagnostic: z.object({
      plannedLongTail: z.boolean(),
      thresholdMs: z.number().int().nonnegative(),
      topScenario: consentFlowScenarioSchema.optional(),
      topScenarioStatus: consentScenarioStatusSchema.optional(),
      topScenarioDurationMs: z.number().int().nonnegative().optional(),
      topPhaseScenario: consentFlowScenarioSchema.optional(),
      topPhaseLabel: z.string().min(1).max(80).optional(),
      topPhaseDurationMs: z.number().int().nonnegative().optional(),
      topPhaseDetail: z.string().max(240).optional(),
      bottleneckReasonCodes: z.array(z.string().max(120)).default([]),
      bottleneckBuckets: z.array(z.object({
        bucket: z.string().min(1).max(80),
        totalMs: z.number().int().nonnegative(),
        occurrences: z.number().int().nonnegative(),
      })).max(8).default([]),
      scenarioDurations: z.array(z.object({
        scenario: consentFlowScenarioSchema,
        status: consentScenarioStatusSchema,
        durationMs: z.number().int().nonnegative().optional(),
        deadlineHit: z.boolean().default(false),
      })).max(10).default([]),
      phaseHotspots: z.array(z.object({
        scenario: consentFlowScenarioSchema,
        label: z.string().min(1).max(80),
        durationMs: z.number().int().nonnegative(),
      })).max(8).default([]),
    }).optional(),
  })).default([]),
  notes: z.array(z.string().max(240)).default([]),
});

export const consentActionRecipeResearchArtifactSchema = z.object({
  artifactVersion: z.literal("consent_action_recipe_research.v1"),
  sourceScanner: z.literal("consent_flow_runtime"),
  generatedAt: z.string(),
  sourceUrl: z.string(),
  normalizedUrl: z.string(),
  planningMode: consentScenarioPlanningModeSchema,
  baseline: z.object({
    scenario: z.literal("baseline_pre_consent"),
    candidateCount: z.number().int().nonnegative(),
    retainedCandidateCount: z.number().int().nonnegative(),
    candidates: z.array(z.object({
      candidateId: z.string().max(160),
      labelText: z.string().max(180),
      normalizedLabel: z.string().max(180),
      href: z.string().max(500).optional(),
      domLocation: z.string().max(160).optional(),
      frameKind: z.enum(["main_frame", "sub_frame"]).optional(),
      frameUrl: z.string().max(500).optional(),
      reasonCodes: z.array(z.string().max(120)).default([]),
      suggestedScenario: consentFlowScenarioSchema.optional(),
      confidence: confidenceSchema,
    })).default([]),
  }),
  hypotheses: z.array(z.object({
    hypothesisId: z.string().max(160),
    scenario: consentFlowScenarioSchema,
    actionType: consentActionTypeSchema.optional(),
    directNavigationUrl: z.string().max(500).optional(),
    candidateIds: z.array(z.string().max(160)).default([]),
    reasonCodes: z.array(z.string().max(120)).default([]),
    confidence: confidenceSchema,
  })).default([]),
  outcomes: z.array(z.object({
    scenario: consentFlowScenarioSchema,
    status: consentScenarioStatusSchema.optional(),
    actionType: consentActionTypeSchema.optional(),
    attempted: z.boolean().optional(),
    succeeded: z.boolean().optional(),
    actionProofStatus: z.string().max(80).optional(),
    actionPath: z.string().max(120).optional(),
    frameUrl: z.string().max(500).optional(),
    candidateLabelText: z.string().max(180).optional(),
    comparisonEligible: z.boolean().optional(),
  })).default([]),
  hindsightMatches: z.array(z.object({
    hypothesisId: z.string().max(160),
    scenario: consentFlowScenarioSchema,
    matched: z.boolean(),
    reasonCodes: z.array(z.string().max(120)).default([]),
  })).default([]),
  notes: z.array(z.string().max(240)).default([]),
});

export const screenshotSafetyFailureCodeSchema = z.enum([
  "configuration_missing",
  "temporary_file_unavailable",
  "moderation_transport_error",
  "moderation_timeout",
  "moderation_http_error",
  "moderation_invalid_response",
  "finalization_deadline_exceeded",
]);

export const screenshotArtifactSchema = z.object({
  artifactId: z.string(),
  capturedAtMs: z.number().int().nonnegative(),
  captureMethod: z.enum([
    "primary_full_page",
    "primary_viewport_fallback",
    "primary_placeholder",
    "fresh_context_full_page",
    "fresh_context_viewport_fallback",
    "fresh_context_placeholder",
    "independent_visual_fallback_viewport",
  ]).optional(),
  path: z.string(),
  url: z.string(),
  documentIdentity: browserDocumentIdentitySchema.optional(),
  pagePhase: pagePhaseSchema,
  consentStateAtTime: consentStateSchema,
  retentionStatus: z.enum(["available", "withheld"]).optional(),
  withheldReason: z.enum(["sensitive_visual_content", "safety_check_unavailable"]).optional(),
  displayStatus: z.enum(["available", "withheld"]).optional(),
  displayWithheldReason: z.enum(["sensitive_visual_content", "safety_check_unavailable"]).optional(),
  safetyFailureCode: screenshotSafetyFailureCodeSchema.optional(),
}).superRefine((artifact, context) => {
  if (artifact.retentionStatus === "withheld" && !artifact.withheldReason) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A withheld screenshot must include a withheld reason.",
      path: ["withheldReason"],
    });
  }
  if (artifact.retentionStatus !== "withheld" && artifact.withheldReason) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A screenshot withheld reason requires withheld retention status.",
      path: ["withheldReason"],
    });
  }
  if (artifact.displayStatus === "withheld" && !artifact.displayWithheldReason) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A display-withheld screenshot must include a display-withheld reason.",
      path: ["displayWithheldReason"],
    });
  }
  if (artifact.displayStatus !== "withheld" && artifact.displayWithheldReason) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A screenshot display-withheld reason requires display-withheld status.",
      path: ["displayWithheldReason"],
    });
  }
  if (
    artifact.safetyFailureCode &&
    (artifact.displayWithheldReason ?? artifact.withheldReason) !== "safety_check_unavailable"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A screenshot safety failure code requires an unavailable safety check.",
      path: ["safetyFailureCode"],
    });
  }
});

export const homepageScreenshotStateSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("available"),
  }),
  z.object({
    status: z.literal("withheld"),
    reason: z.enum(["sensitive_visual_content", "safety_check_unavailable"]),
    failureCode: screenshotSafetyFailureCodeSchema.optional(),
  }),
]);

export const visualCaptureStatusSchema = z.enum(["available", "unavailable", "failed", "placeholder"]);
export const visualCaptureFailureReasonSchema = z.enum([
  "page_closed",
  "screenshot_timeout",
  "renderer_crash",
  "browser_crash",
  "placeholder_used",
  "skipped_by_mode",
  "unknown",
]);
export const visualCaptureSummarySchema = z.object({
  status: visualCaptureStatusSchema,
  failureReason: visualCaptureFailureReasonSchema.optional(),
  captureMethod: z.enum([
    "primary_full_page",
    "primary_viewport_fallback",
    "primary_placeholder",
    "fresh_context_full_page",
    "fresh_context_viewport_fallback",
    "fresh_context_placeholder",
    "independent_visual_fallback_viewport",
  ]).optional(),
  artifactRefs: z.array(artifactRefSchema).default([]),
  notes: z.array(z.string().max(240)).default([]),
});

export const blockingFrameChallengeSchema = z.object({
  policyVersion: z.literal("blocking_frame_challenge.v1"),
  frameUrl: z.string().url().max(2000),
  viewportCoverage: z.number().finite().min(0).max(1),
  hitTestSamples: z.literal(5),
  hitTestMatches: z.number().int().min(0).max(5),
  screenshotArtifactRef: z.string().min(1),
});

export const domSnapshotArtifactSchema = z.object({
  originalInitialOptOutSwitches: originalInitialOptOutSwitchesSchema.optional(),
  originalOneTrustSettingsEntrance: originalOneTrustSettingsEntranceSchema.optional(),
  footerOptOutObservation: consentFooterOptOutObservationSchema.optional(),
  footerOptOutCapture: consentFooterOptOutCaptureSchema.optional(),
  runtimeDocumentCapture: z.object({
    version: z.literal("runtime_document_capture.v1"),
    viewportAttempted: z.literal(true).optional(),
    viewport: z.object({
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      sizeBytes: z.number().int().positive().max(524288),
    }).strict().optional(),
    passiveStorefrontNavigation: z.object({
      version: z.literal("passive_storefront_navigation.v1"),
      sourceUrl: z.string().url().max(2000),
      sourceDocumentToken: z.string().min(1).max(160),
      destinationDocumentToken: z.string().min(1).max(160),
    }).strict().optional(),
    response: z.object({
      origin: z.string().url().max(300),
      requestUrlSha256: z.string().regex(/^[a-f0-9]{64}$/),
      status: z.number().int().min(100).max(599),
      documentToken: z.string().min(1).max(160),
      route: z.enum(["committed", "same_document"]),
      securityHeaders: documentSecurityHeadersSchema.optional(),
    }).strict().optional(),
  }).strict().optional(),
  optOutLabel: domOptOutLabelSchema.optional(),
  optOutSearch: domOptOutSearchSchema.optional(),
  blockingFrameChallenge: blockingFrameChallengeSchema.optional(),
  siteMetadata: siteMetadataSchema.optional(),
  artifactId: z.string(),
  capturedAtMs: z.number().int().nonnegative(),
  path: z.string(),
  url: z.string(),
  documentIdentity: browserDocumentIdentitySchema.optional(),
  documentLanguage: z.string().max(35).optional(),
  textExcerpt: z.string().optional(),
  pagePhase: pagePhaseSchema,
  consentStateAtTime: consentStateSchema,
}).superRefine((snapshot, context) => {
  const response = snapshot.runtimeDocumentCapture?.response;
  if (!response?.securityHeaders) return;
  if (boundRuntimeDocumentStatus(snapshot) === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["runtimeDocumentCapture", "response", "securityHeaders"],
      message: "Document response headers require the snapshot's committed Chromium loader." });
  }
  if (response.securityHeaders.status === "captured" && (response.status < 200 || response.status >= 300)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["runtimeDocumentCapture", "response", "securityHeaders"],
      message: "Captured document response headers require a successful document response." });
  }
});

export const policyCookieDisclosureObservationSchema = z.object({
  cookieName: z.string().min(1).max(200),
  provider: z.string().max(240).optional(),
  duration: z.string().max(160).optional(),
  purpose: z.string().max(640).optional(),
  category: z.enum(["essential", "non_essential", "unknown"]).default("unknown"),
  sourceUrl: z.string(),
  evidenceRef: z.string().max(240),
  parserProvenance: z.enum([
    "policy_cookie_table_dom.v1",
    "policy_cookie_table_text.v1",
  ]),
  confidence: z.number().min(0).max(1),
});

export const policyPdfSourceCoverageSchema = z.object({
  contractVersion: z.literal("policy_pdf_source_coverage.v1"),
  status: z.enum(["complete", "partial", "unknown"]),
  totalPages: z.number().int().positive().max(1_000_000).nullable(),
  extractedPages: z.number().int().nonnegative().max(12).nullable(),
  pageLimit: z.literal(12),
  characterLimit: z.literal(500_000),
  characterLimitReached: z.boolean(),
}).strict().superRefine((coverage, context) => {
  if (coverage.status === "complete" && (coverage.totalPages === null || coverage.extractedPages !== coverage.totalPages || coverage.characterLimitReached)) {
    context.addIssue({code:z.ZodIssueCode.custom,message:"Complete PDF source coverage requires all pages and no character truncation."});
  }
  if (coverage.totalPages !== null && coverage.extractedPages !== null && coverage.extractedPages > coverage.totalPages) {
    context.addIssue({code:z.ZodIssueCode.custom,message:"Extracted PDF pages cannot exceed the source page count."});
  }
});
export type PolicyPdfSourceCoverage = z.infer<typeof policyPdfSourceCoverageSchema>;

export const policyDocumentTextCoverageSchema = z.object({
  // Retention of the extracted string; source-document coverage is separate.
  status: z.enum(["complete", "truncated", "unavailable"]),
  sourceTextChars: z.number().int().nonnegative(),
  retainedTextChars: z.number().int().nonnegative(),
  limitationKeys: z.array(z.string().max(120)).max(12).default([]),
  pdfSourceCoverage: policyPdfSourceCoverageSchema.optional(),
});

/** Preserve legacy retention contracts; new PDF limits must not imply absence. */
export function hasCompletePolicySourceCoverage(coverage: z.infer<typeof policyDocumentTextCoverageSchema> | undefined): boolean {
  if (coverage?.status !== "complete") return false;
  if (coverage.pdfSourceCoverage === undefined) return true;
  const parsed = policyPdfSourceCoverageSchema.safeParse(coverage.pdfSourceCoverage);
  return parsed.success && parsed.data.status === "complete";
}

export const gdprTransparencyTopicCoverageDiagnosticSchema = z.object({
  contractVersion: z.enum(["gdpr_transparency_topic_coverage_diagnostic.v1", "gdpr_transparency_topic_coverage_diagnostic.v2"]),
  topic: z.enum([
    "controller_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "dpo_contact",
    "supervisory_authority",
    "automated_decision_making_or_profiling",
  ]),
  evaluationState: z.enum(["observed", "unknown"]),
  coverageState: z.enum(["complete", "limited"]),
  // Independent diagnostic axes. Optional for historical v1 records; neither
  // field grants absence credit or changes the conservative coverageState.
  documentRetentionState: z.enum(["complete", "truncated", "unavailable"]).optional(),
  sectionExtractionState: z.enum(["complete", "partial", "truncated", "malformed"]).optional(),
  evidenceSectionSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  sourceDocumentSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  sectionExtractionMethod: z.enum([
    "html_heading_hierarchy",
    "html_definition_pair",
    "html_labeled_block",
    "html_table_row",
    "visible_text_heading",
    "canonical_topic_window",
    "unstructured_body_window",
  ]).optional(),
  reasonCodes: z.array(z.string().max(120)).max(16).default([]),
});

export const governingPolicySelectionSchema = z.object({
  contractVersion: z.literal("governing_policy_selection.v1"),
  state: z.enum(["primary", "supporting", "ineligible"]),
  rank: z.number().int().positive().optional(),
  score: z.number().int().min(0).max(100),
  reasonCodes: z.array(z.string().max(120)).max(16).default([]),
});

export const policySurfaceObservationSchema = z.object({
  observationId: z.string(),
  californiaChoiceBarrier: californiaChoiceBarrierObservationSchema.optional(),
  // Discovery provenance is never proof of document ownership or policy presence.
  cmpDiscovery: z.array(z.object({
    contractVersion: z.literal("cmp_policy_discovery.v1"),
    source: z.enum(["cmp_dom", "cmp_config"]),
    cmpProvider: z.string().min(1).max(80),
    sourcePageUrl: z.string().min(1).max(500),
    sourceLocator: z.string().min(1).max(200),
  }).strict()).max(4).optional(),
  sourceScanner: z.string().default("policy_surface"),
  scenario: z.string().default("policy_surface_review"),
  consentStateAtTime: consentStateSchema.default("not_applicable"),
  surfaceType: z.enum([
    "privacy_policy",
    "cookie_policy",
    "california_notice",
    "notice_at_collection",
    "do_not_sell_or_share",
    "your_privacy_choices",
    "cookie_settings",
    "consent_preferences",
    "terms",
    "ai_disclosure",
    "accessibility_statement",
    "unknown",
  ]),
  url: z.string(),
  normalizedUrl: z.string().optional(),
  linkText: z.string().optional(),
  linkVisibility: z.enum(["visible", "hidden"]).optional(),
  accessibleNameSource: z.enum(["aria_label", "aria_labelledby", "text", "image_alt", "svg_title", "title", "none"]).optional(),
  linkSourcePageUrl: z.string().max(800).optional(),
  parentObservationId: z.string().optional(),
  parentSurfaceUrl: z.string().max(500).optional(),
  traversalDepth: z.number().int().min(0).max(1).optional(),
  selectionReasonCodes: z.array(z.string().max(120)).max(12).optional(),
  selector: z.string().optional(),
  surroundingTextExcerpt: z.string().optional(),
  discoveryMethod: z.enum([
    "nano_assisted_link_classification",
    "footer_link",
    "header_link",
    "page_text_link",
    "sitemap_or_common_path",
    "robots_or_well_known",
    "guessed_common_path",
    "deterministic_keyword_match",
  ]).default("deterministic_keyword_match"),
  status: z.enum([
    "observed",
    "candidate",
    "assisted_candidate",
    "fetched",
    "failed",
    "not_observed",
    "skipped_budget",
  ]).default("observed"),
  linkObservationState: z.enum(["observed", "candidate", "not_observed"]).optional(),
  documentFetchState: z.enum(["not_attempted", "fetched", "failed", "skipped_budget"]).optional(),
  documentEvaluationState: z.enum(["not_attempted", "usable", "insufficient", "blocked"]).optional(),
  documentRole: z.enum(["policy_document", "policy_index", "unknown"]).optional(),
  documentRoleReasonCodes: z.array(z.string().max(120)).max(12).optional(),
  governingPolicyBodyAssessment: z.object({
    contractVersion: z.literal("governing_policy_body_assessment.v1"),
    state: z.enum(["substantive", "index_like", "insufficient"]),
    canonicalContextTermCount: z.number().int().nonnegative().max(32),
    documentTextChars: z.number().int().nonnegative(),
    evidenceBoundObservedTopicCount: z.number().int().nonnegative().max(32),
    substantiveDisclosureSignalCount: z.number().int().nonnegative().max(32),
    reasonCodes: z.array(z.string().max(120)).max(16),
  }).strict().optional(),
  governingPolicySelection: governingPolicySelectionSchema.optional(),
  documentFormat: z.enum(["html", "pdf", "text", "unknown"]).optional(),
  contentType: z.string().max(160).optional(),
  compressedSizeBytes: z.number().int().nonnegative().optional(),
  decompressedSizeBytes: z.number().int().nonnegative().optional(),
  documentOwnerEntity: z.string().max(240).optional(),
  targetRelationship: z.enum([
    "target_controller",
    "first_party_brand",
    "service_provider",
    "unrelated",
    "unknown",
  ]).optional(),
  ownershipConfidence: z.number().min(0).max(1).optional(),
  ownershipReasonCodes: z.array(z.string().max(120)).max(12).optional(),
  contentCoverage: z.object({
    status: z.enum(["complete", "partial", "truncated", "malformed"]),
    sourceTextChars: z.number().int().nonnegative(),
    extractedSectionCount: z.number().int().nonnegative(),
    retainedSectionCount: z.number().int().nonnegative(),
    retainedTableRowCount: z.number().int().nonnegative(),
    limitationKeys: z.array(z.string().max(120)).max(16).default([]),
  }).optional(),
  documentTextCoverage: policyDocumentTextCoverageSchema.optional(),
  httpStatus: z.number().int().optional(),
  finalUrl: z.string().optional(),
  redirectChain: z.array(z.string().max(500)).max(8).optional(),
  fetchFailureReason: z.enum([
    "http_error",
    "network_error",
    "timeout",
    "unsupported_content_type",
    "oversized_pdf",
    "empty_rendered_body",
    "navigation_no_response",
    "scan_budget_exhausted",
    "low_quality_access_challenge",
    "consent_settings_shell",
    "insufficient_policy_text",
    "soft_404",
    "content_decoding_failed",
    "decompressed_body_too_large",
  ]).optional(),
  matchedLocale: supportedPrivacyEvidenceLocaleSchema.optional(),
  classifierProvenance: z.literal("privacy_surface_classifier.v1").optional(),
  classifierReasonCodes: z.array(z.string().max(100)).max(16).optional(),
  fetchable: z.boolean().optional(),
  clickable: z.boolean().optional(),
  mayLeadToConsentControls: z.boolean().optional(),
  title: z.string().optional(),
  retrievedAt: z.string().datetime().optional(),
  effectiveDate: z.string().max(80).optional(),
  directlyLinkedFromScannedPage: z.boolean().optional(),
  documentLanguage: z.string().min(1).max(40).optional(),
  translationApplied: z.boolean().optional(),
  translationTargetLanguage: z.string().max(40).optional(),
  textExcerpt: z.string().optional(),
  boundedTextExcerptIds: z.array(z.string()).default([]),
  observedTopics: z.array(z.enum([
    "cookies",
    "analytics",
    "advertising",
    "targeted_advertising",
    "sale_or_share",
    "do_not_sell_or_share",
    "global_privacy_control",
    "california_privacy_rights",
    "notice_at_collection",
    "sensitive_personal_information",
    "profiling_or_automated_decision_making",
    "session_replay_or_behavioral_analytics",
    "third_party_disclosures",
    "vendor_list",
    "consent_withdrawal",
    "cookie_settings",
    "data_retention",
    "controller_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_subject_rights",
    "international_transfers",
    "dpo_contact",
    "supervisory_authority",
    "ai_generated_content",
    "ai_features",
    "contact_privacy",
    "accessibility",
    "unknown",
  ])).default([]),
  article13DisclosureSignals: z.array(z.object({
    disclosureType: z.enum([
      "controller_contact",
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "data_subject_rights",
      "international_transfers",
      "dpo_contact",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
    status: z.enum(["observed", "partial"]),
    evidenceText: z.string().max(640).optional(),
    confidence: z.number().min(0).max(1).default(0.5),
    source: z.enum(["deterministic", "nano"]).default("deterministic"),
    selectedPolicySectionHeading: z.string().max(160).optional(),
    selectedPolicySectionExcerpt: z.string().max(1_200).optional(),
    selectedPolicySectionUrl: z.string().optional(),
    evidenceSource: z.enum(["deterministic", "nano", "deterministic_plus_nano"]).optional(),
    selectedEvidenceStrength: z.enum(["strong", "partial", "limited"]).optional(),
    classifierProvenance: z.literal("gdpr_transparency_topic_classifier.v1").optional(),
    matchedLocale: supportedGdprTransparencyLocaleSchema.optional(),
    matchedTerm: z.string().max(240).optional(),
    matchStrength: z.enum(["direct", "equivalent", "contextual", "weak"]).optional(),
    classifierReasonCodes: z.array(z.string().max(100)).max(16).optional(),
  })).default([]),
  gdprTransparencyTopicCandidates: z.array(z.object({
    topic: z.enum([
      "controller_contact",
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "data_subject_rights",
      "international_transfers",
      "dpo_contact",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
    status: z.literal("diagnostic_only").default("diagnostic_only"),
    evidenceText: z.string().max(640),
    confidence: z.number().min(0).max(1).default(0.5),
    classifierProvenance: z.literal("gdpr_transparency_topic_classifier.v1"),
    matchedLocale: supportedGdprTransparencyLocaleSchema,
    matchedTerm: z.string().max(240),
    matchStrength: z.enum(["direct", "equivalent", "contextual", "weak"]),
    classifierReasonCodes: z.array(z.string().max(100)).max(16).default([]),
    productionCredit: z.literal(false).default(false),
  })).default([]),
  discardedArticle13DisclosureSignals: z.array(z.object({
    disclosureType: z.enum([
      "controller_contact",
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "data_subject_rights",
      "international_transfers",
      "dpo_contact",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
    evidenceText: z.string().max(640).optional(),
    rejectReason: z.enum([
      "page_chrome_or_navigation",
      "table_of_contents_only",
      "insufficient_row_specific_terms",
      "generic_storage_not_retention",
      "code_or_non_policy_excerpt",
      "low_confidence_or_ambiguous",
    ]),
    confidence: z.number().min(0).max(1).optional(),
    source: z.enum(["deterministic", "nano"]).default("deterministic"),
  })).default([]),
  retainedPolicySections: z.array(z.object({
    sourceUrl: z.string(),
    heading: z.string().max(160),
    textExcerpt: z.string().max(1_200),
    extractionMethod: z.enum([
      "html_heading_hierarchy",
      "html_definition_pair",
      "html_labeled_block",
      "html_table_row",
      "visible_text_heading",
      "canonical_topic_window",
      "unstructured_body_window",
    ]).optional(),
    sourceOffsetBasis: z.enum(["normalized_visible_text", "sanitized_html"]).optional(),
    documentTextSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    evidenceTextSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    sourceTextChars: z.number().int().nonnegative().optional(),
    extractionState: z.enum(["complete", "truncated", "malformed"]).optional(),
    charStart: z.number().int().nonnegative().optional(),
    charEnd: z.number().int().nonnegative().optional(),
    quality: z.enum(["strong", "partial", "limited"]).default("partial"),
  })).default([]),
  policyCookieDisclosures: z.array(policyCookieDisclosureObservationSchema).max(250).default([]),
  retainedArticle13SectionEvidence: z.array(z.object({
    coverageArea: z.enum([
      "controller_contact",
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "data_subject_rights",
      "international_transfers",
      "dpo_contact",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
    selectedPolicySectionHeading: z.string().max(160),
    selectedPolicySectionExcerpt: z.string().max(1_200),
    selectedPolicySectionUrl: z.string(),
    sectionExtractionMethod: z.enum([
      "html_heading_hierarchy",
      "html_definition_pair",
      "html_labeled_block",
      "html_table_row",
      "visible_text_heading",
      "canonical_topic_window",
      "unstructured_body_window",
    ]).optional(),
    sourceOffsetBasis: z.enum(["normalized_visible_text", "sanitized_html"]).optional(),
    sourceDocumentTextSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    evidenceTextSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    sourceCharStart: z.number().int().nonnegative().optional(),
    sourceCharEnd: z.number().int().nonnegative().optional(),
    sectionExtractionState: z.enum(["complete", "truncated", "malformed"]).optional(),
    evidenceSource: z.enum(["deterministic", "nano", "deterministic_plus_nano"]).default("deterministic"),
    selectedEvidenceStrength: z.enum(["strong", "partial", "limited"]).default("partial"),
    signalObserved: z.enum(["observed", "partial", "not_confirmed"]).default("partial"),
    extractionLimitation: z.string().max(240).optional(),
  })).default([]),
  gdprTransparencyTopicCoverageDiagnostics: z.array(
    gdprTransparencyTopicCoverageDiagnosticSchema,
  ).max(10).optional(),
  mentionedVendors: z.array(z.string()).default([]),
  mentionedPurposes: z.array(z.string()).default([]),
  mentionedRights: z.array(z.string()).default([]),
  mentionedControls: z.array(z.string()).default([]),
  lastUpdatedText: z.string().optional(),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  artifactRefs: z.array(artifactRefSchema).default([]),
  assistMetadata: z.array(z.object({
    assistId: z.string(),
    modelAssistProvider: z.string().min(1).max(120),
    modelAssistRole: z.enum(["extraction", "review", "escalation"]).optional(),
    requestedModel: z.string().min(1).max(120).optional(),
    resolvedModel: z.string().min(1).max(120).optional(),
    assistType: z.enum([
      "link_classification",
      "topic_extraction",
      "vendor_mention_extraction",
      "policy_runtime_alignment",
    ]),
    inputEvidenceRefs: z.array(evidenceRefSchema).default([]),
    inputExcerptIds: z.array(z.string()).default([]),
    outputSchemaVersion: z.string(),
    confidence: confidenceSchema,
    uncertaintyNotes: z.array(z.string()).default([]),
    evidenceRefs: z.array(evidenceRefSchema).default([]),
    usedForFinalFinding: z.literal(false).default(false),
  })).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema.default("direct"),
});

export const policyTextEvidenceProjectionSchema = z.object({
  contractVersion: z.literal("certscore.policy-text-evidence-projection.v1"),
  generatedAt: z.string(),
  scanId: z.string(),
  sourceBundle: z.object({
    schemaVersion: z.string(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    sizeBytes: z.number().int().nonnegative().optional(),
    uri: z.string().optional(),
    verificationStatus: z.enum(["verified", "local_unverified", "unavailable"]),
  }),
  projectionStatus: z.enum(["verified_complete", "verified_partial", "local_unverified", "unavailable"]),
  documents: z.array(z.object({
    observationId: z.string(),
    artifactId: z.string().optional(),
    artifactFileName: z.string().max(255).optional(),
    artifactSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    artifactSizeBytes: z.number().int().nonnegative().optional(),
    artifactUri: z.string().optional(),
    artifactVerificationStatus: z.enum([
      "verified",
      "local_unverified",
      "missing_reference",
      "missing_manifest_entry",
      "unavailable",
      "verification_failed",
    ]),
    failureReason: z.string().max(160).optional(),
    requestedUrl: z.string(),
    finalUrl: z.string().optional(),
    redirectChain: z.array(z.string().max(500)).max(8).default([]),
    documentFormat: z.enum(["html", "pdf", "text", "unknown"]),
    contentType: z.string().max(160).optional(),
    documentFetchState: z.enum(["not_attempted", "fetched", "failed", "skipped_budget"]),
    documentEvaluationState: z.enum(["not_attempted", "usable", "insufficient", "blocked"]),
    documentRole: z.enum(["policy_document", "policy_index", "unknown"]),
    documentRoleReasonCodes: z.array(z.string().max(120)).max(12).optional(),
    governingPolicySelection: governingPolicySelectionSchema.optional(),
    documentOwnerEntity: z.string().max(240).optional(),
    targetRelationship: z.enum([
      "target_controller",
      "first_party_brand",
      "service_provider",
      "unrelated",
      "unknown",
    ]),
    ownershipConfidence: z.number().min(0).max(1).optional(),
    contentCoverage: policySurfaceObservationSchema.shape.contentCoverage,
    documentTextCoverage: policyDocumentTextCoverageSchema,
    gdprTransparencyTopicCoverageDiagnostics: z.array(
      gdprTransparencyTopicCoverageDiagnosticSchema,
    ).max(10).optional(),
    retainedTextChars: z.number().int().nonnegative(),
    retainedTextSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    extractionStatus: z.enum([
      "complete",
      "partial",
      "thin",
      "truncated",
      "malformed",
      "blocked",
      "unsupported_language",
      "language_unknown",
      "low_quality",
      "unavailable",
    ]),
    limitationKeys: z.array(z.string().max(160)).max(24).default([]),
  })).max(16),
  limitationKeys: z.array(z.string().max(160)).max(32).default([]),
});

export const normalizedVendorObservationSchema = z.object({
  observationId: z.string(),
  entity: z.string(),
  vendor: z.string(),
  product: z.string().optional(),
  purpose: z.enum([
    "analytics",
    "advertising",
    "session_replay",
    "consent_management",
    "tag_management",
    "infrastructure",
    "security",
    "performance_monitoring",
    "customer_support",
    "unknown",
  ]),
  // Optional only for retained bundles written before service-purpose v1.
  servicePurpose: vendorServicePurposeSchema.optional(),
  // Absent on legacy evidence; never synthesize a historical registry version.
  registryAttribution: vendorRegistryAttributionSchema.optional(),
  confidence: confidenceSchema,
  basis: z.array(z.string()),
  regulatoryRelevance: z.array(z.string()).default([]),
  matchedEvidenceIds: z.array(z.string()).default([]),
  matchedEvidenceRefs: z.array(evidenceRefSchema).default([]),
  matchSources: z.array(z.object({
    source: vendorMatchSourceTypeSchema,
    sourceEventId: z.string().optional(),
    sourceEventType: z.string().optional(),
    sourceScanner: z.string().optional(),
    scenario: z.string().optional(),
    consentStateAtTime: consentStateSchema.optional(),
    matchedField: z.string(),
    matchedValueRedacted: z.string().optional(),
    matchedValueHash: z.string().optional(),
    resolverBasis: z.array(z.string()).default([]),
    confidence: confidenceSchema,
  })).default([]),
  matchedHostnames: z.array(z.string()).default([]),
  matchedUrls: z.array(z.string()).default([]),
  matchedCookieNames: z.array(z.string()).default([]),
});

export const cmpRuntimeSignalSchema = z.object({
  signalType: z.enum([
    "global",
    "dom_selector",
    "storage_key",
    "cookie_name",
    "script_url",
    "network_request",
  ]),
  matchedField: z.string(),
  matchedValueRedacted: z.string(),
  sourceEventId: z.string().optional(),
  sourceEventType: z.string().optional(),
  hostname: z.string().optional(),
  url: z.string().optional(),
  resolverBasis: z.array(z.string()).default([]),
  confidence: confidenceSchema,
});

export const cmpRuntimeObservationSchema = z.object({
  observationId: z.string(),
  observedAtMs: z.number().int().nonnegative(),
  sourceScanner: z.string(),
  scenario: z.string(),
  consentStateAtTime: consentStateSchema,
  vendorObservationId: z.string().optional(),
  entity: z.string(),
  vendor: z.string(),
  product: z.string().optional(),
  signals: z.array(cmpRuntimeSignalSchema).default([]),
  evidenceRefs: z.array(evidenceRefSchema).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema.default("direct"),
});

export const observedBehaviorSchema = z.enum([
  "third_party_request_observed",
  "script_loaded",
  "tag_manager_observed",
  "iframe_loaded",
  "cookie_set",
  "cookie_sent",
  "storage_written",
  "collection_endpoint_observed",
  "library_loaded_only",
  "identifier_parameter_observed",
  "advertising_click_id_observed",
  "session_replay_library_observed",
  "session_replay_collection_observed",
  "consent_management_observed",
]);

export const journeyEventRefSchema = z.object({
  eventId: z.string(),
  eventType: z.string(),
  timestampMs: z.number().int().nonnegative(),
  url: z.string().optional(),
  label: z.string().optional(),
  behavior: observedBehaviorSchema.optional(),
  firstParty: z.boolean().optional(),
  thirdParty: z.boolean().optional(),
  scenario: z.string().optional(),
  consentStateAtTime: consentStateSchema.optional(),
  endpointGeographyStatus: endpointGeographyStatusSchema.optional(),
  endpointGeographyRegion: z.string().max(80).optional(),
  endpointGeographyProvider: z.string().max(80).optional(),
  endpointGeographyLocationLabel: z.string().max(120).optional(),
  endpointGeographyJurisdiction: z.string().max(24).optional(),
  endpointGeographyPrecision: endpointGeographyPrecisionSchema.optional(),
  endpointGeographyBasis: z.array(z.string().max(120)).optional(),
});

export const observedJourneySchema = z.object({
  journeyId: z.string(),
  journeyType: z.enum(["vendor", "product", "cookie", "script", "endpoint", "tracker"]),
  key: z.string(),
  displayName: z.string(),
  entity: z.string().optional(),
  vendor: z.string().optional(),
  product: z.string().optional(),
  purpose: normalizedVendorObservationSchema.shape.purpose.optional(),
  sourceScanner: z.string(),
  scenariosObserved: z.array(z.string()).default([]),
  firstObservedAtMs: z.number().int().nonnegative(),
  lastObservedAtMs: z.number().int().nonnegative(),
  firstObservedConsentState: consentStateSchema,
  consentStatesObserved: z.array(consentStateSchema).default([]),
  firstPartyOrThirdParty: z.enum(["first_party", "third_party", "mixed", "unknown"]),
  entryPoint: z.string().optional(),
  entryPointSourceEventId: z.string().optional(),
  relatedCookies: z.array(z.string()).default([]),
  relatedScripts: z.array(z.string()).default([]),
  relatedEndpoints: z.array(z.string()).default([]),
  relatedVendors: z.array(z.string()).default([]),
  relatedVendorObservationIds: z.array(z.string()).default([]),
  observedBehaviors: z.array(observedBehaviorSchema).default([]),
  endpointSubtype: endpointSubtypeSchema.optional(),
  attributionStatus: endpointAttributionStatusSchema.optional(),
  attributionReason: z.string().optional(),
  resolverBasis: z.array(z.string()).optional(),
  endpointGeographyStatus: endpointGeographyStatusSchema.optional(),
  endpointGeographyRegion: z.string().max(80).optional(),
  endpointGeographyProvider: z.string().max(80).optional(),
  endpointGeographyLocationLabel: z.string().max(120).optional(),
  endpointGeographyJurisdiction: z.string().max(24).optional(),
  endpointGeographyPrecision: endpointGeographyPrecisionSchema.optional(),
  endpointGeographyBasis: z.array(z.string().max(120)).optional(),
  relatedEvidenceRefs: z.array(evidenceRefSchema).optional(),
  eventRefs: z.array(journeyEventRefSchema).default([]),
  phaseDeltas: z.array(journeyPhaseDeltaSchema).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
  evidenceRefs: z.array(evidenceRefSchema).default([]),
});

export const journeySummarySchema = z.object({
  journeyCount: z.number().int().nonnegative().default(0),
  vendorJourneyCount: z.number().int().nonnegative().default(0),
  productJourneyCount: z.number().int().nonnegative().default(0),
  trackerJourneyCount: z.number().int().nonnegative().default(0),
  cookieJourneyCount: z.number().int().nonnegative().default(0),
  scriptJourneyCount: z.number().int().nonnegative().default(0),
  endpointJourneyCount: z.number().int().nonnegative().default(0),
  activeCollectionJourneyCount: z.number().int().nonnegative().default(0),
  consentManagementJourneyCount: z.number().int().nonnegative().default(0),
  notes: z.array(z.string()).default([]),
});

export const derivedRuntimeSignalsSchema = z.object({
  thirdPartyVendorsObserved: z.boolean().default(false),
  preConsentTrackingObserved: z.boolean().default(false),
  thirdPartyCookiesPreConsentObserved: z.boolean().default(false),
  consentBannerLikelyPresent: z.boolean().optional(),
  sessionReplayOrBehavioralAnalyticsObserved: z.boolean().default(false),
  journeySummary: journeySummarySchema.optional(),
  notes: z.array(z.string()).default([]),
});

export const runtimeCoverageSummarySchema = z.object({
  coverageStatus: z.enum(["usable", "limited_partial", "limited_none", "not_applicable"]),
  limitationKeys: z.array(z.string()).default([]),
  fallbackModesUsed: z.array(z.enum(["headed", "headless_retry", "alternate_channel"])).default([]),
  observationCounts: z.object({
    networkEvents: z.number().int().nonnegative().default(0),
    thirdPartyRequests: z.number().int().nonnegative().default(0),
    cookieEvents: z.number().int().nonnegative().default(0),
    cookiesBeforeConsent: z.number().int().nonnegative().default(0),
    normalizedVendors: z.number().int().nonnegative().default(0),
    observedJourneys: z.number().int().nonnegative().default(0),
  }),
  silentEmpty: z.boolean().default(false),
  notes: z.array(z.string()).default([]),
});

export const VERIFIED_PRE_CONSENT_RUNTIME_PREVIEW_PACKET_VERSION =
  "certscore.verified-pre-consent-runtime-preview.v1" as const;

const preConsentRuntimePreviewPurposeSchema = z.enum([
  "analytics",
  "advertising",
  "marketing",
  "personalization",
  "session_replay",
  "consent_management",
  "tag_management",
  "infrastructure",
  "security",
  "performance_monitoring",
  "customer_support",
  "unknown",
]);

/**
 * Bounded, display-safe observations from the passive runtime-evidence lane.
 * This is an explicitly preliminary retrieval artifact, never a concern,
 * finding, score input, compliance conclusion, or terminal scan result.
 */
export const preConsentRuntimePreviewSchema = z.object({
  type: z.literal("certscore_pre_consent_preview"),
  resultStage: z.literal("preliminary"),
  final: z.literal(false),
  sourceLane: z.literal("runtime_evidence"),
  generatedAt: z.string().datetime(),
  runtimeCoverage: z.object({
    status: z.enum(["usable", "limited_partial", "limited_none", "not_applicable"]),
    limitationKeys: z.array(z.string().min(1).max(120)).max(16),
  }).strict(),
  summary: z.object({
    cookieCount: z.number().int().nonnegative(),
    returnedCookieCount: z.number().int().nonnegative().optional(),
    trackerCount: z.number().int().nonnegative(),
    trackingVendorCount: z.number().int().nonnegative().optional(),
    returnedTrackingVendorCount: z.number().int().nonnegative().optional(),
    operationalVendorCount: z.number().int().nonnegative().optional(),
    returnedOperationalVendorCount: z.number().int().nonnegative().optional(),
    thirdPartyRequestCount: z.number().int().nonnegative(),
    vendorCount: z.number().int().nonnegative(),
  }).strict(),
  cookies: z.array(z.object({
    name: z.string().min(1).max(256),
    domain: z.string().min(1).max(253).nullable(),
    party: z.enum(["first_party", "third_party", "unknown"]),
    purpose: preConsentRuntimePreviewPurposeSchema,
    essentiality: z.enum(["essential", "non_essential", "unknown"]),
    observedAtMs: z.number().int().nonnegative().nullable(),
  }).strict()).max(20),
  trackers: z.array(z.object({
    vendor: z.string().min(1).max(160),
    product: z.string().min(1).max(160).nullable(),
    purpose: preConsentRuntimePreviewPurposeSchema,
    confidence: z.number().min(0).max(1),
    domains: z.array(z.string().min(1).max(253)).max(8),
  }).strict()).max(20),
  operationalVendors: z.array(z.object({
    vendor: z.string().min(1).max(160),
    product: z.string().min(1).max(160).nullable(),
    purpose: preConsentRuntimePreviewPurposeSchema,
    confidence: z.number().min(0).max(1),
    domains: z.array(z.string().min(1).max(253)).max(8),
  }).strict()).max(20).optional(),
  resources: z.array(z.object({
    kind: z.enum(["request", "embed"]),
    vendor: z.string().min(1).max(160).nullable(),
    product: z.string().min(1).max(160).nullable(),
    purpose: z.string().min(1).max(80),
    confidence: z.number().min(0).max(1).nullable(),
    domains: z.array(z.string().min(1).max(253)).max(8),
    party: z.enum(["first_party", "third_party", "mixed", "unknown"]),
    observedAtMs: z.number().int().nonnegative(),
    requestCount: z.number().int().nonnegative(),
  }).strict()).max(20).optional(),
  truncated: z.object({
    cookies: z.boolean(),
    trackers: z.boolean(),
    operationalVendors: z.boolean().optional(),
    resources: z.boolean().optional(),
  }).strict(),
  mustContinuePolling: z.literal(true),
  observationOnlyDisclaimer: z.string().min(1).max(500),
}).strict();

export const browserPolicyLinkSchema = z.object({
  href: z.string().url().max(500),
  pageUrl: z.string().url().max(500),
  linkText: z.string().min(1).max(220),
  domLocation: z.enum(["footer", "header", "nav", "body"]),
  linkVisibility: z.literal("visible"),
}).strict();
export type BrowserPolicyLink = z.infer<typeof browserPolicyLinkSchema>;

export const verifiedPreConsentRuntimePreviewPacketSchema = z.object({
  artifactOnly: z.literal(true),
  contractVersion: z.literal(VERIFIED_PRE_CONSENT_RUNTIME_PREVIEW_PACKET_VERSION),
  normalizedUrl: z.string().url().max(500),
  preview: preConsentRuntimePreviewSchema,
  browserPolicyLinks: z.array(browserPolicyLinkSchema).max(4).optional(),
  browserPolicyParentDispatchSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  productionFindingIntegration: z.literal(false),
  scanId: z.string().min(1).max(160),
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

/** Completed bounded policy discovery, retained by the policy lane itself. */
export interface PolicyNegativeSearchEvidence {
  contractVersion: "certscore.policy-negative-search.v1";
  requestedUrl: string;
  staticDocumentUrl: string;
  renderedDocumentUrl: string;
  staticDocumentHash: string;
  renderedInspectionHash: string;
  staticInspectionComplete: true;
  renderedInspectionComplete: true;
  representativeDocuments: true;
  observedPrivacyCandidateCount: 0;
  uninspectedFrameCount: 0;
  uninspectedShadowRootCount: 0;
  candidateEnumerationTruncated: false;
}
export const policyNegativeSearchEvidenceSchema: z.ZodType<PolicyNegativeSearchEvidence> = z.object({
  contractVersion: z.literal("certscore.policy-negative-search.v1"),
  requestedUrl: z.string().url(),
  staticDocumentUrl: z.string().url(),
  renderedDocumentUrl: z.string().url(),
  staticDocumentHash: z.string().regex(/^[a-f0-9]{64}$/),
  renderedInspectionHash: z.string().regex(/^[a-f0-9]{64}$/),
  staticInspectionComplete: z.literal(true),
  renderedInspectionComplete: z.literal(true),
  representativeDocuments: z.literal(true),
  observedPrivacyCandidateCount: z.literal(0),
  uninspectedFrameCount: z.literal(0),
  uninspectedShadowRootCount: z.literal(0),
  candidateEnumerationTruncated: z.literal(false),
});

export const policySurfaceInspectionOutcomeSchema = z.object({
  californiaPolicyDate: z.literal(CALIFORNIA_POLICY_DATE_VERSION).optional(),
  californiaAdditionalReview: z.literal(CALIFORNIA_ADDITIONAL_REVIEW_VERSION).optional(),
  rightsReviewScorePolicy: z.literal(CALIFORNIA_RIGHTS_REVIEW_SCORE_VERSION).optional(),
  californiaDisclosureChoicePolicy:californiaDisclosureChoiceCapturePolicySchema.optional(),
  californiaReviewPolicy: z.enum(["california-privacy-review.v2","california-privacy-review.v3","california-privacy-review.v4","california-privacy-review.v5","california-privacy-review.v6","california-privacy-review.v7","california-privacy-review.v8","california-privacy-review.v9","california-privacy-review.v10"]).optional(),
  privacyChoiceInspection: privacyChoiceInspectionSchema.optional(),
  outcome: z.enum([
    "privacy_policy_observed",
    "no_privacy_policy_observed_complete_coverage",
    "indeterminate_limited_coverage",
  ]),
  coverageStatus: z.enum(["complete", "limited"]),
  linkDiscoveryCoverageStatus: z.enum(["complete", "limited"]).default("limited"),
  documentRetrievalCoverageStatus: z.enum(["usable", "insufficient", "limited"]).default("limited"),
  negativeSearchEvidence: policyNegativeSearchEvidenceSchema.optional(),
  // Diagnostics describe attempted retrieval, never policy absence or eligibility.
  retrievalDiagnostics: z.object({
    attemptedDocumentCount: z.number().int().nonnegative(),
    failedDocumentCount: z.number().int().nonnegative(),
    observedLinkFailureCount: z.number().int().nonnegative(),
    failureReasons: z.array(z.string().max(120)).max(8),
  }).optional(),
  inspectionCompleted: z.boolean(),
  privacyPolicyObserved: z.boolean(),
  observedSurfaceTypes: z.array(policySurfaceObservationSchema.shape.surfaceType).max(16).default([]),
  limitationKeys: z.array(z.string().max(120)).max(16).default([]),
});

export const VERIFIED_POLICY_EVIDENCE_PACKET_VERSION =
  "certscore.verified-policy-evidence.v1" as const;

/**
 * Durable, policy-lane-only evidence emitted before the terminal scan bundle.
 * This packet is deliberately non-projectable: it may start semantic review,
 * but cannot create concerns, findings, checklist rows, scores, or display data.
 * The terminal consumer must verify sourceHash and match policyContentHash
 * against the final CanonicalEvidenceBundle before reusing any review output.
 */
export const verifiedPolicyEvidencePacketSchema = z.object({
  artifactOnly: z.literal(true),
  contractVersion: z.literal(VERIFIED_POLICY_EVIDENCE_PACKET_VERSION),
  generatedAt: z.string(),
  moduleRun: scanModuleRunSchema,
  normalizedUrl: z.string(),
  policyContentHash: z.string().regex(/^[a-f0-9]{64}$/i),
  policySurfaceInspection: policySurfaceInspectionOutcomeSchema,
  policySurfaceObservations: z.array(policySurfaceObservationSchema).max(32),
  productionFindingIntegration: z.literal(false),
  region: z.string().max(80).nullable(),
  scanDate: z.string(),
  scanId: z.string().min(1).max(128),
  sourceHash: z.string().regex(/^[a-f0-9]{64}$/i),
  targetUrl: z.string(),
});

export function derivePolicySurfaceInspectionOutcome(input: {
  californiaPolicyDate?: typeof CALIFORNIA_POLICY_DATE_VERSION;
  californiaAdditionalReview?: typeof CALIFORNIA_ADDITIONAL_REVIEW_VERSION;
  modulesRun?: z.infer<typeof scanModuleRunSchema>[];
  normalizedUrl?: string;
  negativeSearchEvidence?: PolicyNegativeSearchEvidence;
  privacyChoiceInspection?: PrivacyChoiceInspection;
  rightsReviewScorePolicy?: typeof CALIFORNIA_RIGHTS_REVIEW_SCORE_VERSION;
  californiaDisclosureChoicePolicy?: CaliforniaDisclosureChoiceAssessment["policyVersion"];
  californiaReviewPolicy?: "california-privacy-review.v2" | "california-privacy-review.v3" | "california-privacy-review.v4" | "california-privacy-review.v5" | "california-privacy-review.v6" | "california-privacy-review.v7" | "california-privacy-review.v8" | "california-privacy-review.v9" | "california-privacy-review.v10";
  policySurfaceObservations?: z.infer<typeof policySurfaceObservationSchema>[];
}) {
  const observations = input.policySurfaceObservations ?? [];
  const policyRun = (input.modulesRun ?? []).find((moduleRun) =>
    moduleRun.moduleName === "policySurfaceScanner"
  );
  const retainedObservations = observations.filter((observation) =>
    observation.status === "fetched" ||
    observation.status === "observed" ||
    observation.linkObservationState === "observed"
  );
  const privacyPolicyObserved = retainedObservations.some((observation) =>
    observation.surfaceType === "privacy_policy"
  );
  const usablePrivacyDocumentRetained = observations.some((observation) =>
    observation.surfaceType === "privacy_policy" &&
    observation.status === "fetched" &&
    observation.documentEvaluationState !== "insufficient" &&
    observation.documentRole !== "policy_index" &&
    (
      observation.targetRelationship === "target_controller" ||
      observation.targetRelationship === "first_party_brand"
    )
  );
  const inspectionCompleted = policyRun?.status === "completed";
  const parsedNegativeSearch = policyNegativeSearchEvidenceSchema.safeParse(input.negativeSearchEvidence);
  const negativeSearchEvidence = parsedNegativeSearch.success ? parsedNegativeSearch.data : undefined;
  const negativeSearchCoverageVerified = inspectionCompleted && Boolean(
    negativeSearchEvidence && input.normalizedUrl === negativeSearchEvidence.requestedUrl &&
    negativeSearchEvidence.staticDocumentUrl === negativeSearchEvidence.renderedDocumentUrl &&
    !observations.some((observation) => observation.surfaceType === "privacy_policy" &&
      observation.discoveryMethod !== "guessed_common_path")
  );
  const limitationKeys = [
    !policyRun ? "policy_surface_inspection_runtime_not_run" : null,
    policyRun && policyRun.status !== "completed"
      ? `policy_surface_inspection_runtime_${policyRun.status}`
      : null,
    privacyPolicyObserved && !usablePrivacyDocumentRetained
      ? "privacy_policy_link_observed_document_not_retained"
      : null,
    privacyPolicyObserved && observations.some((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.status === "fetched" &&
      observation.documentRole === "policy_index"
    ) && !usablePrivacyDocumentRetained
      ? "privacy_policy_index_retained_governing_document_unresolved"
      : null,
    !privacyPolicyObserved && inspectionCompleted && !negativeSearchCoverageVerified
      ? "privacy_policy_negative_search_coverage_not_verified"
      : null,
  ].filter((value): value is string => value !== null)
    .filter((value, index, values) => values.indexOf(value) === index)
    .slice(0, 16);
  const linkDiscoveryCoverageStatus = privacyPolicyObserved || negativeSearchCoverageVerified
    ? "complete" as const
    : "limited" as const;
  const documentRetrievalCoverageStatus = usablePrivacyDocumentRetained
    ? "usable" as const
    : privacyPolicyObserved
      ? "insufficient" as const
      : negativeSearchCoverageVerified
        ? "insufficient" as const
        : "limited" as const;
  const coverageStatus = privacyPolicyObserved && !usablePrivacyDocumentRetained
    ? "limited" as const
    : linkDiscoveryCoverageStatus;
  const outcome = privacyPolicyObserved
    ? "privacy_policy_observed" as const
    : negativeSearchCoverageVerified
      ? "no_privacy_policy_observed_complete_coverage" as const
      : "indeterminate_limited_coverage" as const;

  return policySurfaceInspectionOutcomeSchema.parse({
    californiaPolicyDate: input.californiaPolicyDate,
    californiaAdditionalReview: input.californiaAdditionalReview,
    californiaReviewPolicy: input.californiaReviewPolicy,
    rightsReviewScorePolicy: input.rightsReviewScorePolicy,
    californiaDisclosureChoicePolicy: input.californiaDisclosureChoicePolicy,
    privacyChoiceInspection: input.privacyChoiceInspection,
    outcome,
    ...(negativeSearchCoverageVerified ? { negativeSearchEvidence } : {}),
    coverageStatus,
    linkDiscoveryCoverageStatus,
    documentRetrievalCoverageStatus,
    retrievalDiagnostics: {
      attemptedDocumentCount: observations.filter((observation) =>
        observation.status === "fetched" || observation.status === "failed"
      ).length,
      failedDocumentCount: observations.filter((observation) => observation.status === "failed").length,
      observedLinkFailureCount: observations.filter((observation) =>
        observation.status === "failed" && observation.linkObservationState === "observed"
      ).length,
      failureReasons: [...new Set(observations.flatMap((observation) =>
        observation.status === "failed" && observation.fetchFailureReason
          ? [observation.fetchFailureReason] : []
      ))].slice(0, 8),
    },
    inspectionCompleted,
    privacyPolicyObserved,
    observedSurfaceTypes: [...new Set(retainedObservations.map((observation) => observation.surfaceType))],
    limitationKeys,
  });
}

export const consentSurfaceInspectionOutcomeSchema = z.object({
  outcome: z.enum([
    "actionable_surface_observed",
    "non_actionable_surface_observed",
    "no_surface_observed_complete_coverage",
    "indeterminate_limited_coverage",
  ]),
  coverageStatus: z.enum(["complete", "limited"]),
  inspectionCompleted: z.boolean(),
  inspectedPreInteraction: z.literal(true),
  consentSurfaceObserved: z.boolean(),
  actionableControlObserved: z.boolean(),
  observedAtMs: z.number().int().nonnegative().nullable(),
  evidenceSources: z.array(z.enum([
    "consent_ui_observation",
    "control_inventory",
    "cmp_runtime",
    "dom_snapshot",
    "visual_capture",
  ])).max(5),
  evidenceChannels: z.array(z.object({
    channel: z.enum([
      "navigation_network",
      "viewport_screenshot",
      "dom_snapshot",
      "accessibility_tree",
      "page_script_inventory",
      "cmp_runtime",
      "geometry",
    ]),
    status: z.enum(["observed", "not_observed", "inspection_incomplete"]),
    evidenceCount: z.number().int().nonnegative().max(100_000),
    reasonCodes: z.array(z.string().max(120)).max(8).default([]),
  })).max(7).default([]),
  limitationKeys: z.array(z.string().max(120)).max(16).default([]),
});

type ConsentEvidenceChannel = z.infer<typeof consentSurfaceInspectionOutcomeSchema>["evidenceChannels"][number];

function consentPacketDocumentIdentity(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    url.hash = "";
    if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch {
    return null;
  }
}

type ConsentEvidenceBindingContext = {
  // Assessment 2.1 may bind the retained inventory to structured geometry
  // independently of screenshot display/retention. Legacy callers keep their
  // existing screenshot-bound behavior unless they supply this typed binding.
  structuredGeometry?: {
    complete: boolean;
    documentIdentity?: z.infer<typeof browserDocumentIdentitySchema>;
    url: string;
  };
  expectedDocumentIdentity?: z.infer<typeof browserDocumentIdentitySchema>;
  expectedDocumentUrl?: string | null;
  representativeScreenshots?: Array<{
    documentIdentity?: z.infer<typeof browserDocumentIdentitySchema>;
    url: string;
  }>;
  representativeScreenshotUrls?: string[];
};

function consentObservationMatchesBindingContext(
  observation: z.infer<typeof consentUiObservationSchema>,
  context?: ConsentEvidenceBindingContext,
): boolean {
  const observationDocument = consentPacketDocumentIdentity(observation.documentUrl);
  const expectedDocument = consentPacketDocumentIdentity(context?.expectedDocumentUrl);
  const observationDocumentToken = observation.documentIdentity?.token;
  const expectedDocumentToken = context?.expectedDocumentIdentity?.token;
  const tokenBoundToExpectedDocument = Boolean(
    observationDocumentToken &&
    expectedDocumentToken &&
    observationDocumentToken === expectedDocumentToken,
  );
  if (observationDocumentToken && expectedDocumentToken && !tokenBoundToExpectedDocument) {
    return false;
  }
  if (!tokenBoundToExpectedDocument && expectedDocument && observationDocument !== expectedDocument) return false;
  if (context?.structuredGeometry) {
    const geometry = context.structuredGeometry;
    const geometryToken = geometry.documentIdentity?.token;
    if (!geometry.complete) return false;
    if (observationDocumentToken || geometryToken) {
      if (!observationDocumentToken || observationDocumentToken !== geometryToken) return false;
    } else if (!observationDocument || consentPacketDocumentIdentity(geometry.url) !== observationDocument) {
      return false;
    }
  }
  if (context?.representativeScreenshots) {
    const screenshotBoundToObservation = context.representativeScreenshots.some((screenshot) =>
      observationDocumentToken || screenshot.documentIdentity?.token
        ? Boolean(
            observationDocumentToken &&
            screenshot.documentIdentity?.token &&
            screenshot.documentIdentity.token === observationDocumentToken
          )
        : Boolean(observationDocument) && consentPacketDocumentIdentity(screenshot.url) === observationDocument
    );
    if (!screenshotBoundToObservation) return false;
  }
  if (context?.representativeScreenshotUrls) {
    if (!observationDocument) return false;
    const screenshotBoundToObservation = context.representativeScreenshotUrls.some((url) =>
      consentPacketDocumentIdentity(url) === observationDocument
    );
    if (!screenshotBoundToObservation) return false;
  }
  return true;
}

export function isVerifiedTerminalConsentPacket(
  observation: z.infer<typeof consentUiObservationSchema>,
  context?: ConsentEvidenceBindingContext,
): boolean {
  const completedChannels = observation.captureDiagnostics?.completedChannels ?? [];
  const isRequiredChannel = (channel: string) => channel !== "screenshot" || !context?.structuredGeometry;
  const timedOutChannels = (observation.captureDiagnostics?.timedOutChannels ?? []).filter(isRequiredChannel);
  const failedChannels = (observation.captureDiagnostics?.failedChannels ?? []).filter(isRequiredChannel);
  const controls = observation.controls ?? [];
  const terminalBasis = (observation.basis ?? []).some((basis) =>
    basis === "recovery:independent_consent_capture_completed" ||
    basis === "recovery:bounded_same_session_consent_packet_completed"
  );
  const coherentInventory =
    observation.inventoryOutcome === "complete_empty"
      ? observation.documentReadyState !== "loading" &&
        observation.captureStatus === "no_evidence" &&
        observation.likelyPresent === false &&
        controls.length === 0
      : observation.inventoryOutcome === "complete_with_controls" &&
        observation.captureStatus === "observed" &&
        observation.likelyPresent === true &&
        controls.length > 0;
  if (
    !terminalBasis ||
    !coherentInventory ||
    observation.layerInspected !== "first_layer" ||
    !completedChannels.includes("dom_inventory") ||
    !completedChannels.includes("geometry") ||
    timedOutChannels.length > 0 ||
    failedChannels.length > 0 ||
    (observation.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) > 0 ||
    (
      observation.boundedSameSessionRecoveryOutcome !== undefined &&
      observation.boundedSameSessionRecoveryOutcome !== "completed" &&
      !(context?.structuredGeometry && observation.boundedSameSessionRecoveryOutcome === "screenshot_failed")
    )
  ) {
    return false;
  }

  return consentObservationMatchesBindingContext(observation, context);
}

function hasAdaptivePartialExitMarker(observation: z.infer<typeof consentUiObservationSchema>): boolean {
  return (observation.inventoryDiagnostics?.timingMarkers ?? []).some((marker) =>
    marker.includes(":calibrated_stable_partial_exit") ||
    marker.includes(":calibrated_audit_complete_exit")
  );
}

export function isVerifiedStablePartialConsentInventory(
  observation: z.infer<typeof consentUiObservationSchema>,
  context?: ConsentEvidenceBindingContext,
): boolean {
  const completedChannels = observation.captureDiagnostics?.completedChannels ?? [];
  const isRequiredChannel = (channel: string) => channel !== "screenshot" || !context?.structuredGeometry;
  const representativeEvidenceProvided = Boolean(
    context?.structuredGeometry || context?.representativeScreenshots || context?.representativeScreenshotUrls
  );
  const representativeEvidenceCount =
    (context?.representativeScreenshots?.length ?? 0) +
    (context?.representativeScreenshotUrls?.length ?? 0) + (context?.structuredGeometry ? 1 : 0);
  return (
    hasAdaptivePartialExitMarker(observation) &&
    observation.inventoryOutcome === "complete_with_controls" &&
    observation.captureStatus === "observed" &&
    observation.likelyPresent === true &&
    observation.layerInspected === "first_layer" &&
    observation.controls.some((control) => control.visible !== false) &&
    completedChannels.includes("dom_inventory") &&
    completedChannels.includes("geometry") &&
    !(observation.captureDiagnostics?.timedOutChannels ?? []).some(isRequiredChannel) &&
    !(observation.captureDiagnostics?.failedChannels ?? []).some(isRequiredChannel) &&
    (observation.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) === 0 &&
    observation.basis.includes("settled_control_inventory_completed") &&
    observation.basis.includes("inventory:paired_settled_frame_completed") &&
    representativeEvidenceProvided &&
    representativeEvidenceCount > 0 &&
    consentObservationMatchesBindingContext(observation, context)
  );
}

export function hasUnresolvedAdaptivePartialConsentInventory(
  observations: z.infer<typeof consentUiObservationSchema>[],
  context?: ConsentEvidenceBindingContext,
): boolean {
  const exitedPartialInventories = observations.filter(hasAdaptivePartialExitMarker);
  return exitedPartialInventories.length > 0 &&
    !exitedPartialInventories.some((observation) =>
      isVerifiedStablePartialConsentInventory(observation, context)
    );
}

function hasVerifiedPositiveConsentCapture(
  observations: z.infer<typeof consentUiObservationSchema>[],
  context?: ConsentEvidenceBindingContext,
): boolean {
  return observations.some((observation) =>
    !hasUnresolvedAdaptivePartialConsentInventory([observation], context) &&
    observation.captureStatus === "observed" &&
    observation.likelyPresent &&
    observation.layerInspected === "first_layer" &&
    observation.captureDiagnostics?.completedChannels.includes("dom_inventory") === true &&
    (
      observation.captureDiagnostics.completedChannels.includes("accessibility_tree") ||
      observation.captureDiagnostics.completedChannels.includes("geometry")
    ) &&
    observation.captureDiagnostics.timedOutChannels.length === 0 &&
    observation.captureDiagnostics.failedChannels.length === 0 &&
    observation.inventoryOutcome !== "frame_inaccessible" &&
    observation.inventoryOutcome !== "document_mismatch" &&
    observation.inventoryOutcome !== "geometry_unavailable" &&
    (observation.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) === 0 &&
    (
      observation.acceptControlObserved ||
      observation.rejectControlObserved ||
      observation.managePreferencesControlObserved ||
      observation.controls.some((control) => control.visible !== false)
    )
  );
}

function hasVerifiedNegativeConsentCapture(
  observations: z.infer<typeof consentUiObservationSchema>[],
  context?: ConsentEvidenceBindingContext,
): boolean {
  return observations.some((observation) =>
    observation.inventoryOutcome === "complete_empty" &&
    observation.documentReadyState !== "loading" &&
    observation.captureStatus === "no_evidence" &&
    observation.likelyPresent === false &&
    observation.layerInspected === "first_layer" &&
    observation.controls.length === 0 &&
    observation.captureDiagnostics?.completedChannels.includes("dom_inventory") === true &&
    observation.captureDiagnostics.completedChannels.includes("geometry") &&
    observation.captureDiagnostics.timedOutChannels.length === 0 &&
    observation.captureDiagnostics.failedChannels.length === 0 &&
    (observation.inventoryDiagnostics?.blockingInaccessibleFrameCount ?? 0) === 0 &&
    (
      observation.basis.includes("settled_control_inventory_completed") ||
      isVerifiedTerminalConsentPacket(observation, context)
    )
  );
}

function deriveConsentEvidenceChannels(input: {
  cmpRuntimeObservations: z.infer<typeof cmpRuntimeObservationSchema>[];
  consentUiObservations: z.infer<typeof consentUiObservationSchema>[];
  domSnapshots: z.infer<typeof domSnapshotArtifactSchema>[];
  modulesRun: z.infer<typeof scanModuleRunSchema>[];
  networkEvents: z.infer<typeof networkEventSchema>[];
  screenshots: z.infer<typeof screenshotArtifactSchema>[];
  visualCapture?: z.infer<typeof visualCaptureSummarySchema>;
}): ConsentEvidenceChannel[] {
  const preConsentRun = input.modulesRun.find((moduleRun) => moduleRun.moduleName === "preConsentRuntimeScanner");
  const observations = input.consentUiObservations;
  const expectedDocumentSnapshot = input.domSnapshots.at(-1);
  const expectedDocumentUrl = expectedDocumentSnapshot?.url ??
    observations.at(-1)?.documentUrl ?? null;
  const representativeScreenshots = input.screenshots
    .filter((screenshot) => screenshot.consentStateAtTime === "pre_consent")
    .map((screenshot) => ({
      documentIdentity: screenshot.documentIdentity,
      url: screenshot.url,
    }));
  const bindingContext: ConsentEvidenceBindingContext = {
    expectedDocumentIdentity: expectedDocumentSnapshot?.documentIdentity,
    expectedDocumentUrl,
    representativeScreenshots,
  };
  const terminalRecoveryCompleted = observations.some((observation) =>
    isVerifiedTerminalConsentPacket(observation, bindingContext)
  );
  const verifiedPositiveCaptureCompleted = hasVerifiedPositiveConsentCapture(observations, bindingContext);
  const verifiedNegativeCaptureCompleted = hasVerifiedNegativeConsentCapture(observations, bindingContext);
  const consentLaneCompleted = terminalRecoveryCompleted || verifiedPositiveCaptureCompleted || verifiedNegativeCaptureCompleted;
  const runtimeIncomplete = preConsentRun?.status !== "completed" && !consentLaneCompleted;
  const hasObservationBasis = (pattern: RegExp) => observations.some((observation) =>
    observation.basis.some((basis) => pattern.test(basis))
  );
  const channelCompleted = (channelName: "accessibility_tree" | "dom_inventory" | "geometry") =>
    observations.some((observation) =>
      observation.captureDiagnostics?.completedChannels.includes(channelName) === true
    );
  const channelIncomplete = (channelName: "accessibility_tree" | "dom_inventory" | "geometry") =>
    observations.some((observation) =>
      observation.captureDiagnostics?.timedOutChannels.includes(channelName) === true ||
      observation.captureDiagnostics?.failedChannels.includes(channelName) === true
    );
  const channel = (
    name: ConsentEvidenceChannel["channel"],
    status: ConsentEvidenceChannel["status"],
    evidenceCount: number,
    reasonCodes: string[] = [],
  ): ConsentEvidenceChannel => ({
    channel: name,
    status,
    evidenceCount: Math.max(0, Math.min(100_000, evidenceCount)),
    reasonCodes: [...new Set(reasonCodes)].slice(0, 8),
  });
  const visualAvailable = input.visualCapture?.status === "available" || input.screenshots.length > 0;
  const domObserved = input.domSnapshots.some((snapshot) =>
    snapshot.consentStateAtTime === "pre_consent" && (snapshot.textExcerpt?.trim().length ?? 0) > 0
  );
  const accessibilityIncomplete = channelIncomplete("accessibility_tree");
  const accessibilityObserved =
    channelCompleted("accessibility_tree") ||
    hasObservationBasis(/accessibility_tree/i) && !accessibilityIncomplete;
  const pageScriptIncomplete = channelIncomplete("dom_inventory");
  const pageScriptObserved =
    channelCompleted("dom_inventory") ||
    hasObservationBasis(/(?:rapid|first_layer|generic_consent_surface|shadow_root|same_origin_frame|viewport|full_document)/i) &&
      !pageScriptIncomplete;
  const geometryIncomplete = channelIncomplete("geometry") || hasObservationBasis(/geometry_capture_unavailable|geometry.*(?:failed|unavailable)/i);
  const geometryObserved = !geometryIncomplete && (
    channelCompleted("geometry") || hasObservationBasis(/geometry:(?:captured|confirmed)|geometry_proof/i)
  );
  const consentObservationIncomplete =
    !consentLaneCompleted && (
      observations.some((observation) => observation.captureStatus === "incomplete") ||
      hasObservationBasis(/bounded_capture_timeout_or_failure|probe_failed|runtime_partial/i)
    );

  return [
    channel(
      "navigation_network",
      input.networkEvents.length > 0 ? "observed" : runtimeIncomplete ? "inspection_incomplete" : "not_observed",
      input.networkEvents.length,
      input.networkEvents.length > 0 ? [] : runtimeIncomplete ? ["runtime_incomplete"] : ["no_network_events_retained"],
    ),
    channel(
      "viewport_screenshot",
      visualAvailable ? "observed" : runtimeIncomplete ? "inspection_incomplete" : "not_observed",
      input.screenshots.length,
      visualAvailable ? [] : runtimeIncomplete ? ["visual_capture_incomplete"] : ["no_visual_artifact_retained"],
    ),
    channel(
      "dom_snapshot",
      domObserved ? "observed" : runtimeIncomplete ? "inspection_incomplete" : "not_observed",
      input.domSnapshots.length,
      domObserved ? [] : runtimeIncomplete ? ["dom_snapshot_incomplete"] : ["no_substantive_dom_snapshot"],
    ),
    channel(
      "accessibility_tree",
      accessibilityObserved ? "observed" : accessibilityIncomplete || consentObservationIncomplete ? "inspection_incomplete" : "not_observed",
      accessibilityObserved ? observations.filter((observation) => observation.basis.some((basis) => /accessibility_tree/i.test(basis))).length : 0,
      accessibilityObserved ? [] : accessibilityIncomplete || consentObservationIncomplete ? ["accessibility_inventory_incomplete"] : ["no_accessibility_evidence"],
    ),
    channel(
      "page_script_inventory",
      pageScriptObserved ? "observed" : pageScriptIncomplete || consentObservationIncomplete ? "inspection_incomplete" : "not_observed",
      pageScriptObserved ? observations.reduce((sum, observation) => sum + observation.controls.length, 0) : 0,
      pageScriptObserved ? [] : pageScriptIncomplete || consentObservationIncomplete ? ["page_script_inventory_incomplete"] : ["no_page_script_inventory"],
    ),
    channel(
      "cmp_runtime",
      input.cmpRuntimeObservations.length > 0 ? "observed" : runtimeIncomplete ? "inspection_incomplete" : "not_observed",
      input.cmpRuntimeObservations.length,
      input.cmpRuntimeObservations.length > 0 ? [] : runtimeIncomplete ? ["cmp_runtime_incomplete"] : ["no_cmp_runtime_signal"],
    ),
    channel(
      "geometry",
      geometryObserved ? "observed" : geometryIncomplete || runtimeIncomplete ? "inspection_incomplete" : "not_observed",
      geometryObserved ? Math.max(1, observations.reduce((sum, observation) => sum + observation.controls.length, 0)) : 0,
      geometryObserved ? [] : geometryIncomplete ? ["geometry_capture_unavailable"] : runtimeIncomplete ? ["runtime_incomplete"] : ["no_geometry_evidence"],
    ),
  ];
}

export function deriveConsentSurfaceInspectionOutcome(input: {
  cmpRuntimeObservations?: z.infer<typeof cmpRuntimeObservationSchema>[];
  consentUiObservations?: z.infer<typeof consentUiObservationSchema>[];
  domSnapshots?: z.infer<typeof domSnapshotArtifactSchema>[];
  modulesRun?: z.infer<typeof scanModuleRunSchema>[];
  networkEvents?: z.infer<typeof networkEventSchema>[];
  runtimeCoverage?: z.infer<typeof runtimeCoverageSummarySchema>;
  scanNoGoDecision?: "no_go" | "continue_with_diagnostics";
  screenshots?: z.infer<typeof screenshotArtifactSchema>[];
  visualCapture?: z.infer<typeof visualCaptureSummarySchema>;
}) {
  const observations = input.consentUiObservations ?? [];
  const visibleObservation = observations
    .filter((observation) => observation.likelyPresent)
    .sort((left, right) => left.observedAtMs - right.observedAtMs)[0] ?? null;
  const latestObservation = observations
    .slice()
    .sort((left, right) => right.observedAtMs - left.observedAtMs)[0] ?? null;
  const actionableControlObserved = observations.some((observation) =>
    observation.layerInspected === "first_layer" &&
    (
      (observation.controls.length === 0 && (observation.acceptControlObserved ||
        observation.rejectControlObserved || observation.managePreferencesControlObserved)) ||
      observation.controls.some((control) =>
        isConsentControlInteractionEligible(control) &&
        control.visible !== false &&
        (
          control.semanticRole === "explicit_accept" ||
          control.semanticRole === "reject" ||
          control.semanticRole === "necessary_only" ||
          control.semanticRole === "preferences" ||
          control.semanticRole === "dismiss" ||
          (
            !control.semanticRole &&
            ["accept_all", "reject_all", "manage_preferences", "save_preferences"].includes(control.actionType)
          )
        )
      )
    )
  );
  // A CMP runtime observation identifies consent-management technology, but it
  // does not prove that a user-visible consent surface was rendered. Keep the
  // technology signal separate from the consent-surface observation so a
  // script/library signal cannot be projected as a confirmed banner.
  const consentSurfaceObserved = Boolean(visibleObservation);
  const preConsentRun = (input.modulesRun ?? []).find((moduleRun) => moduleRun.moduleName === "preConsentRuntimeScanner");
  const expectedDocumentSnapshot = input.domSnapshots?.at(-1);
  const expectedDocumentUrl = expectedDocumentSnapshot?.url ??
    observations.at(-1)?.documentUrl ?? null;
  const representativeScreenshots = (input.screenshots ?? [])
    .filter((screenshot) => screenshot.consentStateAtTime === "pre_consent")
    .map((screenshot) => ({
      documentIdentity: screenshot.documentIdentity,
      url: screenshot.url,
    }));
  const bindingContext: ConsentEvidenceBindingContext = {
    expectedDocumentIdentity: expectedDocumentSnapshot?.documentIdentity,
    expectedDocumentUrl,
    representativeScreenshots,
  };
  const terminalRecoveryCompleted = observations.some((observation) =>
    isVerifiedTerminalConsentPacket(observation, bindingContext)
  );
  const verifiedPositiveCaptureCompleted = hasVerifiedPositiveConsentCapture(observations, bindingContext);
  const verifiedNegativeCaptureCompleted = hasVerifiedNegativeConsentCapture(observations, bindingContext);
  const consentLaneCompleted = terminalRecoveryCompleted || verifiedPositiveCaptureCompleted || verifiedNegativeCaptureCompleted;
  const observationFailed = observations.length === 0 || (
    !consentLaneCompleted && (
      hasUnresolvedAdaptivePartialConsentInventory(observations, bindingContext) ||
      observations.some((observation) =>
        observation.captureStatus === "incomplete" ||
        (
          observation.captureStatus === undefined &&
          (
            observation.basis.includes("bounded_capture_timeout_or_failure") ||
            observation.basis.includes("inventory:probe_failed") ||
            observation.basis.includes("geometry_capture_unavailable")
          )
        )
      )
    )
  );
  const settledInventoryCompleted = terminalRecoveryCompleted || observations.some((observation) =>
    observation.basis.includes("settled_control_inventory_completed")
  );
  const supersededConsentRecoveryLimitations = new Set([
    // A verified recovery only completes the consent-surface lane. General
    // runtime coverage remains limited and is retained unchanged in the
    // bundle; these keys are ignored only for this derived inspection.
    "pre_consent_runtime_partial",
    "consent_ui_capture_timed_out",
    "consent_control_inventory_probe_failed",
    "consent_control_geometry_unavailable",
    // These remain available as runtime diagnostics. Once the consent-proof
    // lane independently retained a verified same-document negative packet,
    // they do not invalidate consent-surface coverage.
    "cmp_runtime_without_actionable_surface",
    // The runtime lane may still be loading after the independent consent
    // lane completed. Keep its inventory limitation on runtime evidence only.
    "runtime_page_inventory_document_loading",
    "runtime_page_inventory_document_unsettled",
  ]);
  const materialLimitationKeys = (input.runtimeCoverage?.limitationKeys ?? []).filter(
    (key) => key !== "post_consent_flow_runtime_disabled" &&
      !(key === "scan_no_go_diagnostics" && consentLaneCompleted && input.scanNoGoDecision === "continue_with_diagnostics") &&
      !(consentLaneCompleted && supersededConsentRecoveryLimitations.has(key))
  );
  const retainedVisualOrDomEvidence =
    input.visualCapture?.status === "available" ||
    (input.screenshots ?? []).some((artifact) => artifact.consentStateAtTime === "pre_consent") ||
    (input.domSnapshots ?? []).some((artifact) => artifact.consentStateAtTime === "pre_consent");
  const inspectionLimitationKeys = [
    // The final producer may retain its earlier positive facts while removing
    // stale geometry from completion. A settled-inventory marker cannot restore
    // complete negative coverage after that explicit freshness correction.
    ...(latestObservation?.basis.includes("geometry:checkpoint_precedes_latest_inventory") &&
      !latestObservation.captureDiagnostics?.completedChannels.includes("geometry")
      ? ["geometry:checkpoint_precedes_latest_inventory"] : []),
    ...(latestObservation?.basis?.includes(UNRESOLVED_CONSENT_DECISION) ? [UNRESOLVED_CONSENT_DECISION] : []),
    ...(latestObservation?.controls?.some((control) => control.tagName === "ax-node" &&
      (control.visibilityEvidence !== "box_model_verified" || control.consentContextEvidence !== "local_surface"))
      ? ["accessibility_control_proof_unverified"] : []),
    ...materialLimitationKeys,
    !consentSurfaceObserved && latestObservation?.documentReadyState === "loading"
      ? "consent_surface_inspection_document_still_loading"
      : null,
    !preConsentRun ? "consent_surface_inspection_runtime_not_run" : null,
    preConsentRun && preConsentRun.status !== "completed" && !consentLaneCompleted
      ? `consent_surface_inspection_runtime_${preConsentRun.status}`
      : null,
    observations.length === 0 ? "consent_surface_inspection_observation_missing" : null,
    observationFailed ? "consent_surface_inspection_observation_incomplete" : null,
    !consentSurfaceObserved && !settledInventoryCompleted
      ? "consent_surface_inspection_settled_inventory_missing"
      : null,
    !retainedVisualOrDomEvidence ? "consent_surface_inspection_visual_or_dom_missing" : null,
  ].filter((value): value is string => value !== null)
    .filter((value, index, values) => values.indexOf(value) === index)
    .slice(0, 16);
  const inspectionCompleted =
    (preConsentRun?.status === "completed" || consentLaneCompleted) &&
    input.runtimeCoverage?.coverageStatus !== "limited_none" &&
    input.runtimeCoverage?.coverageStatus !== "not_applicable" &&
    inspectionLimitationKeys.length === 0;
  const coverageStatus = inspectionCompleted ? "complete" as const : "limited" as const;
  const evidenceSources = [
    observations.length > 0 ? "consent_ui_observation" as const : null,
    actionableControlObserved ? "control_inventory" as const : null,
    (input.cmpRuntimeObservations ?? []).length > 0 ? "cmp_runtime" as const : null,
    (input.domSnapshots ?? []).some((artifact) => artifact.consentStateAtTime === "pre_consent") ? "dom_snapshot" as const : null,
    retainedVisualOrDomEvidence && (
      input.visualCapture?.status === "available" ||
      (input.screenshots ?? []).some((artifact) => artifact.consentStateAtTime === "pre_consent")
    ) ? "visual_capture" as const : null,
  ].filter((value): value is NonNullable<typeof value> => value !== null);
  const evidenceChannels = deriveConsentEvidenceChannels({
    cmpRuntimeObservations: input.cmpRuntimeObservations ?? [],
    consentUiObservations: observations,
    domSnapshots: input.domSnapshots ?? [],
    modulesRun: input.modulesRun ?? [],
    networkEvents: input.networkEvents ?? [],
    screenshots: input.screenshots ?? [],
    visualCapture: input.visualCapture,
  });
  const outcome = consentSurfaceObserved
    ? actionableControlObserved
      ? "actionable_surface_observed" as const
      : "non_actionable_surface_observed" as const
    : inspectionCompleted
      ? "no_surface_observed_complete_coverage" as const
      : "indeterminate_limited_coverage" as const;

  return consentSurfaceInspectionOutcomeSchema.parse({
    outcome,
    coverageStatus,
    inspectionCompleted,
    inspectedPreInteraction: true,
    consentSurfaceObserved,
    actionableControlObserved,
    observedAtMs: visibleObservation?.observedAtMs ?? latestObservation?.observedAtMs ?? null,
    evidenceSources,
    evidenceChannels,
    limitationKeys: inspectionLimitationKeys,
  });
}

export const visualAccessReviewSchema = z.object({
  artifact_ref: z.string().max(160).nullable().optional(),
  artifactRef: z.string().max(160).nullable().optional(),
  confidence: confidenceSchema,
  go_no_go: z.enum(["GO", "NO_GO"]),
  goNoGo: z.enum(["GO", "NO_GO"]).optional(),
  key_visual_evidence: z.array(z.string().max(360)).max(6).default([]),
  keyVisualEvidence: z.array(z.string().max(360)).max(6).optional(),
  page_state: z.enum([
    "access_blocked",
    "auth_or_login_wall",
    "blank_or_unusable",
    "captcha_or_challenge",
    "capture_failed",
    "challenge_or_robot_page",
    "degraded_but_useful",
    "maintenance_or_unavailable",
    "missing_visual_artifact",
    "parked_or_placeholder",
    "visual_error_shell",
    "wrong_site_or_soft_404",
  ]),
  pageState: z.string().max(80).optional(),
  reason_code: z.string().max(120),
  reasonCode: z.string().max(120).optional(),
  short_explanation: z.string().max(500),
  shortExplanation: z.string().max(500).optional(),
  status: z.enum(["available", "missing_visual_artifact"]),
  version: z.literal("visual-access-review-v1"),
});

export const scanNoGoAssessmentSchema = z.object({
  status: z.enum(["available"]),
  version: z.literal("scan-no-go-assessment-v1"),
  decision: z.enum(["no_go", "continue_with_diagnostics"]),
  scanNoGoConfidence: confidenceSchema,
  visualScreenshotNoGoConfidence: confidenceSchema.optional(),
  reasonCodes: z.array(z.string().max(120)).max(16).default([]),
  corroboratorCodes: z.array(z.string().max(120)).max(16).default([]),
  contradictorCodes: z.array(z.string().max(120)).max(16).default([]),
  supportingSignals: z.record(z.union([
    z.boolean(),
    z.number(),
    z.string().max(160),
    z.null(),
  ])).default({}),
  evidenceRefs: z.array(z.string().max(160)).max(16).default([]),
});

export const scanEvidenceLaneAssessmentSchema = z.object({
  status: z.literal("available"),
  version: z.literal("scan-evidence-lane-assessment-v1"),
  outcome: z.enum(["usable", "partial_with_diagnostics", "no_go"]),
  lanes: z.object({
    homepageRuntime: z.enum(["usable", "limited", "unusable"]),
    consent: z.enum(["usable", "limited", "not_testable"]),
    cookiesTrackers: z.enum(["usable", "limited", "not_testable"]),
    policyGdpr: z.enum(["usable", "limited", "not_testable"]),
    transport: z.enum(["usable", "limited", "not_testable"]),
  }),
  usablePolicySurfaceUrls: z.array(z.string().max(500)).max(8).default([]),
  limitationKeys: z.array(z.string().max(120)).max(24).default([]),
  evidenceRefs: z.array(z.string().max(160)).max(24).default([]),
});

export const evidenceExcerptKindSchema = z.enum([
  "network_request",
  "network_response",
  "cookie_set",
  "cookie_sent",
  "script_loaded",
  "iframe_loaded",
  "storage_observed",
  "consent_ui_observed",
  "screenshot",
  "dom_snapshot",
  "policy_surface_placeholder",
]);

export const displaySafeEvidenceExcerptSchema = z.object({
  excerptId: z.string(),
  sourceEventId: z.string().optional(),
  sourceEventType: z.string().optional(),
  sourceScanner: z.string().optional(),
  scenario: z.string().optional(),
  consentStateAtTime: consentStateSchema.optional(),
  pagePhase: pagePhaseSchema.optional(),
  observedAtMs: z.number().int().nonnegative().optional(),
  evidenceKind: evidenceExcerptKindSchema,
  displayLabel: z.string(),
  displayValueRedacted: z.string().optional(),
  hostname: z.string().optional(),
  path: z.string().optional(),
  queryParamNames: z.array(z.string()).default([]),
  cookieNames: z.array(z.string()).default([]),
  headerNames: z.array(z.string()).default([]),
  vendorRef: z.string().optional(),
  journeyId: z.string().optional(),
  artifactRefs: z.array(artifactRefSchema).default([]),
  sensitivity: z.enum(["safe", "redacted", "internal_only"]).default("safe"),
  redactionReason: z.string().optional(),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
});

// Type annotation bounds declaration size; runtime validation is unchanged.
const canonicalPolicyObservationSchema: z.ZodType<z.output<typeof policySurfaceObservationSchema>, z.ZodTypeDef, unknown> = policySurfaceObservationSchema;
const canonicalDomSnapshotSchema: z.ZodType<z.output<typeof domSnapshotArtifactSchema>, z.ZodTypeDef, unknown> = domSnapshotArtifactSchema;
const canonicalRuntimeCmsMetadataSnapshotSchema: z.ZodType<z.output<typeof runtimeCmsMetadataSnapshotSchema>, z.ZodTypeDef, z.input<typeof runtimeCmsMetadataSnapshotSchema>> = runtimeCmsMetadataSnapshotSchema;
const canonicalConsentUiObservationSchema: z.ZodType<z.output<typeof consentUiObservationSchema>, z.ZodTypeDef, z.input<typeof consentUiObservationSchema>> = consentUiObservationSchema;
const canonicalConsentInspectionSchema: z.ZodType<z.output<typeof consentSurfaceInspectionOutcomeSchema>, z.ZodTypeDef, z.input<typeof consentSurfaceInspectionOutcomeSchema>> = consentSurfaceInspectionOutcomeSchema;
const canonicalPolicyInspectionSchema: z.ZodType<z.output<typeof policySurfaceInspectionOutcomeSchema>, z.ZodTypeDef, z.input<typeof policySurfaceInspectionOutcomeSchema>> = policySurfaceInspectionOutcomeSchema;
const canonicalNetworkEventSchema: z.ZodType<NetworkEvent, z.ZodTypeDef, z.input<typeof networkEventSchema>> = networkEventSchema;
const canonicalNetworkResponseEventSchema: z.ZodType<NetworkResponseEvent, z.ZodTypeDef, z.input<typeof networkResponseEventSchema>> = networkResponseEventSchema;
const bundleField0: z.ZodType<z.output<typeof runtimeEvidenceEventSchema>, z.ZodTypeDef, z.input<typeof runtimeEvidenceEventSchema>> = runtimeEvidenceEventSchema;
const bundleField1: z.ZodType<z.output<typeof derivedRuntimeSignalsSchema>, z.ZodTypeDef, z.input<typeof derivedRuntimeSignalsSchema>> = derivedRuntimeSignalsSchema;
const bundleField2: z.ZodType<z.output<typeof consentFlowObservationSchema>, z.ZodTypeDef, z.input<typeof consentFlowObservationSchema>> = consentFlowObservationSchema;
const bundleField3: z.ZodType<z.output<typeof consentActionAttemptSchema>, z.ZodTypeDef, z.input<typeof consentActionAttemptSchema>> = consentActionAttemptSchema;
const bundleField4: z.ZodType<z.output<typeof observedJourneySchema>, z.ZodTypeDef, z.input<typeof observedJourneySchema>> = observedJourneySchema;
const bundleField5: z.ZodType<z.output<typeof cookieSnapshotSchema>, z.ZodTypeDef, z.input<typeof cookieSnapshotSchema>> = cookieSnapshotSchema;
const bundleField6: z.ZodType<z.output<typeof normalizedVendorObservationSchema>, z.ZodTypeDef, z.input<typeof normalizedVendorObservationSchema>> = normalizedVendorObservationSchema;
const canonicalModuleRunSchema: z.ZodType<z.output<typeof scanModuleRunSchema>, z.ZodTypeDef, z.input<typeof scanModuleRunSchema>> = scanModuleRunSchema;
const canonicalLaneRunSchema: z.ZodType<z.output<typeof scanLaneRunSchema>, z.ZodTypeDef, z.input<typeof scanLaneRunSchema>> = scanLaneRunSchema;
const canonicalGpcNavigationRecoverySchema: z.ZodType<z.output<typeof gpcNavigationRecoverySchema>, z.ZodTypeDef, z.input<typeof gpcNavigationRecoverySchema>> = gpcNavigationRecoverySchema;
const canonicalRuntimeCoverageSchema: z.ZodType<z.output<typeof runtimeCoverageSummarySchema>, z.ZodTypeDef, z.input<typeof runtimeCoverageSummarySchema>> = runtimeCoverageSummarySchema;
const canonicalScanEvidenceLaneAssessmentSchema: z.ZodType<z.output<typeof scanEvidenceLaneAssessmentSchema>, z.ZodTypeDef, z.input<typeof scanEvidenceLaneAssessmentSchema>> = scanEvidenceLaneAssessmentSchema;
const canonicalVisualAccessReviewSchema: z.ZodType<z.output<typeof visualAccessReviewSchema>, z.ZodTypeDef, z.input<typeof visualAccessReviewSchema>> = visualAccessReviewSchema;
const canonicalCollectionSurfaceInventorySchema: z.ZodType<z.output<typeof collectionSurfaceInventorySchema>, z.ZodTypeDef, z.input<typeof collectionSurfaceInventorySchema>> = collectionSurfaceInventorySchema;
const canonicalFormDestinationTraceSchema: z.ZodType<z.output<typeof formDestinationTraceSchema>, z.ZodTypeDef, z.input<typeof formDestinationTraceSchema>> = formDestinationTraceSchema;
const canonicalCollectionSurfaceSnapshotSchema: z.ZodType<z.output<typeof collectionSurfaceSnapshotSchema>, z.ZodTypeDef, z.input<typeof collectionSurfaceSnapshotSchema>> = collectionSurfaceSnapshotSchema;
const canonicalCrossPageRejectEvidenceSchema: z.ZodType<z.output<typeof crossPageRejectEvidenceSchema>, z.ZodTypeDef, z.input<typeof crossPageRejectEvidenceSchema>> = crossPageRejectEvidenceSchema;
const canonicalFullSiteCrossPageRejectSchema: z.ZodType<z.output<typeof fullSiteCrossPageRejectSchema>, z.ZodTypeDef, z.input<typeof fullSiteCrossPageRejectSchema>> = fullSiteCrossPageRejectSchema;
const canonicalScanFields = {
  accessibilityAudit: canonicalAccessibilityAuditSchema.optional(),
  runtimeMetadataSnapshots: z.array(canonicalDomSnapshotSchema).max(1).optional(),
  runtimeCmsMetadataSnapshot: canonicalRuntimeCmsMetadataSnapshotSchema.optional(),
  runtimeEvidenceClock: runtimeEvidenceClockSchema.optional(),
  resourceInventoryContext: z.object({
    finalUrl: z.string().max(2000), links: z.array(z.string().max(2000)).max(5000),
    consentChoiceLink: z.string().url().max(500).optional(),
    configuration: z.record(z.unknown()), configurationHash: z.string().regex(/^[a-f0-9]{64}$/),
  }).optional(),
  scanId: z.string(),
  url: z.string(),
  normalizedUrl: z.string(),
  startedAt: z.string(),
  completedAt: z.string(),
  region: z.string().optional(),
  scanProfile: scanProfileSchema,
  modulesRun: z.array(canonicalModuleRunSchema),
  scanLaneRuns: z.array(canonicalLaneRunSchema).max(8).default([]),
  postAcceptEvidence: canonicalPostAcceptPacketSchema.optional(),
  postAcceptLaneOutcome: canonicalPostAcceptLaneSchema.optional(),
  postRefusalEvidence: canonicalPostRefusalPacketSchema.optional(),
  postRefusalLaneOutcome: canonicalPostRefusalLaneSchema.optional(),
  crossPageRejectEvidence: canonicalCrossPageRejectEvidenceSchema.optional(),
  fullSiteCrossPageReject: canonicalFullSiteCrossPageRejectSchema.optional(),
  individualSelection: localIndividualSelectionSchema.optional(),
  gpcResponseAssessment: canonicalBundleGpcResponseAssessmentSchema.optional(),
  gpcActivityComparison: canonicalGpcActivityComparisonSchema.optional(),
  gpcCmpStateComparison: canonicalGpcCmpStateComparisonSchema.optional(),
  gpcCmpPairBlocker: gpcCmpPairBlockerSchema.optional(),
  gpcSignalObservation: canonicalBundleGpcSignalObservationSchema.optional(),
  gpcPrototypeSessionBinding: gpcPrototypeSessionBindingSchema.optional(),
  gpcObservationSession: canonicalGpcSessionSchema.optional(),
  gpcIdentityVisit: identityVisit.optional(),
  gpcImpactCapture: canonicalImpactCaptureSchema.optional(),
  gpcNavigationRecovery: canonicalGpcNavigationRecoverySchema.optional(),
  gpcImpactSemanticObservation: canonicalImpactSemanticSchema.optional(),
};
const canonicalEvidenceFields = {
  runtimeTimeline: z.array(bundleField0),
  networkEvents: z.array(canonicalNetworkEventSchema),
  networkResponseEvents: z.array(canonicalNetworkResponseEventSchema).default([]),
  automatedAccessObservation: automatedAccessObservationSchema.optional(),
  siteResourceSizeSummary: siteResourceSizeSummarySchema.optional(),
  cookieEvents: z.array(cookieEventSchema),
  cookieSnapshots: z.array(bundleField5),
  storageSnapshots: z.array(storageSnapshotSchema),
  scriptEvents: z.array(scriptEventSchema),
  runtimeScriptEvidence: z.array(runtimeScriptEvidenceSchema).max(8).optional(),
  storageReadTrace: storageReadTraceSchema.optional(),
  iframeEvents: z.array(iframeEventSchema),
  consentUiObservations: z.array(canonicalConsentUiObservationSchema),
  collectionSurfaceObservations: z.array(collectionSurfaceObservationSchema).default([]),
  collectionSurfaceInventory: canonicalCollectionSurfaceInventorySchema.optional(),
  formDestinationTrace: canonicalFormDestinationTraceSchema.optional(),
  collectionSurfaceSnapshots: z.array(canonicalCollectionSurfaceSnapshotSchema).max(MAX_COLLECTION_SURFACE_FORMS).optional(),
  consentInteractionEvents: z.array(consentInteractionEventSchema).default([]),
  consentFlowObservations: z.array(bundleField2).default([]),
  consentActionCandidates: z.array(consentActionCandidateSchema).default([]),
  consentActionAttempts: z.array(bundleField3).default([]),
  consentFlowComparisons: z.array(consentFlowComparisonSchema).default([]),
  policySurfaceObservations: z.array(canonicalPolicyObservationSchema).default([]),
  siteIntegrityObservation: siteIntegrityObservationSchema.optional(),
  transportSecurityObservations: z.array(transportSecurityObservationSchema).default([]),
  cmpRuntimeObservations: z.array(cmpRuntimeObservationSchema).default([]),
  screenshots: z.array(screenshotArtifactSchema),
  homepageScreenshot: homepageScreenshotStateSchema.optional(),
  domSnapshots: z.array(canonicalDomSnapshotSchema),
  normalizedVendorObservations: z.array(bundleField6),
  observedJourneys: z.array(bundleField4).default([]),
  derivedRuntimeSignals: bundleField1,
  runtimeCoverage: canonicalRuntimeCoverageSchema.optional(),
  consentSurfaceInspection: canonicalConsentInspectionSchema.optional(),
  policySurfaceInspection: canonicalPolicyInspectionSchema.optional(),
  visualCapture: visualCaptureSummarySchema.optional(),
  scanNoGoAssessment: scanNoGoAssessmentSchema.optional(),
  scan_no_go_assessment: scanNoGoAssessmentSchema.optional(),
  scanEvidenceLaneAssessment: canonicalScanEvidenceLaneAssessmentSchema.optional(),
  scan_evidence_lane_assessment: canonicalScanEvidenceLaneAssessmentSchema.optional(),
  visualAccessReview: canonicalVisualAccessReviewSchema.optional(),
  visual_access_review: canonicalVisualAccessReviewSchema.optional(),
  artifactRefs: z.array(artifactRefSchema),
  scannerBuildProvenance: scannerBuildProvenanceSchema.optional(),
  scannerVersion: z.string(),
  schemaVersion: z.string(),
};
const canonicalEvidenceBundleObjectSchema: z.ZodObject<typeof canonicalScanFields & typeof canonicalEvidenceFields> =
  z.object({...canonicalScanFields, ...canonicalEvidenceFields});
const canonicalEvidenceBundleBaseSchema: z.ZodType<z.output<typeof canonicalEvidenceBundleObjectSchema>, z.ZodTypeDef, z.input<typeof canonicalEvidenceBundleObjectSchema>> = canonicalEvidenceBundleObjectSchema.superRefine((bundle, context) => {
  if (bundle.runtimeEvidenceClock && !resolveRuntimeEvidenceClock(bundle)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Runtime evidence clock is not bound to this bundle and lane.", path: ["runtimeEvidenceClock"] });
  }
  const policyObservationIds = new Set<string>();
  bundle.policySurfaceObservations.forEach((observation, index) => {
    if (policyObservationIds.has(observation.observationId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Duplicate policy surface observationId: ${observation.observationId}`,
        path: ["policySurfaceObservations", index, "observationId"],
      });
      return;
    }
    policyObservationIds.add(observation.observationId);
  });
});

// Keep the large legacy contract named, preserving defaults and input types while adding a bounded extension.
type CmpBundleExtension = { saleSharingOptOut?: VerifiedSaleSharingOptOut; saleSharingOptOutLaneOutcome?: SaleSharingOptOutLaneOutcome; cmpBasicEvidence?: CmpBasicEvidence; cmpPreferencesEvidence?: CmpPreferencesEvidence; cmpPreferenceLaneOutcome?: { diagnostic?: CaptureFailureDiagnostic; status: "joined" | "limited"; startedAt: string; completedAt: string; limitationCode?: "preference_budget_exhausted" | "preference_worker_failed" | "preference_inspection_cancelled" } };
export const canonicalEvidenceBundleSchema: z.ZodType<
  z.output<typeof canonicalEvidenceBundleBaseSchema> & CmpBundleExtension & { gpcMeasurementInventory?: GpcMeasurementInventory; runtimeEvidenceGraphs?: RuntimeEvidenceGraph[]; runtimeEvidenceGraphDiagnostics?: RuntimeGraphVerificationDiagnostic[] },
  z.ZodTypeDef,
  z.input<typeof canonicalEvidenceBundleBaseSchema> & CmpBundleExtension & { gpcMeasurementInventory?: GpcMeasurementInventory; runtimeEvidenceGraphs?: RuntimeEvidenceGraph[]; runtimeEvidenceGraphDiagnostics?: RuntimeGraphVerificationDiagnostic[] }
> = withRuntimeGraphCompatibility(canonicalEvidenceBundleBaseSchema.and(z.object({
  gpcMeasurementInventory: gpcMeasurementInventorySchema.optional(),
  saleSharingOptOut: verifiedSaleSharingOptOutSchema.optional(),
  saleSharingOptOutLaneOutcome: saleSharingOptOutLaneOutcomeSchema.optional(),
  cmpBasicEvidence: cmpBasicEvidenceSchema.optional(),
  cmpPreferencesEvidence: cmpPreferencesEvidenceSchema.optional(),
  cmpPreferenceLaneOutcome: z.object({ diagnostic: captureFailureDiagnosticSchema.optional(), status: z.enum(["joined", "limited"]), startedAt: z.string().datetime(), completedAt: z.string().datetime(), limitationCode: z.enum(["preference_budget_exhausted", "preference_worker_failed", "preference_inspection_cancelled"]).optional() }).optional(),
  runtimeEvidenceGraphs: z.array(canonicalRuntimeEvidenceGraphSchema).max(RUNTIME_EVIDENCE_GRAPH_LIMITS.graphs).optional(),
  runtimeEvidenceGraphDiagnostics: z.array(runtimeGraphVerificationDiagnosticSchema).max(4).optional(),
})));

export const endpointEnrichmentOverlayEntrySchema = z.object({
  basis: z.array(z.string().max(120)).default([]),
  dnsCnameChain: z.array(z.string().max(255)).default([]),
  endpointGeographyJurisdiction: z.string().max(24).optional(),
  endpointGeographyLocationLabel: z.string().max(120).optional(),
  endpointGeographyPrecision: endpointGeographyPrecisionSchema.optional(),
  endpointGeographyProvider: z.string().max(80).optional(),
  endpointGeographyRegion: z.string().max(80).optional(),
  endpointGeographyStatus: endpointGeographyStatusSchema,
  hostname: z.string().max(255),
  registryObservationCount: z.number().int().nonnegative().optional(),
});

export const endpointEnrichmentOverlaySchema = z.object({
  overlayVersion: z.literal("certscore.endpoint_enrichment_overlay.1"),
  generatedAt: z.string(),
  sourceBundleScanId: z.string(),
  sourceRegistryUpdatedAt: z.string().optional(),
  endpointOverlays: z.array(endpointEnrichmentOverlayEntrySchema).default([]),
});

export const findingEligibilityResultSchema = z.object({
  status: z.enum(["eligible", "not_eligible", "deferred"]),
  reasons: z.array(z.string()).default([]),
});

export const coverageLimitationSchema = z.object({
  limitationKey: z.string(),
  description: z.string(),
  affectedFindingKeys: z.array(z.string()).default([]),
  sourceModulesRequired: z.array(z.string()).default([]),
  sourceModulesPresent: z.array(z.string()).default([]),
});

export const findingCandidateSchema = z.object({
  findingKey: z.string(),
  title: z.string(),
  eligibility: findingEligibilityResultSchema,
  matchedCriteria: z.array(z.string()).default([]),
  missingCorroborators: z.array(z.string()).default([]),
  demotionReasons: z.array(z.string()).default([]),
  confidence: confidenceSchema,
  directVsInferred: directVsInferredSchema,
  sourceEvidenceRefs: z.array(evidenceRefSchema).default([]),
  evidenceExcerptIds: z.array(z.string()).default([]),
  relatedVendors: z.array(normalizedVendorObservationSchema).default([]),
  sourceModulesRequired: z.array(z.string()).default([]),
  sourceModulesPresent: z.array(z.string()).default([]),
  coverageLimitations: z.array(coverageLimitationSchema).default([]),
});

export const reportProjectionSchema = z.object({
  projectionVersion: z.string(),
  generatedAt: z.string(),
  findingKeys: z.array(z.string()).default([]),
  notes: z.array(z.string()).default([]),
});

export const regulatoryReviewRowStatusSchema = z.enum([
  "checked",
  "gap_observed",
  "review_signal",
  "not_observed",
  "not_testable",
  "not_applicable",
  "litigation_risk_signal",
]);

export const regulatoryReviewEvidenceCapabilitySchema = z.enum([
  "currently_supported",
  "near_term_supported",
  "policy_mapping_only",
]);

export const regulatoryReviewRowSchema = z.object({
  id: z.string(),
  label: z.string(),
  note: z.string(),
  status: regulatoryReviewRowStatusSchema,
  evidenceCapability: regulatoryReviewEvidenceCapabilitySchema,
  evidenceRefs: z.array(z.string()).default([]),
  regulatoryMapping: z.array(z.string()).default([]),
  sourceFindingKeys: z.array(z.string()).default([]),
  missingOrIncompleteSourceSignals: z.array(z.string()).default([]),
});

export const regulatoryReviewAreaSchema = z.object({
  id: z.string(),
  navLabel: z.string(),
  title: z.string(),
  subtitle: z.string(),
  summary: z.string(),
  maturityLabel: z.enum(["Alpha", "Beta"]).default("Beta"),
  rows: z.array(regulatoryReviewRowSchema),
  sourceStage: z.literal("certscore-review-engine"),
});

export const regulatoryReviewOutputSchema = z.object({
  reviewVersion: z.literal("certscore.v2.regulatory_review.1"),
  generatedAt: z.string(),
  sourceReviewId: z.string(),
  scanId: z.string(),
  url: z.string(),
  areas: z.array(regulatoryReviewAreaSchema),
  notes: z.array(z.string()).default([]),
});

export const reviewResultSchema = z.object({
  reviewId: z.string(),
  scanId: z.string(),
  url: z.string(),
  reviewedAt: z.string(),
  schemaVersion: z.string(),
  sourceBundleSchemaVersion: z.string(),
  sourceModulesPresent: z.array(z.string()).default([]),
  findingCandidates: z.array(findingCandidateSchema),
  evidenceExcerpts: z.array(displaySafeEvidenceExcerptSchema).default([]),
  coverageLimitations: z.array(coverageLimitationSchema).default([]),
  reportProjection: reportProjectionSchema.optional(),
  regulatoryReview: regulatoryReviewOutputSchema.optional(),
});

export type DirectVsInferred = z.infer<typeof directVsInferredSchema>;
export type ConsentState = z.infer<typeof consentStateSchema>;
export type EndpointAttributionStatus = z.infer<typeof endpointAttributionStatusSchema>;
export type EndpointGeographyStatus = z.infer<typeof endpointGeographyStatusSchema>;
export type EndpointGeographyPrecision = z.infer<typeof endpointGeographyPrecisionSchema>;
export type EndpointSubtype = z.infer<typeof endpointSubtypeSchema>;
export type EvidenceRef = z.infer<typeof evidenceRefSchema>;
export type BrowserDocumentIdentity = z.infer<typeof browserDocumentIdentitySchema>;
export type ArtifactRef = z.infer<typeof artifactRefSchema>;
export type EvidenceExcerptKind = z.infer<typeof evidenceExcerptKindSchema>;
export type DisplaySafeEvidenceExcerpt = z.infer<typeof displaySafeEvidenceExcerptSchema>;
export type VendorMatchSourceType = z.infer<typeof vendorMatchSourceTypeSchema>;
export type ScanProfile = z.infer<typeof scanProfileSchema>;
export type ScanMetadata = z.infer<typeof scanMetadataSchema>;
export type ScannerBuildProvenance = z.infer<typeof scannerBuildProvenanceSchema>;
export type ScanModuleRun = z.infer<typeof scanModuleRunSchema>;
export type RuntimeEvidenceEvent = z.infer<typeof runtimeEvidenceEventSchema>;
export type NetworkEvent = z.infer<typeof networkEventSchema>;
export type NetworkResponseEvent = z.infer<typeof networkResponseEventSchema>;
export type NetworkDestination = z.infer<typeof networkDestinationSchema>;
export type AutomatedAccessObservation = z.infer<typeof automatedAccessObservationSchema>;
export type CookieEvent = z.infer<typeof cookieEventSchema>;
export type SetCookieMetadata = z.infer<typeof setCookieMetadataSchema>;
export type CookieSnapshot = z.infer<typeof cookieSnapshotSchema>;
export type StorageSnapshot = z.infer<typeof storageSnapshotSchema>;
export type ScriptEvent = z.infer<typeof scriptEventSchema>;
export type IframeEvent = z.infer<typeof iframeEventSchema>;
export type ConsentUiObservation = z.infer<typeof consentUiObservationSchema>;
export type CollectionSurfaceObservation = z.infer<typeof collectionSurfaceObservationSchema>;
export type CollectionSurfaceSemanticCategory = z.infer<typeof collectionSurfaceSemanticCategorySchema>;
export type CollectionSurfaceEvidenceRef = z.infer<typeof collectionSurfaceEvidenceRefSchema>;
export type CollectionSurfaceField = z.infer<typeof collectionSurfaceFieldSchema>;
export type CollectionSurfaceForm = z.infer<typeof collectionSurfaceFormSchema>;
export type CollectionSurfaceInventoryCoverage = z.infer<typeof collectionSurfaceInventoryCoverageSchema>;
export type CollectionSurfaceInventory = z.infer<typeof collectionSurfaceInventorySchema>;
export type CollectionSurfaceAssessment = z.infer<typeof collectionSurfaceAssessmentSchema>;
export type ConsentInteractionEvent = z.infer<typeof consentInteractionEventSchema>;
export type ConsentFlowScenario = z.infer<typeof consentFlowScenarioSchema>;
export type ConsentScenarioPlanningMode = z.infer<typeof consentScenarioPlanningModeSchema>;
export type ConsentScenarioPolicyPlanningStatus = z.infer<typeof consentScenarioPolicyPlanningStatusSchema>;
export type ConsentScenarioStatus = z.infer<typeof consentScenarioStatusSchema>;
export type ConsentScenarioSkipReason = z.infer<typeof consentScenarioSkipReasonSchema>;
export type ConsentActionType = z.infer<typeof consentActionTypeSchema>;
export type ConsentActionCandidate = z.infer<typeof consentActionCandidateSchema>;
export type ConsentActionAttempt = z.infer<typeof consentActionAttemptSchema>;
export type ConsentFlowObservation = z.infer<typeof consentFlowObservationSchema>;
export type ConsentFlowComparison = z.infer<typeof consentFlowComparisonSchema>;
export type ConsentScenarioPlanArtifact = z.infer<typeof consentScenarioPlanArtifactSchema>;
export type ConsentScenarioExecutionArtifact = z.infer<typeof consentScenarioExecutionArtifactSchema>;
export type ConsentFlowTraceArtifact = z.infer<typeof consentFlowTraceArtifactSchema>;
export type ConsentScenarioShadowCompareArtifact = z.infer<typeof consentScenarioShadowCompareArtifactSchema>;
export type ConsentActionRecipeResearchArtifact = z.infer<typeof consentActionRecipeResearchArtifactSchema>;
export type JourneyPhaseDelta = z.infer<typeof journeyPhaseDeltaSchema>;
export type ScreenshotArtifact = z.infer<typeof screenshotArtifactSchema>;
export type HomepageScreenshotState = z.infer<typeof homepageScreenshotStateSchema>;
export type ScreenshotSafetyFailureCode = z.infer<typeof screenshotSafetyFailureCodeSchema>;
export type VisualCaptureSummary = z.infer<typeof visualCaptureSummarySchema>;
export type DomSnapshotArtifact = z.infer<typeof domSnapshotArtifactSchema>;
export type PolicySurfaceObservation = z.infer<typeof policySurfaceObservationSchema>;
export type PolicyTextEvidenceProjection = z.infer<typeof policyTextEvidenceProjectionSchema>;
export type PolicyCookieDisclosureObservation = z.infer<typeof policyCookieDisclosureObservationSchema>;
export type NormalizedVendorObservation = z.infer<
  typeof normalizedVendorObservationSchema
>;
export type CmpRuntimeSignal = z.infer<typeof cmpRuntimeSignalSchema>;
export type CmpRuntimeObservation = z.infer<typeof cmpRuntimeObservationSchema>;
export type TransportSecurityObservation = z.infer<typeof transportSecurityObservationSchema>;
export type DerivedRuntimeSignals = z.infer<typeof derivedRuntimeSignalsSchema>;
export type RuntimeCoverageSummary = z.infer<typeof runtimeCoverageSummarySchema>;
export type PreConsentRuntimePreview = z.infer<typeof preConsentRuntimePreviewSchema>;
export type VerifiedPreConsentRuntimePreviewPacket = z.infer<typeof verifiedPreConsentRuntimePreviewPacketSchema>;
export type ConsentSurfaceInspectionOutcome = z.infer<typeof consentSurfaceInspectionOutcomeSchema>;
export type PolicySurfaceInspectionOutcome = z.infer<typeof policySurfaceInspectionOutcomeSchema>;
export type VerifiedPolicyEvidencePacket = z.infer<typeof verifiedPolicyEvidencePacketSchema>;
export type ScanNoGoAssessment = z.infer<typeof scanNoGoAssessmentSchema>;
export type ScanEvidenceLaneAssessment = z.infer<typeof scanEvidenceLaneAssessmentSchema>;
export type ScanLaneRun = z.infer<typeof scanLaneRunSchema>;
export type SiteFacingNavigationDiagnostics = z.infer<typeof siteFacingNavigationDiagnosticsSchema>;
export type VisualAccessReview = z.infer<typeof visualAccessReviewSchema>;
export type ObservedBehavior = z.infer<typeof observedBehaviorSchema>;
export type JourneyEventRef = z.infer<typeof journeyEventRefSchema>;
export type ObservedJourney = z.infer<typeof observedJourneySchema>;
export type JourneySummary = z.infer<typeof journeySummarySchema>;
export type CanonicalEvidenceBundle = z.infer<typeof canonicalEvidenceBundleSchema>;
export type EndpointEnrichmentOverlay = z.infer<typeof endpointEnrichmentOverlaySchema>;
export type EndpointEnrichmentOverlayEntry = z.infer<typeof endpointEnrichmentOverlayEntrySchema>;
export type FindingCandidate = z.infer<typeof findingCandidateSchema>;
export type FindingEligibilityResult = z.infer<
  typeof findingEligibilityResultSchema
>;
export type CoverageLimitation = z.infer<typeof coverageLimitationSchema>;
export type ReviewResult = z.infer<typeof reviewResultSchema>;
export type ReportProjection = z.infer<typeof reportProjectionSchema>;
export type RegulatoryReviewRowStatus = z.infer<typeof regulatoryReviewRowStatusSchema>;
export type RegulatoryReviewEvidenceCapability = z.infer<typeof regulatoryReviewEvidenceCapabilitySchema>;
export type RegulatoryReviewRow = z.infer<typeof regulatoryReviewRowSchema>;
export type RegulatoryReviewArea = z.infer<typeof regulatoryReviewAreaSchema>;
export type RegulatoryReviewOutput = z.infer<typeof regulatoryReviewOutputSchema>;

export const SCHEMA_VERSION = "certscore.v2.alpha.1";
export * from "./consent-action-evidence-policy";
export * from "./onetrust-applicability";
export * from "./consent-state-decision";
export * from "./after-action-capture";

export * from "./choice-path-execution";

export * from "./terminal-consent-decision";

export * from "./cms-security";

export * from "./form-destination-trace";
export * from "./california-notice-passages";
export * from "./post-accept-form-reconciliation";
export * from "./action-origin-dom-storage-observation";
export * from "./observed-action-source-proof";

export * from "./measurement-request-evidence";

export * from "./cmp-network-cookie-inventory";
export * from "./evidence-request-url";
export * from "./policy-supplement-materiality";

export * from "./consent-confirmation-diagnostics";

export * from "./california-reject-evidence";

export * from "./privacy-capture-profile";
export * from "./privacy-choice-presence";
export * from "./gdpr-narrow-posture";

export * from "./notification-acknowledgment";

export * from "./cmp-passive-diagnostics";

export * from "./consent-action-stages";

export * from "./complianz-consent-state";
export * from "./cookieyes-legacy-consent-state";

export * from './consent-receipt-capture';

export * from "./consent-receipt-availability";
export * from "./consent-category-diagnostics";
export * from "./consent-scope-exclusion";

export * from "./gpc-collection-comparison.js";

export * from "./explicit-opt-out-control";
export * from "./initial-opt-out-switch";

export * from "./conditional-opt-out-decision";
export * from "./opt-out-dispatch-rejection";

export * from "./gpc-cmp-pair-coverage";

export * from "./control-accessibility-assessment";

export * from "./osano-consent-receipt";

export * from "./individual-selection.js";
