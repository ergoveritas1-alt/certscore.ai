"use client";
import { JourneyEvidenceTable } from "./journey-evidence-table";

import type { WithdrawalAssessment, WithdrawalPage } from "@certscore/api-contracts";
import { ConsentEvidenceChips, ConsentObservationFacts } from "./reject-path-summary";
import { withdrawalAvailabilityLabel } from "../../lib/scans/withdrawal-report";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { RuntimeObservationTimeline, type RuntimeObservationTimelineEvent } from "./runtime-observation-sections";
import { useReportInventoryNavigation } from "./report-inventory-navigation";
import { ConsentPageList } from "./consent-page-list";

function WithdrawalFacts({ page }: { page: WithdrawalPage }) {
  const availability = withdrawalAvailabilityLabel(page.reason);
  if (availability) return <p>{availability}</p>;
  return <ConsentObservationFacts facts={[
    { label: "Choice", value: page.readbackLabel },
    ...(page.windowMs === null ? [] : [{ label: "Observed duration", value: formatReportSeconds(page.windowMs) }]),
    ...(page.analyticsStorage?.presentAtEnd === undefined ? [] : [{ label: "Analytics storage",
      value: page.analyticsStorage.presentAtEnd ? "Present after withdrawal" : page.analyticsStorage.presentBefore ? "Removed" : "Absent" }]),
  ]} />;
}

export function WithdrawalSummary({ report }: { report: WithdrawalAssessment }) {
  const navigation = useReportInventoryNavigation();
  const single = report.pages.length === 1;
  const skipped = report.pages.filter(page => page.reason === "no_qualifying_accept_activity").length;
  const incomplete = Math.max(0, report.incompletePages - skipped);
  const contents = (page: WithdrawalPage) => <>
    <p>{page.itemCount === null ? "No verified request count" : `${page.itemCount} ${page.itemCount === 1 ? "request" : "requests"} after confirmed withdrawal`}</p>
    <WithdrawalFacts page={page} />
    <ConsentEvidenceChips label="Observed endpoints" items={[...new Map(page.requests.filter(row => row.phase === "confirmed_withdrawal")
      .map(row => [row.resource, { key: row.resource, label: row.label, detail: `${row.method} ${row.resource}` }])).values()]} />
  </>;
  return <section className="space-y-3 border-t border-slate-200 pt-3" aria-label="Withdrawal after Accept">
    <h4 className="text-sm font-semibold text-slate-900">Withdrawal after Accept</h4>
    {single ? contents(report.pages[0]!) : <>
      <p>{report.measuredPages} {report.measuredPages === 1 ? "page" : "pages"} measured{skipped ? ` · ${skipped} skipped` : ""}{incomplete ? ` · ${incomplete} unverified` : ""}</p>
      <ConsentPageList count={report.pages.length} label="Pages tested for withdrawal after Accept">
        {report.pages.map(page => {
          const name = new URL(page.auditedUrl).pathname.split("/").filter(Boolean).at(-1) ?? "Starting page";
          const result = page.reason === "no_qualifying_accept_activity" ? "Skipped" : page.itemCount === null ? "Count unavailable" : `${page.itemCount} after withdrawal`;
          return <details key={page.pageId} className="rounded-lg border border-slate-200 px-3">
            <summary title={`${name} · ${result}`} className="h-9 cursor-pointer truncate rounded font-medium leading-9 text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700">
              <span className="ml-1">{name}</span><span className="ml-2 font-normal text-slate-600">· {result}</span>
            </summary>
            <div className="space-y-2 border-t border-slate-100 py-2">{contents(page)}</div>
          </details>;
        })}
      </ConsentPageList>
    </>}
    {single && navigation && <button type="button" className="font-medium text-sky-800 hover:underline"
      onClick={() => navigation.navigate("resources", "all", "withdrawal")}>View withdrawal timeline and resources ↓</button>}
  </section>;
}

