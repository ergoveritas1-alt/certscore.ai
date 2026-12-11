import { fullSiteJourneyInventory } from "../../../components/scans/full-site-journey-inventory";
import { WithdrawalComparison } from "./withdrawal-comparison";
import { OneTrustRejectReturnReport } from "./onetrust-reject-return-report";
import { LaterReturnComparison } from "./later-return-comparison";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { crossPageRejectEvidenceSchema, individualSelectionResources, localIndividualSelectionSchema, summarizeIndividualSelection, type LocalIndividualSelection } from "@certscore/contracts";
import { z } from "zod";
import { crawlObservationSchema } from "@website-signal-risk-scanner/shared";
import { CrossPageRejectActivitySummary, CrossPageRejectCookieTable, CrossPageRejectEvidenceCard, FullSiteCrossPageRejectCard } from "../../../components/scans/cross-page-reject-evidence";
import { CrawlReportScope } from "../../../components/scans/full-site-report-scope";
import { EvidenceHeaderStatus } from "../../../components/scans/evidence-header-status";
import { EvidenceSectionHeader } from "../../../components/scans/evidence-section-header";
import { FullSiteReportContinuity } from "../../../components/scans/full-site-report-continuity";
import { FullSiteSelectedPage } from "../../../components/scans/full-site-selected-page";
import { SiteFooter } from "../../../components/layout/site-footer";
import { ShadowScanReport } from "../../../components/scans/report-lab/shadow-scan-report";
import { LocalAuditSpiderGraphs } from "../../../components/scans/local-audit-spider-graphs";
import { loadLocalAuditRadar } from "../../../server/scans/local-audit-radar";
import { resolveReportReviewFocus, REVIEW_FOCUS_LABELS } from "../../../lib/scans/report-review-focus";
import { loadCrawlPageView, loadReportRejectJourneys, loadReportScopePages } from "../../../server/scans/full-site-page-view";
import { loadFullSiteReport } from "../../../server/scans/full-site-report";
import { loadPersistedScanReportProjection } from "../../../server/scans/scan-report-projection";
import { buildVerifiedTimelineReportModel } from "../../../server/scans/verified-timeline-report-model";

export const dynamic = "force-dynamic";

const fivePageReportSchema = z.object({
  scanId: z.string().uuid(), site: z.literal("https://www.ergoveritas.com"),
  runtime: z.literal("local_inventory_worker"), status: z.enum(["running", "completed", "stopped"]),
  stopReason: z.string().nullable(), startedAt: z.string(), completedAt: z.string().nullable(),
  totals: z.object({ requestEvents: z.number(), cookies: z.number(), storage: z.number(), embedServices: z.number() }),
  pages: z.array(z.object({ id: z.string().uuid(), label: z.string(), url: z.string().url(),
    observation: crawlObservationSchema, pilot: z.unknown() })).max(5),
});

function FivePageReport({ report }: { report: z.infer<typeof fivePageReportSchema> }) {
  const completed = report.pages.filter(page => page.observation.status === "completed").length;
  return <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 text-slate-950">
    <header>
      <p className="text-xs font-medium text-slate-600">CertScore.ai · Synthetic canary</p>
      <h1 className="mt-1 text-3xl font-semibold">ErgoVeritas site scan</h1>
      <p className="mt-2 text-sm text-slate-700">Live pages scanned by the local inventory worker. Each test uses a fresh browser context.</p>
      <p className="mt-1 text-sm text-slate-700">{completed} of 5 pages completed · {report.status === "running" ? "In progress" : report.status === "stopped" ? "Stopped" : "Finished"}</p>
      {report.status === "stopped" && report.stopReason ? <p className="mt-2 text-sm text-slate-700">{report.stopReason}</p> : null}
      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-4">
        <div><dt>Network request events</dt><dd className="text-xl font-semibold">{report.totals.requestEvents}</dd></div>
        <div><dt>Distinct cookies</dt><dd className="text-xl font-semibold">{report.totals.cookies}</dd></div>
        <div><dt>Distinct storage entries</dt><dd className="text-xl font-semibold">{report.totals.storage}</dd></div>
        <div><dt>Embed services</dt><dd className="text-xl font-semibold">{report.totals.embedServices}</dd></div>
      </dl>
    </header>
    {report.pages.length > 0 ? <nav aria-label="Scanned pages" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {report.pages.map(page => <a key={page.id} href={`#page-${page.id}`} className="font-medium text-blue-800 underline">{page.label}</a>)}
    </nav> : null}
    {report.pages.map(({ id, label, url, observation, pilot }) => <article key={id} id={`page-${id}`} className="scroll-mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <h2 className="text-xl font-semibold">{label}</h2>
      <p className="mt-1 break-all text-sm text-slate-700">{url}</p>
      <p className="mt-2 text-sm text-slate-700">Inventory {observation.status}{observation.httpStatus ? ` · HTTP ${observation.httpStatus}` : ""}</p>
      {observation.parentScanId === report.scanId && observation.pageJobId === id && observation.finalUrl ?
        <FullSiteCrossPageRejectCard value={pilot} scanId={observation.attemptId} auditedUrl={observation.finalUrl} headingId={`reject-${id}`} /> : null}
    </article>)}
  </main>;
}

