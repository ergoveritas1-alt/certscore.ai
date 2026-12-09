import { scanFormsSummarySchema, scanScoreExplanationSchema } from "./scan-report-summary.js";
import { reportReviewFocusSchema, privacyAuditSummarySchema } from "./privacy-audit.js";
import { z } from "zod";
import { reportDocumentFormatSchema, reportEvidencePageSchema, reportEvidenceSectionSchema } from "./report-page.js";
import { mcpTaskContextSchema } from "@website-signal-risk-scanner/shared/dist/mcp-product-context.js";
import {
  apiV2DomainLatestScanSchema,
  apiV2FindingDetailSchema,
  apiV2FindingListSchema,
  apiV2PreConsentCookiesTrackersSchema,
  apiV2PreConsentCookiesTrackersSummarySchema,
  apiV2PreConsentRuntimePreviewSchema,
  apiV2ScanFromSchema,
  apiV2ScanResourceSchema,
  type ApiV2ScanResource,
  apiV2ScanStatusSchema
} from "./api-v2.js";
import { pulseAgentInterpretationSchema, pulseResponseSchema, pulseStatusSchema, pulseTransportSecuritySchema, type PulseResponse } from "./pulse-v1.js";
import { scanNoGoResultSchema, scanResultDispositionSchema } from "./scan-no-go.js";

export const mcpPulseDetailSchema = z.enum(["tiny", "quick", "standard", "full", "summary", "evidence"]);
export const mcpGptSafePulseDetailSchema = z.enum(["tiny", "standard", "summary"]);
export const mcpPulseFormatSchema = z.enum(["json", "markdown"]);
export const mcpPulseFreshnessSchema = z.enum(["latest", "refresh"]);
// Keep MCP geo execution contexts aligned with the API v2 scanner fleet.
// EU-Ireland is exposed as `eu_ie` (the product UI labels it EU-IE).
export const mcpScanFromSchema = apiV2ScanFromSchema;

export const mcpCreateScanInputSchema = {
  url: z.string().min(1).describe("Public URL or domain to scan."),
  detail: mcpPulseDetailSchema.optional().describe("Pulse detail level. Defaults to summary."),
  format: mcpPulseFormatSchema.optional().describe("Response format for completed immediate responses. Defaults to json."),
  freshness: mcpPulseFreshnessSchema.optional().describe("Scan freshness policy. latest allows eligible recent completed-result reuse when available; refresh requests a new scan. Defaults to latest."),
  scanFrom: mcpScanFromSchema.optional().describe("Optional execution region for a newly queued scan: eu_de, eu_ie, california, or the service default when omitted.")
} as const;

export const mcpScanSiteInputSchema = {
  taskContext: mcpTaskContextSchema.optional().describe("Optional caller-declared purpose and integration ID/version for usage research. Only include questionSummary when the user knowingly agrees to share a brief non-sensitive question for product improvement; label user_wording or agent_paraphrase. Never include chat history, personal/account details, secrets or URLs. Omission does not affect scanning."),
  url: mcpCreateScanInputSchema.url,
  freshness: mcpCreateScanInputSchema.freshness,
  scanFrom: mcpCreateScanInputSchema.scanFrom,
  waitForCompletion: z.boolean().optional().describe("Deprecated compatibility field; accepted but ignored. certscore_scan_site never waits for a new scan to finish, though MCP Light may briefly wait within a bounded preview window for preliminary pre-consent observations."),
  maxWaitSeconds: z.number().int().min(1).max(45).optional().describe("Deprecated compatibility field; accepted but ignored. The bounded preliminary-preview wait is controlled by CertScore and never waits for scan completion.")
} as const;

export const mcpGetScanStatusInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID returned by certscore_scan_site.")
} as const;

export const mcpGetScanInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID.")
} as const;

export const mcpGetReportInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID."),
  detail: mcpPulseDetailSchema.optional().describe("Pulse detail level. Defaults to summary for agent-friendly JSON."),
  format: mcpPulseFormatSchema.optional().describe("Use json for structured agent work or markdown for conversational summaries.")
} as const;

export const mcpGetEvidenceInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID.")
} as const;

export const mcpGetScanBundleInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID."),
  detail: z.enum(["summary", "findings", "evidence", "full"]).optional().describe("Response detail. Defaults to summary; evidence and full opt into heavier retained context."),
  maxBytes: z.number().int().min(5000).max(200000).optional().describe("Requested serialized structured response budget in bytes. The full profile defaults to 50000. MCP Light defaults to and applies a transport-safe 25000-byte ceiling; larger Light requests are clamped and reported in response metadata."),
  maxFindings: z.number().int().min(1).max(50).optional().describe("Maximum compact findings to return. Defaults to 5 for summary and 20 otherwise."),
  maxPreConsentRows: z.number().int().min(1).max(50).optional().describe("Maximum compact pre-consent inventory rows to return. Defaults to 20.")
} as const;

