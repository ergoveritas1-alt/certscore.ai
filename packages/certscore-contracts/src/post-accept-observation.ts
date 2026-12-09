import { cookieScriptReloadPersistenceSchema, validateCookieScriptReloadPersistence } from "./cookiescript-reload-persistence";
import {validateOsanoReceiptEnvelope,validateOsanoReceiptProjection} from "./osano-consent-receipt";
import { postAcceptFormImageDiagnosticsSchema } from "./post-accept-form-snapshots";
import { validateCookieYesLegacyReceiptEnvelope, validateCookieYesLegacyProjectionProof } from "./cookieyes-legacy-consent-state";
import {consentReceiptAvailabilitySchema,summarizeConsentReceiptAvailability} from "./consent-receipt-availability";
import {consentReceiptCaptureSchema,validateConsentReceiptCapture} from './consent-receipt-capture';
import { validateComplianzReceiptEnvelope } from "./complianz-consent-state";
import { cmpPassiveDiagnosticsSchema } from "./cmp-passive-diagnostics";
import { notificationAcknowledgmentSchema, validateNotificationAcknowledgment } from "./notification-acknowledgment";
import { validateOneTrustApplicabilityEnvelope } from "./onetrust-applicability";
import { consentConfirmationDiagnosticsSchema } from "./consent-confirmation-diagnostics";
import { observedActionSourceProofSchema, validateObservedActionSourceProof } from "./observed-action-source-proof";
import { retainedActionTimingSchema, retainActionTiming, validateRetainedActionTiming } from "./retained-action-timing";
import { postAcceptFormSnapshotCaptureSchema, postAcceptFormSnapshotProjectionSchema, postAcceptFormSnapshotDeadline } from "./post-accept-form-snapshots";
import { isPostAcceptFormBootstrapUrl, postAcceptFormCaptureSchema } from "./post-accept-form-capture";
import { terminalConsentDecisionSchema, validateTerminalConsentDecision, registeredTerminalWindow } from "./terminal-consent-decision";
import { assessChoicePathExecution, choiceClickReceiptProjectionSchema, choicePathExecutionSchema,
  verifiedChoiceClickReceiptSchema, validateClickReceiptProjection, registeredObservationCompletionSchema, retainRegisteredObservationCompletion, validateChoicePathExecution } from "./choice-path-execution";
import { z } from "zod";
import { actionStoragePhaseDiagnosticsSchema } from "./action-storage-collection-diagnostics";
import { actionOriginDomStorageObservationSchema, validateOriginDomStorageObservation } from "./action-origin-dom-storage-observation";
import { validateActionStorageName, validateLegacyActionStorageNames } from "./action-storage-name";
import { actionMainDocumentWriteCoverageSchema, afterActionCaptureSchema, validateAfterActionCapture, validateAfterActionProjection } from "./after-action-capture";
import { CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT, validateActionRetentionBudget, actionCaptureCoverageSchema, consentDecisionEvidenceSchema, hasSemanticConsentWitness } from "./consent-action-evidence-policy";
import { runtimeEvidenceGraphSchema, runtimeGraphVerificationDiagnosticSchema, withRuntimeGraphCompatibility, type RuntimeEvidenceGraph } from "./runtime-evidence-graph";
const packetRuntimeGraphSchema: z.ZodType<RuntimeEvidenceGraph> = runtimeEvidenceGraphSchema;
import {
  postRefusalInteractionAuthorizationSchema,
  postRefusalInteractionDiagnosticsSchema,
  projectActionInteractionDiagnostics,
  validatePostClickNavigation,
  postRefusalNetworkRequestSchema,
  postRefusalResolverSchema,
  postRefusalStorageItemSchema,
  postRefusalStorageWriteBaseSchema,
  validateActionCookieClassification,
  postRefusalTcfStateSchema,
} from "./post-refusal-observation";
import { consentActionControlProofSchema } from "./consent-action-control-proof";
import {
  choicePathEvidenceDispositionSchema,
  deriveChoicePathEvidenceDisposition,
} from "./choice-path-evidence-disposition";

export const POST_ACCEPT_DEFAULT_OBSERVATION_WINDOW_MS = 3_000;

export const postAcceptRegistrationStatusSchema = z.enum([
  "confirmed",
  "unconfirmed",
  "not_attempted",
  "unsupported",
  "aborted",
]);

export const postAcceptRegistrationWitnessSchema = z.object({
  witnessType: z.enum([
    "cmp_storage_state",
    "cmp_api_state",
    "tcf_user_action_complete",
    "cmp_cookie_state",
    "canonical_acceptance_state",
    "banner_transition",
  ]),
  observedAtMs: z.number().int().nonnegative(),
  key: z.string().max(160).optional(),
  expectedState: z.string().max(160).optional(),
  observedStateHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  corroboratingOnly: z.boolean().default(false),
});

export const postAcceptRegistrationSchema = z.object({
  status: postAcceptRegistrationStatusSchema,
  acceptanceExercised: z.boolean(),
  actionDispatchedAtMs: z.number().int().nonnegative().optional(),
  acceptanceRegisteredAtMs: z.number().int().nonnegative().optional(),
  reason: z.string().max(240).optional(),
  witnesses: z.array(postAcceptRegistrationWitnessSchema).max(8).default([]),
}).superRefine((registration, context) => {
  if (registration.status === "confirmed") {
    if (!registration.acceptanceExercised) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed acceptance registration must set acceptanceExercised=true.",
        path: ["acceptanceExercised"],
      });
    }
    if (registration.acceptanceRegisteredAtMs === undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed acceptance registration requires acceptanceRegisteredAtMs.",
        path: ["acceptanceRegisteredAtMs"],
      });
    }
    if (registration.actionDispatchedAtMs === undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed acceptance registration requires actionDispatchedAtMs.",
        path: ["actionDispatchedAtMs"],
      });
    }
    if (
      registration.actionDispatchedAtMs !== undefined &&
      registration.acceptanceRegisteredAtMs !== undefined &&
      registration.acceptanceRegisteredAtMs < registration.actionDispatchedAtMs
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Acceptance registration cannot precede the Accept action.",
        path: ["acceptanceRegisteredAtMs"],
      });
    }
    if (!registration.witnesses.some((witness) => !witness.corroboratingOnly)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed acceptance registration requires a non-corroborating witness.",
        path: ["witnesses"],
      });
    }
  } else {
    if (registration.acceptanceExercised) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unconfirmed acceptance registration must set acceptanceExercised=false.",
        path: ["acceptanceExercised"],
      });
    }
    if (!registration.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unconfirmed acceptance registration requires an explicit reason.",
        path: ["reason"],
      });
    }
  }
});

export const postAcceptObservationSchema = z.object({
  observationType: z.enum([
    "post_accept_non_essential_activity",
    "acceptance_signal_contradicts_action",
  ]),
  observedAtMs: z.number().int().nonnegative(),
  vendor: z.string().max(160).optional(),
  hostname: z.string().max(255).optional(),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]).optional(),
  storageName: z.string().max(180).optional(),
  storageIdentityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  requestId: z.string().max(120).optional(),
  msOffsetFromAccept: z.number().int().nonnegative().optional(),
  evidenceKeys: z.array(z.string().max(160)).max(12).default([]),
});

export const postAcceptNetworkRequestSchema = postRefusalNetworkRequestSchema.omit({
  inFlightAtRefusalRegistration: true,
  msOffsetFromRefusal: true,
}).extend({
  inFlightAtAcceptanceRegistration: z.boolean(),
  msOffsetFromAccept: z.number().int().optional(),
});

export const postAcceptStorageWriteSchema = postRefusalStorageWriteBaseSchema.omit({
  msOffsetFromRefusal: true,
}).extend({
  identityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  msOffsetFromAccept: z.number().int().nonnegative(),
}).superRefine((write, context) => {
  validateActionStorageName(write, context);
  validateActionCookieClassification(write, context);
  if (write.identityHash !== undefined && write.storageIdentityHash !== undefined && write.identityHash !== write.storageIdentityHash) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["storageIdentityHash"],
      message: "Retained Accept storage identity fields must agree." });
  }
});