function IndividualSelectionEvidence({ result }: { result?: LocalIndividualSelection }) {
  const counts = result?.status === "completed" ? summarizeIndividualSelection(result) : null;
  const recap = counts
    ? `Starting page · ${counts.advertising} unexpected ad ${counts.advertising === 1 ? "request" : "requests"}`
    : "Starting page · Evidence unavailable";
  return <details id="individual-selection" data-evidence-no-auto-open="" className="border-b border-r border-zinc-200 p-5">
    <EvidenceSectionHeader title="Individual selection" recap={recap}
      badge={counts && counts.advertising > 0 ? <EvidenceHeaderStatus rows={[{ status: "Review signal" }]} /> : undefined} />
    {result?.status === "completed" && counts ? <div className="mt-3 min-w-0 text-sm leading-5 text-zinc-700">
      <p className="text-xs text-zinc-600">Verified saved choice</p>
      <dl className="mt-2 divide-y divide-zinc-200 rounded-md border border-zinc-200">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-2">
          <dt className="font-medium">Analytics <span className="font-normal text-zinc-600">· Allowed</span></dt>
          <dd>{counts.analytics} successful {counts.analytics === 1 ? "request" : "requests"}</dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-2">
          <dt className="font-medium">Advertising <span className="font-normal text-zinc-600">· Off</span></dt>
          <dd className={counts.advertising > 0 ? "font-semibold text-rose-800" : undefined}>
            {counts.advertising} unexpected {counts.advertising === 1 ? "request" : "requests"}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-sm">
        {counts.advertising > 0 ? "Advertising activity continued after the saved choice was verified."
          : "No successful advertising requests were observed after the page confirmed Advertising was off."}
      </p>
      <p className="mt-2 text-slate-600">Observed for {result.observationMs / 1_000} s after verification.</p>
      <div className="mt-2 overflow-auto rounded border border-slate-200 bg-white">
        <table aria-label="Individual selection requests" className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-100"><tr>
            <th scope="col" className="p-2">Resource</th><th scope="col" className="p-2">Purpose</th>
            <th scope="col" className="p-2">HTTP status</th><th scope="col" className="p-2">After verification</th>
          </tr></thead>
          <tbody>{result.requests.map((request, index) => <tr className="border-b border-slate-100 last:border-0" key={index}>
            <td className="break-all p-2 font-mono">{request.resource}</td>
            <td className="p-2 capitalize">{individualSelectionResources[request.resource]}</td>
            <td className="p-2 tabular-nums">{request.httpStatus}</td>
            <td className="whitespace-nowrap p-2 tabular-nums">{request.afterVerificationMs} ms</td>
          </tr>)}</tbody>
        </table>
      </div>
    </div> : <p className="mt-3 text-sm text-zinc-700">Individual selection could not be verified.</p>}
  </details>;
}

