import { z } from "zod";
import { gpcPassiveCmpIdentitySchema } from "./gpc-bounded-observation.js";
import { gpcArtifactPointerSchema, gpcResponseAssessmentV2Schema, gpcPrototypeCaptureBindingSchema } from "./gpc-observation";

export const GPC_OPT_OUT_PROTOTYPE_VERSION = "certscore.gpc-opt-out-assessment.prototype.v1" as const;
export const GPC_OPT_OUT_ADAPTER_VERSION = "gpc_usca_usnat_and_live_status.v5" as const;
// Exact current-visitor status messages only, in visible live-status elements
// inside a registered CMP scope. Policy promises and receipt wording are excluded.
export const GPC_STATUS_MESSAGES = [
  "Opt-Out Request Honored",
  "Your Global Privacy Control signal is honored.",
  "Your opt-out preference signal has been honored.",
  "The GPC signal is honored",
  "Opt-Out Signal Honored",
] as const;
// The retained HubSpot SDK renders this separate dialog for a detected GPC signal.
export const HUBSPOT_GPC_SELECTOR = '#hs-banner-parent #hs-banner-gpc[role="dialog"][aria-describedby="hs-banner-gpc-wording"] #hs-banner-gpc-wording';
export const HUBSPOT_GPC_MESSAGES = [
  "We’ve detected your Global Privacy Control (GPC) signal. Non-essential cookies have been disabled. Learn more in our Privacy Policy.",
  "Your GPC signal has been detected. While some cookies are necessary to make our website and services function properly, consent for all non-essential cookies has been automatically declined. You can change your preferences at any time. To learn more about the different cookies we use, check out our Cookie Policy.",
] as const;
export const TRUSTARC_GPC_SELECTOR = "#truste-consent-track #truste-gpc-signal";
export const TRUSTARC_GPC_BRANCH_SELECTOR = "#truste-consent-track #truste-consent-text .gpc-detected";
export const TRUSTARC_GPC_BRANCH_MESSAGE = "We have detected a Global Privacy Control signal from your browser and disabled Cookies used for targeted advertising, which may have also been considered a sale or sharing of your personal information.";
export const ONETRUST_GPC_NOTIFICATION_SELECTOR = "#onetrust-consent-sdk .ot-optout-signal #ot-pc-gpc-txt";
export const COOKIEBOT_GPC_SELECTOR = "#CybotCookiebotDialog .CybotCookiebotDialogGpcContainer .CybotCookiebotDialogGpcText";
export const EXPLICIT_VISITOR_GPC_MESSAGES = [
  "The GPC signal is honored", "Your Global Privacy Control signal is honored.", "GPC signal detected.",
] as const;
export const GPC_DIAGNOSTIC_CODES = [
  "ping_not_object", "gpp_version_unsupported", "cmp_status_not_loaded", "signal_status_not_ready",
  "duplicate_ping_callback", "synchronous_ping_unavailable", "api_unavailable",
  "applicable_sections_not_array", "section_list_not_array", "section_inventory_too_large",
  "duplicate_applicable_section", "duplicate_section_list_id", "no_supported_applicable_section",
  "ambiguous_applicable_sections", "applicable_section_missing_from_list", "parsed_section_missing",
  "subsection_shape_invalid", "section_version_invalid", "sale_notice_invalid", "sharing_notice_invalid",
  "sale_opt_out_invalid", "sharing_opt_out_invalid", "gpc_subsection_type_invalid", "gpc_subsection_type_missing", "gpc_subsection_type_conflict", "gpc_value_invalid",
  "flat_usca_section", "flat_usnat_section",
] as const;
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const time = z.number().int().nonnegative();
const codes = z.array(z.string().min(1).max(160)).max(32);
export const gpcUscaStateSchema = z.object({
  apiVersion: z.literal("1.1"), sectionId: z.literal(8), sectionVersion: z.literal(1),
  cmpStatus: z.literal("loaded"), signalStatus: z.literal("ready"),
  saleNotice: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  sharingNotice: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  saleOptOut: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  sharingOptOut: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  gpc: z.boolean().nullable(),
}).strict();
export const gpcUsNationalStateSchema = gpcUscaStateSchema.extend({
  sectionId: z.literal(7), sectionVersion: z.union([z.literal(1), z.literal(2)]),
}).strict();
const cookiebotCategoryState = z.object({hasResponse:z.boolean().nullable(), marketing:z.boolean().nullable()}).strict();
export const localCookiebotSampleSchema = z.object({atMs:time, source:z.enum(["sdk_load","dom_content_loaded","consent_ready","accept","decline"]),
  state:cookiebotCategoryState.nullable()}).strict();
