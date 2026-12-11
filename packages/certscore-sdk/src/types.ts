import type { ScanFormsSummary, ScanScoreExplanation } from "./scan-report-summary.js";

export type PulseDetail = "tiny" | "quick" | "standard" | "full" | "summary" | "evidence";
export type NormalizedPulseDetail = "tiny" | "standard" | "full" | "summary" | "evidence";
export type PulseFormat = "json" | "markdown";
export type FreshnessMode = "latest" | "refresh";
export type ScanFrom = "eu_de" | "eu_ie" | "california" | "gb_london" | "au_sydney" | "sg_singapore";
export type ScanResultDisposition = "no_go";
export interface AccessibilityAuditSummary {
  status: "completed" | "limited" | "failed" | "not_testable";
  required: true;
  scope: "starting_page_rendered_content";
  engine: "axe-core";
  engineVersion: string | null;
  durationMs: number | null;
  failedRuleCount: number | null;
  affectedNodeCount: number | null;
  reviewRuleCount: number | null;
}
export type ScanNoGoReasonCode =
  | "blank_or_unusable_page" | "loading_or_stalled" | "redirect_only_page" | "not_found_404" | "parked_or_placeholder"
  | "site_not_ready" | "captcha_or_challenge" | "access_denied_or_forbidden_page" | "rate_limited_429"
  | "server_error_5xx" | "configuration_error" | "maintenance_or_unavailable" | "tls_or_certificate_error"
  | "unsupported_region" | "target_unreachable_or_unsuitable" | "navigation_transport_failure" | "visual_capture_failed_or_placeholder"
  | "retained_visual_error_shell" | "runtime_capture_unverified" | "unknown";
export type ScanNoGoLimitationKind = "target_site_state" | "scanner_access_limitation" | "scanner_capture_limitation";
export interface ScanNoGoResult {
  reasonCode: ScanNoGoReasonCode;
  title: string;
  explanation: string;
  summary: string;
  limitationKind: ScanNoGoLimitationKind;
  recommendedNextAction: string;
  retryLikelyToHelp: boolean;
  evidenceExcerpt?: string;
}

export type PulseJobStatus =
  | "queued"
  | "running"
  | "finalizing"
  | "completed"
  | "completed_limited"
  | "failed"
  | "expired"
  | "rate_limited";

export interface CertScoreClientOptions {
  apiKey?: string;
  baseUrl?: string;
  clientName?: "mcp" | "sdk";
  /** Internal gateway context used to preserve anonymous requester quotas. */
  forwardedClientIp?: string | null;
  /** Internal gateway secret used to authenticate the forwarded anonymous requester identity. */
  anonymousRequesterSecret?: string | null;
  /** Authenticated internal gateway surface, bound into anonymous requester proofs. */
  anonymousSurface?: "mcp_light" | "mcp_anonymous" | null;
  /** Stable, opaque hosted-MCP session binding used for anonymous quota fairness across rotating egress IPs. */
  anonymousRequesterSession?: string | null;
  timeout?: number;
}

export interface ScanOptions {
  detail?: PulseDetail;
  format?: PulseFormat;
  freshness?: FreshnessMode;
  scanFrom?: ScanFrom;
  callbackUrl?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
  signal?: AbortSignal;
  onStatusUpdate?: (status: JobStatus) => void;
  internalMcpOperation?: InternalMcpReadContext;
}

export interface SubmitScanOptions {
  detail?: PulseDetail;
  format?: PulseFormat;
  freshness?: FreshnessMode;
  scanFrom?: ScanFrom;
  signal?: AbortSignal;
}

export interface GetScanOptions {
  detail?: PulseDetail;
  format?: PulseFormat;
  signal?: AbortSignal;
  internalMcpOperation?: InternalMcpReadContext;
}

export interface ApiV2RequestOptions {
  signal?: AbortSignal;
  internalMcpOperation?: InternalMcpReadContext;
}

export interface InternalMcpReadContext {
  operation: "scan_site_wait" | "scan_status" | "scan_bundle";
  scanId: string;
}

export interface DomainLatestScanOptions extends ApiV2RequestOptions {
  scanFrom?: ScanFrom;
}

export interface CreateScanResourceOptions extends ApiV2RequestOptions {
  callbackUrl?: string;
  freshness?: FreshnessMode;
  metadata?: Record<string, string>;
  scanFrom?: ScanFrom;
}

export interface ApiV2Links {
  self?: string;
  status?: string;
  findings?: string;
  pulse?: string;
  report?: string;
  formsEvidence?: string;
  latestDomainScan?: string;
  docs?: string;
  [key: string]: string | undefined;
}

export interface ScanCreationMetadata {
  executionMode?: "new_scan" | "reused_scan";
  reused?: boolean;
  reusedScanAgeSeconds?: number | null;
  freshnessDecision?: string;
  quotaConsumed?: boolean;
  anonymousQuotaLimit?: number | null;
  anonymousQuotaRemaining?: number | null;
  anonymousQuotaResetAt?: string | null;
  upgradeSupportEmail?: string | null;
  upgradeMessage?: string | null;
  recommendedNextTool?: "certscore_get_scan_status" | "certscore_get_scan_bundle";
}

/** Canonical operational outcome. Consent confirmation is a separate subset. */
export interface ChoicePathExecution {
  policyVersion: "choice_path_execution.v1";
  status: "succeeded" | "succeeded_with_confirmation" | "limited" | "not_attempted" | "unsupported";
  clickCompleted: boolean;
  observationCompleted: boolean;
  consentConfirmed: boolean;
}

