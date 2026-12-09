"use client";
import { UnclassifiedJsonRequests } from "./unclassified-json-requests";
import { JourneyEvidenceTable } from "./journey-evidence-table";

import type { WithdrawalAssessment, WithdrawalPage } from "@certscore/api-contracts";
import { resolveCanonicalVendor } from "@certscore/vendor-resolver";
import { ConsentEvidenceChips, ConsentObservationFacts, IdentifiedServiceChips } from "./reject-path-summary";
import { serviceIntegrationGroup } from "../../lib/scans/service-integration-group";
import { observedWithdrawalRequests, withdrawalAvailabilityLabel } from "../../lib/scans/withdrawal-report";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { RuntimeObservationTimeline, type RuntimeObservationTimelineEvent } from "./runtime-observation-sections";
import { useReportInventoryNavigation } from "./report-inventory-navigation";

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

function WithdrawalActivityChips({ pages }: { pages: WithdrawalAssessment["pages"] }) {
  const services = new Set<string>();
  const endpoints = new Map<string, { key: string; label: string; detail: string; count: number; sameOrigin: boolean }>();
  for (const page of pages) {
    const audited = new URL(page.auditedUrl);
    for (const request of page.requests) {
      if (request.phase !== "confirmed_withdrawal") continue;
      const url = URL.canParse(request.resource, audited) ? new URL(request.resource, audited) : null;
      const identity = url && resolveCanonicalVendor({ type: "request", url: url.href, matchSource: "network_request" }).observation;
      if (identity) {
        services.add(serviceIntegrationGroup(identity).name);
        continue;
      }
      const sameOrigin = url?.origin === audited.origin;
      const resource = sameOrigin
        ? url.pathname.split("/").at(-1) || url.pathname
        : request.resource;
      const key = JSON.stringify([request.method, url?.href ?? request.resource, request.httpStatus]);
      const endpoint = endpoints.get(key);
      if (endpoint) endpoint.count++;
      else endpoints.set(key, { key, label: request.label, count: 1, sameOrigin,
        detail: `${request.method} ${resource}${request.httpStatus ? ` · HTTP ${request.httpStatus}` : ""}` });
    }
  }
  const endpointRows = [...endpoints.values()];
  let emptyMessage = "No service details were captured after withdrawal.";
  if (endpointRows.length) {
    emptyMessage = endpointRows.every(row => row.sameOrigin)
      ? "The requests below went to the site itself. The provider behind them is unknown."
      : "The saved evidence identifies the requests below by purpose and endpoint. Their providers are unknown.";
  }
  return <>
    <IdentifiedServiceChips services={[...services].sort((a, b) => a.localeCompare(b))}
      emptyMessage={emptyMessage} />
    <ConsentEvidenceChips label="Observed endpoints" items={endpointRows.map(({ key, label, detail, count }) => ({
      key, label, detail: `${detail} · ${count} ${count === 1 ? "request" : "requests"}`,
    }))} />
  </>;
}

