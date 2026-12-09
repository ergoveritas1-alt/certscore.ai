import assert from "node:assert/strict";
import test from "node:test";

import { reportExecutiveSummary } from "../../server/scans/report-executive-summary";
import { pdfOtherReviewGroups } from "../../server/scans/report-pdf-reader";
import { priorityReportFixture } from "../../server/scans/report-priority.fixture";
import { getPersistedCanonicalReportProjection } from "../../server/scans/persisted-canonical-report-projection";
import { buildRegulatoryLenses } from "../../components/scans/executive-summary-card";
import { describeCookieRetentionReview, evaluateCookieRetentionReview } from "./cookie-retention-review";
import { projectExecutiveFindingsFromUnifiedPackets } from "./executive-findings-projection";
import { buildUnifiedFindingPackets, type UnifiedFindingDisplayPacket } from "./unified-findings";
import { projectReportPriorityFindings } from "./report-priority-projection";
import { selectTopFindings } from "./rank-findings";

function runtimeCookie(overrides: Record<string, unknown> = {}) {
  return {
    classification: "advertising/marketing",
    cookieName: "_fbp",
    domain: ".example.com",
    durationDays: 540,
    pageUrl: "https://example.com/",
    party: "third_party",
    sourceRequestUrl: "https://connect.facebook.net/en_US/fbevents.js",
    thresholdBasis: "540 days observed against CertScore's 365-day cookie retention review threshold.",
    vendor: "Meta",
    ...overrides
  };
}

function buildRetentionPackets(cookieRows: Array<Record<string, unknown>>, fallbackOverrides: Record<string, unknown> = {}) {
  return buildUnifiedFindingPackets({
    reviewFindingCandidates: [
      {
        description: "Long-lived cookie retention review",
        evidence: ["https://example.com/"],
        fallbackEvidence: {
          signalKey: "privacy.cookie_retention_lifetime_review_signal",
          signalValue: cookieRows.map((row) => JSON.stringify(row)),
          unifiedFindingId: "cookie_retention_lifetime_review_signal",
          ...fallbackOverrides
        },
        observedValue: null,
        severity: "medium",
        signalKey: "privacy.cookie_retention_lifetime_review_signal",
        signalLabel: "Long-lived cookie retention review",
        signalSource: "runtime_artifact_signal",
        sourceType: "signal",
        title: "Long-lived cookie retention review"
      }
    ],
    validationFindings: []
  });
}

function displayPacketFromUnified(packet: ReturnType<typeof buildUnifiedFindingPackets>[number]): UnifiedFindingDisplayPacket {
  return {
    ...packet,
    linkedValidationFinding: null,
    observedValue: null,
    presentation: {
      findingName: packet.title,
      suggestedFix: "Review cookie purposes and vendors.",
      whyThisMatters: packet.summary
    },
    presentationDecision: {
      confidenceRationale: "Concrete runtime cookie evidence retained.",
      downgradeReasons: [],
      rationale: "Runtime cookie retention evidence retained.",
      status: "surface",
      verificationLabel: "Runtime",
      verificationState: "runtime"
    },
    referenceLabel: undefined,
    referenceUrl: undefined,
    sourceLabel: undefined,
    sourceUrl: undefined,
    surfacingDecision: {
      appliedRules: [],
      decisionReasons: [],
      decisionState: "confirmed",
      family: "consent_tracking",
      policyVersion: "test",
      reportLane: "main",
      reportable: true,
      surfaceTier: "headline",
      supports: [],
      unifiedFindingId: packet.unifiedFindingId,
      usedFamilyDefault: false,
      usedFindingOverride: true
    }
  };
}