export function WithdrawalTimeline({ page, stacked = false }: { page: WithdrawalPage; stacked?: boolean }) {
  const events: RuntimeObservationTimelineEvent[] = [];
  const event = (atMs: number, label: string, detail: string, tone: RuntimeObservationTimelineEvent["tone"]) =>
    events.push({ atMs, at: formatReportSeconds(atMs), label, detail, tone });
  if (page.accepted?.manager === true) event(0, "Accept evidence saved", "The verified Accept observation ended before preferences were reopened.", "positive");
  if (page.savedAtMs !== undefined) event(page.savedAtMs, "Withdrawal saved", "Analytics was turned off in Klaro preferences.", "neutral");
  if (page.confirmedAtMs !== undefined) event(page.confirmedAtMs, "Withdrawal confirmed", "The saved cookie and Klaro manager both reported denied.", "positive");
  for (const request of page.requests) if (request.phase === "confirmed_withdrawal" && request.startedAtMs !== undefined) {
    event(request.startedAtMs, request.label, `${request.method} ${request.resource}${request.httpStatus ? ` · HTTP ${request.httpStatus}` : ""}`, "concern");
  }
  if (page.confirmedAtMs !== undefined && page.windowMs !== null) {
    event(page.confirmedAtMs + page.windowMs, "Observation end", page.extended ? "Late activity extended the capture window." : "The withdrawal observation closed.", "neutral");
  }
  if (!events.length) return <p className="text-sm text-slate-600">No verified withdrawal timing was retained.</p>;
  events.sort((a, b) => a.atMs - b.atMs);
  if (!stacked) return <RuntimeObservationTimeline dominant compact responsive events={events} />;
  return <ol className="ml-1.5 mt-2 space-y-3 border-l border-slate-200">
    {events.map((event, index) => <li key={index} className="relative grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-2 pl-4">
      <span aria-hidden className={`absolute -left-1 top-1.5 h-2 w-2 rounded-full ring-2 ring-white ${event.tone === "concern" ? "bg-rose-500" : event.tone === "positive" ? "bg-emerald-600" : "bg-slate-400"}`} />
      <span className="font-mono text-[11px] leading-5 text-slate-600">{event.at}</span>
      <div>
        <p className={`text-sm font-semibold ${event.tone === "concern" ? "text-rose-800" : "text-slate-900"}`}>{event.label}</p>
        <p className="text-xs text-slate-600">{event.detail}</p>
      </div>
    </li>)}
  </ol>;
}

export function WithdrawalResourceNotes({ page }: { page: WithdrawalPage }) {
  const transition = page.requests.filter(row => row.phase !== "confirmed_withdrawal");
  if (!page.analyticsStorage && !transition.length) return null;
  return <div className="mt-3 space-y-3">
    {page.analyticsStorage && <p className="text-xs text-slate-600">Local storage · <code>{page.analyticsStorage.key}</code> · {page.analyticsStorage.presentAtEnd === true ? "Present after withdrawal" : page.analyticsStorage.presentAtEnd === false ? page.analyticsStorage.presentBefore ? "Removed" : "Absent" : "End state unavailable"}</p>}
    {transition.length > 0 && <details className="rounded-md border border-slate-200 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-medium text-slate-800">Requests during Save or without verified timing ({transition.length})</summary>
      <div className="mt-2"><WithdrawalRequestTable rows={transition} /></div>
    </details>}
  </div>;
}

function WithdrawalRequestTable({ rows }: { rows: WithdrawalPage["requests"] }) {
  return <JourneyEvidenceTable label="Withdrawal requests" rows={rows.length}>
    <table className="w-full text-left text-xs"><thead className="bg-slate-50 text-slate-600">
      <tr>{["Service", "Resource", "HTTP status", "Time"].map(label => <th scope="col" key={label} className="px-3 py-2">{label}</th>)}</tr>
    </thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t border-slate-100">
      <td className="px-3 py-2">{row.label}</td>
      <td className="px-3 py-2 font-mono">{row.method} {row.resource}</td>
      <td className="px-3 py-2 tabular-nums">{row.httpStatus ?? (row.awaitingResponseAtEnd ? "Pending" : "Unavailable")}</td>
      <td className="px-3 py-2 tabular-nums">{row.startedAtMs === undefined ? "Unavailable" : formatReportSeconds(row.startedAtMs)}</td>
    </tr>)}</tbody></table>
  </JourneyEvidenceTable>;
}
