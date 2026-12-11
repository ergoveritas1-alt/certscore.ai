import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  fixedScannerTargetsSchema, normalizeScanFrom, readFixedScannerJobTarget,
  SCANNER_ORIGIN_LOCATIONS, SERVER_SCAN_FROM_VALUES, verifiedScannerRouteSchema,
} from "@website-signal-risk-scanner/shared";
import { apiV2ScanFromSchema, mcpScanFromSchema } from "@certscore/api-contracts";
import { getLocalV2DagLambdaConfiguration, normalizeLocalV2DagRunViaLambda } from "./local-v2-dag-scan-config";
import { getScanFromDisplay, getVerifiedScanLocation } from "../../lib/scans/scan-from";
import { resolveReportReviewFocus } from "../../lib/scans/report-review-focus";
import { evaluateRecentScanReuseCandidates, type RecentScanReuseCandidate } from "./recent-scan-reuse";
import { buildLocalV2DagLambdaDispatchPayload } from "./local-v2-dag-lambda-dispatch";
import { planAlternateRegionRecovery } from "../pulse/alternate-region-recovery";
import { availableScanOrigins } from "./available-scan-origins";
import { pdfRegionLabel } from "./report-pdf-reader";

const digest = (value: string) => `sha256:${createHash("sha256").update(value).digest("hex")}`;
const manifest = fixedScannerTargetsSchema.parse(SERVER_SCAN_FROM_VALUES.map((origin, index) => {
  const { locale, acceptLanguage, timeZone } = SCANNER_ORIGIN_LOCATIONS[origin];
  return {
    route: {
      version: "certscore.fixed-scanner-route.v1",
      origin, executionRegion: "eu-west-1", locale, acceptLanguage, timeZone,
      proxyId: `${origin}-fixture`,
      proxyUrlSha256: digest(`https://${origin}.proxy.test:8443`),
      expectedPublicIpHash: digest(`198.51.100.${10 + index}`),
    },
    functionName: `fixture-${origin}`,
    dispatchQueueUrl: `https://sqs.eu-west-1.amazonaws.com/123456789012/${origin}.fifo`,
    resultQueueUrl: "https://sqs.eu-west-1.amazonaws.com/123456789012/results",
  };
}));

const env = {
  CERTSCORE_FIXED_SCANNER_TARGETS: JSON.stringify(manifest),
  CERTSCORE_V2_DAG_LAMBDA_TARGET_ENV: "production",
};

test("all six origins use immutable Ireland dispatch targets and distinct verified proxies", () => {
  const migration = readFileSync(new URL("../../../../packages/db/migrations/0213_fixed_scanner_outbound_locations.sql", import.meta.url), "utf8");
  for (const expected of manifest) {
    const origin = expected.route.origin;
    const location = SCANNER_ORIGIN_LOCATIONS[origin];
    const config = getLocalV2DagLambdaConfiguration(env, origin);
    assert.equal(config.awsRegion, "eu-west-1");
    assert.equal(config.functionName, expected.functionName);
    assert.deepEqual(config.fixedScannerTarget, expected);
    assert.equal(normalizeLocalV2DagRunViaLambda(false, env, origin), true);
    assert.equal(apiV2ScanFromSchema.parse(origin), origin);
    assert.equal(mcpScanFromSchema.parse(origin), origin);
    assert.equal(getScanFromDisplay({ scanFrom: origin }).label, location.label);
    assert.ok(pdfRegionLabel(origin).startsWith(location.label));
    assert.equal(migration.split(`'${origin}'`).length, 3, "keeps the saved setting and telemetry constraints in sync");
  }
});

