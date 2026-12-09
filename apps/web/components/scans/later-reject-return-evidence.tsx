import { JourneyEvidenceTable } from "./journey-evidence-table";
import type { LocalRejectReturn } from "@certscore/contracts";
import { formatReportSeconds } from "../../lib/scans/report-time";
import { ConsentObservationFacts } from "./reject-path-summary";
import { laterRejectChoiceLabel as choice, laterReturnUnavailableLabel, noOptionalRequestsBeforeNewChoice } from "../../lib/scans/later-reject-return-labels";

function ReturnDetails({ receipt, afterWithdrawal }: { receipt: LocalRejectReturn; afterWithdrawal: boolean }) {
  if (receipt.status === "unavailable") return <p>{laterReturnUnavailableLabel(receipt.reason, afterWithdrawal)}</p>;
  const { cookieExpiry, localStorageChoice, requests } = receipt;
  const fixtureTtlMs = localStorageChoice?.fixtureTtlMs;
  const undecided = cookieExpiry?.onReturn === "expired" || localStorageChoice?.onReturn === "undecided";
  const managerName = receipt.version === "local_onetrust_reject_return.v1" ? "OneTrust" : "Klaro";
  const choiceFacts = cookieExpiry ? [
    { label: "Saved choice", value: "Reject in a cookie" },
    { label: "Cookie expiration", value: new Date(cookieExpiry.expiresAtMs).toISOString() },
    { label: "Decision cookie on return", value: undecided ? "Expired · Not sent" : "Unexpired · Reject sent" },
    { label: "Choice on return", value: undecided ? "Undecided" : "Reject read back on return" },
  ] : localStorageChoice ? [
    { label: "Saved choice", value: "Reject in local storage" },
    ...(fixtureTtlMs !== undefined ? [{ label: "Fixture expiry", value: formatReportSeconds(fixtureTtlMs) }] : []),
    { label: "Choice on return", value: undecided ? "Undecided" : "Reject read back on return" },
  ] : [
    { label: "Choice sent on return", value: choice(receipt.deliveredCookieChoice) },
    { label: "Choice read back", value: `Cookie ${choice(receipt.start.cookie)} · ${managerName} ${choice(receipt.start.manager)}` },
    { label: "End of observation", value: `Cookie ${choice(receipt.end.cookie)} · ${managerName} ${choice(receipt.end.manager)}` },
  ];
  return <div className="space-y-2">
    <ConsentObservationFacts facts={[
      ...choiceFacts,
      { label: "Consent prompt", value: receipt.promptObserved ? "Appeared" : "Stayed hidden" },
      { label: "Session gap", value: formatReportSeconds(receipt.gapMs) },
      { label: "Observed duration", value: formatReportSeconds(receipt.windowMs) },
      { label: "Analytics storage before the visit", value: receipt.analyticsKeyBefore ? "Present" : "Absent" },
      { label: "Analytics storage on return", value: receipt.analyticsKeyOnReturn ? "Present" : "Absent" },
    ]} />
    {requests.length ? <JourneyEvidenceTable label="Requests on later return" rows={requests.length}><table className="w-full text-left">
      <thead><tr><th scope="col">{undecided ? "Request before a new choice" : "Request"}</th><th scope="col">HTTP status</th><th scope="col">Time from return</th></tr></thead>
      <tbody>{requests.map((request, index) => <tr key={index} className="border-t border-slate-100">
        <td className="font-mono">{request.method} {request.resource}</td>
        <td>{request.httpStatus ?? "Unavailable"}</td>
        <td>{formatReportSeconds(request.startedAtMs)}</td>
      </tr>)}</tbody>
    </table></JourneyEvidenceTable> : <p>{undecided ? noOptionalRequestsBeforeNewChoice : "No analytics or replay requests observed on return."}</p>}
  </div>;
}

export function LaterRejectReturnEvidence({ receipts, afterWithdrawal = false }: {
  receipts: LocalRejectReturn[];
  afterWithdrawal?: boolean;
}) {
  const title = afterWithdrawal ? "Later return after withdrawal" : "Later return after Reject";
  return <section aria-label={title} className="space-y-3 border-t border-slate-200 pt-3">
    <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
    {receipts.length === 1 ? <ReturnDetails receipt={receipts[0]!} afterWithdrawal={afterWithdrawal} /> : receipts.map(receipt =>
      <details className="rounded-md border border-slate-200 px-3 py-2" key={receipt.url}>
        <summary className="cursor-pointer font-medium text-slate-800">{new URL(receipt.url).pathname.split("/").at(-1)} · {receipt.status === "completed"
          ? `${receipt.requests.length} ${receipt.requests.length === 1 ? "request" : "requests"} on return` : "Unavailable"}</summary>
        <div className="mt-2"><ReturnDetails receipt={receipt} afterWithdrawal={afterWithdrawal} /></div>
      </details>)}
  </section>;
}
