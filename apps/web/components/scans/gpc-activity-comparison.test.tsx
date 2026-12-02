import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { GpcRequestTable } from "./gpc-request-table";
import { GpcActivityComparison } from "./gpc-activity-comparison";
import type { GpcIdentityVisit } from "@certscore/contracts";
import { gpcActivityComparisonFixture } from "../../../../packages/certscore-contracts/src/test-fixtures/gpc-activity-comparison";

test("measured requests appear under a consistent heading, without a response claim", () => {
  const comparison = gpcActivityComparisonFixture();
  const html = renderToStaticMarkup(<GpcActivityComparison comparison={comparison} />);
  assert.match(html, /Baseline → GPC/);
  assert.match(html, /Requests in matched windows<\/th>/);
  assert.doesNotMatch(html, /document commit/);
  assert.doesNotMatch(html, /does not describe later activity/);
  assert.match(html, /Advertising &amp; marketing/);
  assert.match(html, /Analytics &amp; session replay/);
  assert.doesNotMatch(html, /<details|honored|suppressed|compliant|%/i);
  comparison.activity.advertisingMarketing = { baselineRequests: 0, gpcRequests: 0, baselineServices: 0, gpcServices: 0 };
  assert.doesNotMatch(renderToStaticMarkup(<GpcActivityComparison comparison={comparison} />), /NaN|%|suppressed/);
  for (const durationMs of [250, 500, 3000, 5000, 5172, 8500, 15000] as const) {
    comparison.durationMs = durationMs;
    assert.ok(renderToStaticMarkup(<GpcActivityComparison comparison={comparison} />).includes("Requests in matched windows</th>"));
  }
  assert.equal(renderToStaticMarkup(<GpcActivityComparison />), "");
});

test("GPC product paired collection uses a neutral keyboard-native expander alongside the request table", async () => {
  const { collectionPairFixture, collectionFixtureSource } = await import("../../../../packages/certscore-scan-core/src/test-fixtures/gpc-collection-pair.cases");
  const { buildGpcActivityComparison } = await import("../../../../packages/certscore-scan-core/src/gpc-activity-comparison");
  const pair = collectionPairFixture();
  const { buildGpcProductionObservation } = await import("../../../../packages/certscore-scan-core/src/gpc-production-observation");
  const gpc = collectionFixtureSource(pair.gpc);
  const comparison = buildGpcActivityComparison({ scanId: pair.gpc.scanId, baseline: collectionFixtureSource(pair.baseline), gpc,
    observation: buildGpcProductionObservation({ scanId: pair.gpc.scanId, source: gpc }) });
  assert.ok(comparison?.collectionComparison);
  const html = renderToStaticMarkup(<GpcActivityComparison comparison={comparison} />);
  assert.match(html, /<details/); assert.match(html, /<summary/);
  assert.match(html, /successful advertising collection/i); assert.match(html, /zero does not establish absence/);
  assert.match(html, /Without GPC/); assert.match(html, /With GPC/);
  assert.doesNotMatch(html, /xcid|fixture-loader|deduct|compliance tick|role="alert"/i);
});

test("visit-wide classifications reconcile with the hero independently of request events", () => {
  const comparison = gpcActivityComparisonFixture();
  comparison.activity.advertisingMarketing.gpcRequests = 3;
  const render = (visitItems: React.ComponentProps<typeof GpcRequestTable>["visitItems"]) =>
    renderToStaticMarkup(<GpcRequestTable comparison={comparison} visitItems={visitItems} />);
  const html = render({ baseline: { nonEssential: 0 }, gpc: { nonEssential: 1, review: 44 } });
  assert.match(html, /Advertising &amp; marketing<\/th><td[^>]*>\d+<\/td><td[^>]*>3<\/td>/);
  assert.ok(html.indexOf("Distinct flagged items") < html.indexOf("Requests in matched windows"));
  assert.match(html, /Distinct flagged items.*Non-essential<\/th><td[^>]*>0<\/td><td[^>]*>1<\/td>.*Review<\/th><td[^>]*>NA<\/td><td[^>]*>44<\/td>/);
  assert.match(render({}), /Non-essential<\/th><td[^>]*>NA<\/td><td[^>]*>NA<\/td>/);
});

test("verified identifier evidence shows observed Prebid sources and match references without tokens", () => {
  const comparison = gpcActivityComparisonFixture();
  const tokenId = "scan-" + "a".repeat(32);
  const sourceEvidenceId = "c".repeat(32);
  const visit: GpcIdentityVisit = {
    graphSha256: "d".repeat(64), documentRef: "e".repeat(32), scope: "bounded_main_document_visit",
    settleCompleted: true, checkpointMs: 100, coverage: "partial", prebidStatus: "observed",
    configured: ["sharedid", "id5"], idModules: [{ source: "sharedid", count: 1 }], writes: [],
    flows: [{
      tokenId, sourceEvidenceId, evidenceId: "f".repeat(32), sourceKey: "_uetvid", sourceOwnerDomain: "example.test",
      destinationDomain: "bat.bing.com", destinationVendor: "Microsoft", via: "query", sourceTiming: "observed_by_request",
      msFromVisitStart: 20, syncEndpoint: false, returnedToVendor: false,
    }],
  };
  comparison.identityComparison = {
    contractVersion: "certscore.gpc-identity-comparison.v1", sourceHashes: comparison.sourceHashes,
    tokenScope: "scan", baseline: visit, gpc: { ...visit, idModules: [{ source: "sharedid", count: 2 }] },
    diff: { baselineOnly: [], observedInBoth: ["sharedid"], gpcOnly: [] }, scoreEffect: "none",
  };
  const render = () => renderToStaticMarkup(<GpcActivityComparison comparison={comparison} verifiedOnly />);
  const html = render();
  assert.match(html, /Observed on both visits<\/dt><dd>SharedID/);
  assert.match(html, /Prebid user IDs observed at \+100 ms/);
  assert.match(html, /SharedID · 1 ID<\/li>/);
  assert.match(html, /SharedID · 2 IDs<\/li>/);
  assert.match(html, /A matched identifier was observed on both visits/);
  assert.match(html, /_uetvid \(example\.test\) matched in the query at Microsoft \(bat\.bing\.com\)/);
  assert.ok(html.includes(sourceEvidenceId));
  assert.ok(!html.includes(tokenId));
  assert.doesNotMatch(html, /ID5/);
  comparison.identityComparison.gpc = { ...visit, prebidStatus: "not_available", flows: [{ ...visit.flows[0]!, sourceTiming: "observed_later" }] };
  assert.doesNotMatch(render(), /With GPC|matched identifier was observed on both visits|Observed on both visits|not available/);
});
