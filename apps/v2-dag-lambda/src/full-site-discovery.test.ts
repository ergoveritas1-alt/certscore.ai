import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { FULL_SITE_DISCOVERY_DISPATCH, SCANNER_ORIGIN_LOCATIONS, type FixedScannerRoute } from "@website-signal-risk-scanner/shared";
import { runFixedFullSiteDiscovery } from "./full-site-discovery";

test("fixed discovery sends the site request through its verified proxy and disables direct fallback", async t => {
  const location = SCANNER_ORIGIN_LOCATIONS.gb_london;
  const url = "http://93.184.215.14/robots.txt";
  const route: FixedScannerRoute = {
    version: "certscore.fixed-scanner-route.v1",
    origin: "gb_london", executionRegion: "eu-west-1", proxyId: "fixed-gb-london",
    proxyUrlSha256: "sha256:" + "a".repeat(64), expectedPublicIpHash: "sha256:" + "b".repeat(64),
    locale: location.locale, acceptLanguage: location.acceptLanguage, timeZone: location.timeZone,
  };
  const receipt = {
    version: "certscore.verified-scanner-route.v1" as const,
    origin: route.origin, executionRegion: route.executionRegion, proxyId: route.proxyId,
    publicIpHash: route.expectedPublicIpHash,
  };
  const requests: { url?: string; language?: string }[] = [];
  const proxy = createServer((request, response) => {
    requests.push({ url: request.url, language: request.headers["accept-language"] });
    response.setHeader("Content-Encoding", "gzip");
    response.end(gzipSync("User-agent: *\nAllow: /\n"));
  });
  await new Promise<void>(resolve => proxy.listen(0, "127.0.0.1", resolve));
  t.after(() => proxy.close());
  const address = proxy.address();
  assert.ok(address && typeof address !== "string");
  const config = {
    CERTSCORE_FULL_SITE_INVENTORY_WORKER: "1",
    CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER: "http://127.0.0.1:" + address.port,
    SCAN_PROXY_ENABLED: "1",
  };
  for (const [name, value] of Object.entries(config)) {
    const before = process.env[name];
    process.env[name] = value;
    t.after(() => { if (before === undefined) delete process.env[name]; else process.env[name] = before; });
  }
  const job = { contractVersion: FULL_SITE_DISCOVERY_DISPATCH, requestId: randomUUID(), url, maxBytes: 1024, deadlineAtMs: Date.now() + 9_500, route };
  const verify = async (candidate: FixedScannerRoute) => {
    assert.deepEqual(candidate, route);
    return receipt;
  };
  await assert.rejects(runFixedFullSiteDiscovery(job, async () => undefined), /egress_unverified/);
  assert.equal(requests.length, 0);
  const result = await runFixedFullSiteDiscovery(job, verify);
  assert.equal(result.status, 200);
  assert.equal(result.requestId, job.requestId);
  assert.deepEqual(result.verifiedRoute, receipt);
  assert.equal(Buffer.from(result.bodyBase64, "base64").toString(), "User-agent: *\nAllow: /\n");
  assert.deepEqual(requests, [{ url, language: route.acceptLanguage }]);

  process.env.SCAN_PROXY_ENABLED = "0";
  await assert.rejects(runFixedFullSiteDiscovery(job, verify), /egress_unverified/);
  assert.equal(requests.length, 1);
});
