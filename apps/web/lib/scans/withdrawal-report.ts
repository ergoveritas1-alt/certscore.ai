import { withdrawalPageSchema, type WithdrawalAssessment, type WithdrawalPage } from "@certscore/api-contracts";
import type { SitePriorityFinding } from "./full-site-priority-review";
import { formatReportSeconds } from "./report-time";

export const withdrawalFindingId = "nonessential_activity_after_withdrawal";
export const withdrawalScorePolicy = "confirmed-withdrawal-activity.v1";
// Charge once per scored scope, regardless of request or page count.
export const withdrawalPoints = { gdpr_eprivacy: 15, ccpa_cpra: 7 } as const;

export function readStartingPageWithdrawal(runtimeArtifacts: Record<string, unknown> | null | undefined, scanId: string | undefined) {
  const page = withdrawalPageSchema.safeParse(runtimeArtifacts?.withdrawalAfterAccept).data;
  return page?.pageId === scanId ? page : undefined;
}

export function withdrawalAvailabilityLabel(reason: string | undefined) {
  switch (reason) {
    case "no_qualifying_accept_activity": return "Withdrawal skipped because the Accept observation captured no qualifying advertising, analytics, or session replay activity.";
    case "accept_activity_capture_incomplete": return "Withdrawal skipped because the Accept activity observation was incomplete.";
    case "unsupported_cmp": return "Withdrawal could not be verified for this consent manager.";
    case "preferences_unavailable": return "A supported withdrawal control was unavailable in cookie preferences.";
    case "accept_not_verified": return "Withdrawal skipped because Accept could not be verified.";
    case "accept_readback_missing": return "The withdrawal check stopped because it could not confirm that the prior Accept choice was saved.";
    case "exact_target_unavailable": return "The withdrawal check stopped before opening settings because it could not verify the original page.";
    case "document_changed": return "The page changed during the withdrawal check, so the scan could not verify the full observation.";
    case "lane_deadline": return "The withdrawal observation reached its time limit.";
    default: return undefined;
  }
}

export function summarizeWithdrawalPages(pages: WithdrawalPage[]): WithdrawalAssessment {
  const measured = pages.filter(page => page.itemCount !== null);
  return {
    itemCount: measured.length ? measured.reduce((total, page) => total + page.itemCount!, 0) : null,
    measuredPages: measured.length, incompletePages: pages.length - measured.length, pages,
  };
}

export function retainedWithdrawalRequestCount(page: WithdrawalPage): number {
  if (page.status !== "incomplete" || page.confirmedAtMs === undefined) return 0;
  return page.requests.filter(row => row.phase === "confirmed_withdrawal").length;
}

export function observedWithdrawalRequests(page: WithdrawalPage): number | null {
  return page.itemCount ?? (retainedWithdrawalRequestCount(page) || null);
}

const successfulRequests = (page: WithdrawalPage) => page.requests.filter(row => row.phase === "confirmed_withdrawal" &&
  row.httpStatus !== undefined && row.httpStatus >= 200 && row.httpStatus < 300);

export function withdrawalReversal(page: WithdrawalPage) {
  return page.status !== "unavailable" && page.reason === "withdrawal_changed" && page.readback?.cookie === false &&
    (page.terminalReadback?.cookie === true || page.terminalReadback?.manager === true);
}

function withdrawalActivity(page: WithdrawalPage) {
  return page.status === "completed" && page.readback?.cookie === false && (page.itemCount ?? 0) > 0 &&
    successfulRequests(page).length > 0;
}

export function scoreableWithdrawal(page: WithdrawalPage) {
  return withdrawalReversal(page) || withdrawalActivity(page);
}

function withdrawalResourceName(resource: string) {
  if (!URL.canParse(resource)) return resource;
  const url = new URL(resource);
  return url.pathname.split("/").filter(Boolean).at(-1) ?? url.hostname;
}

function withdrawalRequestTime(page: WithdrawalPage, row: WithdrawalPage["requests"][number]) {
  return row.startedAtMs !== undefined && page.confirmedAtMs !== undefined && row.startedAtMs >= page.confirmedAtMs
    ? row.startedAtMs - page.confirmedAtMs : undefined;
}

function describeWithdrawal(page: WithdrawalPage) {
  const name = withdrawalResourceName(page.auditedUrl);
  const requests = successfulRequests(page);
  const firstByRequest = new Map<string, WithdrawalPage["requests"][number]>();
  for (const row of requests) {
    const key = JSON.stringify([row.method, row.resource]);
    const previous = firstByRequest.get(key);
    if (!previous || (withdrawalRequestTime(page, row) ?? Infinity) < (withdrawalRequestTime(page, previous) ?? Infinity)) {
      firstByRequest.set(key, row);
    }
  }
  const examples = [...firstByRequest.values()].slice(0, 2).map(row => {
    const time = withdrawalRequestTime(page, row);
    return withdrawalResourceName(row.resource) + (time === undefined ? "" : ` at ${formatReportSeconds(time)}`);
  });
  const reversal = withdrawalReversal(page)
    ? page.windowMs == null ? "A later check found optional services enabled again."
      : `At the ${formatReportSeconds(page.windowMs)} check, optional services were on again.`
    : "";
  return [
    `On ${name}, the scan clicked Accept, then turned off optional tracking in cookie settings and verified the saved withdrawal.`,
    requests.length ? `${requests.length} non-essential ${requests.length === 1 ? "request succeeded" : "requests succeeded"} after confirmation${examples.length ? `, including ${examples.join(" and ")}` : ""}.` : "",
    reversal,
  ].filter(Boolean).join(" ");
}

export function withdrawalFinding(pages: readonly WithdrawalPage[], rank: number): SitePriorityFinding | undefined {
  const failed = pages.filter(scoreableWithdrawal);
  if (!failed.length) return;
  const activity = failed.some(withdrawalActivity);
  return {
    id: withdrawalFindingId, evidenceJson: { findingId: withdrawalFindingId }, rank, title: activity ? "Non-essential activity after consent withdrawal" : "Consent withdrawal was reversed",
    status: "Partial concern",
    summary: describeWithdrawal(failed[0]!),
    evidence: failed.flatMap((page, index) => [
      ...(index ? [describeWithdrawal(page)] : []),
      ...successfulRequests(page).map(row => {
        const time = withdrawalRequestTime(page, row);
        return `${row.label} · ${row.method} ${row.resource} · HTTP ${row.httpStatus}${time === undefined ? "" : ` · ${formatReportSeconds(time)} after confirmed withdrawal`}`;
      }),
    ]),
    correctionSteps: ["Stop optional requests when the saved choice changes to denied."],
    pages: [...new Map(failed.map(page => [page.pageId, { id: page.pageId, url: page.auditedUrl, homepage: false }])).values()],
  };
}