export const localGpcRequestTimelineSchema = z.object({
  endedAtMs: time,
  cookiebot: z.object({complete:z.boolean(),samples:z.array(localCookiebotSampleSchema).max(12)}).strict().optional(),
  complete: z.boolean(),
  samples: z.array(z.object({
    atMs: time,
    source: z.enum(["ping", "listener"]),
    state: z.union([gpcUscaStateSchema, gpcUsNationalStateSchema]).nullable(),
  }).strict()).max(32),
}).strict().refine(t => t.samples.every((s,i,a) => s.atMs <= t.endedAtMs && (!i || a[i-1]!.atMs <= s.atMs)),
  "Local CMP sample times must be ordered and inside the monitoring window.");

export const gpcOptOutObservationSchema = z.object({
  contractVersion: z.literal("certscore.gpc-opt-out-observation.prototype.v1"),
  adapterVersion: z.union([z.literal("gpc_usca_and_live_status.v1"), z.literal("gpc_usca_usnat_and_live_status.v2"), z.literal("gpc_usca_usnat_and_live_status.v3"), z.literal("gpc_usca_usnat_and_live_status.v4"), z.literal(GPC_OPT_OUT_ADAPTER_VERSION)]),
  scanId: z.string().min(1).max(160), documentUrlSha256: hash,
  captureBinding: gpcPrototypeCaptureBindingSchema.nullable(),
  documentStartedAtMs: time, capturedAtMs: time, navigatorGpc: z.boolean().nullable(),
  gppStatus: z.enum(["observed", "unavailable", "not_ready", "unsupported", "invalid"]),
  gppDiagnostics: z.object({ reason: z.string().min(1).max(80), callbackCount: time,
    listenerPolicy: z.literal("gpp_listener_ping_data.v1").optional(),
    applicableSections: z.array(z.number().int()).max(4), sectionList: z.array(z.number().int()).max(33),
    diagnosticCodes: z.array(z.enum(GPC_DIAGNOSTIC_CODES)).max(8).optional(),
  }).strict().optional(),
  hubspotGpcApplied: z.literal(true).optional(),
  passiveCmpIdentity: gpcPassiveCmpIdentitySchema.optional(),
  acknowledgmentCaptureComplete: z.boolean().optional(),
  usca: gpcUscaStateSchema.nullable(), usnat: gpcUsNationalStateSchema.nullable().optional(), stateSha256: hash.nullable(),
  localCookiebotState: cookiebotCategoryState.optional(),
  localRequestTimeline: localGpcRequestTimelineSchema.optional(),
  stateTransitions: z.array(z.object({ observedAtMs: time,
    status: z.enum(["observed", "unsupported", "invalid", "not_ready"]),
    state: z.union([gpcUscaStateSchema, gpcUsNationalStateSchema]).nullable(), stateSha256: hash.nullable(),
    diagnosticCodes: z.array(z.enum(GPC_DIAGNOSTIC_CODES)).max(8).optional(),
  }).strict()).max(16).optional(),
  acknowledgment: z.array(z.discriminatedUnion("source", [z.object({
    cmp: z.string().min(1).max(100), scopeSelector: z.string().min(1).max(200),
    message: z.enum(GPC_STATUS_MESSAGES), source: z.literal("visible_cmp_live_status"),
  }).strict(), z.object({
    cmp: z.literal("HubSpot Consent Banner"), scopeSelector: z.literal(HUBSPOT_GPC_SELECTOR),
    message: z.enum(HUBSPOT_GPC_MESSAGES), source: z.literal("visible_hubspot_gpc_notification"),
  }).strict(), z.object({
    cmp: z.literal("TrustArc"), scopeSelector: z.literal(TRUSTARC_GPC_SELECTOR),
    message: z.enum(EXPLICIT_VISITOR_GPC_MESSAGES), source: z.literal("visible_trustarc_gpc_notification"),
  }).strict(), z.object({
    cmp: z.literal("TrustArc"), scopeSelector: z.literal(TRUSTARC_GPC_BRANCH_SELECTOR),
    message: z.literal(TRUSTARC_GPC_BRANCH_MESSAGE), source: z.literal("visible_trustarc_gpc_branch"),
  }).strict(), z.object({
    cmp: z.literal("OneTrust"), scopeSelector: z.literal(ONETRUST_GPC_NOTIFICATION_SELECTOR),
    message: z.literal("Opt-Out Request Honored"), source: z.literal("visible_onetrust_gpc_notification"),
  }).strict(), z.object({
    cmp: z.literal("Cookiebot"), scopeSelector: z.literal(COOKIEBOT_GPC_SELECTOR),
    message: z.literal("The GPC signal is honored"), source: z.literal("visible_cookiebot_gpc_notification"),
  }).strict()])).max(8),
  limitationKeys: codes,
}).strict().superRefine((p, ctx) => {
  if (p.stateTransitions?.some((row, i, all) => row.observedAtMs > p.capturedAtMs ||
    (i > 0 && row.observedAtMs < all[i - 1]!.observedAtMs) ||
    (row.status === "observed" ? !row.state || !row.stateSha256 : row.state !== null || row.stateSha256 !== null))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GPC transitions require consistent bounded state and monotonic timing." });
  }
  if (p.capturedAtMs < p.documentStartedAtMs ||
    (p.gppStatus === "observed") !== ((p.usca !== null || Boolean(p.usnat)) && p.stateSha256 !== null) ||
    (p.usca !== null && Boolean(p.usnat)) ||
    (p.gppStatus !== "observed" && (p.usca !== null || Boolean(p.usnat) || p.stateSha256 !== null))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GPC semantic observation must retain consistent state and timing." });
  }
});
export const retainedGpcOptOutObservationSchema = z.object({
  contractVersion: z.literal("certscore.retained-gpc-opt-out-observation.prototype.v1"),
  gpcArtifactSha256: hash,
  observation: gpcOptOutObservationSchema,
}).strict();
const facet = z.object({
  status: z.enum(["observed", "unknown"]), evidenceRefs: z.array(z.string().min(1).max(500)).max(100),
  limitationKeys: codes,
}).strict().superRefine((f, ctx) => {
  if (f.status === "observed" && !f.evidenceRefs.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Observed facets require retained evidence." });
});
export const gpcOptOutPrototypeSchema = z.object({
  contractVersion: z.literal(GPC_OPT_OUT_PROTOTYPE_VERSION),
  mode: z.literal("internal_only"), productionProjectable: z.literal(false),
  scoreEffect: z.literal("none"), legalInterpretation: z.literal("not_assessed"),
  scanId: z.string().min(1).max(160), generatedAt: z.string().datetime(),
  sources: z.array(z.union([
    gpcArtifactPointerSchema.extend({ kind: z.literal("runtime_bundle") }).strict(),
    gpcArtifactPointerSchema.omit({ lane: true }).extend({ kind: z.literal("semantic_readback"), gpcArtifactSha256: hash }).strict(),
  ])).max(3),
  documentUrlSha256: hash.nullable(),
  delivery: z.object({ http: facet, mainNavigator: facet, fullContext: facet }).strict(),
  registration: z.object({
    basis: z.literal("current_recorded_state"), causedByGpc: z.literal("not_established"),
    cmpGpcSignal: z.enum(["received", "not_received", "unknown"]),
    status: z.enum(["opt_out_recorded", "opt_out_not_recorded", "mixed_or_incomplete", "unknown"]),
    sale: z.enum(["opted_out", "not_opted_out", "unknown"]),
    sharing: z.enum(["opted_out", "not_opted_out", "unknown"]),
    observation: gpcOptOutObservationSchema.nullable(), evidenceRefs: z.array(z.string().max(500)).max(8),
    limitationKeys: codes,
  }).strict(),
  acknowledgment: facet,
  behavior: z.object({
    status: z.enum(["activity_observed", "no_qualified_activity_observed_in_capture", "unknown"]),
    captureComplete: z.boolean(), requestCount: time, collectionRequestCount: time,
    samplesTruncated: z.boolean(),
    requests: z.array(z.object({
      eventId: z.string().min(1).max(160), timestampMs: time,
      vendorObservationId: z.string().min(1).max(160), vendor: z.string().max(200),
      purpose: z.enum(["advertising", "marketing", "analytics", "session_replay"]),
      collectionEndpointObserved: z.boolean(),
    }).strict()).max(100),
    limitationKeys: codes,
  }).strict(),
  baselineComparison: gpcResponseAssessmentV2Schema.nullable(),
  substantiveEvidence: z.object({ registration: z.boolean(), collectionActivity: z.boolean() }).strict(),
  release: z.object({ eligible: z.literal(false), reasons: codes }).strict(),
}).strict().superRefine((a, ctx) => {
  const r = a.registration, b = a.behavior;
  const expected = r.sale === "opted_out" && r.sharing === "opted_out" ? "opt_out_recorded" :
    r.sale === "not_opted_out" && r.sharing === "not_opted_out" ? "opt_out_not_recorded" :
    r.observation ? "mixed_or_incomplete" : "unknown";
  const recordedState = r.observation?.usca ?? r.observation?.usnat;
  const expectedSignal = recordedState?.gpc === true ? "received" : recordedState?.gpc === false ? "not_received" : "unknown";
  const axis = (notice?: number, value?: number) => notice === 1 && value === 1 ? "opted_out" : notice === 1 && value === 2 ? "not_opted_out" : "unknown";
  if (r.status !== expected || r.cmpGpcSignal !== expectedSignal || (r.observation && (!r.evidenceRefs.length || a.delivery.http.status !== "observed")) ||
    r.sale !== axis(recordedState?.saleNotice, recordedState?.saleOptOut) ||
    r.sharing !== axis(recordedState?.sharingNotice, recordedState?.sharingOptOut) ||
    (a.delivery.fullContext.status === "observed" && (a.delivery.http.status !== "observed" || a.delivery.mainNavigator.status !== "observed")) ||
    (b.captureComplete && a.delivery.fullContext.status !== "observed") ||
    b.collectionRequestCount > b.requestCount || b.requests.length !== Math.min(100, b.requestCount) ||
    b.samplesTruncated !== (b.requestCount > 100) ||
    new Set(b.requests.map(x => x.eventId)).size !== b.requests.length ||
    (b.status === "activity_observed") !== (b.requestCount > 0) ||
    (b.status === "no_qualified_activity_observed_in_capture" && !b.captureComplete) ||
    a.substantiveEvidence.registration !== (r.sale !== "unknown" && r.sharing !== "unknown") ||
    a.substantiveEvidence.collectionActivity !== (b.collectionRequestCount > 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GPC prototype facets and completion counters must agree with retained evidence." });
  }
});
export type GpcOptOutObservation = z.infer<typeof gpcOptOutObservationSchema>;
export type GpcOptOutPrototype = z.infer<typeof gpcOptOutPrototypeSchema>;
