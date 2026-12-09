import { siteRejectCoverageSchema, type SiteRejectCoverage } from "@certscore/api-contracts";
import { projectSiteRejectPage, summarizeSiteRejectPages } from "./full-site-reject-coverage";
import { withdrawalAssessmentSchema, type WithdrawalPage } from "@certscore/api-contracts";
import { isKlaroLoopbackCanaryPage, localKlaroRejectReturnSchema, localRejectReturnSchema, type LocalKlaroRejectReturn, type LocalRejectReturn } from "@certscore/contracts";
import { readStartingPageWithdrawal, summarizeWithdrawalPages, withdrawalFinding, withdrawalScorePolicy } from "../../lib/scans/withdrawal-report";
import { californiaRejectReturnMismatchFinding } from "../../lib/scans/california-cross-page-reject-policy";
import { startingPageCrossPageRejectCaliforniaVisits } from "./cross-page-reject-california";
import { verifiedCrawlPageGraph } from "./runtime-evidence-graph-projection";
import { projectCrawlPageAssessment } from "./crawl-page-assessment";
import { hydrateChecklistPolicyEvidence } from "../../lib/scans/checklist-evidence-index";
import { projectVerifiedPostAcceptForms } from "../../lib/scans/post-accept-form-projection";
import { addAdditionalChoiceActivity, addSiteChoiceActivity, addSiteGpcActivity, siteChoiceActivitySchema, siteChoiceTimelineSchema, sitePageTimeline, type SiteChoiceTimeline } from "./full-site-choice-timeline";
import { projectActionResourceInventory } from "../../lib/scans/action-resource-inventory";
import { projectCaliforniaRegulatoryPriorities } from "../../lib/scans/california-regulatory-priorities";
import { crawlPageConsentControls, pageChoiceCounts, projectFullSiteChoiceEvidence } from "./full-site-choice-evidence";
import { reportConsentControlStates, siteConsentControlSchema } from "../../lib/scans/site-consent-controls";
import { deriveCaliforniaFullSiteScore, deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { retainedConsentAssessment } from "../../lib/scans/after-action-report-eligibility";
import { siteIntegrityPolicyForScoreVersion } from "../../lib/scans/site-integrity-score-policy";
import { EMBED_SCORE_ROW_IDS, mergeEmbedScoringEvidence } from "../../lib/scans/embed-scoring-evidence";
import { orderedEvidencePrefetch } from "./ordered-evidence-prefetch";
import { projectAdditionalPageSiteIntegrity } from "./site-integrity-projection";
import { projectAdditionalPageAccessibilityAudit } from "./accessibility-audit-projection";
import { selectSiteIntegrityFinding, siteIntegritySiteReportSchema, type SiteIntegritySiteReport } from "../../lib/scans/site-integrity-report";
import { retainedCookieInventoryIdentity } from "../../lib/scans/retained-cookie-inventory-identity";
import { canAssessRetainedCrawl } from "../../lib/scans/full-site-crawl-limitation";
import { projectSitewideEvidencePage, sitewideEvidencePageSchema, type SitewideEvidencePage } from "../../lib/scans/sitewide-evidence-index";
import { projectScanReportNoGo } from "../../lib/scans/scan-report-disposition";
import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { readCaliforniaPrivacyReviewFromConsent, siteIntegrityProjectionSchema, cookieEventSchema, networkEventSchema, iframeEventSchema, runtimeEvidenceEventSchema, scanModuleRunSchema, collectionSurfaceObservationSchema } from "@certscore/contracts";
import { resolveCanonicalVendor } from "@certscore/vendor-resolver";
import { query, readFullSiteArtifact, type FullSiteCrawlRow } from "@website-signal-risk-scanner/db";
import { crawlDisplayUrl, type CrawlPage, type CrawlObservation } from "@website-signal-risk-scanner/shared";
import { buildNormalizedConcerns } from "../../lib/scans/normalized-concerns";
import { buildUnifiedFindingDisplayPackets, type UnifiedFindingCandidate } from "../../lib/scans/unified-findings";
import { isPromotionGradePreconsentRequestRow } from "../../lib/scans/preconsent-public-evidence";
import { classifyRetainedRequestActivity, retainedRequestEssentiality, summarizeFullSiteRuntimeEvidence } from "./local-v2-dag-report";
import { deriveGdprEprivacyCoveragePolicyOutcomes } from "../../lib/scans/gdpr-eprivacy-coverage-policy";
import { deriveGdprEprivacyCoverageChecklist, type GdprEprivacyCoverageChecklistItem } from "../../lib/scans/gdpr-eprivacy-coverage-checklist";
import { deriveCanonicalOverallScoreForReport, deriveCanonicalOverallScoreExplanationForReport } from "./canonical-overall-score";
import { getGdprEprivacyRowDeduction, GDPR_EPRIVACY_EVIDENCE_SCORE_VERSION } from "../../lib/scans/regulatory-coverage-score";
import { readPersistedScanReportProjection } from "./scan-report-projection-contract";
import { getPersistedCanonicalReportProjection } from "./persisted-canonical-report-projection";
import type { ScanDetailResponse } from "./get-scan-by-id";

import { FULL_SITE_SCORING_POLICY_VERSION, SCORING_RULE_BY_ID } from "../../lib/scans/scoring-policy";
import { buildSitePriorityReview, mergeCrawlPostRejectPriorities, projectCrawlPostRejectPriority, sitePriorityFindingSchema, type SitePriorityFinding } from "../../lib/scans/full-site-priority-review";
import { GDPR_POST_REJECT_FINDING_ID } from "../../lib/scans/post-reject-finding-copy";
import { buildChecklistConcernTopFindings } from "../../lib/scans/checklist-concern-top-findings";
import { groupStoredReportScorePriorities } from "../../lib/scans/accessibility-priority-group";
import { projectExecutiveFindingsFromUnifiedPackets } from "../../lib/scans/executive-findings-projection";
const pageScore = z.number().min(0).max(100).nullable();
const pageScoresSchema = z.record(z.string(), z.object({ eu: pageScore, ca: pageScore }));
const VERSION = FULL_SITE_SCORING_POLICY_VERSION;
const PRIORITY_VERSION = "site-priority-review.v19";
const HISTORICAL_VERSIONS = [
  ["full-site-distinct-findings.v12", "gdpr-eprivacy-posture.v26-consent-only"],
  ["full-site-distinct-findings.v12", "gdpr-eprivacy-posture.v25-narrow"],
  ["full-site-distinct-findings.v12", "gdpr-eprivacy-posture.v24"],
  ["full-site-distinct-findings.v12", "gdpr-eprivacy-posture.v23"],
  ["full-site-distinct-findings.v12", "gdpr-eprivacy-posture.v22"],
  ["full-site-distinct-findings.v11", "gdpr-eprivacy-posture.v21"],
  ["full-site-distinct-findings.v10", "gdpr-eprivacy-posture.v20"],
  ["full-site-distinct-findings.v9", "gdpr-eprivacy-posture.v20"],
  ["full-site-distinct-findings.v8", "gdpr-eprivacy-posture.v19"],
  ["full-site-distinct-findings.v7", "gdpr-eprivacy-posture.v18"],
  ["full-site-distinct-findings.v6", "gdpr-eprivacy-posture.v17"],
] as const;
const californiaSiteScoreSchema = z.object({ score: z.number().int().min(0).max(100).nullable(),
  scope: z.literal("full_site"), policyVersion: z.string() });
const persistedScoreSchema = z.object({
  version: z.enum([VERSION, "full-site-distinct-findings.v12", "full-site-distinct-findings.v11", "full-site-distinct-findings.v10", "full-site-distinct-findings.v9", "full-site-distinct-findings.v8", "full-site-distinct-findings.v7", "full-site-distinct-findings.v6"]), value: z.number().int().min(0).max(100).nullable(),
  scoredPages: z.number().int().min(1), limitedPages: z.number().int().nonnegative(), scope: z.string(),
  priorityReview: z.array(sitePriorityFindingSchema),
  deductions: z.array(z.object({
    family: z.string(), label: z.string(), deductionPoints: z.number().int().positive(),
    rules: z.array(z.object({ ruleId: z.string(), label: z.string(), policyDeductionPoints: z.number().int().positive(),
      decisionVerification: z.enum(["confirmed", "unconfirmed", "not_applicable", "unknown"]) })),
  })).optional(),
  pageScores: pageScoresSchema.optional(),
  withdrawalAfterAccept: withdrawalAssessmentSchema.optional(),
  laterRejectReturns: localRejectReturnSchema.array().optional(),
  laterWithdrawalReturns: localKlaroRejectReturnSchema.array().optional(),
  additionalAcceptForms: z.number().int().nonnegative().optional(),
  additionalAcceptFormsLimited: z.boolean().optional(),
  choiceTimelines: siteChoiceTimelineSchema.array().optional(),
  choiceActivity: siteChoiceActivitySchema.optional(),
  rejectCoverage: siteRejectCoverageSchema.optional(),
  choiceCoverage: z.object({gpcDelivered:z.number().int().nonnegative(),visibleGpcAcknowledgments:z.number().int().nonnegative(),verifiedAcceptClicks:z.number().int().nonnegative(),verifiedRejectClicks:z.number().int().nonnegative()}).optional(),
  consentControls: siteConsentControlSchema.array().optional(),
  californiaSiteScore: californiaSiteScoreSchema.nullable().optional(),
  evidencePages: z.array(sitewideEvidencePageSchema),
  siteIntegrity: siteIntegritySiteReportSchema,
  assessedStorageRecords: z.array(z.record(z.unknown())),
  assessedNonEssentialStorage: z.number().int().nonnegative().nullable(),
  sources: z.array(z.object({pageId: z.string(), sourceHash: z.string().regex(/^[a-f0-9]{64}$/), findingIds: z.array(z.string())})),
});
const additionalRuntimeSchema = z.object({
  moduleRun: scanModuleRunSchema,
  iframeEvents: iframeEventSchema.array(),
  runtimeTimeline: runtimeEvidenceEventSchema.array(),
  collectionSurfaceObservations: collectionSurfaceObservationSchema.array(),
});
const cache = new Map<string, { expiresAt: number; result: Promise<FullSiteScore | null>; complete: boolean }>();
export type FullSiteScore = {
  version: string;
  value: number | null;
  scoredPages: number;
  limitedPages: number;
  scope: string;
  priorityReview: SitePriorityFinding[];
  deductions?: z.infer<typeof persistedScoreSchema>["deductions"];
  pageScores?: z.infer<typeof pageScoresSchema>;
  withdrawalAfterAccept?: z.infer<typeof withdrawalAssessmentSchema>;
  laterRejectReturns?: LocalRejectReturn[];
  laterWithdrawalReturns?: LocalKlaroRejectReturn[];
  additionalAcceptForms?: number;
  additionalAcceptFormsLimited?: boolean;
  choiceTimelines?: SiteChoiceTimeline[];
  choiceActivity?: z.infer<typeof siteChoiceActivitySchema>;
  rejectCoverage?: SiteRejectCoverage;
  choiceCoverage?: ReturnType<typeof pageChoiceCounts>;
  consentControls?: z.infer<typeof siteConsentControlSchema>[];
  californiaSiteScore?: z.infer<typeof californiaSiteScoreSchema> | null;
  evidencePages?: SitewideEvidencePage[];
  siteIntegrity?: SiteIntegritySiteReport;
  assessedNonEssentialStorage: number | null;
  assessedStorageRecords?: Record<string, unknown>[];
  sources: Array<{ pageId: string; sourceHash: string; findingIds: string[] }>;
};

/** Count the same deduplicated canonical evidence used by the site priority finding. */
export function countAssessedNonEssentialStorage(rows: GdprEprivacyCoverageChecklistItem[]) {
  const evidence = rows.find(row => row.id === "pre_consent_cookies_storage")?.criticalEvidence.retainedEvidence.eligiblePreconsentCookieStorageRows;
  return Array.isArray(evidence) ? evidence.length : null;
}

/** Merge only canonical checklist projections. Repeated identities retain one deduction. */
export function mergeSiteChecklistRows(home: GdprEprivacyCoverageChecklistItem[], additional: GdprEprivacyCoverageChecklistItem[]) {
  return home.map(row => {
    // Only policy-approved rows can contribute an additional page’s evidence.
    if (!SCORING_RULE_BY_ID.get(row.id)?.siteWide) return row;
    const eligible = additional.filter(candidate => candidate.id === row.id && getGdprEprivacyRowDeduction(candidate) > 0);
    if (!eligible.length) return row;
    const sources = [row, ...eligible].filter(source => getGdprEprivacyRowDeduction(source) > 0).sort((a, b) => getGdprEprivacyRowDeduction(b) - getGdprEprivacyRowDeduction(a));
    const refs = [...new Set(sources.flatMap(source => source.evidenceRefs))];
    if (["session_replay_fingerprinting_review", "device_identification_fingerprinting_signal_observed"].includes(row.id)) {
      const field = row.id === "session_replay_fingerprinting_review" ? "sessionReplayEvidence" : "browserDeviceEntropyEvidence";
      const key = row.id === "session_replay_fingerprinting_review" ? "vendors" : "hosts";
      const identities = new Set(sources.flatMap(source => {
        const evidence = source.criticalEvidence.retainedEvidence[field] as Record<string, unknown> | undefined;
        return Array.isArray(evidence?.[key]) ? (evidence[key] as unknown[]).filter((value): value is string => typeof value === "string").map(value => value.trim().toLowerCase()) : [];
      }).filter(Boolean));
      const strongest = sources[0]!;
      return { ...strongest, evidenceRefs: refs, criticalEvidence: { ...strongest.criticalEvidence, retainedEvidence: {
        ...strongest.criticalEvidence.retainedEvidence,
        [field]: { ...(strongest.criticalEvidence.retainedEvidence[field] as Record<string, unknown>), [key]: [...identities] },
      } } };
    }
    if (row.id === "post_reject_tracking_reduction") {
      const strongest = sources[0]!;
      return { ...strongest, evidenceRefs: refs, criticalEvidence: { ...strongest.criticalEvidence,
        retainedEvidence: { ...strongest.criticalEvidence.retainedEvidence,
          sitePostRejectAssessments:sources.map(source => source.criticalEvidence.retainedEvidence.afterRejectScoringAssessment) } } };
    }
    if (EMBED_SCORE_ROW_IDS.some(id => id === row.id)) {
      const embedScoringEvidence = mergeEmbedScoringEvidence(sources.map(source => source.criticalEvidence.retainedEvidence));
      const retained = { ...sources[0]!.criticalEvidence.retainedEvidence };
      delete retained.embedScoringEvidence;
      if (embedScoringEvidence) retained.embedScoringEvidence = embedScoringEvidence;
      const embeddedFrameSources = [...new Set(sources.flatMap(source => {
        const values = source.criticalEvidence.retainedEvidence.embeddedFrameSources;
        return Array.isArray(values) ? values.filter((value): value is string => typeof value === "string") : [];
      }))];
      return { ...sources[0]!, evidenceRefs: refs, criticalEvidence: { ...sources[0]!.criticalEvidence,
        retainedEvidence: { ...retained, ...(row.id === "third_party_iframe_pre_consent" ? { embeddedFrameSources } : {}) } } };
    }
    // Flat runtime categories apply once across the site, retaining the strongest eligible projection.
    if (!["pre_consent_cookies_storage", "pre_consent_third_party_tracking"].includes(row.id)) return { ...sources[0]!, evidenceRefs: refs };
    const evidence = sources.flatMap(source => {
      const raw = source.criticalEvidence.retainedEvidence;
      const retained = raw[row.id === "pre_consent_cookies_storage" ? "eligiblePreconsentCookieStorageRows" : "preconsentThirdPartyTrackerGroups"];
      const records = Array.isArray(retained) ? retained : [];
      return row.id === "pre_consent_cookies_storage" ? records : [...records, ...[raw.selectedPreconsentThirdPartyTrackingVendors, raw.preconsentThirdPartyTrackingVendors].flatMap(value => Array.isArray(value) ? value.map(vendor => ({vendor})) : [])];
    });
    const identities = new Map(evidence.map(record => {
      const r = record as Record<string, unknown>;
      return [row.id === "pre_consent_cookies_storage" ? JSON.stringify([r.storageType, r.name, r.domain, r.path, r.partitionKey]) : String(r.vendor).toLowerCase(), record];
    }));
    return {
      ...sources[0]!,
      evidenceRefs: [...new Set(sources.flatMap(source => source.evidenceRefs))],
      criticalEvidence: {
        ...sources[0]!.criticalEvidence,
        retainedEvidence: {
          ...sources[0]!.criticalEvidence.retainedEvidence,
          [row.id === "pre_consent_cookies_storage" ? "eligiblePreconsentCookieStorageRows" : "preconsentThirdPartyTrackerGroups"]: [...identities.values()],
        },
      },
    };
  });
}

/** Inventory preserved from an error response must never enter concern/scoring projection. */
export function isFullSiteScoringCaptureComplete(page: {
  status: string;
  observation?: Pick<CrawlObservation, "status" | "httpStatus" | "failureKind"> | null;
}) {
  const observation = page.observation;
  return page.status === "completed" && observation?.status === "completed" &&
    !observation.failureKind && (observation.httpStatus === null || observation.httpStatus < 400);
}

async function readFullSiteScoringPackets(crawl: FullSiteCrawlRow, additionalPages: CrawlPage[], includePartial = false) {
  const eligible = (page: CrawlPage) => Boolean(page.observation && (isFullSiteScoringCaptureComplete(page) ||
    (includePartial && page.status === "partial" && page.observation.status === "partial" &&
      !page.observation.failureKind && (page.observation.httpStatus === null || page.observation.httpStatus < 400))) &&
    page.observation.parentScanId === crawl.scan_id && page.observation.pageJobId === page.id &&
    page.observation.configurationHash === crawl.configuration_hash && page.observation.runtimeGraph);
  const attemptIds = additionalPages.filter(eligible).map(page => page.observation!.attemptId);
  const { rows: attempts } = attemptIds.length ? await query<{
    id: string; page_id: string; status: string; artifact_json: { bucket: string; evidenceKey: string; sourceHash: string };
  }>("select id,page_id,status,artifact_json from full_site_attempts where id=any($1::uuid[]) and status in ('completed','partial')", [attemptIds]) : { rows: [] };
  const attemptsById = new Map(attempts.map(attempt => [attempt.id, attempt]));
  return orderedEvidencePrefetch(additionalPages, async page => {
    if (!eligible(page)) {
      if (page.status === "completed") throw new Error("Completed page evidence is malformed or unbound");
      return null;
    }
    const observation = page.observation!;
    const attempt = attemptsById.get(observation.attemptId);
    const artifact = attempt?.artifact_json;
    if (attempt?.page_id !== page.id || attempt.status !== page.status || !artifact || artifact.bucket !== crawl.bucket ||
      artifact.evidenceKey !== `${crawl.artifact_prefix}/${page.id}/${observation.attemptId}/evidence.json` || artifact.sourceHash !== observation.sourceHash)
      throw new Error("Retained page evidence is unavailable or unbound");
    const evidence = await readFullSiteArtifact({ bucket: artifact.bucket, key: artifact.evidenceKey, region: crawl.region,
      sha256: observation.sourceHash, sizeBytes: observation.runtimeGraph!.sourceSizeBytes, maxBytes: 64 * 1024 * 1024 });
    if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) throw new Error("Malformed retained page evidence");
    return evidence as Record<string, unknown>;
  });
}