async function StandardLocalhostReport({ pageId, scanId, source, reviewFocus, compare, journey }: {
  pageId?: string; scanId: string; source: "klaro-individual-selection" | "klaro-later-return-cap" | "klaro-live-journey-inventory" | "klaro-live-nested-recheck" | "klaro-live-nested" | "klaro-live-nested-baseline" | "klaro-live-retained-cookie-withdrawal" | "klaro-retained-cookie-withdrawal-storage" | "klaro-return-storage" | "klaro-mixed-nested-iframe" | "klaro-mixed-cross-origin-iframe" | "klaro-cross-origin-iframe" | "klaro-worker" | "klaro-iframe" | "klaro-cross-origin" | "klaro-withdrawal-cookie-expiry" | "klaro-cookie-expiry" | "klaro-expired-reject-return" | "klaro-local-storage" | "klaro-live-homepage-count" | "klaro-live-homepage-withdrawal" | "klaro-live-homepage-rescan" | "klaro-later-withdrawal-return" | "klaro-later-reject-return" | "klaro-withdrawal-comparison" | "klaro-withdrawal-activity" | "klaro-withdrawal-default" | "standard" | "klaro" | "klaro-live" | "klaro-live-updated" | "klaro-live-homepage" | "klaro-live-homepage-gpc" | "klaro-live-homepage-link" | "klaro-live-homepage-cross-page-ca" | "klaro-stress" | "klaro-dirty-ca" | "klaro-loopback-reject-override";
  reviewFocus?: string | string[];
  compare?: boolean;
  journey?: string | string[];
}) {
  const database = process.env.DATABASE_URL;
  const readDatabase = process.env.DATABASE_READ_URL;
  const isLoopback = (url: string) => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  if (!database || !isLoopback(database) || (readDatabase && !isLoopback(readDatabase))) notFound();
  const [record, pages] = await Promise.all([loadPersistedScanReportProjection({ scanId }), loadReportScopePages(scanId)]);
  const expectedSources = {
    "klaro-individual-selection": "operator-localhost-ergoveritas-klaro-individual-selection-canary",
    "klaro-withdrawal-default": "operator-localhost-ergoveritas-klaro-withdrawal-default-canary",
    "klaro-withdrawal-activity": "operator-localhost-ergoveritas-klaro-withdrawal-activity-canary",
    "klaro-withdrawal-comparison": "operator-localhost-ergoveritas-klaro-withdrawal-comparison-canary",
    "klaro-later-withdrawal-return": "operator-localhost-ergoveritas-klaro-later-withdrawal-return-canary",
    "klaro-later-reject-return": "operator-localhost-ergoveritas-klaro-later-reject-return-canary",
    standard: "operator-localhost-ergoveritas-canary",
    klaro: "operator-localhost-ergoveritas-klaro-canary",
    "klaro-live": "operator-localhost-ergoveritas-klaro-live-canary",
    "klaro-live-updated": "operator-localhost-ergoveritas-klaro-live-updated-canary",
    "klaro-live-homepage": "operator-localhost-ergoveritas-klaro-live-homepage-canary",
    "klaro-live-homepage-gpc": "operator-localhost-ergoveritas-klaro-live-homepage-gpc-canary",
    "klaro-live-homepage-cross-page-ca": "operator-localhost-ergoveritas-klaro-live-homepage-cross-page-ca-canary",
    "klaro-later-return-cap": "operator-localhost-ergoveritas-klaro-later-return-cap-canary",
    "klaro-live-journey-inventory": "operator-localhost-ergoveritas-klaro-live-journey-inventory-canary",
    "klaro-live-nested-recheck": "operator-localhost-ergoveritas-klaro-live-nested-recheck-canary",
    "klaro-live-nested": "operator-localhost-ergoveritas-klaro-live-nested-canary",
    "klaro-live-nested-baseline": "operator-localhost-ergoveritas-klaro-live-nested-baseline-canary",
    "klaro-live-retained-cookie-withdrawal": "operator-localhost-ergoveritas-klaro-live-retained-cookie-withdrawal-canary",
    "klaro-retained-cookie-withdrawal-storage": "operator-localhost-ergoveritas-klaro-retained-cookie-withdrawal-storage-canary",
    "klaro-return-storage": "operator-localhost-ergoveritas-klaro-return-storage-canary",
    "klaro-mixed-nested-iframe": "operator-localhost-ergoveritas-klaro-mixed-nested-iframe-canary",
    "klaro-mixed-cross-origin-iframe": "operator-localhost-ergoveritas-klaro-mixed-cross-origin-iframe-canary",
    "klaro-cross-origin-iframe": "operator-localhost-ergoveritas-klaro-cross-origin-iframe-canary",
    "klaro-worker": "operator-localhost-ergoveritas-klaro-worker-canary",
    "klaro-iframe": "operator-localhost-ergoveritas-klaro-iframe-canary",
    "klaro-cross-origin": "operator-localhost-ergoveritas-klaro-cross-origin-canary",
    "klaro-withdrawal-cookie-expiry": "operator-localhost-ergoveritas-klaro-withdrawal-cookie-expiry-canary",
    "klaro-cookie-expiry": "operator-localhost-ergoveritas-klaro-cookie-expiry-canary",
    "klaro-expired-reject-return": "operator-localhost-ergoveritas-klaro-expired-reject-return-canary",
    "klaro-local-storage": "operator-localhost-ergoveritas-klaro-local-storage-canary",
    "klaro-live-homepage-count": "operator-localhost-ergoveritas-klaro-live-homepage-count-canary",
    "klaro-live-homepage-withdrawal": "operator-localhost-ergoveritas-klaro-live-homepage-withdrawal-canary",
    "klaro-live-homepage-rescan": "operator-localhost-ergoveritas-klaro-live-homepage-rescan-canary",
    "klaro-live-homepage-link": "operator-localhost-ergoveritas-klaro-live-homepage-link-canary",
    "klaro-stress": "operator-localhost-ergoveritas-klaro-stress-canary",
    "klaro-loopback-reject-override": "operator-localhost-ergoveritas-klaro-loopback-reject-override-canary",
    "klaro-dirty-ca": "operator-localhost-ergoveritas-klaro-dirty-ca-canary",
  };
  const expectedSource = expectedSources[source];
  if (!record || record.scan.scanConfigJson?.source !== expectedSource || pages.length !== ((source === "klaro-live-homepage" || source === "klaro-live-homepage-gpc" || source === "klaro-live-homepage-link" || source === "klaro-live-homepage-rescan" || source === "klaro-later-return-cap" || source === "klaro-live-journey-inventory" || source === "klaro-live-nested-recheck" || source === "klaro-live-nested" || source === "klaro-live-nested-baseline" || source === "klaro-live-retained-cookie-withdrawal" || source === "klaro-retained-cookie-withdrawal-storage" || source === "klaro-return-storage" || source === "klaro-mixed-nested-iframe" || source === "klaro-mixed-cross-origin-iframe" || source === "klaro-cross-origin-iframe" || source === "klaro-worker" || source === "klaro-iframe" || source === "klaro-cross-origin" || source === "klaro-withdrawal-cookie-expiry" || source === "klaro-cookie-expiry" || source === "klaro-expired-reject-return" || source === "klaro-local-storage" || source === "klaro-live-homepage-count" || source === "klaro-live-homepage-withdrawal" || source === "klaro-live-homepage-cross-page-ca" || source === "klaro-loopback-reject-override" || source === "klaro-withdrawal-comparison" || source === "klaro-individual-selection" || source === "klaro-withdrawal-default" || source === "klaro-withdrawal-activity" || source === "klaro-later-reject-return" || source === "klaro-later-withdrawal-return") ? 6 : 5)) notFound();
  const focus = resolveReportReviewFocus(reviewFocus, record.scan.scanFromValue);
  if (compare && source === "klaro-withdrawal-comparison") {
    const variants = [
      { file: "dirty.html", label: "A Dirty" },
      { file: "clean.html", label: "A Clean" },
    ];
    const comparison = await Promise.all(variants.map(async ({ file, label }) => {
      const scope = pages.find(page => page.source !== "homepage" && new URL(page.url).pathname.endsWith("/" + file));
      if (!scope) notFound();
      const page = await loadCrawlPageView(scanId, scope.id);
      if (!page?.withdrawal) notFound();
      const query = new URLSearchParams({ source, reportPage: scope.id, reviewFocus: focus });
      return { label, page, href: `?${query}#report-overview` };
    }));
    return <WithdrawalComparison pages={comparison} focus={focus} fullSiteHref={`?${new URLSearchParams({ source, reviewFocus: focus })}#report-overview`} />;
  }
  const selected = pages.find(page => page.id === pageId);
  if (pageId && !selected) notFound();
  const selectedChild = selected && selected.source !== "homepage" ? selected : undefined;
  const [site, page] = await Promise.all([
    loadFullSiteReport(scanId, new URLSearchParams({ kind: "all", sort: "priority" })),
    selectedChild ? loadCrawlPageView(scanId, selectedChild.id) : null,
  ]);
  if (!site || site.summary.state.status !== "completed") notFound();
  if (compare) {
    const journey = page?.fullSiteCrossPageReject?.result;
    if (source !== "klaro-loopback-reject-override" || !selectedChild || !page || journey?.status !== "observed") notFound();
    const variant = /\/(clean|dirty)\.html$/.exec(new URL(selectedChild.url).pathname)?.[1];
    if (!variant) notFound();
    return <main className="mx-auto max-w-[1400px] px-4 py-6 text-slate-950 sm:px-6">
      <h1 className="text-2xl font-semibold">A_{variant} cross-page Reject</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {(["gdpr_eprivacy", "ccpa_cpra"] as const).map(mode => {
          const query = new URLSearchParams({ source, reportPage: selectedChild.id, reviewFocus: mode });
          return <section key={mode} aria-label={REVIEW_FOCUS_LABELS[mode]} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{REVIEW_FOCUS_LABELS[mode]}</h2>
              <a className="text-sm font-medium text-sky-800 hover:underline"
                href={`/dev-fixtures/cross-page-reject?${query}#page-event-timeline`}>Open full {REVIEW_FOCUS_LABELS[mode]} report</a>
            </div>
            <CrossPageRejectActivitySummary evidence={journey.evidence} />
            <CrossPageRejectCookieTable cookies={page.crossPageReviewCookies} reviewFocus={mode} />
          </section>;
        })}
      </div>
    </main>;
  }
  // This development-only preview has no signed-in browser session for the
  // regular scope-scores endpoint. Provide the persisted index with the page.
  const scoreIndex = site.score?.pageScores ? {
    site: { eu: site.score.value, ca: site.score.californiaSiteScore?.score ?? null },
    pages: site.score.pageScores,
  } : undefined;
  if (selectedChild) {
    return <>
      <CrawlReportScope pages={pages} scoreIndex={scoreIndex} selected={selectedChild.id} fixtureSource={source}>
        <FullSiteSelectedPage page={page} url={selectedChild.url} focus={focus} />
      </CrawlReportScope>
      <SiteFooter />
    </>;
  }
  const startingUrl = pages.find(page => page.source === "homepage")?.url ?? "";
  const startingSelection = source === "klaro-individual-selection"
    ? localIndividualSelectionSchema.safeParse(record.runtimeArtifacts?.individualSelection).data : undefined;
  const [report, rejectJourneys, auditRadar] = await Promise.all([buildVerifiedTimelineReportModel(record),
    loadReportRejectJourneys({ scanId, startingUrl, startingEvidence: record.runtimeArtifacts?.fullSiteCrossPageReject,
      additionalPages: selected ? undefined : pages }),
    !selected && source === "klaro-individual-selection"
      ? loadLocalAuditRadar(scanId, (await headers()).get("host"))
      : Promise.resolve(null)]);
  return <CrawlReportScope pages={pages} scoreIndex={scoreIndex} selected={selected?.id} fixtureSource={source}>
    <FullSiteReportContinuity scanId={scanId} cacheScope="localhost-ergoveritas-canary" initialData={site}>
      <ShadowScanReport crawlPageId={selected?.id}
        afterDetailedEvidence={auditRadar ? <LocalAuditSpiderGraphs snapshot={auditRadar} reportScanId={scanId} /> : undefined}
        individualSelectionEvidence={startingSelection?.url === startingUrl ? <IndividualSelectionEvidence result={startingSelection} /> : undefined}
        journeyInventory={report.resultDisposition !== "no_go" && !selected ? fullSiteJourneyInventory({
          report: { ...report, rejectJourneys, reviewFocus: focus }, pages, search: { source, reviewFocus: focus, journey },
          retainedReturns: { reject: !!site.score?.laterRejectReturns?.length, withdrawal: !!site.score?.laterWithdrawalReturns?.length },
        }) : undefined} mode="public" reviewFocus={focus} report={report.resultDisposition === "no_go" ? report : {
        ...report, rejectJourneys, fullSite: selected ? undefined : report.fullSite,
      }} variant="timeline" />
    </FullSiteReportContinuity>
  </CrawlReportScope>;
}

