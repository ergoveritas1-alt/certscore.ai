"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { WithdrawalSummary } from "./withdrawal-evidence";
import { LaterRejectReturnEvidence } from "./later-reject-return-evidence";
import type { LocalKlaroRejectReturn, LocalRejectReturn } from "@certscore/contracts";
import type { WithdrawalAssessment } from "@certscore/api-contracts";
import { AdTechRequestDetails } from "./adtech-request-details";
import type { ReportRequestDetail } from "@certscore/api-contracts";
import { GpcRequestTable } from "./gpc-request-table";
import { GpcRequestBars, GpcSignalReadbacks } from "./gpc-report-observations";
import { ClassificationCounts } from "./report-inventory-summary";
import { DisclosureChevron } from "./report-finding-row";
import { EvidenceJumpLink } from "./evidence-jump-link";
import { InfoTip } from "./info-tip";
import { useReportInventoryNavigation } from "./report-inventory-navigation";
import { VendorBrandLogo } from "./vendor-brand-chip";
import { RejectJourneyDetails } from "./cross-page-reject-evidence";
import { ClassificationSignal, IdentifiedServiceChips, ConsentObservationFacts, RejectPathSummary } from "./reject-path-summary";
import type { ConsentTrackingTile } from "../../lib/scans/consent-tracking-overview";
import { summarizeRejectJourneys, type RejectJourneyReport } from "../../lib/scans/cross-page-reject-summary";
import { observedWithdrawalRequests, withdrawalReversal } from "../../lib/scans/withdrawal-report";