const withdrawalTime = z.number().int().nonnegative();
export const postAcceptWithdrawalSchema = z.object({
  version: z.literal("certscore.post_accept_withdrawal.v1"),
  status: z.enum(["unavailable", "incomplete", "completed"]),
  reason: z.enum(["accept_not_verified", "accept_activity_capture_incomplete", "no_qualifying_accept_activity",
    "exact_target_unavailable", "unsupported_cmp", "accept_readback_missing", "preferences_unavailable",
    "withdrawal_unverified", "document_changed", "lane_deadline", "withdrawal_changed", "capture_truncated"]).optional(),
  cmp: z.enum(["klaro", "onetrust"]).optional(),
  startedAtMs: withdrawalTime.optional(),
  savedAtMs: withdrawalTime.optional(),
  confirmedAtMs: withdrawalTime.optional(),
  endedAtMs: withdrawalTime.optional(),
  windowMs: z.union([z.literal(8000), z.literal(10000)]).optional(),
  terminalDecision: z.enum(["denied", "granted", "mixed"]).optional(),
  unclassifiedJsonRequests: z.number().int().positive().max(24).optional(),
  unclassifiedJsonResources: z.array(z.string().regex(/^[a-z][a-z_-]{0,47}\.json$/i)).max(24).optional(),
  fixtureAnalyticsReadback: z.object({
    accepted: z.object({ cookie: z.literal(true), manager: z.literal(true) }).strict(),
    saved: z.object({ cookie: z.literal(false), manager: z.literal(false) }).strict(),
    terminal: z.object({ cookie: z.boolean().nullable(), manager: z.boolean().nullable() }).strict().optional(),
  }).strict().optional(),
  extensionReason: z.enum(["late_activity", "awaiting_response"]).optional(),
  requests: z.array(z.object({
    resource: z.string().url().max(500),
    purpose: z.enum(["advertising", "analytics", "session_replay"]),
    method: z.string().max(16),
    simulated: z.literal(true).optional(),
    startedAtMs: withdrawalTime,
    httpStatus: z.number().int().min(100).max(599).optional(),
    awaitingResponseAtEnd: z.boolean(),
  }).strict()).max(24),
}).strict().superRefine((value, context) => {
  const { startedAtMs, savedAtMs, confirmedAtMs, endedAtMs, windowMs } = value;
  const valid = startedAtMs !== undefined && savedAtMs !== undefined && confirmedAtMs !== undefined &&
    endedAtMs !== undefined && startedAtMs <= savedAtMs && savedAtMs <= confirmedAtMs && confirmedAtMs <= endedAtMs;
  if ((value.unclassifiedJsonResources?.length ?? 0) > (value.unclassifiedJsonRequests ?? 0) ||
      (value.unclassifiedJsonRequests !== undefined && !valid) || (value.status === "completed" && (!valid || !windowMs || endedAtMs - confirmedAtMs !== windowMs ||
      value.terminalDecision !== "denied" || !value.cmp || value.reason)) ||
      (value.status !== "completed" && !value.reason) ||
      (value.fixtureAnalyticsReadback !== undefined && (!valid || value.cmp !== "klaro" ||
        (value.status === "completed" && (value.fixtureAnalyticsReadback.terminal?.cookie !== false ||
          value.fixtureAnalyticsReadback.terminal.manager !== false)))) ||
      value.requests.some(row => !valid || row.startedAtMs < confirmedAtMs || row.startedAtMs > endedAtMs)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Withdrawal requires a verified, ordered observation window." });
  }
});
export type PostAcceptWithdrawal = z.infer<typeof postAcceptWithdrawalSchema>;

