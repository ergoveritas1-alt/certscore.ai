import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { LambdaClient } from "@aws-sdk/client-lambda";
import { S3Client } from "@aws-sdk/client-s3";
import { ERGOVERITAS_CROSS_PAGE_REJECT_ROOT, ERGOVERITAS_HOMEPAGE, ERGOVERITAS_HOMEPAGE_REJECT_PAGE, ERGOVERITAS_KLARO_AUDIT_ROOT, fullSiteCrossPageRejectSchema, isKlaroLoopbackRejectPair,
  KLARO_LOOPBACK_CANARY_PAGES, KLARO_LOOPBACK_CANARY_PATH } from "@certscore/contracts";
import { inventoryConfiguration, inventoryHash } from "@certscore/scan-core";
import { handleSitePrivacyLane, runFullSiteCrossPageRejectLane } from "./full-site-privacy";

const parentScanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
const pageId = "2127a800-4ec2-4a1b-924d-352a7d8ffbd3";
const attemptId = "3127a800-4ec2-4a1b-924d-352a7d8ffbd3";
const url = ERGOVERITAS_CROSS_PAGE_REJECT_ROOT + "dirty.html";
const rejectUrl = ERGOVERITAS_CROSS_PAGE_REJECT_ROOT + "reject.html";
const region = "eu-west-1";
const bucket = "fixture-evidence";
const configuration = { profile: "standard", waitMode: "fast" } as const;
const configurationHash = inventoryHash(inventoryConfiguration(region, configuration.profile, configuration.waitMode));
const input = () => ({ parentScanId, pageId, attemptId, url, finalUrl: url, region, bucket, configurationHash, ...configuration,
  baselineVerified: true, deadline: Date.now() + 32_000 });
const job = () => ({ contractVersion: "certscore.full-site-privacy-lane.v1", parentScanId, pageId, attemptId, lane: "cross-page-reject",
  url, finalUrl: url, region, configurationHash, ...configuration, deadline: Date.now() + 32_000, rejectUrl });

function configure(t: TestContext, extra: NodeJS.ProcessEnv = {}) {
  const env = {
    AWS_REGION: region, AWS_LAMBDA_FUNCTION_NAME: "fixture-scanner", CERTSCORE_FULL_SITE_INVENTORY_WORKER: undefined,
    CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET: bucket, CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX: "scans",
    CERTSCORE_ERGOVERITAS_CROSS_PAGE_REJECT_CANARY: "1", CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: parentScanId, ...extra,
  };
  for (const [name, value] of Object.entries(env)) {
    const previous = process.env[name];
    t.after(() => { if (previous === undefined) delete process.env[name]; else process.env[name] = previous; });
    if (value === undefined) delete process.env[name]; else process.env[name] = value;
  }
}

test("AWS does not dispatch the retired cross-page pilot even for its original pages", async t => {
  configure(t);
  const signal = new AbortController().signal;
  const aws = t.mock.method(LambdaClient.prototype, "send", async () => assert.fail("Unexpected Lambda invocation"));
  const s3 = t.mock.method(S3Client.prototype, "send", async () => assert.fail("Unexpected S3 access"));
  const admit = () => assert.fail("Unexpected crawl admission check");
  assert.equal(await runFullSiteCrossPageRejectLane(input(), admit, signal), undefined);
  assert.equal(await runFullSiteCrossPageRejectLane({ ...input(), parentScanId: pageId }, admit, signal), undefined);
  assert.equal(aws.mock.callCount(), 0);
  assert.equal(s3.mock.callCount(), 0);
});

test("a scoped local crawl admits exact same-origin routes from a verified landing page", async t => {
  const landing = "https://example.test/landing";
  const reject = "https://example.test/preferences";
  const alias = "https://example.test/start";
  configure(t, {
    NODE_ENV: "development", AWS_LAMBDA_RUNTIME_API: undefined, CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_LOCAL_CROSS_PAGE_REJECT_ROUTES: JSON.stringify([{ auditedUrl: landing, rejectUrl: reject }]),
  });
  const signal = new AbortController().signal;
  const page = { ...input(), url: alias, finalUrl: landing };
  let admitted = false;
  const admit = (a: string, b: string) => {
    assert.deepEqual([a, b], [landing, reject]);
    admitted = true;
    return false;
  };
  assert.deepEqual((await runFullSiteCrossPageRejectLane(page, admit, signal, "local"))?.result,
    { status: "unavailable", reason: "crawl_policy" });
  assert.equal(admitted, true);
  const unexpected = () => assert.fail("An unapproved pair reached crawl admission");
  assert.equal(await runFullSiteCrossPageRejectLane(page, unexpected, signal, "aws"), undefined);
  assert.equal(await runFullSiteCrossPageRejectLane({ ...page, parentScanId: pageId }, unexpected, signal, "local"), undefined);
  assert.deepEqual((await runFullSiteCrossPageRejectLane({ ...page, url: "https://other.test/start" },
    unexpected, signal, "local"))?.result, { status: "unavailable", reason: "baseline_unverified" });
  process.env.CERTSCORE_LOCAL_CROSS_PAGE_REJECT_ROUTES = JSON.stringify([{ auditedUrl: landing, rejectUrl: "https://other.test/preferences" }]);
  assert.equal(await runFullSiteCrossPageRejectLane(page, unexpected, signal, "local"), undefined);
});