export interface AfterActionSummary {
  policyVersion: "bounded_after_action_capture.v1" | "bounded_after_action_capture.v2";
  action: "accept" | "reject";
  activationStatus: "completed" | "uncertain";
  stopReason: "window_elapsed" | "aborted" | "target_changed" | "click_uncertain";
  requestsDropped: number;
  /** Retained request count; use execution for path success and confirmation. */
  requestCount: number;
  storageWriteCount: number;
  storageSnapshotRetained: boolean;
}

export interface PostRefusalObservation {
  execution?: ChoicePathExecution;
  afterAction?: AfterActionSummary;
  status:
    | "confirmed_observation"
    | "confirmed_clean"
    | "unconfirmed"
    | "not_attempted"
    | "unsupported"
    | "aborted";
  refusalExercised: boolean;
  observationCount: number;
  productionProjectable: boolean;
  evidenceDisposition: "confirmed" | "indeterminate";
  indeterminateReason: string | null;
  verdict:
    | "eligible_nonessential_activity_observed_after_confirmed_refusal"
    | "retained_consent_signal_contradiction_observed_after_confirmed_refusal"
    | "no_eligible_nonessential_activity_observed_during_completed_window"
    | "no_confirmed_post_refusal_verdict";
  interpretation: string;
  observationStrategy: "stop_on_first_eligible_activity" | "not_applicable";
  termination: {
    kind: "evidence_satisfied" | "window_elapsed" | "unavailable";
    intentional: boolean;
    trigger:
      | "non_essential_request_observed"
      | "non_essential_storage_write_observed"
      | "refusal_signal_contradiction_observed"
      | "window_elapsed"
      | "reject_path_timeout"
      | "worker_failed"
      | "unavailable";
  };
  completedAt: string | null;
  coverageLimitations: string[];
  /** @deprecated Use coverageLimitations. */
  limitations: string[];
}

export interface PostAcceptObservation {
  execution?: ChoicePathExecution;
  afterAction?: AfterActionSummary;
  status:
    | "confirmed_observation"
    | "confirmed_clean"
    | "unconfirmed"
    | "not_attempted"
    | "unsupported"
    | "aborted";
  acceptanceExercised: boolean;
  observationCount: number;
  productionProjectable: boolean;
  evidenceDisposition: "confirmed" | "indeterminate";
  indeterminateReason: string | null;
  verdict:
    | "eligible_nonessential_activity_observed_after_confirmed_acceptance"
    | "retained_consent_signal_contradiction_observed_after_confirmed_acceptance"
    | "no_eligible_nonessential_activity_observed_during_completed_window"
    | "no_confirmed_post_accept_verdict";
  interpretation: string;
  observationStrategy: "stop_on_first_eligible_activity" | "not_applicable";
  termination: {
    kind: "evidence_satisfied" | "window_elapsed" | "unavailable";
    intentional: boolean;
    trigger:
      | "non_essential_request_observed"
      | "non_essential_storage_write_observed"
      | "acceptance_signal_contradiction_observed"
      | "window_elapsed"
      | "accept_control_not_observed"
      | "accept_path_timeout"
      | "accept_observation_window_truncated"
      | "worker_failed"
      | "unavailable";
  };
  completedAt: string | null;
  coverageLimitations: string[];
  /** @deprecated Use coverageLimitations. */
  limitations: string[];
}

export interface GpcComparisonDelta {
  baselineCount: number;
  gpcCount: number;
  countDelta: number;
  baselineOnly: string[];
  gpcOnly: string[];
  shared: string[];
  /** V2 full-set counts; arrays above are bounded evidence samples. */
  baselineOnlyCount?: number;
  gpcOnlyCount?: number;
  sharedCount?: number;
  samplesTruncated?: boolean;
}

export interface GpcResponse {
  californiaStatusDisplay?: "displayed" | "undetermined";
  cmpStateComparison?: import("./gpc-cmp-state-comparison.js").GpcCmpStateComparison;
  guidance?: import("./gpc-guidance.js").GpcGuidance;
  observation?: import("./gpc-bounded-observation.js").GpcBoundedObservation;
  activityComparison?: import("./gpc-activity-comparison.js").GpcActivityComparison;
  contractVersion?: "certscore.gpc-response-assessment.v1" | "certscore.gpc-response-assessment.v2" | "certscore.gpc-response-assessment.v3";
  status: "responsive" | "no_observable_response" | "indeterminate";
  findingTitle: "GPC response" | "No observable GPC response";
  summary: string;
  scoreEffect: "none";
  legalInterpretation: "not_assessed";
  comparison: {
    comparable: boolean;
    protocol: "passive_baseline_with_sec_gpc";
    baselineArtifact: {
      lane: "runtime_evidence";
      sha256: string;
      sizeBytes: number;
    } | null;
    gpcArtifact: {
      lane: "gpc_observation";
      sha256: string;
      sizeBytes: number;
    } | null;
    enabledProof: {
      secGpcHeaderValue: "1" | null;
      requestsWithSecGpc: number;
      requestEventIds: string[];
      navigatorGlobalPrivacyControl: boolean | null;
    };
    deltas: {
      cookies: GpcComparisonDelta;
      trackers: GpcComparisonDelta;
      advertisingOrMeasurementActivity: GpcComparisonDelta;
      consentOrCmpBehavior: GpcComparisonDelta;
      webStorage?: GpcComparisonDelta;
      advertisingOrMarketingActivity?: GpcComparisonDelta;
    };
    delivery?: { status: "verified" | "limited" | "unavailable" };
    coverage?: { status: "complete" | "limited" | "unavailable"; comparedThroughMs: number | null };
    responseBasis?: "qualified_activity_reduction" | "no_qualified_reduction" | "insufficient_evidence";
    limitationKeys: string[];
  };
  californiaPolicy: {
    applied: boolean;
    /** Eligible GPC contribution, not an additive charge. The CA score unions
     * recipients with explicit opt-out evidence under one shared family total. */
    deductionPoints: 0 | 15 | 25 | 32 | 37 | 40 | 43 | 45 | 47;
  };
  evidenceUrl: string;
}

