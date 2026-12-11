import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "node:net";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { signCertScoreAccessToken } from "@certscore/mcp-auth";
import shared from "@website-signal-risk-scanner/shared";
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";

async function unusedPort() {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForHealth(url: string, child: ChildProcess) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`MCP HTTP test server exited with ${child.exitCode}.`);
    }
    try {
      const response = await fetch(`${url}/healthz`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Timed out waiting for MCP HTTP test server.");
}

function assertPublicSecurityHeaders(response: Response) {
  assert.equal(response.headers.get("strict-transport-security"), "max-age=31536000");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
}

type McpRequestObservation = Record<string, unknown> & {
  event: "mcp_http.request_observed";
};

function mcpRequestObservations(diagnostics: string) {
  const observations: McpRequestObservation[] = [];
  for (const line of diagnostics.split(/\r?\n/)) {
    try {
      const value = JSON.parse(line) as Record<string, unknown>;
      if (value.event === "mcp_http.request_observed") {
        observations.push(value as McpRequestObservation);
      }
    } catch {}
  }
  return observations;
}

async function waitForMcpObservation(
  diagnostics: () => string,
  predicate: (event: McpRequestObservation) => boolean
) {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const event = mcpRequestObservations(diagnostics()).find(predicate);
    if (event) return event;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for MCP request observation.\n${diagnostics()}`);
}

test("expired Light sessions retain the existing invalid-session behavior", async () => {
  const port = await unusedPort();
  const origin = `http://127.0.0.1:${port}`;
  const requesterIp = "198.51.100.70";
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: new URL("..", import.meta.url),
    env: {
      ...process.env,
      PORT: String(port),
      CERTSCORE_BASE_URL: "https://certscore.ai",
      CERTSCORE_OAUTH_JWT_SECRET: "mcp-expired-session-test-secret",
      MCP_PUBLIC_URL: origin,
      OAUTH_ISSUER: "https://certscore.ai",
      SESSION_TTL_SECONDS: "1"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let diagnostics = "";
  child.stdout?.on("data", (chunk) => { diagnostics += String(chunk); });
  child.stderr?.on("data", (chunk) => { diagnostics += String(chunk); });

  try {
    await waitForHealth(origin, child);
    const initialized = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "x-forwarded-for": requesterIp
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "certscore-expired-session-test", version: "0.1.0" }
        }
      })
    });
    assert.equal(initialized.status, 200);
    const sessionId = initialized.headers.get("mcp-session-id");
    assert.ok(sessionId);
    await initialized.text();
    await new Promise((resolve) => setTimeout(resolve, 1_100));

    const expired = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-protocol-version": "2025-11-25",
        "mcp-session-id": sessionId,
        "x-forwarded-for": "198.51.100.71"
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
    });
    assert.equal(expired.status, 404);
    assert.deepEqual(await expired.json(), {
      error: "invalid_session",
      error_description: "MCP session is missing or expired."
    });
    const observation = await waitForMcpObservation(
      () => diagnostics,
      (event) => event.surface === "mcp_light" && event.reasonCode === "invalid_session_unknown"
    );
    assert.equal(observation.sessionFound, false);
    assert.equal(diagnostics.includes(sessionId), false);
    assert.equal(diagnostics.includes(requesterIp), false);
  } finally {
    child.kill("SIGTERM");
    await new Promise<void>((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", () => resolve());
      setTimeout(() => {
        child.kill("SIGKILL");
        resolve();
      }, 3_000).unref();
    });
  }
});

