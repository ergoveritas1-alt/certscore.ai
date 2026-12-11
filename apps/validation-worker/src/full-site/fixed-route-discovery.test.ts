import assert from "node:assert/strict";
import test from "node:test";
import {
  FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS,
  SCANNER_ORIGIN_LOCATIONS,
  type FixedScannerTarget,
} from "@website-signal-risk-scanner/shared";
import { fixedRouteDiscoveryFetcher, FixedRouteDiscoveryVerificationError } from "./fixed-route-discovery";

const location = SCANNER_ORIGIN_LOCATIONS.eu_de;
const target: FixedScannerTarget = {
  route: {
    version: "certscore.fixed-scanner-route.v1",
    origin: "eu_de", executionRegion: "eu-west-1", proxyId: "fixed-eu-de",
    proxyUrlSha256: "sha256:" + "a".repeat(64), expectedPublicIpHash: "sha256:" + "b".repeat(64),
    locale: location.locale, acceptLanguage: location.acceptLanguage, timeZone: location.timeZone,
  },
  functionName: "certscore-v2-dag-local-lambda-fixed-eu-de",
  dispatchQueueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/fixed-dispatch.fifo",
  resultQueueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/results",
};

const verifiedRoute = {
  version: "certscore.verified-scanner-route.v1",
  origin: "eu_de", executionRegion: "eu-west-1", proxyId: "fixed-eu-de",
  publicIpHash: target.route.expectedPublicIpHash,
};

test("crawl discovery calls only the admitted inventory function within the original request deadline", async () => {
  const started = Date.now();
  const text = "User-agent: *\nAllow: /\n";
  const fetchDocument = fixedRouteDiscoveryFetcher(target, {
    async send(command, { abortSignal }) {
      assert.equal(command.input.FunctionName, target.functionName + "-inventory");
      assert.equal(command.input.InvocationType, "RequestResponse");
      assert.equal(abortSignal.aborted, false);
      assert.ok(Buffer.isBuffer(command.input.Payload));
      const job = JSON.parse(command.input.Payload.toString("utf8"));
      assert.deepEqual(job.route, target.route);
      assert.equal(job.url, "https://example.test/robots.txt");
      assert.ok(job.deadlineAtMs - Date.now() <= FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS);
      assert.ok(job.deadlineAtMs >= started + FULL_SITE_DISCOVERY_REQUEST_TIMEOUT_MS);
      return { $metadata: {}, Payload: Buffer.from(JSON.stringify({
        requestId: job.requestId, verifiedRoute, status: 200, retryAfter: null,
        bodyBase64: Buffer.from(text).toString("base64"),
      })) };
    },
  });
  assert.deepEqual(await fetchDocument("https://example.test/robots.txt", 1024), {
    status: 200, text, retryAfter: null,
  });
});

test("a discovery response from a different IP is rejected without another invocation", async () => {
  let invocations = 0;
  const fetchDocument = fixedRouteDiscoveryFetcher(target, {
    async send(command) {
      invocations++;
      assert.ok(Buffer.isBuffer(command.input.Payload));
      const job = JSON.parse(command.input.Payload.toString("utf8"));
      return { $metadata: {}, Payload: Buffer.from(JSON.stringify({
        requestId: job.requestId, verifiedRoute: { ...verifiedRoute, publicIpHash: "sha256:" + "c".repeat(64) },
        status: 200, retryAfter: null, bodyBase64: "",
      })) };
    },
  });
  await assert.rejects(fetchDocument("https://example.test/sitemap.xml", 1024), FixedRouteDiscoveryVerificationError);
  assert.equal(invocations, 1);
});