export function WithdrawalSummary({ report }: { report: WithdrawalAssessment }) {
  const navigation = useReportInventoryNavigation();
  const single = report.pages.length === 1;
  const skipped = report.pages.filter(page => page.reason === "no_qualifying_accept_activity").length;
  const checked = report.pages.filter(page => page.confirmedAtMs !== undefined || page.itemCount !== null).length;
  const counts = report.pages.map(observedWithdrawalRequests);
  const pagesWithRequests = counts.filter(count => count !== null && count > 0).length;
  const requests = counts.reduce<number>((total, count) => total + (count ?? 0), 0);
  const hasCount = counts.some(count => count !== null);
  const requestPages = pagesWithRequests || report.measuredPages;
  const reasons = new Set(report.pages.flatMap(page => {
    if (page.reason === "no_qualifying_accept_activity") return [];
    if (page.reason === "withdrawal_changed" && page.terminalReadback &&
        (page.terminalReadback.cookie === true || page.terminalReadback.manager === true)) return [page.readbackLabel];
    const label = withdrawalAvailabilityLabel(page.reason);
    return label ? [label] : [];
  }));
  const contents = (page: WithdrawalPage) => {
    const count = observedWithdrawalRequests(page);
    return <>
      <p>{count === null ? page.unclassifiedJsonRequests ? "0 requests classified as non-essential after confirmed withdrawal." : "No verified request count" : `${count} ${count === 1 ? "request" : "requests"} after confirmed withdrawal`}</p>
      {single && page.status === "incomplete" && count !== null ? <p>Incomplete observation</p> : null}
      <WithdrawalFacts page={page} />
    </>;
  };
  return <section className="space-y-3 border-t border-slate-200 pt-3" aria-label="Withdrawal after Accept">
    <h4 className="text-sm font-semibold text-slate-900">Withdrawal after Accept</h4>
    {single ? contents(report.pages[0]!) : <>
      <p className="font-medium text-slate-900">{hasCount
        ? `${requests} non-essential ${requests === 1 ? "request" : "requests"} on ${requestPages} ${requestPages === 1 ? "page" : "pages"} after confirmed withdrawal.`
        : report.pages.some(page => page.unclassifiedJsonRequests) ? "0 requests classified as non-essential after confirmed withdrawal." : "No verified request count after withdrawal."}</p>
      <p>Withdrawal was confirmed on {checked} of {report.pages.length} pages.
        {skipped > 0 && ` The check skipped ${skipped} ${skipped === 1 ? "page" : "pages"} because the Accept visits showed no qualifying tracking activity.`}</p>
      {[...reasons].map(reason => <p key={reason}>{reason}</p>)}
    </>}
    <UnclassifiedJsonRequests observations={report.pages} when="after withdrawal" />
    <WithdrawalActivityChips pages={report.pages} />
    {navigation && <button type="button" className="font-medium text-sky-800 hover:underline"
      onClick={() => navigation.navigate("resources", "all", "withdrawal")}>View withdrawal timeline and resources ↓</button>}
  </section>;
}

export function WithdrawalTimeline({ page, stacked = false }: { page: WithdrawalPage; stacked?: boolean }) {
  const events: RuntimeObservationTimelineEvent[] = [];
  const event = (atMs: number, label: string, detail: string, tone: RuntimeObservationTimelineEvent["tone"]) =>
    events.push({ atMs, at: formatReportSeconds(atMs), label, detail, tone });
  if (page.accepted?.manager === true) event(0, "Accept evidence saved", "The verified Accept observation ended before preferences were reopened.", "positive");
  if (page.savedAtMs !== undefined) event(page.savedAtMs, "Withdrawal choice submitted", "The withdrawal control was used in cookie preferences.", "neutral");
  if (page.confirmedAtMs !== undefined) event(page.confirmedAtMs, "Withdrawal confirmed",
    page.readback?.manager === false ? "The saved cookie and consent manager both reported denied." : "The saved consent cookie reported denied.", "positive");
  for (const request of page.requests) if (request.phase === "confirmed_withdrawal" && request.startedAtMs !== undefined) {
    event(request.startedAtMs, request.label, `${request.method} ${request.resource}${request.httpStatus ? ` · HTTP ${request.httpStatus}` : ""}`, "concern");
  }
  if (page.confirmedAtMs !== undefined && page.windowMs !== null) {
    const reversed = page.reason === "withdrawal_changed" && (page.terminalReadback?.cookie === true || page.terminalReadback?.manager === true);
    if (reversed) event(page.confirmedAtMs + page.windowMs, "Withdrawal reversed", page.readbackLabel, "concern");
    else event(page.confirmedAtMs + page.windowMs, "Observation end", page.extended ? "Late activity extended the capture window." : "The withdrawal observation closed.", "neutral");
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
