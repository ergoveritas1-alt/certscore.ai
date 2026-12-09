import type { ReportReviewFocus } from "@certscore/api-contracts";
import { ConsentTrackingSummary } from "../../../components/scans/consent-tracking-summary";
import { ReportInventoryNavigation } from "../../../components/scans/report-inventory-navigation";
import { ReportPhaseEvidence } from "../../../components/scans/report-phase-evidence";
import { summarizeWithdrawalPages } from "../../../lib/scans/withdrawal-report";
import type { loadCrawlPageView } from "../../../server/scans/full-site-page-view";

type Page = NonNullable<Awaited<ReturnType<typeof loadCrawlPageView>>>;

export function WithdrawalComparison({ pages, focus, fullSiteHref }: {
  pages: { label: string; page: Page; href: string }[];
  focus: ReportReviewFocus;
  fullSiteHref: string;
}) {
  return <main className="mx-auto max-w-[1550px] px-4 py-6 text-slate-950 sm:px-6">
    <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">Withdrawal after Accept</h1>
      <a href={fullSiteHref} className="text-sm font-medium text-sky-800 hover:underline">Full-site report</a>
    </header>
    <div className="grid gap-4 min-[760px]:grid-cols-2">
      {pages.map(({ label, page, href }) => {
        const pageId = page.timeline.pageId;
        const headingId = `comparison-${pageId}`;
        return <section key={pageId} aria-labelledby={headingId} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
          <header className="mb-3 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={headingId} className="text-xl font-semibold">{label}</h2>
              <a href={href} className="text-xs font-medium text-sky-800 hover:underline">Open page report</a>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
              {[["GDPR/ePrivacy", page.score], ["California (CCPA/CPRA)", page.california.score]].map(([name, score]) => (
                <div key={name} className="min-w-0">
                  <dt className="text-xs font-medium text-slate-600">{name}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{score ?? "Unavailable"}{score !== null && <span className="ml-1 text-xs font-normal text-slate-500">/ 100</span>}</dd>
                </div>
              ))}
            </dl>
          </header>
          <ReportInventoryNavigation initialPhase="withdrawal" inventoryAnchorId={`${headingId}-resources`}>
            <ConsentTrackingSummary crawl initialTile="accept" tiles={page.tiles[focus].filter(tile => tile.id === "accept")}
              withdrawal={page.withdrawal ? summarizeWithdrawalPages([page.withdrawal]) : undefined} />
            <ReportPhaseEvidence retainedPage stackedWithdrawal timelineAnchorId={`${headingId}-timeline`}
              report={{ scan: { id: pageId, url: page.url }, reviewFocus: focus, timeline: page.timeline.events,
                actionTimelines: { accept: page.timeline.accept, reject: page.timeline.reject }, withdrawal: page.withdrawal,
                resourceInventory: page.inventory, actionInventories: page.actionInventories, collectionTableRows: page.formRows,
                afterAcceptFormsLimited: page.afterAcceptLimited }} />
          </ReportInventoryNavigation>
        </section>;
      })}
    </div>
  </main>;
}