const postAcceptEvidencePacketBaseSchema = z.object({
  withdrawal: postAcceptWithdrawalSchema.optional(),
  notificationAcknowledgment: notificationAcknowledgmentSchema.optional(),
  formImageDiagnostics: postAcceptFormImageDiagnosticsSchema.optional(),
  formSnapshotCapture: postAcceptFormSnapshotCaptureSchema.optional(),
  formCapture: postAcceptFormCaptureSchema.optional(),
  afterActionCapture: afterActionCaptureSchema.optional(),
  runtimeEvidenceGraph: packetRuntimeGraphSchema.optional(),
  runtimeEvidenceGraphDiagnostics: z.array(runtimeGraphVerificationDiagnosticSchema).max(1).optional(),
  artifactVersion: z.enum(["certscore.post_accept_evidence.v1", "certscore.post_accept_evidence.v2"]),
  terminalDecisionEvidence: terminalConsentDecisionSchema.optional(),
  decisionEvidence: consentDecisionEvidenceSchema.optional(),
  captureCoverage: actionCaptureCoverageSchema.optional(),
  observedActionSourceProof: observedActionSourceProofSchema.optional(),
  artifactOnly: z.literal(true),
  productionProjectable: z.boolean(),
  scanId: z.string().min(1).max(160),
  parentScanId: z.string().min(1).max(160).optional(),
  exactTargetSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  targetUrl: z.string().url().max(500),
  normalizedUrl: z.string().url().max(500),
  observationBranch: z.literal("accept_only"),
  phase: z.literal("post_action"),
  consentAction: z.literal("accept"),
  actionControlProof: consentActionControlProofSchema.optional(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  resolver: postRefusalResolverSchema,
  acceptanceRegistration: postAcceptRegistrationSchema,
  consentReceiptCapture: consentReceiptCaptureSchema.optional(),
  cookieScriptReloadPersistence: cookieScriptReloadPersistenceSchema.optional(),
  confirmationDiagnostics: consentConfirmationDiagnosticsSchema.optional(),
  passiveCmpDiagnostics: cmpPassiveDiagnosticsSchema.optional(),
  observationWindowMs: z.number().int().nonnegative(),
  timing: z.object({
    dispatchDelayMs: z.number().int().nonnegative(),
    navigationMs: z.number().int().nonnegative(),
    resolverMs: z.number().int().nonnegative(),
    confirmationMs: z.number().int().nonnegative(),
    observationMs: z.number().int().nonnegative(),
    observationEndedAtMs: z.number().int().nonnegative().optional(),
    observationExitReason: z.enum([
      "window_elapsed",
      "non_essential_request_observed",
      "non_essential_storage_write_observed",
      "acceptance_signal_contradiction_observed",
    ]).optional(),
    totalMs: z.number().int().nonnegative(),
    readyAtMs: z.number().int().nonnegative(),
  }),
  network: z.object({
    requests: z.array(postAcceptNetworkRequestSchema).max(CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT),
    postAcceptNonEssentialRequests: z.array(postAcceptNetworkRequestSchema).max(24),
    activeRequestIdsAtAcceptanceRegistration: z.array(z.string().max(120)).max(48),
  }),
  storage: z.object({
    collectionDiagnostics: actionStoragePhaseDiagnosticsSchema.optional(),
    mainDocumentWriteCoverage: actionMainDocumentWriteCoverageSchema.optional(),
    originDomStorageObservation: actionOriginDomStorageObservationSchema.optional(),
    preActionCapturedAtMs: z.number().int().nonnegative().optional(),
    postActionCapturedAtMs: z.number().int().nonnegative().optional(),
    preAction: z.array(postRefusalStorageItemSchema).max(96),
    postAction: z.array(postRefusalStorageItemSchema).max(96),
    writesAfterAccept: z.array(postAcceptStorageWriteSchema).max(48),
    itemsCreatedOrChangedAfterAccept: z.array(postRefusalStorageItemSchema).max(24),
  }),
  tcf: z.object({
    postAcceptState: postRefusalTcfStateSchema.optional(),
  }).optional(),
  interactionDiagnostics: postRefusalInteractionDiagnosticsSchema.optional(),
  observations: z.array(postAcceptObservationSchema).max(32),
  cancellation: z.object({
    requested: z.boolean(),
    observedAtMs: z.number().int().nonnegative().optional(),
    outcome: z.enum(["not_requested", "aborted_before_action", "too_late_action_dispatched"]),
  }),
  limitations: z.array(z.string().max(240)).max(24).default([]),
}).superRefine((packet, context) => {
  validateCookieScriptReloadPersistence(packet.cookieScriptReloadPersistence, packet, packet.acceptanceRegistration.actionDispatchedAtMs, context);
  validateActionRetentionBudget({action:"accept",coverage:packet.captureCoverage,requestCount:packet.network.requests.length,fullInventory:true,capture:packet.afterActionCapture},context);
  if (packet.timing.observationEndedAtMs !== undefined && (
    packet.timing.observationEndedAtMs > packet.timing.readyAtMs ||
    packet.timing.observationEndedAtMs < (packet.acceptanceRegistration.acceptanceRegisteredAtMs ?? packet.acceptanceRegistration.actionDispatchedAtMs ?? 0)
  )) context.addIssue({code:z.ZodIssueCode.custom,path:["timing","observationEndedAtMs"],message:"Observation end must retain the action and result clock binding."});
  const images = packet.formSnapshotCapture;
  if (images) {
    if (images.contractVersion === "certscore.post_accept_form_snapshots.v8" && (
      packet.formCapture?.version !== "post_accept_form_capture.v4" ||
      images.followup.triggerRequestId !== packet.formCapture.followup?.triggerRequestId ||
      images.followup.originalWindowEndedAtMs !== packet.formCapture.followup?.originalWindowEndedAtMs ||
      images.followup.workerDeadlineAtMs !== packet.formCapture.followup?.workerDeadlineAtMs ||
      images.followup.captureDeadlineAtMs !== packet.formCapture.window?.endedAtMs)) {
      context.addIssue({code:z.ZodIssueCode.custom,path:["formSnapshotCapture"],message:"Image and structured capture must share the proven form lifecycle"});
    }
    const afterClick = images.contractVersion === "certscore.post_accept_form_snapshots.v7";
    const imageCaptureDeadlineAtMs = postAcceptFormSnapshotDeadline(images, packet.observationWindowMs);
    const invalidPhaseBinding = afterClick
      ? !packet.afterActionCapture || packet.afterActionCapture.activationStatus !== "completed" ||
        images.actionDispatchedAtMs !== packet.afterActionCapture.actionDispatchedAtMs ||
        images.captureDeadlineAtMs > images.actionDispatchedAtMs + packet.observationWindowMs ||
        images.capturedAtMs > packet.afterActionCapture.captureEndedAtMs ||
        packet.interactionDiagnostics?.navigation.documentCommitted !== true ||
        packet.interactionDiagnostics?.navigation.finalUrlAuthorized !== true
      : packet.acceptanceRegistration.status !== "confirmed" || !packet.acceptanceRegistration.acceptanceExercised ||
        images.acceptanceRegisteredAtMs !== packet.acceptanceRegistration.acceptanceRegisteredAtMs ||
        (images.contractVersion !== "certscore.post_accept_form_snapshots.v1" && images.contractVersion !== "certscore.post_accept_form_snapshots.v8" &&
          images.lateForm.baseCaptureDeadlineAtMs > images.acceptanceRegisteredAtMs + packet.observationWindowMs);
    if (invalidPhaseBinding ||
      images.exactTargetSha256 !== packet.actionControlProof?.authorizedTargetSha256 || images.exactTargetSha256 !== packet.exactTargetSha256 ||
      images.actionDispatchedAtMs !== packet.acceptanceRegistration.actionDispatchedAtMs ||
      images.capturedAtMs > imageCaptureDeadlineAtMs || images.capturedAtMs > packet.timing.readyAtMs ||
      ((images.contractVersion === "certscore.post_accept_form_snapshots.v5" || (images.contractVersion === "certscore.post_accept_form_snapshots.v6" || images.contractVersion === "certscore.post_accept_form_snapshots.v8")) &&
        images.postCaptureInventory.capturedAtMs > packet.timing.readyAtMs) ||
      ((images.contractVersion === "certscore.post_accept_form_snapshots.v6" || images.contractVersion === "certscore.post_accept_form_snapshots.v8") && images.postCaptureSnapshots.capturedAtMs > packet.timing.readyAtMs) ||
      packet.interactionDiagnostics?.click.outcome !== "completed") context.addIssue({code:z.ZodIssueCode.custom,path:["formSnapshotCapture"],message:"Form snapshots require verified same-target completed Accept and their original capture clock"});
  }
  if (packet.formCapture?.followup && !packet.network.requests.some(request =>
    request.requestId === packet.formCapture!.followup!.triggerRequestId &&
    isPostAcceptFormBootstrapUrl(request.sanitizedUrl) &&
    request.startedAtMs >= packet.formCapture!.actionDispatchedAtMs &&
    request.startedAtMs <= packet.formCapture!.followup!.originalWindowEndedAtMs)) {
    context.addIssue({code:z.ZodIssueCode.custom,path:["formCapture"],message:"Form follow-up requires a retained in-window bootstrap request"});
  }
  if (packet.formCapture && (packet.formCapture.exactTargetSha256 !== packet.actionControlProof?.authorizedTargetSha256 ||
    packet.formCapture.exactTargetSha256 !== packet.exactTargetSha256 ||
    packet.interactionDiagnostics?.navigation.documentCommitted !== true ||
    packet.interactionDiagnostics?.navigation.finalUrlAuthorized !== true ||
    packet.formCapture.actionDispatchedAtMs !== packet.acceptanceRegistration.actionDispatchedAtMs ||
    packet.interactionDiagnostics?.click.outcome !== "completed" ||
    (packet.formCapture.version !== "post_accept_form_capture.v1" &&
      (packet.formCapture.window!.startedAtMs !== (packet.acceptanceRegistration.status === "confirmed"
        ? packet.acceptanceRegistration.acceptanceRegisteredAtMs : packet.formCapture.actionDispatchedAtMs) ||
      (packet.formCapture.version === "post_accept_form_capture.v4"
        ? packet.acceptanceRegistration.status !== "confirmed" || packet.formCapture.followup!.originalWindowEndedAtMs !== packet.formCapture.window!.startedAtMs + packet.observationWindowMs
        : packet.formCapture.window!.endedAtMs > packet.formCapture.window!.startedAtMs + packet.observationWindowMs))) ||
    packet.formCapture.frames.some(frame => frame.capturedAtMs > packet.timing.readyAtMs || frame.capturedAtMs >
      (packet.formCapture!.version !== "post_accept_form_capture.v1" ? packet.formCapture!.window!.endedAtMs
        : packet.formCapture!.actionDispatchedAtMs + packet.observationWindowMs)))) {
    context.addIssue({code: z.ZodIssueCode.custom, path:["formCapture"], message:"Form capture requires the same completed authorized action and bounded timestamps"});
  }
  if (packet.notificationAcknowledgment && packet.artifactVersion !== "certscore.post_accept_evidence.v2") context.addIssue({code:z.ZodIssueCode.custom,
    path:["notificationAcknowledgment"],message:"Historical Accept packets cannot acquire notification-acknowledgment semantics."});
  validateNotificationAcknowledgment(packet.notificationAcknowledgment, {
    proof:packet.actionControlProof,clickOutcome:packet.interactionDiagnostics?.click.outcome,
    registrationStatus:packet.acceptanceRegistration.status,decision:packet.decisionEvidence,
    terminalDecision:packet.terminalDecisionEvidence,cancelled:packet.cancellation.requested,
    capture:packet.afterActionCapture,storage:packet.storage.postAction,
  },context);
  const terminalWindow = packet.terminalDecisionEvidence?.policyVersion === "bounded_registered_terminal_consent_decision.v1" &&
    packet.acceptanceRegistration.status === "confirmed" && packet.interactionDiagnostics?.click.outcome === "completed" &&
    packet.productionProjectable && !packet.cancellation.requested && packet.captureCoverage?.requestsDroppedAfterAction === 0 &&
    packet.timing.observationExitReason === "window_elapsed" && packet.timing.observationMs >= packet.observationWindowMs &&
    packet.acceptanceRegistration.actionDispatchedAtMs !== undefined && packet.acceptanceRegistration.acceptanceRegisteredAtMs !== undefined &&
    packet.timing.observationEndedAtMs !== undefined && packet.timing.observationEndedAtMs <= packet.timing.readyAtMs &&
    packet.storage.postActionCapturedAtMs !== undefined &&
    packet.storage.postActionCapturedAtMs >= packet.acceptanceRegistration.acceptanceRegisteredAtMs + packet.observationWindowMs &&
    packet.storage.collectionDiagnostics?.postAction &&
    (["cookies", "localStorage", "sessionStorage"] as const).every(channel =>
      packet.storage.collectionDiagnostics!.postAction![channel].status !== "failed")
    ? { action: "accept" as const, dispatchedAtMs: packet.acceptanceRegistration.actionDispatchedAtMs,
      startedAtMs: packet.acceptanceRegistration.acceptanceRegisteredAtMs, requiredWindowMs: packet.observationWindowMs,
      endedAtMs: packet.timing.observationEndedAtMs }
    : undefined;
  validateTerminalConsentDecision(packet.terminalDecisionEvidence, packet.afterActionCapture, packet.actionControlProof, "accept", context, terminalWindow);
  validateConsentReceiptCapture(packet.consentReceiptCapture,{artifactVersion:packet.artifactVersion,scanId:packet.scanId,action:'accept',
    targetSha256:packet.actionControlProof?.authorizedTargetSha256,frameIdentitySha256:packet.actionControlProof?.frameIdentitySha256,
    dispatchedAtMs:packet.acceptanceRegistration.actionDispatchedAtMs,readyAtMs:packet.timing.readyAtMs,completedAt:packet.completedAt,
    clickOutcome:packet.interactionDiagnostics?.click.outcome},context);
  validatePostClickNavigation(packet.interactionDiagnostics?.postClickNavigation, {
    targetSha256: packet.actionControlProof?.authorizedTargetSha256,
    exactTargetSha256: packet.exactTargetSha256,
    frameIdentitySha256: packet.actionControlProof?.frameIdentitySha256,
    dispatchAtMs: packet.acceptanceRegistration.actionDispatchedAtMs, readyAtMs: packet.timing.readyAtMs,
  }, context);
  validateOriginDomStorageObservation(packet.storage.originDomStorageObservation, packet.startedAt, packet.completedAt, context);
  for (const evidence of [packet.decisionEvidence, packet.terminalDecisionEvidence?.evidence]) {
    validateComplianzReceiptEnvelope(evidence?.complianzReceiptEvidence, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.acceptanceRegistration.actionDispatchedAtMs,
      observedAtMs:evidence?.observedAtMs,
      cmpId:packet.actionControlProof?.cmpId,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
    validateCookieYesLegacyReceiptEnvelope(evidence?.cookieYesLegacyReceiptEvidence, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.acceptanceRegistration.actionDispatchedAtMs,
      observedAtMs:evidence?.observedAtMs,
      cmpId:packet.actionControlProof?.cmpId,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
    validateOsanoReceiptEnvelope(evidence?.osanoReceiptEvidence, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.acceptanceRegistration.actionDispatchedAtMs,
      observedAtMs:evidence?.observedAtMs,
      cmpId:packet.actionControlProof?.cmpId,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
    validateOneTrustApplicabilityEnvelope(evidence?.oneTrustGroupEvidence?.applicability, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.acceptanceRegistration.actionDispatchedAtMs,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
  }
  const writeCoverage = packet.storage.mainDocumentWriteCoverage;
  validateObservedActionSourceProof(packet.observedActionSourceProof, context, {
    scanId: packet.scanId, navigationAuthorized: packet.interactionDiagnostics?.navigation.documentCommitted === true && packet.interactionDiagnostics.navigation.finalUrlAuthorized === true,
    targetSha256: packet.actionControlProof?.authorizedTargetSha256,
    dispatchedAtMs: packet.acceptanceRegistration.actionDispatchedAtMs, registeredAtMs: packet.acceptanceRegistration.acceptanceRegisteredAtMs,
    endedAtMs: packet.timing.observationEndedAtMs, scanStartedAtMs: Date.parse(packet.startedAt),
    configuredWindowMs: packet.observationWindowMs, exitReason: packet.timing.observationExitReason,
    confirmed: packet.acceptanceRegistration.status === "confirmed", decisionConfirmed: packet.decisionEvidence?.basis === "verified_state" && packet.decisionEvidence.decision === "granted",
    clickCompleted: packet.interactionDiagnostics?.click.outcome === "completed",
    writeCoverage, retention: packet.captureCoverage?.postActionRetention, requests: packet.network.requests,
  });
  if (writeCoverage && (writeCoverage.retainedEligibleCount !== packet.storage.writesAfterAccept.filter(write => write.nonEssential && write.evidenceSource === "instrumented_write").length ||
    (writeCoverage.windowCompleted && packet.timing.observationExitReason !== "window_elapsed") ||
    packet.acceptanceRegistration.status !== "confirmed" ||
    (packet.actionControlProof?.authorizedTargetSha256 !== undefined && writeCoverage.targetUrlSha256 !== packet.actionControlProof.authorizedTargetSha256) ||
    packet.acceptanceRegistration.acceptanceRegisteredAtMs === undefined || packet.timing.observationEndedAtMs === undefined ||
    Math.abs((writeCoverage.windowEndedAtMs - writeCoverage.windowStartedAtMs) -
      (packet.timing.observationEndedAtMs - (packet.acceptanceRegistration.acceptanceRegisteredAtMs ?? 0))) > 1)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["storage", "mainDocumentWriteCoverage"],
      message: "Write coverage must preserve the confirmed authorized action and original observation clock." });
  }
  validateLegacyActionStorageNames(packet, context);
  validateAfterActionCapture(packet.afterActionCapture, context, {
    action: "accept", dispatchedAtMs: packet.acceptanceRegistration.actionDispatchedAtMs,
    proof: packet.actionControlProof, clickOutcome: packet.interactionDiagnostics?.click.outcome,
    navigationAuthorized: packet.interactionDiagnostics?.navigation.documentCommitted === true &&
      packet.interactionDiagnostics.navigation.finalUrlAuthorized === true,
    requests: packet.network.requests, requestsDropped: packet.captureCoverage?.requestsDroppedAfterAction,
    postActionCapturedAtMs: packet.storage.postActionCapturedAtMs,
    requestedWindowMs: packet.observationWindowMs, readyAtMs: packet.timing.readyAtMs,
  });
  if (packet.artifactVersion === "certscore.post_accept_evidence.v2") {
    const evidence = packet.decisionEvidence;
    const registration = packet.acceptanceRegistration;
    if (!evidence || !packet.captureCoverage || (registration.status === "confirmed" && (
      evidence.decision !== "granted" || evidence.basis !== "verified_state" ||
      evidence.observedAtMs !== registration.acceptanceRegisteredAtMs || !evidence.timestampBasis ||
      !registration.witnesses.some((witness) => hasSemanticConsentWitness([witness]) &&
        witness.observedStateHash === evidence.observedStateSha256 && witness.observedAtMs === evidence.observedAtMs)
    ))) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["decisionEvidence"],
        message: "V2 Accept evidence requires an independently verified, timestamp-bound granted decision and capture coverage." });
    }
    if (packet.productionProjectable && (packet.captureCoverage?.requestsDroppedAfterAction ?? 0) > 0) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["productionProjectable"], message: "Truncated post-action capture cannot be production-projectable." });
    }
  }
  const acceptedAtMs = packet.acceptanceRegistration.acceptanceRegisteredAtMs;
  const confirmed = packet.acceptanceRegistration.status === "confirmed" &&
    packet.acceptanceRegistration.acceptanceExercised &&
    acceptedAtMs !== undefined;
  if (packet.withdrawal?.startedAtMs !== undefined &&
      (!confirmed || packet.interactionDiagnostics?.click.outcome !== "completed" ||
        packet.afterActionCapture?.activationStatus !== "completed" ||
        packet.withdrawal.startedAtMs < Date.parse(packet.completedAt))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["withdrawal"],
      message: "Withdrawal requires a completed, verified Accept visit." });
  }
  if (Date.parse(packet.completedAt) < Date.parse(packet.startedAt)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-Accept packet completion cannot precede its start.",
      path: ["completedAt"],
    });
  }
  if (packet.productionProjectable && !confirmed) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Only semantically confirmed Accept evidence may be production-projectable.",
      path: ["productionProjectable"],
    });
  }
  if (packet.actionControlProof && packet.actionControlProof.action !== "accept") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-Accept evidence may retain only an Accept control proof.",
      path: ["actionControlProof", "action"],
    });
  }
  if (
    packet.productionProjectable &&
    packet.limitations.some((limitation) =>
      limitation === "observation_window_aborted_after_confirmed_acceptance" ||
      limitation.startsWith("observer_result_budget_exhausted")
    )
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Truncated Post-Accept observation coverage cannot be production-projectable.",
      path: ["productionProjectable"],
    });
  }
  if (packet.observations.length > 0 && !confirmed) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-Accept observations require semantically confirmed acceptance.",
      path: ["observations"],
    });
  }
  if (!confirmed && (packet.network.postAcceptNonEssentialRequests.length > 0 || packet.storage.writesAfterAccept.length > 0)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["acceptanceRegistration"],
      message: "Post-Accept activity requires confirmed acceptance registration." });
  }
  const retainedRequests = new Map(packet.network.requests.map(request => [request.requestId, request]));
  if (retainedRequests.size !== packet.network.requests.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["network", "requests"],
      message: "Retained post-Accept request IDs must be unique." });
  }
  for (const request of packet.network.postAcceptNonEssentialRequests) {
    if (
      !request.nonEssential ||
      request.inFlightAtAcceptanceRegistration ||
      request.msOffsetFromAccept === undefined ||
      request.msOffsetFromAccept < 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Post-Accept requests must be direct, non-essential, and anchored after acceptance.",
        path: ["network", "postAcceptNonEssentialRequests"],
      });
      break;
    }
    const retained = retainedRequests.get(request.requestId);
    if (!retained || JSON.stringify(retained) !== JSON.stringify(request)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["network", "postAcceptNonEssentialRequests"],
        message: "Post-Accept request evidence must exactly reference a retained request row." });
      break;
    }
    if (acceptedAtMs === undefined || request.startedAtMs < acceptedAtMs ||
        request.msOffsetFromAccept !== request.startedAtMs - acceptedAtMs) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["network", "postAcceptNonEssentialRequests"],
        message: "Post-Accept request timing must be anchored to acceptance registration." });
      break;
    }
  }
  if (packet.storage.writesAfterAccept.some(write => !write.nonEssential || acceptedAtMs === undefined ||
      write.observedAtMs < acceptedAtMs || write.msOffsetFromAccept !== write.observedAtMs - acceptedAtMs)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-Accept storage writes must be non-essential and acceptance-anchored.",
      path: ["storage", "writesAfterAccept"],
    });
  }
  for (const observation of packet.observations) {
    if (acceptedAtMs === undefined || observation.observedAtMs < acceptedAtMs ||
        (observation.msOffsetFromAccept !== undefined && observation.msOffsetFromAccept !== observation.observedAtMs - acceptedAtMs)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["observations"],
        message: "Post-Accept observations must be anchored to acceptance registration." });
    }
    if (observation.observationType !== "post_accept_non_essential_activity") continue;
    const requestMatch = observation.requestId !== undefined && observation.storageName === undefined &&
      observation.storageType === undefined && observation.storageIdentityHash === undefined &&
      packet.network.postAcceptNonEssentialRequests.some(request => request.requestId === observation.requestId &&
        request.startedAtMs === observation.observedAtMs &&
        (observation.hostname === undefined || request.hostname === observation.hostname) &&
        (observation.vendor === undefined || request.vendor === observation.vendor));
    const writeMatch = observation.requestId === undefined && observation.storageName !== undefined &&
      observation.storageType !== undefined && packet.storage.writesAfterAccept.some(write =>
        write.name === observation.storageName && write.storageType === observation.storageType &&
        write.hostname === observation.hostname && write.observedAtMs === observation.observedAtMs &&
        (observation.storageIdentityHash === undefined || (write.identityHash ?? write.storageIdentityHash) === observation.storageIdentityHash) &&
        (observation.vendor === undefined || write.vendor === observation.vendor));
    if (!requestMatch && !writeMatch) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["observations"],
        message: "Post-Accept activity observations must reference retained request or storage-write evidence." });
    }
  }
});

