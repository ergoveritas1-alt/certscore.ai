import { cookieScriptReloadPersistenceSchema, validateCookieScriptReloadPersistence } from "./cookiescript-reload-persistence";
import { choiceRequestRoleSchema } from "./choice-request-role";
import {validateOsanoReceiptEnvelope,validateOsanoReceiptProjection} from "./osano-consent-receipt";
import { validateCookieYesLegacyReceiptEnvelope, validateCookieYesLegacyProjectionProof } from "./cookieyes-legacy-consent-state";
import { consentScopeExclusionSchema } from "./consent-scope-exclusion";
import {consentReceiptAvailabilitySchema,summarizeConsentReceiptAvailability} from "./consent-receipt-availability";
import {consentReceiptCaptureSchema,validateConsentReceiptCapture} from './consent-receipt-capture';
import { validateComplianzReceiptEnvelope } from "./complianz-consent-state";
import { cmpPassiveDiagnosticsSchema } from "./cmp-passive-diagnostics";
import { validateOneTrustApplicabilityEnvelope } from "./onetrust-applicability";
import { propertySaleSharingSourceSchema } from "./property-sale-sharing";
import {californiaRejectRequestEvidenceSchema,validateCaliforniaRejectRequest} from "./california-reject-evidence";
import { consentConfirmationDiagnosticsSchema } from "./consent-confirmation-diagnostics";
import { exactCookieWriteEvidenceSchema } from "./exact-cookie-write-evidence";
import { cookieClassificationSchema } from "./cookie-classification";
import { measurementRequestEvidenceSchema, readBoundMeasurementRequestEvidence } from "./measurement-request-evidence";
import { observedActionSourceProofSchema, validateObservedActionSourceProof } from "./observed-action-source-proof";
import { retainedActionTimingSchema, retainActionTiming, validateRetainedActionTiming } from "./retained-action-timing";
import { terminalConsentDecisionSchema, validateTerminalConsentDecision, registeredTerminalWindow } from "./terminal-consent-decision";
import { assessChoicePathExecution, choiceClickReceiptProjectionSchema, choicePathExecutionSchema,
  verifiedChoiceClickReceiptSchema, validateClickReceiptProjection, registeredObservationCompletionSchema, retainRegisteredObservationCompletion, validateChoicePathExecution } from "./choice-path-execution";
import { z } from "zod";
import { googleConsentModeObservationSchema } from "./google-consent-mode";
import { actionStoragePhaseDiagnosticsSchema } from "./action-storage-collection-diagnostics";
import { actionOriginDomStorageObservationSchema, validateOriginDomStorageObservation } from "./action-origin-dom-storage-observation";
import { actionStorageNameSchema, validateActionStorageName, validateLegacyActionStorageNames } from "./action-storage-name";
import { actionMainDocumentWriteCoverageSchema, afterActionCaptureSchema, validateAfterActionCapture, validateAfterActionProjection } from "./after-action-capture";
import { CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT, validateActionRetentionBudget, actionCaptureCoverageSchema, consentDecisionEvidenceSchema, hasSemanticConsentWitness } from "./consent-action-evidence-policy";
import { runtimeEvidenceGraphSchema, runtimeGraphVerificationDiagnosticSchema, withRuntimeGraphCompatibility, type RuntimeEvidenceGraph } from "./runtime-evidence-graph";
const packetRuntimeGraphSchema: z.ZodType<RuntimeEvidenceGraph> = runtimeEvidenceGraphSchema;
import { consentActionControlProofSchema } from "./consent-action-control-proof";
import {
  choicePathEvidenceDispositionSchema,
  deriveChoicePathEvidenceDisposition,
} from "./choice-path-evidence-disposition";

export const postRefusalRegistrationStatusSchema = z.enum([
  "confirmed",
  "unconfirmed",
  "not_attempted",
  "unsupported",
  "aborted",
]);

export const postRefusalResolverSchema = z.object({
  found: z.boolean(),
  method: z.enum([
    "local_fixture_recipe",
    "cmp_registry_recipe",
    "tcf_api_cmp_registry_recipe",
    "owned_site_recipe",
    "canonical_consent_control_registry_recipe",
  ]),
  confidence: z.number().min(0).max(1),
  recipeId: z.string().min(1).max(160),
  cmpId: z.string().min(1).max(120).optional(),
  reason: z.string().max(240).optional(),
});

export const postRefusalRegistrationWitnessSchema = z.object({
  witnessType: z.enum([
    "cmp_storage_state",
    "cmp_api_state",
    "tcf_user_action_complete",
    "cmp_cookie_state",
    "banner_transition",
    "canonical_refusal_state",
  ]),
  observedAtMs: z.number().int().nonnegative(),
  key: z.string().max(160).optional(),
  expectedState: z.string().max(160).optional(),
  observedStateHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  corroboratingOnly: z.boolean().default(false),
});

export const postRefusalRegistrationSchema = z.object({
  status: postRefusalRegistrationStatusSchema,
  refusalExercised: z.boolean(),
  actionDispatchedAtMs: z.number().int().nonnegative().optional(),
  refusalRegisteredAtMs: z.number().int().nonnegative().optional(),
  reason: z.string().max(240).optional(),
  witnesses: z.array(postRefusalRegistrationWitnessSchema).max(8).default([]),
}).superRefine((registration, context) => {
  if (registration.status === "confirmed") {
    if (!registration.refusalExercised) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed refusal registration must set refusalExercised=true.",
        path: ["refusalExercised"],
      });
    }
    if (registration.refusalRegisteredAtMs === undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed refusal registration requires refusalRegisteredAtMs.",
        path: ["refusalRegisteredAtMs"],
      });
    }
    if (registration.actionDispatchedAtMs === undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed refusal registration requires actionDispatchedAtMs.",
        path: ["actionDispatchedAtMs"],
      });
    }
    if (
      registration.actionDispatchedAtMs !== undefined &&
      registration.refusalRegisteredAtMs !== undefined &&
      registration.refusalRegisteredAtMs < registration.actionDispatchedAtMs
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Refusal registration cannot precede the reject action.",
        path: ["refusalRegisteredAtMs"],
      });
    }
    if (!registration.witnesses.some((witness) => !witness.corroboratingOnly)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed refusal registration requires a non-corroborating witness.",
        path: ["witnesses"],
      });
    }
  } else {
    if (registration.refusalExercised) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unconfirmed refusal registration must set refusalExercised=false.",
        path: ["refusalExercised"],
      });
    }
    if (!registration.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Unconfirmed refusal registration requires an explicit reason.",
        path: ["reason"],
      });
    }
  }
});

export const postRefusalNetworkRequestSchema = z.object({
  // Retain the already-observed response; terminal request timing also covers
  // failures and must never be treated as a successful collection by itself.
  httpStatus: z.number().int().min(100).max(599).optional(),
  californiaCollection: californiaRejectRequestEvidenceSchema.optional(),
  responseCookieWrites: z.array(exactCookieWriteEvidenceSchema).max(24).optional(),
  responseCookieNamesSet: z.array(z.string().max(180)).max(96).optional(),
  choiceRequestRole: choiceRequestRoleSchema.optional(),
  measurementEvidence: measurementRequestEvidenceSchema.optional(),
  method: z.string().min(1).max(16).optional(),
  rootStartedAtMs: z.number().int().nonnegative().optional(),
  requestId: z.string().min(1).max(120),
  sanitizedUrl: z.string().max(500),
  hostname: z.string().max(255).optional(),
  resourceType: z.string().max(80),
  startedAtMs: z.number().int().nonnegative(),
  completedAtMs: z.number().int().nonnegative().optional(),
  inFlightAtRefusalRegistration: z.boolean(),
  msOffsetFromRefusal: z.number().int().optional(),
  vendor: z.string().max(160).optional(),
  purpose: z.enum([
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
  ]).optional(),
  nonEssential: z.boolean(),
  googleConsentMode: googleConsentModeObservationSchema.optional(),
});

const actionStoragePurposeAssessmentSchema = z.union([z.object({
  version: z.literal("action_storage_purpose.v1"),
  essentiality: z.enum(["essential", "non_essential", "unknown"]),
}).strict(), z.object({
  version: z.literal("action_storage_purpose.v2"),
  essentiality: z.enum(["essential", "non_essential", "unknown"]),
  cookieClassification: cookieClassificationSchema,
}).strict().refine(value => value.essentiality === value.cookieClassification.essentiality, "Inconsistent cookie essentiality")]);

export function validateActionCookieClassification(item: {
  storageType: string; name: string; hostname?: string; purpose?: string; nonEssential: boolean;
  purposeAssessment?: z.infer<typeof actionStoragePurposeAssessmentSchema>;
}, context: z.RefinementCtx) {
  if (item.purposeAssessment?.version !== "action_storage_purpose.v2") return;
  const proof = item.purposeAssessment.cookieClassification;
  if (item.storageType !== "cookie" || proof.cookieName !== item.name ||
      proof.cookieDomain !== (item.hostname?.replace(/^\.+/, "").toLowerCase() || null) ||
      proof.category !== item.purpose || (proof.essentiality === "non_essential") !== item.nonEssential) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["purposeAssessment"],
      message: "Cookie classification must match the exact storage observation and purpose." });
  }
}

