import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type OutgoingHttpHeaders } from "node:http";
import path from "node:path";
import test from "node:test";
import { InvokeCommand } from "@aws-sdk/client-lambda";
import { boundRuntimeDocumentStatus, canonicalEvidenceBundleSchema } from "@certscore/contracts";
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import type { RunScanInput } from "@certscore/scan-core";
import { LocalDiskS3Client } from "../../../scripts/run-local-v2-dag-lambda-parity";
import { buildLocalV2DagLambdaResultMessage, LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION, LOCAL_V2_DAG_SCAN_PROCESSOR,
  parseLocalV2DagLambdaDispatchPayload, runLocalV2DagLambdaArtifactChain, runLocalV2DagLambdaShardedArtifactChain } from "./handler";

const localPolicyProvider: NonNullable<RunScanInput["localPolicyNanoAssistProvider"]> = {
  classifyLinks: async input => ({ assistId: input.assistId, rankedCandidates: [] }),
  extractTopics: async input => ({ assistId: input.assistId, observedTopics: [], mentionedVendors: [],
    mentionedPurposes: [], mentionedRights: [], mentionedControls: [], confidence: 1 }),
};

const disagreeingHeaders = {
  "Content-Security-Policy": "default-src 'none'",
  "Strict-Transport-Security": "max-age=1",
  "Referrer-Policy": "unsafe-url",
  "X-Frame-Options": "DENY",
  "X-Powered-By": "Sidecar/99.1",
};
const documentHeaders: Record<string, OutgoingHttpHeaders> = {
  "/below-document": {
    "Content-Security-Policy-Report-Only": "script-src *; frame-ancestors 'none'; report-uri /private-report-url",
    "Strict-Transport-Security": ["max-age=15551999; includeSubDomains", "max-age=31536000"],
    "Referrer-Policy": ["unsafe-url", "future-policy, strict-origin"],
    "X-Content-Type-Options": ["other", "nosniff"],
    "X-Frame-Options": "SAMEORIGIN",
    Server: "CustomServer release-7.2.1",
    "X-Powered-By": "",
  },
  "/at-document": {
    "Content-Security-Policy": ["default-src *; frame-ancestors *", "script-src-elem 'self'; worker-src 'none'; " +
      "object-src 'none'; style-src 'self'; frame-src 'self'; frame-ancestors 'self' https://partner.example.test"],
    "Strict-Transport-Security": ["max-age=15552000", "max-age=15551999"],
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    Server: "nginx/1.26.1 (private-banner-text)",
    "X-Powered-By": "Next.js",
  },
};