test("invalid, partial, repeated-IP, or cross-region manifests cannot fall back to a legacy or local target", () => {
  for (const invalid of [
    [],
    manifest.map((entry, i) => i === 0 ? { ...entry, dispatchQueueUrl: "invalid-url" } : entry),
    manifest.map((entry, i) => i === 0 ? { ...entry, dispatchQueueUrl: entry.dispatchQueueUrl.replace("eu-west-1", "eu-central-1") } : entry),
    manifest.map((entry, i) => i === 0 ? { ...entry, route: { ...entry.route, expectedPublicIpHash: manifest[1]!.route.expectedPublicIpHash } } : entry),
  ]) {
    const config = getLocalV2DagLambdaConfiguration({ ...env, CERTSCORE_FIXED_SCANNER_TARGETS: JSON.stringify(invalid) }, "gb_london", { forceSimulatedLocalLambda: true });
    assert.equal(config.enabled, false);
    assert.equal(config.functionName, undefined);
    assert.equal(config.simulatedLocalLambda, false);
  }
  assert.equal(getLocalV2DagLambdaConfiguration({}, "sg_singapore").enabled, false);
});

test("legacy region and alias preserve provenance, report labels use only matching completed route proof", () => {
  assert.equal(normalizeScanFrom("uk"), "eu_ie");
  assert.equal(normalizeScanFrom("gb_london"), "gb_london");
  assert.equal(getLocalV2DagLambdaConfiguration({}, "eu_de").awsRegion, "eu-central-1");
  assert.equal(pdfRegionLabel("uk"), "Ireland (EU)");
  assert.equal(pdfRegionLabel("gb_london"), "United Kingdom");

  const target = manifest.find(entry => entry.route.origin === "gb_london")!;
  const verifiedRoute = verifiedScannerRouteSchema.parse({
    version: "certscore.verified-scanner-route.v1", origin: "gb_london", executionRegion: "eu-west-1",
    proxyId: target.route.proxyId, publicIpHash: target.route.expectedPublicIpHash,
  });
  const intent = {
    awsRegion: "eu-west-1", vpcMode: "vpc", dispatchState: "completed",
    functionName: target.functionName, resultQueueUrl: target.resultQueueUrl,
    fixedScannerTarget: target, runtimeProvenance: { verifiedRoute },
  };
  const reportConfig = { scanFrom: "gb_london", execution: { v2DagLambda: intent } };
  assert.deepEqual(getVerifiedScanLocation(reportConfig), { outboundLocation: "United Kingdom", executionRegion: "eu-west-1" });
  assert.equal(resolveReportReviewFocus("ccpa_cpra", reportConfig.scanFrom), "ccpa_cpra");
  assert.equal(getVerifiedScanLocation({ ...reportConfig, scanFrom: "uk" }), undefined);
  assert.equal(getVerifiedScanLocation({ scanFrom: "uk" }), undefined);
  assert.equal(getVerifiedScanLocation({ ...reportConfig, execution: { v2DagLambda: { ...intent, dispatchState: "failed" } } }), undefined);
  assert.throws(() => readFixedScannerJobTarget({ scanFrom: "eu_ie", intent }), /does not match/);
});