export const postRefusalStorageItemSchema = z.object({
  purposeAssessment: actionStoragePurposeAssessmentSchema.optional(),
  expiresAtEpochSeconds: z.number().finite().min(-1).optional(),
  capturedAtEpochSeconds: z.number().finite().positive().optional(),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]),
  name: actionStorageNameSchema,
  hostname: z.string().max(255).optional(),
  identityBasis: z.enum([
    "cookie_name_domain_path_partition",
    "origin_storage_key",
  ]).optional(),
  identityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  valueHash: z.string().regex(/^[a-f0-9]{64}$/),
  vendor: z.string().max(160).optional(),
  purpose: postRefusalNetworkRequestSchema.shape.purpose,
  nonEssential: z.boolean(),
}).superRefine((item, context) => {
  validateActionStorageName(item, context);
  validateActionCookieClassification(item, context);
  if ((item.identityBasis === undefined) !== (item.identityHash === undefined)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Storage identity basis and hash must be retained together.",
      path: ["identityHash"],
    });
  }
  if (
    item.identityBasis === "cookie_name_domain_path_partition" &&
    item.storageType !== "cookie"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Cookie identity evidence may be used only for cookie storage.",
      path: ["identityBasis"],
    });
  }
  if (
    item.identityBasis === "origin_storage_key" &&
    item.storageType === "cookie"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Origin storage-key identity evidence may not describe a cookie.",
      path: ["identityBasis"],
    });
  }
});

export const postRefusalStorageWriteBaseSchema = z.object({
  exactCookieWrite: exactCookieWriteEvidenceSchema.optional(),
  purposeAssessment: actionStoragePurposeAssessmentSchema.optional(),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]),
  name: actionStorageNameSchema,
  hostname: z.string().max(255).optional(),
  storageIdentityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  observedAtMs: z.number().int().nonnegative(),
  msOffsetFromRefusal: z.number().int().nonnegative(),
  evidenceSource: z.enum(["instrumented_write", "post_action_snapshot_delta"]).optional(),
  vendor: z.string().max(160).optional(),
  purpose: postRefusalNetworkRequestSchema.shape.purpose,
  nonEssential: z.boolean(),
});

export const postRefusalStorageWriteSchema = postRefusalStorageWriteBaseSchema.superRefine((item, context) => {
  validateActionStorageName(item, context);
  validateActionCookieClassification(item, context);
  if (item.exactCookieWrite && (item.storageType !== "cookie" || item.exactCookieWrite.source !== "main_document_setter" ||
    item.exactCookieWrite.name !== item.name || item.exactCookieWrite.hostname !== item.hostname ||
    item.exactCookieWrite.observedAtMs !== item.observedAtMs))
    context.addIssue({code:z.ZodIssueCode.custom,message:"Exact cookie assignment must bind its parent write identity and clock."});
});

export const postRefusalTcfStateSchema = z.object({
  observedAtMs: z.number().int().nonnegative(),
  eventStatus: z.string().max(80).optional(),
  apiSuccess: z.boolean(),
  tcStringHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  tcStringParseStatus: z.enum([
    "parsed_v2",
    "missing",
    "invalid",
    "unsupported_version",
  ]),
  purposeGrantedIds: z.array(z.number().int().min(1).max(24)).max(24),
  purposeGrantSource: z.enum(["tc_string", "tcf_api", "none"]),
}).superRefine((state, context) => {
  if (new Set(state.purposeGrantedIds).size !== state.purposeGrantedIds.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "TCF purpose grants must not contain duplicate purpose IDs.",
      path: ["purposeGrantedIds"],
    });
  }
  if (state.purposeGrantSource === "none" && state.purposeGrantedIds.length > 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "TCF purpose grants require a retained grant source.",
      path: ["purposeGrantSource"],
    });
  }
  if (
    state.purposeGrantSource === "tc_string" &&
    (state.tcStringParseStatus !== "parsed_v2" || !state.tcStringHash)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "TC-string purpose grants require a parsed v2 string hash.",
      path: ["tcStringParseStatus"],
    });
  }
  if (state.purposeGrantSource === "tcf_api" && !state.apiSuccess) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "TCF API purpose grants require a successful API response.",
      path: ["apiSuccess"],
    });
  }
});

export const postRefusalObservationSchema = z.object({
  observationType: z.enum([
    "post_refusal_non_essential_activity",
    "pre_consent_storage_not_cleared",
    "refusal_signal_contradicts_action",
  ]),
  observedAtMs: z.number().int().nonnegative(),
  vendor: z.string().max(160).optional(),
  hostname: z.string().max(255).optional(),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]).optional(),
  storageName: z.string().max(180).optional(),
  storageIdentityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  storageValueHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  requestId: z.string().max(120).optional(),
  msOffsetFromRefusal: z.number().int().nonnegative().optional(),
  evidenceKeys: z.array(z.string().max(160)).max(12).default([]),
});

const postClickNavigationSchema = z.object({
  scope: z.enum(["main_frame", "control_frame", "unverified_control_frame"]),
  outcome: z.enum(["main_frame_navigated", "control_frame_navigated", "control_frame_detached",
    "none_observed", "interrupted", "scope_unverified"]),
  elapsedAfterClickMs: z.number().int().nonnegative().max(60_000).optional(),
}).strict().refine(value => {
  const observed = value.outcome === "main_frame_navigated" || value.outcome === "control_frame_navigated" ||
    value.outcome === "control_frame_detached";
  return observed === (value.elapsedAfterClickMs !== undefined) &&
    ((value.outcome !== "control_frame_navigated" && value.outcome !== "control_frame_detached") || value.scope === "control_frame") &&
    (value.outcome !== "none_observed" || value.scope !== "unverified_control_frame") &&
    (value.outcome !== "scope_unverified" || value.scope === "unverified_control_frame");
}, "A navigation event requires a matching scope and click-relative timestamp.");

export function validatePostClickNavigation(
  evidence: z.infer<typeof postClickNavigationSchema> | undefined,
  source: { targetSha256?: string; exactTargetSha256?: string; frameIdentitySha256?: string; dispatchAtMs?: number; readyAtMs: number },
  context: z.RefinementCtx,
) {
  if (evidence && (!source.targetSha256 || source.targetSha256 !== source.exactTargetSha256 || source.dispatchAtMs === undefined ||
    (evidence.scope === "control_frame" && !source.frameIdentitySha256) ||
    source.dispatchAtMs + (evidence.elapsedAfterClickMs ?? 0) > source.readyAtMs)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["interactionDiagnostics", "postClickNavigation"],
      message: "Post-click navigation must bind to the retained target, frame, and action clock." });
  }
}

export function projectActionInteractionDiagnostics(
  diagnostics: PostRefusalInteractionDiagnostics | undefined, packetSha256: string | undefined,
): PostRefusalInteractionDiagnostics | undefined {
  if (!diagnostics?.postClickNavigation || packetSha256) return diagnostics;
  const { postClickNavigation: _, ...unbound } = diagnostics;
  return unbound;
}