export const mcpExportFindingsInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID.")
} as const;

export const mcpListFindingsInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID."),
  limit: z.number().int().min(1).max(200).optional().describe("Maximum findings to return. Defaults to 50; maximum 200."),
  offset: z.number().int().min(0).optional().describe("Zero-based finding offset. Defaults to 0.")
} as const;

export const mcpGetPreConsentCookiesTrackersInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID."),
  maxRows: z.number().int().min(1).max(200).optional().describe("Maximum inventory rows to return. Defaults to 200.")
} as const;

export const mcpExplainFindingInputSchema = {
  scanId: z.string().min(1).describe("Stable CertScore scan ID."),
  findingId: z.string().min(1).describe("Finding ID to explain.")
} as const;

export const mcpGetLatestDomainScanInputSchema = {
  domain: z.string().min(1).describe("Public domain to look up."),
  scanFrom: mcpScanFromSchema.optional().describe("Optional scan execution context for matching eligible scans.")
} as const;

export const mcpGetLatestDomainPreConsentCookiesTrackersInputSchema = {
  domain: z.string().min(1).describe("Public domain to look up."),
  scanFrom: mcpScanFromSchema.optional().describe("Optional scan execution context for matching eligible scans."),
  maxRows: z.number().int().min(1).max(200).optional().describe("Maximum inventory rows to return. Defaults to 200.")
} as const;

const scanCreationAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true
} as const;

const readOnlyInternalAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
} as const;

const accountedInternalReadAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false
} as const;

const readOnlyOpenWorldAnnotations = {
  readOnlyHint: true,
  openWorldHint: true
} as const;

export const mcpToolErrorPayloadSchema = z
  .object({
    error: z
      .object({
        name: z.string(),
        message: z.string(),
        status: z.number().int().optional(),
        code: z.string().optional(),
        retryAfterSeconds: z.number().int().optional(),
        responseBody: z.unknown().optional()
      })
      .passthrough()
  })
  .passthrough();

const mcpExecutiveSummarySchema = z.object({
  completionSummary: z.string().optional(),
  domain: z.string().optional(),
  score: z.number().int().min(0).max(100).nullable().optional(),
  scoreLabel: z.string().optional(),
  scoreMetadata: z.object({
    coverageConfidence: z.string().optional(),
    coverageRatio: z.number().nullable().optional(),
    kind: z.string().optional(),
    metricLabel: z.string().optional(),
    source: z.string().optional(),
    status: z.string().optional(),
    version: z.string().nullable().optional(),
    withholdingReason: z.string().nullable().optional()
  }).passthrough().optional(),
  riskLevel: z.string().optional(),
  actionLabel: z.string().optional(),
  issuesToReview: z.number().int().min(0).optional(),
  scanTimeSeconds: z.number().nullable().optional()
}).passthrough();

export const mcpScanProvenanceSchema = z.object({
  mode: z.enum(["new_scan_started", "existing_completed_scan_reused", "existing_scan_retrieved", "unknown"]),
  retrievalMode: z.enum(["creation_response", "scan_id_lookup", "unknown"]),
  creationDecision: z.enum(["new_scan", "reused_scan", "unknown"]),
  scanAgeSeconds: z.number().int().min(0).nullable(),
  executionMode: z.enum(["new_scan", "reused_scan"]).nullable(),
  reused: z.boolean().nullable(),
  freshnessDecision: z.string().nullable()
}).strict();

export const mcpInterpretationGuidanceSchema = z.object({
  scoreLabel: z.literal("CertScore score"),
  observableSignalsOnly: z.literal(true),
  doNotInferUnobservedTechnologies: z.literal(true),
  doNotInferLegalComplianceStatus: z.literal(true),
  statement: z.string()
}).strict();

export const mcpScanBundlePreConsentRowSchema = z.object({
  id: z.string().max(512),
  kind: apiV2PreConsentCookiesTrackersSchema.shape.rows.element.shape.kind,
  name: z.string().max(256),
  cookieNames: z.array(z.string().max(256)).max(24),
  vendor: z.string().max(160).nullable(),
  purpose: z.string().max(160).nullable(),
  category: z.string().max(160).nullable(),
  confidence: apiV2PreConsentCookiesTrackersSchema.shape.rows.element.shape.confidence.unwrap(),
  firstObservedAtMs: z.number().int().min(0).nullable(),
  domains: z.array(z.string().max(253)).max(12),
  requestCount: z.number().int().min(0).nullable(),
  evidenceClassification: z.object({
    basis: apiV2PreConsentCookiesTrackersSchema.shape.rows.element.shape.evidenceBasis,
    phase: apiV2PreConsentCookiesTrackersSchema.shape.rows.element.shape.phase,
    observedBeforeConsent: z.boolean(),
    party: apiV2PreConsentCookiesTrackersSchema.shape.rows.element.shape.party.unwrap(),
    priority: apiV2PreConsentCookiesTrackersSchema.shape.rows.element.shape.priority.unwrap()
  }).strict()
}).strict();

