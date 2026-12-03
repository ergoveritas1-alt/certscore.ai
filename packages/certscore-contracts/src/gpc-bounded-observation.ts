import { z } from "zod";
import { propertySaleSharingSourceSchema, propertySaleSharingProofSchema } from "./property-sale-sharing.js";
const count = z.number().int().nonnegative();
const axis = z.enum(["opted_out", "not_opted_out", "unknown"]);
const gppAxis = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export const gpcRequestGppSchema = z.object({
  policyVersion: z.literal("gpp_request_decode.v1"),
  decoderVersion: z.literal("@iabgpp/cmpapi@3.2.0"),
  status: z.enum(["not_present", "decoded", "invalid", "unsupported", "limited"]),
  sectionIds: z.array(z.number().int().min(1).max(63)).max(32),
  applicableSections: z.array(z.number().int().min(-1).max(63)).max(8),
  sections: z.array(z.object({
    sectionId: z.union([z.literal(7), z.literal(8)]), version: z.union([z.literal(1), z.literal(2)]),
    saleNotice: gppAxis, sharingNotice: gppAxis, saleOptOut: gppAxis, sharingOptOut: gppAxis,
    targetedAdvertisingOptOut: gppAxis.nullable(), serviceProviderMode: gppAxis, gpc: z.boolean().nullable(),
  }).strict()).max(2),
  requestSignals: z.enum(["not_assessed", "consistent", "conflicting"]),
  cmpComparison: z.enum(["not_compared", "unavailable", "earlier_readback", "later_readback", "same_time_consistent", "same_time_conflicting"]),
  reasons: z.array(z.enum(["input_limit", "malformed_encoding", "unsupported_header", "unsupported_section_version", "duplicate_privacy_parameters",
    "invalid_fields", "missing_gpp", "missing_applicable_sections", "invalid_applicable_sections", "section_inventory_mismatch",
    "applicable_section_missing", "unsupported_applicable_section", "noncanonical_encoding", "us_privacy_conflict",
    "section_state_conflict", "gpc_delivery_disagrees", "cmp_sale_disagrees", "cmp_sharing_disagrees", "cmp_gpc_disagrees"])).max(20),
}).strict();
export type GpcRequestGpp = z.infer<typeof gpcRequestGppSchema>;
export const gppPropagationEvidenceSchema = z.object({
  contractVersion: z.literal("gpp_propagation_evidence.v1"),
  rows: z.array(z.object({
    evidenceId: z.string().min(1).max(160),
    reason: z.enum(["applicable_section_missing", "empty_gpp_after_observed_cmp_state"]),
    observedAtMs: count,
    applicableSections: z.array(z.union([z.literal(7),z.literal(8)])).min(1).max(2),
    cmpEvidence: z.object({ observedAtMs: count, sectionId: z.union([z.literal(7),z.literal(8)]),
      stateSha256: z.string().regex(/^[a-f0-9]{64}$/), gpc: z.literal(true) }).strict().optional(),
  }).strict()).max(100),
}).strict();
export type GppPropagationEvidence = z.infer<typeof gppPropagationEvidenceSchema>;
const activityByBasis = {
  endpoint_or_identity_unresolved: "unresolved",
  google_advertising_feature_identifier: "identified_advertising_collection",
  google_cookie_matching: "identity_sync",
  google_remarketing_audience: "audience_collection",
  google_advertising_conversion_identifier: "identified_advertising_collection",
  linkedin_hashed_email: "identified_advertising_collection",
  meta_advanced_matching_identifier: "identified_advertising_collection",
  linkedin_ads_identifier: "identified_advertising_collection",
  meta_pixel_identifier: "identified_advertising_collection",
  tiktok_pixel_identifier: "identified_advertising_collection",
  pinterest_tag_identifier: "identified_advertising_collection",
  snap_pixel_identifier: "identified_advertising_collection",
  reddit_pixel_identifier: "identified_advertising_collection",
  microsoft_uet_identifier: "identified_advertising_collection",
  adobe_identity_mapping: "identity_sync",
  criteo_first_party_identity: "identity_sync",
  amazon_identity_sync: "identity_sync",
  pubmatic_cookie_sync: "identity_sync",
  trade_desk_identity_mapping: "identity_sync",
  lotame_profile_mapping: "identity_sync",
  openx_identity_resolution: "identity_sync",
  index_exchange_bid_user_identifier: "identified_advertising_collection",
  magnite_exchange_bid_user_identifier: "identified_advertising_collection",
  magnite_bid_user_identifier: "identified_advertising_collection",
  owner_property_sale: "declared_sale_sharing_collection",
  owner_property_sharing: "declared_sale_sharing_collection",
  owner_property_audience: "declared_sale_sharing_collection",
} as const;
export const saleSharingRequestQualificationSchema = z.object({
        policyVersion:z.enum(["ca_sale_sharing_qualification.v2", "ca_sale_sharing_qualification.v3", "ca_sale_sharing_qualification.v4-index-auction","ca_sale_sharing_qualification.v5-magnite-auction"]).optional(),
        activity: z.enum(["identity_sync", "audience_collection", "identified_advertising_collection", "declared_sale_sharing_collection", "unresolved"]),
        basis: z.enum(Object.keys(activityByBasis) as [keyof typeof activityByBasis, ...(keyof typeof activityByBasis)[]]),
        processingSignals: z.array(z.enum(["google_rdp", "google_npa", "google_limited_ads", "meta_ldu",
          "us_privacy_sale_opt_out", "gpp_unresolved", "privacy_signal_invalid", "gpp_opt_out", "gpp_service_provider", "privacy_signal_conflict"])).max(10),
        metaLduGeography: z.literal("automatic").optional(),
        gpp: gpcRequestGppSchema.optional(),
        propertyEvidence: propertySaleSharingProofSchema.optional(),
}).strict();
/** Shared closed activity/basis mapping; no finding qualification is inferred. */
export function gpcQualificationActivityForBasis(basis: keyof typeof activityByBasis) { return activityByBasis[basis]; }