export const postRefusalInteractionDiagnosticsSchema = z.object({
  postClickNavigation: postClickNavigationSchema.optional(),
  resolver: z.object({
    snapshots: z.array(z.object({
      attempt: z.number().int().positive().max(10_000),
      elapsedMs: z.number().int().nonnegative().max(30_000),
      source: z.enum(["named_recipe", "canonical_geometry", "control_proof"]),
      state: z.enum([
        "document_loading",
        "scope_ambiguous",
        "selector_absent",
        "precondition_unsatisfied",
        "control_hidden",
        "control_disabled",
        "label_mismatch",
        "candidate_detected",
        "frame_not_found",
        "scope_not_interactive",
        "control_not_hit_target",
        "control_binding_unverified",
        "binding_budget_exhausted",
        "single_actionable",
        "multiple_actionable",
        "geometry_unavailable",
        "canonical_reject_absent",
      ]),
      selectorMatchCount: z.number().int().nonnegative().max(64),
      visibleCount: z.number().int().nonnegative().max(64),
      enabledCount: z.number().int().nonnegative().max(64),
      labelMatchCount: z.number().int().nonnegative().max(64),
      actionableCount: z.number().int().nonnegative().max(64),
      scopeExclusion: consentScopeExclusionSchema.optional(),
      cmpIds: z.array(z.string().min(1).max(120)).max(8).default([]),
      controlLabels: z.array(z.string().min(1).max(120)).max(4).default([]),
      binding: z.object({
        selectorSha256: z.string().regex(/^[a-f0-9]{64}$/),
        frameIdentitySha256: z.string().regex(/^[a-f0-9]{64}$/),
        labelSources: z.array(z.enum(["aria_label", "visible_text", "value", "title"])).max(4),
      }).optional(),
    }).refine(row => !row.scopeExclusion || row.state === "scope_not_interactive" && row.actionableCount === 0,
      "A scope exclusion cannot authorize an action.")).max(12),
    truncated: z.boolean(),
  }).optional(),
  navigation: z.object({
    outcome: z.enum(["completed", "recovered_after_error", "failed"]),
    failureClass: z.enum([
      "aborted",
      "navigation_replaced",
      "timeout",
      "dns",
      "tls",
      "connection",
      "http2_protocol",
      "quic_protocol",
      "other",
    ]).optional(),
    recoveryMethod: z.enum(["committed_document", "headed_local_retry"]).optional(),
    documentCommitted: z.boolean(),
    finalUrlAuthorized: z.boolean(),
    redirectResolution: z.object({
      durationMs: z.number().int().nonnegative(),
      failureReason: z.enum([
        "abort_requested",
        "invalid_requested_target",
        "redirect_limit_exceeded",
        "redirect_location_invalid",
        "request_failed",
        "resolution_timeout",
        "scan_identity_mismatch",
        "unsafe_redirect_target",
      ]).optional(),
      finalExactTargetSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
      // Failed authorization can observe more hops than the action allowance.
      // Retain that count without making the failure packet itself invalid.
      redirectCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
      requestedTargetSha256: z.string().regex(/^[a-f0-9]{64}$/),
      status: z.enum(["resolved", "failed"]),
    }).optional(),
  }),
  click: z.object({
    outcome: z.enum([
      "not_attempted",
      "completed",
      "confirmed_after_error",
      "failed_before_dispatch",
      "failed_after_dispatch",
    ]),
    failureClass: z.enum([
      "actionability_timeout",
      "detached",
      "intercepted",
      "navigation",
      "other",
    ]).optional(),
    // Last recognized Playwright progress step. Error text is never retained here.
    timeoutStage: z.enum(["target_actionability", "pointer_action", "navigation_wait", "unknown"]).optional(),
    reResolvedBeforeDispatch: z.boolean(),
    confirmationCheckedAfterError: z.boolean(),
    actionability: z.object({
      controlVisible: z.boolean(),
      controlEnabled: z.boolean(),
      boundingBoxInViewport: z.boolean(),
      centerHitTargetRelation: z.enum([
        "control_or_descendant",
        "other_element",
        "no_hit_target",
        "unavailable",
      ]),
    }).optional(),
  }),
}).superRefine((diagnostics, context) => {
  if (diagnostics.postClickNavigation && (diagnostics.click.outcome !== "completed" ||
    !diagnostics.navigation.finalUrlAuthorized || !diagnostics.navigation.documentCommitted)) {
    context.addIssue({code: z.ZodIssueCode.custom, path: ["postClickNavigation"],
      message: "Post-click navigation requires a completed click on the authorized target."});
  }
  if (
    diagnostics.navigation.redirectResolution?.status === "resolved" &&
    (
      diagnostics.navigation.redirectResolution.failureReason !== undefined ||
      diagnostics.navigation.redirectResolution.redirectCount > 8 ||
      diagnostics.navigation.redirectResolution.finalExactTargetSha256 === undefined
    )
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Resolved redirect authorization requires the final exact-target hash and no failure reason.",
      path: ["navigation", "redirectResolution"],
    });
  }
  if (
    diagnostics.navigation.redirectResolution?.status === "failed" &&
    (
      diagnostics.navigation.redirectResolution.failureReason === undefined ||
      diagnostics.navigation.redirectResolution.finalExactTargetSha256 !== undefined ||
      diagnostics.navigation.finalUrlAuthorized
    )
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Failed redirect authorization requires a typed failure and cannot authorize a final URL.",
      path: ["navigation", "redirectResolution"],
    });
  }
  if (
    diagnostics.navigation.outcome === "recovered_after_error" &&
    (
      diagnostics.navigation.failureClass === undefined ||
      !diagnostics.navigation.documentCommitted ||
      !diagnostics.navigation.finalUrlAuthorized ||
      diagnostics.navigation.recoveryMethod === undefined
    )
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Recovered navigation requires a typed failure and a committed authorized document.",
      path: ["navigation"],
    });
  }
  if (diagnostics.click.timeoutStage !== undefined && (
    diagnostics.click.failureClass !== "actionability_timeout" ||
    !["confirmed_after_error", "failed_after_dispatch"].includes(diagnostics.click.outcome)
  )) {
    context.addIssue({code: z.ZodIssueCode.custom, path: ["click", "timeoutStage"],
      message: "A click timeout stage requires a post-dispatch timeout."});
  }
  if (
    diagnostics.click.outcome === "confirmed_after_error" &&
    (diagnostics.click.failureClass === undefined || !diagnostics.click.confirmationCheckedAfterError)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Click-error confirmation requires a typed failure and an executed confirmation check.",
      path: ["click"],
    });
  }
  if (
    diagnostics.click.outcome === "failed_after_dispatch" &&
    (diagnostics.click.failureClass === undefined || !diagnostics.click.confirmationCheckedAfterError)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-dispatch click failure requires a typed failure and an executed confirmation check.",
      path: ["click"],
    });
  }
});

function validateTrustArcReloadReadback(source: {
  terminalDecisionEvidence?: z.infer<typeof terminalConsentDecisionSchema>;
  decisionEvidence?: z.infer<typeof consentDecisionEvidenceSchema>;
  interactionDiagnostics?: z.infer<typeof postRefusalInteractionDiagnosticsSchema>;
  actionControlProof?: { cmpId?: string; frameIdentitySha256?: string; authorizedTargetSha256?: string };
}, dispatchedAtMs: number | undefined, context: z.RefinementCtx) {
  const terminal = source.terminalDecisionEvidence;
  const reload = terminal?.trustArcReloadReadback;
  if (!reload) return;
  const navigation = source.interactionDiagnostics?.postClickNavigation;
  const initial = source.decisionEvidence;
  if (dispatchedAtMs === undefined || navigation?.scope !== "main_frame" ||
      navigation.outcome !== "main_frame_navigated" ||
      navigation.elapsedAfterClickMs === undefined ||
      Math.abs(dispatchedAtMs + navigation.elapsedAfterClickMs - reload.reloadCommittedAtMs) > 1 ||
      source.actionControlProof?.cmpId !== "TrustArc" ||
      source.actionControlProof.frameIdentitySha256 !== source.actionControlProof.authorizedTargetSha256 ||
      initial?.basis !== "verified_state" || initial.decision !== "denied" ||
      initial.observedStateSha256 !== terminal?.evidence.observedStateSha256) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["terminalDecisionEvidence"], message: "TrustArc readback must bind to the same recorded Reject and main-document reload." });
  }
}