test("Streamable HTTP runtime initializes, lists tools, enforces auth, CORS, and sessions", async () => {
  const port = await unusedPort();
  const apiPort = await unusedPort();
  const origin = `http://127.0.0.1:${port}`;
  const apiOrigin = `http://127.0.0.1:${apiPort}`;
  const secret = "mcp-http-integration-secret-long-enough";
  const microsoftTenantId = "11111111-1111-4111-8111-111111111111";
  const microsoftAudience = "22222222-2222-4222-8222-222222222222";
  const microsoftClientId = "33333333-3333-4333-8333-333333333333";
  const wrongMicrosoftClientId = "44444444-4444-4444-8444-444444444444";
  const microsoftIssuer = `https://login.microsoftonline.com/${microsoftTenantId}/v2.0`;
  const microsoftKid = "microsoft-http-integration-key";
  const { privateKey: microsoftPrivateKey, publicKey: microsoftPublicKey } = await generateKeyPair("RS256");
  const microsoftPublicJwk = await exportJWK(microsoftPublicKey);
  const signMicrosoftToken = async (overrides: JWTPayload = {}) => new SignJWT({
    azp: microsoftClientId,
    roles: ["Mcp.Access"],
    tid: microsoftTenantId,
    ver: "2.0",
    ...overrides
  })
    .setProtectedHeader({ alg: "RS256", kid: microsoftKid, typ: "JWT" })
    .setAudience(typeof overrides.aud === "string" ? overrides.aud : microsoftAudience)
    .setIssuer(typeof overrides.iss === "string" ? overrides.iss : microsoftIssuer)
    .setIssuedAt()
    .setNotBefore(Math.floor(Date.now() / 1000) - 5)
    .setExpirationTime(typeof overrides.exp === "number" ? overrides.exp : Math.floor(Date.now() / 1000) + 300)
    .sign(microsoftPrivateKey);
  let forwardedClientIp: string | undefined;
  let apiAuthorization: string | undefined;
  let anonymousSurface: string | undefined;
  let anonymousRequesterIp: string | undefined;
  let anonymousRequesterProof: string | undefined;
  let anonymousRequesterSession: string | undefined;
  let authenticatedInternalOperation: string | undefined;
  let authenticatedInternalProof: string | undefined;
  let authenticatedInternalTimestamp: string | undefined;
  let scanCreateRequestCount = 0;
  let upstreamProjectionRequests = 0;
  const anonymousSessionCreates = new Map<string, number>();
  const apiServer = createHttpServer(async (request, response) => {
    const requestUrl = new URL(request.url ?? "/", apiOrigin);
    if (request.method === "GET" && requestUrl.pathname.startsWith("/api/v2/scans/")) upstreamProjectionRequests++;
    if (request.method === "GET" && requestUrl.pathname === "/api/v2/scans/00000000-0000-4000-8000-000000000124/report-evidence") {
      const second = requestUrl.searchParams.has("cursor");
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ type: "certscore_report_evidence_page", version: 1, scanId: "00000000-0000-4000-8000-000000000124", snapshot: "a".repeat(64), reportUrl: "https://certscore.ai/scan/00000000-0000-4000-8000-000000000124", entries: [{ path: second ? "/coverage" : "/findings", value: second ? "limited" : [] }], pagination: { offset: second ? 1 : 0, returned: 1, total: 2, complete: second, nextCursor: second ? null : `v1.${"a".repeat(64)}.1` }, coverage: { scope: "public_report_projection", exportTruncated: false, observationCompleteness: "see_report_coverage", exclusions: [] }, reconstruction: "JSON Pointer entries" }));
      return;
    }
    if (request.method === "GET" && request.url === "/microsoft-jwks") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ keys: [{ ...microsoftPublicJwk, alg: "RS256", kid: microsoftKid, use: "sig" }] }));
      return;
    }
    if (request.method === "POST" && request.url === "/api/v2/scans") {
      scanCreateRequestCount += 1;
      forwardedClientIp = request.headers["x-forwarded-for"]?.toString();
      apiAuthorization = request.headers.authorization;
      anonymousSurface = request.headers["x-certscore-anonymous-surface"]?.toString();
      anonymousRequesterIp = request.headers["x-certscore-anonymous-requester-ip"]?.toString();
      anonymousRequesterProof = request.headers["x-certscore-anonymous-requester-proof"]?.toString();
      anonymousRequesterSession = request.headers["x-certscore-anonymous-requester-session"]?.toString();
      let requestBody = "";
      for await (const chunk of request) requestBody += String(chunk);
      const requestedUrl = JSON.parse(requestBody).url as string;
      if (requestedUrl === "https://shared-pool.test/") {
        response.writeHead(429, { "content-type": "application/json", "Retry-After": "120" });
        response.end(JSON.stringify({ error: { code: "rate_limited", message: shared.MCP_SHARED_POOL_FREE_AUTHENTICATION_MESSAGE,
          retryable: true, retryAfterSeconds: 120,
          creationRateLimit: { kind: "new_scan", scope: "surface", windowId: "daily", limit: 200, used: 200, remaining: 0, windowSeconds: null } },
          upgradeMessage: shared.MCP_SHARED_POOL_FREE_AUTHENTICATION_MESSAGE }));
        return;
      }
      const count = anonymousSessionCreates.get(anonymousRequesterSession ?? "") ?? 0;
      anonymousSessionCreates.set(anonymousRequesterSession ?? "", count + 1);
      response.writeHead(202, { "content-type": "application/json" });
      response.end(JSON.stringify({
        type: "certscore_scan_job",
        jobId: "anonymous-mcp-job",
        scanId: requestedUrl === "https://conversation-one.test/" ? "00000000-0000-4000-8000-000000000125"
          : requestedUrl === "https://conversation-two.test/" ? "00000000-0000-4000-8000-000000000126"
          : requestedUrl === "https://conversation-three.test/" ? "00000000-0000-4000-8000-000000000127"
          : "00000000-0000-4000-8000-000000000123",
        domain: "example.com",
        status: "queued",
        executionMode: "new_scan", reused: false, quotaConsumed: true,
        upgradeMessage: anonymousSurface === "mcp_light" ? shared.freeMcpAuthenticationOffer({ sessionNewScans: count + 1 }) : null
      }));
      return;
    }
    if (request.method === "GET" && requestUrl.pathname === "/api/v2/scans/00000000-0000-4000-8000-000000000123") {
      if (request.headers.authorization) {
        authenticatedInternalOperation = request.headers["x-certscore-mcp-internal-operation"]?.toString();
        authenticatedInternalProof = request.headers["x-certscore-mcp-internal-proof"]?.toString();
        authenticatedInternalTimestamp = request.headers["x-certscore-mcp-internal-timestamp"]?.toString();
      }
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        type: "certscore_scan",
        scanId: "00000000-0000-4000-8000-000000000123",
        domain: "caltech.edu",
        url: "https://caltech.edu/",
        status: "completed",
        score: 46,
        scanFrom: "eu_ie",
        createdAt: "2026-08-15T03:39:14.064Z",
        startedAt: "2026-08-15T03:39:14.064Z",
        completedAt: "2026-08-15T03:39:36.015Z",
        coverage: { status: "partial" }
      }));
      return;
    }
    if (request.method === "GET" && requestUrl.pathname === "/api/v1/pulse" && requestUrl.searchParams.get("scanId")) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        type: "certscore_pulse_summary",
        scanId: "00000000-0000-4000-8000-000000000123",
        domain: "caltech.edu",
        summary: { score: 46 },
        findings: [],
        topFindings: [],
        transportSecurity: {
          status: "available",
          evidenceRetained: true,
          observationCounts: {
            total: 1,
            observedPositive: 1,
            concernOrReview: 0,
            notObserved: 0,
            unavailable: 0
          },
          observations: [{
            id: "transport_security_tls_certificate",
            label: "Valid SSL/TLS certificate",
            status: "Observed",
            assessmentStatus: "checked",
            evidenceState: "observed",
            summary: "The strict TLS probe verified the HTTPS origin certificate.",
            evidenceRefs: ["ref_transport_security"]
          }],
          limitations: ["Do not infer transport properties that are not explicitly returned."]
        },
        coverage: { limitations: ["Automated public-web scan only."] },
        disclaimer: "Automated public-web observations for human and agentic review."
      }));
      return;
    }
    if (request.method === "GET" && requestUrl.pathname.endsWith("/findings")) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        type: "certscore_finding_list",
        scanId: "00000000-0000-4000-8000-000000000123",
        findings: [{
          type: "certscore_finding",
          id: "consent_reject_not_observed",
          scanId: "00000000-0000-4000-8000-000000000123",
          label: "First-layer reject control not observed",
          criticality: "high",
          confidence: "good",
          plainEnglish: "The canonical consent assessment did not establish a same-layer reject control.",
          evidence: { basis: "public_report_projection", summary: "Retained first-layer controls were assessed.", exampleCount: 1, examplesShown: 1, hasTimingAnchor: false, hasVendorAnchor: true },
          reviewLenses: ["GDPR / ePrivacy"],
          disclaimer: "Automated public-web observations for human and agentic review."
        }]
      }));
      return;
    }
    if (request.method === "GET" && requestUrl.pathname.endsWith("/pre-consent-cookies-trackers")) {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        type: "certscore_pre_consent_cookies_trackers",
        scanId: "00000000-0000-4000-8000-000000000123",
        domain: "caltech.edu",
        summary: { rowCount: 1, trackerCount: 1, cookieCount: 1, requestCount: 1 },
        rows: [{
          id: "tracker:google-analytics",
          kind: "tracker",
          name: "Google Analytics",
          vendor: "Google",
          purpose: "Audience measurement",
          category: "Analytics",
          confidence: "high",
          party: "third_party",
          priority: "high",
          domains: ["google-analytics.com"],
          cookieDetails: [{ name: "_ga", domain: ".caltech.edu" }],
          firstObservedAtMs: 928,
          phase: "pre_consent",
          observedBeforeConsent: true,
          evidenceBasis: "public_report_projection"
        }]
      }));
      return;
    }
    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: "not_found" }));
  });
  await new Promise<void>((resolve, reject) => {
    apiServer.once("error", reject);
    apiServer.listen(apiPort, "127.0.0.1", resolve);
  });
  const child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: new URL("..", import.meta.url),
    env: {
      ...process.env,
      PORT: String(port),
      CERTSCORE_BASE_URL: apiOrigin,
      CERTSCORE_OAUTH_JWT_SECRET: secret,
      MCP_PUBLIC_URL: origin,
      OAUTH_ISSUER: "https://certscore.ai",
      CORS_ALLOWED_ORIGINS: "https://allowed.example",
      NODE_ENV: "test",
      CERTSCORE_MICROSOFT_MCP_ENABLED: "1",
      CERTSCORE_MICROSOFT_TENANT_ID: microsoftTenantId,
      CERTSCORE_MICROSOFT_RESOURCE_AUDIENCE: microsoftAudience,
      CERTSCORE_MICROSOFT_ALLOWED_CLIENT_ID: microsoftClientId,
      CERTSCORE_MICROSOFT_REQUIRED_ROLE: "Mcp.Access",
      CERTSCORE_MICROSOFT_DELEGATED_ENABLED: "1",
      CERTSCORE_MICROSOFT_DELEGATED_CLIENT_ID: "55555555-5555-4555-8555-555555555555",
      CERTSCORE_MICROSOFT_DELEGATED_SCOPE: "Mcp.Invoke",
      CERTSCORE_MICROSOFT_JWKS_URL: `${apiOrigin}/microsoft-jwks`
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let diagnostics = "";
  child.stdout?.on("data", (chunk) => { diagnostics += String(chunk); });
  child.stderr?.on("data", (chunk) => { diagnostics += String(chunk); });

  try {
    await waitForHealth(origin, child);
    const challenge = await fetch(`${origin}/.well-known/openai-apps-challenge`);
    assert.equal(challenge.status, 200);
    assertPublicSecurityHeaders(challenge);
    assert.match(challenge.headers.get("content-type") ?? "", /^text\/plain(?:;|$)/i);
    assert.equal(await challenge.text(), "RVujVoFeQNvwzz4Upt8IPh_f2Xm3qf2Uqa_-tr3VTeQ");
    assert.equal(challenge.headers.get("mcp-session-id"), null);
    assert.equal(challenge.headers.get("www-authenticate"), null);

    const healthResponse = await fetch(`${origin}/healthz`);
    assertPublicSecurityHeaders(healthResponse);
    const health = await healthResponse.json();
    assert.equal(health.anonymousEndpoint, `${origin}/mcp/anonymous`);
    assert.equal(health.lightEndpoint, `${origin}/mcp/light`);
    assert.equal(health.microsoftEndpoint, `${origin}/mcp/microsoft`);
    const rootMetadata = await fetch(`${origin}/.well-known/oauth-protected-resource`);
    assert.equal(rootMetadata.status, 404);
    assertPublicSecurityHeaders(rootMetadata);
    const preflight = await fetch(`${origin}/mcp/light`, {
      method: "OPTIONS",
      headers: { origin: "https://allowed.example" }
    });
    assert.equal(preflight.status, 204);
    assertPublicSecurityHeaders(preflight);
    const pathMetadata = await fetch(`${origin}/.well-known/oauth-protected-resource/mcp`).then((response) => response.json());
    assert.deepEqual(pathMetadata.authorization_servers, ["https://certscore.ai"]);
    assert.equal(pathMetadata.resource, `${origin}/mcp`);
    const lightMetadata = await fetch(`${origin}/.well-known/oauth-protected-resource/mcp/light`);
    assert.equal(lightMetadata.status, 404);
    assert.equal(lightMetadata.headers.get("www-authenticate"), null);

    const microsoftRejectedBody = JSON.stringify({
      jsonrpc: "2.0",
      id: 9000,
      method: "tools/call",
      params: { name: "certscore_scan_site", arguments: { url: "https://example.com", waitForCompletion: false } }
    });
    const rejectedMicrosoftRequests: Array<[string, Record<string, string>, number]> = [
      ["missing token", {}, 401],
      ["invalid scheme", { authorization: "Basic not-a-bearer" }, 401],
      ["malformed JWT", { authorization: "Bearer sensitive-malformed-jwt-marker" }, 401],
      ["wrong issuer", { authorization: `Bearer ${await signMicrosoftToken({ iss: `https://login.microsoftonline.com/${wrongMicrosoftClientId}/v2.0` })}` }, 401],
      ["wrong tenant", { authorization: `Bearer ${await signMicrosoftToken({ tid: wrongMicrosoftClientId })}` }, 401],
      ["wrong audience", { authorization: `Bearer ${await signMicrosoftToken({ aud: wrongMicrosoftClientId })}` }, 401],
      ["expired", { authorization: `Bearer ${await signMicrosoftToken({ exp: Math.floor(Date.now() / 1000) - 60 })}` }, 401],
      ["missing role", { authorization: `Bearer ${await signMicrosoftToken({ roles: [] })}` }, 403],
      ["wrong client", { authorization: `Bearer ${await signMicrosoftToken({ azp: wrongMicrosoftClientId })}` }, 401]
    ];
    for (const [name, headers, expectedStatus] of rejectedMicrosoftRequests) {
      const response = await fetch(`${origin}/mcp/microsoft`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json", "x-forwarded-for": "198.51.100.80" },
        body: microsoftRejectedBody
      });
      assert.equal(response.status, expectedStatus, name);
      await response.text();
    }
    assert.equal(scanCreateRequestCount, 0, "rejected Microsoft requests must not reach scan creation or consume scan quota");

    const microsoftToken = await signMicrosoftToken();
    const microsoftTransport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/microsoft`), {
      requestInit: { headers: { authorization: `Bearer ${microsoftToken}`, "x-forwarded-for": "198.51.100.81" } }
    });
    const microsoftClient = new Client({ name: "certscore-microsoft-http-integration", version: "0.1.0" });
    await microsoftClient.connect(microsoftTransport);
    const microsoftTools = await microsoftClient.listTools();
    assert.equal(microsoftTools.tools.length, 4);
    assert.deepEqual(microsoftTools.tools.map((tool) => tool.name).sort(), ["certscore_get_report_evidence_page", "certscore_get_scan_bundle", "certscore_get_scan_status", "certscore_scan_site"]);
    const microsoftCreated = await microsoftClient.callTool({
      name: "certscore_scan_site",
      arguments: { url: "https://example.com", waitForCompletion: false }
    });
    assert.equal(microsoftCreated.isError, undefined);
    assert.match(JSON.stringify(microsoftCreated), /anonymous-mcp-job/);
    assert.equal(scanCreateRequestCount, 1);
    assert.equal(anonymousSurface, "mcp_light");
    assert.match(anonymousRequesterSession ?? "", /^[A-Za-z0-9_-]{16,128}$/);
    assert.equal(anonymousRequesterIp, "198.51.100.81");
    assert.equal(apiAuthorization, undefined, "the Entra bearer token must not be forwarded as a CertScore API credential");
    await microsoftClient.close();

    const delegatedClaims = {
      azp: "55555555-5555-4555-8555-555555555555",
      oid: "66666666-6666-4666-8666-666666666666",
      scp: "Mcp.Invoke",
      roles: undefined
    };
    const delegatedToken = await signMicrosoftToken(delegatedClaims);
    const delegatedTransport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/microsoft`), {
      requestInit: { headers: { authorization: `Bearer ${delegatedToken}`, "x-forwarded-for": "198.51.100.82" } }
    });
    const delegatedClient = new Client({ name: "delegated-pilot", version: "0.1.0" });
    await delegatedClient.connect(delegatedTransport);
    assert.deepEqual((await delegatedClient.listTools()).tools.map(tool => tool.name).sort(), microsoftTools.tools.map(tool => tool.name).sort());
    const refreshToken = await signMicrosoftToken({ ...delegatedClaims, exp: Math.floor(Date.now() / 1000) + 600 });
    for (const [name, bearer, expected] of [
      ["same user refreshed token", refreshToken, 200],
      ["different user", await signMicrosoftToken({ ...delegatedClaims, oid: wrongMicrosoftClientId }), 401],
      ["application cannot reuse user session", microsoftToken, 401],
      ["scope lost", await signMicrosoftToken({ ...delegatedClaims, scp: "Other.Scope" }), 403],
      ["expired user token", await signMicrosoftToken({ ...delegatedClaims, exp: Math.floor(Date.now() / 1000) - 60 }), 401]
    ] as const) {
      const result = await fetch(`${origin}/mcp/microsoft`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${bearer}`,
          "mcp-session-id": delegatedTransport.sessionId!,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "x-forwarded-for": "198.51.100.82"
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 9010, method: "tools/list" })
      });
      assert.equal(result.status, expected, name);
      await result.text();
    }
    const delegatedScan = await delegatedClient.callTool({ name: "certscore_scan_site", arguments: { url: "https://example.com", waitForCompletion: false } });
    assert.equal(delegatedScan.isError, undefined);
    assert.equal(apiAuthorization, undefined, "delegated Entra credentials never enter private workspace APIs");
    assert.equal(anonymousSurface, "mcp_light");
    assert.equal(anonymousRequesterIp, "198.51.100.82");
    await delegatedClient.close();
    assert.equal(diagnostics.includes(delegatedToken), false);
    assert.equal(diagnostics.includes(refreshToken), false);
    assert.equal(diagnostics.includes(delegatedClaims.oid), false);

    assert.equal(diagnostics.includes(microsoftToken), false);
    assert.equal(diagnostics.includes("sensitive-malformed-jwt-marker"), false);
    assert.equal(diagnostics.includes(wrongMicrosoftClientId), false);

    const unauthenticated = await fetch(`${origin}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })
    });
    assert.equal(unauthenticated.status, 401);
    assert.match(unauthenticated.headers.get("x-request-id") ?? "", /^[a-f0-9-]{36}$/);
    assert.match(unauthenticated.headers.get("www-authenticate") ?? "", /oauth-protected-resource\/mcp/);

    const token = signCertScoreAccessToken({
      audience: origin,
      clientId: "integration_client",
      issuer: "https://certscore.ai",
      jwtSecret: secret,
      organizationId: null,
      scopes: ["scan:read", "mcp"],
      subject: "integration_user",
      userId: "integration_user"
    });
    const forbiddenOrigin = await fetch(`${origin}/mcp`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        origin: "https://forbidden.example"
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })
    });
    assert.equal(forbiddenOrigin.status, 403);

    const transport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${token}` } }
    });
    const client = new Client({ name: "certscore-http-integration", version: "0.1.0" });
    await client.connect(transport);
    const tools = await client.listTools();
    assert.ok(tools.tools.some((tool) => tool.name === "certscore_get_scan"));
    assert.ok(tools.tools.some((tool) => tool.name === "certscore_scan_site"));
    const authenticatedBundle = await client.callTool({
      name: "certscore_get_scan_bundle",
      arguments: { scanId: "00000000-0000-4000-8000-000000000123", detail: "evidence" }
    });
    assert.equal(authenticatedBundle.isError, undefined, JSON.stringify(authenticatedBundle));
    const authenticatedContent = (authenticatedBundle as { content?: Array<{ type: string; text?: string }> }).content ?? [];
    const authenticatedText = authenticatedContent[0]?.type === "text" ? authenticatedContent[0].text ?? "" : "";
    assert.match(authenticatedText, /First-layer reject control not observed/);
    assert.match(authenticatedText, /Google Analytics/);
    assert.match(authenticatedText, /cookies=_ga/);
    assert.match(authenticatedText, /Transport security: status=available/);
    assert.match(authenticatedText, /Valid SSL\/TLS certificate; status=Observed/);
    assert.equal(authenticatedInternalOperation, "scan_bundle");
    assert.match(authenticatedInternalTimestamp ?? "", /^\d+$/);
    assert.match(authenticatedInternalProof ?? "", /^[A-Za-z0-9_-]+$/);
    const authenticatedPage = await client.callTool({ name: "certscore_get_report_evidence_page", arguments: { scanId: "00000000-0000-4000-8000-000000000124" } });
    assert.equal(authenticatedPage.isError, undefined, JSON.stringify(authenticatedPage));
    assert.equal((authenticatedPage.structuredContent as any).pagination.complete, false);
    const authenticatedNextPage = await client.callTool({ name: "certscore_get_report_evidence_page", arguments: { scanId: "00000000-0000-4000-8000-000000000124", cursor: (authenticatedPage.structuredContent as any).pagination.nextCursor } });
    assert.equal(authenticatedNextPage.isError, undefined, JSON.stringify(authenticatedNextPage));
    assert.equal((authenticatedNextPage.structuredContent as any).pagination.complete, true);
    await client.close();

    const anonymousTransport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/anonymous`), {
      requestInit: { headers: {
        "cf-connecting-ip": "192.0.2.90",
        "x-forwarded-for": "192.0.2.91, 203.0.113.44",
        "x-real-ip": "192.0.2.92"
      } }
    });
    const anonymousClient = new Client({ name: "certscore-anonymous-http-integration", version: "0.1.0" });
    await anonymousClient.connect(anonymousTransport);
    const anonymousTools = await anonymousClient.listTools();
    assert.ok(anonymousTools.tools.some((tool) => tool.name === "certscore_scan_site"));
    const created = await anonymousClient.callTool({ name: "certscore_scan_site", arguments: { url: "https://example.com", waitForCompletion: false } });
    assert.equal(created.isError, undefined);
    assert.match(JSON.stringify(created), /anonymous-mcp-job/);
    assert.equal(forwardedClientIp, "203.0.113.44");
    assert.equal(anonymousRequesterIp, "203.0.113.44");
    assert.match(anonymousRequesterProof ?? "", /^[A-Za-z0-9_-]+$/);
    assert.equal(anonymousSurface, "mcp_anonymous");
    assert.equal(apiAuthorization, undefined);
    await anonymousClient.close();
    const anonymousInitializeObservation = await waitForMcpObservation(
      () => diagnostics,
      (event) => event.surface === "mcp_anonymous" && event.jsonRpcMethod === "initialize"
    );
    assert.equal(anonymousInitializeObservation.route, "/mcp/anonymous");
    assert.equal(anonymousInitializeObservation.finalHttpStatus, 200);

    const observedRequesterIp = "198.51.100.60";
    const changedRequesterIp = "198.51.100.61";
    const secondChangedRequesterIp = "198.51.100.62";
    const getRequesterIp = "198.51.100.63";
    const toolRequesterIp = "198.51.100.64";
    const readRequesterIp = "198.51.100.65";
    const independentReadRequesterIp = "198.51.100.66";
    const observedProtocolVersion = "2025-11-25";
    const observedInitialize = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "x-forwarded-for": observedRequesterIp
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7001,
        method: "initialize",
        params: {
          protocolVersion: observedProtocolVersion,
          capabilities: {},
          clientInfo: { name: "certscore-observability-test", version: "0.1.0" }
        }
      })
    });
    assert.equal(observedInitialize.status, 200);
    assertPublicSecurityHeaders(observedInitialize);
    assert.match(observedInitialize.headers.get("content-type") ?? "", /^text\/event-stream/);
    const observedSessionId = observedInitialize.headers.get("mcp-session-id");
    assert.ok(observedSessionId);
    await observedInitialize.text();

    const observedInitialized = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": observedSessionId,
        "x-forwarded-for": changedRequesterIp
      },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })
    });
    assert.equal(observedInitialized.status, 202);
    assert.equal(await observedInitialized.text(), "");

    const observedToolsList = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": observedSessionId,
        "x-forwarded-for": secondChangedRequesterIp
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 7002, method: "tools/list", params: {} })
    });
    assert.equal(observedToolsList.status, 200);
    assert.match(observedToolsList.headers.get("content-type") ?? "", /^text\/event-stream/);
    await observedToolsList.text();

    const observedGet = await fetch(`${origin}/mcp/light`, {
      method: "GET",
      headers: {
        accept: "text/event-stream",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": observedSessionId,
        "x-forwarded-for": getRequesterIp
      }
    });
    assert.equal(observedGet.status, 200);
    assert.match(observedGet.headers.get("content-type") ?? "", /^text\/event-stream/);
    await observedGet.body?.cancel();

    const currentRequesterScan = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": observedSessionId,
        "x-forwarded-for": toolRequesterIp
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7003,
        method: "tools/call",
        params: {
          name: "certscore_scan_site",
          arguments: { url: "https://example.com", waitForCompletion: false }
        }
      })
    });
    assert.equal(currentRequesterScan.status, 200);
    await currentRequesterScan.text();
    assert.equal(forwardedClientIp, toolRequesterIp);
    assert.equal(anonymousRequesterIp, toolRequesterIp);
    assert.equal(anonymousSurface, "mcp_light");

    for (let index = 0; index < 30; index += 1) {
      const currentRequesterRead: Response = await fetch(`${origin}/mcp/light`, {
        method: "POST",
        headers: {
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
          "mcp-protocol-version": observedProtocolVersion,
          "mcp-session-id": observedSessionId,
          "x-forwarded-for": readRequesterIp
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 7100 + index,
          method: "tools/call",
          params: {
            name: "certscore_get_scan_bundle",
            arguments: { scanId: "00000000-0000-4000-8000-000000000123" }
          }
        })
      });
      assert.equal(currentRequesterRead.status, 200);
      await currentRequesterRead.text();
    }
    const exhaustedCurrentRequesterRead = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": observedSessionId,
        "x-forwarded-for": readRequesterIp
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7130,
        method: "tools/call",
        params: {
          name: "certscore_get_scan_bundle",
          arguments: { scanId: "00000000-0000-4000-8000-000000000123" }
        }
      })
    });
    assert.equal(exhaustedCurrentRequesterRead.status, 429);
    await exhaustedCurrentRequesterRead.text();

    const independentCurrentRequesterRead = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": observedSessionId,
        "x-forwarded-for": independentReadRequesterIp
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7131,
        method: "tools/call",
        params: {
          name: "certscore_get_scan_bundle",
          arguments: { scanId: "00000000-0000-4000-8000-000000000123" }
        }
      })
    });
    assert.equal(independentCurrentRequesterRead.status, 200);
    await independentCurrentRequesterRead.text();

    const unknownLightSession = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-session-id": "unknown-light-session",
        "x-forwarded-for": changedRequesterIp
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 7132, method: "tools/list", params: {} })
    });
    assert.equal(unknownLightSession.status, 404);
    assert.deepEqual(await unknownLightSession.json(), {
      error: "invalid_session",
      error_description: "MCP session is missing or expired."
    });

    const missingLightSession = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": changedRequesterIp
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 7133, method: "tools/list", params: {} })
    });
    assert.equal(missingLightSession.status, 400);
    assert.deepEqual(await missingLightSession.json(), {
      error: "invalid_session",
      error_description: "MCP session is missing or expired."
    });

    const anonymousMismatchInitialize = await fetch(`${origin}/mcp/anonymous`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "x-forwarded-for": observedRequesterIp
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7200,
        method: "initialize",
        params: {
          protocolVersion: observedProtocolVersion,
          capabilities: {},
          clientInfo: { name: "certscore-mismatch-test", version: "0.1.0" }
        }
      })
    });
    assert.equal(anonymousMismatchInitialize.status, 200);
    const anonymousMismatchSessionId = anonymousMismatchInitialize.headers.get("mcp-session-id");
    assert.ok(anonymousMismatchSessionId);
    await anonymousMismatchInitialize.text();

    const anonymousMismatchedToolsList = await fetch(`${origin}/mcp/anonymous`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": observedProtocolVersion,
        "mcp-session-id": anonymousMismatchSessionId,
        "x-forwarded-for": changedRequesterIp
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 7201, method: "tools/list", params: {} })
    });
    assert.equal(anonymousMismatchedToolsList.status, 401);
    assert.deepEqual(await anonymousMismatchedToolsList.json(), {
      error: "session_requester_mismatch",
      error_description: "The MCP session belongs to a different anonymous requester."
    });

    const mismatchObservation = await waitForMcpObservation(
      () => diagnostics,
      (event) => event.surface === "mcp_anonymous" && event.reasonCode === "session_requester_mismatch"
    );
    const lightObservations = mcpRequestObservations(diagnostics).filter((event) => event.surface === "mcp_light");
    const initializeObservation = lightObservations.find((event) => event.jsonRpcMethod === "initialize");
    const initializedObservation = lightObservations.find((event) => event.jsonRpcMethod === "notifications/initialized");
    const toolsListObservation = lightObservations.find((event) => event.jsonRpcMethod === "tools/list" && event.finalHttpStatus === 200);
    const getObservation = lightObservations.find((event) => event.httpMethod === "GET" && event.finalHttpStatus === 200);
    const unknownSessionObservation = lightObservations.find((event) => event.reasonCode === "invalid_session_unknown");
    const missingSessionObservation = lightObservations.find((event) => event.reasonCode === "invalid_session_missing");
    assert.ok(initializeObservation);
    assert.ok(initializedObservation);
    assert.ok(toolsListObservation);
    assert.ok(getObservation);
    assert.ok(unknownSessionObservation);
    assert.ok(missingSessionObservation);
    assert.deepEqual({
      route: initializeObservation.route,
      surface: initializeObservation.surface,
      httpMethod: initializeObservation.httpMethod,
      finalHttpStatus: initializeObservation.finalHttpStatus,
      jsonRpcMethod: initializeObservation.jsonRpcMethod,
      requestedMcpProtocolVersion: initializeObservation.requestedMcpProtocolVersion,
      negotiatedMcpProtocolVersion: initializeObservation.negotiatedMcpProtocolVersion,
      sessionHeaderSupplied: initializeObservation.sessionHeaderSupplied,
      sessionFound: initializeObservation.sessionFound,
      requesterSessionIdentityMatched: initializeObservation.requesterSessionIdentityMatched,
      responseContentType: initializeObservation.responseContentType,
      reasonCode: initializeObservation.reasonCode
    }, {
      route: "/mcp/light",
      surface: "mcp_light",
      httpMethod: "POST",
      finalHttpStatus: 200,
      jsonRpcMethod: "initialize",
      requestedMcpProtocolVersion: observedProtocolVersion,
      negotiatedMcpProtocolVersion: observedProtocolVersion,
      sessionHeaderSupplied: false,
      sessionFound: false,
      requesterSessionIdentityMatched: true,
      responseContentType: "text/event-stream",
      reasonCode: null
    });
    assert.match(String(initializeObservation.timestamp), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    assert.equal(initializedObservation.finalHttpStatus, 202);
    assert.equal(initializedObservation.mcpProtocolVersionHeader, observedProtocolVersion);
    assert.equal(initializedObservation.sessionHeaderSupplied, true);
    assert.equal(initializedObservation.sessionFound, true);
    assert.equal(initializedObservation.requesterSessionIdentityMatched, false);
    assert.equal(initializedObservation.reasonCode, "session_requester_changed_allowed");
    assert.equal(toolsListObservation.finalHttpStatus, 200);
    assert.equal(toolsListObservation.mcpProtocolVersionHeader, observedProtocolVersion);
    assert.equal(toolsListObservation.requesterSessionIdentityMatched, false);
    assert.equal(toolsListObservation.responseContentType, "text/event-stream");
    assert.equal(toolsListObservation.reasonCode, "session_requester_changed_allowed");
    assert.equal(getObservation.requesterSessionIdentityMatched, false);
    assert.equal(getObservation.reasonCode, "session_requester_changed_allowed");
    assert.match(String(unknownSessionObservation.requestId), /^[a-f0-9-]{36}$/);
    assert.match(String(initializeObservation.requestId), /^[a-f0-9-]{36}$/);
    assert.notEqual(initializeObservation.requestId, unknownSessionObservation.requestId);
    assert.equal(unknownSessionObservation.finalHttpStatus, 404);
    assert.equal(missingSessionObservation.finalHttpStatus, 400);
    assert.equal(mismatchObservation.finalHttpStatus, 401);
    assert.equal(mismatchObservation.sessionHeaderSupplied, true);
    assert.equal(mismatchObservation.sessionFound, true);
    assert.equal(mismatchObservation.requesterSessionIdentityMatched, false);
    assert.equal(mismatchObservation.reasonCode, "session_requester_mismatch");
    assert.match(String(initializeObservation.requesterIdentityHash), /^[a-f0-9]{12}$/);
    assert.equal(initializeObservation.requesterIdentityHash, initializedObservation.sessionIdentityHash);
    assert.equal(initializeObservation.requesterIdentityHash, toolsListObservation.sessionIdentityHash);
    assert.equal(initializeObservation.requesterIdentityHash, getObservation.sessionIdentityHash);
    assert.notEqual(initializeObservation.requesterIdentityHash, initializedObservation.requesterIdentityHash);
    assert.notEqual(initializeObservation.requesterIdentityHash, toolsListObservation.requesterIdentityHash);
    assert.notEqual(initializeObservation.requesterIdentityHash, getObservation.requesterIdentityHash);
    assert.equal(initializeObservation.requesterIdentityHash, mismatchObservation.sessionIdentityHash);
    assert.notEqual(mismatchObservation.requesterIdentityHash, mismatchObservation.sessionIdentityHash);
    for (const event of lightObservations) {
      assert.equal("sessionId" in event, false);
      assert.equal("ip" in event, false);
      assert.equal("requestBody" in event, false);
      assert.equal("authorization" in event, false);
    }
    assert.equal(diagnostics.includes(observedSessionId), false);
    assert.equal(diagnostics.includes(observedRequesterIp), false);
    assert.equal(diagnostics.includes(changedRequesterIp), false);
    assert.equal(diagnostics.includes(secondChangedRequesterIp), false);
    assert.equal(diagnostics.includes(getRequesterIp), false);
    assert.equal(diagnostics.includes(toolRequesterIp), false);
    assert.equal(diagnostics.includes(readRequesterIp), false);
    assert.equal(diagnostics.includes(independentReadRequesterIp), false);

    const lightTransport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/light`), {
      requestInit: { headers: { "x-forwarded-for": "160.79.104.9" } }
    });
    const lightClient = new Client({ name: "certscore-light-http-integration", version: "0.1.0" });
    await lightClient.connect(lightTransport);
    const lightTools = await lightClient.listTools();
    const lightPage = await lightClient.callTool({ name: "certscore_get_report_evidence_page", arguments: { scanId: "00000000-0000-4000-8000-000000000124" } });
    assert.equal(lightPage.isError, undefined, JSON.stringify(lightPage));
    assert.equal((lightPage.structuredContent as any).pagination.complete, false);
    const lightNextPage = await lightClient.callTool({ name: "certscore_get_report_evidence_page", arguments: { scanId: "00000000-0000-4000-8000-000000000124", cursor: (lightPage.structuredContent as any).pagination.nextCursor } });
    assert.equal(lightNextPage.isError, undefined, JSON.stringify(lightNextPage));
    assert.equal((lightNextPage.structuredContent as any).pagination.complete, true);

    const parityProjection = (tool: (typeof microsoftTools.tools)[number]) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    });
    assert.deepEqual(microsoftTools.tools.map(parityProjection), lightTools.tools.map(parityProjection));
    assert.deepEqual(lightTools.tools.map((tool) => tool.name).sort(), ["certscore_get_report_evidence_page", "certscore_get_scan_bundle", "certscore_get_scan_status", "certscore_scan_site"]);
    const lightScanTool = lightTools.tools.find((tool) => tool.name === "certscore_scan_site");
    assert.match(lightScanTool?.description ?? "", /Creates a privacy scan or reuses an eligible recent completed scan/);
    assert.match(lightScanTool?.description ?? "", /preConsentPreview/);
    assert.match(lightScanTool?.description ?? "", /preliminary preConsentPreview is not final findings or totals/i);
    assert.match(lightScanTool?.description ?? "", /pre-consent storage, trackers/);
    assert.match(lightScanTool?.description ?? "", /consent and CMP signals/);
    assert.match(lightScanTool?.description ?? "", /transport security/);
    assert.match(lightScanTool?.description ?? "", /privacy-policy disclosures/);
    assert.match(lightScanTool?.description ?? "", /GDPR\/ePrivacy or CCPA\/CPRA review signals/);
    assert.match(lightScanTool?.description ?? "", /https:\/\/certscore\.ai\/developers\/mcp/);
    assert.equal(lightScanTool?.inputSchema.properties?.waitForCompletion, undefined);
    assert.equal(lightScanTool?.inputSchema.properties?.maxWaitSeconds, undefined);
    const freshnessSchema = lightScanTool?.inputSchema.properties?.freshness as { description?: string; enum?: string[] } | undefined;
    assert.deepEqual(freshnessSchema?.enum, ["latest", "refresh"]);
    assert.equal(
      freshnessSchema?.description,
      "Scan freshness policy. latest allows eligible recent completed-result reuse when available; refresh requests a new scan. Defaults to latest."
    );
    const scanFromSchema = lightScanTool?.inputSchema.properties?.scanFrom as { description?: string; enum?: string[] } | undefined;
    assert.deepEqual(scanFromSchema?.enum, ["eu_de", "eu_ie", "california", "gb_london", "au_sydney", "sg_singapore"]);
    assert.equal(
      scanFromSchema?.description,
      "Optional outbound location for a newly queued scan. Omit to use the service default."
    );
    assert.deepEqual(lightScanTool?.annotations, {
      title: "Scan site",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true
    });
    assert.deepEqual(lightTools.tools.find((tool) => tool.name === "certscore_get_scan_status")?.annotations, {
      title: "Get scan status",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    });
    assert.deepEqual(lightTools.tools.find((tool) => tool.name === "certscore_get_scan_bundle")?.annotations, {
      title: "Get scan bundle",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false
    });
    const lightBundleTool = lightTools.tools.find((tool) => tool.name === "certscore_get_scan_bundle");
    assert.match(lightBundleTool?.description ?? "", /Main answer for a completed or completed-limited scan/i);
    assert.match(lightBundleTool?.description ?? "", /Retained after-click facts remain distinct from registered decisions/i);
    assert.match(lightBundleTool?.description ?? "", /not legal advice, certification, or a compliance determination/i);
    for (const tool of lightTools.tools) {
      assert.match(tool.description ?? "", /observations|observation coverage/i);
    }
    const invalidLightScan = await lightClient.callTool({ name: "certscore_scan_site", arguments: {} });
    assert.equal(invalidLightScan.isError, true);
    assert.equal((invalidLightScan.structuredContent as { type?: string } | undefined)?.type, "certscore_tool_error");
    assert.equal(((invalidLightScan.structuredContent as { error?: { field?: string } } | undefined)?.error)?.field, "url");
    const lightCreated = await lightClient.callTool({ name: "certscore_scan_site", arguments: { url: "https://example.com", waitForCompletion: false } });
    assert.equal(lightCreated.isError, undefined);
    assert.equal(anonymousSurface, "mcp_light");
    assert.equal(anonymousRequesterIp, "160.79.104.9");
    assert.equal((lightCreated.structuredContent as Record<string, unknown>)?.upgradeMessage, null);
    const secondCreated = await lightClient.callTool({ name: "certscore_scan_site", arguments: { url: "https://example.com", freshness: "refresh" } });
    assert.equal(secondCreated.isError, undefined);
    assert.equal((secondCreated.structuredContent as Record<string, unknown>)?.upgradeMessage, shared.MCP_FREE_AUTHENTICATION_INTRO_MESSAGE);
    const secondCreatedText = (secondCreated as { content: Array<{ text: string }> }).content[0]!.text;
    assert.match(secondCreatedText, /Keep scanning free/);
    assert.match(secondCreatedText, /Finish the current scan workflow/);
    const conversationCreate = async (conversation: string, url: string, ip: string) => {
      const transport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/light`), {
        requestInit: { headers: { "x-forwarded-for": ip, "openai-conversation-id": conversation } }
      });
      const client = new Client({ name: "free-invitation-fixture", version: "0.1.0" });
      await client.connect(transport);
      try {
        const result = await client.callTool({ name: "certscore_scan_site", arguments: { url } });
        assert.equal(result.isError, undefined);
        return { result, admissionSession: anonymousRequesterSession };
      } finally { await client.close(); }
    };
    const firstConversation = await conversationCreate("private-repeat-conversation", "https://conversation-one.test/", "198.51.100.91");
    assert.equal((firstConversation.result.structuredContent as Record<string, unknown>).upgradeMessage, null);
    const repeatedConversation = await conversationCreate("private-repeat-conversation", "https://conversation-two.test/", "198.51.100.92");
    assert.equal((repeatedConversation.result.structuredContent as Record<string, unknown>).upgradeMessage, shared.MCP_FREE_AUTHENTICATION_INTRO_MESSAGE);
    assert.notEqual(firstConversation.admissionSession, repeatedConversation.admissionSession, "conversation hints must not merge quota/session identities");
    const differentConversation = await conversationCreate("private-different-conversation", "https://conversation-three.test/", "198.51.100.92");
    assert.equal((differentConversation.result.structuredContent as Record<string, unknown>).upgradeMessage, null, "sharing an IP must not merge invitation contexts");
    const poolLimited = await lightClient.callTool({ name: "certscore_scan_site", arguments: { url: "https://shared-pool.test/" } });
    assert.equal(poolLimited.isError, true);
    const poolPayload = JSON.parse((poolLimited as { content: Array<{ text: string }> }).content[0]!.text);
    assert.equal(poolPayload.error.retryAfterSeconds, 120);
    assert.equal(poolPayload.error.creationRateLimit.scope, "surface");
    assert.match(poolPayload.error.recommendedNextAction, /connect Hosted OAuth for a separate workspace allowance/);
    assert.match(poolPayload.error.recommendedNextAction, /Existing workspace limits still apply/);
    assert.equal(poolPayload.error.scanStarted, false);

    const completedBundle = await lightClient.callTool({
      name: "certscore_get_scan_bundle",
      arguments: { scanId: "00000000-0000-4000-8000-000000000123" }
    });
    assert.equal(completedBundle.isError, undefined, JSON.stringify(completedBundle));
    assert.equal((completedBundle.structuredContent as { scoreLabel?: string })?.scoreLabel, "CertScore score");
    assert.equal((completedBundle.structuredContent as { scanFrom?: string })?.scanFrom, "eu_ie");
    const bundleContent = (completedBundle as { content?: Array<{ type: string; text?: string }> }).content ?? [];
    const bundleText = bundleContent[0]?.type === "text" ? bundleContent[0].text ?? "" : "";
    assert.match(bundleText, /Full report: https:\/\/certscore\.ai\/scan\/00000000-0000-4000-8000-000000000123/);
    assert.match(bundleText, /scanFrom\/execution region=eu_ie/);
    assert.match(bundleText, /completedAt=2026-08-15T03:39:36\.015Z/);
    assert.match(bundleText, /First-layer reject control not observed/);
    assert.match(bundleText, /Google Analytics/);
    assert.match(bundleText, /cookies=_ga/);
    assert.match(bundleText, /not legal advice, certification, or a compliance determination/i);

    for (let index = 0; index < 29; index += 1) {
      const result = await lightClient.callTool({
        name: "certscore_get_scan_bundle",
        arguments: { scanId: "00000000-0000-4000-8000-000000000123" }
      });
      assert.equal(result.isError, undefined);
    }
    assert.ok(lightTransport.sessionId);
    const throttled = await fetch(`${origin}/mcp/light`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-session-id": lightTransport.sessionId,
        "x-forwarded-for": "160.79.104.9"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 9001,
        method: "tools/call",
        params: { name: "certscore_get_scan_bundle", arguments: { scanId: "00000000-0000-4000-8000-000000000123" } }
      })
    });
    assert.equal(throttled.status, 429);
    const retryAfter = Number(throttled.headers.get("retry-after"));
    assert.ok(retryAfter > 0 && retryAfter <= 600);
    const throttledBody = await throttled.json() as any;
    assert.equal(throttledBody.error.code, -32029);
    assert.equal(throttledBody.error.data.retryAfterSeconds, retryAfter);
    assert.equal(throttledBody.error.data.scope, "callerTarget");
    assert.match(throttledBody.error.message, new RegExp(`Retry after ${retryAfter} seconds`));
    assert.match(throttledBody.error.message, /120 terminal-read units per 10-minute rolling window/i);
    assert.match(throttledBody.error.message, /up to 30 bundle reads/i);
    assert.match(throttledBody.error.message, /login\?mode=create_account/);
    assert.match(throttledBody.error.message, /does not automatically change the anonymous Light MCP limit/i);
    assert.match(throttledBody.error.data.recommendedNextAction, /one bounded retrieval/);
    assert.equal(throttledBody.error.data.limitDescription, "120 terminal-read units per 10-minute rolling window");
    assert.equal(throttledBody.error.data.scopeDescription, "this MCP session and scan");
    assert.equal(throttledBody.error.data.operationCostUnits, 4);
    assert.equal(throttledBody.error.data.equivalentRequestLimit, 30);
    assert.equal(throttledBody.error.data.accountUrl, "https://certscore.ai/login?mode=create_account");
    assert.equal(throttledBody.error.data.supportEmail, "support@certscore.ai");
    assert.equal(throttledBody.error.data.upgradeAvailable, true);
    assert.equal(throttledBody.error.data.anonymousLightLimitChangedByAccount, false);
    const readsBeforeRetries = upstreamProjectionRequests;
    for (let attempt = 1; attempt <= 4; attempt++) {
      const retryResponse: Response = await fetch(`${origin}/mcp/light`, {
        method: "POST", headers: { "content-type": "application/json", "mcp-session-id": lightTransport.sessionId!, "x-forwarded-for": "160.79.104.9" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 9100 + attempt, method: "tools/call",
          params: { name: "certscore_get_scan_bundle", arguments: { scanId: "00000000-0000-4000-8000-000000000123" } } }),
      });
      assert.equal(retryResponse.status, 429);
      const body = await retryResponse.json() as any;
      assert.equal(body.error.data.policyVersion, shared.API_READ_RATE_POLICY.version);
      assert.equal(body.error.data.scope, "callerTarget");
      assert.equal(body.error.data.windowId, "burst");
      assert.notEqual(body.error.data.reason, "retry_after_ignored_cooldown");
      assert.equal(Number(retryResponse.headers.get("retry-after")), body.error.data.retryAfterSeconds);
    }
    assert.equal(upstreamProjectionRequests, readsBeforeRetries, "existing denials must not fan out to report projection");
    await lightClient.callTool({ name: "certscore_get_scan_status", arguments: { scanId: "00000000-0000-4000-8000-000000000123" } });
    assert.equal(upstreamProjectionRequests, readsBeforeRetries + 1, "terminal-read limits must let status polling reach the upstream fixture");
    assert.match(diagnostics, /mcp_http\.free_auth_offer_returned/);
    assert.match(diagnostics, /"offer":"shared_pool"/);
    assert.equal(diagnostics.includes("private-repeat-conversation"), false);
    assert.equal(diagnostics.includes("private-different-conversation"), false);
    await lightClient.close();

    const secondProviderTransport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/light`), {
      requestInit: { headers: { "x-forwarded-for": "160.79.104.9" } }
    });
    const secondProviderClient = new Client({ name: "independent-claude-session", version: "0.1.0" });
    await secondProviderClient.connect(secondProviderTransport);
    const secondProviderBundle = await secondProviderClient.callTool({
      name: "certscore_get_scan_bundle",
      arguments: { scanId: "00000000-0000-4000-8000-000000000123" }
    });
    assert.equal(secondProviderBundle.isError, undefined);
    await secondProviderClient.close();

    const invalidSession = await fetch(`${origin}/mcp`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "mcp-session-id": "missing-session"
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
    });
    assert.equal(invalidSession.status, 404);
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n${diagnostics}`);
  } finally {
    child.kill("SIGTERM");
    apiServer.close();
    await new Promise<void>((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", () => resolve());
      setTimeout(() => {
        child.kill("SIGKILL");
        resolve();
      }, 3_000).unref();
    });
  }
});