const format = (count: number) => count.toLocaleString("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const statusLabel = { recorded: "Recorded", partial: "Partial", not_tested: "Not tested", unavailable: "NA" } as const;
const tileDescription = "Flagged-item totals count distinct non-essential resources and resources needing review. Repeated requests to the same endpoint count once per known method. Cookies count when observed stored or sent. The GPC total adds the advertising and marketing request count to the analytics and session replay request count during the matched GPC window. Expand it to compare each category with baseline. NA means the count is unavailable.";

function showsPartialInventory(tile: ConsentTrackingTile) {
  return tile.id === "before" && tile.state === "partial" && tile.count === null;
}

function canExpandTile(tile: ConsentTrackingTile, canNavigate: boolean) {
  if (tile.caption) return true;
  if (!showsPartialInventory(tile) && (tile.count === null || tile.count <= 0)) return false;
  return Boolean(tile.gpcWindow || tile.notes?.length || tile.facts?.length || tile.services?.length ||
    tile.metrics?.some(metric => metric.value != null || Object.values(metric.counts ?? {}).some(value => value != null)) ||
    tile.evidence === "forms" || tile.evidence === "privacy" || (tile.evidence && canNavigate));
}

type GpcTileCounts = Pick<ConsentTrackingTile, "count" | "breakdown" | "state" | "contributors"> & { scanId: string; graphHash: string };

const GpcContext = createContext<{ tile?: ConsentTrackingTile; summaryTile?: ConsentTrackingTile }>({});

export function GpcInventoryProvider({ tile, summaryTile, children }: { tile?: ConsentTrackingTile; summaryTile?: ConsentTrackingTile; children: ReactNode }) {
  const scanId = tile?.deferredGpc?.scanId;
  const graphHash = tile?.deferredGpc?.graphHash;
  const [resolved, setResolved] = useState<GpcTileCounts | null>(null);
  useEffect(() => {
    if (!scanId || !graphHash) return;
    const controller = new AbortController();
    async function readSummary(scanId: string, graphHash: string) {
      try {
        const result = await fetch(`/api/scans/${encodeURIComponent(scanId)}/runtime-evidence-graph?view=gpc-flagged-items`,
          { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        if (!result.ok) return;
        const data: GpcTileCounts | null = await result.json();
        if (data?.scanId === scanId && data.graphHash === graphHash && !controller.signal.aborted) setResolved(data);
      } catch { /* Keep the count supported by the report itself. */ }
    }
    void readSummary(scanId, graphHash);
    return () => controller.abort();
  }, [scanId, graphHash]);
  const current = tile && resolved && scanId === resolved.scanId && graphHash === resolved.graphHash
    ? { ...tile, ...resolved } : tile;
  return <GpcContext.Provider value={{ tile: current, summaryTile }}>{children}</GpcContext.Provider>;
}

export function GpcInventoryRecap({ fallback }: { fallback: ReactNode }) {
  const { tile } = useContext(GpcContext);
  if (tile?.count == null || tile.state !== "recorded") return <>{fallback}</>;
  return <>{format(tile.count)} flagged {tile.count === 1 ? "item" : "items"}</>;
}

export function GpcInventoryContributors() {
  const { tile } = useContext(GpcContext);
  if (!tile?.contributors?.length) return null;
  const items = tile.contributors.flatMap(group => group.items ?? []);
  return <details className="rounded-md border border-zinc-200 px-3 py-2">
    <summary className="cursor-pointer font-medium text-zinc-800">Flagged items by service</summary>
    <table className="mt-2 w-full text-left text-xs tabular-nums"><thead><tr>
      <th scope="col">Service or endpoint</th><th scope="col">Non-essential</th><th scope="col">Review</th>
    </tr></thead><tbody>{tile.contributors.map(group => <tr key={group.service} className="border-t border-zinc-100">
      <th scope="row" className="py-1 font-normal"><span className="flex items-center gap-1.5">
        <VendorBrandLogo label={group.service} bundledOnly className="!h-4 !w-4" />
        <span className="break-words">{group.service}</span>
      </span></th><td>{group.nonEssential}</td><td>{group.review}</td>
    </tr>)}</tbody></table>
    {items.length > 0 && <details className="mt-2 border-t border-zinc-100 pt-2">
      <summary className="cursor-pointer font-medium text-zinc-800">View {format(items.length)} retained items</summary>
      <ul className="mt-2 divide-y divide-zinc-100">
        {items.map(item => <li key={item.key} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1">
          <code className="min-w-0 break-all text-zinc-800">{item.label}</code>
          <span className="text-zinc-600">{item.classification}</span>
        </li>)}
      </ul>
    </details>}
  </details>;
}

export function ConsentTrackingSummary({ tiles: initialTiles, requestDetails, crawl, siteOverview, showCrossPageStatus, rejectJourneys, withdrawal, laterRejectReturns, laterWithdrawalReturns, initialTile }: {
  tiles: ConsentTrackingTile[]; crawl?: boolean; siteOverview?: boolean; showCrossPageStatus?: boolean; requestDetails?: ReportRequestDetail[]; rejectJourneys?: RejectJourneyReport; withdrawal?: WithdrawalAssessment; initialTile?: ConsentTrackingTile["id"];
  laterRejectReturns?: LocalRejectReturn[];
  laterWithdrawalReturns?: LocalKlaroRejectReturn[];
}) {
  const { tile: inventoryTile, summaryTile } = useContext(GpcContext);
  const gpc = summaryTile ?? inventoryTile;
  const tiles = (gpc && !crawl ? initialTiles.map(tile => tile.id === "gpc" ? gpc : tile) : initialTiles)
    .filter(tile => crawl || tile.id !== "gpc" || tile.gpcSignal || tile.gpcWindow || tile.count !== null);
  const id = useId();
  const [selected, setSelected] = useState<string | null>(initialTile ?? null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const navigation = useReportInventoryNavigation();
  const journey = rejectJourneys ? summarizeRejectJourneys(rejectJourneys) : undefined;
  const incompleteWithdrawal = withdrawal?.pages.some(page => page.itemCount === null && page.reason !== "no_qualifying_accept_activity") ?? false;
  const observedWithdrawalCount = withdrawal?.pages.reduce((sum, page) => sum + (observedWithdrawalRequests(page) ?? 0), 0) ?? 0;
  const withdrawalCount = incompleteWithdrawal ? observedWithdrawalCount || null : withdrawal?.itemCount ?? null;
  const withdrawalReversed = withdrawal?.pages.some(withdrawalReversal) === true;
  const canOpen = (tile: ConsentTrackingTile) => {
    if ((tile.id === "reject" && (journey || showCrossPageStatus || laterRejectReturns?.length)) ||
        (tile.id === "accept" && (withdrawal || laterWithdrawalReturns?.length))) return true;
    if (!crawl && tile.id === "gpc" && (tile.gpcSignal || tile.gpcWindow)) return true;
    if (crawl && tile.id === "gpc" && tile.evidence === "gpc" &&
      (tile.facts?.length || tile.state === "recorded" || tile.state === "partial")) return true;
    if (tile.count === 0) return false;
    return canExpandTile(tile, Boolean(navigation)) || Boolean(requestDetails?.some(row =>
      (tile.id === "before" && row.kind === "consent_mode") || (tile.id === "reject" && row.kind === "reject_ad")));
  };
  const active = tiles.find(tile => tile.id === selected && canOpen(tile));
  const notes = active?.notes?.length ? <ul className="max-h-44 space-y-1 overflow-y-auto">{active.notes.map((note, index) => <li key={index} className="break-words">{note}</li>)}</ul> : null;
  const splitReject = active?.id === "reject" && rejectJourneys;
  const verifiedGpc = !crawl && active?.id === "gpc" && (active.gpcSignal || active.gpcWindow);
  const phase = active?.evidence === "forms" || active?.evidence === "privacy" ? undefined : active?.evidence;
  const metricBreakdown = active && active.id !== "reject" && active.metrics?.length
    ? <div className="grid gap-x-4 gap-y-2 border-y border-slate-100 py-2 sm:grid-cols-3">
      {active.metrics.map(metric => <div key={metric.label} className="min-w-0">
        <h5 className="flex flex-wrap justify-between gap-x-2 font-semibold text-slate-800">{metric.label}<span className="font-medium tabular-nums" title={metric.lowerBound ? "Incomplete capture" : undefined}>{metric.value == null ? "NA" : format(metric.value)}</span></h5>
        <ClassificationCounts counts={metric.counts} showUnavailable />
      </div>)}
    </div>
    : null;
  const countClass = "shrink-0 text-2xl font-semibold leading-7 tracking-tight text-slate-950 tabular-nums";
  const overviewDescription = crawl ? "Counts cover the retained resources and measured visits in this report scope. NA means a verified count is unavailable." : tileDescription;

  return <section aria-labelledby={`${id}-title`} data-consent-tracking-summary className="rounded-xl border border-slate-200 bg-white"
    onKeyDown={event => { if (event.key === "Escape" && active) { setSelected(null); opener.current?.focus(); } }}>
    <div className="flex items-center justify-between gap-2 rounded-t-xl border-b border-slate-200 bg-slate-50/70 px-3 py-2 sm:px-4">
      <h3 id={`${id}-title`} className="text-xs font-semibold text-slate-700">Consent &amp; tracking behavior</h3>
      <InfoTip align="end" placement="bottom" className="rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-600"
        text={journey ? `${overviewDescription} Cross-page items are optional items observed when returning after rejecting on another page.` : overviewDescription} />
    </div>
    <div data-consent-tracking-grid className={`grid grid-cols-1 gap-px overflow-hidden bg-slate-200 ${tiles.length > 1 ? "min-[360px]:grid-cols-2 sm:grid-cols-3" : ""} ${active ? "" : "rounded-b-xl"}`}>
      {tiles.map(tile => {
        const open = active?.id === tile.id;
        const expandable = canOpen(tile);
        const gpcWindow = !crawl && tile.id === "gpc" ? tile.gpcWindow : undefined;
        const rejectPair = tile.id === "reject" ? journey : undefined;
        const showRejectPair = tile.id === "reject" && (rejectPair || showCrossPageStatus);
        const acceptPair = tile.id === "accept" ? withdrawal : undefined;
        const count = gpcWindow
          ? gpcWindow.activity.advertisingMarketing.gpcRequests + gpcWindow.activity.analyticsReplay.gpcRequests
          : tile.count;
        const counts = tile.count !== null && tile.count > 0 ? tile.breakdown : undefined;
        const partialBaseline = showsPartialInventory(tile);
        const retainedNonEssential = partialBaseline ? tile.metrics?.flatMap(metric => {
          const count = metric.counts?.nonEssential;
          return count && count > 0 ? [`${format(count)} ${metric.label.toLowerCase()}`] : [];
        }).join(" · ") : undefined;
        const tileClass = "flex min-h-[85px] min-w-0 flex-col justify-center px-3 py-2.5 text-left sm:px-4";
        const content = <>
          <span className="flex items-center justify-between gap-1.5 text-xs font-semibold leading-4 text-slate-700">
            <span>{tile.label}</span>
            {expandable ? <DisclosureChevron className={`shrink-0 ${open ? "rotate-180 text-sky-700" : "text-slate-500"}`} /> : null}
          </span>
          {showRejectPair || acceptPair ? <span className="mt-1 grid grid-cols-2 divide-x divide-slate-200" data-reject-path-values={showRejectPair ? true : undefined} data-accept-path-values={acceptPair ? true : undefined}>
            {(acceptPair ? [
              { count, lowerBound: false, label: "Accept" },
              { count: withdrawalCount, lowerBound: incompleteWithdrawal, label: "Withdrawal",
                status: withdrawalCount === null && withdrawalReversed ? "Reversed" : undefined,
                description: withdrawalReversed ? "Optional services switched back on after confirmed withdrawal." : undefined },
            ] : [
              { count, lowerBound: false, label: "Same page" },
              { count: rejectPair?.count ?? null, lowerBound: rejectPair?.lowerBound, label: "Cross-page" },
            ]).map(path => <span key={path.label} className="min-w-0 first:pr-2 last:pl-2">
              <span className="block whitespace-nowrap text-xl font-semibold leading-6 tracking-tight text-slate-950 tabular-nums"
                title={("description" in path ? path.description : undefined) ?? (path.count === null ? "No verified count" : path.lowerBound ? "Incomplete capture" : format(path.count))}>
                {"status" in path && path.status ? <span className="text-xs">{path.status}</span> : path.count === null ? "NA" : path.count >= 1000 ? compact.format(path.count) : format(path.count)}
              </span>
              <span className="block text-[10px] leading-3 text-slate-600">{path.label}</span>
            </span>)}
          </span> : <span className="mt-1 flex min-h-7 items-baseline gap-1.5">
            {partialBaseline ? <span className="text-sm font-medium leading-7 text-slate-700">Partial inventory</span>
              : count === null ? <abbr title="No verified count" className={`no-underline ${tile.id === "opt-out" ? countClass : "text-base font-medium leading-7 text-slate-600"}`}>NA</abbr> : (
              <span className={countClass} title={format(count)}>
                {count >= 100000 ? <>
                  <span className="xl:hidden" aria-hidden="true">{compact.format(count)}</span>
                  <span className="sr-only xl:not-sr-only">{format(count)}</span>
                </> : format(count)}
              </span>
            )}
          </span>}
          {!gpcWindow && !rejectPair && !acceptPair && <span className="mt-0.5 block min-h-4 text-[10px] leading-4 text-slate-600">
            {crawl && tile.id === "gpc" && count !== null && tile.unit !== tile.label ? <span className="block first-letter:uppercase">{tile.unit}</span> : null}
            {partialBaseline ? retainedNonEssential && `Non-essential · ${retainedNonEssential}` : counts ? <span className="flex flex-wrap items-center gap-x-1.5 whitespace-nowrap text-[9px] tabular-nums xl:gap-x-2 xl:text-[10px]">
              {counts.nonEssential > 0 ? <ClassificationSignal count={counts.nonEssential} /> : null}
              {counts.review !== undefined && counts.review > 0 ? <ClassificationSignal count={counts.review} review /> : null}
            </span> : count === null && tile.state === "partial" ? "No verified count" : null}
          </span>}
        </>;
        if (!expandable) return <div key={tile.id} id={`${id}-${tile.id}`} className={`${tileClass} bg-white`}>{content}</div>;
        return <button key={tile.id} id={`${id}-${tile.id}`} type="button" aria-expanded={open} aria-controls={`${id}-detail`}
          onClick={event => { opener.current = event.currentTarget; setSelected(open ? null : tile.id); }}
          className={`${tileClass} transition-colors focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-sky-700 ${open ? "bg-sky-50 ring-1 ring-inset ring-sky-400" : "bg-white hover:bg-slate-50"}`}>
          {content}
        </button>;
      })}
    </div>
    <div id={`${id}-detail`} role="region" aria-labelledby={active ? `${id}-${active.id}` : undefined} hidden={!active} data-overview-expanded-content
      className="space-y-3 rounded-b-xl border-t border-slate-200 px-3 py-3 text-xs leading-5 text-slate-600 sm:px-4">
      {active && verifiedGpc ? <>
        {active.gpcSignal && <GpcSignalReadbacks received={active.gpcSignal.received} compact />}
        {active.gpcWindow && <GpcRequestBars comparison={active.gpcWindow} />}
        <EvidenceJumpLink className="inline-block font-medium text-sky-800 hover:underline" targetId="gpc-evidence">View GPC evidence ↓</EvidenceJumpLink>
      </> : active ? <>
        <div role={splitReject ? "region" : undefined} aria-labelledby={splitReject ? `${id}-reject-p1` : undefined} className="space-y-3">
        {active.gpcWindow ? <GpcRequestTable comparison={active.gpcWindow} visitItems={{
          baseline: tiles.find(tile => tile.id === "before")?.breakdown,
          gpc: active.count === null ? undefined : active.breakdown,
        }} /> : <h4 id={splitReject ? `${id}-reject-p1` : undefined} className="text-sm font-semibold text-slate-900">
          {splitReject ? "Reject on the same page" : active.label}
          {active.state === "recorded" && (active.id === "before" || active.id === "reject") ? null
            : <> <span className="ml-2 text-[11px] font-medium text-slate-600">{statusLabel[active.state]}</span></>}
        </h4>}
        {active.id === "before" || active.id === "reject" ? <AdTechRequestDetails rows={requestDetails?.filter(row => row.kind === (active.id === "before" ? "consent_mode" : "reject_ad"))} /> : null}
        {active.id === "gpc" && active.state === "partial" ? <p>The count covers the resources retained from the GPC visit. Capture coverage was limited.</p> : null}
        {!splitReject && active.caption ? <p>{active.caption}</p> : null}
        {splitReject ? <RejectPathSummary caption={active.caption} count={active.count} breakdown={active.breakdown} facts={active.facts}
          showUnavailable={!active.notes?.length}>
            {notes}
          </RejectPathSummary> : <>{notes}<ConsentObservationFacts facts={active.facts} /></>}
        {(active.id === "before" || active.id === "accept") && metricBreakdown ? <details>
            <summary className="w-fit cursor-pointer rounded text-xs font-medium text-slate-700 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700">Resource breakdowns</summary>
            <div className="mt-2">{metricBreakdown}</div>
          </details> : metricBreakdown}
        <IdentifiedServiceChips services={active.services} sharedServices={active.sharedServices} />
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {active.evidence === "forms" ? <EvidenceJumpLink className="font-medium text-sky-800 hover:underline" targetId="report-forms">View forms and fields ↓</EvidenceJumpLink>
            : active.evidence === "privacy" ? <EvidenceJumpLink className="font-medium text-sky-800 hover:underline" targetId="california-privacy-evidence">View California privacy evidence ↓</EvidenceJumpLink>
            : phase && (phase !== "gpc" || crawl && active.facts?.length) && navigation ? <button type="button" className="font-medium text-sky-800 hover:underline"
              onClick={() => navigation.navigate(active.id === "services" ? "services" : "resources", active.id === "storage" ? "cookie" : "all", phase)}>View timeline and resources ↓</button> : null}
          {active.id === "gpc" && !crawl ? <EvidenceJumpLink className="font-medium text-sky-800 hover:underline" targetId="gpc-evidence">View GPC evidence, cookies and services ↓</EvidenceJumpLink> : null}
        </div>
        </div>
        {active.id === "accept" && withdrawal && <WithdrawalSummary report={withdrawal} />}
        {active.id === "accept" && !!laterWithdrawalReturns?.length &&
          <LaterRejectReturnEvidence receipts={laterWithdrawalReturns} afterWithdrawal />}
        {splitReject && <>
          <RejectJourneyDetails report={splitReject} headingId={`${id}-reject-p2`} siteOverview={siteOverview} />
          {splitReject.results.length === 1 && navigation ? <button type="button" className="font-medium text-sky-800 hover:underline"
            onClick={() => navigation.navigate("resources", "all", "reject-cross-page")}>View cross-page timeline and resources ↓</button> : null}
        </>}
        {active.id === "reject" && showCrossPageStatus && !splitReject && <p>This scan saved no cross-page Reject check for this view. Whether Reject was still saved on return is unknown.</p>}
        {active.id === "reject" && !!laterRejectReturns?.length && <LaterRejectReturnEvidence receipts={laterRejectReturns} />}
      </> : null}
    </div>
  </section>;
}