export const mcpScanBundlePreConsentSchema = z.object({
  summary: apiV2PreConsentCookiesTrackersSummarySchema,
  rows: z.array(mcpScanBundlePreConsentRowSchema).max(50),
  total: z.number().int().min(0),
  returned: z.number().int().min(0),
  truncated: z.boolean()
}).strict();

export const mcpScanBundleCoreFindingSchema = z.object({
  type: z.literal("certscore_finding"),
  id: z.string(),
  label: z.string(),
  criticality: apiV2FindingDetailSchema.shape.criticality,
  confidence: apiV2FindingDetailSchema.shape.confidence,
  plainEnglish: z.string(),
  nextStep: z.string().optional(),
  evidenceUrl: z.string().max(2048).nullable().optional()
}).strict();

const mcpCreateScanPulseSchema: z.ZodType<PulseResponse | null> = pulseResponseSchema.nullable();
export const mcpCreateScanOutputSchema = z
  .object({
    type: z.literal("certscore_mcp_scan_created"),
    status: z.string().nullable().optional(),
    jobId: z.string().nullable(),
    scanId: z.string().nullable(),
    completed: z.boolean(),
    statusUrl: z.string().nullable(),
    resultUrl: z.string().nullable(),
    reportUrl: z.string().nullable(),
    pulse: mcpCreateScanPulseSchema,
    resultDisposition: scanResultDispositionSchema.nullable().optional(),
    noGo: scanNoGoResultSchema.nullable().optional()
  })
  .passthrough();

export const mcpActionableErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  retryable: z.boolean(),
  retryAfterSeconds: z.number().int().nullable(),
  recommendedNextAction: z.string(),
  field: z.string().optional(),
  mcpCode: z.number().int().optional(),
  issues: z.array(z.object({
    field: z.string().max(80),
    code: z.string().max(80),
    required: z.boolean().optional(),
  }).strict()).max(8).optional(),
  name: z.string().optional(),
  status: z.number().int().optional(),
  responseBody: z.unknown().optional()
}).strict();

const mcpRetrievedGuidanceShape = {
  scoreLabel: z.literal("CertScore score"),
  provenance: mcpScanProvenanceSchema,
  interpretationGuidance: mcpInterpretationGuidanceSchema,
  reportUrl: z.string().nullable().optional(),
  recommendedNextTool: z.enum(["certscore_get_scan_status", "certscore_get_scan_bundle"]).nullable(),
  recommendedNextAction: z.string(),
  error: mcpActionableErrorSchema.nullable(),
  observationOnlyDisclaimer: z.string()
} as const;

export const mcpScanSiteOutputSchema = z
  .object({
    type: z.enum(["certscore_scan", "certscore_scan_job", "certscore_tool_error"]),
    scanId: z.string().nullable().optional(),
    jobId: z.string().optional(),
    domain: z.string().nullable().optional(),
    status: z.union([apiV2ScanStatusSchema, z.literal("invalid_arguments")]),
    resultDisposition: scanResultDispositionSchema.optional(),
    noGo: scanNoGoResultSchema.optional(),
    scanFrom: apiV2ScanFromSchema.optional(),
    createdAt: z.string().nullable().optional(),
    startedAt: z.string().nullable().optional(),
    completedAt: z.string().nullable().optional(),
    scanTimeSeconds: z.number().nullable().optional(),
    score: z.number().int().min(0).max(100).nullable().optional(),
    postureScores: apiV2ScanResourceSchema.shape.postureScores,
    siteAssessment: apiV2ScanResourceSchema.shape.siteAssessment,
    scoreLabel: z.literal("CertScore score"),
    scoreStatus: z.enum(["provisional", "final"]).optional(),
    scoreVersion: z.string().nullable().optional(),
    scoreUpdatedAt: z.string().nullable().optional(),
    riskLevel: z.string().nullable().optional(),
    accessibilityAudit: apiV2ScanResourceSchema.shape.accessibilityAudit,
    gpcResponse: apiV2ScanResourceSchema.shape.gpcResponse.nullable(),
    postAcceptObservation: apiV2ScanResourceSchema.shape.postAcceptObservation.nullable(),
    postRefusalObservation: apiV2ScanResourceSchema.shape.postRefusalObservation.nullable(),
    formsSummary: scanFormsSummarySchema.nullable().optional(),
    scoreExplanation: scanScoreExplanationSchema.nullable().optional(),
    coverage: apiV2ScanResourceSchema.shape.coverage.nullable().optional(),
    preConsentPreview: apiV2PreConsentRuntimePreviewSchema.optional(),
    error: mcpActionableErrorSchema.nullable(),
    provenance: mcpScanProvenanceSchema,
    interpretationGuidance: mcpInterpretationGuidanceSchema,
    reportUrl: z.string().nullable().optional(),
    links: apiV2ScanResourceSchema.shape.links.optional(),
    recommendedNextTool: z.enum(["certscore_get_scan_status", "certscore_get_scan_bundle"]).nullable(),
    recommendedNextAction: z.string(),
    observationOnlyDisclaimer: z.string(),
    demoSubstitution: z.object({
      requestedUrl: z.string(),
      effectiveUrl: z.string().url(),
      reason: z.literal("iana_example_domain"),
      message: z.string()
    }).strict().optional()
  })
  .passthrough();

