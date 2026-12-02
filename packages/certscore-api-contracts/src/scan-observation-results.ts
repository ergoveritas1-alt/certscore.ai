import { readBoundGpcCollectionComparison } from "./gpc-collection-comparison.js";
import { gpcCmpStateComparisonSchema, readBoundGpcCmpStateComparison } from "./gpc-cmp-state-comparison.js";
import { gpcGuidanceSchema } from "./gpc-guidance.js";
import { apiV2ConsentReceiptAvailabilitySchema } from "./receipt-availability.js";
import { apiV2ConsentCategoryDiagnosticsSchema } from "./category-diagnostics.js";
import { apiV2ConsentConfirmationReadDiagnosticsSchema } from "./confirmation-read-diagnostics.js";
import { gpcBoundedObservationSchema, gpcPolicyCollectionEvidenceIds } from "./gpc-bounded-observation.js";
import { gpcActivityComparisonSchema } from "./gpc-activity-comparison.js";
import { z } from "zod";

/** Completed action path; consent confirmation is an independent enhancement. */
export const apiV2ChoicePathExecutionSchema = z.object({
  policyVersion: z.literal("choice_path_execution.v1"),
  status: z.enum(["succeeded", "succeeded_with_confirmation", "limited", "not_attempted", "unsupported"]),
  clickCompleted: z.boolean(),
  observationCompleted: z.boolean(),
  consentConfirmed: z.boolean(),
}).strict().superRefine((execution, context) => {
  const succeeded = execution.clickCompleted && execution.observationCompleted;
  if (((execution.observationCompleted || execution.consentConfirmed) && !execution.clickCompleted) ||
    succeeded !== ["succeeded", "succeeded_with_confirmation"].includes(execution.status) ||
    (execution.status === "succeeded_with_confirmation") !== (succeeded && execution.consentConfirmed)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Execution success requires a completed click and observation; confirmation is separate." });
  }
});

export const apiV2AfterActionSummarySchema = z.object({
  policyVersion: z.enum(["bounded_after_action_capture.v1", "bounded_after_action_capture.v2"]),
  action: z.enum(["accept", "reject"]),
  activationStatus: z.enum(["completed", "uncertain"]),
  stopReason: z.enum(["window_elapsed", "aborted", "target_changed", "click_uncertain"]),
  requestsDropped: z.number().int().nonnegative(),
  requestCount: z.number().int().nonnegative(),
  storageWriteCount: z.number().int().nonnegative(),
  storageSnapshotRetained: z.boolean(),
}).strict();

const choiceConfirmationSummarySchema = z.object({
  policyVersion: z.enum(["choice_confirmation_summary.v1", "choice_confirmation_summary.v2"]),
  sourcePacketSha256: z.string().regex(/^[a-f0-9]{64}$/),
  initialRegistrationStatus: z.enum(["confirmed", "unconfirmed", "not_attempted", "unsupported", "aborted"]),
  initialDecisionVerified: z.boolean().nullable(),
  terminalDecisionVerified: z.boolean().nullable(),
  notificationAcknowledged: z.boolean().nullable(),
  categoryCheck: z.enum(["supported", "no_optional_categories", "unsupported", "unknown"]),
  categoryDiagnostics: apiV2ConsentCategoryDiagnosticsSchema.optional(),
  readDiagnostics: apiV2ConsentConfirmationReadDiagnosticsSchema.nullable().optional(),
  diagnosticReasons: z.array(z.string().max(160)).max(24),
  executionStages: z.object({
    controlResolved: z.boolean().nullable(),
    clickCompleted: z.boolean().nullable(),
    observationCompleted: z.boolean().nullable(),
  }).strict().optional(),
  receiptAvailability: apiV2ConsentReceiptAvailabilitySchema.nullable().optional(),
  phaseDiagnostics: z.object({
    initialReasons: z.array(z.string().max(160)).max(24).nullable(),
    terminalReasons: z.array(z.string().max(160)).max(24).nullable(),
    reasonsTruncated: z.boolean().nullable(),
  }).strict().optional(),
}).strict().superRefine((summary, context) => {
  if (summary.policyVersion === "choice_confirmation_summary.v2"
    ? !summary.categoryDiagnostics || summary.categoryDiagnostics.aggregate.state !== summary.categoryCheck
    : summary.categoryDiagnostics !== undefined) {
    context.addIssue({code: z.ZodIssueCode.custom, message: "V2 requires its matching category diagnostics; v1 retains its historical fields and meaning."});
  }
  if (summary.receiptAvailability && summary.receiptAvailability.sourcePacketSha256 !== summary.sourcePacketSha256) {
    context.addIssue({code: z.ZodIssueCode.custom, message: "Receipt availability must bind to the same confirmation source packet."});
  }
  if (summary.policyVersion === "choice_confirmation_summary.v1" && summary.readDiagnostics !== undefined) {
    context.addIssue({code: z.ZodIssueCode.custom, message: "Read diagnostics require the v2 confirmation summary; v1 remains historical."});
  }
  if (summary.initialDecisionVerified === true && summary.initialRegistrationStatus !== "confirmed") {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Initial verification requires confirmed initial registration; terminal verification is separate." });
  }
});

