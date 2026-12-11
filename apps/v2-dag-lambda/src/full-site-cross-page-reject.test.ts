import assert from "node:assert/strict";
import test from "node:test";
import { S3Client } from "@aws-sdk/client-s3";
import { FULL_SITE_PRIVACY_LANE, handleSitePrivacyLane, lanes } from "./full-site-privacy";

test("full-site workers support only GPC, Accept, and Reject", () => {
  assert.deepEqual(lanes, ["gpc", "accept", "reject"]);
});

test("a retired cross-page Reject job is rejected before accessing the worker grant", async t => {
  const s3 = t.mock.method(S3Client.prototype, "send", async () => assert.fail("Unexpected S3 access"));
  const job = {
    contractVersion: FULL_SITE_PRIVACY_LANE,
    parentScanId: "1127a800-4ec2-4a1b-924d-352a7d8ffbd3",
    pageId: "2127a800-4ec2-4a1b-924d-352a7d8ffbd3",
    attemptId: "3127a800-4ec2-4a1b-924d-352a7d8ffbd3",
    url: "https://example.test/",
    finalUrl: "https://example.test/",
    region: "eu-west-1",
    configurationHash: "a".repeat(64),
    profile: "standard",
    waitMode: "fast",
    deadline: Date.now() + 32_000,
  };
  await assert.rejects(handleSitePrivacyLane({
    ...job, lane: "cross-page-reject", rejectUrl: "https://example.test/settings",
  }), error => error instanceof Error && error.name === "ZodError");
  assert.equal(s3.mock.callCount(), 0);
});