export async function loadAdditionalAcceptFormRows(crawl: FullSiteCrawlRow, pages: CrawlPage[], score: FullSiteScore | null) {
  const expected = score?.additionalAcceptForms ?? 0;
  const rows: ReturnType<typeof projectVerifiedPostAcceptForms>["rows"] = [];
  if (!expected) return { rows, incomplete: false };
  const additionalPages = pages.filter(page => page.source !== "homepage" && isFullSiteScoringCaptureComplete(page) &&
    page.observation?.executionProfile !== "homepage_baseline");
  const timelinePages = new Set(score?.choiceTimelines?.filter(timeline => timeline.accept).map(timeline => timeline.pageId));
  const candidatePages = additionalPages.filter(page => timelinePages.has(page.id));
  const remainingPages = additionalPages.filter(page => !timelinePages.has(page.id));
  // The saved timeline is a read-order hint. Older records may omit some choice paths.
  const packets = await readFullSiteScoringPackets(crawl, [...candidatePages, ...remainingPages]);
  for await (const { item: page, result: packet } of packets) {
    if (!packet.ok || !packet.value) continue;
    const observation = page.observation!;
    const choice = projectFullSiteChoiceEvidence(packet.value.pagePrivacy, observation, crawl.region);
    if (!choice || !("postAcceptEvidenceProjection" in choice) || !pageChoiceCounts(choice).verifiedAcceptClicks ||
        !projectFullSiteScoringEvidence(packet.value, page.id, observation.sourceHash, observation.finalUrl ?? observation.requestedUrl, choice)) continue;
    rows.push(...projectVerifiedPostAcceptForms(choice.postAcceptEvidenceProjection).rows.map(row => ({
      ...row, id: `${page.id}:${row.id}`, form: { ...row.form, pageUrl: crawlDisplayUrl(row.form.pageUrl) },
    })));
    if (rows.length >= expected) break;
  }
  return { rows, incomplete: rows.length !== expected };
}