export interface SiteRejectCoverage {
  pagesScanned: number;
  clickCompletedPages: number;
  cmpConfirmedPages: number;
  activityMeasuredPages: number;
  /** Each row describes an independent visit to that page. */
  pages: Array<{
    pageId: string;
    url: string;
    clickCompleted: boolean;
    cmpConfirmed: boolean;
    /** A null activity means measurement is unavailable. A complete measurement may have zero requests. */
    activity: { windowMs: number; requestCount: number; coverage: "complete" | "limited" } | null;
  }>;
}

export type CrossPageRejectItemDetail =
  | { id: "analytics" | "replay" | "nonessential_request"; kind: "request"; label: string; method: "GET" | "POST" | "HEAD" | "other"; resource: string; httpStatus: number }
  | { id: "storage"; kind: "storage"; label: string; storageKey: string; state: "present" };

export interface CrossPageRejectAssessment {
  /** Observed item count. Null means the evidence did not establish a count. */
  itemCount: number | null;
  lowerBound: boolean;
  measuredPages: number;
  incompletePages: number;
  completedWithoutCount: number;
  verifiedClicks: number;
  pages: Array<{
    auditedUrl: string;
    rejectUrl?: string;
    status: "completed" | "link_unavailable" | "reject_unverified" | "return_incomplete" | "baseline_incomplete" | "unavailable";
    reason?: string;
    verifiedClick: boolean;
    itemCount: number | null;
    observedItems: Array<"analytics" | "replay" | "storage" | "nonessential_request">;
    /** Details for the existing observedItems list. Older API responses may omit them. */
    observedItemDetails?: CrossPageRejectItemDetail[];
    returned?: {
      observedWindowMs: number;
      itemCountScope?: "permitted_same_origin_requests" | "same_origin_items";
      /** Cross-origin analytics attributed to the return window, separate from itemCount. */
      crossOriginAnalytics?: { requestCount: number | null; earlierDocumentRequestsExcluded: number };
      iframeAnalytics?: { requestCount: number | null; earlierDocumentRequestsExcluded: number };
      crossOriginIframeAnalytics?: { requestCount: number | null; earlierDocumentRequestsExcluded: number; attribution?: "nested" };
      workerAnalytics?: { requestCount: number | null; earlierDocumentRequestsExcluded: number };
      localStorageDecision?: {
        key: "certscore_klaro_fixture";
        onReject: "denied";
        onReturn: {
          start: "denied" | "accepted" | "absent" | "unknown";
          end: "denied" | "accepted" | "absent" | "unknown";
        };
      };
      decisionCookie: "sent" | "not_sent" | "unknown";
      decisionReadback: "denied" | "undecided" | "accepted" | "unknown";
      /** Display label for decisionReadback. Older API responses may omit it. */
      decisionReadbackLabel?: string;
      /** Classified return cookies for California collection review, outside the activity count. */
      reviewCookies?: Array<{ name: string; entity: string; purpose: string }>;
      prompt: { start: "visible" | "hidden" | "unknown"; end: "visible" | "hidden" | "unknown" };
    };
  }>;
}

export interface WithdrawalAssessment {
  /** Requests initiated after verified withdrawal. Null means coverage is incomplete. */
  itemCount: number | null;
  measuredPages: number;
  incompletePages: number;
  pages: WithdrawalPage[];
}

type WithdrawalReadback = { cookie: boolean | null; manager: boolean | null };

export interface WithdrawalPage {
  pageId: string;
  auditedUrl: string;
  status: "completed" | "incomplete" | "unavailable";
  reason?: string;
  accepted?: WithdrawalReadback;
  readback?: WithdrawalReadback;
  terminalReadback?: WithdrawalReadback;
  readbackLabel: string;
  savedAtMs?: number;
  confirmedAtMs?: number;
  windowMs: number | null;
  extended: boolean;
  extensionReason?: "late_activity" | "awaiting_response";
  /** Requests initiated after the verified Accept click. Null means the capture was unavailable or incomplete. Older reports may omit this field. */
  acceptRequestCount?: number | null;
  /** Resources retained in the Accept window, grouped as in the web inventory. */
  acceptRequests?: Array<{
    resource: string;
    method: string | null;
    httpStatus: number | null;
    firstSeenMs: number | null;
    observations: number;
  }>;
  itemCount: number | null;
  requests: Array<{
    label: string;
    resource: string;
    purpose: "advertising" | "analytics" | "session_replay";
    method: string;
    httpStatus?: number;
    startedAtMs?: number;
    phase: "save_transition" | "confirmed_withdrawal" | "unverified_initiation";
    awaitingResponseAtEnd: boolean;
  }>;
  analyticsStorage?: { key: "optional-analytics"; presentBefore?: boolean; presentAtEnd?: boolean };
}

