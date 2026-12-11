import { formCountStatus } from "@certscore/api-contracts";
import { formatCookieRemainingDays } from "../../lib/scans/cmp-cookie-declaration-copy";
import type { ShadowEvidenceRow, TimelineReportData } from "./report-lab/shadow-report-data";
import { AuditResultsSection } from "./audit-results-section";

type AuditResult = { id: string; title: string; status: string; summary?: string };

function evidenceResult({ id, title, status, summary, evidenceJson }: ShadowEvidenceRow): AuditResult {
  const displayStatus = evidenceJson.assessmentStatus === "not_applicable" ? "Not applicable"
    : status === "Limited" || evidenceJson.assessmentStatus === "coverage_limitation" ? "Limited evidence" : status;
  return { id, title, status: displayStatus, summary };
}

export function PrivateScanAuditResults({ report, pending = false }: { report?: TimelineReportData; pending?: boolean }) {
  if (!report || report.resultDisposition === "no_go") {
    return <AuditResultsSection summary={pending ? "Pending" : "Unavailable"}>
      <p className="mt-3 text-sm text-slate-600">
        {pending ? "Results will appear when the scan report is ready." : "This scan has no usable report evidence to assess."}
      </p>
    </AuditResultsSection>;
  }

  const consent = report.cmpAudit?.scanId === report.scan.id ? report.cmpAudit.rows.map(row => {
    const expiries = row.id === "duration" ? row.supportingEvidence?.inventory?.expiries : undefined;
    return {
      id: row.id, title: row.label, status: row.status,
      summary: expiries?.length ? expiries.map(cookie =>
        `${cookie.visit} · ${cookie.name} · ${formatCookieRemainingDays(cookie.remainingSeconds)} days remaining at capture`).join(". ") : row.detail,
    };
  }) : report.consentRows.map(evidenceResult);
  const forms = report.formsSummary;
  const countStatus = forms && (forms.countStatus ?? formCountStatus(forms.totalObserved,
    forms.preConsentCapture !== "complete" || forms.afterAcceptCapture === "limited"));
  const formResult: AuditResult[] = forms && countStatus !== "not_captured" ? [{
    id: "form-inventory", title: "Form inventory",
    status: countStatus === "limited" ? "Limited evidence" : "Captured",
    summary: `${forms.totalObserved} ${forms.totalObserved === 1 ? "form observation" : "form observations"} retained.`,
  }] : [];
  const groups: Array<{ title: string; results: AuditResult[] }> = [
    { title: "Consent management", results: consent },
    { title: "Cookies, tracking and embeds", results: [...report.preConsentRuntimeRows, ...report.trackingExternalRows].map(evidenceResult) },
    { title: "Privacy notice and disclosures", results: report.gdprTransparencyRows.map(evidenceResult) },
    { title: "Forms", results: formResult },
    { title: "Connection security", results: [...report.transportRows, ...(report.hstsEvidenceRow ? [report.hstsEvidenceRow] : [])].map(evidenceResult) },
  ];

  return <AuditResultsSection summary="Starting-page checks from this scan">
    <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
      {groups.map(({ title, results }) => <section key={title} className="min-w-0 rounded-xl border border-slate-200 p-3 sm:p-4">
        <h3 className="text-sm font-semibold">{title}</h3>
        {results.length ? <ul className="mt-2 divide-y divide-slate-200 text-sm">
          {results.map(result => <li key={result.id} className="py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="font-medium">{result.title}</span>
              <span className="text-xs font-medium text-slate-700">{result.status}</span>
            </div>
            {result.summary && <p className="mt-1 text-xs text-slate-600 [overflow-wrap:anywhere]">{result.summary}</p>}
          </li>)}
        </ul> : <p className="mt-2 text-sm text-slate-600">Unassessed · No usable evidence for these checks.</p>}
      </section>)}
    </div>
  </AuditResultsSection>;
}