async function displaySavedCrawlPostRejectPriorities(
  crawl: FullSiteCrawlRow, pages: CrawlPage[], score: FullSiteScore, sourceKey: string, onIncompleteEvidence?: () => void,
) {
  const shown = new Set(score.priorityReview.find(finding => finding.id === GDPR_POST_REJECT_FINDING_ID)
    ?.observations?.flatMap(observation => observation.pages.map(page => page.id)));
  const expected = new Set(score.sources.filter(source => source.findingIds.includes("post_reject_tracking_reduction") && !shown.has(source.pageId)).map(source => source.pageId));
  const candidates = pages.filter(page => page.source !== "homepage" && expected.has(page.id));
  if (!candidates.length) return score;

  const cacheKey = `${sourceKey}:crawl-reject-display.v1`;
  const existing = cache.get(cacheKey);
  const entry = existing && existing.expiresAt > Date.now() ? existing : {
    expiresAt: Date.now() + 10 * 60_000, complete: true, result: Promise.resolve(score) as Promise<FullSiteScore | null>,
  };
  if (entry !== existing) {
    entry.result = (async () => {
      const priorities: SitePriorityFinding[] = [];
      for await (const { item: page, result: packet } of await readFullSiteScoringPackets(crawl, candidates)) {
        if (!packet.ok || !packet.value) { entry.complete = false; continue; }
        const observation = page.observation!;
        const choice: Record<string, unknown> | null = projectFullSiteChoiceEvidence(packet.value.pagePrivacy, observation, crawl.region);
        const url = page.finalUrl ?? page.url;
        const rows = projectFullSiteScoringEvidence(packet.value, page.id, observation.sourceHash, url, choice ?? {});
        const finding = rows && projectCrawlPostRejectPriority(rows, choice?.postRefusalEvidenceProjection, { id: page.id, url, homepage: false });
        if (finding) priorities.push(finding);
      }
      return { ...score, priorityReview: mergeCrawlPostRejectPriorities(score.priorityReview, priorities) };
    })().catch(() => { entry.complete = false; return score; });
    cache.set(cacheKey, entry);
    if (cache.size > 32) cache.delete(cache.keys().next().value!);
  }
  const result = await entry.result;
  if (!entry.complete) {
    if (cache.get(cacheKey) === entry) cache.delete(cacheKey);
    onIncompleteEvidence?.();
  }
  return { ...score, priorityReview: result?.priorityReview ?? score.priorityReview };
}

