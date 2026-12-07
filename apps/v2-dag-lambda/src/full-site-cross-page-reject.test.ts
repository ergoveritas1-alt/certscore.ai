import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test, { type TestContext } from "node:test";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { ERGOVERITAS_CROSS_PAGE_REJECT_ROOT, ERGOVERITAS_HOMEPAGE, ERGOVERITAS_HOMEPAGE_REJECT_PAGE, fullSiteCrossPageRejectSchema, isKlaroLoopbackRejectPair,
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

test("full-site pilot skips ineligible pages before opening a browser or invoking AWS", async t => {
  configure(t);
  const signal = new AbortController().signal;
  t.mock.method(LambdaClient.prototype, "send", async () => assert.fail("Unexpected Lambda invocation"));
  const admit = () => assert.fail("Unexpected crawl admission check");
  assert.equal(await runFullSiteCrossPageRejectLane({ ...input(), parentScanId: pageId }, admit, signal), undefined);
  const ordinaryUrl = "https://www.ergoveritas.com/about?item=private";
  const unsupported = await runFullSiteCrossPageRejectLane({ ...input(), url: ordinaryUrl, finalUrl: ordinaryUrl }, admit, signal);
  assert.deepEqual(unsupported?.result, { status: "unavailable", reason: "no_approved_route" });
  assert.equal(new URL(unsupported!.auditedUrl).searchParams.get("item"), "[redacted]");
  assert.deepEqual((await runFullSiteCrossPageRejectLane({ ...input(), baselineVerified: false }, admit, signal))?.result,
    { status: "unavailable", reason: "baseline_unverified" });
  assert.deepEqual((await runFullSiteCrossPageRejectLane({ ...input(), deadline: Date.now() + 50 }, admit, signal))?.result,
    { status: "unavailable", reason: "deadline" });
  assert.deepEqual((await runFullSiteCrossPageRejectLane(input(), (a, b) => {
    assert.deepEqual([a, b], [url, rejectUrl]);
    return false;
  }, signal))?.result, { status: "unavailable", reason: "crawl_policy" });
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
  assert.deepEqual((await runFullSiteCrossPageRejectLane(home, rejectAdmission, signal, "aws"))?.result,
    { status: "unavailable", reason: "no_approved_route" });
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

for (const scope of ["homepage", "additional"] as const) {
  test(`${scope} dispatches to the existing inventory Lambda and binds retained bytes to page A`, async t => {
    if (scope === "homepage") configure(t);
    else configure(t, { CERTSCORE_FULL_SITE_INVENTORY_WORKER: "1", AWS_LAMBDA_FUNCTION_NAME: "fixture-scanner-inventory" });
    const binding = scope === "homepage" ? { pageId: parentScanId, attemptId: parentScanId } : { pageId, attemptId };
    const key = `scans/full-site-privacy/${parentScanId}/${binding.pageId}/${binding.attemptId}/cross-page-reject.json`;
    const evidence = { scanId: binding.attemptId, auditedUrl: url, rejectUrl, contractVersion: "certscore.cross-page-reject-evidence.v1",
      synthetic: true, outcome: "baseline_incomplete", elapsedMs: 150 };
    const bytes = Buffer.from(JSON.stringify(evidence));
    let grant: string | undefined;
    let corrupt = false;
    const s3 = t.mock.method(S3Client.prototype, "send", async (command: PutObjectCommand | GetObjectCommand) => {
      if (command instanceof PutObjectCommand) {
        assert.equal(command.input.Key, key + ".grant");
        assert.equal(command.input.IfNoneMatch, "*");
        grant = String(command.input.Body);
        return {};
      }
      assert.equal(command.input.Key, key);
      return { ContentLength: bytes.length, Body: { transformToByteArray: async () => corrupt ? Buffer.alloc(bytes.length) : bytes } };
    });
    const lambda = t.mock.method(LambdaClient.prototype, "send", async (command: InvokeCommand) => {
      assert.equal(command.input.FunctionName, "fixture-scanner-inventory");
      assert.equal(command.input.InvocationType, "RequestResponse");
      assert.equal(Buffer.from(command.input.Payload!).toString(), grant);
      assert.deepEqual(JSON.parse(grant!), { ...job(), ...binding, deadline: JSON.parse(grant!).deadline });
      return { Payload: Buffer.from(JSON.stringify({ key, sha256: createHash("sha256").update(bytes).digest("hex"), sizeBytes: bytes.length })) };
    });
    const run = () => runFullSiteCrossPageRejectLane({ ...input(), ...binding }, () => true, new AbortController().signal);
    const retained = fullSiteCrossPageRejectSchema.parse(await run());
    assert.deepEqual(retained.result, { status: "observed", evidence });
    assert.equal(lambda.mock.callCount(), 1);
    assert.equal(s3.mock.callCount(), 2);
    corrupt = true;
    assert.deepEqual((await run())?.result, { status: "unavailable", reason: "worker_unavailable" });
  });
}

test("inventory worker rejects an unapproved pair and an invalid grant before collecting", async t => {
  configure(t, { CERTSCORE_FULL_SITE_INVENTORY_WORKER: "1", CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" });
  const send = t.mock.method(S3Client.prototype, "send", async (command: GetObjectCommand) => {
    assert.ok(command instanceof GetObjectCommand);
    return { ContentLength: 0, Body: { transformToString: async () => "" } };
  });
  await assert.rejects(handleSitePrivacyLane({ ...job(), rejectUrl: url }), /Unbound full-site cross-page Reject job/);
  assert.equal(send.mock.callCount(), 0);
  await assert.rejects(handleSitePrivacyLane(job()), /Crawl lane grant mismatch/);
  assert.equal(send.mock.callCount(), 1);
});

test("retried page attempts contend on the same stable claim before browser work", async t => {
  configure(t, { CERTSCORE_FULL_SITE_INVENTORY_WORKER: "1", CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" });
  const events = [job(), { ...job(), attemptId: "4127a800-4ec2-4a1b-924d-352a7d8ffbd3" }];
  const pageClaims: string[] = [];
  const stableClaims: string[] = [];
  t.mock.method(S3Client.prototype, "send", async (command: GetObjectCommand | PutObjectCommand) => {
    const key = command.input.Key!;
    if (command instanceof GetObjectCommand) {
      const body = JSON.stringify(events.find(event => key.includes(event.attemptId)));
      return { ContentLength: Buffer.byteLength(body), Body: { transformToString: async () => body } };
    }
    assert.equal(command.input.IfNoneMatch, "*");
    if (key.endsWith(".claim")) {
      pageClaims.push(key);
      return {};
    }
    assert.match(key, /\/cross-page-reject-claims\/[a-f0-9]{64}$/);
    stableClaims.push(key);
    throw new Error("canary claim already used");
  });
  for (const event of events) await assert.rejects(handleSitePrivacyLane(event), /canary claim already used/);
  assert.equal(new Set(pageClaims).size, 2);
  assert.equal(stableClaims.length, 2);
  assert.equal(stableClaims[0], stableClaims[1]);
});