test("promotes known advertising cookie retention evidence into a medium strong direct top finding", () => {
  const packets = buildRetentionPackets([runtimeCookie()]);
  const packet = packets.find((entry) => entry.unifiedFindingId === "cookie_retention_lifetime_review_signal");
  assert.ok(packet);
  assert.equal(packet.concernContext?.externalSurfacingEligibilities.includes("eligible"), true);

  const projection = projectExecutiveFindingsFromUnifiedPackets([displayPacketFromUnified(packet)]);
  const finding = projection.findings.find((entry) => entry.id === "long_lived_cookie_retention_review");
  assert.equal(finding?.severity, "medium");
  assert.equal(finding?.confidence, "strong");
  assert.equal(finding?.directVsInferred, "direct");
  assert.ok(projection.topFindings.some((entry) => entry.id === "long_lived_cookie_retention_review"));

  const lenses = buildRegulatoryLenses(projection.findings, {
    beforeConsentCookieCount: 0,
    thirdPartyRequestCount: 0
  });
  assert.ok(lenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.some((entry) => entry.id === "long_lived_cookie_retention_review"));
  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("keeps unknown long-lived cookie evidence audit-only medium review signal", () => {
  const review = evaluateCookieRetentionReview({
    cookieRetentionEvidence: [
      runtimeCookie({
        classification: "unknown",
        cookieName: "xbc",
        durationDays: 399,
        sourceRequestUrl: null,
        vendor: null
      })
    ]
  });

  assert.equal(review.disposition, "audit_only");
  assert.equal(review.severity, "medium");
  assert.ok(review.confidence === "moderate" || review.confidence === "good");
});

test("promotes unknown very-long-lived cookie evidence when severe threshold is reached", () => {
  const review = evaluateCookieRetentionReview({
    cookieRetentionEvidence: [
      runtimeCookie({
        classification: "unknown",
        cookieName: "xbc",
        durationDays: 800,
        sourceRequestUrl: null,
        vendor: null
      })
    ]
  });

  assert.equal(review.disposition, "eligible");
  assert.equal(review.severity, "high");
  assert.equal(review.confidence, "moderate");
});

test("keeps unknown first-party 180-364 day cookie retention evidence audit-only", () => {
  const review = evaluateCookieRetentionReview({
    cookieRetentionEvidence: [
      runtimeCookie({
        classification: "unknown",
        cookieName: "xbc",
        durationDays: 240,
        party: "first_party",
        sourceRequestUrl: null,
        vendor: null
      })
    ]
  });

  assert.equal(review.disposition, "audit_only");
  assert.equal(review.severity, "low");
});

test("suppresses cookie retention review when duration evidence is missing", () => {
  const review = evaluateCookieRetentionReview({
    cookieRetentionEvidence: [
      runtimeCookie({
        durationDays: undefined
      })
    ]
  });

  assert.equal(review.disposition, "suppress");
  assert.ok(review.negativeEvidenceFlags.includes("missing_cookie_duration"));
});

test("does not create cookie retention finding from policy-only evidence", () => {
  const packets = buildRetentionPackets([], {
    policySnippets: ["Analytics cookies may be used for marketing and measurement."]
  });

  assert.equal(packets.some((entry) => entry.unifiedFindingId === "cookie_retention_lifetime_review_signal"), false);
});

test("does not externally promote cookie-count-only retention context", () => {
  const packets = buildRetentionPackets([], {
    counts: { cookieCount: 75 }
  });

  assert.equal(packets.some((entry) => entry.unifiedFindingId === "cookie_retention_lifetime_review_signal"), false);
});

test("suppresses essential and session-only cookie retention observations", () => {
  const review = evaluateCookieRetentionReview({
    cookieRetentionEvidence: [
      runtimeCookie({
        classification: "essential",
        cookieName: "session_id",
        durationDays: 800
      }),
      runtimeCookie({
        classification: "session",
        cookieName: "session_id_2",
        durationDays: 800
      })
    ]
  });

  assert.equal(review.disposition, "suppress");
});

test("demotes duplicate long-lived cookie top finding when stronger cookie timing evidence uses the same cookie", () => {
  const retentionPackets = buildRetentionPackets([runtimeCookie({ cookieName: "_ga", classification: "analytics" })]);
  const retentionFinding = projectExecutiveFindingsFromUnifiedPackets([
    displayPacketFromUnified(retentionPackets[0]!)
  ]).findings.find((entry) => entry.id === "long_lived_cookie_retention_review");

  assert.ok(retentionFinding);

  const selected = selectTopFindings([
    retentionFinding,
    {
      ...retentionFinding,
      id: "third_party_cookie_pre_consent",
      label: "Third-party cookie or storage observed before consent",
      evidenceDetails: {
        cookieEvidence: {
          cookieWriteEvidence: [{ cookieName: "_ga", domain: ".example.com" }]
        }
      }
    }
  ]);

  assert.ok(selected.some((entry) => entry.id === "third_party_cookie_pre_consent"));
  assert.equal(selected.some((entry) => entry.id === "long_lived_cookie_retention_review"), false);
});

test("retention review reports the canonical inclusive cutoffs and the triggering duration basis", () => {
  const days = (value: number, classification: string) =>
    evaluateCookieRetentionReview({ cookieRetentionEvidence: [runtimeCookie({
      durationDays: undefined, maxAgeSeconds: value, classification
    })] });
  for (const [threshold, category] of [[180, "advertising"], [365, "analytics"], [730, "unclassified"]] as const) {
    assert.equal(days(threshold * 86400 - 1, category).disposition, threshold === 180 ? "suppress" : "audit_only");
    const exact = describeCookieRetentionReview(days(threshold * 86400, category));
    assert.equal(exact?.thresholdDays, threshold);
    assert.equal(exact?.durationDays, threshold);
    assert.equal(exact?.durationBasis, "max_age");
    assert.match(exact?.summary ?? "", /met CertScore\.ai’s/);
    assert.match(describeCookieRetentionReview(days(threshold * 86400 + 1, category))?.summary ?? "", /exceeded CertScore\.ai’s/);
  }
  const snapshot = evaluateCookieRetentionReview({ cookies: [runtimeCookie({ durationDays: 400, lifespanSource: "browser_expiry" })] });
  assert.match(describeCookieRetentionReview(snapshot)?.summary ?? "", /Time remaining at browser inspection was 400 days/);
  const mixed = evaluateCookieRetentionReview({ cookies: [
    runtimeCookie({ durationDays: 200 }),
    runtimeCookie({ cookieName: "unknown_cookie", classification: "unclassified", durationDays: 600 }),
  ] });
  assert.equal(describeCookieRetentionReview(mixed)?.durationDays, 200);
  const legacy = evaluateCookieRetentionReview({ cookies: [runtimeCookie({ durationDays: 365, maxAgeSeconds: 31535999 })] });
  assert.match(describeCookieRetentionReview(legacy)?.summary ?? "", /Retained runtime duration \(source unspecified\)/);
});

test("report priority carries the same cookie duration review as the executive finding", () => {
  const packets = buildRetentionPackets([runtimeCookie({ durationDays: 365, maxAgeSeconds: 31536000, setMethod: "set_cookie_header" })]);
  const displayPackets = packets.map(displayPacketFromUnified);
  const executive = projectExecutiveFindingsFromUnifiedPackets(displayPackets).topFindings[0];
  const report = projectReportPriorityFindings([], displayPackets)[0];
  assert.equal(report?.status, "Review");
  assert.equal(report?.summary, executive?.shortSummary);
  assert.equal(report?.summary, "_fbp on .example.com met CertScore.ai’s 365-day cookie-retention review threshold. Configured lifetime in Set-Cookie (Max-Age) was 365 days.");
  assert.equal(report?.cookieRetention?.thresholdOperator, "greater_than_or_equal");
});

test("an Expires-based review keeps the setter observation distinct from a browser snapshot", () => {
  const expiry = runtimeCookie({ classification: "analytics", durationDays: 365, lifespanSeconds: 31536000,
    lifespanSource: "expires", expiresAt: "Mon, 25 Oct 2027 20:43:58 GMT", setMethod: "set_cookie_header", setAtMs: 1000 });
  const project = (cookie: Record<string, unknown>) =>
    describeCookieRetentionReview(evaluateCookieRetentionReview({ cookies: [cookie] }));
  assert.equal(project(expiry)?.durationBasis, "expires");
  assert.match(project(expiry)?.summary ?? "", /Time to configured expiry at Set-Cookie observation was 365 days/);
  for (const overrides of [{ lifespanSeconds: 31535999 }, { expiresAt: "invalid" }, { setAtMs: null }, { setMethod: "browser_snapshot" }]) {
    assert.equal(project({ ...expiry, ...overrides })?.durationBasis, "retained_duration");
  }
  assert.equal(project({ ...expiry, durationDays: 31535999 / 86400, lifespanSeconds: 31535999 }), undefined);
});

test("saved and newly produced retention findings keep the same identity across scans", () => {
  const canonicalId = "cookie_retention_lifetime_review_signal";
  const displayId = "long_lived_cookie_retention_review";
  const [historical] = buildRetentionPackets([runtimeCookie()]);
  const nativeEvidence = runtimeCookie({ durationDays: 365, maxAgeSeconds: 31536000, setMethod: "set_cookie_header",
    sourceRefs: ["CanonicalEvidenceBundle.json#cookieEvents.0", "CanonicalEvidenceBundle.json#networkResponseEvents.0"] });
  const [current] = buildRetentionPackets([], { cookieRetentionEvidence: [nativeEvidence] });
  assert.equal(historical?.unifiedFindingId, canonicalId);
  assert.equal(current?.unifiedFindingId, canonicalId);

  const savedPacket = displayPacketFromUnified(historical!);
  const saved = { scan: { id: "historical-report" }, canonicalReportProjection: {
    artifactVersion: "persisted-canonical-report-projection-v2",
    checklistRows: [], derivedContext: {}, normalizedConcerns: [],
    globalUnifiedFindings: [savedPacket], ownerUnifiedFindings: [savedPacket],
    legacyScoreAssessmentInput: { scanId: "historical-report" }, topFindingIds: [displayId],
  } } as unknown as Parameters<typeof getPersistedCanonicalReportProjection>[0];
  const before = JSON.stringify(saved);
  const savedProjection = getPersistedCanonicalReportProjection(saved);
  assert.equal(savedProjection?.ownerUnifiedFindings[0]?.unifiedFindingId, canonicalId);
  assert.deepEqual(savedProjection?.topFindingIds, [displayId]);
  const savedCard = projectReportPriorityFindings([], savedProjection!.ownerUnifiedFindings)[0];
  const currentCard = projectReportPriorityFindings([], [displayPacketFromUnified(current!)])[0];
  assert.equal(savedCard?.id, displayId);
  assert.equal(currentCard?.id, displayId);
  assert.equal(savedCard.cookieRetention?.durationBasis, "retained_duration");
  assert.equal(currentCard.cookieRetention?.durationBasis, "max_age");
  assert.equal(JSON.stringify(saved), before);

  const mixed = buildRetentionPackets([runtimeCookie()], { cookieRetentionEvidence: [nativeEvidence] });
  assert.deepEqual(mixed.map(packet => packet.unifiedFindingId), [canonicalId]);
  assert.deepEqual(projectReportPriorityFindings([], [savedPacket, displayPacketFromUnified(current!)])
    .map(finding => finding.id), [displayId]);
});

test("document summaries join the retention priority to its canonical narrative once", () => {
  const [packet] = buildRetentionPackets([runtimeCookie()]);
  assert.ok(packet);
  const report = priorityReportFixture();
  report.projection.checklist = [];
  report.projection.unifiedFindings = [displayPacketFromUnified(packet)];

  assert.deepEqual(reportExecutiveSummary(report).findings.map(finding => finding.id), ["long_lived_cookie_retention_review"]);
  assert.deepEqual(pdfOtherReviewGroups(report), []);
});