export const mcpScanStatusOutputSchema = z
  .object({
    type: z.enum(["certscore_scan_job", "certscore_pulse_status"]).optional(),
    jobId: z.string().optional(),
    scanId: z.string().nullable().optional(),
    scan_id: z.string().nullable().optional(),
    domain: z.string().nullable().optional(),
    url: z.string().nullable().optional(),
    scanFrom: apiV2ScanFromSchema.nullable().optional(),
    status: z.union([apiV2ScanStatusSchema, pulseStatusSchema.shape.status]).optional(),
    resultDisposition: scanResultDispositionSchema.optional(),
    noGo: scanNoGoResultSchema.optional(),
    startedAt: z.string().nullable().optional(),
    createdAt: z.string().nullable().optional(),
    completedAt: z.string().nullable().optional(),
    scanTimeSeconds: z.number().nullable().optional(),
    score: z.number().int().min(0).max(100).nullable().optional(),
    postureScores: apiV2ScanResourceSchema.shape.postureScores,
    siteAssessment: apiV2ScanResourceSchema.shape.siteAssessment,
    scoreLabel: z.literal("CertScore score"),
    scoreStatus: z.enum(["provisional", "final"]).optional(),
    scoreVersion: z.string().nullable().optional(),
    scoreUpdatedAt: z.string().nullable().optional(),
    riskLevel: z.string().nullable().optional(),
    accessibilityAudit: apiV2ScanResourceSchema.shape.accessibilityAudit,
    gpcResponse: apiV2ScanResourceSchema.shape.gpcResponse.nullable(),
    postAcceptObservation: apiV2ScanResourceSchema.shape.postAcceptObservation.nullable(),
    postRefusalObservation: apiV2ScanResourceSchema.shape.postRefusalObservation.nullable(),
    formsSummary: scanFormsSummarySchema.nullable().optional(),
    scoreExplanation: scanScoreExplanationSchema.nullable().optional(),
    coverage: apiV2ScanResourceSchema.shape.coverage.nullable().optional(),
    preConsentPreview: apiV2PreConsentRuntimePreviewSchema.optional(),
    phase: z.string().optional(),
    phaseStartedAt: z.string().nullable().optional(),
    lastUpdatedAt: z.string().optional(),
    lastHeartbeatAt: z.string().nullable().optional(),
    progressPercent: z.number().int().min(0).max(100).optional(),
    progressIsEstimate: z.boolean().optional(),
    estimatedRemainingSeconds: z.number().int().min(0).nullable().optional(),
    stalled: z.boolean().optional(),
    retryAfterSeconds: z.number().int().nullable().optional(),
    error: mcpActionableErrorSchema.nullable(),
    provenance: mcpScanProvenanceSchema,
    interpretationGuidance: mcpInterpretationGuidanceSchema,
    reportUrl: z.string().nullable().optional(),
    links: apiV2ScanResourceSchema.shape.links.optional(),
    recommendedNextTool: z.enum(["certscore_get_scan_status", "certscore_get_scan_bundle"]).nullable(),
    recommendedNextAction: z.string(),
    observationOnlyDisclaimer: z.string()
  })
  .passthrough();

export const mcpReportOutputSchema = z
  .object({
    type: z.enum(["certscore_pulse", "certscore_pulse_summary", "certscore_pulse_evidence", "certscore_pulse_markdown"]).optional(),
    scanId: z.string().optional(),
    scan_id: z.string().optional(),
    resultDisposition: scanResultDispositionSchema.optional(),
    noGo: scanNoGoResultSchema.optional(),
    value: z.string().optional(),
    ...mcpRetrievedGuidanceShape
  })
  .passthrough();

export const mcpEvidenceOutputSchema = z
  .object({
    type: z.string(),
    scanId: z.string().nullable().optional(),
    scan_id: z.string().nullable().optional(),
    mcpMetadata: z.object({
      maxSerializedChars: z.number().int().min(1),
      originalSerializedChars: z.number().int().min(0),
      strategy: z.enum(["compact_nested_values", "minimal_safe_summary", "metadata_only"]),
      truncated: z.literal(true)
    }).strict().optional(),
    ...mcpRetrievedGuidanceShape
  })
  .passthrough();