/** Keep repeated API/MCP declaration types bounded as diagnostics grow. */
export type ApiV2ChoiceConfirmationSummary = z.infer<typeof choiceConfirmationSummarySchema>;
export const apiV2ChoiceConfirmationSummarySchema: z.ZodType<ApiV2ChoiceConfirmationSummary> = choiceConfirmationSummarySchema;

export const apiV2PostRefusalObservationSchema = z.object({
  confirmation: apiV2ChoiceConfirmationSummarySchema.optional(),
  execution: apiV2ChoicePathExecutionSchema.optional(),
  afterAction: apiV2AfterActionSummarySchema.optional(),
  status: z.enum(["confirmed_observation", "confirmed_clean", "unconfirmed", "not_attempted", "unsupported", "aborted"]),
  refusalExercised: z.boolean(),
  observationCount: z.number().int().min(0),
  productionProjectable: z.boolean(),
  evidenceDisposition: z.enum(["confirmed", "indeterminate"]),
  indeterminateReason: z.string().min(1).max(160).nullable(),
  verdict: z.enum([
    "eligible_nonessential_activity_observed_after_confirmed_refusal",
    "retained_consent_signal_contradiction_observed_after_confirmed_refusal",
    "no_eligible_nonessential_activity_observed_during_completed_window",
    "no_confirmed_post_refusal_verdict",
  ]),
  interpretation: z.string().min(1).max(500),
  observationStrategy: z.enum(["stop_on_first_eligible_activity", "not_applicable"]),
  termination: z.object({
    kind: z.enum(["evidence_satisfied", "window_elapsed", "unavailable"]),
    intentional: z.boolean(),
    trigger: z.enum([
      "non_essential_request_observed",
      "non_essential_storage_write_observed",
      "refusal_signal_contradiction_observed",
      "window_elapsed",
      "reject_path_timeout",
      "worker_failed",
      "unavailable",
    ]),
  }).strict(),
  completedAt: z.string().nullable(),
  coverageLimitations: z.array(z.string()).max(24),
  /** @deprecated Use coverageLimitations. Retained for API compatibility. */
  limitations: z.array(z.string()).max(24),
}).strict().refine(value => !value.confirmation?.receiptAvailability || value.confirmation.receiptAvailability.action === "reject",
  "Receipt availability must describe this action.");

