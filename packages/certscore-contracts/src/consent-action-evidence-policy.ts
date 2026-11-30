import {osanoReceiptEvidenceSchema,osanoReceiptDecision} from "./osano-consent-receipt";
import { complianzReceiptEvidenceSchema, complianzReceiptDecision } from "./complianz-consent-state";
import { cookieYesLegacyReceiptEvidenceSchema, cookieYesLegacyReceiptDecision } from "./cookieyes-legacy-consent-state";
import { z } from "zod";
import { oneTrustApplicabilityEvidenceSchema, verifiedOneTrustGroups, ONETRUST_COOKIE_BUNDLE_POLICY, oneTrustCookieProofVersion } from "./onetrust-applicability";

export const CONSENT_ACTION_CONFIRMATION_POLICY = "semantic_consent_registration.v2" as const;

/** Shared writer/packet/projection bound. Pre-action capture remains at 96;
 * additional capacity is reserved for directly observed post-click requests.
 * This does not change capture windows or make overflow complete.
 */
export const CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT = 192;
export const CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT = 384;
export const ACCEPT_REQUEST_RETENTION_POLICY = "priority_bounded_action_requests.v3-accept384" as const;
export const CONSENT_ACTION_RETENTION_OVERFLOW_EVALUATION_LIMIT = 256;

const oneTrustGroupId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const sha256 = z.string().regex(/^[a-f0-9]{64}$/);
export const oneTrustGroupEvidenceSchema = z.object({
  policyVersion: z.enum(["onetrust_cookie_groups.v1", "onetrust_cookie_groups.v2", "onetrust_cookie_groups.v3-sdk-applicability", "onetrust_cookie_groups.v4-effective-categories", "onetrust_cookie_groups.v5-active-scope", "onetrust_cookie_groups.v6-declared-bundle"]),
  applicability: oneTrustApplicabilityEvidenceSchema.optional(),
  cookieIdentitySha256: sha256,
  beforeValueSha256: sha256,
  afterValueSha256: sha256,
  configurationSha256: sha256,
  baselineGroupIds: z.array(oneTrustGroupId).min(1).max(64),
  configuredGroupIds: z.array(oneTrustGroupId).min(1).max(64),
  groups: z.array(z.object({ id: oneTrustGroupId, alwaysActive: z.boolean(), consent: z.boolean() }).strict()).min(1).max(64),
}).strict().superRefine((proof, context) => {
  if (proof.policyVersion !== "onetrust_cookie_groups.v1" && proof.policyVersion !== "onetrust_cookie_groups.v2") {
    const applicability = proof.applicability;
    const effective = applicability ? verifiedOneTrustGroups(applicability) : [];
    if (applicability?.policyVersion===ONETRUST_COOKIE_BUNDLE_POLICY) {
      const bundle=applicability.inputs.groups.find(g=>g.type==="BRANCH");
      const flags=new Map(proof.groups.map(g=>[g.id,g.consent]));
      const children=applicability.inputs.groups.filter(g=>g.parentId===bundle?.id && effective.some(e=>e.id===g.id));
      if (!bundle || !children.length || proof.baselineGroupIds.length!==effective.length ||
          flags.get(bundle.id)!==children.every(g=>flags.get(g.id)===true)) {
        context.addIssue({code:z.ZodIssueCode.custom,message:"Bundle flag must agree with all applicable children under a complete baseline."});
      }
    }
    if (!applicability || oneTrustCookieProofVersion[applicability.policyVersion] !== proof.policyVersion || applicability.configurationSha256 !== proof.configurationSha256 ||
      effective.length !== proof.configuredGroupIds.length ||
      effective.some(g => !proof.configuredGroupIds.includes(g.id)) ||
      proof.groups.some(g => (effective.find(e => e.id === g.id)?.status === "always active") !== g.alwaysActive)) {
      context.addIssue({code:z.ZodIssueCode.custom,message:"SDK applicability must derive the complete retained effective group universe."});
    }
  } else if (proof.applicability) {
    context.addIssue({code:z.ZodIssueCode.custom,message:"Historical OneTrust evidence cannot acquire applicability semantics."});
  }
  if (proof.beforeValueSha256 === proof.afterValueSha256 ||
    new Set(proof.baselineGroupIds).size !== proof.baselineGroupIds.length ||
    new Set(proof.configuredGroupIds).size !== proof.configuredGroupIds.length ||
    (proof.policyVersion === "onetrust_cookie_groups.v1" && proof.configuredGroupIds.length !== proof.baselineGroupIds.length) ||
    proof.baselineGroupIds.some((id) => !proof.configuredGroupIds.includes(id)) ||
    new Set(proof.groups.map((group) => group.id)).size !== proof.groups.length ||
    proof.groups.length !== proof.configuredGroupIds.length ||
    proof.groups.some((group) => !proof.configuredGroupIds.includes(group.id) || (group.alwaysActive && !group.consent)) ||
    !proof.groups.some((group) => !group.alwaysActive)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "OneTrust decisions require fresh cookie state and complete stable group identities." });
  }
});
export type OneTrustGroupEvidence = z.infer<typeof oneTrustGroupEvidenceSchema>;

