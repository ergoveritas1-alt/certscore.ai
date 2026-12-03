import assert from "node:assert/strict";
import test from "node:test";
import { documentSecurityHeadersSchema, DOCUMENT_SECURITY_HEADER_LIMITS, domSnapshotArtifactSchema } from "@certscore/contracts";
import { captureDocumentSecurityHeaders } from "./document-security-headers.js";

const response = { url: "https://fixture.test/", eligible: true, securityState: "secure" };
const capture = (headers: Record<string, unknown>) => {
  const result = documentSecurityHeadersSchema.parse(captureDocumentSecurityHeaders(headers, response));
  assert.equal(result.status, "captured");
  return result;
};

test("distinguishes missing, empty, invalid, ambiguous, truncated and unread headers", () => {
  const result = capture({
    "Content-Security-Policy": " ",
    "Content-Security-Policy-Report-Only": "unrecognized-policy nonsense",
    "Strict-Transport-Security": "max-age=1, max-age=2",
    "Referrer-Policy": "x".repeat(DOCUMENT_SECURITY_HEADER_LIMITS.headerChars + 1),
    "X-Frame-Options": "deny",
    "x-frame-options": "sameorigin",
  });
  assert.equal(result.contentSecurityPolicy.state, "empty");
  assert.equal(result.contentSecurityPolicyReportOnly.state, "invalid");
  assert.equal(result.strictTransportSecurity.state, "ambiguous");
  assert.equal(result.referrerPolicy.state, "truncated");
  assert.equal(result.xFrameOptions.state, "ambiguous");
  assert.equal(result.xContentTypeOptions.state, "absent");
  assert.equal(captureDocumentSecurityHeaders(undefined, response).status, "failed");
  assert.equal(captureDocumentSecurityHeaders({}, { ...response, eligible: false }).status, "unattempted");
});

test("CSP uses first directives and fetch fallbacks, then intersects the separate policies", () => {
  const result = capture({
    "Content-Security-Policy": "default-src *; script-src 'self'; script-src *; frame-ancestors *; report-uri /private?secret=1\n" +
      "worker-src https://*; object-src 'none'; style-src-elem https:; frame-ancestors https://a.fixture.test 'self'",
    "Content-Security-Policy-Report-Only": "default-src *; script-src 'strict-dynamic' 'nonce-privateABC' *; frame-ancestors 'none'",
  });
  const enforced = result.contentSecurityPolicy;
  assert.equal(enforced.state, "parsed");
  assert.equal(enforced.fieldCount, 2);
  assert.deepEqual(enforced.facts.policies[0]?.activeContent.script,
    { directive: "script-src", hostScope: "restricted", wildcard: false });
  assert.deepEqual(enforced.facts.policies[1]?.activeContent.worker,
    { directive: "worker-src", hostScope: "https_default_port", wildcard: true });
  assert.deepEqual(enforced.facts.effectiveActiveContentHostScope,
    { script: "restricted", worker: "restricted", object: "restricted", frame: "http_and_https", style: "https" });
  assert.deepEqual(enforced.facts.policies[1]?.frameAncestors,
    { sources: ["https://a.fixture.test", "'self'"], unrepresentedSources: false });
  const reportOnly = result.contentSecurityPolicyReportOnly;
  assert.equal(reportOnly.state, "parsed");
  assert.equal(reportOnly.facts.effectiveActiveContentHostScope.script, "unresolved");
  assert.doesNotMatch(JSON.stringify(result), /private|secret/);
});

test("keeps ancestor allowlists distinct from fetch directives and marks unrepresented expressions", () => {
  const result = capture({
    "Content-Security-Policy": "default-src 'none', frame-ancestors https://portal.fixture.test/private?token=123",
    "X-Frame-Options": "deny\nSAMEORIGIN",
  });
  assert.equal(result.contentSecurityPolicy.state, "parsed");
  assert.equal(result.contentSecurityPolicy.facts.policies[0]?.frameAncestors, undefined);
  assert.deepEqual(result.contentSecurityPolicy.facts.policies[1]?.frameAncestors,
    { sources: [], unrepresentedSources: true });
  assert.deepEqual(result.xFrameOptions,
    { state: "parsed", fieldCount: 2, facts: { effectiveValue: "conflict_blocks_framing" } });
  assert.doesNotMatch(JSON.stringify(result), /private|token/);
  assert.equal(capture({ "Content-Security-Policy": "default-src ☃" }).contentSecurityPolicy.state, "invalid");
});

