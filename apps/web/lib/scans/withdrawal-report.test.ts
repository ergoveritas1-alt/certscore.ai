import assert from "node:assert/strict";
import test from "node:test";
import type { WithdrawalPage } from "@certscore/api-contracts";
import { retainedWithdrawalRequestCount, scoreableWithdrawal, summarizeWithdrawalPages, withdrawalFinding } from "./withdrawal-report";

const accepted = { cookie: true, manager: true };
const denied = { cookie: false, manager: false };
const clean: WithdrawalPage = {
  pageId: "b7bd29fe-150d-4c7b-897a-ac16fcc11aaa", auditedUrl: "http://127.0.0.1:3454/clean.html",
  status: "completed", accepted, readback: denied, terminalReadback: denied, readbackLabel: "Withdrawal read back as denied",
  windowMs: 8000, extended: false, itemCount: 0,
  requests: [{ label: "Simulated analytics", method: "GET", resource: "analytics.json", purpose: "analytics", httpStatus: 200,
    phase: "save_transition", awaitingResponseAtEnd: false }],
};
const dirty: WithdrawalPage = {
  ...clean, pageId: "699eb9d3-7aaa-4122-93a8-0d5aa095ac84", itemCount: 2,
  auditedUrl: "http://127.0.0.1:3454/dirty.html", confirmedAtMs: 100, windowMs: 10000, extended: true, extensionReason: "late_activity",
  requests: [clean.requests[0]!, ...[7500, 9000].map(startedAtMs => ({
    ...clean.requests[0]!, phase: "confirmed_withdrawal" as const, startedAtMs,
  }))],
};

test("withdrawal scores successful confirmed requests once per scope and excludes the Save transition", () => {
  assert.equal(scoreableWithdrawal(clean), false);
  const finding = withdrawalFinding([clean, dirty], 1);
  assert.deepEqual(finding?.pages.map(page => page.id), [dirty.pageId]);
  assert.match(finding?.summary ?? "", /clicked Accept.*saved withdrawal.*analytics\.json at 7\.4 s/);
  assert.equal(finding?.evidence.length, 2);
  assert.match(finding?.evidence[1] ?? "", /HTTP 200 · 8\.9 s after confirmed withdrawal/);
  assert.equal(summarizeWithdrawalPages([clean, dirty]).itemCount, 2);
});

test("incomplete and failed requests are neutral, but positive reversal after confirmed withdrawal is evidence", () => {
  assert.equal(scoreableWithdrawal({ ...dirty, status: "incomplete" }), false);
  assert.equal(scoreableWithdrawal({ ...dirty, requests: dirty.requests.map(row => ({ ...row, httpStatus: 503 })) }), false);
  const reversal = { ...clean, status: "incomplete" as const, reason: "withdrawal_changed", terminalReadback: accepted };
  assert.equal(withdrawalFinding([reversal], 1)?.title, "Consent withdrawal was reversed");
  assert.equal(scoreableWithdrawal({ ...reversal, readback: undefined }), false);
});

test("the report can show retained requests from an incomplete window as a lower bound", () => {
  const incomplete = { ...dirty, status: "incomplete" as const, confirmedAtMs: 100, itemCount: null };
  assert.equal(retainedWithdrawalRequestCount(incomplete), 2);
  assert.equal(retainedWithdrawalRequestCount({ ...incomplete, confirmedAtMs: undefined }), 0);
  assert.equal(retainedWithdrawalRequestCount(dirty), 0);
  assert.equal(summarizeWithdrawalPages([clean, incomplete]).itemCount, 0);
});