// Keep the exported declaration bounded. This schema composes the full API v2
// scan resource plus MCP-specific evidence shapes, and inferring every nested
// generic exceeds TypeScript's declaration-serialization limit.
export const mcpScanBundleOutputSchema: z.ZodType<Record<string, unknown>> = z
  .object({
    type: z.literal("certscore_scan_bundle"),
    reviewNavigation: z.object({
      version: z.literal("certscore.mcp-review-navigation.v1"),
      scope: z.literal("returned_canonical_projection"),
      baseline: z.object({ scanId: z.string(), url: z.string().nullable(), completedAt: z.string().nullable(), scanFrom: apiV2ScanFromSchema.nullable(), reportUrl: z.string().nullable() }).strict(),
      evidenceIndex: z.array(z.object({
        key: z.enum(["findings", "tracking", "privacy", "gpc", "accept", "reject", "forms", "transport", "report", "accessibility", "cmp", "cms"]),
        label: z.string(), delivery: z.enum(["included", "omitted", "not_returned"]),
        returned: z.number().int().nonnegative().optional(), total: z.number().int().nonnegative().optional(),
        retrieval: z.object({ tool: z.literal("certscore_get_report_evidence_page"), arguments: z.object({ scanId: z.string(), section: reportEvidenceSectionSchema }).strict(), createsScan: z.literal(false) }).strict().optional(),
      }).strict()).max(12),
      nextActions: z.array(z.object({ tool: z.literal("certscore_get_report_evidence_page"), arguments: z.object({ scanId: z.string(), workpaper: z.literal("tracking").optional() }).strict(), createsScan: z.literal(false), reason: z.string() }).strict()).max(2),
      optionalReview: z.string(), interpretation: z.string(),
    }).strict().optional(),
    privacyAuditSummary: privacyAuditSummarySchema.optional(),
    privacyAuditEvidence: apiV2ScanResourceSchema.shape.privacyAuditEvidence,
    detail: z.enum(["summary", "findings", "evidence", "full"]),
    scanId: z.string(),
    domain: z.string(),
    url: z.string().nullable(),
    scanFrom: apiV2ScanFromSchema.nullable(),
    status: apiV2ScanStatusSchema,
    score: z.number().int().min(0).max(100).nullable(),
    postureScores: apiV2ScanResourceSchema.shape.postureScores,
    siteAssessment: apiV2ScanResourceSchema.shape.siteAssessment,
    scoreLabel: z.literal("CertScore score"),
    scoreStatus: z.enum(["provisional", "final"]),
    scoreVersion: z.string().nullable(),
    scoreUpdatedAt: z.string().nullable(),
    riskLevel: z.string().nullable(),
    accessibilityAudit: apiV2ScanResourceSchema.shape.accessibilityAudit,
    gpcResponse: apiV2ScanResourceSchema.shape.gpcResponse.nullable().optional(),
    postAcceptObservation: apiV2ScanResourceSchema.shape.postAcceptObservation.nullable(),
    postRefusalObservation: apiV2ScanResourceSchema.shape.postRefusalObservation.nullable(),
    formsSummary: scanFormsSummarySchema.nullable().optional(),
    scoreExplanation: scanScoreExplanationSchema.nullable().optional(),
    provenance: mcpScanProvenanceSchema,
    interpretationGuidance: mcpInterpretationGuidanceSchema,
    resultDisposition: scanResultDispositionSchema.nullable().optional(),
    noGo: scanNoGoResultSchema.nullable().optional(),
    coverage: apiV2ScanResourceSchema.shape.coverage.nullable(),
    createdAt: z.string().nullable(),
    startedAt: z.string().nullable(),
    completedAt: z.string().nullable(),
    scanTimeSeconds: z.number().nullable(),
    timing: z.object({
      createdAt: z.string().nullable(),
      startedAt: z.string().nullable(),
      completedAt: z.string().nullable(),
      scanTimeSeconds: z.number().nullable()
    }).strict().optional(),
    summary: z.object({
      headline: z.string().nullable(),
      executiveSummary: mcpExecutiveSummarySchema.nullable(),
      counts: z.record(z.union([z.number(), z.boolean(), z.null()])).nullable(),
      agentInterpretation: pulseAgentInterpretationSchema.nullable()
    }).strict().optional(),
    findings: z.array(z.union([apiV2FindingDetailSchema, mcpScanBundleCoreFindingSchema])),
    findingsMetadata: z.object({
      shown: z.number().int().min(0),
      returned: z.number().int().min(0),
      total: z.number().int().min(0),
      truncated: z.boolean()
    }).strict(),
    evidenceUrlTemplate: z.literal("{contentUrls.findings}/{findingId}").optional(),
    evidenceSummary: z.record(z.unknown()).optional(),
    fullReport: pulseResponseSchema.optional(),
    preConsentCookiesTrackers: mcpScanBundlePreConsentSchema.optional(),
    transportSecurity: pulseTransportSecuritySchema,
    links: z.record(z.string()).optional(),
    reportUrl: z.string().nullable(),
    recommendedNextTool: z.enum(["certscore_get_scan_status", "certscore_get_scan_bundle"]).nullable(),
    recommendedNextAction: z.string(),
    error: mcpActionableErrorSchema.nullable(),
    mcpMetadata: z.object({
      detail: z.enum(["summary", "findings", "evidence", "full"]),
      heavyEvidenceIncluded: z.boolean(),
      findingsTruncated: z.boolean(),
      requestedMaxBytes: z.number().int().min(5000),
      effectiveMaxBytes: z.number().int().min(5000).max(200000),
      responseCeilingBytes: z.number().int().min(5000).max(200000),
      responseBudgetClamped: z.boolean(),
      actualBytes: z.number().int().min(0),
      fullPayloadBytes: z.number().int().min(0),
      truncated: z.boolean(),
      canonicalFindingsComplete: z.boolean(),
      truncationReason: z.string().nullable(),
      omittedSections: z.array(z.string()),
      deduplicatedSections: z.array(z.string()),
      nextRecommendedMaxBytes: z.number().int().min(5000).max(200000).nullable(),
      omittedContentAvailableViaUrl: z.boolean(),
      contentUrls: z.record(z.string())
    }).strict(),
    observationOnlyDisclaimer: z.string(),
    disclaimer: z.string().nullable()
  })
  .passthrough();

