import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { fixedScannerRouteSchema, SCANNER_ORIGIN_LOCATIONS, SERVER_SCAN_FROM_VALUES } from "@website-signal-risk-scanner/shared";
import { FIXED_SCANNER_EGRESS_FAILED, verifyFixedScannerEgress } from "./fixed-scanner-egress";

const digest = (value: string) => `sha256:${createHash("sha256").update(value).digest("hex")}`;

function fixture(index: number) {
  const origin = SERVER_SCAN_FROM_VALUES[index]!;
  const { locale, acceptLanguage, timeZone } = SCANNER_ORIGIN_LOCATIONS[origin];
  const ip = `198.51.100.${10 + index}`;
  const proxy = `https://${origin}.proxy.test:8443`;
  const route = fixedScannerRouteSchema.parse({
    version: "certscore.fixed-scanner-route.v1",
    origin, locale, acceptLanguage, timeZone, executionRegion: "eu-west-1",
    proxyId: `${origin}-fixture`, proxyUrlSha256: digest(proxy), expectedPublicIpHash: digest(ip),
  });
  const env = {
    AWS_REGION: route.executionRegion,
    CERTSCORE_FIXED_SCANNER_ORIGIN: origin,
    CERTSCORE_V2_DAG_LAMBDA_VPC_MODE: "vpc",
    CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER: proxy,
    CERTSCORE_V2_DAG_LAMBDA_EGRESS_ID: route.proxyId,
    CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH: route.expectedPublicIpHash,
    CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_LOCALE: locale,
    CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_ACCEPT_LANGUAGE: acceptLanguage,
    CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_TIMEZONE_ID: timeZone,
    SCAN_PROXY_ENABLED: "1",
  };
  return { env, ip, proxy, route };
}

for (const [index, origin] of SERVER_SCAN_FROM_VALUES.entries()) {
  test(`${origin} verifies its bound proxy and expected IP from Ireland`, async () => {
    const { env, ip, proxy, route } = fixture(index);
    const proof = await verifyFixedScannerEgress(route, async selected => {
      assert.equal(selected, proxy);
      return { status: 200, text: `${ip}\n` };
    }, env);
    assert.deepEqual(proof, {
      version: "certscore.verified-scanner-route.v1", origin, executionRegion: "eu-west-1",
      proxyId: route.proxyId, publicIpHash: route.expectedPublicIpHash,
    });
  });
}

test("fixed-route requests fail closed before probing if the route or runtime binding differs", async () => {
  const { env, route } = fixture(3);
  const probe = async (): Promise<never> => assert.fail("invalid binding reached the outbound probe");
  for (const override of [
    { CERTSCORE_FIXED_SCANNER_ORIGIN: "eu_ie" },
    { AWS_REGION: "eu-central-1" },
    { CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER: fixture(0).proxy },
    { CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_LOCALE: "en-IE" },
    { CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_TIMEZONE_ID: "Europe/Dublin" },
    { SCAN_PROXY_ENABLED: "0" },
  ]) {
    await assert.rejects(verifyFixedScannerEgress(route, probe, { ...env, ...override }), new Error(FIXED_SCANNER_EGRESS_FAILED));
  }
  await assert.rejects(verifyFixedScannerEgress(undefined, probe, env), new Error(FIXED_SCANNER_EGRESS_FAILED));
  assert.equal(await verifyFixedScannerEgress(undefined, probe, { AWS_REGION: "eu-central-1" }), undefined);
});

test("wrong IP, reflector rejection, and proxy failure all fail closed", async () => {
  const { env, route } = fixture(3);
  for (const probe of [
    async () => ({ status: 200, text: fixture(4).ip }),
    async () => ({ status: 503, text: fixture(3).ip }),
    async () => ({ status: 200, text: "not an IP" }),
    async () => { throw new Error("fixture proxy unavailable"); },
  ]) {
    await assert.rejects(verifyFixedScannerEgress(route, probe, env), new Error(FIXED_SCANNER_EGRESS_FAILED));
  }
});