test("the committed binding reaches home dispatch and only its own result can be reused", () => {
  const target = manifest.find(entry => entry.route.origin === "gb_london")!;
  const scanConfigJson = {
    scanFrom: "gb_london",
    hostname: "example.test",
    normalizedUrl: "https://example.test/",
    execution: { v2DagLambda: {
      awsRegion: "eu-west-1",
      contractVersion: "certscore.v2.lambda-dag-dispatch.v1",
      fixedScannerTarget: target,
      functionName: target.functionName,
      orchestrationMode: "sharded",
      processor: "local-certscore-v2-dag-parallel-v1",
      resultHandoff: "sqs",
      resultQueueUrl: target.resultQueueUrl,
      scannerRuntime: "certscore-v2-dag-parallel-path",
      targetEnvironment: "production",
      vpcMode: "vpc",
    } },
  };
  const scanId = "4f75b34a-9755-468d-b8f9-bec6042e94a0";
  const payload = buildLocalV2DagLambdaDispatchPayload({ scanId, scanConfig: scanConfigJson });
  assert.deepEqual(payload.fixedScannerRoute, target.route);
  assert.equal(payload.awsRegion, "eu-west-1");
  assert.equal(payload.functionName, target.functionName);
  const verifiedRoute = {
    version: "certscore.verified-scanner-route.v1", origin: "gb_london", executionRegion: "eu-west-1",
    proxyId: target.route.proxyId, publicIpHash: target.route.expectedPublicIpHash,
  };
  const verifiedResult = {
    artifactAccess: { productionReadMode: "verified_s3" },
    artifactPointers: { scanArtifactUri: "s3://fixture-eu-west-1/v2/CanonicalEvidenceBundle.json" },
    artifactMetadata: { scanArtifactUri: { sha256: "a".repeat(64), sizeBytes: 128 } },
    artifactOnly: true,
    processor: "local-certscore-v2-dag-parallel-v1",
    productionFindingIntegration: false,
    resultStatus: "completed",
    scannerRuntimeProvenance: { awsRegion: "eu-west-1", verifiedRoute },
    targetEnvironment: "production",
  };
  const candidate: RecentScanReuseCandidate = {
    id: scanId, status: "completed", scanType: "full", scanFrom: "gb_london", hostname: "example.test",
    normalizedUrl: scanConfigJson.normalizedUrl, organizationId: null, accessPostureClass: "tolerant",
    completedAt: "2026-12-10T15:00:00.000Z", coverageLevel: "full", pagesRequested: 3, pagesScanned: 3,
    scanOutcome: "completed_successfully", gpcObservationEnabled: true, scanConfigJson,
    v2ParallelArtifactOnly: true, v2ParallelLocalOnly: true, v2ReportProcessor: "local-certscore-v2-dag-parallel-v1",
    v2LambdaResultEvents: [verifiedResult],
  };
  const request = { scanFrom: "gb_london" as const, minPagesRequested: 3, normalizedDomain: "example.test",
    normalizedUrl: scanConfigJson.normalizedUrl, organizationId: null, now: new Date("2026-12-10T16:00:00Z") };
  assert.equal(evaluateRecentScanReuseCandidates(request, [candidate]).eligible, true);
  assert.equal(evaluateRecentScanReuseCandidates({ ...request, scanFrom: "eu_ie" }, [candidate]).eligible, false);
  assert.equal(evaluateRecentScanReuseCandidates(request, [{ ...candidate, v2LambdaResultEvents: [] }]).eligible, false);
  assert.equal(evaluateRecentScanReuseCandidates(request, [{ ...candidate, v2LambdaResultEvents: [{
    ...verifiedResult, scannerRuntimeProvenance: { awsRegion: "eu-west-1", verifiedRoute: { ...verifiedRoute, origin: "eu_ie" } },
  }] }]).eligible, false);
});

test("a fixed Ireland scan cannot recover from an access block by switching to Germany", () => {
  const request = { primaryScanFrom: "eu_ie", noGoReason: "access_denied_or_forbidden_page", fallbackAlreadyAttempted: false };
  assert.equal(planAlternateRegionRecovery({ ...request, fixedOrigin: true }), null);
  assert.equal(planAlternateRegionRecovery(request)?.to, "eu_de");
});

test("new outbound origins are selectable only after admission has a complete verified fleet", () => {
  assert.deepEqual(availableScanOrigins({ CERTSCORE_IRELAND_SCANNER_CANARY: JSON.stringify(manifest) }), ["eu_ie", "eu_de", "california"]);
  assert.deepEqual(availableScanOrigins({ CERTSCORE_FIXED_SCANNER_TARGETS: JSON.stringify(manifest) }), SERVER_SCAN_FROM_VALUES);
  assert.deepEqual(availableScanOrigins({ CERTSCORE_FIXED_SCANNER_TARGETS: JSON.stringify(manifest.slice(0, -1)) }), []);
});