export type LaterRejectReturnPage = {
  version: "local_klaro_reject_return.v1" | "local_onetrust_reject_return.v1";
  url: string;
} & ({
  status: "completed";
  gapMs: number;
  windowMs: number;
  savedChoiceLabel: "Reject" | "Accept" | "Unknown";
  deliveredCookieChoice: boolean | null;
  cookieExpiry?: { savedChoice: "denied"; expiresAtMs: number; onReturn: "expired" | "retained" };
  localStorageChoice?: { savedChoice: "denied"; onReturn: "denied" | "undecided"; fixtureTtlMs?: number };
  start: { cookie: boolean | null; manager: boolean | null };
  end: { cookie: boolean | null; manager: boolean | null };
  promptObserved: boolean;
  analyticsKeyBefore: boolean;
  analyticsKeyOnReturn: boolean;
  requestCount: number;
  requests: Array<{
    resource: "analytics.json" | "replay.json" | "dirty-replay.json" | "fixture-analytics.json";
    method: "GET" | "POST";
    startedAtMs: number;
    httpStatus: number | null;
  }>;
} | {
  status: "unavailable";
  reason: "exact_target_unavailable" | "reject_not_verified" | "saved_choice_unavailable" | "return_timeout" | "return_capture_incomplete";
});

export type IndividualSelectionAssessment = {
  version: "local_individual_selection.v1";
  pageId: string;
  url: string;
} & ({
  status: "completed";
  saved: { analytics: true; advertising: false };
  observationMs: number;
  analyticsRequestCount: number;
  unexpectedAdvertisingRequestCount: number;
  requests: Array<{
    resource: string;
    purpose: "analytics" | "advertising";
    httpStatus: number;
    afterVerificationMs: number;
  }>;
} | {
  status: "unavailable";
  reason: string;
});

export interface SiteAssessment {
  individualSelection?: IndividualSelectionAssessment;
  scope: "full_site";
  gdprEprivacyScore: number | null;
  ccpaCpraScore: number | null;
  /** Completed and partially captured crawl pages. Older API versions may omit this field. */
  pagesScanned?: number;
  scoredPages: number | null;
  limitedPages: number | null;
  rejectCoverage?: Omit<SiteRejectCoverage, "pages">;
  /** Retained GDPR/ePrivacy and California scores keyed by crawl page ID. */
  pageScores?: Record<string, { eu: number | null; ca: number | null }>;
  choiceCoverage?: {
    verifiedAcceptClicks: number;
    verifiedRejectClicks: number;
    gpcDelivered: number;
    visibleGpcAcknowledgments: number;
  };
  crossPageReject?: CrossPageRejectAssessment;
  withdrawalAfterAccept?: WithdrawalAssessment;
  laterRejectReturns?: LaterRejectReturnPage[];
  laterWithdrawalReturns?: LaterRejectReturnPage[];
}

export interface PostureScores {
  contractVersion: "certscore.posture-scores.v1";
  gdprEprivacy: { posture: "gdpr_eprivacy"; score: number | null; policyVersion: string | null; coverage: "scored" | "unavailable"; scope: "starting_page" };
  ccpaCpra: { posture: "ccpa_cpra"; score: number | null; policyVersion: string; coverage: "bounded" | "limited" | "unavailable"; scope: "starting_page";
    privacyPolicyRevision?: {status:"current" | "older_than_12_months"; revisionDate:string} | {status:"missing" | "undetermined"};
    coverageSummary?: {postureBasis:"assuming_ccpa_applies";evidenceFamilies:number;totalFamilies:6;scoreReady:boolean;
      families:Array<{id:string;status:"observed"|"assessed_gap"|"review"|"unknown"|"not_triggered_in_scope";assessmentState?:"completed"|"partial"|"limited";followUp?:"none"|"purpose"|"notice_association"|"recipient_roles"|"applicability"|"choice_execution"|"interpretation"|"capture"}>}; };
}

