import { googleRemarketingFlagsSchema } from "./gpc-identity.js";
import { z } from "zod";
import { gpcQualificationActivityForBasis, saleSharingRequestQualificationSchema } from "./gpc-bounded-observation.js";
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const row = z.object({
  sharedRequestId: z.string().regex(/^[a-f0-9]{32}$/).optional(),
  evidenceId: z.string().regex(/^[A-Za-z0-9_.:-]{1,160}$/), entityId: z.string().regex(/^ent_[a-f0-9]{12}$/),
  label: z.string().min(1).max(80), observedAfterDocumentCommitMs: z.number().int().min(0).max(5000),
  identifierActivity: z.enum(["identity_sync", "audience_collection", "identified_advertising_collection", "not_established"]),
  identifierBasis: saleSharingRequestQualificationSchema.shape.basis.nullable(),
  googleRemarketingFlags: googleRemarketingFlagsSchema.optional(),
  processing: z.enum(["privacy_context_observed", "no_supported_privacy_context_observed"]),
}).strict();
const side = z.object({
  coverage: z.literal("retained_sample"), identifierCoverage: z.enum(["url_only", "canonical_qualification"]),
  rowsTruncated: z.boolean(), rows: z.array(row).max(8),
}).strict();
const packet = z.object({
  contractVersion: z.literal("certscore.gpc-collection-comparison.v1"),
  scanId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/), durationMs: z.number().int().min(1).max(5000),
  sourceHashes: z.object({ baseline: hash, gpc: hash }).strict(),
  scope: z.literal("retained_successful_advertising_requests_in_matched_window"),
  baseline: side, gpc: side,
  scoreEffect: z.literal("none"), causedByGpc: z.literal("not_established"), legalInterpretation: z.literal("not_assessed"),
}).strict();
export interface GpcCollectionComparison extends z.infer<typeof packet> {}
export const gpcCollectionComparisonSchema: z.ZodType<GpcCollectionComparison> = packet.superRefine((p, ctx) => {
  if (p.sourceHashes.baseline === p.sourceHashes.gpc || p.baseline.identifierCoverage !== "url_only" || p.gpc.identifierCoverage !== "canonical_qualification" || serializedBytes(p) > 6144 ||
    [p.baseline, p.gpc].some(s => new Set(s.rows.map(r => r.evidenceId)).size !== s.rows.length ||
      s.rows.some(r => r.observedAfterDocumentCommitMs >= p.durationMs ||
        (r.googleRemarketingFlags !== undefined && r.identifierBasis !== "google_remarketing_audience") ||
        (r.identifierActivity === "not_established") !== (r.identifierBasis === null) ||
        r.identifierBasis !== null && gpcQualificationActivityForBasis(r.identifierBasis) !== r.identifierActivity)))
    ctx.addIssue({ code: "custom", message: "Bounded independent collection samples must fit the matched interval." });
});
function serializedBytes(value: unknown) { return new TextEncoder().encode(JSON.stringify(value)).byteLength; }

export function describeGpcCollectionComparison(p: GpcCollectionComparison, includeRecipients = true): string {
  const describe = (s: GpcCollectionComparison["baseline"]) => {
    const identified = s.rows.filter(r => r.identifierActivity !== "not_established").length;
    const restricted = s.rows.filter(r => r.processing === "privacy_context_observed").length;
    return `${s.rows.length} retained successful advertising collection request${s.rows.length === 1 ? "" : "s"}, including ${identified} with supported identifier or audience evidence${restricted ? `; ${restricted} with request-local privacy declarations or conflicts` : ""}${s.rowsTruncated ? " (sample capped)" : ""}`;
  };
  const recipients = (s: GpcCollectionComparison["baseline"]) => s.rows.length ? s.rows.map(r =>
    `${r.label} at +${r.observedAfterDocumentCommitMs} ms after document commit (${r.identifierActivity === "not_established" ? "identifier activity not established" : `${r.identifierActivity.replaceAll("_", " ")}; ${r.identifierBasis!.replaceAll("_", " ")}`}${r.processing === "privacy_context_observed" ? "; privacy declarations or conflicts observed" : ""})`).join("; ") : "no positive request retained in this sample";
  return `Within the matched ${p.durationMs} ms: without GPC, ${describe(p.baseline)}; with GPC, ${describe(p.gpc)}. These are retained samples; zero does not establish absence. Baseline identifier evidence uses retained URL fields; unavailable body/header evidence remains unassessed. Differences do not establish GPC causation, downstream sharing or honoring.${includeRecipients ? ` Sample recipients without GPC: ${recipients(p.baseline)}. With GPC: ${recipients(p.gpc)}.` : ""}`;
}

/** Original bytes are unavailable here; validate persisted bindings and compare
 * every GPC sample with the independently retained bounded observation. */
export function readBoundGpcCollectionComparison(value: unknown, response: {
  contractVersion?: string;
  comparison: { baselineArtifact: { sha256: string } | null; gpcArtifact: { sha256: string } | null };
  observation?: { scanId?: string; sourceSha256: string | null;
    positiveEvidence?: { representativeDocument: boolean };
    delivery: { httpHeaderRetained: boolean; mainNavigatorReadbackRetained: boolean };
    requests: { documentCommittedAtMs: number | null; throughMs: number | null;
      advertisingCollectionRecipients?: { rows: Array<{ evidenceId: string; entityId: string; label: string; observedAtMs?: number }> };
      advertisingCollectionQualification?: { rows: Array<{ evidenceId: string; activity: string; basis: string; policyVersion?: string; processingSignals: string[] }> } } };
}, scanId?: string): GpcCollectionComparison | undefined {
  const parsed = gpcCollectionComparisonSchema.safeParse(value), o = response.observation;
  if (!parsed.success || response.contractVersion !== "certscore.gpc-response-assessment.v3" || !o?.scanId || parsed.data.scanId !== o.scanId || scanId !== undefined && scanId !== parsed.data.scanId ||
    parsed.data.sourceHashes.baseline !== response.comparison.baselineArtifact?.sha256 ||
    parsed.data.sourceHashes.gpc !== response.comparison.gpcArtifact?.sha256 || o.sourceSha256 !== parsed.data.sourceHashes.gpc ||
    !o.positiveEvidence?.representativeDocument || !o.delivery.httpHeaderRetained || !o.delivery.mainNavigatorReadbackRetained ||
    o.requests.documentCommittedAtMs === null || o.requests.throughMs === null ||
    parsed.data.durationMs > o.requests.throughMs - o.requests.documentCommittedAtMs) return;
  if (parsed.data.gpc.identifierCoverage !== "canonical_qualification") return;
  for (const row of parsed.data.gpc.rows) {
    const recipient = o.requests.advertisingCollectionRecipients?.rows.find(r => r.evidenceId === row.evidenceId);
    const q = o.requests.advertisingCollectionQualification?.rows.find(r => r.evidenceId === row.evidenceId);
    const activity = q && ["identity_sync", "audience_collection", "identified_advertising_collection"].includes(q.activity) ? q.activity : "not_established";
    if (!recipient || !q || recipient.entityId !== row.entityId || recipient.label.slice(0, 80) !== row.label ||
      recipient.observedAtMs !== row.observedAfterDocumentCommitMs + o.requests.documentCommittedAtMs ||
      activity !== row.identifierActivity || (activity === "not_established" ? null : q.basis) !== row.identifierBasis || (q.processingSignals.length ? "privacy_context_observed" : "no_supported_privacy_context_observed") !== row.processing) return;
  }
  return parsed.data;
}
