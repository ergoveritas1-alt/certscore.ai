import assert from "node:assert/strict";
import test from "node:test";
import type { PostAcceptNetworkRequest, PostAcceptStorageWrite } from "@certscore/contracts";
import { acceptWithdrawalEligibility } from "./withdrawal-eligibility.js";

const fixtureUrl = "http://127.0.0.1:3418/analytics.json";
const request: PostAcceptNetworkRequest = {
  requestId: "request", sanitizedUrl: "https://analytics.example/collect", httpStatus: 204,
  resourceType: "fetch", startedAtMs: 110, inFlightAtAcceptanceRegistration: false,
  nonEssential: true, purpose: "analytics",
};

function acceptEvidence(row: Partial<PostAcceptNetworkRequest> = {}, rootStartedAtMs = 110) {
  return {
    acceptanceRegistration: { status: "confirmed", acceptanceExercised: true, witnesses: [] },
    afterActionCapture: {
      policyVersion: "bounded_after_action_capture.v2", action: "accept", activationStatus: "completed",
      actionDispatchedAtMs: 100, captureEndedAtMs: 1_000, requestedWindowMs: 900, stopReason: "window_elapsed",
      requestsDropped: 0, storageSnapshotRetained: true, storageWriteCoverage: "bounded_main_document_sample",
      storageWrites: [], requestIds: ["request"], requestAncestry: [{ requestId: "request", rootStartedAtMs }],
    },
    network: { requests: [{ ...request, ...row }] },
  } satisfies Parameters<typeof acceptWithdrawalEligibility>[0];
}

test("withdrawal eligibility uses positive Accept-window collection and tracking writes", () => {
  assert.equal(acceptWithdrawalEligibility(acceptEvidence(), []), "eligible");
  assert.equal(acceptWithdrawalEligibility(acceptEvidence({ purpose: "session_replay" }), []), "eligible");
  assert.equal(acceptWithdrawalEligibility(acceptEvidence({
    resourceType: "image", purpose: "advertising", choiceRequestRole: "advertising",
  }), []), "eligible");
  const write: PostAcceptStorageWrite = {
    name: "_ttp", storageType: "cookie", observedAtMs: 150, msOffsetFromAccept: 10,
    purpose: "advertising", nonEssential: true, evidenceSource: "instrumented_write",
  };
  assert.equal(acceptWithdrawalEligibility(acceptEvidence({ resourceType: "script" }), [write]), "eligible");
  assert.equal(acceptWithdrawalEligibility(acceptEvidence({
    sanitizedUrl: fixtureUrl, nonEssential: false, purpose: undefined,
  }), [], fixtureUrl), "eligible");
});

test("tag downloads, failed collection and earlier redirect chains do not trigger withdrawal", () => {
  for (const [row, ancestor] of [
    [{ resourceType: "script", choiceRequestRole: "tag_library" }, 110],
    [{ httpStatus: 403 }, 110],
    [{ httpStatus: undefined }, 110],
    [{}, 70],
    [{ resourceType: "image" }, 110],
    [{ sanitizedUrl: fixtureUrl, nonEssential: false, purpose: undefined }, 110],
  ] as [Partial<PostAcceptNetworkRequest>, number][]) {
    assert.equal(acceptWithdrawalEligibility(acceptEvidence(row, ancestor), []), "no_qualifying_accept_activity");
  }
});

test("the starter continuation requires a successful exact canary request in the Accept window", () => {
  const first = new URL("selection-analytics-pageview.json", fixtureUrl).href;
  const second = new URL("selection-analytics-engagement.json", fixtureUrl).href;
  const endpoints = [first, second];
  const unknown = { sanitizedUrl: second, nonEssential: false, purpose: undefined };
  assert.equal(acceptWithdrawalEligibility(acceptEvidence(unknown), [], endpoints), "eligible");
  for (const evidence of [acceptEvidence({ ...unknown, httpStatus: 404 }),
    acceptEvidence({ ...unknown, sanitizedUrl: second + "?unreviewed" }), acceptEvidence(unknown, 70)]) {
    assert.equal(acceptWithdrawalEligibility(evidence, [], endpoints), "no_qualifying_accept_activity");
  }
});

test("an incomplete capture does not turn unknown tracking into a quiet result", () => {
  const evidence = acceptEvidence({ resourceType: "script" });
  assert.equal(acceptWithdrawalEligibility({ ...evidence, afterActionCapture: undefined }, []), "accept_activity_capture_incomplete");
  assert.equal(acceptWithdrawalEligibility({ ...evidence,
    afterActionCapture: { ...evidence.afterActionCapture, requestsDropped: 1 },
  }, []), "accept_activity_capture_incomplete");
});