test("HSTS uses the first field and preserves exact threshold, expiry and transport facts", () => {
  for (const seconds of [0, 15_551_999, 15_552_000]) {
    assert.deepEqual(capture({ "Strict-Transport-Security": `includeSubDomains; max-age="${seconds}"; preload\nmax-age=31536000` }).strictTransportSecurity,
      { state: "parsed", fieldCount: 2, facts: { maxAgeSeconds: seconds, transport: "https_secure" } });
  }
  for (const invalid of ["max-age=0; max-age=1", "includeSubDomains=true; max-age=1", 'max-age=4"', "max-age=-1", "max-age=garbage\nmax-age=31536000"]) {
    assert.equal(capture({ "Strict-Transport-Security": invalid }).strictTransportSecurity.state, "invalid", invalid);
  }
  assert.equal(capture({ "Strict-Transport-Security": "max-age=99999999999999999999999" }).strictTransportSecurity.state, "truncated");
  for (const [url, securityState, transport] of [["http://fixture.test/", "neutral", "http"],
    ["https://127.0.0.1/", "secure", "ip_literal"], ["https://fixture.test/", "insecure", "https_unverified"]] as const) {
    const result = captureDocumentSecurityHeaders({ "Strict-Transport-Security": "max-age=15552000" }, { url, securityState, eligible: true });
    assert.equal(result.status, "captured");
    assert.deepEqual(result.strictTransportSecurity, { state: "parsed", fieldCount: 1, facts: { maxAgeSeconds: 15_552_000, transport } });
  }
});

test("uses the last recognized Referrer-Policy, first nosniff token and bounded version facts", () => {
  const result = capture({
    "Referrer-Policy": "unsafe-url, future-policy\nStrict-Origin-When-Cross-Origin, ignored",
    "X-Content-Type-Options": "NOSNIFF\nother",
    Server: "nginx\nOther_Product/4.5.6 (private comment)",
    "X-Powered-By": "Next.js",
  });
  assert.deepEqual(result.referrerPolicy, { state: "parsed", fieldCount: 2, facts: { effectivePolicy: "strict-origin-when-cross-origin" } });
  assert.deepEqual(result.xContentTypeOptions, { state: "parsed", fieldCount: 2, facts: { effectiveValue: "nosniff" } });
  assert.deepEqual(result.server, { state: "parsed", fieldCount: 2, facts: { versionDeclaration: "specific" } });
  assert.deepEqual(result.xPoweredBy, { state: "parsed", fieldCount: 1, facts: { versionDeclaration: "no_version_token" } });
  assert.doesNotMatch(JSON.stringify(result), /Other_Product|4\.5\.6|private/);
  assert.equal(capture({ "X-Content-Type-Options": "other, nosniff" }).xContentTypeOptions.state, "invalid");
  assert.deepEqual(capture({ Server: "product/8" }).server, { state: "parsed", fieldCount: 1, facts: { versionDeclaration: "major_only" } });
  assert.deepEqual(capture({ Server: "product 8.1" }).server, { state: "parsed", fieldCount: 1, facts: { versionDeclaration: "unresolved_format" } });
});

test("historic documents stay unknown and a header packet requires the snapshot loader and origin", () => {
  const snapshot = {
    artifactId: "dom", path: "local", capturedAtMs: 100, url: response.url, pagePhase: "network_idle", consentStateAtTime: "pre_consent",
    documentIdentity: { source: "cdp_loader_id", token: "loader" },
    runtimeDocumentCapture: { version: "runtime_document_capture.v1", response: {
      origin: "https://fixture.test", requestUrlSha256: "a".repeat(64), status: 200, documentToken: "loader", route: "committed",
    } },
  };
  assert.equal(domSnapshotArtifactSchema.parse(snapshot).runtimeDocumentCapture?.response?.securityHeaders, undefined);
  const bound = { ...snapshot, runtimeDocumentCapture: { ...snapshot.runtimeDocumentCapture,
    response: { ...snapshot.runtimeDocumentCapture.response, securityHeaders: capture({}) } } };
  assert.equal(domSnapshotArtifactSchema.parse(bound).runtimeDocumentCapture?.response?.securityHeaders?.status, "captured");
  assert.equal(domSnapshotArtifactSchema.safeParse({ ...bound, url: "https://other.test/" }).success, false);
  assert.equal(domSnapshotArtifactSchema.safeParse({ ...bound, documentIdentity: { source: "cdp_loader_id", token: "other-loader" } }).success, false);
  assert.equal(domSnapshotArtifactSchema.safeParse({ ...bound, runtimeDocumentCapture: { ...bound.runtimeDocumentCapture,
    response: { ...bound.runtimeDocumentCapture.response, status: 302 } } }).success, false);
});