export default async function CrossPageRejectPreview({ searchParams }: {
  searchParams: Promise<{ source?: string | string[]; reportPage?: string; reviewFocus?: string | string[]; compare?: string | string[]; journey?: string | string[] }>;
}) {
  if (process.env.NODE_ENV !== "development" ||
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test((await headers()).get("host") ?? "")) notFound();
  const { source, reportPage, reviewFocus, compare, journey } = await searchParams;
  if (source === "onetrust-later-reject") return <OneTrustRejectReturnReport reviewFocus={reviewFocus} />;
  if (source === "klaro-live-later-12s" || source === "klaro-live-later-60s") return <LaterReturnComparison reviewFocus={reviewFocus} source={source} />;
  const file = path.resolve(process.cwd(), "../../artifacts/cross-page-reject-localhost",
    source === "klaro-live" || source === "klaro-live-updated" || source === "klaro-live-homepage" || source === "klaro-live-homepage-gpc" || source === "klaro-live-homepage-link" || source === "klaro-live-homepage-rescan" || source === "klaro-later-return-cap" || source === "klaro-live-journey-inventory" || source === "klaro-live-nested-recheck" || source === "klaro-live-nested" || source === "klaro-live-nested-baseline" || source === "klaro-live-retained-cookie-withdrawal" || source === "klaro-retained-cookie-withdrawal-storage" || source === "klaro-return-storage" || source === "klaro-mixed-nested-iframe" || source === "klaro-mixed-cross-origin-iframe" || source === "klaro-cross-origin-iframe" || source === "klaro-worker" || source === "klaro-iframe" || source === "klaro-cross-origin" || source === "klaro-withdrawal-cookie-expiry" || source === "klaro-cookie-expiry" || source === "klaro-expired-reject-return" || source === "klaro-local-storage" || source === "klaro-live-homepage-count" || source === "klaro-live-homepage-withdrawal" || source === "klaro-live-homepage-cross-page-ca" || source === "klaro-stress" || source === "klaro-dirty-ca" || source === "klaro-loopback-reject-override" || source === "klaro-withdrawal-comparison" || source === "klaro-individual-selection" || source === "klaro-withdrawal-default" || source === "klaro-withdrawal-activity" || source === "klaro-later-reject-return" || source === "klaro-later-withdrawal-return" ? source + "-localhost-full-site-receipt.json" :
      source === "klaro" ? "klaro-localhost-full-site-receipt.json" : source === "standard" ? "standard-localhost-full-site-receipt.json" :
      source === "five-page" ? "five-page-scan-receipt.json" : source === "live" ? "ergoveritas-live-receipt.json" :
      source === "exceptions" ? "exception-receipts.json" : "return-to-a-receipt.json");
  const input = await readFile(file, "utf8").catch(error => {
    if (error.code === "ENOENT") notFound();
    throw error;
  });
  if (source === "standard" || source === "klaro" || source === "klaro-live" || source === "klaro-live-updated" || source === "klaro-live-homepage" || source === "klaro-live-homepage-gpc" || source === "klaro-live-homepage-link" || source === "klaro-live-homepage-rescan" || source === "klaro-later-return-cap" || source === "klaro-live-journey-inventory" || source === "klaro-live-nested-recheck" || source === "klaro-live-nested" || source === "klaro-live-nested-baseline" || source === "klaro-live-retained-cookie-withdrawal" || source === "klaro-retained-cookie-withdrawal-storage" || source === "klaro-return-storage" || source === "klaro-mixed-nested-iframe" || source === "klaro-mixed-cross-origin-iframe" || source === "klaro-cross-origin-iframe" || source === "klaro-worker" || source === "klaro-iframe" || source === "klaro-cross-origin" || source === "klaro-withdrawal-cookie-expiry" || source === "klaro-cookie-expiry" || source === "klaro-expired-reject-return" || source === "klaro-local-storage" || source === "klaro-live-homepage-count" || source === "klaro-live-homepage-withdrawal" || source === "klaro-live-homepage-cross-page-ca" || source === "klaro-stress" || source === "klaro-dirty-ca" || source === "klaro-loopback-reject-override" || source === "klaro-withdrawal-comparison" || source === "klaro-individual-selection" || source === "klaro-withdrawal-default" || source === "klaro-withdrawal-activity" || source === "klaro-later-reject-return" || source === "klaro-later-withdrawal-return") {
    const receipt = z.object({ scanId: z.string().uuid(), status: z.literal("completed") }).safeParse(JSON.parse(input));
    if (!receipt.success) notFound();
    return <StandardLocalhostReport scanId={receipt.data.scanId} pageId={reportPage} source={source} reviewFocus={reviewFocus} compare={compare === "1"} journey={journey} />;
  }
  if (source === "five-page") return <FivePageReport report={fivePageReportSchema.parse(JSON.parse(input))} />;
  const cases = z.array(crossPageRejectEvidenceSchema).max(8).parse(JSON.parse(input));
  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-950">CertScore.ai cross-page Reject preview</h1>
      {cases.map(evidence => <CrossPageRejectEvidenceCard key={evidence.scanId} value={evidence}
        scanId={evidence.scanId} auditedUrl={evidence.auditedUrl} headingId={evidence.scanId} />)}
    </main>
  );
}
