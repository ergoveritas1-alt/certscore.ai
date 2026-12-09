import assert from "node:assert/strict";
import test from "node:test";
import { preliminarySiteInventoryMetrics } from "./preliminary-site-inventory-metrics";
import { runtimePreviewFixture } from "./pre-consent-runtime-preview-fixture";

test("checkpoint counts populate compatible fields without inventing classifications or frame totals", () => {
  const metrics = preliminarySiteInventoryMetrics({ ...runtimePreviewFixture, summary: { ...runtimePreviewFixture.summary, cookieCount: 40 }, truncated: { ...runtimePreviewFixture.truncated, cookies: true } })!;
  assert.equal(metrics.find(metric => metric.label === "Cookies & storage")?.value, 40, "Uses the retained cookie total");
  const requests = metrics.find(metric => metric.label === "Requests");
  assert.equal(requests?.value, 4);
  assert.equal(requests?.lowerBound, true, "Only third-party traffic was measured");
  assert.equal(metrics.find(metric => metric.label === "Embedded frames")?.value, null, "Embed groups do not count frame instances");
  assert.ok(metrics.every(metric => metric.counts === undefined));
  assert.equal(preliminarySiteInventoryMetrics({ ...runtimePreviewFixture, runtimeCoverage: { status: "limited_none", limitationKeys: [] } }), null);
});