export const postAcceptEvidencePacketSchema = withRuntimeGraphCompatibility(postAcceptEvidencePacketBaseSchema, "post_accept");

export const postAcceptLaneOutcomeSchema = z.object({
  contractVersion: z.literal("certscore.post_accept_lane_outcome.v1"),
  verifiedClickReceipt: verifiedChoiceClickReceiptSchema.optional(),
  completedAt: z.string().datetime(),
  evidenceJoined: z.boolean(),
  maxTailWaitMs: z.number().int().min(0).max(30_000),
  status: z.enum(["joined", "not_applicable", "timed_out", "failed"]),
  limitationCode: z.enum([
    "accept_control_not_observed",
    "accept_path_timeout",
    "accept_path_worker_failed",
    "accept_path_incomplete_at_passive_barrier",
  ]).optional(),
}).superRefine((outcome, context) => {
  if (outcome.verifiedClickReceipt && (outcome.verifiedClickReceipt.action !== "accept" ||
      (outcome.status !== "timed_out" && outcome.status !== "failed") ||
      outcome.verifiedClickReceipt.completedAtMs > Date.parse(outcome.completedAt))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["verifiedClickReceipt"],
      message: "A verified click receipt must match its incomplete lane." });
  }
  if (outcome.status === "joined" && (!outcome.evidenceJoined || outcome.limitationCode)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A joined Accept Path outcome must retain evidence without a coverage limitation.",
      path: ["evidenceJoined"],
    });
  }
  if (outcome.status !== "joined" && (outcome.evidenceJoined || !outcome.limitationCode)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A limited Accept Path outcome must retain a limitation and cannot claim joined evidence.",
      path: ["limitationCode"],
    });
  }
  if (
    (outcome.status === "not_applicable") !==
    (outcome.limitationCode === "accept_control_not_observed")
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Accept-control absence is valid only for a non-applicable Accept Path outcome.",
      path: ["limitationCode"],
    });
  }
});

const postAcceptConfirmationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("cmp_cookie_changed"),
    cookieName: z.string().min(1).max(160),
  }),
  z.object({
    kind: z.literal("cmp_cookie_names_changed"),
    cookieNames: z.array(z.string().min(1).max(160)).min(1).max(8),
  }),
  z.object({
    kind: z.literal("cmp_api_consent_state_changed"),
    provider: z.enum(["termly", "transcend", "borlabs", "osano", "hubspot", "drupal_eu_cookie", "didomi"]),
  }),
  z.object({
    kind: z.literal("local_storage_equals"),
    key: z.string().min(1).max(160),
    expectedValue: z.string().max(240),
  }),
  z.object({
    kind: z.literal("tcf_purposes_granted_or_cmp_cookie_changed"),
    purposeIds: z.array(z.number().int().min(1).max(24)).min(1).max(24),
    cookieName: z.string().min(1).max(160),
  }),
  z.object({
    kind: z.literal("tcf_purposes_granted_or_cmp_storage_keys_changed"),
    purposeIds: z.array(z.number().int().min(1).max(24)).min(1).max(24),
    storageType: z.enum(["local_storage", "session_storage"]),
    keys: z.array(z.string().min(1).max(160)).min(1).max(8),
  }),
  z.object({
    kind: z.literal("cmp_cookie_values_equal"),
    cookies: z.array(z.object({
      expectedValue: z.string().max(240),
      name: z.string().min(1).max(160),
      path: z.string().startsWith("/").max(240),
    })).min(1).max(12),
  }),
]);

const postAcceptResolverConfigSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("canonical_cmp_registry"),
    recipeSetId: z.enum([
      "canonical-consent-control-accept-v6",
      "canonical-consent-control-accept-v2",
      "canonical-consent-control-accept-v3",
    ]),
  }),
  z.object({
    kind: z.literal("named_cmp"),
    cmpCanonicalName: z.string().min(1).max(120),
    confirmation: postAcceptConfirmationSchema,
  }),
]);

export const postAcceptLambdaDispatchConfigSchema = z.object({
  enabled: z.literal(true),
  rolloutMode: z.enum(["owned_canary", "all_eligible"]).default("owned_canary"),
  dispatchDelayMs: z.number().int().min(0).max(10_000).default(1_000),
  observationWindowMs: z.number().int().min(0).max(30_000)
    .default(POST_ACCEPT_DEFAULT_OBSERVATION_WINDOW_MS),
  confirmationTimeoutMs: z.number().int().min(50).max(5_000).default(2_000),
  actionSearchTimeoutMs: z.number().int().min(0).max(15_000).default(14_000),
  resolver: postAcceptResolverConfigSchema,
  interactionAuthorization: postRefusalInteractionAuthorizationSchema,
}).superRefine((config, context) => {
  if (
    (config.interactionAuthorization.kind === "scan_target" ||
      config.interactionAuthorization.kind === "scan_target_resolution") &&
    config.rolloutMode !== "all_eligible"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Ordinary exact-target authorization requires all_eligible Accept rollout mode.",
      path: ["rolloutMode"],
    });
  }
});

export const POST_ACCEPT_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION =
  "certscore.v2.lambda-post-accept-evidence-descriptor.v1" as const;

export const postAcceptLambdaEvidenceDescriptorSchema = z.object({
  artifactOnly: z.literal(true),
  contractVersion: z.literal(POST_ACCEPT_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION),
  generatedAt: z.string().datetime(),
  descriptorKind: z.literal("post_accept_evidence_descriptor"),
  packetMetadata: z.object({
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    sizeBytes: z.number().int().positive(),
  }),
  packetPointer: z.string().startsWith("s3://").max(1_024),
  parentDispatchSha256: z.string().regex(/^[a-f0-9]{64}$/),
  parentScanId: z.string().min(1).max(160),
  processor: z.literal("local-certscore-v2-dag-parallel-v1"),
  productionFindingIntegration: z.boolean(),
  acceptanceExercised: z.boolean(),
  observationCount: z.number().int().nonnegative(),
  scanId: z.string().min(1).max(160),
  status: z.enum([
    "confirmed_observation",
    "confirmed_clean",
    "unconfirmed",
    "not_attempted",
    "unsupported",
    "aborted",
  ]),
  targetEnvironment: z.enum(["local", "production"]),
});

export const POST_ACCEPT_REPORT_PROJECTION_VERSION =
  "certscore.post_accept_report_projection.v1" as const;

const postAcceptReportActivityRowSchema = z.object({
  choiceRequestRole: postRefusalNetworkRequestSchema.shape.choiceRequestRole,
  method: postRefusalNetworkRequestSchema.shape.method,
  activityType: z.enum(["network_request", "storage_write"]),
  category: postRefusalNetworkRequestSchema.shape.purpose,
  consentState: z.literal("post_accept"),
  hostname: z.string().max(255).optional(),
  msAfterAccept: z.number().int().nonnegative(),
  nonEssential: z.literal(true),
  requestId: z.string().max(120).optional(),
  storageName: z.string().max(180).optional(),
  storageIdentityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]).optional(),
  url: z.string().max(500).optional(),
  vendor: z.string().max(160).optional(),
});