const postRefusalEvidencePacketBaseSchema = z.object({
  consentReceiptCapture: consentReceiptCaptureSchema.optional(),
  cookieScriptReloadPersistence: cookieScriptReloadPersistenceSchema.optional(),
  confirmationDiagnostics: consentConfirmationDiagnosticsSchema.optional(),
  passiveCmpDiagnostics: cmpPassiveDiagnosticsSchema.optional(),
  runtimeEvidenceGraph: packetRuntimeGraphSchema.optional(),
  runtimeEvidenceGraphDiagnostics: z.array(runtimeGraphVerificationDiagnosticSchema).max(1).optional(),
  artifactVersion: z.enum(["certscore.post_refusal_evidence.v1", "certscore.post_refusal_evidence.v2"]),
  afterActionCapture: afterActionCaptureSchema.optional(),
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
  observationBranch: z.literal("reject_only"),
  phase: z.literal("post_action"),
  consentAction: z.literal("reject"),
  actionControlProof: consentActionControlProofSchema.optional(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  resolver: postRefusalResolverSchema,
  refusalRegistration: postRefusalRegistrationSchema,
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
      "refusal_signal_contradiction_observed",
    ]).optional(),
    totalMs: z.number().int().nonnegative(),
    readyAtMs: z.number().int().nonnegative(),
  }),
  network: z.object({
    requests: z.array(postRefusalNetworkRequestSchema).max(CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT),
    postRefusalNonEssentialRequests: z.array(postRefusalNetworkRequestSchema).max(24),
    activeRequestIdsAtRefusalRegistration: z.array(z.string().max(120)).max(48),
  }),
  storage: z.object({
    collectionDiagnostics: actionStoragePhaseDiagnosticsSchema.optional(),
    mainDocumentWriteCoverage: actionMainDocumentWriteCoverageSchema.optional(),
    originDomStorageObservation: actionOriginDomStorageObservationSchema.optional(),
    preActionCapturedAtMs: z.number().int().nonnegative().optional(),
    postActionCapturedAtMs: z.number().int().nonnegative().optional(),
    preAction: z.array(postRefusalStorageItemSchema).max(96),
    postAction: z.array(postRefusalStorageItemSchema).max(96),
    writesAfterRefusal: z.array(postRefusalStorageWriteSchema).max(48),
    nonEssentialItemsPersistingAfterRefusal: z.array(postRefusalStorageItemSchema).max(24),
  }),
  tcf: z.object({
    postRefusalState: postRefusalTcfStateSchema.optional(),
  }).optional(),
  interactionDiagnostics: postRefusalInteractionDiagnosticsSchema.optional(),
  observations: z.array(postRefusalObservationSchema).max(32),
  cancellation: z.object({
    requested: z.boolean(),
    observedAtMs: z.number().int().nonnegative().optional(),
    outcome: z.enum(["not_requested", "aborted_before_action", "too_late_action_dispatched"]),
  }),
  limitations: z.array(z.string().max(240)).max(24).default([]),
}).superRefine((packet, context) => {
  validateCookieScriptReloadPersistence(packet.cookieScriptReloadPersistence, packet, packet.refusalRegistration.actionDispatchedAtMs, context);
  validateActionRetentionBudget({action:"reject",coverage:packet.captureCoverage,requestCount:packet.network.requests.length,capture:packet.afterActionCapture},context);
  if (packet.timing.observationEndedAtMs !== undefined && (
    packet.timing.observationEndedAtMs > packet.timing.readyAtMs ||
    packet.timing.observationEndedAtMs < (packet.refusalRegistration.refusalRegisteredAtMs ?? packet.refusalRegistration.actionDispatchedAtMs ?? 0)
  )) context.addIssue({ code: z.ZodIssueCode.custom, path: ["timing", "observationEndedAtMs"], message: "Observation end must retain the action and result clock binding." });
  const terminalWindow = packet.terminalDecisionEvidence?.policyVersion === "bounded_registered_terminal_consent_decision.v1" &&
    packet.refusalRegistration.status === "confirmed" && packet.interactionDiagnostics?.click.outcome === "completed" &&
    packet.productionProjectable && (!packet.cancellation.requested || packet.terminalDecisionEvidence.trustArcReloadReadback) &&
    packet.captureCoverage?.requestsDroppedAfterAction === 0 &&
    packet.timing.observationExitReason === "window_elapsed" && packet.timing.observationMs >= packet.observationWindowMs &&
    packet.refusalRegistration.actionDispatchedAtMs !== undefined && packet.refusalRegistration.refusalRegisteredAtMs !== undefined &&
    packet.timing.observationEndedAtMs !== undefined && packet.timing.observationEndedAtMs <= packet.timing.readyAtMs &&
    (packet.terminalDecisionEvidence.trustArcReloadReadback
      ? ["https://www.mobvista.com/en", "https://trustarc.com/"].includes(packet.targetUrl)
      : packet.storage.postActionCapturedAtMs !== undefined &&
        packet.storage.postActionCapturedAtMs >= packet.refusalRegistration.refusalRegisteredAtMs + packet.observationWindowMs &&
        packet.storage.collectionDiagnostics?.postAction &&
        (["cookies", "localStorage", "sessionStorage"] as const).every(channel =>
          packet.storage.collectionDiagnostics!.postAction![channel].status !== "failed"))
    ? { action: "reject" as const, dispatchedAtMs: packet.refusalRegistration.actionDispatchedAtMs,
      startedAtMs: packet.refusalRegistration.refusalRegisteredAtMs, requiredWindowMs: packet.observationWindowMs,
      endedAtMs: packet.timing.observationEndedAtMs }
    : undefined;
  validateTerminalConsentDecision(packet.terminalDecisionEvidence, packet.afterActionCapture, packet.actionControlProof, "reject", context, terminalWindow);
  validateTrustArcReloadReadback(packet, packet.refusalRegistration.actionDispatchedAtMs, context);
  validateConsentReceiptCapture(packet.consentReceiptCapture,{artifactVersion:packet.artifactVersion,scanId:packet.scanId,action:'reject',
    targetSha256:packet.actionControlProof?.authorizedTargetSha256,frameIdentitySha256:packet.actionControlProof?.frameIdentitySha256,
    dispatchedAtMs:packet.refusalRegistration.actionDispatchedAtMs,readyAtMs:packet.timing.readyAtMs,completedAt:packet.completedAt,
    clickOutcome:packet.interactionDiagnostics?.click.outcome},context);
  validatePostClickNavigation(packet.interactionDiagnostics?.postClickNavigation, {
    targetSha256: packet.actionControlProof?.authorizedTargetSha256,
    exactTargetSha256: packet.exactTargetSha256,
    frameIdentitySha256: packet.actionControlProof?.frameIdentitySha256,
    dispatchAtMs: packet.refusalRegistration.actionDispatchedAtMs, readyAtMs: packet.timing.readyAtMs,
  }, context);
  validateOriginDomStorageObservation(packet.storage.originDomStorageObservation, packet.startedAt, packet.completedAt, context);
  for (const evidence of [packet.decisionEvidence, packet.terminalDecisionEvidence?.evidence]) {
    validateComplianzReceiptEnvelope(evidence?.complianzReceiptEvidence, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.refusalRegistration.actionDispatchedAtMs,
      observedAtMs:evidence?.observedAtMs,
      cmpId:packet.actionControlProof?.cmpId,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
    validateCookieYesLegacyReceiptEnvelope(evidence?.cookieYesLegacyReceiptEvidence, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.refusalRegistration.actionDispatchedAtMs,
      observedAtMs:evidence?.observedAtMs,
      cmpId:packet.actionControlProof?.cmpId,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
    validateOsanoReceiptEnvelope(evidence?.osanoReceiptEvidence, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.refusalRegistration.actionDispatchedAtMs,
      observedAtMs:evidence?.observedAtMs,
      cmpId:packet.actionControlProof?.cmpId,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
    validateOneTrustApplicabilityEnvelope(evidence?.oneTrustGroupEvidence?.applicability, {
      startedAt:packet.startedAt, completedAt:packet.completedAt, dispatchedAtMs:packet.refusalRegistration.actionDispatchedAtMs,
      frameIdentitySha256:packet.actionControlProof && "frameIdentitySha256" in packet.actionControlProof ? packet.actionControlProof.frameIdentitySha256 : undefined,
    }, context);
  }
  for (const request of packet.network.requests) {
    validateCaliforniaRejectRequest(request,context);
    if (request.responseCookieWrites?.some(write => write.source !== "response_set_cookie" ||
      write.observedAtMs < request.startedAtMs || write.observedAtMs > packet.timing.readyAtMs ||
      !request.responseCookieNamesSet?.includes(write.name)))
      context.addIssue({code:z.ZodIssueCode.custom,path:["network","requests"],message:"Cookie header evidence must bind the retained request and response clock."});
    if (request.measurementEvidence && !readBoundMeasurementRequestEvidence(request.measurementEvidence, request, {
      targetSha256: packet.actionControlProof?.authorizedTargetSha256,
      actionDispatchedAtMs: packet.refusalRegistration.actionDispatchedAtMs,
      preActionCapturedAtMs: packet.storage.preActionCapturedAtMs, preActionStorage: packet.storage.preAction,
    }))
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["network", "requests"], message: "Measurement metadata must match its original request." });
    if (request.rootStartedAtMs !== undefined && request.rootStartedAtMs > request.startedAtMs)
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["network", "requests"], message: "Request ancestry cannot start after its child." });
  }
  const writeCoverage = packet.storage.mainDocumentWriteCoverage;
  validateObservedActionSourceProof(packet.observedActionSourceProof, context, {
    scanId: packet.scanId, navigationAuthorized: packet.interactionDiagnostics?.navigation.documentCommitted === true && packet.interactionDiagnostics.navigation.finalUrlAuthorized === true,
    targetSha256: packet.actionControlProof?.authorizedTargetSha256,
    dispatchedAtMs: packet.refusalRegistration.actionDispatchedAtMs, registeredAtMs: packet.refusalRegistration.refusalRegisteredAtMs,
    endedAtMs: packet.timing.observationEndedAtMs, scanStartedAtMs: Date.parse(packet.startedAt),
    configuredWindowMs: packet.observationWindowMs, exitReason: packet.timing.observationExitReason,
    confirmed: packet.refusalRegistration.status === "confirmed", decisionConfirmed: packet.decisionEvidence?.basis === "verified_state" && packet.decisionEvidence.decision === "denied",
    clickCompleted: packet.interactionDiagnostics?.click.outcome === "completed",
    writeCoverage, retention: packet.captureCoverage?.postActionRetention, requests: packet.network.requests,
  });
  if (writeCoverage && (writeCoverage.retainedEligibleCount !== packet.storage.writesAfterRefusal.filter(write => write.nonEssential && write.evidenceSource === "instrumented_write").length ||
    (writeCoverage.windowCompleted && packet.timing.observationExitReason !== "window_elapsed") ||
    packet.refusalRegistration.status !== "confirmed" ||
    (packet.actionControlProof?.authorizedTargetSha256 !== undefined && writeCoverage.targetUrlSha256 !== packet.actionControlProof.authorizedTargetSha256) ||
    packet.refusalRegistration.refusalRegisteredAtMs === undefined || packet.timing.observationEndedAtMs === undefined ||
    Math.abs((writeCoverage.windowEndedAtMs - writeCoverage.windowStartedAtMs) -
      (packet.timing.observationEndedAtMs - (packet.refusalRegistration.refusalRegisteredAtMs ?? 0))) > 1)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["storage", "mainDocumentWriteCoverage"],
      message: "Write coverage must preserve the confirmed authorized action and original observation clock." });
  }
  validateLegacyActionStorageNames(packet, context);
  validateAfterActionCapture(packet.afterActionCapture, context, {
    action: "reject", dispatchedAtMs: packet.refusalRegistration.actionDispatchedAtMs,
    proof: packet.actionControlProof, clickOutcome: packet.interactionDiagnostics?.click.outcome,
    navigationAuthorized: packet.interactionDiagnostics?.navigation.documentCommitted === true &&
      packet.interactionDiagnostics.navigation.finalUrlAuthorized === true,
    requests: packet.network.requests, requestsDropped: packet.captureCoverage?.requestsDroppedAfterAction,
    postActionCapturedAtMs: packet.storage.postActionCapturedAtMs,
    requestedWindowMs: packet.observationWindowMs, readyAtMs: packet.timing.readyAtMs,
  });
  if (packet.artifactVersion === "certscore.post_refusal_evidence.v2") {
    const evidence = packet.decisionEvidence;
    const registration = packet.refusalRegistration;
    if (!evidence || !packet.captureCoverage || (registration.status === "confirmed" && (
      evidence.decision !== "denied" || evidence.basis !== "verified_state" ||
      evidence.observedAtMs !== registration.refusalRegisteredAtMs || !evidence.timestampBasis ||
      !registration.witnesses.some((witness) => hasSemanticConsentWitness([witness]) &&
        witness.observedStateHash === evidence.observedStateSha256 && witness.observedAtMs === evidence.observedAtMs)
    ))) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["decisionEvidence"],
        message: "V2 Reject evidence requires an independently verified, timestamp-bound denied decision and capture coverage." });
    }
    if (packet.productionProjectable && (packet.captureCoverage?.requestsDroppedAfterAction ?? 0) > 0) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["productionProjectable"], message: "Truncated post-action capture cannot be production-projectable." });
    }
  }
  const refusalRegisteredAtMs = packet.refusalRegistration.refusalRegisteredAtMs;
  const confirmed = packet.refusalRegistration.status === "confirmed" &&
    packet.refusalRegistration.refusalExercised &&
    refusalRegisteredAtMs !== undefined;
  if (Date.parse(packet.completedAt) < Date.parse(packet.startedAt)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-refusal packet completion cannot precede its start.",
      path: ["completedAt"],
    });
  }
  if (confirmed && !packet.resolver.found) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Confirmed refusal requires a deterministically resolved control.",
      path: ["resolver", "found"],
    });
  }
  if (
    confirmed &&
    packet.interactionDiagnostics &&
    packet.interactionDiagnostics.click.outcome !== "completed" &&
    packet.interactionDiagnostics.click.outcome !== "confirmed_after_error"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Confirmed refusal requires a completed action or semantic confirmation after a click error.",
      path: ["interactionDiagnostics", "click", "outcome"],
    });
  }
  if (
    packet.interactionDiagnostics?.click.outcome === "failed_before_dispatch" &&
    packet.refusalRegistration.actionDispatchedAtMs !== undefined
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A pre-dispatch actionability failure cannot retain an action-dispatch timestamp.",
      path: ["refusalRegistration", "actionDispatchedAtMs"],
    });
  }
  if (packet.productionProjectable && !confirmed) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Only confirmed refusal evidence may be production-projectable.",
      path: ["productionProjectable"],
    });
  }
  if (packet.actionControlProof && packet.actionControlProof.action !== "reject") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-refusal evidence may retain only a Reject control proof.",
      path: ["actionControlProof", "action"],
    });
  }
  if (confirmed) {
    const preActionCapturedAtMs = packet.storage.preActionCapturedAtMs;
    const postActionCapturedAtMs = packet.storage.postActionCapturedAtMs;
    if (
      preActionCapturedAtMs === undefined ||
      packet.refusalRegistration.actionDispatchedAtMs === undefined ||
      preActionCapturedAtMs > packet.refusalRegistration.actionDispatchedAtMs
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed refusal requires a pre-action storage snapshot captured before the action.",
        path: ["storage", "preActionCapturedAtMs"],
      });
    }
    if (
      postActionCapturedAtMs === undefined ||
      refusalRegisteredAtMs === undefined ||
      postActionCapturedAtMs < refusalRegisteredAtMs ||
      (preActionCapturedAtMs !== undefined && postActionCapturedAtMs < preActionCapturedAtMs)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Confirmed refusal requires a post-action storage snapshot captured after registration.",
        path: ["storage", "postActionCapturedAtMs"],
      });
    }
  }
  if (packet.refusalRegistration.status !== "confirmed" && packet.observations.length > 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-refusal observations require confirmed refusal registration.",
      path: ["observations"],
    });
  }
  if (
    packet.refusalRegistration.status !== "confirmed" &&
    (packet.network.postRefusalNonEssentialRequests.length > 0 ||
      packet.storage.writesAfterRefusal.length > 0 ||
      packet.storage.nonEssentialItemsPersistingAfterRefusal.length > 0)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Scorable post-refusal evidence requires confirmed refusal registration.",
      path: ["refusalRegistration"],
    });
  }
  const retainedRequestIds = new Set<string>();
  for (const request of packet.network.requests) {
    if (retainedRequestIds.has(request.requestId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Retained post-refusal request IDs must be unique.",
        path: ["network", "requests"],
      });
      break;
    }
    retainedRequestIds.add(request.requestId);
  }
  for (const request of packet.network.postRefusalNonEssentialRequests) {
    if (
      !request.nonEssential ||
      request.inFlightAtRefusalRegistration ||
      request.msOffsetFromRefusal === undefined ||
      request.msOffsetFromRefusal < 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Post-refusal request evidence must be non-essential, start after refusal, and not inherit in-flight work.",
        path: ["network", "postRefusalNonEssentialRequests"],
      });
      break;
    }
    const retainedRequest = packet.network.requests.find((candidate) =>
      candidate.requestId === request.requestId
    );
    if (!retainedRequest || JSON.stringify(retainedRequest) !== JSON.stringify(request)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Post-refusal request evidence must exactly reference a retained request row.",
        path: ["network", "postRefusalNonEssentialRequests"],
      });
      break;
    }
    if (
      refusalRegisteredAtMs === undefined ||
      request.startedAtMs < refusalRegisteredAtMs ||
      request.msOffsetFromRefusal !== request.startedAtMs - refusalRegisteredAtMs
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Post-refusal request timing must be anchored to refusal registration.",
        path: ["network", "postRefusalNonEssentialRequests"],
      });
      break;
    }
  }
  for (const write of packet.storage.writesAfterRefusal) {
    if (
      refusalRegisteredAtMs === undefined ||
      write.observedAtMs < refusalRegisteredAtMs ||
      write.msOffsetFromRefusal !== write.observedAtMs - refusalRegisteredAtMs
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Post-refusal storage-write timing must be anchored to refusal registration.",
        path: ["storage", "writesAfterRefusal"],
      });
      break;
    }
    if (
      write.storageIdentityHash !== undefined &&
      !packet.storage.postAction.some((item) =>
        item.storageType === write.storageType &&
        item.name === write.name &&
        item.hostname === write.hostname &&
        item.identityHash === write.storageIdentityHash
      )
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Exact post-refusal storage-write identity must reference the retained post-action snapshot.",
        path: ["storage", "writesAfterRefusal"],
      });
      break;
    }
  }
  for (const item of packet.storage.nonEssentialItemsPersistingAfterRefusal) {
    const existedBefore = packet.storage.preAction.some((candidate) =>
      sameRetainedStorageIdentity(candidate, item) &&
      candidate.valueHash === item.valueHash &&
      candidate.nonEssential
    );
    const retainedAfter = packet.storage.postAction.some((candidate) =>
      JSON.stringify(candidate) === JSON.stringify(item)
    );
    if (!item.nonEssential || !existedBefore || !retainedAfter) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Persisted non-essential storage must be bound to both retained snapshots.",
        path: ["storage", "nonEssentialItemsPersistingAfterRefusal"],
      });
      break;
    }
  }
  for (const observation of packet.observations) {
    if (
      refusalRegisteredAtMs === undefined ||
      observation.observedAtMs < refusalRegisteredAtMs ||
      (
        observation.msOffsetFromRefusal !== undefined &&
        observation.msOffsetFromRefusal !== observation.observedAtMs - refusalRegisteredAtMs
      )
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Post-refusal observations must be anchored to refusal registration.",
        path: ["observations"],
      });
    }
    if (observation.observationType === "post_refusal_non_essential_activity") {
      const hasRequestReference = observation.requestId !== undefined;
      const hasStorageReference = observation.storageName !== undefined ||
        observation.storageType !== undefined ||
        observation.hostname !== undefined;
      const requestMatch = hasRequestReference && !hasStorageReference &&
        packet.network.postRefusalNonEssentialRequests.some((request) =>
          request.requestId === observation.requestId &&
          request.startedAtMs === observation.observedAtMs &&
          request.vendor === observation.vendor
        );
      const writeMatch = !hasRequestReference &&
        observation.storageName !== undefined &&
        observation.storageType !== undefined &&
        packet.storage.writesAfterRefusal.some((write) =>
          write.nonEssential &&
          write.name === observation.storageName &&
          write.storageType === observation.storageType &&
          write.hostname === observation.hostname &&
          write.storageIdentityHash === observation.storageIdentityHash &&
          write.observedAtMs === observation.observedAtMs &&
          write.vendor === observation.vendor
        );
      if (!requestMatch && !writeMatch) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Post-refusal activity observations must reference retained request or storage-write evidence.",
          path: ["observations"],
        });
      }
    }
    if (
      observation.observationType === "pre_consent_storage_not_cleared" &&
      (
        observation.requestId !== undefined ||
        observation.storageName === undefined ||
        observation.storageType === undefined ||
        observation.observedAtMs !== packet.storage.postActionCapturedAtMs ||
        !packet.storage.nonEssentialItemsPersistingAfterRefusal.some((item) =>
          item.name === observation.storageName &&
          item.storageType === observation.storageType &&
          item.hostname === observation.hostname &&
          item.vendor === observation.vendor &&
          (item.identityHash === undefined
            ? observation.storageIdentityHash === undefined
            : item.identityHash === observation.storageIdentityHash) &&
          (item.identityHash === undefined && observation.storageValueHash === undefined
            ? true
            : item.valueHash === observation.storageValueHash)
        )
      )
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Uncleared-storage observations must reference a retained persisted storage row.",
        path: ["observations"],
      });
    }
    if (
      observation.observationType === "refusal_signal_contradicts_action" &&
      (!packet.tcf?.postRefusalState ||
        packet.tcf.postRefusalState.purposeGrantedIds.length === 0 ||
        observation.observedAtMs !== packet.tcf.postRefusalState.observedAtMs ||
        observation.requestId !== undefined ||
        observation.hostname !== undefined ||
        observation.storageName !== undefined ||
        observation.storageType !== undefined)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "TCF contradiction observations require at least one retained granted purpose.",
        path: ["observations"],
      });
    }
  }
  if (
    packet.tcf?.postRefusalState &&
    (
      refusalRegisteredAtMs === undefined ||
      packet.tcf.postRefusalState.observedAtMs < refusalRegisteredAtMs
    )
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Post-refusal TCF state must be observed after refusal registration.",
      path: ["tcf", "postRefusalState", "observedAtMs"],
    });
  }
  if (
    packet.cancellation.requested !== (packet.cancellation.outcome !== "not_requested") ||
    packet.cancellation.requested !== (packet.cancellation.observedAtMs !== undefined)
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Cancellation outcome, request flag, and observation timestamp must agree.",
      path: ["cancellation"],
    });
  }
});