export interface ScanResource extends ScanCreationMetadata {
  accessibilityAudit?: AccessibilityAuditSummary | null;
  formsSummary?: ScanFormsSummary | null;
  scoreExplanation?: ScanScoreExplanation | null;
  privacyAuditEvidence?: import("./privacy-audit.js").PrivacyAuditEvidence | null;
  type: "certscore_scan";
  scanId: string;
  domain: string;
  url?: string | null;
  status: PulseJobStatus;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  scanFrom?: ScanFrom;
  verifiedScanLocation?: { outboundLocation: string; executionRegion: "eu-west-1" };
  createdAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  scanTimeSeconds?: number | null;
  score?: number | null;
  postureScores?: PostureScores;
  siteAssessment?: SiteAssessment;
  scoreStatus?: "provisional" | "final";
  scoreVersion?: string | null;
  scoreUpdatedAt?: string | null;
  riskLevel?: string | null;
  gpcResponse?: GpcResponse | null;
  postAcceptObservation?: PostAcceptObservation | null;
  postRefusalObservation?: PostRefusalObservation | null;
  coverage?: {
    status?: string;
    summary?: string;
    limitations?: string[];
    [key: string]: unknown;
  };
  links?: ApiV2Links;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface ScanJob extends ScanCreationMetadata {
  accessibilityAudit?: AccessibilityAuditSummary | null;
  formsSummary?: ScanFormsSummary | null;
  scoreExplanation?: ScanScoreExplanation | null;
  type: "certscore_scan_job";
  jobId: string;
  scanId?: string | null;
  scan_id?: string | null;
  domain?: string | null;
  url?: string | null;
  scanFrom?: ScanFrom;
  status: PulseJobStatus;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  phase?: string;
  createdAt?: string;
  startedAt?: string | null;
  completedAt?: string | null;
  scanTimeSeconds?: number | null;
  score?: number | null;
  postureScores?: PostureScores;
  siteAssessment?: SiteAssessment;
  scoreStatus?: "provisional" | "final";
  scoreVersion?: string | null;
  scoreUpdatedAt?: string | null;
  riskLevel?: string | null;
  gpcResponse?: GpcResponse | null;
  postAcceptObservation?: PostAcceptObservation | null;
  postRefusalObservation?: PostRefusalObservation | null;
  coverage?: ScanResource["coverage"] | null;
  lastUpdatedAt?: string;
  phaseStartedAt?: string | null;
  lastHeartbeatAt?: string | null;
  progressPercent?: number;
  progressIsEstimate?: boolean;
  estimatedRemainingSeconds?: number | null;
  stalled?: boolean;
  retryAfterSeconds?: number | null;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
    retryAfterSeconds: number | null;
    recommendedNextAction: string;
  };
  reportUrl?: string | null;
  recommendedNextAction?: string;
  links?: ApiV2Links;
  disclaimer?: string;
  message?: string;
  statusUrl?: string;
  nextCheckUrl?: string;
  resultUrl?: string;
  [key: string]: unknown;
}

export interface ScanDiagnosticPhase {
  name: string;
  lane: "scanner" | "browser" | "policy" | "persistence";
  startedAtMs: number | null;
  completedAtMs: number | null;
  durationMs: number;
  outcome: "success" | "degraded" | "failed" | "unknown";
}

export interface ScanLaneRun {
  laneId: "consent_proof" | "runtime_evidence" | "policy_evidence";
  physicalInvocationId: string;
  region: string;
  phaseName: "preConsentRuntimeScanner" | "policySurfaceScanner";
  startedAt: string;
  firstResponse: {
    at: string;
    offsetMs: number;
    httpStatus: number;
    effectiveUrl: string | null;
  } | null;
  navigationCount: number;
  challengeDetection: {
    detected: boolean;
    type: string | null;
  };
  executionOutcome: "success" | "degraded" | "failed";
  accessOutcome:
    | "representative_page"
    | "bot_challenge"
    | "access_denied"
    | "blank_or_unusable"
    | "navigation_failed"
    | "unknown";
  completedAt: string | null;
  durationMs: number;
}

export interface ScanDiagnostics {
  type: "certscore_scan_diagnostics";
  schemaVersion: "scan-diagnostics.v1";
  scanId: string;
  generatedAt: string | null;
  totalWallMs: number | null;
  phases: ScanDiagnosticPhase[];
  /** Present on newly instrumented scans; omitted by older API deployments. */
  lanes?: ScanLaneRun[];
  policyDiscovery: {
    candidatesDiscovered: number | null;
    candidatesAfterDeduplication: number | null;
    requestsStarted: number | null;
    successfulDocuments: number | null;
    timeouts: number | null;
    phaseWallMs: number | null;
    maxConcurrency: number | null;
    shortCircuitReason: string | null;
  };
  links?: ApiV2Links;
  disclaimer?: string;
}

export interface EvidenceEventSummary {
  type: "request" | "page" | "accessibility_check" | "policy_surface";
  vendor?: string | null;
  urlHost?: string | null;
  registrableDomain?: string | null;
  observedAtMs?: number | null;
  phase?: string | null;
  documentUrl?: string | null;
  pageContextId?: string | null;
  requestUrl?: string | null;
  rawObservedVendor?: string | null;
  rawObservedVendorCategory?: string | null;
  resolvedEndpointVendor?: string | null;
  resolvedEndpointVendorCategory?: string | null;
  vendorAttributionBasis?: string | null;
  relatedOrInitiatingVendor?: string | null;
  resourceType?: string | null;
  scannedPageUrl?: string | null;
  frameUrl?: string | null;
  finalUrl?: string | null;
  initiatorHost?: string | null;
  initiatorType?: string | null;
  initiatorUrl?: string | null;
  redirectChain?: string[];
  projectionWarnings?: string[];
}

export interface EvidenceSummary {
  basis: "runtime_observation" | "policy_surface_detection" | "accessibility_check" | "public_report_projection";
  summary: string;
  phase?: string | null;
  exampleCount: number;
  examplesShown: number;
  examplesAvailable?: number;
  authRequiredForExamples?: boolean;
  examples?: EvidenceEventSummary[];
  projectionWarnings?: string[];
  hasTimingAnchor?: boolean;
  hasVendorAnchor?: boolean;
  hasConsentContext?: boolean;
  hasPolicyAnchor?: boolean;
}

export interface FindingSummary {
  type?: "certscore_finding";
  id: string;
  scanId?: string;
  label?: string;
  criticality?: "critical" | "high" | "medium" | "low" | "info" | "unknown";
  confidence?: "strong" | "good" | "moderate" | "weak" | "unknown";
  plainEnglish?: string;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  evidence?: EvidenceSummary;
  reviewLenses?: string[];
  disclaimer?: string;
  [key: string]: unknown;
}

