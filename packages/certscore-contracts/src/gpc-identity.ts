import { z } from "zod";
export const identitySourceSchema = z.union([z.enum(["sharedid", "liveramp", "id5", "uid2"]), z.string().regex(/^eid-[a-f0-9]{32}$/)]);
const sourceList = z.array(identitySourceSchema).max(16);
const ref = z.string().regex(/^[a-f0-9]{32}$/);
const domain = z.string().regex(/^[a-z0-9.-]{1,253}$/);
const ms = z.number().int().nonnegative();
export const identityNames = ["_sharedid", "_pubcid", "idl_env", "id5id", "uid2", "sharedid", "pubcid", "_uetvid", "_fbp", "_fbc"] as const;
export const redditUuidCookieName = "_rdt_uuid";
const redditWriteEvidence = z.object({
    domain, evidenceId: ref, msFromVisitStart: ms,
    writerScriptUrl: z.string().max(400).regex(/^https?:\/\/[a-z0-9.:-]+(?:\/[a-zA-Z_-]{1,32}\.js)?$/).nullable(),
}).strict();
const scanToken = z.string().regex(/^scan-[a-f0-9]{32}$/);
const redditJsonShape = z.enum(["object", "array", "scalar", "unavailable", "not_json_or_unsupported"]);
const redditEncodingMatch = z.object({urlEncoded: z.boolean(), base64Encoded: z.boolean()}).strict();
export const redditDigestAlgorithms = ["md5", "sha1", "sha256", "sha512"] as const;
export type RedditDigestAlgorithm = typeof redditDigestAlgorithms[number];
export const redditDigestNormalization = ["url_decode", "trim", "remove_uuid_hyphens", "lowercase", "uppercase"] as const;
const redditDigestVariantMatch = z.object({
    algorithm: z.enum(redditDigestAlgorithms),
    normalization: z.array(z.enum(redditDigestNormalization)).max(4),
    part: z.enum(["full", "prefix", "suffix"]),
}).strict();
export type RedditDigestVariantMatch = z.infer<typeof redditDigestVariantMatch>;
const redditDigestVariantMatches = z.array(redditDigestVariantMatch).max(32);
const redditDigestMatches = z.array(z.enum(redditDigestAlgorithms)).max(redditDigestAlgorithms.length);
const redditPostEvidenceId = z.string().regex(/^net_\d+$/);
const redditSessionJson = z.object({
    shape: redditJsonShape,
    fields: z.array(z.object({name: z.enum(["uuid", redditUuidCookieName]), tokenId: scanToken}).strict()).max(16),
}).strict();
const key = z.union([z.enum(identityNames), identitySourceSchema, z.string().regex(/^key-[1-9][0-9]?$/)]);
const flag = z.enum(["on", "off", "absent", "unrecognized"]);
export const googleRemarketingFlagsSchema = z.object({ rdp: flag, npa: flag, ltd: flag }).strict().nullable();
const presence = z.enum(["present", "absent", "unknown"]);
export const metaPixelFieldsSchema = z.object({
    coverage: z.enum(["inspected", "unsupported_body", "unavailable", "truncated"]),
    event: z.enum(["page_view", "view_content", "purchase", "lead", "other", "absent", "unknown"]),
    ldu: z.enum(["declared", "explicit_empty", "absent", "unknown"]),
    fbp: presence, fbc: presence, emailField: presence, phoneField: presence,
}).strict();
export const cmpRequestStateSchema = z.object({
    timing: z.enum(["prior", "observed_later", "order_unknown", "unknown"]),
    elapsedMs: ms.nullable(), sale: z.enum(["opted_out", "not_opted_out", "unknown"]),
    sharing: z.enum(["opted_out", "not_opted_out", "unknown"]),
    gpc: z.enum(["received", "not_received", "unknown"]),
}).strict();
const beaconFields = z.discriminatedUnion("endpoint", [
    z.object({
        endpoint: z.literal("microsoft_uet"),
        query: z.object({
            adStorage: z.enum(["granted", "denied", "absent", "unrecognized"]),
            eventType: z.enum(["page_load", "custom", "absent", "unrecognized"]),
            clickId: z.enum(["present", "absent", "unrecognized"]),
        }).strict().nullable(),
    }).strict(),
    z.object({
        endpoint: z.literal("google_remarketing"),
        query: googleRemarketingFlagsSchema,
    }).strict(),
]);
export const gpcIdentityVisitSchema = z.object({
    graphSha256: z.string().regex(/^[a-f0-9]{64}$/), documentRef: ref, tokenScopeRef: ref.optional(),
    scope: z.literal("bounded_main_document_visit"), settleCompleted: z.boolean(),
    checkpointMs: ms, coverage: z.literal("partial"),
    prebidReadbackReason: z.enum(["api_missing","methods_missing","call_failed_or_unsupported","partial","observed","checkpoint_unavailable"]).optional(),
    prebidStatus: z.enum(["observed", "partial", "not_available"]),
    matchCoverage: z.object({
        sourceCandidates: ms,
        requestCandidates: ms,
        retainedRequestCandidates: ms,
        verifiedRequestCandidates: ms,
    }).strict().optional(),
    // Optional on historical visits. A null query or HTTP status means unavailable.
    beaconRequests: z.array(z.object({
        evidenceId: ref, msFromVisitStart: ms, httpStatus: z.number().int().min(100).max(599).nullable(),
        secGpc: z.enum(["1", "absent", "unrecognized", "unknown"]), fields: beaconFields,
    }).strict()).max(32).optional(),
    requestEvidenceCoverage: z.object({ mainFrameNetworkRows: ms, missingNativeId: ms,
        withoutCheckpointGraphNode: ms, rejectedJoin: ms, omittedAtCap: ms }).strict().optional(),
    requestEvidence: z.array(z.object({
        sharedRequestId: ref, requestAtMs: ms, networkEvidenceId: z.string().regex(/^net_\d+$/),
        responseEvidenceId: z.string().max(160).nullable(),
        destinationDomain: domain, method: z.string().regex(/^[A-Z]{1,16}$/),
        secGpc: z.enum(["1","absent","unrecognized","unknown"]),
        httpStatus: z.number().int().min(100).max(599).nullable(),
        cmp: cmpRequestStateSchema, metaPixel: metaPixelFieldsSchema.optional(),
        matchedMetaCookies: z.array(z.enum(["_fbp","_fbc"])).max(2),
    }).strict()).max(100).optional(),
    configured: sourceList,
    idModules: z.array(z.object({ source: identitySourceSchema, count: z.number().int().min(1).max(64) }).strict()).max(16),
    writes: z.array(z.object({
        evidenceId: ref, name: key, storageArea: z.enum(["cookie", "localStorage", "sessionStorage"]),
        domain, msFromVisitStart: ms, writerScriptUrl: z.string().max(400).regex(/^https?:\/\/[a-z0-9.:-]+(?:\/[a-zA-Z_-]{1,32}\.js)?$/).nullable(),
        writerDomain: domain.nullable(), outcome: z.enum(["attempted", "native_call_returned", "native_call_failed", "blocked"])
    }).strict()).max(32),
    // The native setters returned. Session JSON tokens cover reviewed fields.
    redditCookieWrites: z.array(redditWriteEvidence.extend({name: z.literal(redditUuidCookieName), tokenId: scanToken})).max(16).optional(),
    redditUuidTrace: z.array(z.object({
        networkEvidenceId: redditPostEvidenceId,
        comparedCookieWriteEvidenceIds: z.array(ref).max(16),
        componentMatched: z.boolean().nullable(),
        pixelScriptEvidenceId: ref.nullable(),
        pixelScriptReview: z.enum(["reviewed", "different_build", "unavailable"]),
    }).strict()).max(32).optional(),
    redditCookiePostHashMatches: z.array(z.object({
        networkEvidenceId: redditPostEvidenceId,
        cookieWriteEvidenceIds: z.array(ref).min(1).max(16),
        algorithms: redditDigestMatches,
        variants: redditDigestVariantMatches.optional(),
    }).strict()).max(32).optional(),
    redditSessionStorageWrites: z.array(z.union([
        redditWriteEvidence.extend({jsonComparison: z.object({
            shape: redditJsonShape,
            postMatches: z.array(z.object({
                networkEvidenceId: redditPostEvidenceId, matched: z.boolean(),
            }).strict()).max(32),
            cookieMatched: z.boolean().nullable(),
            encodingMatches: z.object({
                posts: z.array(redditEncodingMatch.extend({
                    networkEvidenceId: redditPostEvidenceId,
                })).max(32),
                cookie: redditEncodingMatch.nullable(),
            }).strict().optional(),
            digestMatches: z.object({
                posts: z.array(z.object({
                    networkEvidenceId: redditPostEvidenceId, algorithms: redditDigestMatches,
                }).strict()).max(32),
                cookie: redditDigestMatches.nullable(),
            }).strict().optional(),
            digestVariantMatches: z.object({
                posts: z.array(z.object({
                    networkEvidenceId: redditPostEvidenceId, matches: redditDigestVariantMatches,
                }).strict()).max(32),
                cookie: redditDigestVariantMatches.nullable(),
            }).strict().optional(),
        }).strict()}),
        redditWriteEvidence.extend({json: redditSessionJson}),
        redditWriteEvidence.extend({tokenId: scanToken}), // Historical whole-value witness.
    ])).max(16).optional(),
    flows: z.array(z.object({
        tokenId: z.string().regex(/^(?:id-[1-9][0-9]?|scan-[a-f0-9]{32})$/), sourceKey: key, sourceOwnerDomain: domain.nullable(), destinationDomain: domain,
        destinationVendor: z.string().max(120).nullable(), via: z.enum(["query", "path", "body", "header", "redirect"]),
        metaField: z.enum(["fbp","fbc"]).optional(), sourceTiming: z.enum(["observed_by_request", "observed_later"]), msFromVisitStart: ms, evidenceId: ref, sourceEvidenceId: ref, syncEndpoint: z.boolean(), returnedToVendor: z.boolean()
    }).strict()).max(32)
}).strict();
export type GpcIdentityVisit = z.infer<typeof gpcIdentityVisitSchema>;
export type RedditSessionJson = z.infer<typeof redditSessionJson>;
export const gpcIdentityComparisonSchema = z.object({
    contractVersion: z.literal("certscore.gpc-identity-comparison.v1"),
    sourceHashes: z.object({ baseline: z.string().regex(/^[a-f0-9]{64}$/), gpc: z.string().regex(/^[a-f0-9]{64}$/) }).strict(),
    baseline: gpcIdentityVisitSchema, gpc: gpcIdentityVisitSchema,
    tokenScope: z.enum(["scan", "visit"]).optional(),
    diff: z.object({ baselineOnly: sourceList, observedInBoth: sourceList, gpcOnly: sourceList }).strict().nullable(),
    scoreEffect: z.literal("none")
}).strict();
