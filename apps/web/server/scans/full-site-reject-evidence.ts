import "server-only";
import { ergoVeritasCrossPageRejectRootFor, fullSiteCrossPageRejectForScan, isErgoVeritasKlaroCanaryPage, isKlaroLoopbackCanaryPage, type FullSiteCrossPageReject } from "@certscore/contracts";
import { query } from "@website-signal-risk-scanner/db";
import { crawlDisplayUrl } from "@website-signal-risk-scanner/shared";
import { projectCrossPageRejectAssessment } from "../../lib/api-v2/cross-page-reject-assessment";
import { loadFullSiteGraphContext } from "./full-site-graph";
import { projectCrossPageRejectCaliforniaEvidence } from "./cross-page-reject-california";
import type { ScanDetailResponse } from "./get-scan-by-id";

type ScopePage = {
  id: string;
  url: string;
  status: string;
  source: string;
  hasLaterRejectReturn?: boolean;
  hasLaterWithdrawalReturn?: boolean;
};

export function presentRejectJourney(journey: FullSiteCrossPageReject): FullSiteCrossPageReject {
  if (journey.result.status !== "observed") return journey;
  const { returnScoringEvidence: _scoringEvidence, ...evidence } = journey.result.evidence;
  return { ...journey, result: { status: "observed", evidence } };
}

export async function loadReportScopePages(scanId: string): Promise<ScopePage[]> {
  const { rows } = await query<{
    id: string; target_url: string; status: string; source: string;
    has_later_reject_return: boolean; has_later_withdrawal_return: boolean;
  }>(
    `select p.id,p.target_url,p.status,p.source,
            c.policy_json #> '{fullSiteScore,score,laterRejectReturns,0}' is not null as has_later_reject_return,
            c.policy_json #> '{fullSiteScore,score,laterWithdrawalReturns,0}' is not null as has_later_withdrawal_return
       from full_site_pages p left join full_site_crawls c on c.scan_id=p.scan_id
      where p.scan_id=$1 and p.status='completed'
      order by (p.source='homepage') desc,p.created_at,p.id`, [scanId]);
  return rows.map(row => ({
    id: row.id, url: crawlDisplayUrl(row.target_url), status: row.status, source: row.source,
    ...(row.has_later_reject_return ? { hasLaterRejectReturn: true } : {}),
    ...(row.has_later_withdrawal_return ? { hasLaterWithdrawalReturn: true } : {}),
  }));
}

export async function loadVerifiedRejectJourneys(input: {
  scanId: string;
  startingUrl: string;
  startingEvidence: unknown;
  startingCompletedAt?: string | null;
  includeReviewCookies?: boolean;
  additionalPages?: readonly ScopePage[];
}) {
  const starting = fullSiteCrossPageRejectForScan(input.startingEvidence, input.scanId, crawlDisplayUrl(input.startingUrl));
  const candidates = input.additionalPages?.filter(page => page.status === "completed" && page.source !== "homepage") ?? [];
  const indexed = candidates.length ? await query<{ id: string }>(
    "select id from full_site_pages where scan_id=$1 and status='completed' and observation_json->>'crossPageRejectRecorded'='true'",
    [input.scanId],
  ) : undefined;
  const recorded = new Set(indexed?.rows.map(row => row.id));
  const eligible = candidates.filter(page => starting || recorded.has(page.id) || ergoVeritasCrossPageRejectRootFor(page.url) ||
    isErgoVeritasKlaroCanaryPage(page.url) || isKlaroLoopbackCanaryPage(page.url));
  if (!starting && !eligible.length) return;
  const additional = await Promise.allSettled(eligible.map(async page => {
    const capture = await loadFullSiteGraphContext(input.scanId, page.id);
    if (!capture || capture.status !== "completed") return;
    const { observation } = capture;
    if (!observation.finalUrl ||
      crawlDisplayUrl(observation.requestedUrl) !== page.url ||
      (observation.finalUrl !== page.url && (!recorded.has(page.id) ||
        new URL(observation.finalUrl).origin !== new URL(page.url).origin)) ||
      !capture.evidence || typeof capture.evidence !== "object") return;
    const journey = fullSiteCrossPageRejectForScan(
      (capture.evidence as Record<string, unknown>).fullSiteCrossPageReject, observation.attemptId, observation.finalUrl,
    );
    return journey && { journey, completedAt: observation.completedAt };
  }));
  const additionalResults = additional.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
  const results = [...(starting ? [{ journey: starting, completedAt: input.startingCompletedAt }] : []), ...additionalResults];
  if (!results.length) return;
  const reviewCookiesByScan = input.includeReviewCookies ? new Map(results.flatMap(({ journey, completedAt }) => {
    if (journey.result.status !== "observed" || !journey.result.evidence.returnScoringEvidence?.cookies.length || !completedAt) return [];
    const { reviewCookies } = projectCrossPageRejectCaliforniaEvidence(journey, journey.scanId, journey.auditedUrl, completedAt);
    return reviewCookies.length ? [[journey.scanId, reviewCookies] as const] : [];
  })) : undefined;
  return {
    starting,
    results: results.map(({ journey }) => journey),
    missing: additional.filter(result => result.status !== "fulfilled" || !result.value).length,
    reviewCookiesByScan,
  };
}

export async function loadFullSiteRejectAssessment(
  record: Pick<ScanDetailResponse, "scan"> & Partial<Pick<ScanDetailResponse, "runtimeArtifacts">>,
  scopePages?: readonly ScopePage[],
) {
  const pages = scopePages ?? await loadReportScopePages(record.scan.id);
  const startingPage = pages.find(page => page.source === "homepage" && page.status === "completed");
  if (!startingPage) return;
  const report = await loadVerifiedRejectJourneys({
    scanId: record.scan.id,
    startingUrl: startingPage.url,
    startingEvidence: record.runtimeArtifacts?.fullSiteCrossPageReject,
    startingCompletedAt: record.scan.completedAt,
    includeReviewCookies: true,
    additionalPages: pages,
  });
  return report && projectCrossPageRejectAssessment(report, report.reviewCookiesByScan);
}