export const postRefusalEvidencePacketSchema = withRuntimeGraphCompatibility(postRefusalEvidencePacketBaseSchema, "post_reject");

function sameRetainedStorageIdentity(
  left: z.infer<typeof postRefusalStorageItemSchema>,
  right: z.infer<typeof postRefusalStorageItemSchema>,
) {
  if (left.identityHash !== undefined || right.identityHash !== undefined) {
    return left.identityHash !== undefined && left.identityHash === right.identityHash;
  }
  return left.storageType === right.storageType &&
    left.name === right.name &&
    left.hostname === right.hostname;
}

export const postRefusalLaneOutcomeSchema = z.object({
  contractVersion: z.literal("certscore.post_refusal_lane_outcome.v1"),
  verifiedClickReceipt: verifiedChoiceClickReceiptSchema.optional(),
  completedAt: z.string().datetime(),
  evidenceJoined: z.boolean(),
  maxTailWaitMs: z.number().int().min(0).max(30_000),
  status: z.enum(["joined", "not_applicable", "timed_out", "failed"]),
  // Bounded coordinator diagnostic only; never a consent observation.
  failureReason: z.enum(["evidence_validation_failed"]).optional(),
  limitationCode: z.enum([
    "reject_control_not_observed",
    "reject_path_timeout",
    "reject_path_worker_failed",
    "reject_path_incomplete_at_passive_barrier",
  ]).optional(),
}).superRefine((outcome, context) => {
  if (outcome.verifiedClickReceipt && (outcome.verifiedClickReceipt.action !== "reject" ||
      (outcome.status !== "timed_out" && outcome.status !== "failed") ||
      outcome.verifiedClickReceipt.completedAtMs > Date.parse(outcome.completedAt))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["verifiedClickReceipt"],
      message: "A verified click receipt must match its incomplete lane." });
  }
  if (outcome.failureReason && outcome.status !== "failed") context.addIssue({ code: z.ZodIssueCode.custom, message: "Failure detail requires a failed lane outcome.", path: ["failureReason"] });
  if (outcome.status === "joined" && (!outcome.evidenceJoined || outcome.limitationCode)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A joined Reject Path outcome must retain evidence without a coverage limitation.",
      path: ["evidenceJoined"],
    });
  }
  if (outcome.status !== "joined" && (outcome.evidenceJoined || !outcome.limitationCode)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A limited Reject Path outcome must not claim joined evidence and must retain a limitation code.",
      path: ["limitationCode"],
    });
  }
  if (
    outcome.status === "not_applicable" &&
    outcome.limitationCode !== "reject_control_not_observed"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "A non-applicable Reject Path outcome must be anchored to complete no-reject inventory.",
      path: ["limitationCode"],
    });
  }
  if (
    outcome.status !== "not_applicable" &&
    outcome.limitationCode === "reject_control_not_observed"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "No-reject-control disposition is valid only for a non-applicable Reject Path outcome.",
      path: ["limitationCode"],
    });
  }
});