const proofField = z.enum(["on", "off", "absent", "unrecognized"]);
const redditField = ["absent", "duplicate", "unknown", "unrecognized"] as const;
const vendorProcessingSchema = z.discriminatedUnion("kind", [
  z.object({kind: z.literal("reddit_pixel"), coverage: z.enum(["complete", "body_unavailable", "unsupported_body", "limited", "invalid_query"]),
    dpm: z.enum(["ldu", ...redditField]), dpcc: z.enum(["US", "other", ...redditField]), dprc: z.enum(["CA", "other", ...redditField])}).strict(),
  z.object({kind: z.literal("microsoft_uet"), query: z.object({
    adStorage: z.enum(["granted", "denied", "absent", "unrecognized"]),
    eventType: z.enum(["page_load", "custom", "absent", "unrecognized"]),
    clickId: z.enum(["present", "absent", "unrecognized"]),
  }).strict().nullable()}).strict(),
  z.object({kind: z.literal("google_remarketing"), query: z.object({rdp: proofField, npa: proofField, ltd: proofField}).strict().nullable()}).strict(),
  z.object({kind: z.literal("meta_pixel"), coverage: z.enum(["inspected", "unsupported_body", "unavailable", "truncated"]),
    ldu: z.enum(["declared", "explicit_empty", "absent", "unknown"])}).strict(),
]);

const evidenceRef = z.string().regex(/^[a-f0-9]{32}$/);
export const gpcRequestLevelProofRowSchema = z.object({
  evidenceId: z.string().regex(/^net_\d+$/), responseEvidenceId: z.string().regex(/^resp_\d+$/),
  sharedRequestId: evidenceRef.optional(),
  entityId: z.string().regex(/^ent_[a-f0-9]{12}$/), secGpc: z.literal("1"),
  observedAtMs: count, responseAtMs: count, httpStatus: z.number().int().min(200).max(399),
  basis: saleSharingRequestQualificationSchema.shape.basis,
  processing: z.object({gppStatus: gpcRequestGppSchema.shape.status.optional(),
    signals: saleSharingRequestQualificationSchema.shape.processingSignals,
    headers: z.enum(["complete", "unavailable", "limited", "not_inspected"]),
    body: z.enum(["complete", "absent", "unavailable", "limited", "unsupported", "not_inspected"]),
    vendor: vendorProcessingSchema.optional(),
  }).strict(),
  cmpRequestStartMs: count.optional(),
  priorGpp: z.object({sampleAtMs: count, source: z.enum(["ping", "listener"]),
    sectionId: z.union([z.literal(7), z.literal(8)]).optional(),
    gpc: z.enum(["received", "not_received", "unknown"]), sale: axis, sharing: axis}).strict().optional(),
  priorCookiebot: z.object({sampleAtMs: count, source: z.enum(["sdk_load", "dom_content_loaded", "consent_ready", "accept", "decline"]),
    marketing: z.boolean().nullable(), hasResponse: z.boolean().nullable()}).strict().optional(),
  sourceMatches: z.array(z.object({evidenceId: evidenceRef, kind: z.enum(["exact", "reddit_cookie_component"]),
    cookie: z.enum(["_rdt_uuid", "_uetvid", "_fbp", "_fbc"]).optional(),
    via: z.enum(["query", "path", "body", "header", "redirect"])}).strict()).max(4),
  sequence: z.literal("identified_collection_after_recorded_opt_out").optional(),
}).strict();
export type GpcRequestLevelProofRow = z.infer<typeof gpcRequestLevelProofRowSchema>;

export const gpcPassiveCmpIdentitySchema = z.object({
  provider: z.enum(["OneTrust", "Sourcepoint"]),
  source: z.enum(["gpp_registered_cmp_id", "cmp_script_request"]),
}).strict();