export const mcpFindingsExportOutputSchema = z
  .object({
    type: z.literal("certscore_mcp_findings_export"),
    scanId: z.string().nullable(),
    domain: z.string().nullable(),
    summary: z.unknown().nullable(),
    resultDisposition: scanResultDispositionSchema.nullable(),
    noGo: scanNoGoResultSchema.nullable(),
    findings: z.array(
      z
        .object({
          id: z.string(),
          label: z.string().nullable(),
          criticality: z.string().nullable(),
          confidence: z.string().nullable(),
          plainEnglish: z.string().nullable(),
          evidenceDigest: z.unknown().nullable(),
          evidenceSummary: z.string().nullable(),
          reviewLenses: z.array(z.string()),
          anchorUrl: z.string().nullable(),
          nextStep: z.string().nullable()
        })
        .passthrough()
    ),
    disclaimer: z.string().nullable(),
    ...mcpRetrievedGuidanceShape
  })
  .passthrough();

export const mcpFindingListPaginationSchema = z
  .object({
    limit: z.number().int().min(1).max(200),
    offset: z.number().int().min(0),
    returned: z.number().int().min(0),
    total: z.number().int().min(0),
    truncated: z.boolean()
  })
  .strict();

export const mcpFindingListOutputSchema = apiV2FindingListSchema.extend({
  pagination: mcpFindingListPaginationSchema.optional(),
  ...mcpRetrievedGuidanceShape
});

export const mcpPreConsentCookiesTrackersOutputSchema = apiV2PreConsentCookiesTrackersSchema.extend({
  summary: apiV2PreConsentCookiesTrackersSummarySchema.extend({
    totalRowCount: z.number().int().min(0).optional(),
    truncated: z.boolean().optional()
  }),
  evidenceMetadata: z.object({
    total: z.number().int().min(0),
    returned: z.number().int().min(0),
    truncated: z.boolean()
  }).strict(),
  ...mcpRetrievedGuidanceShape
});

// Keep the named public resource type instead of expanding its entire Zod shape
// again in the declaration for the tool registry. Runtime validation is unchanged.
const mcpGetScanOutputSchema: z.ZodType<ApiV2ScanResource> = apiV2ScanResourceSchema;