export const postRefusalInteractionAuthorizationSchema = z.discriminatedUnion("kind", [
  z.object({
    authorizationId: z.literal("loopback_local_lab"),
    kind: z.literal("loopback"),
  }),
  z.object({
    authorizationId: z.literal("ergoveritas_owned_post_refusal_canary.v1"),
    kind: z.literal("owned_canary"),
  }),
  z.object({
    authorizationId: z.string().min(1).max(160),
    kind: z.literal("explicit_allowlist"),
    targets: z.array(z.object({
      hostname: z.string().min(1).max(255),
      pathPrefix: z.string().startsWith("/").max(300),
    })).min(1).max(24),
  }),
  z.object({
    authorizationId: z.literal("sharded_scan_exact_target.v1"),
    kind: z.literal("scan_target"),
    normalizedUrl: z.string().url().max(500),
    scanId: z.string().min(1).max(160),
  }),
  z.object({
    authorizationId: z.literal("sharded_scan_resolved_exact_target.v2"),
    kind: z.literal("scan_target_resolution"),
    maxRedirects: z.number().int().min(0).max(8).default(5),
    requestedUrl: z.string().url().max(500),
    resolutionTimeoutMs: z.number().int().min(250).max(5_000).default(1_500),
    scanId: z.string().min(1).max(160),
  }),
]);

const postRefusalConfirmationSchema = z.discriminatedUnion("kind", [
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
    kind: z.literal("tcf_purposes_denied"),
    purposeIds: z.array(z.number().int().min(1).max(24)).min(1).max(24).optional(),
  }),
  z.object({
    kind: z.literal("tcf_purposes_denied_or_cmp_cookie_changed"),
    purposeIds: z.array(z.number().int().min(1).max(24)).min(1).max(24).optional(),
    cookieName: z.string().min(1).max(160),
  }),
  z.object({
    kind: z.literal("tcf_purposes_denied_or_cmp_storage_changed"),
    purposeIds: z.array(z.number().int().min(1).max(24)).min(1).max(24).optional(),
    storageType: z.enum(["local_storage", "session_storage"]),
    key: z.string().min(1).max(160),
  }),
  z.object({
    kind: z.literal("tcf_purposes_denied_or_cmp_storage_keys_changed"),
    purposeIds: z.array(z.number().int().min(1).max(24)).min(1).max(24).optional(),
    storageType: z.enum(["local_storage", "session_storage"]),
    keys: z.array(z.string().min(1).max(160)).min(1).max(8),
  }),
]);

const postRefusalResolverConfigSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("canonical_cmp_registry"),
    recipeSetId: z.enum([
      "canonical-consent-control-reject-v23",
      "canonical-consent-control-reject-v8",
      "canonical-consent-control-reject-v9",
      "canonical-consent-control-reject-v15",
      "canonical-consent-control-reject-v16",
      "canonical-consent-control-reject-v17",
      "canonical-consent-control-reject-v19",
      "canonical-consent-control-reject-v20",
    ]),
  }),
  z.object({
    kind: z.literal("named_cmp"),
    cmpCanonicalName: z.string().min(1).max(120),
    confirmation: postRefusalConfirmationSchema,
  }),
]);

export const postRefusalLambdaDispatchConfigSchema = z.object({
  enabled: z.literal(true),
  rolloutMode: z.enum(["owned_canary", "all_eligible"]).default("owned_canary"),
  dispatchDelayMs: z.number().int().min(0).max(10_000).default(500),
  observationWindowMs: z.number().int().min(0).max(30_000).default(8_000),
  confirmationTimeoutMs: z.number().int().min(50).max(5_000).default(1_500),
  actionSearchTimeoutMs: z.number().int().min(0).max(15_000).default(1_500),
  resolver: postRefusalResolverConfigSchema,
  interactionAuthorization: postRefusalInteractionAuthorizationSchema,
}).superRefine((config, context) => {
  if (
    (config.interactionAuthorization.kind === "scan_target" ||
      config.interactionAuthorization.kind === "scan_target_resolution") &&
    config.rolloutMode !== "all_eligible"
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Ordinary exact-target authorization requires all_eligible Reject rollout mode.",
      path: ["rolloutMode"],
    });
  }
});

export const POST_REFUSAL_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION =
  "certscore.v2.lambda-post-refusal-evidence-descriptor.v1" as const;

export const postRefusalLambdaEvidenceDescriptorSchema = z.object({
  artifactOnly: z.literal(true),
  contractVersion: z.literal(POST_REFUSAL_LAMBDA_EVIDENCE_DESCRIPTOR_VERSION),
  generatedAt: z.string().datetime(),
  descriptorKind: z.literal("post_refusal_evidence_descriptor"),
  packetMetadata: z.object({
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    sizeBytes: z.number().int().positive(),
  }),
  packetPointer: z.string().startsWith("s3://").max(1_024),
  parentDispatchSha256: z.string().regex(/^[a-f0-9]{64}$/),
  parentScanId: z.string().min(1).max(160),
  processor: z.literal("local-certscore-v2-dag-parallel-v1"),
  productionFindingIntegration: z.boolean(),
  refusalExercised: z.boolean(),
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
}).superRefine((message, context) => {
  if (message.status.startsWith("confirmed_") && !message.refusalExercised) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Confirmed post-refusal evidence must set refusalExercised=true.",
      path: ["refusalExercised"],
    });
  }
  if (!message.status.startsWith("confirmed_") && message.refusalExercised) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Unconfirmed post-refusal evidence must set refusalExercised=false.",
      path: ["refusalExercised"],
    });
  }
  if (message.status === "confirmed_clean" && message.observationCount !== 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Confirmed-clean post-refusal evidence cannot report observations.",
      path: ["observationCount"],
    });
  }
  if (message.status === "confirmed_observation" && message.observationCount === 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Confirmed-observation post-refusal evidence requires at least one observation.",
      path: ["observationCount"],
    });
  }
  if (!message.status.startsWith("confirmed_") && message.observationCount > 0) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Unconfirmed post-refusal evidence cannot report observations.",
      path: ["observationCount"],
    });
  }
});

export const POST_REFUSAL_REPORT_PROJECTION_VERSION =
  "certscore.post_refusal_report_projection.v1" as const;

const postRefusalReportActivityRowSchema = z.object({
  choiceRequestRole: postRefusalNetworkRequestSchema.shape.choiceRequestRole,
  method: postRefusalNetworkRequestSchema.shape.method,
  activityType: z.enum(["network_request", "storage_write"]),
  category: postRefusalNetworkRequestSchema.shape.purpose,
  consentState: z.literal("post_reject"),
  hostname: z.string().max(255).optional(),
  msAfterReject: z.number().int().nonnegative(),
  nonEssential: z.literal(true),
  requestId: z.string().max(120).optional(),
  storageIdentityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  storageName: z.string().max(180).optional(),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]).optional(),
  url: z.string().max(500).optional(),
  vendor: z.string().max(160).optional(),
});

const postRefusalReportPersistedStorageRowSchema = z.object({
  category: postRefusalNetworkRequestSchema.shape.purpose,
  exactIdentityVerified: z.boolean(),
  hostname: z.string().max(255).optional(),
  name: actionStorageNameSchema,
  storageIdentityHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  nonEssential: z.literal(true),
  sameValueHashVerified: z.literal(true),
  storageType: z.enum(["cookie", "local_storage", "session_storage"]),
  vendor: z.string().max(160).optional(),
}).superRefine(validateActionStorageName);

const postRejectScoringEvidenceSchema = z.object({
  version: z.literal("post_reject_scoring_evidence.v1"),
  actionDispatchedAtMs: z.number().int().nonnegative().optional(),
  preActionCapturedAtMs: z.number().int().nonnegative().optional(),
  postActionCapturedAtMs: z.number().int().nonnegative().optional(),
  requests: z.array(postRefusalNetworkRequestSchema).max(CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT),
  storageWrites: z.array(postRefusalStorageWriteSchema).max(48),
  preActionStorage: z.array(postRefusalStorageItemSchema).max(96),
  postActionStorage: z.array(postRefusalStorageItemSchema).max(96),
}).strict();

