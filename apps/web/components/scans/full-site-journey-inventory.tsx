import { Suspense } from "react";
import Link from "next/link";
import type { ShadowReportData } from "./report-lab/shadow-report-data";
import { loadCrawlPageView, type loadReportScopePages } from "../../server/scans/full-site-page-view";
import { SinglePageResourceInventory } from "./single-page-resource-inventory";
import { WithdrawalResourceNotes } from "./withdrawal-evidence";
import { CrossPageRejectCookieTable, CrossPageRejectEvidenceDetails, crossPageRejectUnavailableReasons } from "./cross-page-reject-evidence";
import { rejectJourneyReturnItems } from "../../lib/scans/cross-page-reject-summary";
import { withdrawalAvailabilityLabel } from "../../lib/scans/withdrawal-report";
import { laterReturnInventory, mergeJourneyPageInventories } from "../../lib/scans/full-site-journey-resources";
import { LaterRejectReturnEvidence } from "./later-reject-return-evidence";

const journeys = {
  "pre-consent": "Pre-consent",
  accept: "Accept",
  withdrawal: "Withdrawal after Accept",
  reject: "Same-page Reject",
  "reject-cross-page": "Cross-page Reject",
  gpc: "GPC",
  "later-reject": "Later return after Reject",
  "later-withdrawal": "Later return after withdrawal",
} as const;

export type FullSiteEvidenceJourney = keyof typeof journeys;
export type FullSiteJourneyInventory = { journey: FullSiteEvidenceJourney; links: React.ReactNode; evidence?: React.ReactNode };
type Journey = FullSiteEvidenceJourney;
type ScopePages = NonNullable<Awaited<ReturnType<typeof loadReportScopePages>>>;
type CompletedReport = Exclude<ShadowReportData, { resultDisposition: "no_go" }>;

export function fullSiteJourneyInventory({ report, pages, search, retainedReturns }: {
  report: CompletedReport;
  pages: ScopePages;
  search?: Record<string, string | string[] | undefined>;
  retainedReturns?: { reject: boolean; withdrawal: boolean };
}): FullSiteJourneyInventory {
  const value = search?.journey;
  const availableJourneys = (Object.keys(journeys) as Journey[]).filter(key => {
    if (key === "reject-cross-page") return !!report.rejectJourneys?.results.length;
    if (key === "later-reject") return retainedReturns?.reject ?? pages.some(page => page.hasLaterRejectReturn);
    if (key === "later-withdrawal") return retainedReturns?.withdrawal ?? pages.some(page => page.hasLaterWithdrawalReturn);
    return true;
  });
  const journey = availableJourneys.find(key => key === value) ?? "pre-consent";
  const links = <nav aria-label="Page event timeline view" className="ml-auto flex max-w-full flex-wrap justify-end gap-1">
    {availableJourneys.map(key => {
      const query = new URLSearchParams();
      for (const [name, entry] of Object.entries(search ?? {})) {
        if (name !== "journey" && typeof entry === "string") query.set(name, entry);
      }
      if (key !== "pre-consent") query.set("journey", key);
      return <Link key={key} prefetch={false} href={`?${query}#page-event-timeline`}
        aria-current={journey === key ? "true" : undefined}
        className={`rounded-md px-2.5 py-1 text-xs font-medium ${journey === key ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50"}`}>
        {journeys[key]}
      </Link>;
    })}
  </nav>;
  return {
    journey, links,
    evidence: journey === "pre-consent" ? undefined : <Suspense fallback={<p role="status">Loading retained journey evidence…</p>}>
      <JourneyPages report={report} pages={pages} journey={journey} />
    </Suspense>,
  };
}