/** Facts within a retained window. Completion is never an opt-out or compliance decision. */
export const gpcBoundedObservationSchema = z.object({
  contractVersion: z.literal("certscore.gpc-bounded-observation.v1"),
  scanId: z.string().min(1).max(200).optional(),
  scope: z.literal("main_document_and_retained_http_requests"),
  status: z.enum(["complete", "limited", "unavailable"]),
  sourceSha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  sessionSha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  documentUrlSha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  positiveEvidence: z.object({ policyVersion: z.literal("gpc_positive_evidence.v1"), representativeDocument: z.boolean() }).strict().optional(),
  presenceEvidence: z.array(z.object({
    evidenceId:z.string().min(1).max(160), entityId:z.string().regex(/^ent_[a-f0-9]{12}$/), entity:z.string().min(1).max(200),
    purpose:z.enum(["analytics","advertising","marketing","session_replay","personalization","tag_management","consent_management","infrastructure","security"]), presenceBasis:z.enum(["service_request","cookie_snapshot"]),
    msFromAnchor:count, processingSignals:z.array(z.string().max(80)).max(12),
  }).strict()).max(32).optional(),
  delivery: z.object({ httpHeaderRetained: z.boolean(), mainNavigatorReadbackRetained: z.boolean(), fullContextVerified: z.boolean() }).strict(),
  semanticProbe: z.enum(["observed", "unsupported", "unavailable", "not_ready", "invalid", "incomplete"]),
  passiveCmpIdentity: gpcPassiveCmpIdentitySchema.extend({ observedAtMs: count }).optional(),
  // Latest explicit bit in the bounded listener history, at the event's own time.
  cmpEventReadback: z.object({
    source: z.literal("gpp_listener_ping_data.v1"),
    sectionId: z.union([z.literal(7), z.literal(8)]),
    received: z.boolean(),
    observedAtMs: count,
  }).strict().optional(),
  // Optional future producer fact. A missing legacy field has no inferred reason.
  // No callback timing, payload, document token or arbitrary diagnostic text.
  semanticReadiness: z.object({
    contractVersion: z.literal("certscore.gpc-semantic-readiness.v1"),
    reason: z.enum(["api_unavailable", "synchronous_ping_unavailable", "cmp_or_signal_not_ready"]),
    cmpStatusLoaded: z.boolean().nullable(),
    signalStatusReady: z.boolean().nullable(),
    observedAfterDocumentCommitMs: z.number().int().min(0).max(120_000),
  }).strict().optional(),
  registration: z.object({ basis: z.literal("current_recorded_state"), sale: axis, sharing: axis,
    cmpGpcSignal: z.enum(["received", "not_received", "unknown"]), causedByGpc: z.literal("not_established") }).strict(),
  cmpStatusReadback: z.object({
    source: z.enum(["visible_cmp_live_status", "visible_hubspot_gpc_notification", "visible_cookiebot_gpc_notification", "visible_trustarc_gpc_notification", "visible_trustarc_gpc_branch", "visible_onetrust_gpc_notification", "hubspot_applied_gpc", "trustarc_consent_request_gpc"]),
    observedAtMs: count,
  }).strict().optional(),
  acknowledgment: z.object({ observed: z.boolean(), captureComplete: z.boolean() }).strict(),
  requests: z.object({ count, withGpcHeaderCount: count.optional(), blockedBeforeTransmissionCount: count, complete: z.boolean(), fromMs: count.nullable(), documentCommittedAtMs: count.nullable(), throughMs: count.nullable(),
    classifiedCount: count, collectionCount: count,
    requestLevelProof: z.object({contractVersion: z.literal("gpc_request_level_proof.v1"), scoreEffect: z.literal("none"),
      identitySyncs: z.array(z.object({fromEvidenceId: gpcRequestLevelProofRowSchema.shape.evidenceId,
        toEvidenceId: gpcRequestLevelProofRowSchema.shape.evidenceId, match: z.literal("same_query_identifier")}).strict()).min(1).max(32).optional(),
      rows: z.array(gpcRequestLevelProofRowSchema).min(1).max(32)}).strict().optional(),
    collectionReview: z.object({
      policyVersion: z.enum(["gpc_collection_review.v1", "gpc_collection_review.v2-google-page-view"]),
      rows: z.array(z.object({
        sharedRequestId: z.string().regex(/^[a-f0-9]{32}$/).optional(),
        evidenceId: z.string().min(1).max(160), entityId: z.string().regex(/^ent_[a-f0-9]{12}$/),
        label: z.string().min(1).max(200), observedAtMs: count,
        purpose: z.enum(["analytics", "advertising", "marketing", "session_replay"]),
        measurement: z.enum(["google_ccm_document_page_view","openai_pixel_measurement"]).optional(),
        httpStatus: z.number().int().min(200).max(399),
        qualification: saleSharingRequestQualificationSchema,
      }).strict()).max(32),
    }).strict().optional(),
    advertisingCollectionCount: count.optional(),
    advertisingCollectionEvidenceIds: z.array(z.string().min(1).max(160)).max(100).optional(),
    gppPropagation: gppPropagationEvidenceSchema.optional(),
    // Optional only for historical records. New producers retain endpoint roles
    // and request-local processing declarations, without legal conclusions.
    advertisingCollectionQualification: z.object({
      policyVersion: z.enum(["gpc_sale_sharing_evidence.v1", "gpc_sale_sharing_evidence.v2", "gpc_sale_sharing_evidence.v3", "gpc_sale_sharing_evidence.v4", "gpc_sale_sharing_evidence.v5", "gpc_sale_sharing_evidence.v6-index-auction","gpc_sale_sharing_evidence.v7-auctions"]),
      rows: z.array(saleSharingRequestQualificationSchema.extend({evidenceId:z.string().min(1).max(160)})).max(100),
    }).strict().optional(),
    propertySaleSharingSource: propertySaleSharingSourceSchema.optional(),
    advertisingCollectionRecipients: z.object({
      contractVersion: z.literal("canonical_collection_recipients.v1"),
      resolverVersion: z.string().min(1).max(120),
      rows: z.array(z.object({ evidenceId: z.string().min(1).max(160),
        entityId: z.string().regex(/^ent_[a-f0-9]{12}$/), label: z.string().min(1).max(200),
        // Producer timestamp relative to the retained GPC worker visit start.
        observedAtMs: count.optional(),
      }).strict()).max(100),
    }).strict().optional(),
    evidenceIds: z.array(z.string().min(1).max(160)).max(100), samplesTruncated: z.boolean() }).strict(),
  limitationKeys: z.array(z.string().min(1).max(160)).max(32),
  scoreEffect: z.literal("none"), legalInterpretation: z.literal("not_assessed"),
}).strict().superRefine((o, ctx) => {
  const readiness = o.semanticReadiness;
  const statusReadback = o.cmpStatusReadback;
  if (statusReadback && !["hubspot_applied_gpc", "trustarc_consent_request_gpc"].includes(statusReadback.source) && !o.acknowledgment.observed)
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Displayed GPC readback requires a retained acknowledgment."});
  for (const readback of [o.cmpEventReadback, statusReadback, o.passiveCmpIdentity]) if (readback && (!o.scanId || !o.sourceSha256 || !o.sessionSha256 || !o.documentUrlSha256 ||
    !o.positiveEvidence?.representativeDocument || !o.delivery.httpHeaderRetained || !o.delivery.mainNavigatorReadbackRetained ||
    o.status === "unavailable" || o.semanticProbe === "incomplete" || o.requests.documentCommittedAtMs === null ||
    o.requests.throughMs === null || o.requests.fromMs === null ||
    readback.observedAtMs < Math.max(o.requests.documentCommittedAtMs, o.requests.fromMs) ||
    readback.observedAtMs > o.requests.throughMs))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"A CMP readback requires verified delivery and an observation inside its original document window."});
  if (readiness && ((readiness.reason === "api_unavailable"
      ? o.semanticProbe !== "unavailable" || o.status === "unavailable"
      : o.semanticProbe !== "not_ready" || o.status !== "limited") || !o.scanId ||
    !o.sourceSha256 || !o.sessionSha256 || !o.documentUrlSha256 ||
    o.requests.documentCommittedAtMs === null || o.requests.throughMs === null ||
    o.requests.documentCommittedAtMs + readiness.observedAfterDocumentCommitMs > o.requests.throughMs ||
    (readiness.reason !== "cmp_or_signal_not_ready"
      ? readiness.cmpStatusLoaded !== null || readiness.signalStatusReady !== null
      : readiness.cmpStatusLoaded === null || readiness.signalStatusReady === null ||
        readiness.cmpStatusLoaded && readiness.signalStatusReady)))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Availability diagnostics require a bound, timed observation with matching probe status and consistent readiness facts."});
  if (o.presenceEvidence?.some(row => !o.sourceSha256 || !o.sessionSha256 || !o.documentUrlSha256 ||
    !o.positiveEvidence?.representativeDocument || !o.delivery.httpHeaderRetained || !o.delivery.mainNavigatorReadbackRetained ||
    o.requests.documentCommittedAtMs === null || row.msFromAnchor < o.requests.documentCommittedAtMs ||
    (o.requests.throughMs === null || row.msFromAnchor > o.requests.throughMs)) ||
    new Set(o.presenceEvidence?.map(row=>row.evidenceId)).size !== (o.presenceEvidence?.length ?? 0))
    ctx.addIssue({code:"custom",message:"Presence evidence requires a bound GPC observation and distinct evidence references."});
  const review = o.requests.collectionReview;
  if (review && (new Set(review.rows.map(r => r.evidenceId)).size !== review.rows.length ||
    review.rows.length > o.requests.collectionCount || review.rows.some(r =>
      (r.measurement && (review.policyVersion !== "gpc_collection_review.v2-google-page-view" ||
        r.entityId !== (r.measurement === "openai_pixel_measurement" ? "ent_1a007e52f2d1" : "ent_7509263a9ab6") || r.purpose !== "advertising" || r.httpStatus >= 300)) ||
      !o.sourceSha256 || !o.sessionSha256 || !o.documentUrlSha256 || (!o.delivery.httpHeaderRetained || !o.delivery.mainNavigatorReadbackRetained) ||
      !o.positiveEvidence?.representativeDocument || o.requests.fromMs === null || o.requests.throughMs === null ||
      r.observedAtMs < Math.max(o.requests.fromMs, o.requests.documentCommittedAtMs ?? 0) || r.observedAtMs > o.requests.throughMs)))
    ctx.addIssue({code:z.ZodIssueCode.custom,message:"Collection review requires verified source, signal, document and timed successful collection."});
  const recipients = o.requests.advertisingCollectionRecipients;
  const qualification = o.requests.advertisingCollectionQualification;
  const requestProof = o.requests.requestLevelProof;
  if (requestProof && (!o.scanId || !o.sourceSha256 || !o.sessionSha256 || !o.documentUrlSha256 ||
    !o.positiveEvidence?.representativeDocument || !o.delivery.httpHeaderRetained || !o.delivery.mainNavigatorReadbackRetained ||
    new Set(requestProof.rows.map(row => row.evidenceId)).size !== requestProof.rows.length ||
    new Set(requestProof.rows.map(row => row.responseEvidenceId)).size !== requestProof.rows.length || requestProof.rows.some(row => {
      const reviewed = review?.rows.find(r => r.evidenceId === row.evidenceId);
      const recipient = recipients?.rows.find(r => r.evidenceId === row.evidenceId);
      const role = qualification?.rows.find(r => r.evidenceId === row.evidenceId) ?? reviewed?.qualification;
      return !role || (!reviewed && !recipient) || row.basis !== role.basis ||
        row.entityId !== (reviewed ?? recipient)?.entityId || row.observedAtMs !== (reviewed ?? recipient)?.observedAtMs ||
        Boolean(reviewed && (reviewed.httpStatus !== row.httpStatus || reviewed.sharedRequestId !== row.sharedRequestId)) ||
        row.processing.gppStatus !== role.gpp?.status || row.processing.signals.join() !== role.processingSignals.join() ||
        o.requests.documentCommittedAtMs === null || o.requests.throughMs === null || row.observedAtMs < o.requests.documentCommittedAtMs ||
        row.responseAtMs < row.observedAtMs || row.responseAtMs > o.requests.throughMs ||
        [row.priorGpp, row.priorCookiebot].some(sample => sample && (row.cmpRequestStartMs === undefined ||
          sample.sampleAtMs < o.requests.documentCommittedAtMs! || sample.sampleAtMs >= row.cmpRequestStartMs ||
          row.cmpRequestStartMs > o.requests.throughMs!)) ||
        Boolean(row.sequence && (!row.priorGpp || !(row.priorGpp.sale === "opted_out" || row.priorGpp.sharing === "opted_out") || !isQualifyingSaleSharingRequest(role)));
    }) || requestProof.identitySyncs?.some((link, index, links) => {
      const from = requestProof.rows.find(row => row.evidenceId === link.fromEvidenceId);
      const to = requestProof.rows.find(row => row.evidenceId === link.toEvidenceId);
      return !from || !to || from.entityId === to.entityId || !from.sharedRequestId || !to.sharedRequestId ||
        from.sharedRequestId === to.sharedRequestId || gpcQualificationActivityForBasis(from.basis) !== "identity_sync" ||
        ![301,302,303,307,308].includes(from.httpStatus) || to.httpStatus >= 300 || from.responseAtMs > to.responseAtMs || from.observedAtMs > to.observedAtMs ||
        links.slice(0,index).some(previous => previous.fromEvidenceId === link.fromEvidenceId && previous.toEvidenceId === link.toEvidenceId);
    }))) ctx.addIssue({code: "custom", message: "Request proof requires a bound response, applicable prior CMP evidence and the same canonical request qualification."});
  const propagation = o.requests.gppPropagation;
  const propertySource = o.requests.propertySaleSharingSource;
  if (propertySource && (!["gpc_sale_sharing_evidence.v5","gpc_sale_sharing_evidence.v6-index-auction","gpc_sale_sharing_evidence.v7-auctions"].includes(qualification?.policyVersion??"") || propertySource.scanId!==o.scanId) ||
    qualification?.rows.some(row => {
      const property = row.propertyEvidence, declared = row.activity==="declared_sale_sharing_collection";
      if (declared !== Boolean(property)) return true;
      if (!property) return false;
      const declaration = propertySource?.declarations.find(d=>d.declarationId===property.declarationId);
      const recipient = recipients?.rows.find(r=>r.evidenceId===row.evidenceId);
      return !["gpc_sale_sharing_evidence.v5","gpc_sale_sharing_evidence.v6-index-auction","gpc_sale_sharing_evidence.v7-auctions"].includes(qualification.policyVersion) || !declaration ||
        declaration.basis!==row.basis || declaration.propertyIdSha256!==property.propertyIdSha256 ||
        declaration.entityId!==recipient?.entityId || property.sourceBundleSha256!==propertySource?.sourceBundleSha256;
    })) ctx.addIssue({code:z.ZodIssueCode.custom,message:"Property collection requires a same-scan source-bound declaration and recipient."});
  if (propagation && (!["gpc_sale_sharing_evidence.v2", "gpc_sale_sharing_evidence.v3", "gpc_sale_sharing_evidence.v4", "gpc_sale_sharing_evidence.v5", "gpc_sale_sharing_evidence.v6-index-auction","gpc_sale_sharing_evidence.v7-auctions"].includes(qualification?.policyVersion ?? "") ||
    new Set(propagation.rows.map(row=>row.evidenceId)).size !== propagation.rows.length || propagation.rows.some(row=>{
      const request=qualification?.rows.find(q=>q.evidenceId===row.evidenceId);
      const recipient=recipients?.rows.find(r=>r.evidenceId===row.evidenceId);
      const gpp=request?.gpp;
      return !recipient || recipient.observedAtMs !== row.observedAtMs || !gpp || gpp.status !== "invalid" ||
        new Set(row.applicableSections).size !== row.applicableSections.length ||
        (row.reason === "applicable_section_missing"
          ? Boolean(row.cmpEvidence) || gpp.reasons.length !== 1 || !gpp.reasons.includes("applicable_section_missing") ||
            row.applicableSections.some(id=>!gpp.applicableSections.includes(id) || gpp.sectionIds.includes(id))
          : !row.cmpEvidence || row.cmpEvidence.observedAtMs > row.observedAtMs ||
            o.requests.documentCommittedAtMs === null || row.cmpEvidence.observedAtMs < o.requests.documentCommittedAtMs ||
            row.applicableSections.length !== 1 || row.applicableSections[0] !== row.cmpEvidence.sectionId ||
            gpp.reasons.length !== 2 || !gpp.reasons.includes("missing_gpp") || !gpp.reasons.includes("missing_applicable_sections"));
    }))) ctx.addIssue({code:z.ZodIssueCode.custom,message:"GPP propagation evidence must bind to verified request diagnostics and prior same-document CMP evidence."});
  if (qualification && (!recipients || qualification.rows.length !== recipients.rows.length ||
    new Set(qualification.rows.map(row => row.evidenceId)).size !== qualification.rows.length ||
    qualification.rows.some(row => !recipients.rows.some(recipient => recipient.evidenceId === row.evidenceId) ||
      (qualification.policyVersion==="gpc_sale_sharing_evidence.v7-auctions" ? row.policyVersion!==(row.basis==="magnite_exchange_bid_user_identifier"?"ca_sale_sharing_qualification.v5-magnite-auction":row.basis==="index_exchange_bid_user_identifier"?"ca_sale_sharing_qualification.v4-index-auction":"ca_sale_sharing_qualification.v3") : qualification.policyVersion==="gpc_sale_sharing_evidence.v6-index-auction" ? row.policyVersion!==(row.basis==="index_exchange_bid_user_identifier"?"ca_sale_sharing_qualification.v4-index-auction":"ca_sale_sharing_qualification.v3") : qualification.policyVersion==="gpc_sale_sharing_evidence.v5" ? row.policyVersion!=="ca_sale_sharing_qualification.v3" : qualification.policyVersion==="gpc_sale_sharing_evidence.v4" ? row.policyVersion!=="ca_sale_sharing_qualification.v2" : row.policyVersion!==undefined) ||
      row.basis==="index_exchange_bid_user_identifier"&&!["gpc_sale_sharing_evidence.v6-index-auction","gpc_sale_sharing_evidence.v7-auctions"].includes(qualification.policyVersion) ||
      row.basis==="magnite_exchange_bid_user_identifier"&&qualification.policyVersion!=="gpc_sale_sharing_evidence.v7-auctions" ||
      new Set(row.processingSignals).size !== row.processingSignals.length || row.activity !== activityByBasis[row.basis] ||
      (qualification.policyVersion !== "gpc_sale_sharing_evidence.v1" ? !row.gpp : Boolean(row.gpp)) ||
      (!["gpc_sale_sharing_evidence.v3","gpc_sale_sharing_evidence.v4","gpc_sale_sharing_evidence.v5", "gpc_sale_sharing_evidence.v6-index-auction","gpc_sale_sharing_evidence.v7-auctions"].includes(qualification.policyVersion) && ["linkedin_hashed_email", "meta_advanced_matching_identifier"].includes(row.basis)) ||
      row.gpp && (new Set(row.gpp.sectionIds).size !== row.gpp.sectionIds.length ||
        new Set(row.gpp.applicableSections).size !== row.gpp.applicableSections.length ||
        new Set(row.gpp.sections.map(section => section.sectionId)).size !== row.gpp.sections.length ||
        row.gpp.sections.some(section => !row.gpp!.sectionIds.includes(section.sectionId) || !row.gpp!.applicableSections.includes(section.sectionId) || section.sectionId === 8 && section.version !== 1) ||
        row.gpp.status === "decoded" && (!row.gpp.sections.length || row.gpp.sections.length !== row.gpp.applicableSections.length || row.gpp.applicableSections.some(id => ![7,8].includes(id))) ||
        row.gpp.status !== "decoded" && (row.gpp.requestSignals !== "not_assessed" || row.gpp.cmpComparison !== "not_compared" || row.gpp.sections.length > 0) ||
        row.gpp.status === "decoded" && (row.gpp.requestSignals === "not_assessed" ||
          (row.gpp.requestSignals === "conflicting") !== row.gpp.reasons.some(code => ["us_privacy_conflict", "section_state_conflict"].includes(code)) ||
          (row.gpp.cmpComparison === "same_time_conflicting") !== row.gpp.reasons.some(code => code.startsWith("cmp_"))) ||
        row.gpp.status === "not_present" && (row.gpp.sectionIds.length > 0 || row.gpp.applicableSections.length > 0 || row.gpp.sections.length > 0))))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "GPC request qualification must bind exactly to retained collection recipients." });
  }
  if (recipients && (!o.requests.advertisingCollectionEvidenceIds ||
    recipients.rows.length !== o.requests.advertisingCollectionEvidenceIds.length ||
    new Set(recipients.rows.map(row => row.evidenceId)).size !== recipients.rows.length ||
    recipients.rows.some(row => !o.requests.advertisingCollectionEvidenceIds!.includes(row.evidenceId) ||
      row.observedAtMs !== undefined && (o.requests.fromMs === null || o.requests.throughMs === null ||
        row.observedAtMs < Math.max(o.requests.fromMs, o.requests.documentCommittedAtMs ?? 0) || row.observedAtMs > o.requests.throughMs)))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Recipient attribution must bind exactly to retained qualifying collection evidence." });
  }
  if ((o.status === "complete" && (!o.sourceSha256 || !o.sessionSha256 || !o.documentUrlSha256 ||
      !o.delivery.httpHeaderRetained || !o.delivery.mainNavigatorReadbackRetained || !o.requests.complete ||
      !["observed", "unsupported", "unavailable"].includes(o.semanticProbe) || o.limitationKeys.length > 0 ||
      o.requests.throughMs === null || o.requests.documentCommittedAtMs === null || o.requests.fromMs === null ||
      o.requests.throughMs - Math.max(o.requests.fromMs, o.requests.documentCommittedAtMs) < 250)) ||
    ((o.requests.advertisingCollectionCount !== undefined || o.requests.advertisingCollectionEvidenceIds !== undefined) &&
      (o.requests.advertisingCollectionCount === undefined || !o.requests.advertisingCollectionEvidenceIds ||
       o.requests.advertisingCollectionCount > o.requests.collectionCount ||
       o.requests.advertisingCollectionEvidenceIds.length !== Math.min(100,o.requests.advertisingCollectionCount) ||
       new Set(o.requests.advertisingCollectionEvidenceIds).size !== o.requests.advertisingCollectionEvidenceIds.length)) ||
    o.requests.blockedBeforeTransmissionCount > o.requests.count ||
    (o.requests.withGpcHeaderCount !== undefined && (!o.sessionSha256 || o.requests.withGpcHeaderCount > o.requests.count - o.requests.blockedBeforeTransmissionCount)) ||
    o.requests.collectionCount > o.requests.classifiedCount || o.requests.classifiedCount > o.requests.count - o.requests.blockedBeforeTransmissionCount ||
    o.requests.evidenceIds.length !== Math.min(100, o.requests.classifiedCount) ||
    new Set(o.requests.evidenceIds).size !== o.requests.evidenceIds.length ||
    o.requests.samplesTruncated !== (o.requests.classifiedCount > 100) ||
    (o.semanticProbe !== "observed" && (o.registration.sale !== "unknown" || o.registration.sharing !== "unknown" || o.registration.cmpGpcSignal !== "unknown"))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Bounded GPC observations require consistent retained facts and coverage." });
  }
});
export type GpcBoundedObservation = z.infer<typeof gpcBoundedObservationSchema>;