export const apiV2PostAcceptObservationSchema = z.object({
  confirmation: apiV2ChoiceConfirmationSummarySchema.optional(),
  execution: apiV2ChoicePathExecutionSchema.optional(),
  afterAction: apiV2AfterActionSummarySchema.optional(),
  status: z.enum(["confirmed_observation", "confirmed_clean", "unconfirmed", "not_attempted", "unsupported", "aborted"]),
  acceptanceExercised: z.boolean(),
  observationCount: z.number().int().min(0),
  productionProjectable: z.boolean(),
  evidenceDisposition: z.enum(["confirmed", "indeterminate"]),
  indeterminateReason: z.string().min(1).max(160).nullable(),
  verdict: z.enum([
    "eligible_nonessential_activity_observed_after_confirmed_acceptance",
    "retained_consent_signal_contradiction_observed_after_confirmed_acceptance",
    "no_eligible_nonessential_activity_observed_during_completed_window",
    "no_confirmed_post_accept_verdict",
  ]),
  interpretation: z.string().min(1).max(500),
  observationStrategy: z.enum(["stop_on_first_eligible_activity", "not_applicable"]),
  termination: z.object({
    kind: z.enum(["evidence_satisfied", "window_elapsed", "unavailable"]),
    intentional: z.boolean(),
    trigger: z.enum([
      "non_essential_request_observed",
      "non_essential_storage_write_observed",
      "acceptance_signal_contradiction_observed",
      "window_elapsed",
      "accept_control_not_observed",
      "accept_path_timeout",
      "accept_observation_window_truncated",
      "worker_failed",
      "unavailable",
    ]),
  }).strict(),
  completedAt: z.string().nullable(),
  coverageLimitations: z.array(z.string()).max(24),
  /** @deprecated Use coverageLimitations. Retained for API compatibility. */
  limitations: z.array(z.string()).max(24),
}).strict().refine(value => !value.confirmation?.receiptAvailability || value.confirmation.receiptAvailability.action === "accept",
  "Receipt availability must describe this action.");

export const apiV2GpcComparisonDeltaSchema = z.object({
  baselineCount: z.number().int().nonnegative(),
  gpcCount: z.number().int().nonnegative(),
  countDelta: z.number().int(),
  baselineOnly: z.array(z.string().min(1).max(500)).max(100),
  gpcOnly: z.array(z.string().min(1).max(500)).max(100),
  shared: z.array(z.string().min(1).max(500)).max(100),
  baselineOnlyCount: z.number().int().nonnegative().optional(),
  gpcOnlyCount: z.number().int().nonnegative().optional(),
  sharedCount: z.number().int().nonnegative().optional(),
  samplesTruncated: z.boolean().optional(),
}).strict();

const apiV2GpcResponseObjectSchema = z.object({
  activityComparison: gpcActivityComparisonSchema.optional(),
  cmpStateComparison: gpcCmpStateComparisonSchema.optional(),
  guidance: gpcGuidanceSchema.optional(),
  observation: gpcBoundedObservationSchema.optional(),
  californiaStatusDisplay: z.enum(["displayed", "undetermined"]).optional(),
  contractVersion: z.enum(["certscore.gpc-response-assessment.v1", "certscore.gpc-response-assessment.v2", "certscore.gpc-response-assessment.v3"]).optional(),
  status: z.enum(["responsive", "no_observable_response", "indeterminate"]),
  findingTitle: z.enum(["GPC response", "No observable GPC response"]),
  summary: z.string().min(1).max(2_000),
  scoreEffect: z.literal("none"),
  legalInterpretation: z.literal("not_assessed"),
  comparison: z.object({
    comparable: z.boolean(),
    protocol: z.literal("passive_baseline_with_sec_gpc"),
    baselineArtifact: z.object({
      lane: z.literal("runtime_evidence"),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      sizeBytes: z.number().int().nonnegative(),
    }).strict().nullable(),
    gpcArtifact: z.object({
      lane: z.literal("gpc_observation"),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      sizeBytes: z.number().int().nonnegative(),
    }).strict().nullable(),
    enabledProof: z.object({
      secGpcHeaderValue: z.literal("1").nullable(),
      requestsWithSecGpc: z.number().int().nonnegative(),
      requestEventIds: z.array(z.string().min(1).max(160)).max(100),
      navigatorGlobalPrivacyControl: z.boolean().nullable(),
    }).strict(),
    deltas: z.object({
      cookies: apiV2GpcComparisonDeltaSchema,
      trackers: apiV2GpcComparisonDeltaSchema,
      advertisingOrMeasurementActivity: apiV2GpcComparisonDeltaSchema,
      consentOrCmpBehavior: apiV2GpcComparisonDeltaSchema,
      webStorage: apiV2GpcComparisonDeltaSchema.optional(),
      advertisingOrMarketingActivity: apiV2GpcComparisonDeltaSchema.optional(),
    }).strict(),
    delivery: z.object({ status: z.enum(["verified", "limited", "unavailable"]) }).strict().optional(),
    coverage: z.object({ status: z.enum(["complete", "limited", "unavailable"]), comparedThroughMs: z.number().int().nonnegative().nullable() }).strict().optional(),
    responseBasis: z.enum(["qualified_activity_reduction", "no_qualified_reduction", "insufficient_evidence"]).optional(),
    limitationKeys: z.array(z.string().min(1).max(160)).max(24),
  }).strict(),
  californiaPolicy: z.object({
    applied: z.boolean(),
    deductionPoints: z.union([z.literal(0), z.literal(15), z.literal(25), z.literal(32), z.literal(37), z.literal(40), z.literal(43), z.literal(45), z.literal(47)]),
  }).strict(),
  evidenceUrl: z.string().url(),
}).strict();