/** A compact join between the verified browser graph and the Reject request ledger. */
export const rejectIdentifierWitnessSchema = z.object({
  packetSha256: z.string().regex(/^[a-f0-9]{64}$/),
  cookieDomain: z.string().min(1).max(255),
  graphSha256: z.string().regex(/^[a-f0-9]{64}$/),
  requestNodeId: z.string().min(1).max(160),
  requestId: z.string().min(1).max(160),
  endpoint: z.string().url().max(2048),
  startedAtMs: z.number().int().nonnegative(),
  httpStatus: z.number().int().min(200).max(299),
  cookieName: z.string().min(1).max(180),
}).strict();
export const postRefusalReportProjectionSchema = z.object({
  sentIdentifierWitness: rejectIdentifierWitnessSchema.optional(),
  receiptAvailability: consentReceiptAvailabilitySchema.optional(),
  resolver: postRefusalResolverSchema.optional(),
  confirmationDiagnostics: consentConfirmationDiagnosticsSchema.optional(),
  passiveCmpDiagnostics: cmpPassiveDiagnosticsSchema.optional(),
  propertySaleSharingSource: propertySaleSharingSourceSchema.optional(),
  sourceIdentity:z.object({policyVersion:z.literal("post_reject_source_identity.v1"),scanId:z.string().min(1).max(160),targetSha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict().optional(),
  scoringEvidence: postRejectScoringEvidenceSchema.optional(),
  interactionDiagnostics: postRefusalInteractionDiagnosticsSchema.optional(),
  retainedActionTiming: retainedActionTimingSchema.optional(),
  storageCollectionDiagnostics: actionStoragePhaseDiagnosticsSchema.optional(),
  execution: choicePathExecutionSchema.optional(),
  verifiedClickReceipt: choiceClickReceiptProjectionSchema.optional(),
  registeredObservationCompletion: registeredObservationCompletionSchema.optional(),
  afterActionCapture: afterActionCaptureSchema.optional(),
  afterActionRequests: z.array(postRefusalNetworkRequestSchema.omit({ inFlightAtRefusalRegistration: true, msOffsetFromRefusal: true })).max(CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT).optional(),
  afterActionStorage: z.array(postRefusalStorageItemSchema).max(96).optional(),
  terminalDecisionEvidence: terminalConsentDecisionSchema.optional(),
  decisionEvidence: consentDecisionEvidenceSchema.optional(),
  captureCoverage: actionCaptureCoverageSchema.optional(),
  contractVersion: z.literal(POST_REFUSAL_REPORT_PROJECTION_VERSION),
  completedAt: z.string().datetime(),
  actionControlProof: consentActionControlProofSchema.optional(),
  evidenceDisposition: choicePathEvidenceDispositionSchema.shape.disposition,
  indeterminateReason: choicePathEvidenceDispositionSchema.shape.reasonCode,
  contradictionObserved: z.boolean(),
  limitations: z.array(z.string().max(240)).max(24).default([]),
  observationCount: z.number().int().nonnegative(),
  observationWindowMs: z.number().int().nonnegative(),
  packetSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  postRefusalActivity: z.array(postRefusalReportActivityRowSchema).max(48),
  preConsentStorageNotCleared: z.array(postRefusalReportPersistedStorageRowSchema).max(24),
  productionProjectable: z.boolean(),
  refusalExercised: z.boolean(),
  refusalRegisteredAtMs: z.number().int().nonnegative().optional(),
  registrationStatus: postRefusalRegistrationStatusSchema,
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
  validateClickReceiptProjection(projection, "reject", context);
  if (projection.verifiedClickReceipt && (projection.postRefusalActivity.length || projection.preConsentStorageNotCleared.length || projection.scoringEvidence ||
      projection.sentIdentifierWitness || projection.sourceIdentity || projection.propertySaleSharingSource ||
      projection.afterActionRequests || projection.afterActionStorage || projection.receiptAvailability ||
      projection.resolver || projection.retainedActionTiming ||
      projection.storageCollectionDiagnostics || projection.confirmationDiagnostics || projection.passiveCmpDiagnostics)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["verifiedClickReceipt"],
      message: "An execution-only receipt cannot carry post-click evidence." });
  }
  validateActionRetentionBudget({action:"reject",coverage:projection.captureCoverage,requestCount:projection.afterActionRequests?.length ?? 0,capture:projection.afterActionCapture},context);
  if (projection.receiptAvailability && (projection.receiptAvailability.action !== "reject" ||
    projection.receiptAvailability.sourcePacketSha256 !== projection.packetSha256)) {
    context.addIssue({code: z.ZodIssueCode.custom, path: ["receiptAvailability"], message: "Receipt availability must bind to this action and source packet."});
  }
  if(projection.propertySaleSharingSource && (projection.propertySaleSharingSource.scanId!==projection.sourceIdentity?.scanId || projection.propertySaleSharingSource.targetSha256!==projection.sourceIdentity?.targetSha256))
    context.addIssue({code:"custom",message:"Property disclosure source must bind to the Reject scan and target."});
  for(const row of projection.scoringEvidence?.requests ?? [])validateCaliforniaRejectRequest(row,context);
  for(const row of projection.afterActionRequests ?? [])validateCaliforniaRejectRequest(row,context);
  if (projection.registeredObservationCompletion && (
    projection.registeredObservationCompletion.action !== "reject" ||
    projection.registeredObservationCompletion.startedAtMs !== projection.refusalRegisteredAtMs ||
    projection.registeredObservationCompletion.requiredWindowMs !== projection.observationWindowMs ||
    projection.registrationStatus !== "confirmed" || !projection.refusalExercised ||
    (projection.registeredObservationCompletion.termination === "evidence_satisfied" && projection.observationCount === 0)
  )) context.addIssue({ code: z.ZodIssueCode.custom, path: ["registeredObservationCompletion"], message: "Registered completion must retain its action, registration and observation binding." });
  validateTerminalConsentDecision(projection.terminalDecisionEvidence, projection.afterActionCapture, projection.actionControlProof, "reject", context, registeredTerminalWindow(projection));
  validateTrustArcReloadReadback(projection, projection.retainedActionTiming?.actionDispatchedAtMs, context);
  validateChoicePathExecution(projection.execution, projection, "reject", context);
  validateRetainedActionTiming(projection.retainedActionTiming, projection, "reject", context);
  validateAfterActionProjection(projection.afterActionCapture, context, {
    action: "reject", proof: projection.actionControlProof,
    requests: projection.afterActionRequests, storage: projection.afterActionStorage,
  });
  for (const evidence of [projection.decisionEvidence, projection.terminalDecisionEvidence?.evidence]) {
    validateCookieYesLegacyProjectionProof(evidence?.cookieYesLegacyReceiptEvidence, projection, context);
    validateOsanoReceiptProjection(evidence?.osanoReceiptEvidence, projection, context);
  }
  const evidence = projection.decisionEvidence;
  const coverage = projection.captureCoverage;
  if (!evidence && !coverage) return; // Unchanged legacy projections stay readable.
  if (!evidence || !coverage || (projection.refusalExercised && (
    evidence.decision !== "denied" || evidence.basis !== "verified_state" ||
    evidence.observedAtMs !== projection.refusalRegisteredAtMs
  )) || (projection.productionProjectable && coverage.requestsDroppedAfterAction > 0)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Action projection must preserve verified decision and capture-coverage invariants." });
  }
});