export const postAcceptReportProjectionSchema = z.object({
  receiptAvailability: consentReceiptAvailabilitySchema.optional(),
  confirmationDiagnostics: consentConfirmationDiagnosticsSchema.optional(),
  passiveCmpDiagnostics: cmpPassiveDiagnosticsSchema.optional(),
  notificationAcknowledgment: notificationAcknowledgmentSchema.optional(),
  retainedActionTiming: retainedActionTimingSchema.optional(),
  formImageDiagnostics: postAcceptFormImageDiagnosticsSchema.optional(),
  formSnapshotCapture: postAcceptFormSnapshotProjectionSchema.optional(),
  storageCollectionDiagnostics: actionStoragePhaseDiagnosticsSchema.optional(),
  execution: choicePathExecutionSchema.optional(),
  verifiedClickReceipt: choiceClickReceiptProjectionSchema.optional(),
  registeredObservationCompletion: registeredObservationCompletionSchema.optional(),
  resolver: postRefusalResolverSchema.optional(),
  resolverDurationMs: z.number().int().nonnegative().optional(),
  interactionDiagnostics: postRefusalInteractionDiagnosticsSchema.optional(),
  formCapture: postAcceptFormCaptureSchema.optional(),
  afterActionCapture: afterActionCaptureSchema.optional(),
  afterActionRequests: z.array(postRefusalNetworkRequestSchema.omit({ inFlightAtRefusalRegistration: true, msOffsetFromRefusal: true })).max(CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT).optional(),
  afterActionStorage: z.array(postRefusalStorageItemSchema).max(96).optional(),
  terminalDecisionEvidence: terminalConsentDecisionSchema.optional(),
  decisionEvidence: consentDecisionEvidenceSchema.optional(),
  captureCoverage: actionCaptureCoverageSchema.optional(),
  contractVersion: z.literal(POST_ACCEPT_REPORT_PROJECTION_VERSION),
  completedAt: z.string().datetime(),
  actionControlProof: consentActionControlProofSchema.optional(),
  evidenceDisposition: choicePathEvidenceDispositionSchema.shape.disposition,
  indeterminateReason: choicePathEvidenceDispositionSchema.shape.reasonCode,
  contradictionObserved: z.boolean(),
  limitations: z.array(z.string().max(240)).max(24).default([]),
  observationCount: z.number().int().nonnegative(),
  observationWindowMs: z.number().int().nonnegative(),
  packetSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  postAcceptActivity: z.array(postAcceptReportActivityRowSchema).max(48),
  productionProjectable: z.boolean(),
  acceptanceExercised: z.boolean(),
  acceptanceRegisteredAtMs: z.number().int().nonnegative().optional(),
  registrationStatus: postAcceptRegistrationStatusSchema,
  resolverMethod: postRefusalResolverSchema.shape.method.or(z.literal("verified_click_receipt")),
  status: z.enum([
    "confirmed_observation",
    "confirmed_clean",
    "unconfirmed",
    "not_attempted",
    "unsupported",
    "aborted",
  ]),
}).superRefine((projection, context) => {
  validateClickReceiptProjection(projection, "accept", context);
  if (projection.verifiedClickReceipt && (projection.postAcceptActivity.length || projection.formCapture || projection.formSnapshotCapture || projection.formImageDiagnostics ||
      projection.afterActionRequests || projection.afterActionStorage || projection.receiptAvailability ||
      projection.notificationAcknowledgment || projection.resolver || projection.resolverDurationMs !== undefined || projection.retainedActionTiming ||
      projection.storageCollectionDiagnostics || projection.confirmationDiagnostics || projection.passiveCmpDiagnostics)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["verifiedClickReceipt"],
      message: "An execution-only receipt cannot carry post-click evidence." });
  }
  validateActionRetentionBudget({action:"accept",coverage:projection.captureCoverage,requestCount:projection.afterActionRequests?.length ?? 0,capture:projection.afterActionCapture},context);
  if (projection.receiptAvailability && (projection.receiptAvailability.action !== "accept" ||
    projection.receiptAvailability.sourcePacketSha256 !== projection.packetSha256)) {
    context.addIssue({code: z.ZodIssueCode.custom, path: ["receiptAvailability"], message: "Receipt availability must bind to this action and source packet."});
  }
  const images = projection.formSnapshotCapture;
  if (images) {
    if (images.contractVersion === "certscore.post_accept_form_snapshots.v8" && (
      projection.formCapture?.version !== "post_accept_form_capture.v4" ||
      images.followup.triggerRequestId !== projection.formCapture.followup?.triggerRequestId ||
      images.followup.originalWindowEndedAtMs !== projection.formCapture.followup?.originalWindowEndedAtMs ||
      images.followup.workerDeadlineAtMs !== projection.formCapture.followup?.workerDeadlineAtMs ||
      images.followup.captureDeadlineAtMs !== projection.formCapture.window?.endedAtMs)) {
      context.addIssue({code:z.ZodIssueCode.custom,path:["formSnapshotCapture"],message:"Image and structured capture must share the proven form lifecycle"});
    }
    const afterClick = images.contractVersion === "certscore.post_accept_form_snapshots.v7";
    const invalidPhaseBinding = afterClick
      ? !projection.afterActionCapture || projection.afterActionCapture.activationStatus !== "completed" ||
        images.actionDispatchedAtMs !== projection.afterActionCapture.actionDispatchedAtMs ||
        images.captureDeadlineAtMs > images.actionDispatchedAtMs + projection.observationWindowMs ||
        images.capturedAtMs > projection.afterActionCapture.captureEndedAtMs ||
        projection.interactionDiagnostics?.navigation.documentCommitted !== true ||
        projection.interactionDiagnostics?.navigation.finalUrlAuthorized !== true
      : !projection.acceptanceExercised || projection.registrationStatus !== "confirmed" ||
        images.acceptanceRegisteredAtMs !== projection.acceptanceRegisteredAtMs ||
        (images.contractVersion !== "certscore.post_accept_form_snapshots.v1" && images.contractVersion !== "certscore.post_accept_form_snapshots.v8" &&
          images.lateForm.baseCaptureDeadlineAtMs > images.acceptanceRegisteredAtMs + projection.observationWindowMs);
    if (!projection.packetSha256 || invalidPhaseBinding ||
      images.exactTargetSha256 !== projection.actionControlProof?.authorizedTargetSha256 ||
      projection.interactionDiagnostics?.click.outcome !== "completed" ||
      images.capturedAtMs > postAcceptFormSnapshotDeadline(images, projection.observationWindowMs)) context.addIssue({code:z.ZodIssueCode.custom,path:["formSnapshotCapture"],message:"Form image projection requires verified action packet provenance and capture clock"});
  }
  if (projection.registeredObservationCompletion && (
    projection.registeredObservationCompletion.action !== "accept" ||
    projection.registeredObservationCompletion.startedAtMs !== projection.acceptanceRegisteredAtMs ||
    projection.registeredObservationCompletion.requiredWindowMs !== projection.observationWindowMs ||
    projection.registrationStatus !== "confirmed" || !projection.acceptanceExercised ||
    (projection.registeredObservationCompletion.termination === "evidence_satisfied" && projection.observationCount === 0)
  )) context.addIssue({ code: z.ZodIssueCode.custom, path: ["registeredObservationCompletion"], message: "Registered completion must retain its action, registration and observation binding." });
  if (projection.formCapture && (!projection.packetSha256 ||
    projection.formCapture.exactTargetSha256 !== projection.actionControlProof?.authorizedTargetSha256 ||
    projection.interactionDiagnostics?.click.outcome !== "completed" ||
    (projection.afterActionCapture && projection.formCapture.actionDispatchedAtMs !== projection.afterActionCapture.actionDispatchedAtMs) ||
    (projection.formCapture.version !== "post_accept_form_capture.v1" &&
      (projection.formCapture.window!.startedAtMs !== (projection.registrationStatus === "confirmed"
        ? projection.acceptanceRegisteredAtMs : projection.formCapture.actionDispatchedAtMs) ||
      (projection.formCapture.version === "post_accept_form_capture.v4"
        ? projection.registrationStatus !== "confirmed" || projection.formCapture.followup!.originalWindowEndedAtMs !== projection.formCapture.window!.startedAtMs + projection.observationWindowMs
        : projection.formCapture.window!.endedAtMs > projection.formCapture.window!.startedAtMs + projection.observationWindowMs))))) {
    context.addIssue({code:z.ZodIssueCode.custom, path:["formCapture"], message:"Form capture requires retained packet provenance and completed action proof"});
  }
  validateNotificationAcknowledgment(projection.notificationAcknowledgment, {
    proof:projection.actionControlProof,clickOutcome:projection.interactionDiagnostics?.click.outcome,
    registrationStatus:projection.registrationStatus,decision:projection.decisionEvidence,
    terminalDecision:projection.terminalDecisionEvidence,capture:projection.afterActionCapture,storage:projection.afterActionStorage,
  },context);
  if (projection.notificationAcknowledgment && !projection.packetSha256) context.addIssue({code:z.ZodIssueCode.custom,
    path:["notificationAcknowledgment"],message:"Acknowledgment projection requires verified packet source binding."});
  validateTerminalConsentDecision(projection.terminalDecisionEvidence, projection.afterActionCapture, projection.actionControlProof, "accept", context, registeredTerminalWindow(projection));
  validateChoicePathExecution(projection.execution, projection, "accept", context);
  validateRetainedActionTiming(projection.retainedActionTiming, projection, "accept", context);
  validateAfterActionProjection(projection.afterActionCapture, context, {
    action: "accept", proof: projection.actionControlProof,
    requests: projection.afterActionRequests, storage: projection.afterActionStorage,
  });
  for (const evidence of [projection.decisionEvidence, projection.terminalDecisionEvidence?.evidence]) {
    validateCookieYesLegacyProjectionProof(evidence?.cookieYesLegacyReceiptEvidence, projection, context);
    validateOsanoReceiptProjection(evidence?.osanoReceiptEvidence, projection, context);
  }
  const evidence = projection.decisionEvidence;
  const coverage = projection.captureCoverage;
  if (!evidence && !coverage) return; // Unchanged legacy projections stay readable.
  if (!evidence || !coverage || (projection.acceptanceExercised && (
    evidence.decision !== "granted" || evidence.basis !== "verified_state" ||
    evidence.observedAtMs !== projection.acceptanceRegisteredAtMs
  )) || (projection.productionProjectable && coverage.requestsDroppedAfterAction > 0)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Action projection must preserve verified decision and capture-coverage invariants." });
  }
});