/** A dispatched control and a registered decision are separate observed facts. */
export const consentDecisionEvidenceSchema = z.object({
  policyVersion: z.literal(CONSENT_ACTION_CONFIRMATION_POLICY),
  decision: z.enum(["granted", "denied", "mixed", "unknown"]),
  basis: z.enum(["verified_state", "unverified"]),
  observedStateSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  observedAtMs: z.number().int().nonnegative().optional(),
  timestampBasis: z.enum(["instrumented_state_write", "verified_state_observed"]).optional(),
  tcfPurposeEvidence: z.object({
    policyVersion: z.literal("iab_tcf_sparse_purposes.v1"),
    tcfPolicyVersion: z.union([z.literal(4), z.literal(5)]),
    cmpId: z.number().int().min(1).max(4095),
    cmpVersion: z.number().int().min(1).max(4095),
    explicitPurposeIds: z.array(z.number().int().min(1).max(24)).max(24).refine((ids) => new Set(ids).size === ids.length),
  }).strict().optional(),
  tcfApiSource: z.enum(["addEventListener", "getTCData"]).optional(),
  oneTrustGroupEvidence: oneTrustGroupEvidenceSchema.optional(),
  complianzReceiptEvidence: complianzReceiptEvidenceSchema.optional(),
  osanoReceiptEvidence: osanoReceiptEvidenceSchema.optional(),
  cookieYesLegacyReceiptEvidence: cookieYesLegacyReceiptEvidenceSchema.optional(),
}).strict().superRefine((evidence, context) => {
  if (evidence.basis === "verified_state" && (!evidence.observedStateSha256 || evidence.observedAtMs === undefined || !evidence.timestampBasis)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Verified decisions require a retained state hash and timestamp provenance." });
  }
  if (evidence.basis === "unverified" && evidence.decision !== "unknown") {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "An unverified state cannot claim a decoded decision." });
  }
  if (evidence.tcfPurposeEvidence && (evidence.basis !== "verified_state" || !evidence.tcfApiSource || evidence.oneTrustGroupEvidence)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "TCF purpose encoding requires verified API-source provenance." });
  }
  if (evidence.osanoReceiptEvidence) {
    const proof=evidence.osanoReceiptEvidence;
    if(evidence.basis!=="verified_state"||evidence.timestampBasis!=="instrumented_state_write"||
      evidence.oneTrustGroupEvidence||evidence.complianzReceiptEvidence||evidence.cookieYesLegacyReceiptEvidence||evidence.tcfPurposeEvidence||evidence.tcfApiSource||
      evidence.observedStateSha256!==proof.stateSha256||evidence.decision!==osanoReceiptDecision(proof))
      context.addIssue({code:z.ZodIssueCode.custom,message:"Osano decisions require exclusive complete receipt proof."});
  }
  if (evidence.complianzReceiptEvidence) {
    const proof = evidence.complianzReceiptEvidence;
    if (evidence.basis !== "verified_state" || evidence.timestampBasis !== "instrumented_state_write" ||
      evidence.oneTrustGroupEvidence || evidence.cookieYesLegacyReceiptEvidence || evidence.tcfPurposeEvidence || evidence.tcfApiSource ||
      evidence.observedStateSha256 !== proof.stateSha256 || evidence.decision !== complianzReceiptDecision(proof)) {
      context.addIssue({code:z.ZodIssueCode.custom, message:"Complianz decisions require their complete exclusive receipt proof."});
    }
  }
  if (evidence.cookieYesLegacyReceiptEvidence) {
    const proof = evidence.cookieYesLegacyReceiptEvidence;
    if (evidence.basis !== "verified_state" || evidence.timestampBasis !== "instrumented_state_write" ||
      evidence.oneTrustGroupEvidence || evidence.complianzReceiptEvidence || evidence.tcfPurposeEvidence || evidence.tcfApiSource ||
      evidence.observedStateSha256 !== proof.stateSha256 || evidence.decision !== cookieYesLegacyReceiptDecision(proof)) {
      context.addIssue({code: z.ZodIssueCode.custom, message: "Legacy CookieYes decisions require their exclusive complete current-category receipt proof."});
    }
  }
  if (evidence.oneTrustGroupEvidence) {
    const proof = evidence.oneTrustGroupEvidence;
    const optional = proof.groups.filter((group) => !group.alwaysActive);
    const decision = optional.every((group) => group.consent) ? "granted"
      : optional.every((group) => !group.consent) ? "denied" : "mixed";
    if (evidence.basis !== "verified_state" || evidence.tcfApiSource ||
      evidence.observedStateSha256 !== proof.afterValueSha256 || evidence.decision !== decision ||
      (proof.policyVersion !== "onetrust_cookie_groups.v1" && evidence.timestampBasis !== "instrumented_state_write")) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "OneTrust decision must match its retained cookie/configuration proof." });
    }
  }
});

