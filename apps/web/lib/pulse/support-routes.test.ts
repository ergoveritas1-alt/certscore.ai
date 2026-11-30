import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { hasDatabaseEnv } from "@website-signal-risk-scanner/db";
import { GET as aiDiscoveryGET } from "../../app/.well-known/certscore-ai.json/route";
import { GET as discoveryGET } from "../../app/.well-known/certscore-pulse/route";
import { buildSitemap as sitemap } from "../../app/sitemap";
import { GET as chatGptOpenApiGET } from "../../app/api/v1/openapi.chatgpt.json/route";
import { GET as openApiGET } from "../../app/api/v1/openapi.json/route";
import { GET as pulseHealthGET } from "../../app/api/v1/pulse-health/route";
import { GET as pulseSelfTestGET } from "../../app/api/v1/pulse-self-test/route";
import { POST as feedbackPOST } from "../../app/api/v1/pulse/feedback/route";
import {
  CORE_MARKETING_HOMEPAGE,
  CORE_MARKETING_POSITIONING,
  CORE_MARKETING_SUPPORT_EMAIL
} from "../marketing/core-positioning";
import { buildPulseError } from "./error";
import { renderPulseMarkdown } from "./markdown";
import { normalizePulseUrl } from "./request";
import { LIGHT_MCP_NEW_SCAN_POLICY } from "../../server/pulse/anonymous-scan-quota";
import { MCP_LIGHT_QUOTA_SUMMARY } from "../mcp-light-quota-copy";
import { MCP_LIGHT_FIRST_REVIEW_PROMPT } from "../mcp-public-copy";
import { PUBLIC_CERTSCORE_MCP_VERSION, PUBLIC_CERTSCORE_MCP_CASK_VERSION, PUBLIC_CERTSCORE_SDK_VERSION } from "../public-integration-versions";
import { certScoreMcpToolContracts } from "@certscore/api-contracts";

