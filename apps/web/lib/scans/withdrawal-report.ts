import { withdrawalPageSchema, type WithdrawalAssessment, type WithdrawalPage } from "@certscore/api-contracts";
import type { SitePriorityFinding } from "./full-site-priority-review";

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

const successfulRequests = (page: WithdrawalPage) => page.requests.filter(row => row.phase === "confirmed_withdrawal" &&
  row.httpStatus !== undefined && row.httpStatus >= 200 && row.httpStatus < 300);

function withdrawalReversal(page: WithdrawalPage) {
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

export function withdrawalFinding(pages: readonly WithdrawalPage[], rank: number): SitePriorityFinding | undefined {
  const failed = pages.filter(scoreableWithdrawal);
  if (!failed.length) return;
  const activity = failed.some(withdrawalActivity);
  const reversal = failed.some(withdrawalReversal);
  return {
    id: withdrawalFindingId, evidenceJson: { findingId: withdrawalFindingId }, rank, title: activity ? "Non-essential activity after consent withdrawal" : "Consent withdrawal was reversed",
    status: "Partial concern",
    summary: [activity ? "Optional requests succeeded after the consent manager confirmed withdrawal." : "",
      reversal ? "The saved decision or consent manager later reported Accept." : ""].filter(Boolean).join(" "),
    evidence: failed.flatMap(page => [
      ...(withdrawalReversal(page) ? ["Accept read back after a verified withdrawal"] : []),
      ...(withdrawalActivity(page) ? [...new Set(successfulRequests(page)
        .map(row => `${row.label} · ${row.method} ${row.resource} · HTTP ${row.httpStatus}`))] : []),
    ]),
    correctionSteps: ["Stop optional requests when the saved choice changes to denied."],
    pages: [...new Map(failed.map(page => [page.pageId, { id: page.pageId, url: page.auditedUrl, homepage: false }])).values()],
  };
}
