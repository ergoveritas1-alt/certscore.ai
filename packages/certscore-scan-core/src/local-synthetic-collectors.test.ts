import assert from "node:assert/strict";
import test from "node:test";
import { localSyntheticCollectors } from "./local-synthetic-collectors.js";

test("synthetic collector grants match one exact page and local scan", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const pageUrl = "https://example.test/a";
  const collector = { url: "https://example.test/marker", purpose: "analytics" };
  const env = {
    NODE_ENV: "development",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: scanId,
    CERTSCORE_LOCAL_SYNTHETIC_COLLECTORS: JSON.stringify([{ pageUrl, collectors: [collector] }]),
  };
  assert.equal(localSyntheticCollectors(scanId, pageUrl, env).get(collector.url), "analytics");
  assert.equal(localSyntheticCollectors(undefined, pageUrl, env).size, 0);
  assert.equal(localSyntheticCollectors(scanId, pageUrl + "?other=1", env).size, 0);
  assert.equal(localSyntheticCollectors(scanId, pageUrl, { ...env, NODE_ENV: "production" }).size, 0);
  for (const unsafeUrl of ["https://elsewhere.test/marker", collector.url + "?id=1", pageUrl]) {
    assert.equal(localSyntheticCollectors(scanId, pageUrl, {
      ...env,
      CERTSCORE_LOCAL_SYNTHETIC_COLLECTORS: JSON.stringify([{ pageUrl, collectors: [collector, { ...collector, url: unsafeUrl }] }]),
    }).size, 0);
  }
});