// Keep the public type named: embedding this schema in API, Pulse and MCP
// otherwise exceeds TypeScript's declaration-serialization limit.
/** Only sources that retain a current-visitor processing message. Other
 * receipts (including cookie-category notices) cannot establish this display. */
export function hasBoundGpcStatusDisplay(response: Pick<ApiV2GpcResponse, "observation" | "comparison">) {
  const observation = response.observation;
  const status = observation?.cmpStatusReadback;
  return Boolean(observation && status && observation.status !== "unavailable" &&
    observation.positiveEvidence?.representativeDocument && observation.sourceSha256 &&
    observation.sourceSha256 === response.comparison.gpcArtifact?.sha256 &&
    observation.scanId && observation.sessionSha256 && observation.documentUrlSha256 &&
    observation.delivery.httpHeaderRetained && observation.delivery.mainNavigatorReadbackRetained &&
    observation.acknowledgment.observed && observation.requests.documentCommittedAtMs !== null &&
    observation.requests.throughMs !== null && status.observedAtMs >= observation.requests.documentCommittedAtMs &&
    status.observedAtMs <= observation.requests.throughMs &&
    (status.source === "visible_cmp_live_status" || status.source === "visible_onetrust_gpc_notification" ||
      status.source === "visible_cookiebot_gpc_notification"));
}

export function describeCaliforniaGpcStatusDisplay(status: ApiV2GpcResponse["californiaStatusDisplay"]) {
  switch (status) {
    case "displayed": return "A visitor-facing GPC processing message was observed.";
    case "undetermined": return "Whether the site displays its GPC processing status could not be determined.";
  }
}