/** Select typed, supported activity. Historical records keep their original
 * collection semantics; this helper does not recompute facts or assign points. */
/** Shared current sale/sharing request qualification; declared restrictions
 * remain neutral even if a derived processing flag was omitted. Revised v2
 * retains NPA as context rather than a standalone exemption. */
export function isQualifyingSaleSharingRequest(row:z.infer<typeof saleSharingRequestQualificationSchema>):boolean {
 const gpp=row.gpp;
 if((row.basis==="magnite_exchange_bid_user_identifier")!==(row.policyVersion==="ca_sale_sharing_qualification.v5-magnite-auction"))return false;
 if((row.basis==="index_exchange_bid_user_identifier")!==(row.policyVersion==="ca_sale_sharing_qualification.v4-index-auction"))return false;
 if(row.activity==="unresolved" || row.activity!==activityByBasis[row.basis] || row.processingSignals.some(signal=>signal!=="google_npa" || !["ca_sale_sharing_qualification.v2","ca_sale_sharing_qualification.v3","ca_sale_sharing_qualification.v4-index-auction","ca_sale_sharing_qualification.v5-magnite-auction"].includes(row.policyVersion??"")) || !gpp)return false;
 if(row.activity==="declared_sale_sharing_collection" && (row.policyVersion!=="ca_sale_sharing_qualification.v3" || !row.propertyEvidence))return false;
 if(gpp.status==="not_present")return gpp.sectionIds.length===0 && gpp.applicableSections.length===0 && gpp.sections.length===0 &&
  gpp.requestSignals==="not_assessed" && gpp.cmpComparison==="not_compared" && gpp.reasons.length===0;
 return gpp.status==="decoded" && gpp.requestSignals==="consistent" && gpp.cmpComparison!=="same_time_conflicting" &&
  gpp.sections.length>0 && gpp.sections.length===gpp.applicableSections.length &&
  new Set(gpp.sections.map(section=>section.sectionId)).size===gpp.sections.length &&
  !gpp.reasons.some(reason=>["us_privacy_conflict","section_state_conflict","cmp_sale_disagrees","cmp_sharing_disagrees","cmp_gpc_disagrees"].includes(reason)) &&
  gpp.sections.every(section=>gpp.sectionIds.includes(section.sectionId) && gpp.applicableSections.includes(section.sectionId) &&
   section.saleOptOut!==1 && section.sharingOptOut!==1 && section.targetedAdvertisingOptOut!==1 && section.serviceProviderMode!==1);
}

