import assert from "node:assert/strict";
import test from "node:test";
import { localLiveVendorReplayEnabled } from "./local-live-klaro-vendor-replay.js";

test("live vendor replay requires the exact canary page and a matching local scan grant", () => {
  const scanId = "a31d8c5e-1407-401f-a4f2-726efa08d3d0";
  const base = "https://www.ergoveritas.com/.well-known/certscore-canary/cross-page-reject-klaro-audit-v1/";
  const dirty = base + "dirty.html";
  const environment = {
    CERTSCORE_LOCAL_LIVE_VENDOR_REPLAY_SCAN_ID: scanId,
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: scanId,
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
  };
  assert.equal(localLiveVendorReplayEnabled(dirty, environment), true);
  for (const url of [base + "reject.html", dirty + "?preview=1", dirty.replace("https:", "http:")]) {
    assert.equal(localLiveVendorReplayEnabled(url, environment), false);
  }
  for (const override of [
    { NODE_ENV: "production" },
    { AWS_LAMBDA_RUNTIME_API: "runtime" },
    { CERTSCORE_LOCAL_LIVE_VENDOR_REPLAY_SCAN_ID: undefined },
    { CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: "b3d4c3f1-c531-4f16-b2df-b14a96a32d50" },
  ]) {
    assert.equal(localLiveVendorReplayEnabled(dirty, { ...environment, ...override }), false);
  }
});