export interface FindingDetail extends FindingSummary {
  type: "certscore_finding";
}

export interface FindingList {
  type: "certscore_finding_list";
  scanId: string;
  findings: FindingSummary[];
  links?: ApiV2Links;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface DomainLatestScan {
  type: "certscore_domain_latest_scan";
  domain: string;
  scan: ScanResource | null;
  links?: ApiV2Links;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface ScanPulse {
  type: "certscore_scan_pulse";
  scanId: string;
  pulse: PulseResult;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  links?: ApiV2Links;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface PreConsentCookiesTrackersRow {
  id?: string;
  kind: "cookie" | "tracker" | "request" | "storage" | "unknown";
  name?: string | null;
  vendor?: string | null;
  host?: string | null;
  registrableDomain?: string | null;
  party?: string | null;
  purpose?: string | null;
  priority?: "high" | "medium" | "review_needed" | "contextual" | "unknown";
  confidence?: "high" | "medium" | "low" | "unknown";
  canonicalEntity?: string | null;
  purposes?: string[];
  domains?: string[];
  products?: string[];
  setByThirdPartyScript?: boolean;
  set_by_third_party_script?: boolean;
  cookieDetails?: Array<{
    name: string;
    domain?: string | null;
    expiresAt?: string | null;
    lifespanSeconds?: number | null;
    lifespanSource?: string | null;
    longLived?: boolean;
    description?: string | null;
    dataTypes?: string[];
    setByThirdPartyScript?: boolean;
    set_by_third_party_script?: boolean;
    setterScriptUrl?: string | null;
    initiatorChain?: string[];
  }>;
  dataFlows?: Array<{
    endpoint: string;
    idSync: boolean;
    networkDestination: {
      ip: string | null;
      country: string | null;
      countryCode: string | null;
      asn: number | null;
      provider: string | null;
      label: "server location (may be CDN edge)";
    };
    controllingEntity: {
      legalEntity: string | null;
      headquartersCountry: string | null;
    };
    transferMechanism: {
      mechanism: "adequacy_decision" | "dpf_certified" | "sccs_assumed_unverified" | "unknown";
      basis: string;
      verifiedAsOf: string;
    };
  }>;
  phase?: "pre_consent";
  evidenceBasis?: "runtime_observation" | "policy_surface_detection" | "accessibility_check" | "public_report_projection";
  observedBeforeConsent?: boolean;
  requestCount?: number;
  firstObservedAtMs?: number | null;
  pageUrlHost?: string | null;
  [key: string]: unknown;
}

export interface PreConsentCookiesTrackers {
  runtimeEvidenceGraph?: import("./runtime-evidence-graph.js").RuntimeEvidenceGraphProjection;
  type: "certscore_pre_consent_cookies_trackers";
  scanId: string;
  domain?: string | null;
  summary: {
    rowCount: number;
    trackerCount: number;
    trackerCountScope?: "canonical_inventory_rows_including_operational";
    trackerCategoryCounts?: {
      advertising: number;
      analytics: number;
      essential: number;
      functional: number;
      review: number;
    };
    cookieCount: number;
    requestCount: number;
    vendorCount?: number;
    domainCount?: number;
    totalRowCount?: number;
    truncated?: boolean;
    [key: string]: unknown;
  };
  rows: PreConsentCookiesTrackersRow[];
  links?: ApiV2Links;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface ScanResourceClient {
  create(url: string, options?: CreateScanResourceOptions): Promise<ScanResource | ScanJob>;
  diagnostics(scanId: string, options?: ApiV2RequestOptions): Promise<ScanDiagnostics>;
  get(scanId: string, options?: ApiV2RequestOptions): Promise<ScanResource>;
  preConsentCookiesTrackers(scanId: string, options?: ApiV2RequestOptions): Promise<PreConsentCookiesTrackers>;
  status(scanId: string, options?: ApiV2RequestOptions): Promise<ScanJob>;
  wait(scan: string | ScanResource | ScanJob | PendingJob | JobStatus, options?: ScanOptions): Promise<ScanResource>;
}

export interface FindingResourceClient {
  list(scanId: string, options?: ApiV2RequestOptions): Promise<FindingList>;
  get(scanId: string, findingId: string, options?: ApiV2RequestOptions): Promise<FindingDetail>;
  explain(scanId: string, findingId: string, options?: ApiV2RequestOptions): Promise<FindingDetail>;
}

export interface PulseResourceClient {
  get(scanId: string, options?: ApiV2RequestOptions): Promise<ScanPulse>;
  evidence(scanId: string, options?: ApiV2RequestOptions): Promise<PulseResult>;
}

export interface DomainResourceClient {
  latest(domain: string, options?: DomainLatestScanOptions): Promise<DomainLatestScan>;
  latestPreConsentCookiesTrackers(domain: string, options?: DomainLatestScanOptions): Promise<PreConsentCookiesTrackers>;
}

export interface PulseMeta {
  apiVersion?: string;
  schemaVersion?: string;
  pulseVersion?: string;
  projectionVersion?: string;
  reportProjectionVersion?: string | null;
  reportProjectionSourceHash?: string | null;
  generatedAt?: string;
  source?: string;
  format?: PulseFormat;
  detail?: NormalizedPulseDetail;
  [key: string]: unknown;
}

export interface PulseRequest {
  pulseRequestId?: string;
  url?: string | null;
  normalizedUrl?: string | null;
  domain?: string | null;
  detail?: NormalizedPulseDetail;
  format?: PulseFormat;
  freshness?: FreshnessMode;
  waitSeconds?: number;
  resolutionMode?: string;
  [key: string]: unknown;
}

export interface PulseSummary {
  /** Canonical EU and California starting-page postures; no inferred fallback. */
  postureScores?: PostureScores;
  siteAssessment?: SiteAssessment;
  headline?: string;
  score?: number | null;
  riskLevel?: string;
  benchmark?: string | null;
  humanSummary?: string;
  machineSummary?: Record<string, unknown>;
  coverageNote?: string;
  [key: string]: unknown;
}

export interface PulseScan {
  scanId?: string;
  scanStatus?: string;
  createdAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  lastUpdatedAt?: string | null;
  phaseStartedAt?: string | null;
  lastHeartbeatAt?: string | null;
  progressPercent?: number;
  stalled?: boolean;
  [key: string]: unknown;
}

export interface Evidence {
  summary?: string;
  observedPhase?: string | null;
  exampleEvents?: Array<Record<string, unknown>>;
  consentContext?: Record<string, unknown>;
  fullEvidenceUrl?: string;
  [key: string]: unknown;
}

export interface EvidenceDigest {
  basis?: string;
  phase?: string | null;
  exampleCount?: number;
  examplesShown?: number;
  hasTimingAnchor?: boolean;
  hasVendorAnchor?: boolean;
  hasConsentContext?: boolean;
  hasPolicyAnchor?: boolean;
  [key: string]: unknown;
}

export interface TopFinding {
  id: string;
  label?: string;
  criticality?: string;
  confidence?: string;
  plainEnglish?: string;
  evidence?: Evidence;
  evidenceDigest?: EvidenceDigest;
  reviewLenses?: string[];
  anchorUrl?: string;
  nextStep?: string;
  [key: string]: unknown;
}

export interface ReviewLens {
  name: string;
  status?: string;
  score?: number | null;
  summary?: string;
  contributingFindingIds?: string[];
  [key: string]: unknown;
}

export interface ReviewContext {
  disclaimer?: string;
  lenses?: ReviewLens[];
  [key: string]: unknown;
}

export interface CoverageInterruption {
  label: string;
  reason: string;
  reviewTitle?: string;
  reviewReason?: string;
  [key: string]: unknown;
}

export interface CoverageInfo {
  status?: string;
  homepageObserved?: boolean;
  interruptionCount?: number;
  summary?: string;
  limitations?: string[];
  interruptions?: CoverageInterruption[];
  [key: string]: unknown;
}

export interface Links {
  canonicalPulseUrl?: string;
  jsonUrl?: string;
  markdownUrl?: string;
  summaryJsonUrl?: string;
  evidenceJsonUrl?: string;
  fullJsonUrl?: string;
  scanJsonUrl?: string;
  immutableJsonUrl?: string;
  immutableMarkdownUrl?: string;
  immutableFullJsonUrl?: string;
  fullReportUrl?: string;
  docsUrl?: string;
  findingsReferenceUrl?: string;
  [key: string]: unknown;
}

export interface FreshnessInfo {
  status?: "fresh" | "recent" | "stale" | "unknown" | string;
  ageSeconds?: number | null;
  ageHours?: number | null;
  maxRecommendedAgeHours?: number;
  [key: string]: unknown;
}

export interface FeedbackInfo {
  prompt?: string;
  email?: string;
  feedbackUrl?: string;
  positiveUrl?: string;
  negativeUrl?: string;
  [key: string]: unknown;
}

export interface Capabilities {
  method?: "automated_runtime_analysis" | string;
  observes?: string[];
  doesNotProvide?: string[];
  [key: string]: unknown;
}

export interface AgentInterpretation {
  responseClass?: "completed_pulse" | "pending_pulse" | "api_error" | "rate_limited" | string;
  safeSummaryUse?: boolean;
  requiresHumanReview?: boolean;
  doNotCallThis?: string[];
  [key: string]: unknown;
}

export interface TransportSecurityProjection {
  status: "available" | "limited" | "unavailable";
  evidenceRetained: boolean;
  observationCounts: {
    total: number;
    observedPositive: number;
    concernOrReview: number;
    notObserved: number;
    unavailable: number;
  };
  observations: Array<{
    id: string;
    label: string;
    status: "Gap observed" | "Observed" | "Not confirmed" | "Not observed" | "Not testable" | "Review signal" | "Insufficient evidence" | "Out of scope";
    assessmentStatus: "gap_observed" | "review_signal" | "checked" | "coverage_limitation" | "not_applicable";
    evidenceState: "observed" | "not_observed" | "not_testable" | "not_applicable";
    summary: string;
    evidenceRefs: string[];
  }>;
  limitations: string[];
  retainedSummary?: Record<string, unknown>;
}

export interface PulseResultBase {
  accessibilityAudit?: AccessibilityAuditSummary | null;
  formsSummary?: ScanFormsSummary | null;
  scoreExplanation?: ScanScoreExplanation | null;
  type: "certscore_pulse" | "certscore_pulse_summary" | "certscore_pulse_evidence";
  meta?: PulseMeta;
  request?: PulseRequest;
  domain?: string;
  scanId?: string;
  scan_id?: string;
  scanStatus?: string;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  gpcResponse?: GpcResponse | null;
  postAcceptObservation?: PostAcceptObservation | null;
  postRefusalObservation?: PostRefusalObservation | null;
  summary?: PulseSummary;
  topFindings?: TopFinding[];
  transportSecurity?: TransportSecurityProjection;
  coverage?: CoverageInfo;
  links?: Links;
  feedback?: FeedbackInfo;
  capabilities?: Capabilities;
  agentInterpretation?: AgentInterpretation;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface PulseResultTiny extends PulseResultBase {
  meta?: PulseMeta;
}

export interface PulseResultStandard extends PulseResultBase {
  meta?: PulseMeta;
  scan?: PulseScan;
  timestamps?: Record<string, string | null | undefined>;
  freshness?: FreshnessInfo;
  confidence?: Record<string, unknown>;
  reviewContext?: ReviewContext;
  evidenceHighlights?: Record<string, unknown>;
  recommendedActions?: Array<Record<string, unknown>>;
  resultQuality?: Record<string, unknown>;
  usageGuidance?: Record<string, unknown>;
}

export interface PulseResultFull extends PulseResultStandard {
  meta?: PulseMeta;
  findings?: TopFinding[];
  publicReportProjection?: Record<string, unknown>;
  trackerFootprint?: Record<string, unknown>;
  policySurfaces?: Record<string, unknown>;
  coverageDiagnostics?: Record<string, unknown>;
}

export type PulseResult = PulseResultTiny | PulseResultStandard | PulseResultFull;

export interface JobStatus {
  accessibilityAudit?: AccessibilityAuditSummary | null;
  type: "certscore_pulse_status";
  meta?: PulseMeta;
  jobId: string;
  scanId?: string | null;
  scan_id?: string | null;
  domain?: string | null;
  status: PulseJobStatus;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  phase?: string;
  message?: string;
  createdAt?: string;
  startedAt?: string | null;
  lastUpdatedAt?: string | null;
  phaseStartedAt?: string | null;
  lastHeartbeatAt?: string | null;
  progressPercent?: number;
  stalled?: boolean;
  completedAt?: string | null;
  elapsedSeconds?: number;
  estimatedWaitSeconds?: number | null;
  progress?: Record<string, unknown>;
  resultUrl?: string | null;
  reportUrl?: string | null;
  retryAfterSeconds?: number | null;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
    retryAfterSeconds: number | null;
    recommendedNextAction: string;
  };
  statusUrl?: string;
  nextCheckUrl?: string;
  capabilities?: Capabilities;
  agentInterpretation?: AgentInterpretation;
  disclaimer?: string;
  [key: string]: unknown;
}

export interface PendingJob {
  type: "certscore_pulse_status" | "certscore_pulse_pending" | "certscore_pulse_completed";
  status: PulseJobStatus;
  resultDisposition?: ScanResultDisposition;
  noGo?: ScanNoGoResult;
  jobId?: string;
  scanId?: string | null;
  scan_id?: string | null;
  resultUrl?: string | null;
  reportUrl?: string | null;
  statusUrl?: string;
  nextCheckUrl?: string;
  completed?: boolean;
  pulse?: PulseResult;
  [key: string]: unknown;
}

export interface PulseErrorResponse {
  type: "certscore_pulse_error";
  meta?: PulseMeta;
  request?: Record<string, unknown>;
  error?: {
    code?: string;
    creationRateLimit?: {
      kind: "new_scan" | "concurrency";
      limit: number;
      remaining: number;
      scope: "session" | "ip" | "surface" | "requester";
      used: number;
      windowId: "burst" | "daily" | "concurrent";
      windowSeconds: number | null;
    } | null;
    message?: string;
    retryAfterSeconds?: number | null;
    [key: string]: unknown;
  };
  resolution?: { label?: string; url?: string } | null;
  feedback?: FeedbackInfo;
  agentInterpretation?: AgentInterpretation;
  disclaimer?: string;
  [key: string]: unknown;
}

export type ReportDocumentFormat = "pdf" | "docx";
export interface ReportDocumentOptions {
  format: ReportDocumentFormat;
  reviewFocus?: ReportEvidencePage["reviewFocus"];
  timeZone?: string;
}
export interface ReportDocumentLink {
  scanId: string;
  format: ReportDocumentFormat;
  reviewFocus: NonNullable<ReportEvidencePage["reviewFocus"]>;
  url: string;
  expiresAt: string;
}

/** Versioned, lossless export of the public report projection; observation coverage is separate. */
export interface ReportEvidencePage {
  type: "certscore_report_evidence_page";
  version: 1;
  scanId: string;
  snapshot: string;
  reportUrl: string;
  workpaper?: "tracking";
  reviewFocus?: "gdpr_eprivacy" | "ccpa_cpra";
  section?: "consent" | "gpc" | "policy" | "tracking" | "transport" | "forms" | "accessibility" | "cmp" | "cms";
  selection?: { version: "certscore.report-evidence-selection.v1"; fields: string[]; notReturnedFields: string[]; interpretation: string };
  document?: ReportDocumentLink;
  download?: { url: string; csvUrl?: string; mediaType: "application/json"; expiresAt?: string; bytes: number; authentication: "same_access_rules_as_mcp" | "short_lived_report_link" | "public"; instructions: string };
  entries: Array<{ path: string; value: unknown; stringPart?: number; stringParts?: number }>;
  pagination: { offset: number; returned: number; total: number; complete: boolean; nextCursor: string | null };
  coverage: { scope: "public_report_projection"; exportTruncated: false; observationCompleteness: "see_report_coverage"; exclusions: string[] };
  reconstruction: string;
}