test("OpenAPI route returns valid Pulse API JSON", async () => {
  const response = openApiGET(new Request("https://certscore.ai/api/v1/openapi.json"));

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(response.headers.get("x-certscore-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore-route"), "openapi");
  assert.match(response.headers.get("x-certscore-request-id") ?? "", /.+/);

  const body = await response.json();
  assert.equal(body.openapi, "3.1.0");
  assert.ok(body.paths["/api/v1/pulse"]);
  assert.ok(body.paths["/api/v1/pulse/status/{jobId}"]);
  assert.ok(body.paths["/api/v1/pulse/feedback"]);

  const pulseParameters = body.paths["/api/v1/pulse"].get.parameters.map((parameter: { name: string }) => parameter.name);
  assert.deepEqual(
    ["url", "scanId", "jobId", "format", "detail", "freshness", "scanFrom", "geo", "forceNewScan", "wait"].every((name) => pulseParameters.includes(name)),
    true
  );
  const scanFromParameter = body.paths["/api/v1/pulse"].get.parameters.find((parameter: { name: string }) => parameter.name === "scanFrom");
  const geoParameter = body.paths["/api/v1/pulse"].get.parameters.find((parameter: { name: string }) => parameter.name === "geo");
  assert.deepEqual(scanFromParameter.schema.enum, ["eu_ie"]);
  assert.deepEqual(geoParameter.schema.enum, ["eu_ie"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["200"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["202"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["400"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["429"]);
  assert.equal(body.paths["/api/v1/pulse"].get.responses["200"].content["application/json"].schema.$ref, "#/components/schemas/PulseResponse");
  assert.equal(body.paths["/api/v1/pulse"].get.responses["202"].content["application/json"].schema.$ref, "#/components/schemas/PulseStatus");
  assert.equal(body.paths["/api/v1/pulse"].get.responses["400"].content["application/json"].schema.$ref, "#/components/schemas/PulseError");
  assert.ok(body.components.schemas.PulseResponse);
  assert.ok(body.components.schemas.PulseStatus);
  assert.ok(body.components.schemas.PulseError);
  assert.ok(body.components.schemas.PulseCapabilities);
  assert.ok(body.components.schemas.PulseAgentInterpretation);
  assert.equal(body.components.schemas.PulseCoverageInterruption.required[0], "label");
  assert.match(JSON.stringify(body.components.schemas.PulseResponse), /coverageNote|capabilities|agentInterpretation|interruptions/);
  assert.ok(body.paths["/api/v1/pulse-health"]);
  assert.ok(body.paths["/api/v1/pulse-self-test"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["200"].headers["x-certscore-pulse"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["202"].headers["Retry-After"]);
  assert.ok(body.paths["/api/v1/pulse"].get.responses["429"].headers["Retry-After"]);
  assert.doesNotMatch(JSON.stringify(body), /stack trace|internal-only|raw DOM/i);
});

test("ChatGPT Action OpenAPI route returns compact action-safe JSON", async () => {
  const response = chatGptOpenApiGET(new Request("https://certscore.ai/api/v1/openapi.chatgpt.json"));

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(response.headers.get("x-certscore-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore-route"), "openapi-chatgpt");
  assert.match(response.headers.get("x-certscore-request-id") ?? "", /.+/);

  const body = await response.json();
  assert.equal(body.openapi, "3.1.1");
  assert.equal(body.info.title, "CertScore Pulse GPT Action API beta");
  assert.equal(body.info.version, "0.5.6");
  assert.equal(body.paths["/api/v1/pulse/gpt"].get.operationId, "getPulseForUrl");
  assert.equal(body.paths["/api/v1/pulse/status/{jobId}"].get.operationId, "getPulseJobStatus");
  assert.equal(body.paths["/api/v1/pulse/gpt/scan/{scanId}"].get.operationId, "getPulseByScanId");
  assert.equal(body.paths["/api/v1/pulse-self-test"].get.operationId, "checkPulseConnectivity");
  assert.deepEqual(
    Object.keys(body.paths).sort(),
    ["/api/v1/pulse/gpt", "/api/v1/pulse/gpt/scan/{scanId}", "/api/v1/pulse/status/{jobId}", "/api/v1/pulse-self-test"].sort()
  );
  assert.equal(body.paths["/api/v1/pulse/gpt"].get.description.length < 300, true);
  assert.equal(body.paths["/api/v1/pulse/gpt/scan/{scanId}"].get.description.length < 300, true);
  assert.equal(body.paths["/api/v1/pulse/status/{jobId}"].get.description.length < 300, true);
  assert.equal(body.paths["/api/v1/pulse-self-test"].get.description.length < 300, true);
  assert.ok(body.paths["/api/v1/pulse/gpt"].get.parameters.some((parameter: { name: string; required?: boolean }) => parameter.name === "url" && parameter.required === true));
  assert.ok(body.paths["/api/v1/pulse/gpt"].get.parameters.some((parameter: { name: string; schema: { maximum?: number } }) => parameter.name === "wait" && parameter.schema.maximum === 35));
  assert.ok(body.paths["/api/v1/pulse/gpt"].get.parameters.some((parameter: { name: string; schema: { enum?: string[] } }) => parameter.name === "scanFrom" && parameter.schema.enum?.includes("eu_ie")));
  assert.ok(body.paths["/api/v1/pulse/gpt"].get.parameters.some((parameter: { name: string; schema: { enum?: string[] } }) => parameter.name === "geo" && parameter.schema.enum?.includes("eu_ie")));
  assert.ok(
    body.paths["/api/v1/pulse/gpt"].get.parameters.some(
      (parameter: { name: string; schema: { enum?: string[]; default?: string } }) =>
        parameter.name === "detail" && parameter.schema.enum?.includes("summary") && parameter.schema.enum?.includes("evidence") && parameter.schema.default === "summary"
    )
  );
  assert.ok(
    body.paths["/api/v1/pulse/gpt/scan/{scanId}"].get.parameters.some(
      (parameter: { name: string; schema: { enum?: string[]; default?: string } }) =>
        parameter.name === "detail" && parameter.schema.enum?.includes("summary") && parameter.schema.enum?.includes("evidence") && parameter.schema.default === "summary"
    )
  );
  assert.ok(body.paths["/api/v1/pulse/gpt"].get.responses["200"].content["application/json"]);
  assert.ok(body.paths["/api/v1/pulse/gpt"].get.responses["500"].content["application/json"]);
  assert.equal(body.paths["/api/v1/pulse/status/{jobId}"].get.responses["429"].content["application/json"].schema.$ref, "#/components/schemas/PulseError");
  assert.ok(body.components.schemas.PulseCapabilities);
  assert.ok(body.components.schemas.PulseAgentInterpretation);
  assert.ok(body.components.schemas.PulseCoverageInterruption);
  assert.ok(body.components.schemas.PulseSelfTest);
  assert.equal(body.paths["/api/v1/pulse-self-test"].get.responses["200"].content["application/json"].schema.$ref, "#/components/schemas/PulseSelfTest");
  assert.match(JSON.stringify(body), /checkPulseConnectivity|getPulseForUrl|automated public-web observations for human and agentic review|automated_runtime_analysis/);
  assert.doesNotMatch(JSON.stringify(body), /text\/markdown|format=markdown|transport error/);
  assert.doesNotMatch(JSON.stringify(body.paths["/api/v1/pulse/gpt"].get.parameters), /refresh/);
  assert.doesNotMatch(JSON.stringify(body.paths), /pulse-health/);
  assert.doesNotMatch(JSON.stringify(body), /pre_consent_tracking_detected|raw DOM|DATABASE_URL|AUTH_SECRET/i);
});

test("GPT Pulse route source preserves public-mode gates", () => {
  const source = readFileSync("apps/web/app/api/v1/pulse/route.ts", "utf8");
  const gptRoute = readFileSync("apps/web/app/api/v1/pulse/gpt/route.ts", "utf8");
  const coverageSource = readFileSync("apps/web/lib/pulse/scan-coverage.ts", "utf8");

  assert.match(source, /const requestedDetail = url\.searchParams\.get\("detail"\)/);
  assert.match(source, /gptAction\s+\? \(requestedDetail \?\? "summary"\)/);
  assert.doesNotMatch(source, /Full evidence detail is not available through the public GPT Action/);
  assert.match(source, /gptAction && requestedFreshness === "refresh"/);
  assert.match(source, /public GPT Action uses latest available Pulse results only/);
  assert.match(source, /GPT_ACTION_HOURLY_LIMIT = 5/);
  assert.match(source, /GPT_ACTION_DAILY_LIMIT = 20/);
  assert.match(coverageSource, /PULSE_SCAN_COVERAGE_PLAN_CODE = "team"/);
  assert.match(coverageSource, /PULSE_MIN_REUSABLE_PAGES_REQUESTED = getPlanDefinition\(PULSE_SCAN_COVERAGE_PLAN_CODE\)\.maxPagesPerScan/);
  assert.match(source, /from "\.\.\/\.\.\/\.\.\/\.\.\/lib\/pulse\/scan-coverage"/);
  assert.match(source, /coveragePlanCode: PULSE_SCAN_COVERAGE_PLAN_CODE/);
  assert.match(source, /minimumReusablePagesRequested: PULSE_MIN_REUSABLE_PAGES_REQUESTED/);
  assert.match(gptRoute, /channel", "gpt_action"/);
});

test("Pulse and full-scan routes preserve 24-hour reuse and forceNewScan bypass", () => {
  const pulseRoute = readFileSync("apps/web/app/api/v1/pulse/route.ts", "utf8");
  const apiV2CreateScanRoute = readFileSync("apps/web/app/api/v2/scans/route.ts", "utf8");
  const apiV2ScanRoute = readFileSync("apps/web/app/api/v2/scans/[scanId]/route.ts", "utf8");
  const apiV2ScanPulseRoute = readFileSync("apps/web/app/api/v2/scans/[scanId]/pulse/route.ts", "utf8");
  const apiV2ScanFindingsRoute = readFileSync("apps/web/app/api/v2/scans/[scanId]/findings/route.ts", "utf8");
  const apiV2ScanFindingRoute = readFileSync("apps/web/app/api/v2/scans/[scanId]/findings/[findingId]/route.ts", "utf8");
  const apiV2ScanInventoryRoute = readFileSync("apps/web/app/api/v2/scans/[scanId]/pre-consent-cookies-trackers/route.ts", "utf8");
  const apiV2DomainLatestRoute = readFileSync("apps/web/app/api/v2/domains/[domain]/latest/route.ts", "utf8");
  const apiV2DomainLatestInventoryRoute = readFileSync("apps/web/app/api/v2/domains/[domain]/latest/pre-consent-cookies-trackers/route.ts", "utf8");
  const fullScanRoute = readFileSync("apps/web/app/api/full-scan/route.ts", "utf8");
  const anonymousScanSource = readFileSync("apps/web/server/scans/create-anonymous-full-scan.ts", "utf8");
  const authenticatedScanSource = readFileSync("apps/web/server/scans/create-full-scan.ts", "utf8");
  const domainSource = readFileSync("apps/web/server/domains/create-domain.ts", "utf8");
  const publicScanRecordSource = readFileSync("apps/web/server/scans/get-public-scan-record.ts", "utf8");
  const reuseSource = readFileSync("apps/web/server/scans/recent-scan-reuse.ts", "utf8");

  assert.match(reuseSource, /RECENT_SCAN_REUSE_WINDOW_HOURS = 24/);
  assert.match(reuseSource, /getTime\(\)/);
  assert.match(reuseSource, /minPagesRequested/);
  assert.match(reuseSource, /s\.pages_requested >=/);
  assert.match(pulseRoute, /requestedFreshness === "refresh"/);
  assert.match(pulseRoute, /parseForceNewScan\(url\.searchParams\.get\("forceNewScan"\)\) \|\| requestedFreshness === "refresh"/);
  assert.match(pulseRoute, /getRecentScanReuseEligibility/);
  assert.match(pulseRoute, /minPagesRequested: PULSE_MIN_REUSABLE_PAGES_REQUESTED/);
  assert.match(apiV2CreateScanRoute, /GET as pulseGET/);
  assert.match(apiV2CreateScanRoute, /new URL\("\/api\/v1\/pulse"/);
  assert.match(publicScanRecordSource, /materializeLocalV2DagScanDetail/);
  assert.match(publicScanRecordSource, /loadAnonymousPersistedScanReportProjection/);
  assert.match(pulseRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2CreateScanRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2ScanRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2ScanPulseRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2ScanFindingsRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2ScanFindingRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2ScanInventoryRoute, /getPublicScanRecord\(scanId/);
  assert.match(apiV2DomainLatestRoute, /PULSE_MIN_REUSABLE_PAGES_REQUESTED/);
  assert.match(apiV2DomainLatestRoute, /getPublicScanRecord\(latestScan\.id/);
  assert.match(apiV2DomainLatestRoute, /minPagesRequested: PULSE_MIN_REUSABLE_PAGES_REQUESTED/);
  assert.match(apiV2DomainLatestInventoryRoute, /PULSE_MIN_REUSABLE_PAGES_REQUESTED/);
  assert.match(apiV2DomainLatestInventoryRoute, /getPublicScanRecord\(latestScan\.id/);
  assert.match(apiV2DomainLatestInventoryRoute, /minPagesRequested: PULSE_MIN_REUSABLE_PAGES_REQUESTED/);
  assert.match(pulseRoute, /resolutionMode: "reused_existing_scan"/);
  assert.match(fullScanRoute, /parseForceNewScan/);
  assert.match(pulseRoute, /url\.searchParams\.get\("scanFrom"\) \?\? url\.searchParams\.get\("geo"\)/);
  assert.match(fullScanRoute, /payload\?\.scanFrom \?\? payload\?\.geo/);
  assert.match(fullScanRoute, /bypassRecentScanReuse: forceNewScan/);
  assert.match(anonymousScanSource, /resolveRecentScanReuseDecision/);
  assert.match(authenticatedScanSource, /resolveRecentScanReuseDecision/);
  assert.match(domainSource, /reusedExistingScan: queueResult\.reusedExistingScan/);
});

test("Pulse OpenAPI smoke: /api/v1/openapi.json is JSON OpenAPI 3.1, not an app error page", async () => {
  const response = openApiGET(new Request("https://certscore.ai/api/v1/openapi.json"));

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/);

  const rawBody = await response.text();
  assert.doesNotMatch(rawBody, /<!doctype html|<html|__NEXT_DATA__|sign in|login/i);
  assert.doesNotMatch(rawBody, /Internal Error|internal error|stack trace|DATABASE_URL|AUTH_SECRET|PRIVATE_KEY/);

  const body = JSON.parse(rawBody);
  assert.equal(body.openapi, "3.1.0");
  assert.equal(body.info.title, "CertScore Pulse API beta");
  assert.equal(body.info.version, "0.5.6");
  assert.ok(body.paths["/api/v1/pulse"]);
  assert.match(rawBody, /forceNewScan/);
  assert.equal(body.paths["/api/v1/pulse/status/{jobId}"].get.responses["429"].content["application/json"].schema.$ref, "#/components/schemas/PulseError");
  assert.match(rawBody, /automated runtime analysis of public websites/);
});

test("Pulse discovery route returns compact machine-readable metadata", async () => {
  const response = discoveryGET(new Request("https://certscore.ai/.well-known/certscore-pulse"));

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  assert.equal(response.headers.get("x-certscore-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore.ai-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore.ai-route"), "discovery");
  assert.match(response.headers.get("x-certscore.ai-request-id") ?? "", /.+/);
  assert.equal(response.headers.get("x-certscore-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore-route"), "discovery");
  assert.match(response.headers.get("x-certscore-request-id") ?? "", /.+/);
  assert.match(response.headers.get("x-certscore-request-id") ?? "", /.+/);

  const body = await response.json();
  assert.equal(body.name, "CertScore Pulse beta");
  assert.equal(body.version, "0.5.5");
  assert.equal(body.api, "https://certscore.ai/api/v1/pulse");
  assert.equal(body.openapi, "https://certscore.ai/api/v1/openapi.json");
  assert.equal(body.chatgptOpenapi, "https://certscore.ai/api/v1/openapi.chatgpt.json");
  assert.equal(body.docs, "https://certscore.ai/api-pulse");
  assert.equal(body.selfTest, "https://certscore.ai/api/v1/pulse-self-test");
  assert.equal(body.health, "https://certscore.ai/api/v1/pulse-health");
  assert.deepEqual(body.formats, ["json", "markdown"]);
  assert.ok(body.detailLevels.includes("tiny"));
  assert.ok(body.detailLevels.includes("standard"));
  assert.ok(body.detailLevels.includes("full"));
  assert.deepEqual(body.detailLevels, ["tiny", "standard", "full"]);
  assert.deepEqual(body.detailAliases, { quick: "tiny" });
  assert.equal(body.feedbackEmail, "support@certscore.ai");
  assert.equal(body.capabilities.method, "automated_runtime_analysis");
  assert.ok(body.capabilities.observes.includes("pre_consent_tracking"));
  assert.match(body.agentFetchLimitations, /pulse-self-test/);
  assert.equal(body.recommendedCalls.connectivityCheck, "GET /api/v1/pulse-self-test");
  assert.match(body.freshness, /24-hour reuse window/);
  assert.match(body.freshness, /forceNewScan=true/);
  assert.equal(body.disclaimer, "Automated public-web observations for human and agentic review. Not legal advice, certification, or a compliance determination.");
});

test("Pulse health canary route is dependency-free JSON", async () => {
  const response = pulseHealthGET(new Request("https://certscore.ai/api/v1/pulse-health"));

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/);
  assert.equal(response.headers.get("x-certscore-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore-route"), "pulse-health");
  assert.match(response.headers.get("x-certscore-request-id") ?? "", /.+/);

  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, "certscore-pulse");
  assert.equal(body.version, "v1");
  assert.equal(body.betaVersion, "0.5.5");
  assert.match(body.generatedAt, /^\d{4}-\d{2}-\d{2}T/);

  const source = readFileSync("apps/web/app/api/v1/pulse-health/route.ts", "utf8");
  assert.doesNotMatch(source, /from\s+["'][^"']*(db|server|auth|queue|redis|pulse\/repository|internal)["']/i);
  assert.doesNotMatch(source, /fetch\(/i);
});

test("Pulse self-test route is dependency-free JSON with capabilities", async () => {
  const response = pulseSelfTestGET(new Request("https://certscore.ai/api/v1/pulse-self-test"));

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/);
  assert.equal(response.headers.get("x-certscore-pulse"), "v1");
  assert.equal(response.headers.get("x-certscore-route"), "pulse-self-test");
  assert.match(response.headers.get("x-certscore-request-id") ?? "", /.+/);

  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.type, "certscore_pulse_self_test");
  assert.equal(body.service, "certscore_pulse");
  assert.equal(body.version, "v1");
  assert.equal(body.betaVersion, "0.5.5");
  assert.equal(body.routes.health, "/api/v1/pulse-health");
  assert.equal(body.routes.openapi, "/api/v1/openapi.json");
  assert.equal(body.routes.chatgptOpenapi, "/api/v1/openapi.chatgpt.json");
  assert.equal(body.capabilities.method, "automated_runtime_analysis");
  assert.ok(body.capabilities.observes.includes("pre_consent_tracking"));
  assert.match(body.disclaimer, /automated public-web observations for human and agentic review/i);

  const source = readFileSync("apps/web/app/api/v1/pulse-self-test/route.ts", "utf8");
  assert.doesNotMatch(source, /from\s+["'][^"']*(db|server|auth|queue|redis|pulse\/repository|internal)["']/i);
  assert.doesNotMatch(source, /fetch\(/i);
});

test("Pulse docs page source includes integration-critical guidance", () => {
  const source = readFileSync("apps/web/app/api-pulse/page.tsx", "utf8");

  assert.match(source, /CertScore\.ai Pulse API beta/);
  assert.match(source, /0\.5\.5/);
  assert.match(source, /forceNewScan/);
  assert.match(source, /24-hour reuse/);
  assert.match(source, /scanFrom/);
  assert.match(source, /geo/);
  assert.match(source, /`eu_ie`/);
  assert.match(source, /1-minute normalized-domain/);
  assert.match(source, /OpenAPI JSON/);
  assert.match(source, /PULSE_FEEDBACK_EMAIL/);
  assert.match(source, /PULSE_STANDARD_DISCLAIMER/);
  assert.match(source, /PULSE_PURPOSE_STATEMENT/);
  assert.match(source, /Copy\/paste examples/);
  assert.match(source, /For AI agents/);
  assert.match(source, /Basic HTTP agent quick start/);
  assert.match(source, /OpenAPI \/ GPT Action beta quick start/);
  assert.match(source, /Call getPulseForUrl with/);
  assert.match(source, /format: markdown/);
  assert.match(source, /GET https:\/\/certscore\.ai\/api\/v1\/pulse\?url=<public URL>&format=markdown&detail=standard/);
  assert.match(source, /Agent fallback page/);
  assert.match(source, /Agent text guide/);
  assert.match(source, /ChatGPT Action beta schema/);
  assert.match(source, /Open quick-start endpoint/);
  assert.match(source, /Open test URL/);
  assert.match(source, /MCP preview/);
  assert.match(source, /Developer hub/);
  assert.match(source, /href="\/developers"/);
  assert.match(source, /href="\/developers\/reference"/);
  assert.match(source, /href="\/developers\/mcp"/);
  assert.match(source, /developer-preview stdio server/);
  assert.match(source, /pnpm mcp:certscore/);
  assert.match(source, /pnpm mcp:certscore:smoke/);
  assert.match(source, /pnpm mcp:certscore:generate-key/);
  assert.match(source, /Example MCP client config/);
  assert.match(source, /Recommended workflow/);
  assert.match(source, /without changing evidence, concern, finding, or projection logic/);
  assert.match(source, /authenticated MCP smoke/);
  assert.match(source, /certscore_get_scan_status/);
  assert.match(source, /certScoreMcpToolContracts/);
  assert.match(source, /Account browsing and drift comparison tools are not part of the initial MCP scope/);
  assert.match(source, /href: "https:\/\/certscore\.ai\/api\/v1\/pulse\?url=https:\/\/kbdlab\.io&detail=tiny"/);
  assert.match(source, /href: "https:\/\/certscore\.ai\/api\/v1\/pulse\?url=https:\/\/kbdlab\.io&format=markdown"/);
  assert.match(source, /detail=quick/);
  assert.match(source, /Status lifecycle|queued to running to finalizing to completed/);
  assert.match(source, /`scanId` is the canonical field name/);
  assert.match(source, /200 completed tiny JSON/);
  assert.match(source, /200 completed Evidence JSON/);
  assert.match(source, /202 pending\/running response/);
  assert.match(source, /429 rate-limit response/);
});

test("Pulse agent fallback page documents the fetch failure diagnostic contract", () => {
  const source = readFileSync("apps/web/app/api-pulse/agent/page.tsx", "utf8");

  assert.match(source, /Agent-readable beta fallback/);
  assert.match(source, /0\.5\.5/);
  assert.match(source, /forceNewScan=true/);
  assert.match(source, /24 hours/);
  assert.match(source, /scanFrom/);
  assert.match(source, /geo/);
  assert.match(source, /eu_ie<\/code>/);
  assert.match(source, /Agent quick start/);
  assert.match(source, /Basic HTTP agents/);
  assert.match(source, /getPulseForUrl/);
  assert.match(source, /detail=standard/);
  assert.match(source, /format=markdown/);
  assert.match(source, /x-certscore-pulse: v1/);
  assert.match(source, /x-certscore-route: pulse-self-test \| pulse-health \| openapi \| openapi-chatgpt \| discovery \| pulse \| pulse-status/);
  assert.match(source, /Agent fetch limitations/);
  assert.match(source, /client\/network fetch limitation/);
  assert.match(source, /GET \/api\/v1\/pulse-self-test/);
  assert.match(source, /Markdown is best for conversational summaries/);
  assert.match(source, /https:\/\/certscore\.ai\/api-pulse-agent-guide\.txt/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/openapi\.chatgpt\.json/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/pulse-health/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/pulse-self-test/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/pulse\?url=https:\/\/kbdlab\.io&format=markdown/);
  assert.match(source, /PULSE_STANDARD_DISCLAIMER/);
  assert.match(source, /PULSE_PURPOSE_STATEMENT/);
});

test("Pulse plain text agent guide is retrievable and covers fetch failures", () => {
  const source = readFileSync("apps/web/public/api-pulse-agent-guide.txt", "utf8");

  assert.match(source, /CertScore\.ai Pulse beta agent guide/);
  assert.match(source, /0\.5\.5/);
  assert.match(source, /forceNewScan=true/);
  assert.match(source, /24-hour reuse/);
  assert.match(source, /scanFrom or geo/);
  assert.match(source, /eu_ie/);
  assert.match(source, /1-minute normalized-domain/);
  assert.match(source, /Basic HTTP agent quick start/);
  assert.match(source, /OpenAPI \/ GPT Action beta quick start/);
  assert.match(source, /format: markdown/);
  assert.match(source, /detail: standard/);
  assert.match(source, /GET https:\/\/certscore\.ai\/api\/v1\/pulse\?url=<public URL>&format=markdown&detail=standard/);
  assert.match(source, /https:\/\/certscore\.ai\/api-pulse/);
  assert.match(source, /https:\/\/certscore\.ai\/api-pulse#mcp/);
  assert.match(source, /CERTSCORE_API_KEY=<token> pnpm mcp:certscore/);
  assert.match(source, /CERTSCORE_API_KEY=<token> pnpm mcp:certscore:smoke/);
  assert.match(source, /pnpm mcp:certscore:generate-key -- --name "CertScore\.ai MCP preview"/);
  assert.match(source, /certscore_explain_finding for evidence summaries, caveats, and next steps/);
  assert.match(source, /https:\/\/certscore\.ai\/api-pulse\/agent/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/openapi\.chatgpt\.json/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/pulse-health/);
  assert.match(source, /https:\/\/certscore\.ai\/api\/v1\/pulse-self-test/);
  assert.match(source, /x-certscore-pulse: v1/);
  assert.match(source, /x-certscore-route: pulse-self-test \| pulse-health/);
  assert.match(source, /getPulseForUrl/);
  assert.match(source, /Agent fetch limitations/);
  assert.match(source, /client\/network fetch limitation/);
  assert.match(source, /Recommended calls/);
  assert.match(source, /Markdown is best for conversational summaries/);
  assert.match(source, /automated public-web observations for human and agentic review/);
  assert.match(source, /automated runtime analysis of public websites/);
});

test("Pulse route validates supplied integration bearer tokens outside the finding pipeline", () => {
  const source = readFileSync("apps/web/app/api/v1/pulse/route.ts", "utf8");

  assert.match(source, /parseBearerToken/);
  assert.match(source, /validateCertScoreBearerToken/);
  assert.match(source, /requiredScopesForPulseRequest/);
  assert.match(source, /integrationClient === "mcp"/);
  assert.match(source, /integrationChannel/);
  assert.doesNotMatch(source, /normalized-concerns|concern-policy|unified-findings|executive-findings-projection/);
});

test("Pulse public text surfaces keep cautious language outside explicit avoid guidance", async () => {
  const markdown = renderPulseMarkdown({
    type: "certscore_pulse",
    meta: { generatedAt: "2026-05-19T00:00:00.000Z", detail: "standard" },
    domain: "kbdlab.io",
    scanId: "scan_test",
    scanStatus: "completed",
    summary: {
      score: 82,
      riskLevel: "monitor",
      headline: "No top automated findings were surfaced in this scan."
    },
    topFindings: [],
    coverage: {
      summary: "Automated public-web scan completed for the observed public surfaces.",
      limitations: ["Automated public-web scan only."]
    },
    links: {
      fullReportUrl: "https://certscore.ai/scan/scan_test",
      docsUrl: "https://certscore.ai/api-pulse",
      findingsReferenceUrl: "https://certscore.ai/findings"
    },
    feedback: { feedbackUrl: "https://certscore.ai/pulse/feedback?pulseRequestId=pulse_req_test" }
  });
  const guide = readFileSync("apps/web/public/api-pulse-agent-guide.txt", "utf8");
  const llms = readFileSync("apps/web/public/llms.txt", "utf8");
  const discovery = await (discoveryGET(new Request("https://certscore.ai/.well-known/certscore-pulse"))).text();
  const openApi = await (openApiGET(new Request("https://certscore.ai/api/v1/openapi.json"))).text();

  const text = [markdown, guide, llms, discovery, openApi]
    .join("\n")
    .split("\n")
    .filter((line) => !/Do not say|Avoid claims|avoidClaims/i.test(line))
    .join("\n");

  assert.doesNotMatch(text, /\billegal\b/i);
  assert.doesNotMatch(text, /\bviolation\b/i);
  assert.doesNotMatch(text, /\bnon-compliant\b/i);
  assert.doesNotMatch(text, /\bunlawful\b/i);
  assert.doesNotMatch(text, /\bbreach of law\b/i);
  assert.doesNotMatch(text, /\bcertifies compliance\b/i);
  assert.doesNotMatch(text, /\bdetermines compliance\b/i);
  assert.match(text, /automated public-web observations for human and agentic review|automated runtime analysis/i);
  assert.match(text, /review signals?|evidence for review|coverage limitation/i);
  assert.match(text, /not legal advice/i);
});

test("Robots allows public developer docs and API v2 discovery while keeping generic API private", async () => {
  const { default: robots } = await import("../../app/robots");
  const result = robots();
  const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

  for (const rule of rules) {
    const allow = Array.isArray(rule.allow) ? rule.allow : [rule.allow].filter(Boolean);
    const disallow = Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow].filter(Boolean);

    assert.ok(allow.includes("/developers"));
    assert.ok(allow.includes("/developers/"));
    assert.ok(allow.includes("/llms.txt"));
    assert.ok(allow.includes("/llms-full.txt"));
    assert.ok(allow.includes("/.well-known/certscore-ai.json"));
    assert.ok(allow.includes("/api/v2/health"));
    assert.ok(allow.includes("/api/v2/openapi.json"));
    assert.ok(!allow.includes("/api-pulse"));
    assert.ok(!allow.includes("/api/v1/openapi.json"));
    assert.ok(!allow.includes("/api/v1/pulse"));
    assert.ok(!allow.includes("/.well-known/certscore-pulse"));
    assert.ok(disallow.includes("/api/"));
    assert.ok(disallow.includes("/app/"));
    assert.ok(disallow.includes("/admin/"));
    assert.ok(disallow.includes("/account/"));
    assert.ok(disallow.includes("/dashboard/"));
    assert.ok(disallow.includes("/private/"));
    assert.ok(disallow.includes("/cdn-cgi/"));
  }
});

test("Light MCP onboarding is no-auth, copyable, and agent-complete", () => {
  const lightPage = readFileSync("apps/web/app/mcp/light/page.tsx", "utf8");
  const fullMcpPage = readFileSync("apps/web/app/developers/mcp/page.tsx", "utf8");
  const developerPagesSource = readFileSync("apps/web/app/developers/developer-pages.tsx", "utf8");
  const developerOverview = readFileSync("apps/web/app/developers/page.tsx", "utf8");
  const developerQuickstart = readFileSync("apps/web/app/developers/quickstart/page.tsx", "utf8");
  const readme = readFileSync("packages/certscore-mcp/README.md", "utf8");
  const llms = readFileSync("apps/web/public/llms.txt", "utf8");
  const llmsFull = readFileSync("apps/web/public/llms-full.txt", "utf8");
  const lightActions = readFileSync("apps/web/components/developers/mcp-light-actions.tsx", "utf8");
  const publicScanPage = readFileSync("apps/web/app/(marketing)/scano/[scanId]/page.tsx", "utf8");
  const docs = [lightPage, fullMcpPage, readme, llms, llmsFull];
  const setupCommand = "codex mcp add certscore --url https://mcp.certscore.ai/mcp/light";
  const canaryUrl = "https://ergoveritas.com/.well-known/certscore-canary/sentinels/broad-baseline.html";
  const canaryPrompt = `Review ${canaryUrl} for website privacy risks. Explain the main findings, supporting evidence, coverage limits, and what to inspect next.`;
  const verificationPrompt = "List the available CertScore.ai tools. Read certscore://example-report if resources are supported; otherwise call certscore_get_scan_bundle with scanId=9ba99a8c-b1ad-44c1-985f-92cef760ab40. Report the retained example’s original date and coverage. If unavailable, report that; do not create a new scan to test the connection.";
  const disclaimer = "CertScore.ai results are automated observations from a public-web scan. No-go, not-observed, and limited-coverage results are not proof of compliance, absence of risk, or legal status. Review the retained evidence and applicable context before relying on a finding.";

  for (const source of [lightPage, fullMcpPage]) {
    assert.match(source, /const firstRunPrompt = MCP_LIGHT_FIRST_REVIEW_PROMPT;/);
    assert.match(source, /<CodeBlock>\{firstRunPrompt\}<\/CodeBlock>/);
  }
  assert.match(lightPage, /<CopyMcpValue label="first-run prompt" value=\{firstRunPrompt\}/);
  assert.match(MCP_LIGHT_FIRST_REVIEW_PROMPT, /Ask me for the public website URL I want to review, and wait for my reply/);
  assert.match(MCP_LIGHT_FIRST_REVIEW_PROMPT, /scan only that URL within existing access limits/);
  assert.match(MCP_LIGHT_FIRST_REVIEW_PROMPT, /Request a fresh scan only if I explicitly ask/);
  assert.match(MCP_LIGHT_FIRST_REVIEW_PROMPT, /evidence-linked next actions/);
  assert.match(MCP_LIGHT_FIRST_REVIEW_PROMPT, /material coverage limits/);
  for (const source of [readme, llms, llmsFull]) {
    assert.ok(source.includes(canaryPrompt));
    assert.match(source, /ErgoVeritas[^.]*stable/);
    assert.match(source, /substitute[^.]*public[^.]*URL/i);
  }

  for (const source of docs) {
    assert.match(source, /https:\/\/mcp\.certscore\.ai\/mcp\/light/);
    assert.match(source, /Streamable HTTP/);
    assert.match(source, /browser login/);
    assert.match(source, /MCP_LIGHT_QUOTA_SUMMARY|developers\/mcp#light-usage-limits/);
    assert.doesNotMatch(source, /50 (?:genuinely )?new scans per UTC day across (?:the public )?Light/i);
    assert.match(source, /MCP_LIGHT_QUOTA_SUMMARY|reused eligible results do not consume quota/i);
    assert.ok(source.includes(setupCommand));
    assert.ok(source.includes(verificationPrompt));
    assert.ok(source.includes(disclaimer));
    assert.match(source, /certscore_scan_site/);
    assert.match(source, /certscore_get_scan_status/);
    assert.match(source, /certscore_get_scan_bundle/);
    assert.match(source, /scanId/);
    assert.match(source, /retryAfterSeconds/);
    assert.match(source, /retry `?certscore_scan_site`?/);
    assert.match(source, /(?:do not call certscore_get_scan_status until (?:a )?scanId exists|Never poll until .*scanId.* exists)/i);
    assert.match(source, /terminal status/);
    assert.match(source, /new or reused/);
    assert.match(source, /truncation or omitted sections|truncated/);
    assert.match(source, /nextRecommendedMaxBytes/);
    assert.match(source, /actualBytes/);
    assert.match(source, /omittedSections/);
    for (const expected of ["summary", "findings", "evidence", "full", "5000", "8000", "12000"]) {
      assert.ok(source.includes(expected), `Light onboarding should document ${expected}`);
    }
  }

  assert.match(lightPage, /What can happen\?/);
  for (const outcome of ["completed", "reused_scan", "queued / running / finalizing", "completed_limited / no-go", "retryable error without scanId", "invalid URL", "rate_limited", "truncated bundle"]) {
    assert.ok(lightPage.includes(outcome), `Light outcome table should explain ${outcome}`);
  }
  assert.match(lightPage, /retry certscore_scan_site if a retryable error has no scanId/);
  assert.match(lightPage, /certscore_get_scan_status with scanId if still running/);
  assert.match(lightPage, /certscore_get_scan_bundle after terminal status/);
  assert.match(lightPage, /Supply the public URL you want to review/);
  assert.match(lightPage, /retry .*certscore_scan_site.* only when the error says .*retryable: true/);
  assert.match(lightPage, /eligible prior scan was reused and quota was not consumed/);
  assert.match(lightPage, /completed_limited.*no-go.*not-observed.*limited coverage are observations only, never proof of compliance/);
  assert.doesNotMatch(fullMcpPage, /Pass jobId only before a stable scanId is available/);
  assert.doesNotMatch(lightPage, /jobId/);
  assert.match(lightActions, /placeholder="https:\/\/ergoveritas\.com\/\.well-known\/certscore-canary\/sentinels\/broad-baseline\.html"/);
  assert.match(lightActions, /separate anonymous API allowance of 20 new scans per requester IP per UTC day/);
  assert.match(lightActions, /eligible recent-result reuse does not consume that allowance/);

  for (const source of [lightPage, fullMcpPage, readme, llms, llmsFull]) {
    for (const label of ["Light MCP — no authentication", "Hosted MCP — OAuth", "Local MCP — scoped API key"]) {
      assert.ok(source.includes(label), `MCP onboarding should use the exact route label: ${label}`);
    }
  }
  for (const source of [lightPage, fullMcpPage]) {
    assert.match(source, /Which route should I choose\?/);
    assert.match(source, /Start with Light MCP/);
    assert.match(source, /Hosted OAuth/);
    for (const heading of ["Setup method", "Authentication", "Account", "Quota", "Available tools", "Intended user", "Website \/ access limits", "Upgrade path"]) {
      assert.ok(source.includes(heading), `MCP comparison should include ${heading}`);
    }
    assert.match(source, /Light-to-Authenticated migration/);
    assert.match(source, /Core identifiers and canonical response fields/);
    assert.match(source, /Need more scans or advanced tools\? Upgrade to Authenticated MCP\./);
  }
  assert.ok(
    developerPagesSource.indexOf('href: "/developers/quickstart"') < developerPagesSource.indexOf('href: "/mcp/light"') &&
      developerPagesSource.indexOf('href: "/mcp/light"') < developerPagesSource.indexOf('href: "/developers/reference"'),
    "Developer navigation should place Light MCP immediately after Quickstart"
  );
  for (const source of [developerOverview, developerQuickstart]) {
    assert.match(source, /LightMcpCallout/);
  }
  assert.match(developerQuickstart, /\/mcp\/light/);
  assert.match(lightPage, /openai-mcp-demo/);
  assert.match(lightPage, /\/videos\/openai-mcp-certscore-demo\.mp4/);
  assert.match(lightPage, /Watch the demo/);
  for (const issue of ["OAuth appeared unexpectedly", "No scanId was returned", "Rate limited", "Result was reused", "Bundle was truncated", "Coverage was limited"]) {
    assert.ok(fullMcpPage.includes(issue), `MCP troubleshooting should explain ${issue}`);
  }
  assert.match(publicScanPage, /source === "mcp-light-demo"/);
  assert.match(publicScanPage, /Need more scans or advanced tools\? Upgrade to Authenticated MCP\./);

  assert.ok(
    fullMcpPage.indexOf('title="Light MCP — no authentication"') <
      fullMcpPage.indexOf('title="Hosted MCP — OAuth"'),
    "Full MCP docs should introduce Light before authenticated MCP"
  );
  assert.ok(
    readme.indexOf("## Light MCP — no authentication: start here") <
      readme.indexOf("## Hosted MCP — OAuth"),
    "README should introduce Light before authenticated MCP"
  );
  for (const integration of ["REST API", "TypeScript SDK"]) {
    assert.ok(fullMcpPage.includes(integration));
    assert.ok(!lightPage.includes(integration), `${integration} should stay out of the beginner Light page`);
  }
});

test("MCP docs identify and serve the OpenAI integration demo", () => {
  const fullMcpPage = readFileSync("apps/web/app/developers/mcp/page.tsx", "utf8");
  const demoPath = "apps/web/public/videos/openai-mcp-certscore-demo.mp4";

  assert.match(fullMcpPage, /OpenAI MCP integration demo/);
  assert.match(fullMcpPage, /OpenAI MCP integration path/);
  assert.match(fullMcpPage, /See CertScore\.ai MCP tools run in ChatGPT/);
  assert.match(fullMcpPage, /\/videos\/openai-mcp-certscore-demo\.mp4/);
  assert.match(fullMcpPage, /<video/);
  assert.ok(statSync(demoPath).size < 50 * 1024 * 1024, "web demo should remain below 50 MiB");
});

test("Developer API docs are discoverable by crawlers and agent manifests", async () => {
  const developerPaths = [
    "/developers",
    "/developers/quickstart",
    "/developers/reference",
    "/developers/sdk",
    "/developers/mcp",
    "/developers/examples"
  ];
  const sitemapUrls = sitemap().map((entry) => entry.url);
  const llms = readFileSync("apps/web/public/llms.txt", "utf8");
  const llmsFull = readFileSync("apps/web/public/llms-full.txt", "utf8");
  const homepage = readFileSync("apps/web/app/(marketing)/page.tsx", "utf8");
  const productOverview = readFileSync("apps/web/app/what-is-certscore/page.tsx", "utf8");
  const aiVisibilityContent = readFileSync("apps/web/components/marketing/ai-visibility-content.tsx", "utf8");
  const gtmPositioning = readFileSync("docs/gtm/positioning.md", "utf8");
  const header = readFileSync("apps/web/components/layout/site-header.tsx", "utf8");
  const footer = readFileSync("apps/web/components/layout/site-footer.tsx", "utf8");
  const pageSources = [
    "apps/web/app/developers/page.tsx",
    "apps/web/app/developers/quickstart/page.tsx",
    "apps/web/app/developers/reference/page.tsx",
    "apps/web/app/developers/sdk/page.tsx",
    "apps/web/app/developers/mcp/page.tsx",
    "apps/web/app/developers/examples/page.tsx",
    "apps/web/app/developers/developer-pages.tsx"
  ].map((path) => readFileSync(path, "utf8"));
  const aiDiscovery = await (aiDiscoveryGET(new Request("https://certscore.ai/.well-known/certscore-ai.json"))).json();
  const pulseDiscovery = await (discoveryGET(new Request("https://certscore.ai/.well-known/certscore-pulse"))).json();

  assert.equal(aiDiscovery.corePositioning, CORE_MARKETING_POSITIONING);
  assert.equal(aiDiscovery.homepage, CORE_MARKETING_HOMEPAGE);
  assert.equal(aiDiscovery.organization.supportEmail, CORE_MARKETING_SUPPORT_EMAIL);
  for (const term of ["cookies", "trackers", "CMPs", "consent", "privacy policy", "GDPR", "CCPA", "TLS"]) {
    assert.ok(CORE_MARKETING_POSITIONING.includes(term), `core positioning should include ${term}`);
  }
  assert.match(llms, new RegExp(CORE_MARKETING_POSITIONING.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(llmsFull, new RegExp(CORE_MARKETING_POSITIONING.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(gtmPositioning, new RegExp(CORE_MARKETING_POSITIONING.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(productOverview, /intro=\{CORE_MARKETING_POSITIONING\}/);
  assert.match(homepage, /CertScore\.ai is an evidence-led website privacy scanner/);
  assert.match(homepage, /description: WEBSITE_PRIVACY_DESCRIPTION/);
  assert.match(aiVisibilityContent, /getTopFindingAtlasItems/);
  assert.match(llms, /support@certscore\.ai/);
  assert.match(llmsFull, /support@certscore\.ai/);
  assert.ok(aiDiscovery.searchableTopics.includes("CMP and consent scanner"));
  assert.ok(aiDiscovery.searchableTopics.includes("CCPA website privacy scanner"));
  assert.ok(aiDiscovery.searchableTopics.includes("website TLS scanner"));

  for (const path of developerPaths) {
    assert.ok(sitemapUrls.includes(`https://certscore.ai${path}`), `${path} should be in sitemap`);
    assert.match(llms, new RegExp(`https://certscore\\.ai${path.replaceAll("/", "\\/")}`));
    assert.match(llmsFull, new RegExp(`https://certscore\\.ai${path.replaceAll("/", "\\/")}`));
  }

  const sitemapEntries = sitemap();
  const sitemapPathSet = new Set(sitemapEntries.map((entry) => new URL(entry.url).pathname));
  for (const technicalPath of [
    "/llms.txt",
    "/llms-full.txt",
    "/.well-known/certscore-ai.json",
    "/api/v2/health",
    "/api/v2/openapi.json"
  ]) {
    assert.equal(sitemapPathSet.has(technicalPath), false, `${technicalPath} should not be a search landing page`);
  }
  assert.ok(sitemapEntries.every((entry) => entry.lastModified === undefined || Number.isFinite(new Date(entry.lastModified).getTime())));

  assert.equal(aiDiscovery.aiDiscovery.developerHub, "https://certscore.ai/developers");
  assert.equal(aiDiscovery.organization.supportUrl, "https://certscore.ai/contact");
  assert.equal(aiDiscovery.organization.termsUrl, "https://certscore.ai/terms");
  assert.equal(aiDiscovery.organization.privacyUrl, "https://certscore.ai/privacy");
  assert.equal(aiDiscovery.developerDocs.quickstart, "https://certscore.ai/developers/quickstart");
  assert.equal(aiDiscovery.developerDocs.reference, "https://certscore.ai/developers/reference");
  assert.equal(aiDiscovery.developerDocs.sdk, "https://certscore.ai/developers/sdk");
  assert.equal(aiDiscovery.developerDocs.mcp, "https://certscore.ai/developers/mcp");
  assert.equal(aiDiscovery.developerDocs.examples, "https://certscore.ai/developers/examples");
  assert.equal(aiDiscovery.developerDocs.agentQuickstart, "https://certscore.ai/developers#agent-quickstart");
  assert.equal(aiDiscovery.developerDocs.completeCurlWorkflow, "https://certscore.ai/developers/quickstart#complete-curl-workflow");
  assert.equal(aiDiscovery.developerDocs.genericAgentInstructions, "https://certscore.ai/developers/examples#generic-agent-instructions");
  assert.equal(aiDiscovery.developerDocs.mcpAgentWorkflow, "https://certscore.ai/developers/examples#mcp-agent-workflow");
  assert.equal(aiDiscovery.developerDocs.evidenceBoundaries, "https://certscore.ai/developers/examples#evidence-boundaries");
  assert.equal(aiDiscovery.api.docs, "https://certscore.ai/developers/reference");
  assert.equal(aiDiscovery.api.v2AuthCheck, "https://certscore.ai/api/v2/auth/check");
  assert.equal(aiDiscovery.api.anonymousAgentScan.authentication, "none");
  assert.equal(aiDiscovery.api.anonymousAgentScan.dailyNewScanLimit, 20);
  assert.equal(aiDiscovery.api.anonymousAgentScan.limitKey, "requester_ip_utc_day");
  assert.equal(aiDiscovery.api.anonymousAgentScan.recentReuseDoesNotConsumeQuota, true);
  assert.equal(aiDiscovery.sdk.docs, "https://certscore.ai/developers/sdk");
  assert.equal(aiDiscovery.sdk.distribution, "npm");
  assert.equal(aiDiscovery.sdk.status, "published");
  assert.equal(aiDiscovery.sdk.currentVersion, PUBLIC_CERTSCORE_SDK_VERSION);
  assert.equal(aiDiscovery.sdk.install, `npm install @certscore/sdk@${PUBLIC_CERTSCORE_SDK_VERSION}`);
  assert.equal(aiDiscovery.mcp.docs, "https://certscore.ai/developers/mcp");
  assert.equal(aiDiscovery.mcp.distribution, "homebrew");
  assert.equal(aiDiscovery.mcp.binary, "certscore-mcp");
  assert.equal(aiDiscovery.mcp.packageStatus, "homebrew_developer_preview");
  assert.equal(aiDiscovery.mcp.currentVersion, PUBLIC_CERTSCORE_MCP_CASK_VERSION);
  assert.equal(aiDiscovery.mcp.hosted.endpoint, "https://mcp.certscore.ai/mcp");
  assert.equal(aiDiscovery.mcp.hosted.currentVersion, PUBLIC_CERTSCORE_MCP_VERSION);
  assert.match(aiDiscovery.mcp.hosted.authentication, /PKCE/);
  assert.equal(aiDiscovery.mcp.anonymous.endpoint, "https://mcp.certscore.ai/mcp/anonymous");
  assert.equal(aiDiscovery.mcp.anonymous.authentication, "none");
  assert.equal(aiDiscovery.mcp.anonymous.dailyNewScanLimit, 20);
  assert.equal(aiDiscovery.mcp.anonymous.limitKey, "requester_ip_utc_day");
  assert.equal(aiDiscovery.mcp.anonymous.recentReuseDoesNotConsumeQuota, true);
  assert.equal(aiDiscovery.mcp.light.endpoint, "https://mcp.certscore.ai/mcp/light");
  assert.equal(aiDiscovery.mcp.light.authentication, "none");
  assert.equal(aiDiscovery.mcp.light.registryName, "ai.certscore/mcp-light");
  assert.equal(aiDiscovery.mcp.light.registryListing, "https://registry.modelcontextprotocol.io/?q=ai.certscore%2Fmcp-light");
  assert.equal(aiDiscovery.mcp.light.registryApiLookup, "https://registry.modelcontextprotocol.io/v0.1/servers?search=ai.certscore%2Fmcp-light");
  assert.equal(aiDiscovery.mcp.light.registryStatus, "active");
  assert.equal(aiDiscovery.mcp.light.registryLatest, true);
  assert.equal(aiDiscovery.mcp.light.dailyNewScanLimit, LIGHT_MCP_NEW_SCAN_POLICY.surface.dailyLimit);
  assert.equal(aiDiscovery.mcp.light.limitKey, "public_light_surface_utc_day_with_session_and_ip_limits");
  assert.equal(aiDiscovery.mcp.light.rollingNewScanLimit, LIGHT_MCP_NEW_SCAN_POLICY.surface.burstLimit);
  assert.deepEqual(aiDiscovery.mcp.light.newScanPolicy, LIGHT_MCP_NEW_SCAN_POLICY);
  assert.equal(aiDiscovery.mcp.light.quotaDocumentation, "https://certscore.ai/developers/mcp#light-usage-limits");
  assert.equal(aiDiscovery.mcp.light.rollingWindowSeconds, 600);
  assert.equal(aiDiscovery.mcp.light.recentReuseDoesNotConsumeQuota, true);
  assert.equal(aiDiscovery.mcp.light.version, PUBLIC_CERTSCORE_MCP_VERSION);
  assert.equal(aiDiscovery.mcp.light.privacyUrl, "https://certscore.ai/privacy");
  assert.equal(aiDiscovery.mcp.light.termsUrl, "https://certscore.ai/terms");
  assert.equal(aiDiscovery.mcp.light.iconUrl, "https://certscore.ai/certscore-mark-dark.png");
  assert.equal(aiDiscovery.mcp.light.darkBackgroundIconUrl, "https://certscore.ai/certscore-mark-light.png");
  assert.equal(aiDiscovery.mcp.light.clineMarketplaceIconUrl, "https://certscore.ai/images/mcp-directory/certscore-mcp-light-cline-400.png");
  assert.match(aiDiscovery.mcp.light.shortDescription, /^Free website privacy scanner/);
  assert.match(aiDiscovery.mcp.light.longDescription, /Accept is a score-neutral comparison baseline/);
  assert.match(aiDiscovery.mcp.light.longDescription, /completed Reject click with independently verified tracking evidence/);
  assert.deepEqual(aiDiscovery.capabilities.choicePathResults, ["postAcceptObservation", "postRefusalObservation", "gpcResponse"]);
  assert.match(aiDiscovery.mcp.light.longDescription, /not legal advice, certification, or a compliance determination/);
  assert.deepEqual(aiDiscovery.mcp.light.tools, ["certscore_scan_site", "certscore_get_scan_status", "certscore_get_scan_bundle", "certscore_get_report_evidence_page"]);
  assert.deepEqual(aiDiscovery.mcp.light.prompts, ["certscore_launch_review", "certscore_compare_scans", "certscore_remediation_checklist"]);
  assert.deepEqual(aiDiscovery.mcp.light.resources, ["certscore://project-instructions", "certscore://example-report"]);
  assert.equal(
    aiDiscovery.mcp.install,
    "brew tap ergoveritas1-alt/certscore https://github.com/ergoveritas1-alt/certscore.ai && brew install --cask certscore-mcp"
  );
  assert.deepEqual([...aiDiscovery.mcp.currentTools].sort(), certScoreMcpToolContracts.map(tool => tool.name).sort());
  assert.deepEqual(aiDiscovery.mcp.verify, [
    "certscore-mcp --version",
    "certscore-mcp --help",
    "CERTSCORE_API_KEY=<token> certscore-mcp doctor",
    "CERTSCORE_API_KEY=<token> certscore-mcp doctor --check-auth"
  ]);
  assert.equal(aiDiscovery.authentication.docs, "https://certscore.ai/developers/quickstart");
  assert.match(aiDiscovery.authentication.summary, /without an account or credential/);
  assert.equal(aiDiscovery.authentication.accessStatus, "read_only_self_serve_scan_create_request");
  assert.equal(aiDiscovery.authentication.requestEmail, "support@certscore.ai");
  assert.match(aiDiscovery.authentication.requestInstructions, /organization/);
  assert.deepEqual(aiDiscovery.authentication.currentScopes, ["scan:read", "scan:create", "mcp"]);
  assert.deepEqual(aiDiscovery.authentication.recommendedScopes.restReadOnly, ["scan:read"]);
  assert.deepEqual(aiDiscovery.authentication.recommendedScopes.restScanCreation, ["scan:read", "scan:create"]);
  assert.deepEqual(aiDiscovery.authentication.recommendedScopes.typescriptSdk, ["scan:read", "scan:create"]);
  assert.deepEqual(aiDiscovery.authentication.recommendedScopes.mcp, ["scan:read", "scan:create", "mcp"]);
  assert.equal(aiDiscovery.authentication.selfServeReadOnly.route, "https://certscore.ai/api/v2/keys/request");
  assert.deepEqual(aiDiscovery.authentication.selfServeReadOnly.issuedScopes, ["scan:read", "mcp"]);
  assert.equal(aiDiscovery.authentication.selfServeReadOnly.tokenPrefix, "cs_ro_");
  assert.equal(aiDiscovery.mcp.hosted.claudeTrialScanCreation.automatic, true);
  assert.equal(aiDiscovery.mcp.hosted.claudeTrialScanCreation.eligiblePlan, "free");
  assert.equal(aiDiscovery.mcp.hosted.claudeTrialScanCreation.hourlyNewScanLimit, 20);
  assert.equal(aiDiscovery.mcp.hosted.claudeTrialScanCreation.dailyNewScanLimit, 100);
  assert.equal(aiDiscovery.mcp.hosted.claudeTrialScanCreation.recentReuseDoesNotConsumeQuota, true);
  assert.equal(aiDiscovery.rateLimits.docs, "https://certscore.ai/developers/reference");
  assert.equal(aiDiscovery.support.terms, "https://certscore.ai/terms");
  assert.equal(pulseDiscovery.developerHub, "https://certscore.ai/developers");
  assert.equal(pulseDiscovery.developerReference, "https://certscore.ai/developers/reference");
  assert.equal(pulseDiscovery.developerMcpDocs, "https://certscore.ai/developers/mcp");
  assert.equal(pulseDiscovery.terms, "https://certscore.ai/terms");

  assert.match(header, /href: "\/developers", label: "Developers\b/);
  const developerFooterLinks = footer.match(/title: "Developers",\s*links: \[([^\]]*)\]/)?.[1] ?? "";
  for (const path of ["/developers/reference", "/developers/sdk", "/developers/mcp"]) {
    assert.ok(developerFooterLinks.includes(`href: "${path}"`), `Developer footer should link to ${path}`);
  }
  assert.match(llms, /Authorization: Bearer <token>/);
  assert.match(llms, /Developer and agent integration/);
  assert.match(llms, /https:\/\/certscore\.ai\/api\/v2\/openapi\.json/);
  assert.match(llms, /https:\/\/certscore\.ai\/\.well-known\/certscore-ai\.json/);
  assert.match(llms, /scan:read.*scan:create.*mcp/s);
  assert.match(llms, /https:\/\/certscore\.ai\/terms/);
  assert.match(llmsFull, /Agent quick path/);
  assert.match(llmsFull, /Authentication, scopes, and rate limits/);
  assert.match(llmsFull, /https:\/\/certscore\.ai\/terms/);

  const combinedSources = [...pageSources, header, footer, llms, llmsFull].join("\n");
  assert.match(combinedSources, /id="agent-quickstart"/);
  assert.match(combinedSources, /id="complete-curl-workflow"/);
  assert.match(combinedSources, /id="generic-agent-instructions"/);
  assert.match(combinedSources, /id="mcp-agent-workflow"/);
  assert.match(combinedSources, /id="pre-consent-cookies-trackers"/);
  assert.match(combinedSources, /id="evidence-boundaries"/);
  assert.match(combinedSources, /id="developer-support"/);
  assert.match(combinedSources, /mailto:support@certscore\.ai/);
  assert.match(combinedSources, /self-serve/i);
  assert.match(combinedSources, /POST \/api\/v2\/keys\/request|https:\/\/certscore\.ai\/api\/v2\/keys\/request/);
  assert.match(combinedSources, /Get an API key/);
  assert.match(combinedSources, /requested scopes/);
  assert.match(combinedSources, /expected request volume|expected volume/);
  assert.match(combinedSources, /feature requests/);
  assert.match(combinedSources, /broken examples/);
  assert.match(combinedSources, /Prompt for coding agents/);
  assert.match(combinedSources, /Prompt for MCP agents/);
  assert.match(combinedSources, /Install with Homebrew on macOS|Homebrew install on macOS/);
  assert.match(combinedSources, /brew tap ergoveritas1-alt\/certscore https:\/\/github\.com\/ergoveritas1-alt\/certscore\.ai/);
  assert.match(combinedSources, /brew install --cask certscore-mcp/);
  assert.match(combinedSources, /certscore-mcp doctor/);
  assert.doesNotMatch(combinedSources, /npx -y certscore-mcp/);
  assert.match(combinedSources, /Verify install/);
  assert.match(combinedSources, /certscore-mcp/);
  assert.match(combinedSources, /CertScore API/);
  assert.match(combinedSources, /website risk API/);
  assert.match(combinedSources, /privacy scan API/);
  assert.match(combinedSources, /cookie compliance scan API/);
  assert.match(combinedSources, /MCP server for website compliance review/);
  assert.match(combinedSources, /automated public-web risk signals/);
  assert.match(combinedSources, /evidence-backed website scan API/);
  assert.match(combinedSources, /already-projected public-safe artifacts/);
  assert.match(combinedSources, /not legal advice, certification, or a\s+compliance determination/);
  assert.doesNotMatch(combinedSources, /legal violation|non-compliant/i);
});

test("API v2 routes stay beside the public projection layer", () => {
  const routePaths = [
    "apps/web/app/api/v2/domains/[domain]/latest/route.ts",
    "apps/web/app/api/v2/domains/[domain]/latest/pre-consent-cookies-trackers/route.ts",
    "apps/web/app/api/v2/health/route.ts",
    "apps/web/app/api/v2/openapi.json/route.ts",
    "apps/web/app/api/v2/scans/[scanId]/findings/[findingId]/route.ts",
    "apps/web/app/api/v2/scans/[scanId]/findings/route.ts",
    "apps/web/app/api/v2/scans/[scanId]/pulse/route.ts",
    "apps/web/app/api/v2/scans/[scanId]/route.ts",
    "apps/web/app/api/v2/scans/[scanId]/status/route.ts",
    "apps/web/app/api/v2/scans/route.ts"
  ];

  for (const routePath of routePaths) {
    const source = readFileSync(routePath, "utf8");
    assert.doesNotMatch(source, /normalized-concerns|concern-policy|unified-findings|finding-evidence-gates/i);
    assert.doesNotMatch(source, /certscore-scan-core|scan-core|scanner-runtime|raw-artifact|repair|backfill/i);
    assert.doesNotMatch(source, /rawRequestBody|rawResponseBody|rawDom|raw DOM/i);
  }
});

test("Pulse OpenAPI documents the public status contracts without runtime examples", async () => {
  const response = openApiGET(new Request("https://certscore.ai/api/v1/openapi.json"));
  const body = await response.json();
  const responses = body.paths["/api/v1/pulse"].get.responses;

  assert.equal(responses["200"].description, "Completed Pulse response");
  assert.equal(responses["202"].description, "Pulse job queued or running");
  assert.equal(responses["400"].description, "Invalid input");
  assert.equal(responses["429"].description, "Throttled");
  assert.equal(body.paths["/api/v1/pulse/status/{jobId}"].get.responses["404"].description, "Pulse job not found");
  assert.doesNotMatch(JSON.stringify(body), /scan_abc123|pre_consent_tracking_detected|raw DOM/i);
});

test("Pulse OpenAPI and discovery routes stay static and dependency-light", () => {
  const supportRoutes = [
    "apps/web/app/api/v1/openapi.json/route.ts",
    "apps/web/app/api/v1/openapi.chatgpt.json/route.ts",
    "apps/web/app/.well-known/certscore-pulse/route.ts",
    "apps/web/app/api/v1/pulse-health/route.ts",
    "apps/web/app/api/v1/pulse-self-test/route.ts"
  ];

  for (const routePath of supportRoutes) {
    const source = readFileSync(routePath, "utf8");
    assert.doesNotMatch(source, /from\s+["'][^"']*(db|server|auth|queue|redis|pulse\/repository|internal)["']/i);
    assert.doesNotMatch(source, /fetch\(/i, `${routePath} should not call internal or external fetch`);
    assert.doesNotMatch(source, /process\.env/i, `${routePath} should not depend on runtime environment variables`);
  }
});

test("Pulse invalid-input errors use the documented public-safe shape", () => {
  const body = buildPulseError({ code: "invalid_url", message: "Enter a valid public website URL or domain.", detail: "tiny", format: "json" });

  assert.equal(body.type, "certscore_pulse_error");
  assert.equal(body.request.detail, "tiny");
  assert.equal(body.error.code, "invalid_url");
  assert.equal(body.feedback.email, "support@certscore.ai");
  assert.equal(body.agentInterpretation.responseClass, "api_error");
  assert.equal(body.agentInterpretation.requiresHumanReview, true);
  assert.match(body.disclaimer, /automated public-web observations for human and agentic review/i);
  assert.doesNotMatch(JSON.stringify(body), /stack|DATABASE_URL|token|secret/i);
});

test("Pulse rate-limit errors can include a public plan-management resolution", () => {
  const body = buildPulseError({
    code: "rate_limited",
    message: "This CertScore API key has reached its Pulse request limit. Try again after the retry window or manage your plan.",
    retryAfterSeconds: 3600,
    resolution: {
      label: "Manage plan",
      url: "https://certscore.ai/app/modify-plan"
    },
    detail: "tiny",
    format: "json"
  });

  assert.equal(body.type, "certscore_pulse_error");
  assert.equal(body.error.code, "rate_limited");
  assert.match(body.error.message, /request limit/i);
  assert.equal(body.error.retryAfterSeconds, 3600);
  assert.deepEqual(body.resolution, {
    label: "Manage plan",
    url: "https://certscore.ai/app/modify-plan"
  });
  assert.equal(body.agentInterpretation.responseClass, "rate_limited");
  assert.doesNotMatch(JSON.stringify(body), /stack|DATABASE_URL|token|secret/i);
});

test("Pulse malformed URL contract is public-safe before DB or queue work", () => {
  const normalized = normalizePulseUrl("::::");

  assert.equal(normalized.ok, false);
  assert.equal(normalized.message, "Enter a valid public URL or domain.");

  const body = buildPulseError({
    code: "invalid_url",
    message: normalized.message,
    url: "::::",
    detail: "standard",
    format: "json"
  });

  assert.equal(body.type, "certscore_pulse_error");
  assert.equal(body.request.url, "::::");
  assert.equal(body.request.detail, "standard");
  assert.equal(body.request.format, "json");
  assert.equal(body.error.code, "invalid_url");
  assert.equal(body.error.message, "Enter a valid public URL or domain.");
  assert.equal(body.agentInterpretation.responseClass, "api_error");
  assert.doesNotMatch(JSON.stringify(body), /Internal Error|stack|DATABASE_URL|token|secret/i);
});

test("Pulse status lookup for unknown job returns public-safe 404", { skip: !hasDatabaseEnv() }, async () => {
  const { GET } = await import("../../app/api/v1/pulse/status/[jobId]/route");
  const response = await GET(new Request("https://certscore.ai/api/v1/pulse/status/pulse_job_missing"), {
    params: Promise.resolve({ jobId: "pulse_job_missing" })
  });

  assert.equal(response.status, 404);
  const body = await response.json();
  assert.equal(body.type, "certscore_pulse_error");
  assert.equal(body.error.code, "not_found");
  assert.doesNotMatch(JSON.stringify(body), /stack|DATABASE_URL|token|secret/i);
});

test("Pulse feedback endpoint validates supported ratings before persistence", async () => {
  const response = await feedbackPOST(
    new Request("https://certscore.ai/api/v1/pulse/feedback", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        pulseRequestId: "pulse_req_123",
        rating: "five_stars"
      })
    })
  );

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.type, "certscore_pulse_error");
  assert.equal(body.feedback.email, "support@certscore.ai");
});


test("Light quota copy derives every advertised creation limit from admission policy", () => {
  const policy = LIGHT_MCP_NEW_SCAN_POLICY;
  assert.ok(MCP_LIGHT_QUOTA_SUMMARY.includes(`${policy.session.dailyLimit} new scans per session per UTC day`));
  assert.ok(MCP_LIGHT_QUOTA_SUMMARY.includes(`${policy.ip.dailyLimit}-scan requester-IP limit`));
  assert.ok(MCP_LIGHT_QUOTA_SUMMARY.includes(`${policy.surface.dailyLimit}-scan Light limit`));
  assert.ok(MCP_LIGHT_QUOTA_SUMMARY.includes(`${policy.session.burstLimit} per session, ${policy.ip.burstLimit} per requester IP and ${policy.surface.burstLimit} across Light`));
  assert.match(MCP_LIGHT_QUOTA_SUMMARY, /Reused eligible results do not consume quota/);
});

test("Light agent discovery publishes the live admission policy and complete supported catalog", async () => {
  const discovery = await aiDiscoveryGET(new Request("https://certscore.ai/.well-known/certscore-ai.json")).json();
  const light = discovery.mcp.light;
  assert.deepEqual(light.newScanPolicy, LIGHT_MCP_NEW_SCAN_POLICY);
  assert.equal(light.dailyNewScanLimit, LIGHT_MCP_NEW_SCAN_POLICY.surface.dailyLimit);
  assert.equal(light.rollingNewScanLimit, LIGHT_MCP_NEW_SCAN_POLICY.surface.burstLimit);
  assert.equal(light.quotaDocumentation, "https://certscore.ai/developers/mcp#light-usage-limits");
  assert.deepEqual(light.tools, ["certscore_scan_site", "certscore_get_scan_status", "certscore_get_scan_bundle", "certscore_get_report_evidence_page"]);
  assert.deepEqual(light.prompts, ["certscore_launch_review", "certscore_compare_scans", "certscore_remediation_checklist"]);
  assert.deepEqual(light.resources, ["certscore://project-instructions", "certscore://example-report"]);
});