test("the live audit roster only admits the reviewed pairs in the matching local replay scan", async t => {
  configure(t, { NODE_ENV: "development", AWS_LAMBDA_RUNTIME_API: undefined,
    CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES: "0", CERTSCORE_LOCAL_LIVE_AUDIT_REJECT: "1", CERTSCORE_LOCAL_LIVE_VENDOR_REPLAY_SCAN_ID: parentScanId,
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true", CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true",
  });
  const signal = new AbortController().signal;
  for (const origin of ["starter", "clean", "dirty"]) {
    const url = ERGOVERITAS_KLARO_AUDIT_ROOT + origin + ".html";
    const job = { ...input(), url, finalUrl: url };
    const admit = (a: string, b: string) => {
      assert.equal(a, url);
      assert.equal(b, ERGOVERITAS_KLARO_AUDIT_ROOT + "reject.html?from=" + origin);
      return false;
    };
    assert.deepEqual((await runFullSiteCrossPageRejectLane(job, admit, signal, "local"))?.result,
      { status: "unavailable", reason: "crawl_policy" });
    assert.equal(await runFullSiteCrossPageRejectLane(job, admit, signal, "aws"), undefined);
    assert.equal(await runFullSiteCrossPageRejectLane({ ...job, parentScanId: pageId }, admit, signal, "local"), undefined);
  }
});

test("the exact homepage pair requires explicit local admission and still checks crawl policy", async t => {
  configure(t, { NODE_ENV: "development", AWS_LAMBDA_RUNTIME_API: undefined,
    CERTSCORE_ERGOVERITAS_CROSS_PAGE_REJECT_CANARY: "0", CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES: "1",
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true", CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_FULL_SITE_KLARO_HOMEPAGE: "1", CERTSCORE_FULL_SITE_KLARO_HOMEPAGE_REJECT: "0",
  });
  const home = { ...input(), url: ERGOVERITAS_HOMEPAGE, finalUrl: ERGOVERITAS_HOMEPAGE };
  const signal = new AbortController().signal;
  const rejectAdmission = () => assert.fail("Unexpected route admission");
  assert.deepEqual((await runFullSiteCrossPageRejectLane(home, rejectAdmission, signal, "local"))?.result,
    { status: "unavailable", reason: "no_approved_route" });
  process.env.CERTSCORE_FULL_SITE_KLARO_HOMEPAGE_REJECT = "1";
  assert.equal(await runFullSiteCrossPageRejectLane(home, rejectAdmission, signal, "aws"), undefined);
  assert.deepEqual((await runFullSiteCrossPageRejectLane(home, (auditedUrl, rejectUrl) => {
    assert.deepEqual([auditedUrl, rejectUrl], [ERGOVERITAS_HOMEPAGE, ERGOVERITAS_HOMEPAGE_REJECT_PAGE]);
    return false;
  }, signal, "local"))?.result, { status: "unavailable", reason: "crawl_policy" });
});

test("localhost full-site scanning admits a different Reject page for all five fixtures with the public pilot off", async t => {
  const origin = "http://127.0.0.1:3419";
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  configure(t, {
    CERTSCORE_ERGOVERITAS_CROSS_PAGE_REJECT_CANARY: "0",
    CERTSCORE_FULL_SITE_KLARO_FIXTURE_ORIGIN: origin,
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
  });
  const signal = new AbortController().signal;
  for (const page of KLARO_LOOPBACK_CANARY_PAGES) {
    const audited = root + page;
    const expected = root + (page === "reject.html" ? "runtime-transport.html" : "reject.html");
    const result = await runFullSiteCrossPageRejectLane({ ...input(), url: audited, finalUrl: audited }, (a, b) => {
      assert.deepEqual([a, b], [audited, expected]);
      return false;
    }, signal, "local");
    assert.deepEqual(result?.result, { status: "unavailable", reason: "crawl_policy" });
    assert.equal(isKlaroLoopbackRejectPair(audited, expected), true);
    assert.equal(isKlaroLoopbackRejectPair(audited, audited), false);
    assert.equal(isKlaroLoopbackRejectPair(audited, expected.replace(":3419", ":3420")), false);
  }
  const admit = () => assert.fail("Out-of-scope target reached crawl admission");
  assert.equal(await runFullSiteCrossPageRejectLane(input(), admit, signal), undefined);
  assert.equal(await runFullSiteCrossPageRejectLane({ ...input(), url: root + "other.html" }, admit, signal, "local"), undefined);
  assert.equal(await runFullSiteCrossPageRejectLane({ ...input(), parentScanId: pageId, url: root + "clean.html" }, admit, signal, "local"), undefined);
});

test("AWS rejects historical inventory jobs before reading their grant", async t => {
  configure(t, { CERTSCORE_FULL_SITE_INVENTORY_WORKER: "1", CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" });
  const s3 = t.mock.method(S3Client.prototype, "send", async () => assert.fail("Unexpected S3 access"));
  await assert.rejects(handleSitePrivacyLane(job()), /Unbound full-site cross-page Reject job/);
  assert.equal(s3.mock.callCount(), 0);
});
