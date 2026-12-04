import assert from "node:assert/strict";
import test from "node:test";
import { type CanonicalEvidenceBundle } from "@certscore/contracts";
import { resolveCanonicalCookieClassification } from "@certscore/vendor-resolver";
import { evaluateCookieRetentionReview } from "./cookie-retention-review";
import { projectRetainedCookieRetention } from "./retained-cookie-retention-evidence";
import { buildRuntimeDerivedReviewFindingCandidates } from "./scan-report-unified-findings";

const pageUrl = "https://example.com/";
const responseUrl = "https://example.com/collect?identifier=private";
const startedAt = "2026-10-25T12:00:00.000Z";
const seconds = 365 * 86400;

function fixture() {
  const classification = resolveCanonicalCookieClassification("_ga", { cookieDomain: "example.com" });
  return {
    scanId: "retention-fixture", url: pageUrl, startedAt, completedAt: "2026-10-25T12:00:06.000Z",
    runtimeCoverage: { coverageStatus: "usable" },
    runtimeMetadataSnapshots: [{ url: pageUrl, consentStateAtTime: "pre_consent" }],
    cookieSnapshots: [],
    cookieEvents: [{
      eventId: "cookie_1", directVsInferred: "direct", consentStateAtTime: "pre_consent", timestampMs: 1000,
      topLevelUrl: pageUrl, url: responseUrl, cookieName: "_ga", cookieDomain: "example.com", cookiePath: "/",
      cookieClassification: classification, cookieParty: "first_party", lifespanSource: "max_age", lifespanSeconds: seconds,
      maxAge: String(seconds), operation: "set_cookie_header", sourceRequestId: "req_1", sourceResponseEventId: "resp_1",
      evidenceRefs: [{ eventId: "resp_1" }],
    }],
    networkResponseEvents: [{
      eventId: "resp_1", requestId: "req_1", responseUrl, directVsInferred: "direct", consentStateAtTime: "pre_consent",
      topLevelUrl: pageUrl, timestampMs: 999, setCookieMetadata: [{ name: "_ga", domain: "example.com", path: "/", maxAge: String(seconds) }],
    }],
  } as unknown as CanonicalEvidenceBundle;
}

function rows(bundle: CanonicalEvidenceBundle) {
  return projectRetainedCookieRetention(bundle, pageUrl)?.rows ?? [];
}

test("retained Set-Cookie metadata reaches the ordinary candidate builder with exact threshold and safe references", () => {
  const bundle = fixture();
  const packet = projectRetainedCookieRetention(bundle, pageUrl)!;
  assert.equal(packet.rows.length, 1);
  assert.equal(packet.rows[0]?.durationDays, 365);
  assert.equal(packet.rows[0]?.maxAgeSeconds, seconds);
  assert.deepEqual(packet.rows[0]?.sourceRefs, ["CanonicalEvidenceBundle.json#cookieEvents.0", "CanonicalEvidenceBundle.json#networkResponseEvents.0"]);
  assert.equal(packet.rows[0]?.sourceRequestUrl, "https://example.com/collect");
  const find = (scanId: string, sourceHash: string) => buildRuntimeDerivedReviewFindingCandidates({
    scanId, runtimeArtifacts: { retainedCookieRetention: { ...packet, sourceHash } }, preconsentViolations: [],
  }).find(candidate => candidate.signalKey === "privacy.cookie_retention_lifetime_review_signal");
  const candidate = find(bundle.scanId, "f".repeat(64));
  assert.equal(candidate?.severity, "medium");
  assert.equal(evaluateCookieRetentionReview(candidate?.fallbackEvidence).trigger?.thresholdDays, 365);
  assert.equal(find("different-scan", "f".repeat(64)), undefined);
  assert.equal(find(bundle.scanId, "invalid"), undefined);
});

test("setter observations require unique matching response metadata and a valid duration directive", () => {
  const corruptions: Array<(bundle: CanonicalEvidenceBundle) => void> = [
    bundle => { bundle.networkResponseEvents = []; },
    bundle => { bundle.networkResponseEvents[0]!.requestId = "wrong-request"; },
    bundle => { bundle.networkResponseEvents[0]!.setCookieMetadata[0]!.path = "/elsewhere"; },
    bundle => { bundle.networkResponseEvents[0]!.setCookieMetadata[0]!.maxAge = "86400"; },
    bundle => { bundle.networkResponseEvents[0]!.setCookieMetadata.push(bundle.networkResponseEvents[0]!.setCookieMetadata[0]!); },
    bundle => { bundle.networkResponseEvents.push(bundle.networkResponseEvents[0]!); },
    bundle => { bundle.cookieEvents[0]!.maxAge = "1e9"; bundle.networkResponseEvents[0]!.setCookieMetadata[0]!.maxAge = "1e9"; },
    bundle => { bundle.cookieEvents[0]!.topLevelUrl = "https://other.example/"; },
    bundle => { bundle.cookieEvents[0]!.cookieClassification = undefined; },
  ];
  for (const corrupt of corruptions) {
    const bundle = fixture();
    corrupt(bundle);
    assert.deepEqual(rows(bundle), []);
  }
  const bundle = fixture();
  bundle.cookieEvents.push({ ...bundle.cookieEvents[0]!, eventId: "cookie_2", timestampMs: 1001 });
  assert.equal(rows(bundle).length, 1);
});

test("browser expiry requires the exact cookie snapshot and retains the fractional time remaining", () => {
  const bundle = fixture();
  const capturedAtMs = 1000;
  const expires = (Date.parse(startedAt) + capturedAtMs) / 1000 + seconds - 0.25;
  Object.assign(bundle.cookieEvents[0]!, { operation: "browser_snapshot", url: pageUrl,
    expires: new Date(expires * 1000).toISOString(), lifespanSource: "browser_expiry", maxAge: undefined,
    sourceResponseEventId: undefined, sourceRequestId: undefined, evidenceRefs: [] });
  bundle.cookieSnapshots = [{ artifactId: "cookie-snapshot", capturedAtMs, consentStateAtTime: "pre_consent",
    evidenceRefs: [], cookieNames: ["_ga"], cookies: [{ name: "_ga", domain: ".example.com", path: "/", expires }] }];
  const [row] = rows(bundle);
  assert.equal(row?.lifespanSeconds, seconds - 0.25);
  assert.equal(row?.lifespanSource, "browser_expiry");
  assert.equal(row?.setAtMs, undefined);
  assert.equal(row?.maxAgeSeconds, undefined);
  assert.equal(evaluateCookieRetentionReview({ cookieRetentionEvidence: [row] }).disposition, "audit_only");
  bundle.cookieSnapshots[0]!.cookies[0]!.path = "/other";
  assert.deepEqual(rows(bundle), []);
});