export type ActionCaptureCoverage = {
  requestsDroppedBeforeAction: number;
  requestsDroppedAfterAction: number;
  postActionRetention?: {
    policyVersion: "priority_bounded_action_requests.v1" | "priority_bounded_action_requests.v2" | typeof ACCEPT_REQUEST_RETENTION_POLICY;
    requestsObserved: number; requestsRetained: number; replacements: number; priorityEvaluations: number;
    omitted: { delivery_asset: number; known_other: number; unknown: number; tracking: number; consent: number; document: number; unclassified: number };
  };
};
// Bound declaration size for the canonical bundle; retain strict validation.
export const actionCaptureCoverageSchema: z.ZodType<ActionCaptureCoverage> = z.object({
  requestsDroppedBeforeAction: z.number().int().nonnegative(),
  requestsDroppedAfterAction: z.number().int().nonnegative(),
  // Diagnostic accounting only. Summaries do not replace omitted evidence or
  // relax any existing completeness, finding or score eligibility gate.
  postActionRetention: z.object({
    policyVersion: z.enum(["priority_bounded_action_requests.v1", "priority_bounded_action_requests.v2", ACCEPT_REQUEST_RETENTION_POLICY]),
    requestsObserved: z.number().int().nonnegative(),
    requestsRetained: z.number().int().nonnegative().max(CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT),
    replacements: z.number().int().nonnegative(),
    priorityEvaluations: z.number().int().nonnegative().max(CONSENT_ACTION_RETENTION_OVERFLOW_EVALUATION_LIMIT),
    omitted: z.object({
      delivery_asset: z.number().int().nonnegative(), known_other: z.number().int().nonnegative(),
      unknown: z.number().int().nonnegative(), tracking: z.number().int().nonnegative(),
      consent: z.number().int().nonnegative(), document: z.number().int().nonnegative(),
      unclassified: z.number().int().nonnegative(),
    }).strict(),
  }).strict().optional(),
}).strict().superRefine((coverage, context) => {
  const summary = coverage.postActionRetention;
  if (!summary) return; // Historical packets retain their original coverage.
  if (summary.policyVersion !== ACCEPT_REQUEST_RETENTION_POLICY && summary.requestsRetained > CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT)
    context.addIssue({code: z.ZodIssueCode.custom, message: "Legacy request-retention policies retain their original 192-row bound."});
  const omitted = Object.values(summary.omitted).reduce((sum, count) => sum + count, 0);
  if (omitted !== coverage.requestsDroppedAfterAction || summary.replacements > omitted ||
    summary.requestsObserved !== summary.requestsRetained + omitted) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Priority retention must account for every observed and omitted request." });
  }
});

/** The larger inventory requires an explicit Accept-only producer policy.
 * Old/missing policy markers never inherit its capacity. */
export function validateActionRetentionBudget(input: {
  action: "accept" | "reject"; coverage?: ActionCaptureCoverage; requestCount: number;
  fullInventory?: boolean;
  capture?: {requestRetentionPolicy?: typeof ACCEPT_REQUEST_RETENTION_POLICY};
}, context: z.RefinementCtx) {
  const expanded = input.coverage?.postActionRetention?.policyVersion === ACCEPT_REQUEST_RETENTION_POLICY;
  const limit = expanded && input.action === "accept" ? CONSENT_ACCEPT_POST_CLICK_REQUEST_LIMIT : CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT;
  if ((expanded && input.action !== "accept") || input.requestCount > limit ||
    (expanded && input.requestCount > CONSENT_ACTION_POST_CLICK_REQUEST_LIMIT &&
      (input.fullInventory ? input.coverage!.postActionRetention!.requestsRetained !== input.requestCount
        : input.coverage!.postActionRetention!.requestsRetained < input.requestCount)) ||
    (input.capture && (input.capture.requestRetentionPolicy === ACCEPT_REQUEST_RETENTION_POLICY) !== expanded))
    context.addIssue({code:z.ZodIssueCode.custom, message:"Request capacity must bind to its action and original retention policy."});
}

// Legacy packets remain readable. A UI transition or an opaque receipt change
// is not semantic proof, regardless of a legacy writer's "confirmed" label.
export function hasSemanticConsentWitness(witnesses: Array<{
  witnessType: string;
  expectedState?: string;
  corroboratingOnly: boolean;
}>) {
  return witnesses.some((witness) => !witness.corroboratingOnly &&
    witness.witnessType !== "banner_transition" &&
    witness.expectedState !== "canonical_consent_refusal_state_written_after_action" &&
    !witness.expectedState?.includes("consent_surface") &&
    !witness.expectedState?.includes("consent_state_changed_after_"));
}

export type ConsentDecisionEvidence = z.infer<typeof consentDecisionEvidenceSchema>;