export const certScoreMcpToolContracts: ReadonlyArray<{
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, z.ZodTypeAny>;
  outputSchema: z.ZodTypeAny;
  annotations: Record<string, unknown>;
}> = [
  {
    name: "certscore_get_connection_status",
    title: "Check CertScore connection",
    description: "Read current authenticated connection mode, granted scopes, workspace access, rolling scan quota and recovery action. No scan ID is needed and no scan is created. Use this to diagnose read-only access or quota limits; reconnect only for expired, revoked or expanded access.",
    inputSchema: {},
    outputSchema: z.object({ type: z.literal("certscore_auth_check"), authenticated: z.literal(true), scopes: z.array(z.string()), expiresAt: z.string().nullable(), diagnostics: z.object({mode:z.string(), workspaceAccess:z.enum(["active","unavailable"]), createAllowedByScope:z.boolean(), canRequestScanNow:z.boolean(), quota:z.unknown().nullable(),nextAction:z.string()}).passthrough() }).passthrough(),
    annotations: { title: "Check CertScore connection", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_scan_site",
    title: "Scan site",
    description: "Use for a user-requested website launch review, vendor assessment, cookie/tracker inventory, consent/GPC investigation or privacy-policy review. A public URL or domain is enough. Creates a privacy scan or reuses an eligible recent completed scan; default freshness=latest saves new-scan quota. Use refresh only for an explicitly requested fresh scan or post-fix recheck. Retain scanId, poll certscore_get_scan_status only while active at retryAfterSeconds, then read certscore_get_scan_bundle. A preliminary preConsentPreview is not final findings or totals. Coverage includes pre-consent storage, trackers, consent and CMP signals, privacy-policy disclosures, transport security and GDPR/ePrivacy or CCPA/CPRA review signals. Results are automated observations, not legal advice, certification, or a compliance determination. https://certscore.ai/developers/mcp.",
    inputSchema: mcpScanSiteInputSchema,
    outputSchema: mcpScanSiteOutputSchema,
    annotations: { title: "Scan site", ...scanCreationAnnotations }
  },
  {
    name: "certscore_get_scan",
    title: "Get CertScore scan",
    description: "Retrieve the API v2 public-safe scan resource, including completed-limited no-go disposition, reason-specific guidance, and timing when available.",
    inputSchema: mcpGetScanInputSchema,
    outputSchema: mcpGetScanOutputSchema,
    annotations: { title: "Get CertScore scan", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_get_scan_status",
    title: "Get scan status",
    description: "Returns lifecycle status for a stable CertScore scanId. Active responses include phase, heartbeat, estimated progress, retryAfterSeconds, and sometimes a bounded preliminary preConsentPreview. Terminal responses include completion status, CertScore score and risk metadata when available, coverage, persisted execution region and timestamps, report URL, and a next-action field. Preliminary observations are distinct from completed findings.",
    inputSchema: mcpGetScanStatusInputSchema,
    outputSchema: mcpScanStatusOutputSchema,
    annotations: { title: "Get scan status", ...readOnlyInternalAnnotations }
  },
  {
    name: "certscore_get_report",
    title: "Get CertScore Pulse report",
    description: "Focused follow-up: retrieve a bounded Pulse report with high-signal TextContent and typed structuredContent, including customer-safe no-go messaging. For broad privacy questions, use certscore_get_scan_bundle first because it combines canonical findings, limitations, and pre-consent rows without redundant calls.",
    inputSchema: mcpGetReportInputSchema,
    outputSchema: mcpReportOutputSchema,
    annotations: { title: "Get CertScore Pulse report", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_get_evidence",
    title: "Get CertScore Pulse evidence",
    description: "Focused follow-up: retrieve a bounded public-safe evidence packet with a concise TextContent digest and typed structuredContent. For broad privacy questions, use certscore_get_scan_bundle first. Excludes raw cookie values, raw bodies, sensitive payloads, full DOM, and unredacted query values.",
    inputSchema: mcpGetEvidenceInputSchema,
    outputSchema: mcpEvidenceOutputSchema,
    annotations: { title: "Get CertScore Pulse evidence", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_get_report_evidence_page",
    title: "Get report evidence page",
    description: "For a focused question, use section=cmp, cms, consent, gpc, policy, tracking, transport, forms or accessibility. Request details appear in detailedEvidence.sections[].requestDetails for tracking and GPC. Times are measured from scan start, the Reject click, or the start of the GPC visit, according to phase. This returns selected retained report sections plus shared scan, score, findings and coverage context. CMP includes all 13 criteria with their assessment results and retained comparisons; CMS includes platform/version evidence and existing advisories. Policy also includes retained privacy-choice controls, unverified link candidates and notice passages; California-focused reports include their shared privacy section. detailedEvidence carries shared display wording, counts and cross-links; these audit rows are not additional findings. Use reviewFocus=gdpr_eprivacy or ccpa_cpra to match the corresponding web/PDF/Word view; omit it to retain the scan default. Preserve reviewFocus and section on cursor continuation; unselected or not-returned fields are not evidence of absence. Use workpaper=tracking separately for the starting-page tracking inventory, privacy choices/notices and GPC evidence, with JSON and CSV downloads. Never combine section and workpaper. The workpaper selector also applies to every continuation request. Otherwise retrieve scan report display content as paginated JSON, without internal diagnostic JSON downloads. The response also offers a single-file full JSON download; private JSON download links expire after five minutes and need no OAuth header; use pagination if your host blocks file downloads. Repeated display records use reportContentRef JSON Pointers. Includes evidence tables, full-site page and resource inventories, all retained additional-page form fields, form snapshot download references, and retained limitations. Snapshot images are downloaded separately from the returned URLs, with OAuth bearer authentication for workspace scans. Available on OAuth and Light. With advanced workspace access, request documentFormat=pdf or docx on the first unfiltered page for a confidential five-minute document download link. Start with scanId; follow pagination.nextCursor until complete. Pages share a snapshot; restart if it changes. Each entry has a JSON Pointer path and value; oversized strings use numbered parts. Export completion is not complete observation coverage. Use the concise scan bundle for summaries; use this tool for exhaustive report evidence. No new scan is created.",
    inputSchema: { scanId: z.string().uuid(), cursor: z.string().max(100).optional(), workpaper: z.literal("tracking").optional(), section: reportEvidenceSectionSchema.optional(), reviewFocus: reportReviewFocusSchema.optional(), documentFormat: reportDocumentFormatSchema.optional() },
    outputSchema: reportEvidencePageSchema,
    annotations: { title: "Get report evidence page", ...accountedInternalReadAnnotations }
  },
  {
    name: "certscore_get_scan_bundle",
    title: "Get scan bundle",
    description: "Main answer for a completed or completed-limited scan: canonical findings, next steps, supporting evidence, score, date/region, coverage and report URL. An existing scanId is enough; no new scan is created. The evidence index describes response delivery, never evidence absence. Optional next actions lead to deeper report tables, tracking workpapers and JSON/CSV exports. Use detail=evidence for request examples and policy candidates, including scans with no findings; detail=full adds bounded retained context. Preserve returned/total counts and omission metadata. Accept/Reject execution succeeded means a completed click and bounded observation; succeeded_with_confirmation additionally verifies the consent decision. Retained after-click facts remain distinct from registered decisions. Absent or failed capture remains explicitly limited. Use canonical findings for scoring effects. A later missing finding does not prove a fix. Results are automated public-web observations, not legal advice, certification, or a compliance determination.",
    inputSchema: mcpGetScanBundleInputSchema,
    outputSchema: mcpScanBundleOutputSchema,
    annotations: { title: "Get scan bundle", ...accountedInternalReadAnnotations }
  },
  {
    name: "certscore_export_findings",
    title: "Export CertScore findings",
    description: "Return structured findings plus completed-limited no-go disposition and guidance for downstream review or ticketing workflows.",
    inputSchema: mcpExportFindingsInputSchema,
    outputSchema: mcpFindingsExportOutputSchema,
    annotations: { title: "Export CertScore findings", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_list_findings",
    title: "List CertScore findings",
    description: "Focused follow-up: list bounded API v2 public-safe findings already projected by the canonical pipeline, with matching high-signal TextContent and typed structuredContent. For broad privacy questions, use certscore_get_scan_bundle first.",
    inputSchema: mcpListFindingsInputSchema,
    outputSchema: mcpFindingListOutputSchema,
    annotations: { title: "List CertScore findings", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_get_pre_consent_cookies_trackers",
    title: "Get pre-consent cookies and trackers",
    description: "Focused follow-up: retrieve bounded row-level public-safe pre-consent cookie/tracker evidence with matching TextContent and typed structuredContent. For a new broad request such as checking a site for pre-consent tracking, use certscore_scan_site then certscore_get_scan_bundle first.",
    inputSchema: mcpGetPreConsentCookiesTrackersInputSchema,
    outputSchema: mcpPreConsentCookiesTrackersOutputSchema,
    annotations: { title: "Get pre-consent cookies and trackers", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_explain_finding",
    title: "Explain CertScore finding",
    description: "Explain one projected finding with public evidence, caveats, reviewer next steps, and reason-specific no-go context when applicable.",
    inputSchema: mcpExplainFindingInputSchema,
    outputSchema: apiV2FindingDetailSchema,
    annotations: { title: "Explain CertScore finding", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_get_latest_domain_scan",
    title: "Get latest domain scan",
    description: "Retrieve the latest eligible API v2 public-safe scan for a domain.",
    inputSchema: mcpGetLatestDomainScanInputSchema,
    outputSchema: apiV2DomainLatestScanSchema,
    annotations: { title: "Get latest domain scan", ...readOnlyOpenWorldAnnotations }
  },
  {
    name: "certscore_get_latest_domain_pre_consent_cookies_trackers",
    title: "Get latest domain pre-consent cookies and trackers",
    description: "Focused follow-up: retrieve bounded row-level public-safe pre-consent cookie/tracker evidence from the latest eligible scan for a domain, with matching TextContent and typed structuredContent. For a broad current-site review, use certscore_scan_site then certscore_get_scan_bundle first.",
    inputSchema: mcpGetLatestDomainPreConsentCookiesTrackersInputSchema,
    outputSchema: mcpPreConsentCookiesTrackersOutputSchema,
    annotations: { title: "Get latest domain pre-consent cookies and trackers", ...readOnlyOpenWorldAnnotations }
  }
];