export interface ApiV2GpcResponse extends z.infer<typeof apiV2GpcResponseObjectSchema> {}
export const apiV2GpcResponseSchema: z.ZodType<ApiV2GpcResponse> = apiV2GpcResponseObjectSchema.superRefine((response, context) => {
  if (response.californiaStatusDisplay === "displayed" && !hasBoundGpcStatusDisplay(response)) {
    context.addIssue({ code: "custom", message: "A displayed processing status requires bound visible evidence." });
  }
  if (response.activityComparison?.collectionComparison && !readBoundGpcCollectionComparison(response.activityComparison.collectionComparison, response))
    context.addIssue({ code: "custom", message: "Collection comparison requires bound source pair and agreeing GPC evidence." });
  if (response.cmpStateComparison && !readBoundGpcCmpStateComparison(response.cmpStateComparison, response))
    context.addIssue({ code: "custom", message: "CMP comparison requires bound source pair and agreeing current state." });
  if (response.activityComparison && (response.activityComparison.sourceHashes.baseline !== response.comparison.baselineArtifact?.sha256 ||
    response.activityComparison.sourceHashes.gpc !== response.comparison.gpcArtifact?.sha256)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Activity comparison must retain the same original source pair." });
  }
  if (response.observation && response.contractVersion !== "certscore.gpc-response-assessment.v3")
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Legacy responses cannot acquire a new bounded observation." });
  if (response.contractVersion === "certscore.gpc-response-assessment.v3" && (!response.observation ||
    response.observation.sourceSha256 !== (response.comparison.gpcArtifact?.sha256 ?? null))) context.addIssue({ code: z.ZodIssueCode.custom, message: "GPC v3 requires source-bound observation." });
  if (response.contractVersion === "certscore.gpc-response-assessment.v2" || response.contractVersion === "certscore.gpc-response-assessment.v3") {
    const c = response.comparison;
    const determinate = response.status !== "indeterminate";
    if (!c.delivery || !c.coverage || !c.responseBasis || !c.deltas.webStorage || !c.deltas.advertisingOrMarketingActivity ||
      c.comparable !== determinate ||
      (determinate && (c.delivery.status !== "verified" || c.coverage.status !== "complete" ||
        !c.baselineArtifact || !c.gpcArtifact || c.enabledProof.navigatorGlobalPrivacyControl !== true ||
        c.enabledProof.secGpcHeaderValue !== "1" || c.enabledProof.requestsWithSecGpc < 1)) ||
      (!determinate && c.responseBasis !== "insufficient_evidence")) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "GPC v2 delivery, coverage and outcome must agree." });
    }
    for (const delta of Object.values(c.deltas)) {
      const { baselineOnlyCount: b, gpcOnlyCount: g, sharedCount: s } = delta;
      const samples = [...delta.baselineOnly, ...delta.gpcOnly, ...delta.shared];
      if (b === undefined || g === undefined || s === undefined ||
        delta.baselineCount !== b + s || delta.gpcCount !== g + s || delta.countDelta !== g - b ||
        delta.baselineOnly.length !== Math.min(100, b) || delta.gpcOnly.length !== Math.min(100, g) ||
        delta.shared.length !== Math.min(100, s) || new Set(samples).size !== samples.length ||
        delta.samplesTruncated !== (Math.max(b, g, s) > 100)) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: "GPC v2 deltas require consistent full counts and bounded samples." });
      }
    }
    const reduced = (c.deltas.trackers.baselineOnlyCount ?? 0) > 0 && c.deltas.trackers.gpcOnlyCount === 0;
    if ((determinate && (c.limitationKeys.length > 0 || (c.coverage?.comparedThroughMs ?? 0) < 250 ||
        (response.status === "responsive") !== reduced ||
        c.responseBasis !== (reduced ? "qualified_activity_reduction" : "no_qualified_reduction"))) ||
      response.findingTitle !== (response.status === "no_observable_response" ? "No observable GPC response" : "GPC response")) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "GPC v2 outcome must match its comparison evidence." });
    }
  }
  if (response.contractVersion === "certscore.gpc-response-assessment.v3" && response.californiaPolicy.applied) {
    const o=response.observation;
    const collectionIds = o ? gpcPolicyCollectionEvidenceIds(o) : [];
    const direct=o && o.status !== "unavailable" && o.sourceSha256 && o.sessionSha256 && o.documentUrlSha256 && o.sourceSha256 === response.comparison.gpcArtifact?.sha256 &&
      Boolean(o.scanId) && o.delivery.httpHeaderRetained && o.delivery.mainNavigatorReadbackRetained &&
      (o.positiveEvidence?.representativeDocument || o.status === "complete" && o.delivery.fullContextVerified && o.requests.complete) &&
      (((o.requests.advertisingCollectionCount ?? 0)>0 && collectionIds.length > 0) ||
        (o.semanticProbe === "observed" && o.registration.cmpGpcSignal === "received" &&
          (o.registration.sale === "not_opted_out" || o.registration.sharing === "not_opted_out")));
    if (!direct) context.addIssue({code:"custom",message:"California risk scoring requires verified direct GPC evidence."});
    const recipients = new Set(o?.requests.advertisingCollectionRecipients?.rows
      .filter(row => collectionIds.includes(row.evidenceId)).map(row => row.entityId) ?? []);
    const expected = [15, 25, 32, 37, 40, 43, 45, 47][Math.max(0, Math.min(8, recipients.size) - 1)];
    if (response.californiaPolicy.deductionPoints !== expected) context.addIssue({code:"custom",message:"California GPC weight must match distinct retained recipients."});
  }
  if (response.californiaPolicy.applied !== (response.californiaPolicy.deductionPoints > 0)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "California GPC policy application must match its deduction.",
      path: ["californiaPolicy"],
    });
  }
  if (response.contractVersion !== "certscore.gpc-response-assessment.v3" && response.californiaPolicy.deductionPoints > 15)
    context.addIssue({code:"custom",message:"Recipient increments require a source-bound v3 observation."});
});

export type ApiV2PostAcceptObservation = z.infer<typeof apiV2PostAcceptObservationSchema>;
export type ApiV2PostRefusalObservation = z.infer<typeof apiV2PostRefusalObservationSchema>;
