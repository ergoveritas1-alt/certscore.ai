import React from "react";
import type { FullSiteScore } from "../../server/scans/full-site-score";

export function FullSiteChoiceSummary({ coverage, activity }: {
  coverage: NonNullable<FullSiteScore["choiceCoverage"]>; activity?: FullSiteScore["choiceActivity"];
}) {
  return <section className="overflow-hidden rounded-lg border border-slate-200" aria-label="Consent and tracking behavior across the crawl">
    <h3 className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700">Consent &amp; tracking behavior <span className="font-normal">· Across the crawl</span></h3>
    <dl className="grid divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {(["accept", "reject", "gpc"] as const).map(phase => {
        const gpc = phase === "gpc";
        const observed = gpc ? coverage.gpcDelivered : phase === "accept" ? coverage.verifiedAcceptClicks : coverage.verifiedRejectClicks;
        const metric = activity?.[phase];
        return <div key={phase} className="min-w-0 px-4 py-3">
          <dt className="text-xs font-medium text-slate-700">{gpc ? "GPC delivered" : phase === "accept" ? "Verified Accept click" : "Verified Reject click"}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{observed} <span className="text-xs font-normal text-slate-600">{observed === 1 ? "page" : "pages"}</span></dd>
          {gpc ? <dd className="mt-1 text-xs text-slate-600">{coverage.visibleGpcAcknowledgments} visible {coverage.visibleGpcAcknowledgments === 1 ? "acknowledgment" : "acknowledgments"} observed</dd> : null}
          {metric ? <dd className="mt-1 text-xs text-slate-600">{metric.measuredPages
            ? <>{("flaggedItems" in metric ? metric.flaggedItems : metric.classifiedRequests)} {"flaggedItems" in metric ? "flagged items" : "classified tracking requests"} across {metric.measuredPages} measured {metric.measuredPages === 1 ? "page" : "pages"}{metric.partialPages ? ` · ${metric.partialPages} partial` : ""}</>
            : "Activity count unavailable"}</dd> : null}
        </div>;
      })}
    </dl>
  </section>;
}