export async function loadFullSiteScore(crawl: FullSiteCrawlRow, pages: CrawlPage[], options: { onIncompleteEvidence?: () => void } = {}): Promise<FullSiteScore | null> {
  if (!canAssessRetainedCrawl(crawl)) return null;
  const { rows: [snapshot] } = await query<Record<string, unknown>>(
    "select report_projection_payload,report_projection_payload_sha256,report_projection_payload_size_bytes,report_projection_status,report_projection_version,report_projection_computed_at from scan_snapshots where scan_id=$1", [crawl.scan_id]);
  if (!snapshot) return null;
  const home = readPersistedScanReportProjection({ scan: { id: crawl.scan_id, status: "completed" } as ScanDetailResponse["scan"], snapshot });
  if (!home || projectScanReportNoGo(home)) return null;
  const canonical = getPersistedCanonicalReportProjection(home);
  if (!canonical) return null;
  const assessment = readCaliforniaPrivacyReviewFromConsent(retainedConsentAssessment(home));
  const pagePrivacy = (crawl.policy_json as {pagePrivacy?:string}).pagePrivacy === "crawl_page_privacy.v1";
  const withdrawalKey = pages.some(page => isKlaroLoopbackCanaryPage(page.url))
    ? [withdrawalScorePolicy, "withdrawal-report-accept-requests.v2"] : [];
  const scoreKey = (version: string, postureVersion: string) => createHash("sha256").update(JSON.stringify([
    version, ...withdrawalKey, ...(pagePrivacy ? ["crawl_page_privacy.v1", "site-choice-timelines.v1"] : []), PRIORITY_VERSION, postureVersion, snapshot.report_projection_payload_sha256,
    crawl.configuration_hash, pages.map(p => [p.id, p.status, p.observation?.sourceHash]),
  ])).digest("hex");
  const key = scoreKey(VERSION, GDPR_EPRIVACY_EVIDENCE_SCORE_VERSION);
  // A full-site version can have several historical posture versions. Keep
  // every exact pair rather than overwriting earlier keys in a version-only map.
  const historicalKeys = HISTORICAL_VERSIONS.map(([version, posture]) => ({ version, key: scoreKey(version, posture) }));
  const saved = z.object({ fullSiteScore: z.object({sourceHash: z.string(), score: z.unknown()}) }).safeParse(crawl.policy_json);
  let retainedSiteScore: FullSiteScore | undefined;
  let retainedSiteScoreKey = key;
  let reuseRetainedScore = false;
  if (saved.success && [key, ...historicalKeys.map(row => row.key)].includes(saved.data.fullSiteScore.sourceHash)) {
    const parsed = persistedScoreSchema.safeParse(saved.data.fullSiteScore.score);
    const historical = parsed.success && historicalKeys.some(row => row.version === parsed.data.version && row.key === saved.data.fullSiteScore.sourceHash);
    if (parsed.success && parsed.data.deductions && !parsed.data.deductions.some(row => row.family === "gpc" || row.rules.some(rule => rule.ruleId === "gpc_response")) &&
        ((parsed.data.version === VERSION && saved.data.fullSiteScore.sourceHash === key) || historical)) {
      const homeScore = deriveCanonicalOverallScoreForReport({
        scanRecord: home,
        checklistRows: canonical.checklistRows,
        unifiedFindings: canonical.globalUnifiedFindings,
      });
      // Older cached site results may have a null value solely because the
      // report suppressed scores for incomplete consent inspection. Reassess
      // those results from retained page evidence so site-wide effects remain intact.
      // Historical GDPR amounts stay fixed while the California crawl score is materialized.
      if (parsed.data.version !== VERSION || parsed.data.value !== null || homeScore === null) {
        retainedSiteScore = groupStoredReportScorePriorities({ ...parsed.data, priorityReview: pagePrivacy ? parsed.data.priorityReview : parsed.data.priorityReview.filter(row => row.id !== "gpc_response") });
        const activity = retainedSiteScore.choiceActivity;
        const hasChoiceSummary = retainedSiteScore.additionalAcceptForms !== undefined && activity && (!activity.gpc.measuredPages || activity.gpc.breakdown) &&
          [activity.accept, activity.reject].every(action => !action.measuredPages || (action.breakdown && action.services !== undefined));
        reuseRetainedScore = Boolean(retainedSiteScore.pageScores && retainedSiteScore.consentControls && (!pagePrivacy || hasChoiceSummary) &&
          (retainedSiteScore.californiaSiteScore !== undefined || assessment?.scanId !== crawl.scan_id || crawl.status !== "completed"));
        if (reuseRetainedScore && (!pagePrivacy || retainedSiteScore.rejectCoverage)) {
          return pagePrivacy ? displaySavedCrawlPostRejectPriorities(crawl, pages, retainedSiteScore, saved.data.fullSiteScore.sourceHash, options.onIncompleteEvidence) : retainedSiteScore;
        }
        retainedSiteScoreKey = saved.data.fullSiteScore.sourceHash;
      }
    }
  }
  const cacheKey = retainedSiteScore ? `${retainedSiteScoreKey}:supplement` : key;
  const existing = cache.get(cacheKey);
  if (existing && existing.expiresAt > Date.now()) {
    const result = await existing.result;
    if (!existing.complete) options.onIncompleteEvidence?.();
    return result;
  }
  const entry = { expiresAt: Date.now() + 10 * 60_000, result: Promise.resolve(null) as Promise<FullSiteScore | null>, complete: true };
  const persistCompleteScore = async (score: FullSiteScore) => {
    await query("update full_site_crawls set policy_json=jsonb_set(policy_json,'{fullSiteScore}',$2::jsonb) where scan_id=$1 and status='completed'",
      [crawl.scan_id, JSON.stringify({ sourceHash: retainedSiteScoreKey, score })]);
  };
  const pending = (async () => {
    const homePageEvidence = pages.find(page => page.source === "homepage");
    const evidencePages: SitewideEvidencePage[] = [projectSitewideEvidencePage({
      pageId: homePageEvidence?.id ?? crawl.scan_id,
      url: homePageEvidence?.finalUrl ?? homePageEvidence?.url ?? "",
      sourceHash: String(snapshot.report_projection_payload_sha256), homepage: true,
    }, canonical.checklistRows)];
    const additionalFindings: typeof canonical.globalUnifiedFindings = [];
    const crawlPostRejectPriorities: SitePriorityFinding[] = [];
    const choicePriorityPages: { page: Pick<CrawlPage,"id"|"url">; findings: typeof canonical.globalUnifiedFindings }[] = [];
    const homeChoiceVisits = startingPageCrossPageRejectCaliforniaVisits(home, assessment?.documentUrl);
    const choicePages: NonNullable<Parameters<typeof deriveCaliforniaFullSiteScore>[2]>[number][] = [...homeChoiceVisits];
    const choiceCoverage = pageChoiceCounts(home.runtimeArtifacts ?? {});
    const rejectPages = new Map(pagePrivacy ? pages.filter(page => ["completed", "partial"].includes(page.status))
      .map(page => [page.id, projectSiteRejectPage(page, page.source === "homepage" ? home.runtimeArtifacts?.postRefusalEvidenceProjection : undefined)] as const) : []);
    const withdrawalPages: WithdrawalPage[] = [];
    const laterRejectReturns: LocalRejectReturn[] = [];
    const laterWithdrawalReturns: LocalKlaroRejectReturn[] = [];
    const pageScores: z.infer<typeof pageScoresSchema> = {};
    const controlsByPage = new Map<string, z.infer<typeof siteConsentControlSchema>["controls"]>();
    const homepage = pages.find(page => page.source === "homepage" && page.status === "completed");
    if (homepage) {
      const savedWithdrawal = readStartingPageWithdrawal(home.runtimeArtifacts, crawl.scan_id);
      const homepageWithdrawal = savedWithdrawal &&
        savedWithdrawal.auditedUrl === (homepage.finalUrl ?? homepage.url)
        ? { ...savedWithdrawal, pageId: homepage.id } : undefined;
      if (homepageWithdrawal) withdrawalPages.push(homepageWithdrawal);
      controlsByPage.set(homepage.id, reportConsentControlStates(canonical.consentControlSummary?.controls));
      const checklistRows = hydrateChecklistPolicyEvidence(canonical.checklistRows, canonical.evidenceIndex);
      const scoreInput = { checklistRows, unifiedFindings: canonical.ownerUnifiedFindings,
        withdrawalPages: homepageWithdrawal ? [homepageWithdrawal] : [] };
      const savedScore = home.snapshot?.certscore_overall;
      pageScores[homepage.id] = {
        eu: typeof savedScore === "number" && Number.isFinite(savedScore) ? Math.max(0, Math.min(100, savedScore))
          : deriveCanonicalOverallScoreForReport({ ...scoreInput, scanRecord: home }),
        ca: deriveCaliforniaRegulatoryScore({ ...scoreInput, assessment }, homeChoiceVisits).score,
      };
    }
    let additionalAcceptForms = 0;
    let additionalAcceptFormsLimited = false;
    const choiceTimelines: SiteChoiceTimeline[] = [];
    const choiceActivity = {
      accept: { flaggedItems: 0, measuredPages: 0, partialPages: 0 }, reject: { flaggedItems: 0, measuredPages: 0, partialPages: 0 },
      gpc: { classifiedRequests: 0, measuredPages: 0, partialPages: 0 },
    };
    if (pagePrivacy && !reuseRetainedScore) {
      for (const action of ["accept", "reject"] as const) {
        const projection = action === "accept" ? home.runtimeArtifacts?.postAcceptEvidenceProjection : home.runtimeArtifacts?.postRefusalEvidenceProjection;
        addSiteChoiceActivity(choiceActivity[action], projectActionResourceInventory({pageId: crawl.scan_id, action, projection, assessment: retainedConsentAssessment(home)}));
      }
      addSiteGpcActivity(choiceActivity.gpc, home.runtimeArtifacts ?? {});
    }
    const homeIntegrity = selectSiteIntegrityFinding(canonical.ownerUnifiedFindings);
    const homeProjection = siteIntegrityProjectionSchema.safeParse(home.runtimeArtifacts?.siteIntegrity);
    const siteIntegrity: SiteIntegritySiteReport = { findings: homeIntegrity ? [homeIntegrity] : [], coverage: pages.filter(page => !["excluded", "cancelled"].includes(page.status)).map(page => ({
      pageId: page.id, url: page.finalUrl ?? page.url, homepage: page.source === "homepage",
      status: page.source === "homepage" && homeProjection.success ? (homeProjection.data.observation.truncated ? "limited" : "captured") : "unavailable",
      ...(page.source === "homepage" && homeProjection.success ? { sourceHash: homeProjection.data.sourceHash, retainedLinkCount: homeProjection.data.observation.links.length } : {}),
    })) };
    const projected: GdprEprivacyCoverageChecklistItem[] = [];
    const sources: FullSiteScore["sources"] = [];
    let scoredPages = 1, limitedPages = 0;
    let evidenceReadFailed = false;
    let rejectEvidenceReadFailed = false;
    let pageScoreReadFailed = false;
    const additionalPages = pages.filter(p => p.source !== "homepage" && !["excluded", "cancelled"].includes(p.status) && p.observation?.executionProfile !== "homepage_baseline");
    const packets = await readFullSiteScoringPackets(crawl, additionalPages, pagePrivacy);
    for await (const { item: page, result: packet } of packets) {
      if (!packet.ok) {
        if (page.status === "partial") rejectEvidenceReadFailed = true;
        else evidenceReadFailed = true;
        limitedPages++;
        continue;
      }
      if (!packet.value) { limitedPages++; continue; }
      const observation = page.observation!;
      const evidence = packet.value;
      try {
        const choice = pagePrivacy ? projectFullSiteChoiceEvidence(evidence.pagePrivacy, observation, crawl.region) : null;
        if (choice && "postRefusalEvidenceProjection" in choice && rejectPages.has(page.id)) {
          rejectPages.set(page.id, projectSiteRejectPage(page, choice.postRefusalEvidenceProjection));
        }
        if (page.status === "partial") { limitedPages++; continue; }
        if (reuseRetainedScore) continue;
        const accessibilityProjection = projectAdditionalPageAccessibilityAudit(evidence, observation, crawl.scan_id);
        if (accessibilityProjection) additionalFindings.push(...buildUnifiedFindingDisplayPackets({
          runtimeArtifacts: { accessibilityAudit: accessibilityProjection }, reviewFindingCandidates: [], validationFindings: [], validationFindingLookup: new Map(),
        }));
        const integrityProjection = projectAdditionalPageSiteIntegrity(evidence, observation, crawl.scan_id);
        if (integrityProjection) {
          const coverage = siteIntegrity.coverage.find(row => row.pageId === page.id)!;
          coverage.status = integrityProjection.observation.truncated ? "limited" : "captured"; coverage.sourceHash = observation.sourceHash;
          coverage.retainedLinkCount = integrityProjection.observation.links.length;
          const integrityPackets = buildUnifiedFindingDisplayPackets({
            runtimeArtifacts: { siteIntegrity: integrityProjection, siteIntegrityPolicyVersion: siteIntegrityPolicyForScoreVersion(home.snapshot?.score_version) }, reviewFindingCandidates: [], validationFindings: [], validationFindingLookup: new Map(),
          });
          additionalFindings.push(...integrityPackets);
          const finding = selectSiteIntegrityFinding(integrityPackets);
          if (finding) siteIntegrity.findings.push(finding);
        }
        const pageRows = projectFullSiteScoringEvidence(evidence, page.id, observation.sourceHash, observation.finalUrl ?? observation.requestedUrl, choice ?? {});
        const runtimeCoverage = additionalRuntimeSchema.safeParse(evidence);
        if (pagePrivacy && pageRows) {
          const findings = choice ? buildUnifiedFindingDisplayPackets({runtimeArtifacts: choice, reviewFindingCandidates: [],
            validationFindings: [], validationFindingLookup:new Map()}) : [];
          choiceTimelines.push(sitePageTimeline(page.id, page.finalUrl ?? page.url, choice, runtimeCoverage.data, findings, observation.attemptId));
          if (choice) {
            const counts = pageChoiceCounts(choice);
            for (const key of Object.keys(counts) as (keyof typeof counts)[]) choiceCoverage[key] += counts[key];
            if (counts.verifiedAcceptClicks && "postAcceptEvidenceProjection" in choice) {
              const forms = projectVerifiedPostAcceptForms(choice.postAcceptEvidenceProjection);
              additionalAcceptForms += forms.rows.length;
              additionalAcceptFormsLimited ||= forms.limited;
            }
            addAdditionalChoiceActivity(choiceActivity, page.id, choice);
            addSiteGpcActivity(choiceActivity.gpc, choice);
            choicePages.push({scanId:observation.attemptId, findings});
            choicePriorityPages.push({page:{id:page.id,url:page.finalUrl ?? page.url},findings});
          }
        }
        if (!pageRows) { evidenceReadFailed = true; limitedPages++; continue; }
        const postReject = choice && "postRefusalEvidenceProjection" in choice && projectCrawlPostRejectPriority(
          pageRows, choice.postRefusalEvidenceProjection, { id: page.id, url: page.finalUrl ?? page.url, homepage: false },
        );
        if (postReject) crawlPostRejectPriorities.push(postReject);
        if (!runtimeCoverage.success || runtimeCoverage.data.moduleRun.status !== "completed") { evidenceReadFailed = true; limitedPages++; }
        else if (pagePrivacy && !choice) limitedPages++;
        if (page.status === "completed") {
          try {
            if (verifiedCrawlPageGraph(evidence, observation)) {
              const assessment = projectCrawlPageAssessment({ pagePrivacy: evidence.pagePrivacy, visit: observation,
                rows: pageRows, choice, accessibilityAudit: accessibilityProjection, siteIntegrity: integrityProjection, fullSiteCrossPageReject: evidence.fullSiteCrossPageReject });
              if (assessment) {
                if (assessment.crossPageChoiceVisit) choicePages.push(assessment.crossPageChoiceVisit);
                if (assessment.crossPageFindings.length) {
                  choicePriorityPages.push({ page: { id: page.id, url: page.finalUrl ?? page.url }, findings: assessment.crossPageFindings });
                }
                if (assessment.withdrawal) withdrawalPages.push(assessment.withdrawal);
                if (assessment.laterRejectReturn) laterRejectReturns.push(assessment.laterRejectReturn);
                if (assessment.laterWithdrawalReturn) laterWithdrawalReturns.push(assessment.laterWithdrawalReturn);
                pageScores[page.id] = { eu: assessment.score, ca: assessment.california.score };
                controlsByPage.set(page.id, crawlPageConsentControls(assessment.baseline, observation, choice));
              }
            }
          } catch {
            // Retry the page index without discarding independently verified site findings.
            pageScoreReadFailed = true;
          }
        }
        projected.push(...pageRows);
        evidencePages.push(projectSitewideEvidencePage({
          pageId: page.id, url: page.finalUrl ?? page.url,
          sourceHash: observation.sourceHash, homepage: false,
        }, pageRows));
        sources.push({ pageId: page.id, sourceHash: observation.sourceHash, findingIds: pageRows.filter(row => SCORING_RULE_BY_ID.get(row.id)?.siteWide && getGdprEprivacyRowDeduction(row) > 0).map(row => row.id) });
        scoredPages++;
      } catch {
        if (page.status === "partial") rejectEvidenceReadFailed = true;
        else evidenceReadFailed = true;
        limitedPages++;
      }
    }
    const rejectCoverage = pagePrivacy && !evidenceReadFailed && !rejectEvidenceReadFailed
      ? summarizeSiteRejectPages(rejectPages.values()) : undefined;
    if (reuseRetainedScore && retainedSiteScore) {
      const result = { ...retainedSiteScore, ...(rejectCoverage && { rejectCoverage }) };
      entry.complete = Boolean(rejectCoverage);
      if (entry.complete) await persistCompleteScore(result);
      return displaySavedCrawlPostRejectPriorities(crawl, pages, result, retainedSiteScoreKey, options.onIncompleteEvidence);
    }
    const checklistRows = mergeSiteChecklistRows(canonical.checklistRows, projected);
    const acceptFindings = (packets: typeof canonical.ownerUnifiedFindings) =>
      projectExecutiveFindingsFromUnifiedPackets(packets.filter(finding =>
        finding.unifiedFindingId === "acceptance_signal_contradicts_action")).topFindings;
    const homeExecutive = acceptFindings(canonical.ownerUnifiedFindings);
    const executive = [...homeExecutive];
    for (const { page, findings } of choicePriorityPages) {
      const source = sources.find(row => row.pageId === page.id);
      for (const finding of acceptFindings(findings)) {
        source?.findingIds.push(finding.id);
        if (!executive.some(existing => existing.id === finding.id)) executive.push(finding);
      }
    }
    const homePage = pages.find(page => page.source === "homepage");
    const homeFindingIds = buildChecklistConcernTopFindings(canonical.checklistRows).map(finding => String(finding.evidenceDetails?.policyEvidenceDetails?.rowId ?? finding.id));
    const priorityReview = buildSitePriorityReview(checklistRows, [
      ...(homePage ? [{ id: homePage.id, url: homePage.finalUrl ?? homePage.url, homepage: true, findingIds: [...homeFindingIds, ...homeExecutive.map(finding => finding.id)] }] : []),
      ...sources.map(source => { const page = pages.find(page => page.id === source.pageId)!; return { id: page.id, url: page.finalUrl ?? page.url, homepage: false, findingIds: source.findingIds }; }),
    ], executive, [...canonical.ownerUnifiedFindings, ...additionalFindings], siteIntegrity);
    if (homePage && homeChoiceVisits.length) {
      choicePriorityPages.push({ page: homePage, findings: homeChoiceVisits[0]!.findings });
    }
    for (const {page, findings} of choicePriorityPages) {
      const source = {id:page.id, url:page.url, homepage:page.id === homePage?.id};
      for (const finding of projectCaliforniaRegulatoryPriorities(findings)) {
        const existing = priorityReview.find(row => row.id === finding.id);
        if (existing) {
          if (!existing.pages.some(row => row.id === source.id)) existing.pages.push(source);
          existing.observations ??= [];
          existing.observations.push({id:finding.id,title:finding.title,summary:finding.summary,pages:[source]});
        } else {
          priorityReview.push({...finding,rank:priorityReview.length + 1,pages:[source]});
        }
      }
    }
    const mismatch = californiaRejectReturnMismatchFinding(choicePages, scanId => {
      const page = scanId === crawl.scan_id ? homePage : pages.find(candidate => candidate.observation?.attemptId === scanId);
      return page && { id: page.id, url: page.finalUrl ?? page.url, homepage: page.source === "homepage" };
    }, priorityReview.length + 1);
    if (mismatch) priorityReview.push(mismatch);
    const withdrawalIssue = withdrawalFinding(withdrawalPages, priorityReview.length + 1);
    if (withdrawalIssue) priorityReview.push({ ...withdrawalIssue, pages: withdrawalIssue.pages.map(page =>
      ({ ...page, homepage: page.id === homePage?.id })) });
    const assessedNonEssentialStorage = countAssessedNonEssentialStorage(checklistRows);
    const assessedStorageRecords = (checklistRows.find(row => row.id === "pre_consent_cookies_storage")?.criticalEvidence.retainedEvidence.eligiblePreconsentCookieStorageRows ?? []) as Record<string, unknown>[];
    const explanation = deriveCanonicalOverallScoreExplanationForReport({ scanRecord: home, checklistRows,
      unifiedFindings: [...canonical.globalUnifiedFindings, ...additionalFindings], withdrawalPages });
    const californiaSiteScore = crawl.status === "completed" && scoredPages > 1 && !evidenceReadFailed && assessment?.scanId === crawl.scan_id
      ? deriveCaliforniaFullSiteScore({ assessment, checklistRows: canonical.checklistRows,
        unifiedFindings: canonical.ownerUnifiedFindings, withdrawalPages }, additionalFindings, choicePages)
      : null;
    const computedSiteScore = { ...(pagePrivacy ? {choiceCoverage, choiceTimelines, choiceActivity} : {}), siteIntegrity, assessedStorageRecords, evidencePages, assessedNonEssentialStorage, version: VERSION, priorityReview, value: explanation?.score ?? null, deductions: explanation?.deductions ?? [],
      ...(withdrawalPages.length ? { withdrawalAfterAccept: summarizeWithdrawalPages(withdrawalPages) } : {}),
      ...(laterWithdrawalReturns.length ? { laterWithdrawalReturns } : {}),
      ...(laterRejectReturns.length ? { laterRejectReturns } : {}), scoredPages, limitedPages, sources, scope: pagePrivacy ? "Homepage audit and verified page-level privacy evidence across the crawl. Each choice visit is assessed independently. Repeated recipients follow the site scoring caps." : "Homepage audit plus eligible retained storage, tracking, session replay, fingerprinting, sensitive-surface, embed, site-integrity and any already-retained verified accessibility evidence across scanned pages; duplicate identities count once. Additional-page consent, policy and action checks remain unassessed." };
    // Persist the versioned, evidence-bound result once; table filtering and downloads reuse it.
    // Failed/partial scan pages are permanent coverage limitations, not failed reads.
    // Persist their honest limited result; retryable/unverifiable evidence reads must not
    // become a durable cache entry that prevents a later verified assessment.
    const consentControls = pages.filter(page => ["completed", "partial"].includes(page.status)).map(page => ({
      pageId: page.id, url: page.finalUrl ?? page.url, controls: controlsByPage.get(page.id) ?? reportConsentControlStates(),
    }));
    const displayScore = retainedSiteScore ?? computedSiteScore;
    const result = { ...displayScore, priorityReview: mergeCrawlPostRejectPriorities(displayScore.priorityReview, crawlPostRejectPriorities),
      ...(rejectCoverage && { rejectCoverage }), pageScores, consentControls, californiaSiteScore: retainedSiteScore?.californiaSiteScore ?? californiaSiteScore,
      ...(pagePrivacy && !evidenceReadFailed ? { choiceActivity, additionalAcceptForms, additionalAcceptFormsLimited } : {}) };
    entry.complete = !evidenceReadFailed && !pageScoreReadFailed && !rejectEvidenceReadFailed;
    if (entry.complete) await persistCompleteScore(result);
    return result;
  })();
  entry.result = pending;
  cache.set(cacheKey, entry);
  if (cache.size > 32) cache.delete(cache.keys().next().value!);
  pending.catch(() => cache.delete(cacheKey));
  const result = await pending;
  if (!entry.complete) options.onIncompleteEvidence?.();
  return result;
}