async function JourneyPages({ report, pages, journey }: {
  report: CompletedReport;
  pages: ScopePages;
  journey: Exclude<Journey, "pre-consent">;
}) {
  const completed = pages.filter(page => page.status === "completed");
  const rows = [];
  // Bound concurrent evidence reads for large crawls.
  for (let offset = 0; offset < completed.length; offset += 6) {
    rows.push(...await Promise.all(completed.slice(offset, offset + 6).map(async scope => {
      const starting = scope.source === "homepage";
      const page = starting ? null : await loadCrawlPageView(report.scan.id, scope.id).catch(() => null);
      const actions = starting ? report.actionInventories : page?.actionInventories;
      const withdrawal = starting ? report.withdrawal : page?.withdrawal;
      const withdrawalInventory = starting ? report.withdrawalInventory : page?.withdrawalInventory;
      const later = journey === "later-reject" ? page?.laterRejectReturn
        : journey === "later-withdrawal" ? page?.laterWithdrawalReturn : undefined;
      const crossPage = journey === "reject-cross-page"
        ? starting ? report.rejectJourneys?.results.find(row => row.auditedUrl === scope.url)?.result : page?.fullSiteCrossPageReject?.result
        : undefined;
      const crossPageEvidence = crossPage?.status === "observed" ? crossPage.evidence : undefined;
      const inventory = journey === "accept" || journey === "reject" ? actions?.[journey]?.inventory
        : journey === "withdrawal" ? (withdrawal?.itemCount != null || withdrawalInventory?.resources.length ? withdrawalInventory : undefined)
        : journey === "gpc" ? starting ? report.gpcResourceInventory?.inventory : (page?.gpcResourceInventory ?? page?.gpcRequestInventory)?.inventory
        : journey === "reject-cross-page" ? starting ? report.rejectJourneys?.inventory : page?.crossPageRejectInventory
        : later ? laterReturnInventory(scope.id, later) : undefined;
      const cookies = journey === "reject-cross-page" ? starting ? report.rejectJourneys?.reviewCookies : page?.crossPageReviewCookies : undefined;
      const crossPageComplete = crossPageEvidence && rejectJourneyReturnItems(crossPageEvidence).complete;
      const count = journey !== "reject-cross-page" || crossPageComplete || inventory?.resources.length ? inventory?.resources.length : undefined;
      return { scope, starting, inventory: count === undefined ? undefined : inventory, later, cookies, withdrawal, crossPageEvidence, crossPage, count };
    })));
  }
  const measured = rows.filter(row => row.inventory || row.later?.status === "completed" || row.cookies?.length).length;
  const siteInventory = mergeJourneyPageInventories(rows.map(({ scope, inventory }) => ({ pageId: scope.id, inventory })));
  return <>
    <SinglePageResourceInventory key={journey} inventory={siteInventory} embedded initialVisit={false}
      defaultView="resources" phaseLabel={journeys[journey]} anchorId="site-journey-resource-table"
      sitePages={Object.fromEntries(pages.map(page => [page.id, page.url]))} report={{ scan: report.scan }}
      emptyResourceText={rows.some(row => row.inventory) ? "No resources were observed in the retained captures for this journey." : "Resource inventory was unavailable for this journey."} />
    <h3 className="mt-5 text-sm font-semibold text-slate-900">Evidence by page</h3>
    <p className="mb-3 text-xs text-slate-600">{measured} of {pages.length} pages with retained inventory or return evidence</p>
    <div className="space-y-2">
      {rows.map(({ scope, starting, inventory, later, cookies, withdrawal, crossPageEvidence, crossPage, count }) => {
        const url = new URL(scope.url);
        const title = starting ? "Starting page" : `${url.pathname}${url.search}`;
        const unavailable = crossPage?.status === "unavailable" ? crossPageRejectUnavailableReasons[crossPage.reason]
          : journey === "withdrawal" && withdrawal ? withdrawalAvailabilityLabel(withdrawal.reason) : undefined;
        const summary = count !== undefined ? `${count} ${count === 1 ? "resource" : "resources"}`
          : journey === "withdrawal" && withdrawal?.reason === "no_qualifying_accept_activity" ? "Skipped"
          : later?.status === "completed" || cookies?.length ? "Evidence retained" : "Inventory unavailable";
        return <details key={`${journey}-${scope.id}`} className="rounded-lg border border-slate-200 px-3">
          <summary title={scope.url} className="h-9 cursor-pointer truncate text-sm leading-9">
            <span className="ml-1 font-medium">{title}</span>
            <span className="ml-2 text-slate-600">· {summary}</span>
          </summary>
          <div className="border-t border-slate-100 pb-3">
            {inventory && <SinglePageResourceInventory key={scope.id} inventory={inventory} embedded initialVisit={false}
              defaultView={count === 0 ? "resources" : undefined} phaseLabel={journeys[journey]}
              anchorId={`journey-inventory-${scope.id}`} report={{ scan: { id: report.scan.id, url: scope.url } }} />}
            {journey === "withdrawal" && withdrawal ? <WithdrawalResourceNotes page={withdrawal} /> : null}
            {cookies?.length ? <CrossPageRejectCookieTable cookies={cookies} reviewFocus={report.reviewFocus} /> : null}
            {crossPageEvidence ? <CrossPageRejectEvidenceDetails evidence={crossPageEvidence} observationOnly /> : null}
            {later ? <LaterRejectReturnEvidence receipts={[later]} afterWithdrawal={journey === "later-withdrawal"} /> : null}
            {!inventory && !later && !cookies?.length ? <p className="pt-3 text-sm text-slate-600">{unavailable || "Services and resources were unavailable for this journey on this page."}</p> : null}
          </div>
        </details>;
      })}
    </div>
    {!rows.length ? <p className="text-sm text-slate-600">Journey evidence is available after page captures finish.</p> : null}
  </>;
}
