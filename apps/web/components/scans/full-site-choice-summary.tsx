import React from "react";
import { siteRejectActivityLabel, siteRejectChoiceLabel, siteRejectClickLabel, siteRejectCoverageSummary, type ReportReviewFocus } from "@certscore/api-contracts";
import type { FullSiteScore } from "../../server/scans/full-site-score";
import type { ConsentTrackingTile } from "../../lib/scans/consent-tracking-overview";
import type { NetworkInventoryOverview } from "../../lib/scans/network-inventory-overview";
import { ConsentTrackingSummary } from "./consent-tracking-summary";
import type { ReportInventoryMetric } from "./report-inventory-summary";
import type { RejectJourneyReport } from "../../lib/scans/cross-page-reject-summary";

export function FullSiteChoiceSummary({ focus, inventory, coverage, activity, rejectCoverage, openPage, forms, formsLimited, optOut, preliminary, rejectJourneys, withdrawal, laterRejectReturns, laterWithdrawalReturns }: {
  focus?: ReportReviewFocus; inventory?: NetworkInventoryOverview; coverage?: FullSiteScore["choiceCoverage"];
  activity?: FullSiteScore["choiceActivity"];
  rejectCoverage?: FullSiteScore["rejectCoverage"];
  openPage?: (pageId: string) => void;
  forms?: number; formsLimited?: boolean; optOut?: ConsentTrackingTile;
  preliminary?: ReportInventoryMetric[];
  rejectJourneys?: RejectJourneyReport;
  withdrawal?: FullSiteScore["withdrawalAfterAccept"];
  laterRejectReturns?: FullSiteScore["laterRejectReturns"];
  laterWithdrawalReturns?: FullSiteScore["laterWithdrawalReturns"];
}) {
  const ca = focus === "ccpa_cpra";
  function tile(id: ConsentTrackingTile["id"], label: string, count?: number | null, caption?: string): ConsentTrackingTile {
    return { id, label, count: count ?? null, state: count == null ? "unavailable" : "recorded", unit: label, caption };
  }
  const breakdown = inventory?.distinctClassifications && Object.values(inventory.distinctClassifications)
    .reduce((sum, row) => ({nonEssential: sum.nonEssential + row.nonEssential, review: sum.review + row.review}), {nonEssential: 0, review: 0});
  const before = tile("before", ca ? "Before choice" : "Before consent", breakdown && breakdown.nonEssential + breakdown.review);
  const actions = (["accept", "reject"] as const).map(action => {
    const metric = activity?.[action];
    const receipts = action === "accept" ? coverage?.verifiedAcceptClicks : coverage?.verifiedRejectClicks;
    const result = tile(action, action === "accept" ? "After Accept click" : "After Reject click", metric?.measuredPages ? metric.flaggedItems : null,
      receipts == null ? undefined : `${receipts} verified ${receipts === 1 ? "click" : "clicks"}${metric?.measuredPages ? ` · ${metric.measuredPages} ${metric.measuredPages === 1 ? "page" : "pages"} measured${metric.partialPages ? ` (${metric.partialPages} partial)` : ""}` : ""}`);
    if (action === "reject" && rejectCoverage) {
      result.label = result.unit = "Flagged items after Reject";
      result.caption = undefined;
    }
    return { ...result, state: metric?.partialPages ? "partial" as const : result.state, breakdown: metric?.breakdown, services: metric?.services };
  });
  const gpcCounts = activity?.gpc.breakdown;
  const gpc = tile("gpc", "GPC enabled", activity?.gpc.measuredPages ? activity.gpc.classifiedRequests : null,
    gpcCounts ? `${gpcCounts.nonEssential} non-essential tracking ${gpcCounts.nonEssential === 1 ? "request was" : "requests were"} observed while Global Privacy Control was enabled.${gpcCounts.review ? ` ${gpcCounts.review} ${gpcCounts.review === 1 ? "request needs" : "requests need"} classification review.` : ""}`
      : undefined);
  gpc.breakdown = activity?.gpc.breakdown;
  if (coverage && coverage.gpcDelivered > 0) gpc.notes = [
    `The browser signal reached ${coverage.gpcDelivered} ${coverage.gpcDelivered === 1 ? "page" : "pages"}. ${coverage.visibleGpcAcknowledgments === 0 ? "None showed a visible acknowledgment." : `${coverage.visibleGpcAcknowledgments} showed a visible acknowledgment.`}`,
  ];
  const formTile: ConsentTrackingTile = {
    ...tile("forms", "Forms", formsLimited && !forms ? null : forms, formsLimited ? "Partial coverage" : undefined),
    evidence: "forms",
  };
  const counts = inventory?.distinctClassifications;
  const metrics = inventory && [
    { label: "Requests", value: inventory.distinctResources, counts: counts?.requests },
    { label: "Cookies & storage", value: inventory.distinctStorage, counts: counts?.storage },
    { label: "Embedded frames", value: inventory.distinctEmbeds, counts: counts?.embeds },
  ];
  const baseline = preliminary && !metrics ? {
    ...before, state: "partial" as const, metrics: preliminary,
    notes: preliminary.flatMap(metric => metric.note ? [metric.note] : []),
  } : { ...before, breakdown, metrics, services: inventory?.nonEssentialServiceNames };
  return <div className="space-y-2">
    <ConsentTrackingSummary crawl siteOverview showCrossPageStatus={Boolean(coverage)} rejectJourneys={rejectJourneys} withdrawal={withdrawal} laterRejectReturns={laterRejectReturns}
      laterWithdrawalReturns={laterWithdrawalReturns} tiles={[baseline, ...actions,
    ...(ca ? [gpc, formTile, optOut ?? tile("opt-out", "After Opt-out")] : [
      { ...tile("services", "Services pre-consent", inventory?.identifiedServices), services: inventory?.identifiedServiceNames },
      { ...tile("storage", "Cookies & storage", inventory?.distinctStorage), breakdown: counts?.storage }, formTile])]} />
    {coverage && <p className="text-xs text-slate-600">
      Verified clicks across the crawl · Accept {coverage.verifiedAcceptClicks}{!rejectCoverage && ` · Reject ${coverage.verifiedRejectClicks}`}
    </p>}
    {rejectCoverage && <FullSiteRejectSummary coverage={rejectCoverage} openPage={openPage} />}
  </div>;
}

export function FullSiteRejectSummary({ coverage, openPage }: {
  coverage: NonNullable<FullSiteScore["rejectCoverage"]>;
  openPage?: (pageId: string) => void;
}) {
  return <div className="space-y-2 text-xs text-slate-600">
    <p>{siteRejectCoverageSummary(coverage)}</p>
    <details>
      <summary className="w-fit cursor-pointer font-medium text-sky-800">Reject observations by page</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left">
          <thead><tr>{["Page", "Reject click", "Saved choice", "Post-click activity"].map(label =>
            <th key={label} scope="col" className="px-2 py-1">{label}</th>)}</tr></thead>
          <tbody>{coverage.pages.map(page => <tr key={page.pageId} className="border-t border-slate-200">
            <th scope="row" className="break-all px-2 py-1 font-normal">{openPage
              ? <button onClick={() => openPage(page.pageId)} type="button" className="text-left text-sky-800 hover:underline">{page.url}</button>
              : page.url}</th>
            <td className="px-2 py-1">{siteRejectClickLabel(page.clickCompleted)}</td>
            <td className="px-2 py-1">{siteRejectChoiceLabel(page)}</td>
            <td className="px-2 py-1">{siteRejectActivityLabel(page.activity)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </div>;
}