test("sharded loopback scans publish bound final-document header facts to the canonical reviewer artifact", { timeout: 120_000 }, async () => {
  const parent = path.resolve("artifacts/local-v2-dag-scans");
  await mkdir(parent, { recursive: true });
  const root = await mkdtemp(path.join(parent, "wsec-hdr-"));
  const bucket = "wsec-hdr-local-fixture";
  const s3 = new LocalDiskS3Client(path.join(root, "objects"));
  const requests: string[] = [];
  const server = createServer((req, res) => {
    const pathname = new URL(req.url!, "http://127.0.0.1").pathname;
    requests.push(pathname);
    if (pathname === "/below" || pathname === "/at") {
      res.writeHead(302, { ...disagreeingHeaders, Location: `${pathname}-document` });
      return res.end();
    }
    if (pathname === "/fixture-frame") {
      res.writeHead(200, { ...disagreeingHeaders, "X-Frame-Options": "SAMEORIGIN", "Content-Type": "text/html" });
      return res.end("<!doctype html><title>Child fixture</title><p>Child document.</p>");
    }
    if (pathname === "/fixture-image") {
      res.writeHead(200, { ...disagreeingHeaders, "Content-Type": "image/gif" });
      return res.end(Buffer.from("R0lGODlhAQABAAAAACwAAAAAAQABAAA=", "base64"));
    }
    if (!Object.hasOwn(documentHeaders, pathname)) { res.statusCode = 404; return res.end(); }
    res.writeHead(200, { ...documentHeaders[pathname], "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(`<!doctype html><html lang="en"><title>CertScore.ai header fixture</title><main><h1>Local website information</h1>
      <p>This ordinary local test page describes services and contact information. It supplies stable public-page content for reviewing the starting document after navigation.</p>
      <iframe src="/fixture-frame" title="Child fixture"></iframe><img alt="Local pixel" src="/fixture-image"></main></html>`);
  });
  const env: Record<string, string | undefined> = {
    NODE_ENV: "test", NEXT_PUBLIC_APP_URL: "http://localhost:3000", OPENAI_API_KEY: undefined,
    SCAN_PROXY_ENABLED: "false", CERTSCORE_V2_DAG_LAMBDA_REQUIRE_REGIONAL_EGRESS: "false",
    AWS_LAMBDA_FUNCTION_MEMORY_SIZE: "3008", AWS_LAMBDA_FUNCTION_NAME: "wsec-hdr-fixture",
    CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET: bucket, CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_DIR: path.join(root, "artifacts"),
    CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX: "fixture", CERTSCORE_V2_DAG_LAMBDA_CHROMIUM_SINGLE_PROCESS: "false",
    CERTSCORE_V2_DAG_LAMBDA_CONSENT_FLOW_SCREENSHOT_MODE: "none", CERTSCORE_POST_ACCEPT_WORKER_ENABLED: undefined,
    CERTSCORE_POST_REFUSAL_REJECT_WORKER_ENABLED: undefined, CERTSCORE_SALE_SHARING_OPT_OUT_ENABLED: undefined,
  };
  const previous = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  const applyEnv = (values: typeof env) => {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  try {
    applyEnv(env);
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    for (const [variant, maxAgeSeconds] of [["below", 15_551_999], ["at", 15_552_000]] as const) {
      const scanId = randomUUID();
      const targetUrl = `${origin}/${variant}`;
      const finalUrl = `${targetUrl}-document`;
      const artifactRoot = path.join(root, "artifacts", variant);
      const payload = parseLocalV2DagLambdaDispatchPayload({ artifactOnly: true, awsRegion: "us-west-1", callbackCorrelationId: scanId,
        contractVersion: LOCAL_V2_DAG_LAMBDA_DISPATCH_CONTRACT_VERSION, hostname: "127.0.0.1", processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
        productionFindingIntegration: false, profile: "standard", functionName: "wsec-hdr-fixture", scannerRuntime: "certscore-v2-dag-parallel-path",
        strongEvidenceMode: "webmd", resourceInventoryCrawl: false, resourceInventoryDiscovery: false, orchestrationMode: "sharded",
        resultHandoff: "sqs", resultPurpose: "synthetic_verification", resultQueueUrl: "local://wsec-hdr",
        scanId, targetEnvironment: "local", targetUrl, vpcMode: "none" });
      const lanes: string[] = [];
      const lambdaClient = { async send(command: InvokeCommand) {
        const worker = parseLocalV2DagLambdaDispatchPayload(JSON.parse(Buffer.from(command.input.Payload as Uint8Array).toString()));
        assert.ok(worker.workerLane);
        lanes.push(worker.workerLane);
        const artifacts = await runLocalV2DagLambdaArtifactChain(worker, { artifactRoot: path.join(artifactRoot, "lanes", worker.workerLane),
          physicalInvocationId: `fixture-${worker.workerLane}`, s3Client: s3, localPolicyNanoAssistProvider: localPolicyProvider });
        const result = { ...buildLocalV2DagLambdaResultMessage({ ...artifacts, payload: worker, completedAt: new Date(), status: "completed" }), workerLane: worker.workerLane };
        const bytes = Buffer.from(JSON.stringify(result));
        return { $metadata: {}, StatusCode: 200, Payload: Object.assign(bytes, { transformToString: () => bytes.toString() }) };
      } };
      const artifacts = await runLocalV2DagLambdaShardedArtifactChain(payload, { artifactRoot, s3Client: s3, s3GetClient: s3,
        lambdaClient, workspaceRoot: process.cwd() });
      assert.deepEqual(lanes.sort(), ["consent_proof", "policy_evidence", "runtime_evidence"]);
      const result = buildLocalV2DagLambdaResultMessage({ ...artifacts, payload, completedAt: new Date(), status: "completed" });
      const pointer = new URL(result.artifactPointers!.scanArtifactUri!);
      assert.equal(pointer.hostname, bucket);
      const retainedPath = path.join(root, "objects", bucket, pointer.pathname);
      const bytes = await readFile(retainedPath);
      assert.deepEqual(bytes, await readFile(path.join(artifactRoot, "CanonicalEvidenceBundle.json")));
      assert.equal(bytes.length, result.artifactMetadata!.scanArtifactUri!.sizeBytes);
      assert.equal(createHash("sha256").update(bytes).digest("hex"), result.artifactMetadata!.scanArtifactUri!.sha256);
      const bundle = canonicalEvidenceBundleSchema.parse(parseCanonicalEvidenceArtifact(bytes));
      const snapshot = bundle.runtimeMetadataSnapshots?.[0];
      assert.ok(snapshot);
      assert.equal(snapshot.url, finalUrl);
      assert.equal(boundRuntimeDocumentStatus(snapshot), 200);
      const response = snapshot.runtimeDocumentCapture?.response;
      assert.equal(response?.route, "committed");
      assert.equal(response?.requestUrlSha256, createHash("sha256").update(finalUrl).digest("hex"));
      const { securityHeaders: _newEvidence, ...historicalResponse } = response;
      const historical = canonicalEvidenceBundleSchema.parse({ ...bundle, runtimeMetadataSnapshots: [{
        ...snapshot, runtimeDocumentCapture: { ...snapshot.runtimeDocumentCapture, response: historicalResponse },
      }] });
      assert.equal(historical.runtimeMetadataSnapshots?.[0]?.runtimeDocumentCapture?.response?.securityHeaders, undefined);
      const evidence = response?.securityHeaders;
      assert.equal(evidence?.status, "captured");
      assert.deepEqual(evidence.strictTransportSecurity, { state: "parsed", fieldCount: 2, facts: { maxAgeSeconds, transport: "http" } });
      assert.ok(bundle.networkResponseEvents.some(event => event.status === 302 && event.responseUrl === targetUrl));
      assert.ok(bundle.networkResponseEvents.some(event => event.responseUrl === `${origin}/fixture-image`));
      assert.ok(bundle.networkResponseEvents.some(event => event.responseUrl === `${origin}/fixture-frame`));
      assert.equal(bundle.domSnapshots.some(row => row.runtimeDocumentCapture?.response?.securityHeaders), false);
      if (variant === "below") {
        assert.equal(evidence.contentSecurityPolicy.state, "absent");
        assert.equal(evidence.contentSecurityPolicyReportOnly.state, "parsed");
        assert.equal(evidence.contentSecurityPolicyReportOnly.facts.effectiveActiveContentHostScope.script, "http_and_https");
        assert.deepEqual(evidence.referrerPolicy, { state: "parsed", fieldCount: 2, facts: { effectivePolicy: "strict-origin" } });
        assert.equal(evidence.xContentTypeOptions.state, "invalid");
        assert.deepEqual(evidence.xFrameOptions, { state: "parsed", fieldCount: 1, facts: { effectiveValue: "sameorigin" } });
        assert.deepEqual(evidence.server, { state: "parsed", fieldCount: 1, facts: { versionDeclaration: "unresolved_format" } });
        assert.equal(evidence.xPoweredBy.state, "empty");
      } else {
        assert.equal(evidence.contentSecurityPolicyReportOnly.state, "absent");
        assert.equal(evidence.contentSecurityPolicy.state, "parsed");
        assert.deepEqual(evidence.contentSecurityPolicy.facts.effectiveActiveContentHostScope,
          { script: "restricted", worker: "restricted", object: "restricted", frame: "restricted", style: "restricted" });
        assert.deepEqual(evidence.contentSecurityPolicy.facts.policies[1]?.frameAncestors,
          { sources: ["'self'", "https://partner.example.test"], unrepresentedSources: false });
        assert.deepEqual(evidence.xContentTypeOptions, { state: "parsed", fieldCount: 1, facts: { effectiveValue: "nosniff" } });
        assert.deepEqual(evidence.xFrameOptions, { state: "parsed", fieldCount: 1, facts: { effectiveValue: "deny" } });
        assert.deepEqual(evidence.server, { state: "parsed", fieldCount: 1, facts: { versionDeclaration: "specific" } });
        assert.deepEqual(evidence.xPoweredBy, { state: "parsed", fieldCount: 1, facts: { versionDeclaration: "no_version_token" } });
      }
      assert.doesNotMatch(JSON.stringify(evidence), /private-report-url|private-banner-text|Sidecar|99\.1/);
      console.info("WSEC_HDR_FIXTURE " + JSON.stringify({ variant, scanId, retainedPath, sha256: result.artifactMetadata!.scanArtifactUri!.sha256 }));
    }
    assert.ok(requests.includes("/fixture-image") && requests.includes("/fixture-frame"));
  } finally {
    applyEnv(previous);
    server.closeAllConnections();
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
    if (process.env.CERTSCORE_KEEP_WSEC_FIXTURE !== "1") await rm(root, { recursive: true, force: true });
  }
});
