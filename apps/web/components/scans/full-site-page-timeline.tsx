"use client";
import React, { useState, type ReactNode } from "react";
import type { FullSiteScore } from "../../server/scans/full-site-score";
import { ReportPageEventTimeline } from "./report-page-event-timeline";

export function FullSitePageTimeline({ homepage, homepageUrl, pages, coverage }: {
  homepage: ReactNode; homepageUrl?: string | null; pages?: FullSiteScore["choiceTimelines"]; coverage?: FullSiteScore["choiceCoverage"];
}) {
  const [pageId, setPageId] = useState("");
  const page = pages?.find(row => row.pageId === pageId);
  if (!homepage && !pages?.length) return null;
  return <div className="my-3 bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3">
      {pages?.length ? <label className="flex min-w-0 max-w-full items-center gap-2 text-sm font-medium">Timeline page
        <select className="min-w-0 max-w-full rounded border border-zinc-300 p-1.5 text-sm" value={page?.pageId ?? ""} onChange={e => setPageId(e.target.value)}>
          <option value="">Starting page{homepageUrl ? ` · ${homepageUrl}` : ""}</option>
          {pages.map(row => <option key={row.pageId} value={row.pageId}>{row.url}</option>)}
        </select></label> : <span className="text-sm font-medium">Starting page timeline</span>}
      {coverage ? <p className="text-xs text-slate-600">Across the crawl · Accept {coverage.verifiedAcceptClicks} · Reject {coverage.verifiedRejectClicks} · GPC delivered {coverage.gpcDelivered} <span>(pages)</span></p> : null}
    </div>
    {page ? <ReportPageEventTimeline key={page.pageId} events={page.events} accept={page.accept} reject={page.reject} gpc={page.gpc} /> : homepage}
  </div>;
}