export function gpcPolicyCollectionEvidenceIds(o: GpcBoundedObservation): string[] {
 const qualification=o.requests.advertisingCollectionQualification;
 return qualification?qualification.rows.filter(row=>qualification.policyVersion==="gpc_sale_sharing_evidence.v1"
  ? row.activity!=="unresolved" && row.processingSignals.length===0 : isQualifyingSaleSharingRequest(row)).map(row=>row.evidenceId)
  :o.requests.advertisingCollectionEvidenceIds??[];
}

export const GPC_REQUEST_FINDINGS = {
  gpc_collection_after_recorded_opt_out: "Identified collection after a recorded opt-out",
  gpc_outbound_gpp_opt_out_conflict: "Outbound GPP contradicts a recorded opt-out",
  gpc_cross_recipient_identity_sync: "Confirmed identity sync between distinct recipients",
} as const;
export type GpcRequestFindingId = keyof typeof GPC_REQUEST_FINDINGS;
export function isGpcRequestFindingId(id: string): id is GpcRequestFindingId {
  return Object.hasOwn(GPC_REQUEST_FINDINGS, id);
}

/** Select factual finding evidence from an already verified bounded observation. */
export function gpcRequestFindingEvidence(o: Pick<GpcBoundedObservation, "requests">) {
  const {requestLevelProof: proof, advertisingCollectionQualification: qualified, collectionReview: review} = o.requests;
  const collection: GpcRequestLevelProofRow[] = [];
  const contradictions: {
    row: GpcRequestLevelProofRow;
    sectionId: number;
    fields: ("sale" | "sharing")[];
  }[] = [];
  for (const row of proof?.rows ?? []) {
    const role = qualified?.rows.find(q => q.evidenceId === row.evidenceId) ?? review?.rows.find(q => q.evidenceId === row.evidenceId)?.qualification;
    if (!role || !row.priorGpp || row.cmpRequestStartMs === undefined || row.priorGpp.sampleAtMs >= row.cmpRequestStartMs) continue;
    const prior = row.priorGpp;
    if ((prior.sale === "opted_out" || prior.sharing === "opted_out") && row.sequence && isQualifyingSaleSharingRequest(role))
      collection.push(row);
    const gpp = role.gpp;
    if (!prior.sectionId || gpp?.status !== "decoded" || gpp.requestSignals !== "consistent") continue;
    const section = gpp.sections.find(s => s.sectionId === prior.sectionId && gpp.applicableSections.includes(s.sectionId));
    if (!section) continue;
    const fields = [] as ("sale" | "sharing")[];
    if (prior.sale === "opted_out" && section.saleNotice === 1 && section.saleOptOut === 2) fields.push("sale");
    if (prior.sharing === "opted_out" && section.sharingNotice === 1 && section.sharingOptOut === 2) fields.push("sharing");
    if (fields.length) contradictions.push({row, sectionId: section.sectionId, fields});
  }
  return {
    gpc_collection_after_recorded_opt_out: collection,
    gpc_outbound_gpp_opt_out_conflict: contradictions,
    gpc_cross_recipient_identity_sync: proof?.identitySyncs ?? [],
  };
}

export function describeGpcBoundedObservation(o: GpcBoundedObservation): string {
  const delivery = o.delivery.httpHeaderRetained && o.delivery.mainNavigatorReadbackRetained
    ? "GPC was observed on the main-document request and browser property."
    : "Main-document GPC delivery was not fully verified.";
  const state = o.registration.sale === "unknown" && o.registration.sharing === "unknown"
    ? "The CMP's sale/sharing opt-out state was unavailable."
    : `CMP-recorded sale state: ${o.registration.sale.replaceAll("_", " ")}; sharing state: ${o.registration.sharing.replaceAll("_", " ")}. GPC causation is not established.`;
  const activity = o.requests.classifiedCount > 0
    ? `Retained GPC request samples include ${o.requests.classifiedCount} classified advertising, marketing, analytics or replay requests, including ${o.requests.collectionCount} collection requests.`
    : o.requests.complete ? "No qualifying classified requests were identified in the retained GPC samples." : "Request coverage was limited.";
  return `${o.status === "complete" ? "Bounded GPC observation completed." : "Bounded GPC observation was limited."} ${delivery} ${state} ${activity}`;
}