export function projectPostAcceptEvidenceForReport(input: {
  packet: PostAcceptEvidencePacket;
  packetSha256?: string;
}) {
  const packet = postAcceptEvidencePacketSchema.parse(input.packet);
  if (packet.acceptanceRegistration.status === "confirmed" &&
    !hasSemanticConsentWitness(packet.acceptanceRegistration.witnesses)) {
    // Do not reinterpret or mutate stored legacy artifacts; project them neutrally.
    return projectPostAcceptEvidenceForReport({ ...input, packet: {
      ...packet, formSnapshotCapture: undefined, productionProjectable: false, observations: [],
      network: { ...packet.network, postAcceptNonEssentialRequests: [] },
      storage: { ...packet.storage, writesAfterAccept: [] },
      limitations: [...packet.limitations.slice(0, 23), "semantic_registration_unverified_legacy_packet"],
      acceptanceRegistration: { ...packet.acceptanceRegistration, status: "unconfirmed",
        acceptanceExercised: false, reason: "semantic_registration_unverified_legacy_packet" },
    } });
  }
  const confirmed = packet.acceptanceRegistration.status === "confirmed" &&
    packet.acceptanceRegistration.acceptanceExercised === true &&
    packet.acceptanceRegistration.acceptanceRegisteredAtMs !== undefined;
  const status = packet.acceptanceRegistration.status === "confirmed"
    ? packet.observations.length > 0 ? "confirmed_observation" : "confirmed_clean"
    : packet.acceptanceRegistration.status;
  const evidenceDisposition = deriveChoicePathEvidenceDisposition({
    status,
    actionExercised: packet.acceptanceRegistration.acceptanceExercised,
    controlProofVerified: packet.actionControlProof?.action === "accept",
    productionProjectable: packet.productionProjectable,
    limitations: packet.limitations,
  });
  const postAcceptActivity = confirmed
    ? [
        ...packet.network.postAcceptNonEssentialRequests
          .filter((request) =>
            request.nonEssential &&
            !request.inFlightAtAcceptanceRegistration &&
            typeof request.msOffsetFromAccept === "number" &&
            request.msOffsetFromAccept >= 0
          )
          .map((request) => ({
            activityType: "network_request" as const,
            ...(request.purpose ? { category: request.purpose } : {}),
            consentState: "post_accept" as const,
            ...(request.hostname ? { hostname: request.hostname } : {}),
            msAfterAccept: request.msOffsetFromAccept!,
            nonEssential: true as const,
            requestId: request.requestId,
            url: request.sanitizedUrl,
            ...(request.choiceRequestRole === "tag_library" || (request.choiceRequestRole && request.httpStatus !== undefined && request.httpStatus >= 200 && request.httpStatus < 300)
              ? {choiceRequestRole: request.choiceRequestRole, method: request.method} : {}),
            ...(request.vendor ? { vendor: request.vendor } : {}),
          })),
        ...packet.storage.writesAfterAccept
          .filter((write) => write.nonEssential && write.msOffsetFromAccept >= 0)
          .map((write) => ({
            activityType: "storage_write" as const,
            ...(write.purpose ? { category: write.purpose } : {}),
            consentState: "post_accept" as const,
            ...(write.hostname ? { hostname: write.hostname } : {}),
            msAfterAccept: write.msOffsetFromAccept,
            nonEssential: true as const,
            storageName: write.name,
            ...((write.identityHash ?? write.storageIdentityHash) ? { storageIdentityHash: write.identityHash ?? write.storageIdentityHash } : {}),
            storageType: write.storageType,
            ...(write.vendor ? { vendor: write.vendor } : {}),
          })),
      ].slice(0, 48)
    : [];

  const retainedActionTiming = retainActionTiming({ action: "accept", packetSha256: input.packetSha256,
      clickCompleted: packet.interactionDiagnostics?.click.outcome === "completed" && packet.actionControlProof?.action === "accept",
      actionDispatchedAtMs: packet.acceptanceRegistration.actionDispatchedAtMs,
      observationEndedAtMs: packet.timing.observationEndedAtMs, requests: packet.network.requests });

  const receiptAvailability = summarizeConsentReceiptAvailability(packet.consentReceiptCapture, input.packetSha256);
  const projection = postAcceptReportProjectionSchema.parse({
    ...(receiptAvailability ? {receiptAvailability} : {}),
    ...(packet.confirmationDiagnostics?.policyVersion === "consent_confirmation_diagnostics.v3" ? {confirmationDiagnostics:packet.confirmationDiagnostics} : {}),
    ...(packet.passiveCmpDiagnostics ? {passiveCmpDiagnostics:packet.passiveCmpDiagnostics} : {}),
    ...(input.packetSha256 && packet.notificationAcknowledgment ? {notificationAcknowledgment:packet.notificationAcknowledgment} : {}),
    ...(retainedActionTiming ? { retainedActionTiming } : {}),
    registeredObservationCompletion: retainRegisteredObservationCompletion({
      action: "accept", registeredAtMs: packet.acceptanceRegistration.acceptanceRegisteredAtMs,
      productionProjectable: packet.productionProjectable, cancelled: packet.cancellation.requested,
      requestsDropped: packet.captureCoverage?.requestsDroppedAfterAction ?? 0,
      observationWindowMs: packet.observationWindowMs, observedDurationMs: packet.timing.observationMs,
      readyAtMs: packet.timing.observationEndedAtMs ?? packet.timing.readyAtMs, exitReason: packet.timing.observationExitReason,
      observationCount: packet.observations.length,
    }),
    ...(packet.formImageDiagnostics && input.packetSha256 ? {formImageDiagnostics:packet.formImageDiagnostics} : {}),
    ...(packet.formCapture && input.packetSha256 ? {formCapture: packet.formCapture} : {}),
    ...(packet.formSnapshotCapture && input.packetSha256 ? { formSnapshotCapture: {
      ...packet.formSnapshotCapture, snapshots: packet.formSnapshotCapture.snapshots.map(({ data: _data, ...metadata }) => metadata),
      ...((packet.formSnapshotCapture.contractVersion === "certscore.post_accept_form_snapshots.v6" || packet.formSnapshotCapture.contractVersion === "certscore.post_accept_form_snapshots.v8") ? {
        postCaptureSnapshots: {...packet.formSnapshotCapture.postCaptureSnapshots,
          snapshots: packet.formSnapshotCapture.postCaptureSnapshots.snapshots.map(({data:_data,...metadata})=>metadata)},
      } : {}),
    } } : {}),
    ...(packet.afterActionCapture ? {
      afterActionCapture: packet.afterActionCapture,
      afterActionRequests: packet.network.requests.filter((row) => packet.afterActionCapture!.requestIds.includes(row.requestId)),
      afterActionStorage: packet.afterActionCapture.storageSnapshotRetained ? packet.storage.postAction : [],
    } : {}),
    ...(packet.storage.collectionDiagnostics ? { storageCollectionDiagnostics: packet.storage.collectionDiagnostics } : {}),
    ...(packet.terminalDecisionEvidence &&
      (packet.terminalDecisionEvidence.policyVersion === "bounded_terminal_consent_decision.v1" || retainedActionTiming)
      ? { terminalDecisionEvidence: packet.terminalDecisionEvidence } : {}),
    ...(packet.decisionEvidence ? { decisionEvidence: packet.decisionEvidence } : {}),
    ...(packet.captureCoverage ? { captureCoverage: packet.captureCoverage } : {}),
    contractVersion: POST_ACCEPT_REPORT_PROJECTION_VERSION,
    completedAt: packet.completedAt,
    resolver: packet.resolver,
    resolverDurationMs: packet.timing.resolverMs,
    ...(packet.interactionDiagnostics ? {
      interactionDiagnostics: projectActionInteractionDiagnostics(packet.interactionDiagnostics, input.packetSha256),
    } : {}),
    ...(packet.actionControlProof ? { actionControlProof: packet.actionControlProof } : {}),
    evidenceDisposition: evidenceDisposition.disposition,
    indeterminateReason: evidenceDisposition.reasonCode,
    contradictionObserved: confirmed && packet.observations.some((observation) =>
      observation.observationType === "acceptance_signal_contradicts_action"
    ),
    limitations: packet.limitations,
    observationCount: confirmed ? packet.observations.length : 0,
    observationWindowMs: packet.observationWindowMs,
    ...(input.packetSha256 ? { packetSha256: input.packetSha256 } : {}),
    postAcceptActivity,
    productionProjectable: packet.productionProjectable && confirmed && Boolean(packet.actionControlProof),
    acceptanceExercised: confirmed,
    ...(confirmed
      ? { acceptanceRegisteredAtMs: packet.acceptanceRegistration.acceptanceRegisteredAtMs }
      : {}),
    registrationStatus: packet.acceptanceRegistration.status,
    resolverMethod: packet.resolver.method,
    status,
  });
  return postAcceptReportProjectionSchema.parse({ ...projection, execution: assessChoicePathExecution(projection, "accept") });
}

export type PostAcceptRegistrationStatus = z.infer<typeof postAcceptRegistrationStatusSchema>;
export type PostAcceptRegistration = z.infer<typeof postAcceptRegistrationSchema>;
export type PostAcceptObservation = z.infer<typeof postAcceptObservationSchema>;
export type PostAcceptNetworkRequest = z.infer<typeof postAcceptNetworkRequestSchema>;
export type PostAcceptStorageWrite = z.infer<typeof postAcceptStorageWriteSchema>;
export type PostAcceptEvidencePacket = z.infer<typeof postAcceptEvidencePacketSchema>;
export type PostAcceptEvidencePacketInput = z.input<typeof postAcceptEvidencePacketSchema>;
export type PostAcceptLaneOutcome = z.infer<typeof postAcceptLaneOutcomeSchema>;
export type PostAcceptLambdaDispatchConfig = z.infer<typeof postAcceptLambdaDispatchConfigSchema>;
export type PostAcceptLambdaEvidenceDescriptor = z.infer<typeof postAcceptLambdaEvidenceDescriptorSchema>;
export type PostAcceptReportProjection = z.infer<typeof postAcceptReportProjectionSchema>;