export function projectFullSiteScoringEvidence(evidence: Record<string, unknown>, pageId: string, sourceHash: string, documentUrl?: string, choiceRuntime: Record<string, unknown> = {}) {
        const parsed = cookieEventSchema.array().safeParse(evidence.cookieEvents);
        if (!parsed.success) return null;
        // Preserve retained observation type and timing; a snapshot is never turned into a write.
        const cookieWriteObservations = parsed.data.filter(e => e.consentStateAtTime === "pre_consent" && (!e.scenario || e.scenario === "fresh_pre_consent")).map(e => ({
          cookieName: e.cookieName, domain: e.cookieDomain, cookiePath: e.cookiePath,
          partitionKey: e.partitionKey, category: e.cookiePurpose,
          exactStorageIdentity: retainedCookieInventoryIdentity(e, evidence.cookieSnapshots),
          essentiality: e.cookieEssentiality, essentialityConfidence: e.cookieEssentialityConfidence,
          beforeConsent: true, timestampMs: e.timestampMs, firstObservedAtMs: e.timestampMs,
          setMethod: e.operation, setAtMs: /snapshot/.test(e.operation ?? "") ? null : e.timestampMs,
          party: e.cookieParty, setterScriptUrl: e.setterScriptUrl, initiatorChain: e.initiatorChain,
          evidenceRefs: [`${pageId}:${sourceHash}:${e.eventId}`],
        }));
        const network = networkEventSchema.array().safeParse(evidence.networkEvents);
        if (!network.success) return null;
        const requests = network.data.filter(e => e.consentStateAtTime === "pre_consent" && (!e.scenario || e.scenario === "fresh_pre_consent")).flatMap(e => {
          const vendor = resolveCanonicalVendor({ type: "request", url: e.requestUrl, evidenceId: e.eventId }).observation;
          if (!vendor) return [];
          const classification = classifyRetainedRequestActivity({ category: vendor.purpose, collectionEndpointObserved: e.collectionEndpointObserved === true, resourceType: e.resourceType, url: e.requestUrl });
          const row = { pageUrl: e.topLevelUrl, requestUrl: e.requestUrl, hostname: e.requestHostname, vendor: vendor.vendor, category: vendor.purpose, confidence: vendor.confidence, runtimePhase: "pre_consent", firstSeenMs: e.timestampMs, essentiality: retainedRequestEssentiality(classification), classification, collectionEndpointObserved: e.collectionEndpointObserved === true, hasIdentifierLikeParameters: e.hasIdentifierLikeParameters, evidenceRefs: [`${pageId}:${sourceHash}:${e.eventId}`] };
          return isPromotionGradePreconsentRequestRow(row) ? [row] : [];
        });
        const reviewFindingCandidates: UnifiedFindingCandidate[] = requests.length ? [{ categoryId: "privacy", title: "Pre-consent tracking detected", description: "Classified tracking requests were retained during an independent fresh page visit without a consent action.", sourceType: "signal", signalSource: "runtime_artifact_signal", signalKey: "privacy.preconsent_tracking_detected", observedValue: "true", severity: "medium", evidence: requests.flatMap(r => r.evidenceRefs), fallbackEvidence: { requestPurposeClassificationConfidence: requests } }] : [];
        const runtime = additionalRuntimeSchema.safeParse(evidence);
        const preConsent = (event: { consentStateAtTime?: string; scenario?: string }) => event.consentStateAtTime === "pre_consent" && (!event.scenario || event.scenario === "fresh_pre_consent");
        const runtimeSummary = runtime.success && documentUrl && runtime.data.moduleRun.status === "completed" ? summarizeFullSiteRuntimeEvidence({
          modulesRun: [runtime.data.moduleRun],
          networkEvents: network.data.filter(preConsent),
          iframeEvents: runtime.data.iframeEvents.filter(preConsent),
          runtimeTimeline: runtime.data.runtimeTimeline.filter(preConsent),
          collectionSurfaceObservations: runtime.data.collectionSurfaceObservations.filter(preConsent),
        }, requests, documentUrl) : {};
        const runtimeArtifacts = { ...choiceRuntime, hybrid_runtime_evidence: { ...runtimeSummary, cookieWriteObservations, requestPurposeClassificationConfidence: requests } };
        const normalizedConcerns = buildNormalizedConcerns({ reviewFindingCandidates, validationFindings: [], runtimeArtifacts });
        const unifiedFindings = buildUnifiedFindingDisplayPackets({ reviewFindingCandidates, validationFindings: [], validationFindingLookup: new Map(), runtimeArtifacts });
        const coverageOutcomes = deriveGdprEprivacyCoveragePolicyOutcomes({ normalizedConcerns, runtimeArtifacts, coverageLimited: false, scanCompleted: true });
        const pageRows = deriveGdprEprivacyCoverageChecklist({ coverageOutcomes, coverageLimited: false, scanCompleted: true, unifiedFindings });
        return choiceRuntime.consentControlAssessment ? pageRows : pageRows.filter(row =>
          row.id !== "accept_consent_control" && row.id !== "options_settings_preferences_control");
}