export function projectPostRefusalEvidenceForReport(input: {
  packet: PostRefusalEvidencePacket;
  packetSha256?: string;
}) {
  const packet = postRefusalEvidencePacketSchema.parse(input.packet);
  if (packet.refusalRegistration.status === "confirmed" &&
    !hasSemanticConsentWitness(packet.refusalRegistration.witnesses)) {
    return projectPostRefusalEvidenceForReport({ ...input, packet: {
      ...packet, productionProjectable: false, observations: [],
      // These derived collections require registered refusal. Withhold them
      // from the neutral projection while preserving the original packet,
      // raw requests and storage snapshots; do not reparse invalid anchors.
      network: { ...packet.network, postRefusalNonEssentialRequests: [] },
      storage: { ...packet.storage, writesAfterRefusal: [], nonEssentialItemsPersistingAfterRefusal: [] },
      limitations: [...packet.limitations.slice(0, 23), "semantic_registration_unverified_legacy_packet"],
      refusalRegistration: { ...packet.refusalRegistration, status: "unconfirmed",
        refusalExercised: false, reason: "semantic_registration_unverified_legacy_packet" },
    } });
  }
  const confirmed = packet.refusalRegistration.status === "confirmed" &&
    packet.refusalRegistration.refusalExercised === true &&
    packet.refusalRegistration.refusalRegisteredAtMs !== undefined;
  const status = packet.refusalRegistration.status === "confirmed"
    ? packet.observations.length > 0 ? "confirmed_observation" : "confirmed_clean"
    : packet.refusalRegistration.status;
  const evidenceDisposition = deriveChoicePathEvidenceDisposition({
    status,
    actionExercised: packet.refusalRegistration.refusalExercised,
    controlProofVerified: packet.actionControlProof?.action === "reject",
    productionProjectable: packet.productionProjectable,
    limitations: packet.limitations,
  });
  const postRefusalActivity = confirmed
    ? [
        ...packet.network.postRefusalNonEssentialRequests
          .filter((request) =>
            request.nonEssential && request.method !== "OPTIONS" &&
            !request.inFlightAtRefusalRegistration &&
            typeof request.msOffsetFromRefusal === "number" &&
            request.msOffsetFromRefusal >= 0
          )
          .map((request) => ({
            activityType: "network_request" as const,
            ...(request.purpose ? { category: request.purpose } : {}),
            consentState: "post_reject" as const,
            ...(request.hostname ? { hostname: request.hostname } : {}),
            msAfterReject: request.msOffsetFromRefusal!,
            nonEssential: true as const,
            requestId: request.requestId,
            url: request.sanitizedUrl,
            ...(request.choiceRequestRole === "tag_library" || (request.choiceRequestRole && request.httpStatus !== undefined && request.httpStatus >= 200 && request.httpStatus < 300)
              ? {choiceRequestRole: request.choiceRequestRole, method: request.method} : {}),
            ...(request.vendor ? { vendor: request.vendor } : {}),
          })),
        ...packet.storage.writesAfterRefusal
          .filter((write) => write.nonEssential && write.msOffsetFromRefusal >= 0)
          .map((write) => ({
            activityType: "storage_write" as const,
            ...(write.purpose ? { category: write.purpose } : {}),
            consentState: "post_reject" as const,
            ...(write.hostname ? { hostname: write.hostname } : {}),
            msAfterReject: write.msOffsetFromRefusal,
            nonEssential: true as const,
            ...(write.storageIdentityHash
              ? { storageIdentityHash: write.storageIdentityHash }
              : {}),
            storageName: write.name,
            storageType: write.storageType,
            ...(write.vendor ? { vendor: write.vendor } : {}),
          })),
      ].slice(0, 48)
    : [];
  const preConsentStorageNotCleared = confirmed
    ? packet.storage.nonEssentialItemsPersistingAfterRefusal
        .filter((item) =>
          item.nonEssential &&
          item.identityHash !== undefined &&
          packet.observations.some((observation) =>
            observation.observationType === "pre_consent_storage_not_cleared" &&
            observation.storageType === item.storageType &&
            observation.storageName === item.name &&
            observation.hostname === item.hostname &&
            observation.storageIdentityHash === item.identityHash &&
            observation.storageValueHash === item.valueHash
          )
        )
        .map((item) => ({
          ...(item.purpose ? { category: item.purpose } : {}),
          exactIdentityVerified: item.identityHash !== undefined,
          ...(item.hostname ? { hostname: item.hostname } : {}),
          name: item.name,
          ...(item.name === "" ? { storageIdentityHash: item.identityHash } : {}),
          nonEssential: true as const,
          sameValueHashVerified: true as const,
          storageType: item.storageType,
          ...(item.vendor ? { vendor: item.vendor } : {}),
        }))
        .slice(0, 24)
    : [];

  const retainedActionTiming = retainActionTiming({ action: "reject", packetSha256: input.packetSha256,
      clickCompleted: packet.interactionDiagnostics?.click.outcome === "completed" && packet.actionControlProof?.action === "reject",
      actionDispatchedAtMs: packet.refusalRegistration.actionDispatchedAtMs,
      observationEndedAtMs: packet.timing.observationEndedAtMs ?? packet.afterActionCapture?.captureEndedAtMs, requests: packet.network.requests });

  const receiptAvailability = summarizeConsentReceiptAvailability(packet.consentReceiptCapture, input.packetSha256);
  const projection = postRefusalReportProjectionSchema.parse({
    ...(receiptAvailability ? {receiptAvailability} : {}),
    ...(packet.confirmationDiagnostics?.policyVersion === "consent_confirmation_diagnostics.v3" ? {resolver:packet.resolver} : {}),
    ...(packet.confirmationDiagnostics?.policyVersion === "consent_confirmation_diagnostics.v3" ? {confirmationDiagnostics:packet.confirmationDiagnostics} : {}),
    ...(packet.passiveCmpDiagnostics ? {passiveCmpDiagnostics:packet.passiveCmpDiagnostics} : {}),
    ...(packet.exactTargetSha256?{sourceIdentity:{policyVersion:"post_reject_source_identity.v1",scanId:packet.parentScanId ?? packet.scanId,targetSha256:packet.exactTargetSha256}}:{}),
    scoringEvidence: {
      version: "post_reject_scoring_evidence.v1",
      actionDispatchedAtMs: packet.refusalRegistration.actionDispatchedAtMs,
      preActionCapturedAtMs: packet.storage.preActionCapturedAtMs,
      postActionCapturedAtMs: packet.storage.postActionCapturedAtMs,
      requests: packet.network.requests.filter(row => packet.refusalRegistration.actionDispatchedAtMs !== undefined && row.startedAtMs >= packet.refusalRegistration.actionDispatchedAtMs),
      storageWrites: packet.storage.writesAfterRefusal,
      preActionStorage: packet.storage.preAction,
      postActionStorage: packet.storage.postAction,
    },
    ...(packet.interactionDiagnostics ? {
      interactionDiagnostics: projectActionInteractionDiagnostics(packet.interactionDiagnostics, input.packetSha256),
    } : {}),
    ...(retainedActionTiming ? { retainedActionTiming } : {}),
    registeredObservationCompletion: retainRegisteredObservationCompletion({
      action: "reject", registeredAtMs: packet.refusalRegistration.refusalRegisteredAtMs,
      productionProjectable: packet.productionProjectable, cancelled: packet.cancellation.requested,
      requestsDropped: packet.captureCoverage?.requestsDroppedAfterAction ?? 0,
      observationWindowMs: packet.observationWindowMs, observedDurationMs: packet.timing.observationMs,
      readyAtMs: packet.timing.observationEndedAtMs ?? packet.timing.readyAtMs, exitReason: packet.timing.observationExitReason,
      observationCount: packet.observations.length,
    }),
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
    contractVersion: POST_REFUSAL_REPORT_PROJECTION_VERSION,
    completedAt: packet.completedAt,
    ...(packet.actionControlProof ? { actionControlProof: packet.actionControlProof } : {}),
    evidenceDisposition: evidenceDisposition.disposition,
    indeterminateReason: evidenceDisposition.reasonCode,
    contradictionObserved: confirmed && packet.observations.some((observation) =>
      observation.observationType === "refusal_signal_contradicts_action"
    ),
    limitations: packet.limitations,
    observationCount: confirmed ? packet.observations.length : 0,
    observationWindowMs: packet.observationWindowMs,
    ...(input.packetSha256 ? { packetSha256: input.packetSha256 } : {}),
    postRefusalActivity,
    preConsentStorageNotCleared,
    productionProjectable: packet.productionProjectable && confirmed && Boolean(packet.actionControlProof),
    refusalExercised: confirmed,
    ...(confirmed ? { refusalRegisteredAtMs: packet.refusalRegistration.refusalRegisteredAtMs } : {}),
    registrationStatus: packet.refusalRegistration.status,
    resolverMethod: packet.resolver.method,
    status,
  });
  return postRefusalReportProjectionSchema.parse({ ...projection, execution: assessChoicePathExecution(projection, "reject") });
}

export const postRefusalReconciliationEnvelopeSchema = z.object({
  artifactVersion: z.literal("certscore.post_refusal_reconciliation.v1"),
  artifactOnly: z.literal(true),
  productionProjectable: z.literal(false),
  parentScanId: z.string().min(1).max(160),
  baseEvidenceSha256: z.string().regex(/^[a-f0-9]{64}$/),
  postRefusalPacketSha256: z.string().regex(/^[a-f0-9]{64}$/),
  createdAt: z.string().datetime(),
  status: z.enum([
    "confirmed_observation",
    "confirmed_clean",
    "unconfirmed",
    "not_attempted",
    "unsupported",
    "aborted",
  ]),
  disposition: z.enum([
    "joined_at_canonical_barrier",
    "not_joined",
  ]),
  observationCount: z.number().int().nonnegative(),
  refusalExercised: z.boolean(),
  limitations: z.array(z.string().max(240)).max(24).default([]),
}).superRefine((envelope, context) => {
  if (envelope.disposition === "joined_at_canonical_barrier" && !envelope.refusalExercised) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Only confirmed refusal evidence may join the canonical reconciliation barrier.",
      path: ["refusalExercised"],
    });
  }
});

export type PostRefusalRegistrationStatus = z.infer<typeof postRefusalRegistrationStatusSchema>;
export type PostRefusalResolver = z.infer<typeof postRefusalResolverSchema>;
export type PostRefusalRegistration = z.infer<typeof postRefusalRegistrationSchema>;
export type PostRefusalNetworkRequest = z.infer<typeof postRefusalNetworkRequestSchema>;
export type PostRefusalStorageItem = z.infer<typeof postRefusalStorageItemSchema>;
export type PostRefusalStorageWrite = z.infer<typeof postRefusalStorageWriteSchema>;
export type PostRefusalTcfState = z.infer<typeof postRefusalTcfStateSchema>;
export type PostRefusalObservation = z.infer<typeof postRefusalObservationSchema>;
export type PostRefusalInteractionDiagnostics = z.infer<typeof postRefusalInteractionDiagnosticsSchema>;
export type PostRefusalEvidencePacket = z.infer<typeof postRefusalEvidencePacketSchema>;
export type PostRefusalEvidencePacketInput = z.input<typeof postRefusalEvidencePacketSchema>;
export type PostRefusalLaneOutcome = z.infer<typeof postRefusalLaneOutcomeSchema>;
export type PostRefusalReconciliationEnvelope = z.infer<typeof postRefusalReconciliationEnvelopeSchema>;
export type PostRefusalInteractionAuthorization = z.infer<typeof postRefusalInteractionAuthorizationSchema>;
export type PostRefusalLambdaDispatchConfig = z.infer<typeof postRefusalLambdaDispatchConfigSchema>;
export type PostRefusalLambdaEvidenceDescriptor = z.infer<typeof postRefusalLambdaEvidenceDescriptorSchema>;
export type PostRefusalReportProjection = z.infer<typeof postRefusalReportProjectionSchema>;
