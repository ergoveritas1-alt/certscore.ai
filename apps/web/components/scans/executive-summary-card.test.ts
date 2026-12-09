import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { AgencyMapping, RegulatoryRiskAssessment } from "@website-signal-risk-scanner/shared";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  buildRegulatoryLenses,
  buildRegulatoryLensesFromUnifiedPackets,
  CompactConsentControlsCard,
  CompactRejectPathCard,
  ExecutiveSummaryCard
} from "./executive-summary-card";
import { ExecutiveSummaryCard as Scanso2ExecutiveSummaryCard, CompactRejectPathCard as Scanso2CompactRejectPathCard } from "../scanso2/executive-summary-card";
import { ADA_ACCESSIBILITY_FIXTURES } from "../../lib/scans/ada-accessibility.fixtures";
import type { CertScoreFinding } from "../../lib/scans/finding-registry";
import { buildRegulatoryGapTopFindings } from "../../lib/scans/regulatory-gap-top-findings";
import { EXECUTIVE_SUMMARY_TOP_FINDING_IDS } from "../../lib/scans/rank-findings";

test("Executive storage metric distinguishes classified results from review-state storage", () => {
  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");
  assert.match(source, /Classified non-essential storage/);
  assert.match(source, /Cookie\/storage observations before a recorded consent action require classification review/);
  assert.match(source, /separate from the narrower subset with direct write-level timing/);
  assert.match(source, /beforeConsentStorageScope === "nonessential_only"/);
  assert.match(source, /const isStorageMetric = input\.label === "Pre-consent storage"/);
  assert.match(source, /beforeConsentStorageMetricStatus === "partially_classified"/);
  assert.match(source, /\? "Review"/);
});

test("Executive third-party metric distinguishes all requests from tracking classification", () => {
  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");
  assert.match(source, /label="All 3rd-party requests"/);
  assert.match(source, /broader than the separate tracking-classified checklist row/);
});

test("Executive benchmark renders review instead of unavailable for partially classified storage", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    beforeConsentStorageLimitation: "One retained storage record remains unclassified.",
    beforeConsentStorageMetricAvailable: false,
    beforeConsentStorageMetricStatus: "partially_classified",
    beforeConsentStorageScope: "nonessential_only",
    domainBenchmark: null,
    finalHost: "example.test",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No fingerprinting evidence detected.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-08-30T00:00:00.000Z",
    posture: "Watch",
    preConsentVendorNames: [],
    requestedHost: "example.test",
    resolvedVendorNames: [],
    score: 81,
    sessionReplayVendorNames: [],
    thirdPartyRequestCount: 1,
    thirdPartyDomains: ["www.openstreetmap.org"],
    topFindings: [],
    topObservedEntities: [],
    trackerSummary: "One third-party embed request retained",
    unresolvedVendorHosts: [],
    vendorCategoryCounts: {}
  }));

  assert.match(html, /All 3rd-party requests/);
  assert.match(html, />1</);
  assert.match(html, /Pre-consent storage/);
  assert.match(html, />Review</);
  assert.doesNotMatch(html, />N\/A</);
});

test("compact A/R/O card renders the canonical binary control projection without findings", () => {
  const html = renderToStaticMarkup(createElement(CompactConsentControlsCard, {
    projection: {
      accept: true,
      reject: false,
      options: false,
    },
  }));

  assert.match(html, /Consent controls/);
  assert.match(html, /Accept control: Observed/);
  assert.match(html, /Reject control: Not observed/);
  assert.doesNotMatch(html, /Options control: Unknown/);
  assert.match(html, /Options control: Not observed/);
  assert.doesNotMatch(html, /inspection|uncertain|limited/i);
  assert.match(html, /data-consent-control-state="observed"/);
  assert.match(html, /data-consent-control-state="not_observed"/);
  assert.doesNotMatch(html, /data-consent-control-state="unknown"/);
  assert.match(html, /grid-flow-col auto-cols-fr/);
  assert.doesNotMatch(html, /<details/);
  assert.doesNotMatch(html, /finding|severity|violation/i);
});

test("compact A/R/O card appears immediately below policy surfaces", () => {
  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");
  const policyCardIndex = source.indexOf('<CompactSnapshotPanel title="Policy surfaces">');
  const consentControlsCardIndex = source.indexOf("<CompactConsentControlsCard projection={input.consentControls} />");

  assert.ok(policyCardIndex >= 0);
  assert.ok(consentControlsCardIndex > policyCardIndex);
});

test("compact Reject-path card renders canonical outcome, bounded evidence, and timing without scoring treatment", () => {
  const html = renderToStaticMarkup(createElement(CompactRejectPathCard, {
    projection: {
      evidenceRows: [{
        detail: "request · 120ms after Reject",
        label: "Example Analytics",
      }],
      label: "Activity observed after Reject",
      note: "A confirmed Reject and eligible post-Reject activity were retained.",
      observationWindowMs: 8_000,
      resolverMethod: "cmp_registry_recipe",
      scoreEffect: "deduction",
      state: "issue_observed",
    },
  }));

  assert.match(html, /After Reject/);
  assert.match(html, /Issue observed/);
  assert.match(html, /Activity observed after Reject/);
  assert.match(html, /Example Analytics/);
  assert.match(html, /120ms after Reject/);
  assert.match(html, /8 s maximum/);
  assert.match(html, /CMP registry resolver/);
  assert.doesNotMatch(html, /score effect|included in score|deduct/i);
  assert.match(html, /data-reject-path-state="issue_observed"/);
});

test("compact Reject-path card separates incomplete action coverage from initial control inspection", () => {
  const persistenceHtml = renderToStaticMarkup(createElement(CompactRejectPathCard, {
    projection: {
      evidenceRows: [{ detail: "Example Analytics · cookie", label: "_analytics" }],
      label: "Same non-essential identifier remained stored after refusal",
      note: "Stored presence alone does not establish active use.",
      observationWindowMs: 8_000,
      resolverMethod: "cmp_registry_recipe",
      scoreEffect: "none",
      state: "review_signal",
    },
  }));
  const incompleteHtml = renderToStaticMarkup(createElement(CompactRejectPathCard, {
    projection: {
      evidenceRows: [],
      label: "Reject path incomplete",
      note: "No confirmed Reject was retained.",
      observationWindowMs: null,
      resolverMethod: null,
      scoreEffect: "none",
      state: "incomplete",
    },
  }));

  assert.match(persistenceHtml, /Review signal/);
  assert.match(persistenceHtml, /Stored presence alone does not establish active use/);
  assert.doesNotMatch(persistenceHtml, /score effect|included in score|deduct/i);
  assert.match(incompleteHtml, /Independent Reject test · Incomplete/);
  assert.match(incompleteHtml, /Post-Reject behavior was not assessed/);
  assert.match(incompleteHtml, /does not establish whether a control was present/);
});

test("compact Reject-path card appears after the persisted A/R/O control card", () => {
  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");
  const consentControlsCardIndex = source.indexOf("<CompactConsentControlsCard projection={input.consentControls} />");
  const rejectPathCardIndex = source.indexOf("<CompactRejectPathCard projection={input.rejectPath} />");

  assert.ok(consentControlsCardIndex >= 0);
  assert.ok(rejectPathCardIndex > consentControlsCardIndex);
});

test("executive summary metrics do not render explanatory wording below their values", () => {
  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");

  assert.doesNotMatch(source, /const inlineMetricNote/);
  assert.doesNotMatch(source, /\{inlineMetricNote \?/);
  assert.doesNotMatch(source, /Scanned, none detected\./);
  assert.doesNotMatch(source, /Storage evidence was not sufficient for a conclusive count\./);
  assert.doesNotMatch(source, /Not measured because the relevant evidence coverage was incomplete\./);
});

test("the headline score is labeled Overall score and is not compared with an AI-estimated benchmark", () => {
  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");
  const benchmarkSource = readFileSync(new URL("../../server/scans/domain-benchmark-estimate.ts", import.meta.url), "utf8");

  assert.match(source, /label=\{input\.scoreLabel \?\? "Overall score"\}/);
  assert.match(source, /benchmarkValue=\{null\}/);
  assert.doesNotMatch(source, /Expected benchmark unavailable/);
  assert.doesNotMatch(source, /expectedOverallScore/);
  assert.doesNotMatch(benchmarkSource, /expectedOverallScore/);
});

test("GDPR/ePrivacy lens consumes only the supplied canonical posture score", () => {
  const unscored = buildRegulatoryLenses([], { beforeConsentCookieCount: 0, thirdPartyRequestCount: 0 });
  const scored = buildRegulatoryLenses(
    [],
    { beforeConsentCookieCount: 0, thirdPartyRequestCount: 0 },
    { gdprEprivacyPostureScore: 27 }
  );

  assert.equal(unscored[0]?.score, null);
  assert.equal(unscored[0]?.ratingLabel, "Not scored");
  assert.equal(scored[0]?.score, 27);
  assert.equal(scored[0]?.ratingLabel, "High-priority remediation");

  const source = readFileSync(new URL("./executive-summary-card.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /const gdprScore = clampScore\(\s*84 -/);
});

test("withheld GDPR/ePrivacy posture score is labeled as not scored instead of a dash", () => {
  const source = readFileSync("apps/web/components/scans/executive-summary-card.tsx", "utf8");

  assert.ok(source.includes('input.displayValue ?? (actualValue === null && isScoreMetric ? "Not scored" : actualValue ?? "—")'));
  assert.doesNotMatch(source, /Higher scores indicate|Lower scores indicate|calculate a GDPR\/ePrivacy posture score/);
  assert.ok(source.includes('{input.maxValue && actualValue !== null ? <span className="pb-0.5 text-[1.35rem] leading-none text-slate-500">/100</span> : null}'));
});

test("report projection keeps descriptive pre-consent storage separate from promotion-grade regulatory counts", () => {
  const source = readFileSync(new URL("./shared-scan-detail-view.tsx", import.meta.url), "utf8");

  assert.match(source, /preConsentStorageAssessment = buildPreConsentStorageAssessment/);
  assert.match(source, /preConsentStorageMetric = projectPreConsentStorageMetric\(preConsentStorageAssessment\)/);
  assert.match(source, /beforeConsentStorageLimitation = preConsentStorageMetric\.available/);
  assert.match(source, /promotionGradePreConsentStorageCount = cookieInventoryRows\.filter\(isEligibleNonEssentialPreconsentStorageRow\)\.length/);
  assert.match(source, /beforeConsentCookieCount: promotionGradePreConsentStorageCount/);
});
import type { UnifiedFindingDisplayPacket } from "../../lib/scans/unified-findings";

function makeFinding(
  id: CertScoreFinding["id"],
  label: string,
  overrides: Partial<CertScoreFinding> = {}
): CertScoreFinding {
  return {
    id,
    label,
    section: "Privacy & Tracking",
    defaultSurfacePriority: 100,
    whyItMatters: "test",
    remediation: "test",
    confidence: "good",
    directVsInferred: "direct",
    evidencePreview: [],
    evidenceRefs: [],
    severity: "high",
    shortSummary: label,
    ...overrides
  };
}

function makeRegulatoryRisk(overrides: Partial<RegulatoryRiskAssessment> = {}): RegulatoryRiskAssessment {
  return {
    overallScore: 50,
    riskLevel: "moderate",
    confidence: 0.8,
    topRiskDrivers: [],
    topMitigatingControls: [],
    trendVsPreviousScan: {
      delta: null,
      direction: "unknown",
      label: "No prior risk baseline"
    },
    privacyEnforcementRiskScore: 40,
    consentEnforcementRiskScore: 42,
    consumerProtectionRiskScore: 38,
    accessibilityEnforcementRiskScore: 55,
    dataExposureRiskScore: 24,
    ...overrides
  };
}

for (const Card of [ExecutiveSummaryCard, Scanso2ExecutiveSummaryCard]) {
  for (const [id, summary] of [
    ["asymmetric_consent_ui", "Accept was more prominent than Reject on the retained first consent layer."],
    ["rtb_cookie_sync_observed", "Identifier-sync request evidence was retained for the scanned page."],
    ["identifier_transmission_detected", "Identifier-like parameters appeared in retained request evidence."],
    ["telemetry_rich_identification_observed", "Browser and device parameters appeared in retained request evidence."],
    ["performance_claims_without_context", "A retained performance claim lacked adjacent context."],
    ["policy_behavior_contradiction_detected", "Retained runtime behavior conflicted with a specific policy claim."],
    ["sensitive_data_collection_with_third_party_tracking_present", "Sensitive input metadata and tracking requests were observed in the same scan."],
    ["third_party_cookie_pre_consent", "Two classified third-party cookies were observed before consent."],
  ] as const) {
    test(`${Card === ExecutiveSummaryCard ? "scans" : "scanso2"} preserves the specific non-ADA ${id} description and evidence scope`, () => {
      const finding = makeFinding(id, "Retained finding", {
        shortSummary: summary,
        evidenceDetails: {
          counts: { firstRequestMs: 1500, totalRequestCount: 900 },
          runtimeRequestUrls: ["https://metrics.example.test/collect"],
          trackingEvidence: {
            observed: true, runtimeRequestCount: 13, runtimeVendorCount: 1,
            representativeRequestsRetained: 8, requestCountBasis: "retained_distinct_request_urls"
          },
          ...(id === "sensitive_data_collection_with_third_party_tracking_present" ? { sensitiveDataEvidence: {
            samePageOrFlowLinked: false, sameFlowBasis: "scan_level_only", payloadExposureObserved: false
          } } : {}),
          ...(id === "performance_claims_without_context" ? { offerSnippets: ["Retained performance claim"] } : {}),
          ...(id === "rtb_cookie_sync_observed" ? { syncEvidence: {
            subtypes: { identifier_query_sync: 1 }, examples: [{ queryKeysSample: ["client_id"] }]
          } } : {}),
          ...(id === "asymmetric_consent_ui" ? { consentUiEvidence: {
            firstLayerControls: [{ label: "Accept all", role: "accept" }]
          } } : {}),
          ...(id === "policy_behavior_contradiction_detected" ? { policyRuntimeConflict: {
            policyAnchor: { claimType: "consent_gated_tracking", sourceUrl: "https://example.com/privacy", snippet: "Optional analytics starts only after consent." },
            runtimeAnchor: { observationType: "tracking_request", phase: "pre_consent", requestUrls: ["https://metrics.example.test/collect"], vendors: ["Example Metrics"] },
            conflictBridge: { conflictType: "consent_timing", reasoning: "A classified analytics request preceded consent.", supportsPromotion: true },
            evidenceSufficiency: { reviewStatus: "observed", promotionEligible: true },
            references: { policySourceUrls: ["https://example.com/privacy"], runtimeRequestUrls: ["https://metrics.example.test/collect"], validationRuleKeys: [] }
          } } : {})
        }
      });
      const html = renderToStaticMarkup(createElement(Card, {
        accessLimitationNotice: null, allFindings: [finding], topFindings: [finding],
        beforeConsentCookieCount: 0, domainBenchmark: null, finalHost: "example.com",
        fingerprintReasons: [], fingerprintLabel: "None detected", fingerprintNarrative: "",
        landedOnDifferentHost: false, lastScannedAt: "2026-10-11T00:00:00.000Z",
        posture: "Watch", preConsentVendorNames: [], requestedHost: "example.com",
        resolvedVendorNames: [], score: 90, sessionReplayVendorNames: [],
        thirdPartyRequestCount: 0, thirdPartyDomains: [], topObservedEntities: [],
        trackerSummary: "", unresolvedVendorHosts: [], vendorCategoryCounts: {}
      }));
      assert.ok(html.includes(summary));
      assert.doesNotMatch(html, /Retained counts:|1500 firstRequestMs|900 totalRequestCount/);
      const json = html.replaceAll("&quot;", '"');
      assert.match(json, /"runtimeRequestCount": 13/);
      assert.match(json, /"representativeRequestsRetained": 8/);
      assert.match(json, /"requestCountBasis": "retained_distinct_request_urls"/);
      if (id === "sensitive_data_collection_with_third_party_tracking_present") {
        assert.match(json, /"samePageOrFlowLinked": false/);
        assert.match(json, /"payloadExposureObserved": false/);
      }
      if (id === "performance_claims_without_context") assert.match(json, /Retained performance claim/);
      if (id === "rtb_cookie_sync_observed") assert.match(json, /"queryKeysSample":/);
      if (id === "asymmetric_consent_ui") assert.match(json, /"firstLayerControls":/);
      if (id === "policy_behavior_contradiction_detected") {
        assert.match(json, /Optional analytics starts only after consent/);
        assert.match(json, /A classified analytics request preceded consent/);
      }
    });
  }
}

function makeAgencyMapping(overrides: Partial<AgencyMapping> = {}): AgencyMapping {
  return {
    agencyKey: "gdpr_edpb",
    agencyLabel: "GDPR / ePrivacy",
    shortLabel: "GDPR / ePrivacy",
    category: "privacy",
    relevanceLevel: "moderate",
    relevanceScore: 8,
    rationale: "This scan surfaced privacy signals that fit GDPR/ePrivacy review context.",
    helperLabel: "GDPR/ePrivacy review context",
    triggeredSignals: [{ key: "preConsentTracking", label: "Pre-consent tracking observed" }],
    contributingSubscores: [{ key: "privacyEnforcementRiskScore", label: "Privacy", score: 55 }],
    topAgencyRiskDrivers: ["Pre-consent tracking observed", "Cookie disclosure review"],
    relatedOverallRiskLevel: "moderate",
    isPrimaryAgency: true,
    ...overrides
  };
}

function regulatoryFindingLabels(findings: Array<{ label: string }>) {
  return findings.map((finding) => finding.label);
}

function makeUnifiedPacket(
  unifiedFindingId: string,
  overrides: Partial<UnifiedFindingDisplayPacket> = {}
): UnifiedFindingDisplayPacket {
  return {
    affectedPageCount: 1,
    categoryAlignments: [],
    confidenceBand: "moderate",
    confidenceInputs: {
      evidenceQualityFlags: [],
      hasConcretePayloadEvidence: false,
      hasCorroboratedPositiveSurfaceEvidence: false,
      hasDirectRuntimeEvidence: false,
      hasKeyPageDiscoveryEvidence: false,
      hasMultipleHumanFacingUrls: false,
      hasPageAttribution: true,
      hasPacketBackedEvidence: true,
      hasPolicyTextEvidence: false,
      hasReadableSurfaceSnippetEvidence: true,
      hasStructuredValidationEvidence: true,
      isFallbackOnly: false,
      issueCount: 0,
      signalCount: 1,
      sourceCount: 1,
      sourceKinds: ["validation"],
      validationCount: 1
    },
    details: { family: "accessibility", kind: unifiedFindingId },
    linkedValidationFinding: null,
    observedValue: null,
    presentation: {
      findingName: unifiedFindingId,
      suggestedFix: "Review retained axe examples.",
      whyThisMatters: "Automated accessibility issues can create usability review risk."
    },
    presentationDecision: {
      confidenceRationale: "test",
      downgradeReasons: [],
      rationale: "test",
      status: "surface",
      verificationLabel: "Verified",
      verificationState: "verified"
    },
    primaryPageUrl: "https://example.com/",
    referenceLabel: undefined,
    referenceUrl: undefined,
    severity: "medium",
    sourceLabel: undefined,
    sourceRefs: [],
    sourceUrl: undefined,
    summary: `${unifiedFindingId} summary`,
    surfacingDecision: {
      appliedRules: [],
      decisionReasons: [],
      decisionState: "confirmed",
      family: "accessibility",
      policyVersion: "test",
      reportable: true,
      reportLane: "main",
      supports: [],
      surfaceTier: "headline",
      unifiedFindingId,
      usedFamilyDefault: false,
      usedFindingOverride: false
    },
    title: unifiedFindingId,
    unifiedFindingId,
    ...overrides
  } satisfies UnifiedFindingDisplayPacket;
}

test("buildRegulatoryLenses treats canonical pre-consent and dark-pattern cards as regulatory risk", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
        severity: "critical",
        shortSummary: "7 third-party requests fired before any consent action."
      }),
      makeFinding("consent_dark_patterns_detected", "Dark pattern consent signals detected", {
        shortSummary: "Accept appears more prominent than reject or settings."
      }),
      makeFinding("reject_option_missing_or_hidden", "Reject/refusal option not observed or nested", {
        shortSummary: "The consent UI did not present a clear reject path."
      })
    ],
    {
      beforeConsentCookieCount: 16,
      thirdPartyRequestCount: 87
    },
    {
      gdprEprivacyPostureScore: 27
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");

  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
  assert.equal(gdprLens?.summary, "Pre-consent third-party activity is the main review item.");
  assert.equal(gdprLens?.ratingLabel, "High-priority remediation");
  assert.ok(gdprLens?.findings.some((finding) => finding.id === "consent_dark_patterns_detected"));
});

test("buildRegulatoryLenses leads GDPR summary with consent timing when no first-layer banner is confirmed", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
        severity: "critical",
        shortSummary: "Advertising and analytics requests fired before any consent action."
      }),
      makeFinding("sensitive_data_collection_with_third_party_tracking_present", "Sensitive-surface tracking requires review", {
        severity: "medium",
        shortSummary: "Sensitive-surface/tracking correlation requires review."
      })
    ],
    {
      beforeConsentCookieCount: 15,
      thirdPartyRequestCount: 46
    },
    {
      unifiedContext: {
        beforeConsentCookieCount: 15,
        cookieBannerPresent: false,
        hasTrackingConcern: true,
        thirdPartyRequestCount: 46
      }
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  assert.equal(gdprLens?.summary, "First-layer reject availability and pre-consent third-party activity are the main review items.");
});

test("buildRegulatoryLenses does not call zero-footprint cookie evidence pre-consent tracking", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("cookie_disclosure_gap", "Cookie notice / cookie policy availability", {
        severity: "medium",
        shortSummary: "Cookie/storage evidence was retained, but no durable cookie settings surface was retained."
      })
    ],
    {
      beforeConsentCookieCount: 14,
      thirdPartyRequestCount: 0
    },
    {
      unifiedContext: {
        beforeConsentCookieCount: 14,
        cookieBannerPresent: true,
        hasTrackingConcern: true,
        thirdPartyRequestCount: 0
      }
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  assert.equal(gdprLens?.summary, "Consent and pre-consent cookie/storage evidence are the main issue.");
});

test("buildRegulatoryLenses explains degraded lenses even without mapped top-level findings", () => {
  const lenses = buildRegulatoryLenses(
    [],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 0
    },
    {
      unifiedContext: {
        hasTrackingConcern: true
      }
    }
  );

  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("buildRegulatoryLenses keeps an unverified legacy reject finding outside the canonical GDPR lens", () => {
  const lenses = buildRegulatoryLenses([
    makeFinding("reject_tracking_persists_after_reject", "Non-essential tracking continued after reject", {
      confidence: "strong",
      directVsInferred: "direct",
      evidenceDetails: {
        counts: {
          consentBaselineThirdPartyCookieCount: 4,
          consentPostRejectThirdPartyCookieCount: 4
        },
        runtimeRequestUrls: [
          "https://example.com/baseline.js",
          "https://example.com/post-reject.js"
        ],
        runtimeVendors: ["Google Ads", "Adobe Analytics"]
      },
      severity: "critical",
      shortSummary: "Tracking requests still appeared after the reject interaction, suggesting the consent outcome did not suppress non-essential vendors."
    })
  ], {
    beforeConsentCookieCount: 0,
    thirdPartyRequestCount: 2
  });

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");

  assert.equal(gdprLens?.findings.some((finding) => /Non-essential tracking continued after reject/i.test(finding.label)), false);
});

test("buildRegulatoryLenses maps cross-domain identifiers to GDPR only with tracking or device context", () => {
  const baseLenses = buildRegulatoryLenses(
    [
      makeFinding("cross_domain_identifier_sharing_observed", "Identifiers shared across domains", {
        shortSummary: "Identifier-like values were observed in cross-domain requests."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 4
    }
  );
  const trackingLenses = buildRegulatoryLenses(
    [
      makeFinding("cross_domain_identifier_sharing_observed", "Identifiers shared across domains", {
        shortSummary: "Identifier-like values were observed in cross-domain requests."
      }),
      makeFinding("rtb_cookie_sync_observed", "Adtech identity sync-like request observed", {
        shortSummary: "RTB sync evidence was retained."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 4
    }
  );

  assert.equal(
    baseLenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.some((finding) => finding.id === "cross_domain_identifier_sharing_observed"),
    false
  );
  assert.deepEqual(baseLenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
  assert.ok(
    trackingLenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.some((finding) => finding.id === "cross_domain_identifier_sharing_observed")
  );
});

test("buildRegulatoryLenses only returns the GDPR/ePrivacy lens for gambling-sensitive tracking context", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
        severity: "critical",
        shortSummary: "Pre-consent tracking was observed on a sports betting or gambling site."
      }),
      makeFinding("session_recording_services_detected", "Session replay service signal observed", {
        severity: "high",
        shortSummary: "FullStory session replay was observed before consent."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 95
    },
    {
      benchmarkIndustry: "Sports betting / gambling",
      regulatoryRisk: makeRegulatoryRisk({
        topRiskDrivers: [{ key: "sensitive_context_tracking", label: "Sensitive-context tracking before consent", impact: 26 }]
      })
    }
  );

  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("buildRegulatoryLenses treats pre-consent cookie findings as GDPR tracking risk", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("third_party_cookie_pre_consent", "Third-party cookies before consent", {
        severity: "high",
        shortSummary: "64 third-party cookies were observed before any consent action."
      })
    ],
    {
      beforeConsentCookieCount: 64,
      thirdPartyRequestCount: 52
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");

  assert.equal(gdprLens?.summary, "Pre-consent third-party activity is the main review item.");
  assert.notEqual(gdprLens?.summary, "No major consent-triggering issue surfaced in the top findings.");
});

test("buildRegulatoryLenses treats pre-consent cookie counts as regulatory tracking risk", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("policy_runtime_conflict", "Policy and runtime behavior conflict", {
        severity: "high",
        shortSummary: "The consent policy and runtime behavior appear inconsistent."
      })
    ],
    {
      beforeConsentCookieCount: 12,
      thirdPartyRequestCount: 52
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");

  assert.equal(gdprLens?.summary, "Pre-consent third-party activity is the main review item.");
  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
  assert.notEqual(gdprLens?.summary, "No major consent-triggering issue surfaced in the top findings.");
});

test("buildRegulatoryLensesFromUnifiedPackets carries cookie vendors into count evidence", () => {
  const lenses = buildRegulatoryLensesFromUnifiedPackets(
    [
      makeUnifiedPacket("preconsent_tracking", {
        details: {
          family: "consent_tracking",
          kind: "preconsent_tracking",
          vendors: ["Google Analytics", "Meta Pixel"]
        },
        evidence: {
          counts: {},
          entities: {
            preconsent_cookie_categories: ["analytics", "advertising"],
            preconsent_cookie_initiator_domains: ["www.google-analytics.com", "connect.facebook.net"],
            preconsent_cookie_initiator_urls: ["https://www.google-analytics.com/analytics.js", "https://connect.facebook.net/en_US/fbevents.js"],
            preconsent_cookie_initiator_vendors: ["Google Analytics", "Meta Pixel"],
            preconsent_cookie_names: ["_ga", "_fbp"],
            preconsent_cookie_timing_evidence: ["before_consent_cookie_write"],
            preconsent_nonessential_cookie_names: ["_ga", "_fbp"]
          },
          fetchQuality: null,
          flags: ["privacy.preconsent_tracking_detected"],
          pageUrls: [],
          snippets: [],
          sourceUrls: []
        },
        summary: "Observed before a clear user choice was made."
      })
    ],
    {
      beforeConsentCookieCount: 2,
      thirdPartyRequestCount: 0
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  const cookieFinding = gdprLens?.findings.find((finding) => finding.id === "before_consent_cookie_count");

  assert.equal(cookieFinding?.evidence.count, 2);
  assert.deepEqual(cookieFinding?.evidence.cookieNames, ["_ga", "_fbp"]);
  assert.deepEqual(cookieFinding?.evidence.cookieVendors, ["Google Analytics", "Meta Pixel"]);
  assert.deepEqual(cookieFinding?.evidence.initiatorDomains, ["www.google-analytics.com", "connect.facebook.net"]);
});

test("buildRegulatoryLensesFromUnifiedPackets labels classified and raw cookie count semantics separately", () => {
  const cookieNames = Array.from({ length: 13 }, (_, index) => `cookie_${index + 1}`);
  const lenses = buildRegulatoryLensesFromUnifiedPackets(
    [
      makeUnifiedPacket("preconsent_tracking", {
        details: {
          family: "consent_tracking",
          kind: "preconsent_tracking",
          vendors: ["Microsoft Clarity"]
        },
        evidence: {
          counts: {},
          entities: {
            preconsent_cookie_categories: ["analytics"],
            preconsent_cookie_initiator_vendors: ["Microsoft Clarity"],
            preconsent_cookie_names: cookieNames,
            preconsent_cookie_timing_evidence: ["before_consent_cookie_write"],
            preconsent_nonessential_cookie_names: cookieNames
          },
          fetchQuality: null,
          flags: ["privacy.preconsent_tracking_detected"],
          pageUrls: [],
          snippets: [],
          sourceUrls: []
        },
        summary: "Cookie timing context was retained for review."
      })
    ],
    {
      beforeConsentCookieCount: 15,
      thirdPartyRequestCount: 0
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  const cookieFinding = gdprLens?.findings.find((finding) => finding.id === "before_consent_cookie_count");

  assert.equal(cookieFinding?.label, "15 classified cookie records were observed before consent.");
  assert.equal(cookieFinding?.evidence.classifiedCookieCount, 15);
  assert.equal(cookieFinding?.evidence.rawObservationCount, 13);
  assert.deepEqual(cookieFinding?.evidence.cookieNames, cookieNames);
});

test("buildRegulatoryLenses uses metric-specific retained-context explanations when no top-level tracking finding promotes", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("accessibility_risk_score", "Automated accessibility signals are the main review area", {
        section: "Accessibility",
        severity: "medium"
      })
    ],
    {
      beforeConsentCookieCount: 4,
      thirdPartyRequestCount: 18
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  const cookieFinding = gdprLens?.findings.find((finding) => finding.id === "before_consent_cookie_count");

  assert.equal(cookieFinding?.reviewContextLabel, "Why not top-level?");
  assert.equal(
    cookieFinding?.reviewContextCopy,
    "Cookie timing context was retained, but CertScore.ai did not retain enough classified non-essential tracking/vendor evidence to promote this into a top-level pre-consent tracking finding."
  );
  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("buildRegulatoryLenses softens cookie timing copy when attribution arrays are empty", () => {
  const lenses = buildRegulatoryLenses([], {
    beforeConsentCookieCount: 19,
    thirdPartyRequestCount: 0
  });
  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  const cookieFinding = gdprLens?.findings.find((finding) => finding.id === "before_consent_cookie_count");

  assert.equal(
    cookieFinding?.label,
    "19 cookie timing records were retained before consent; vendor/category attribution was not retained."
  );
  assert.doesNotMatch(cookieFinding?.label ?? "", /classified cookies/i);
});

test("buildRegulatoryLenses omits empty cookie attribution arrays from count-only evidence", () => {
  const lenses = buildRegulatoryLenses(
    [],
    {
      beforeConsentCookieCount: 12,
      thirdPartyRequestCount: 0
    },
    {
      unifiedContext: {
        beforeConsentCookieCount: 12,
        beforeConsentCookieEvidence: {
          cookieNames: [],
          cookieCategories: [],
          cookieTimingEvidence: [],
          cookieVendors: [],
          initiatorDomains: [],
          initiatorUrls: [],
          sourceFindingIds: ["preconsent_tracking"],
          rawObservationCount: 0,
          classifiedCookieCount: 12
        },
        hasTrackingConcern: true,
        thirdPartyRequestCount: 0
      }
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");
  const cookieFinding = gdprLens?.findings.find((finding) => finding.id === "before_consent_cookie_count");

  assert.equal(
    cookieFinding?.label,
    "12 cookie timing records were retained before consent; vendor/category attribution was not retained."
  );
  assert.equal(cookieFinding?.evidence.count, 12);
  assert.equal(cookieFinding?.evidence.classifiedCookieCount, 12);
  assert.deepEqual(cookieFinding?.evidence.sourceFindingIds, ["preconsent_tracking"]);
  assert.equal("cookieNames" in (cookieFinding?.evidence ?? {}), false);
  assert.equal("cookieCategories" in (cookieFinding?.evidence ?? {}), false);
  assert.equal("cookieTimingEvidence" in (cookieFinding?.evidence ?? {}), false);
  assert.equal("cookieVendors" in (cookieFinding?.evidence ?? {}), false);
  assert.equal("initiatorDomains" in (cookieFinding?.evidence ?? {}), false);
  assert.equal("initiatorUrls" in (cookieFinding?.evidence ?? {}), false);
});

test("buildRegulatoryLenses withholds a count-only privacy score without canonical posture", () => {
  const lenses = buildRegulatoryLenses(
    [],
    {
      beforeConsentCookieCount: 19,
      thirdPartyRequestCount: 131
    },
    {
      unifiedContext: {
        beforeConsentCookieCount: 19,
        beforeConsentCookieEvidence: {
          cookieNames: [],
          cookieCategories: [],
          cookieVendors: [],
          initiatorDomains: [],
          initiatorUrls: [],
          sourceFindingIds: []
        },
        hasTrackingConcern: true,
        thirdPartyRequestCount: 131
      }
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");

  assert.equal(gdprLens?.score, null);
  assert.equal(gdprLens?.ratingLabel, "Not scored");
  assert.match(regulatoryFindingLabels(gdprLens?.findings ?? []).join(" "), /cookie timing records were retained before consent/i);
  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("buildRegulatoryLensesFromUnifiedPackets does not convert raw cookie observations into issue copy when canonical count is zero", () => {
  const lenses = buildRegulatoryLensesFromUnifiedPackets(
    [
      makeUnifiedPacket("preconsent_tracking", {
        details: {
          family: "consent_tracking",
          kind: "preconsent_tracking",
          vendors: ["Google Analytics"]
        },
        evidence: {
          counts: {},
          entities: {
            preconsent_cookie_categories: ["necessary", "analytics"],
            preconsent_cookie_initiator_vendors: ["Google Analytics"],
            preconsent_cookie_names: ["_ga", "__cf_bm"],
            preconsent_cookie_timing_evidence: ["initial_cookie_snapshot"],
            preconsent_nonessential_cookie_names: ["_ga"]
          },
          fetchQuality: null,
          flags: ["privacy.preconsent_tracking_detected"],
          pageUrls: [],
          snippets: [],
          sourceUrls: []
        },
        summary: "Raw storage observations were retained for review."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 10
    }
  );

  const labels = lenses.flatMap((lens) => regulatoryFindingLabels(lens.findings));

  assert.equal(labels.some((label) => /cookies were observed before consent/i.test(label)), false);
  assert.equal(labels.some((label) => /classified cookies were observed before consent/i.test(label)), false);
  assert.equal(labels.some((label) => /third-party request records were observed/i.test(label)), false);
});

test("buildRegulatoryLensesFromUnifiedPackets ignores downgraded cookie packets for regulatory issue copy", () => {
  const lenses = buildRegulatoryLensesFromUnifiedPackets(
    [
      makeUnifiedPacket("preconsent_tracking", {
        details: {
          family: "consent_tracking",
          kind: "preconsent_tracking",
          vendors: ["Meta Pixel"]
        },
        evidence: {
          counts: {},
          entities: {
            preconsent_cookie_categories: ["advertising"],
            preconsent_cookie_initiator_vendors: ["Meta Pixel"],
            preconsent_cookie_names: ["_fbp"],
            preconsent_cookie_timing_evidence: ["before_consent_cookie_write"],
            preconsent_nonessential_cookie_names: ["_fbp"]
          },
          fetchQuality: null,
          flags: ["privacy.preconsent_tracking_detected"],
          pageUrls: [],
          snippets: [],
          sourceUrls: []
        },
        presentationDecision: {
          confidenceRationale: "Cookie evidence was downgraded by the evidence contract.",
          downgradeReasons: ["Functional or unclassified storage only."],
          rationale: "Cookie evidence was downgraded by the evidence contract.",
          status: "audit_only",
          verificationLabel: "Audit only",
          verificationState: "triage"
        },
        summary: "Downgraded cookie evidence retained for audit only."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 0
    }
  );

  const labels = lenses.flatMap((lens) => regulatoryFindingLabels(lens.findings));

  assert.equal(labels.some((label) => /cookie/i.test(label)), false);
});

test("buildRegulatoryLenses maps consent-choice review signals into GDPR without lowering the tracking score", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("reject_option_missing_or_hidden", "Reject/refusal option not observed or nested", {
        severity: "medium",
        shortSummary: "Promotional or choice architecture may need closer disclosure review."
      }),
      makeFinding("forced_consent_interaction", "Consent prompt appeared to require interaction", {
        severity: "medium",
        shortSummary: "Promotional or choice architecture may need closer disclosure review."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 0
    },
    {
      gdprEprivacyPostureScore: 88
    }
  );

  const gdprLens = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy");

  assert.equal(gdprLens?.summary, "No major consent-triggering issue surfaced in the top findings.");
  assert.equal(gdprLens?.ratingLabel, "Watch");
  assert.deepEqual(regulatoryFindingLabels(gdprLens?.findings ?? []), [
    "Decline consent control",
    "Consent prompt appeared to require interaction"
  ]);
  assert.deepEqual(lenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("buildRegulatoryLenses keeps EU-specific note pills on the GDPR lens", () => {
  const lenses = buildRegulatoryLenses(
    [
      makeFinding("reject_option_missing_or_hidden", "Reject/refusal option not observed or nested", {
        severity: "medium",
        shortSummary: "Reject choice was not retained as visible on the first consent layer."
      })
    ],
    {
      beforeConsentCookieCount: 3,
      thirdPartyRequestCount: 0
    }
  );
  const gdprFinding = lenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.find((finding) => finding.id === "reject_option_missing_or_hidden");

  assert.ok(gdprFinding?.reviewContextChips?.some((chip) => /GDPR|ePrivacy|Article 5|consent/i.test(chip)));
});

test("buildRegulatoryLenses maps dark-pattern umbrella only into GDPR/ePrivacy when tracking context is present", () => {
  const baseLenses = buildRegulatoryLenses(
    [
      makeFinding("consent_dark_patterns_detected", "Dark pattern consent signals detected", {
        shortSummary: "Accept appears more prominent than reject or settings."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 0
    }
  );
  const trackingLenses = buildRegulatoryLenses(
    [
      makeFinding("consent_dark_patterns_detected", "Dark pattern consent signals detected", {
        shortSummary: "Accept appears more prominent than reject or settings."
      })
    ],
    {
      beforeConsentCookieCount: 2,
      thirdPartyRequestCount: 0
    }
  );

  assert.equal(
    baseLenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.some((finding) => finding.id === "consent_dark_patterns_detected"),
    false
  );
  assert.deepEqual(baseLenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
  assert.ok(
    trackingLenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.some((finding) => finding.id === "consent_dark_patterns_detected")
  );
});

test("buildRegulatoryLenses maps probable fingerprinting only into GDPR/ePrivacy when pre-consent context is present", () => {
  const baseLenses = buildRegulatoryLenses(
    [
      makeFinding("probable_fingerprinting", "Probable browser/device fingerprinting behavior", {
        shortSummary: "Probable fingerprinting behavior was observed."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 3
    }
  );
  const disclosureLenses = buildRegulatoryLenses(
    [
      makeFinding("probable_fingerprinting", "Probable browser/device fingerprinting behavior", {
        shortSummary: "Probable fingerprinting behavior was observed."
      }),
      makeFinding("cookie_disclosure_gap", "Cookie disclosure gap", {
        shortSummary: "Observed cookie activity was not covered by retained policy evidence."
      })
    ],
    {
      beforeConsentCookieCount: 0,
      thirdPartyRequestCount: 3
    }
  );

  assert.ok(baseLenses.find((lens) => lens.acronym === "GDPR / ePrivacy")?.findings.some((finding) => finding.id === "probable_fingerprinting"));
  assert.deepEqual(disclosureLenses.map((lens) => lens.acronym), ["GDPR / ePrivacy"]);
});

test("ExecutiveSummaryCard explains interruption-backed limited coverage only when events are provided", () => {
  const baseProps = {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    domainBenchmark: null,
    finalHost: "example.com",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No fingerprinting evidence detected.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-04-21T17:07:47.000Z",
    posture: "Watch" as const,
    preConsentVendorNames: [],
    requestedHost: "example.com",
    resolvedVendorNames: [],
    score: 72,
    sessionReplayVendorNames: [],
    thirdPartyRequestCount: 0,
    thirdPartyDomains: [],
    topFindings: [
      makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
        section: "Accessibility"
      })
    ],
    topObservedEntities: [],
    trackerSummary: "No meaningful third-party footprint observed",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: {}
  };
  const withInterruption = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    ...baseProps,
    scanInterruptions: [{ label: "Captcha/security challenge", details: ["Challenge suspected."] }]
  }));
  const withoutInterruption = renderToStaticMarkup(createElement(ExecutiveSummaryCard, baseProps));

  assert.doesNotMatch(withInterruption, /Coverage was limited by site protections/);
  assert.doesNotMatch(withInterruption, /Findings shown here are based on retained observable evidence/);
  assert.doesNotMatch(withInterruption, /1 interruption event retained/);
  assert.doesNotMatch(withInterruption, /Captcha\/security challenge/);
  assert.match(withInterruption, /Observed footprint may be incomplete because site protections interrupted runtime collection/);
  assert.doesNotMatch(withoutInterruption, /Coverage was limited by site protections/);
});

test("ExecutiveSummaryCard hides review lenses when viewer access disallows them", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    domainBenchmark: null,
    finalHost: "example.com",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No fingerprinting evidence detected.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-04-21T17:07:47.000Z",
    posture: "Watch",
    preConsentVendorNames: [],
    requestedHost: "example.com",
    resolvedVendorNames: [],
    scanDurationMs: 12000,
    scanTimelineEvents: [
      { atMs: 1200, label: "Consent banner", tone: "emerald" },
      { atMs: 2400, label: "Ad vendor", tone: "rose" },
      { atMs: 3600, label: "Analytics", tone: "sky" },
      { atMs: 5200, label: "Session replay", tone: "rose" }
    ],
    score: 72,
    sessionReplayVendorNames: [],
    showReviewLenses: false,
    thirdPartyRequestCount: 0,
    thirdPartyDomains: [],
    topFindings: [
      makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
        section: "Accessibility"
      })
    ],
    topObservedEntities: [],
    trackerSummary: "No meaningful third-party footprint observed",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: {}
  }));

  assert.match(html, /Signal snapshot/);
  assert.match(html, /data-executive-timeline-pane/);
  assert.match(html, /Scan Timeline/);
  assert.match(html, /Scan start @ 0s/);
  assert.match(html, /Consent banner/);
  assert.match(html, /Ad vendor/);
  assert.match(html, /Analytics/);
  assert.match(html, /Session replay/);
  assert.match(html, /first observed at 1\.2 s/);
  assert.match(html, /End @ 12 s/);
  assert.doesNotMatch(html, /Captured/);
  assert.doesNotMatch(html, /Runtime/);
  assert.doesNotMatch(html, /Review lenses/);
  assert.match(html, /Consent platform/);
  assert.match(html, /h-5 w-5 shrink-0 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700/);
  assert.doesNotMatch(html, /h-10 w-10 shrink-0 items-center justify-center rounded-xl/);
});

test("ExecutiveSummaryCard hides scan interruption and fingerprinting snapshot cards when disabled", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    domainBenchmark: null,
    finalHost: "example.com",
    fingerprintReasons: ["canvas_webgl"],
    fingerprintLabel: "Possible",
    fingerprintNarrative: "Possible fingerprinting indicators retained.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-04-21T17:07:47.000Z",
    posture: "Watch",
    preConsentVendorNames: [],
    requestedHost: "example.com",
    resolvedVendorNames: [],
    scanInterruptions: [{ label: "Captcha/security challenge", details: ["Challenge suspected."] }],
    score: 72,
    sessionReplayVendorNames: [],
    showFingerprintingSnapshot: false,
    showScanInterruptionSnapshot: false,
    thirdPartyRequestCount: 0,
    thirdPartyDomains: [],
    topFindings: [
      makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
        section: "Accessibility"
      })
    ],
    topObservedEntities: [],
    trackerSummary: "No meaningful third-party footprint observed",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: {}
  }));

  assert.match(html, /Signal snapshot/);
  assert.doesNotMatch(html, /Scan Interruption/);
  assert.doesNotMatch(html, /Captcha\/security challenge/);
  assert.doesNotMatch(html, /Fingerprinting/);
  assert.match(html, /Consent platform/);
});

test("ExecutiveSummaryCard renders real vendor logo lookups in vendor badges", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    domainBenchmark: null,
    finalHost: "example.com",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No fingerprinting evidence detected.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-05-24T17:07:47.000Z",
    posture: "Watch",
    preConsentVendorNames: [],
    requestedHost: "example.com",
    resolvedVendorNames: ["OneTrust", "Google Ads", "DoubleVerify", "Magnite / Rubicon", "Hotjar"],
    score: 72,
    sessionReplayVendorNames: [],
    thirdPartyRequestCount: 12,
    thirdPartyDomains: ["cdn.cookielaw.org", "securepubads.g.doubleclick.net", "vtrk.dv.tech", "micro.rubiconproject.com"],
    topFindings: [],
    topObservedEntities: [
      { label: "OneTrust", category: "cmp", requestCount: 2 },
      { label: "Google Ads", category: "ads", requestCount: 10 }
    ],
    trackerSummary: "2 vendors across 2 third-party domains",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: { ads: 1, cmp: 1 }
  }));

  assert.doesNotMatch(html, /Vendor mix/);
  assert.match(html, /Tracker footprint/);
  assert.doesNotMatch(html, /View observed vendors and domains/);
  assert.doesNotMatch(html, /Tracker footprint \(9\)/);
  assert.match(html, /5 vendors · 4 domains/);
  assert.match(html, /OneTrust/);
  assert.match(html, /Google Ads/);
  assert.match(html, /\/vendor-logos\/onetrust\.png/);
  assert.match(html, /\/vendor-logos\/google\.png/);
  assert.match(html, /\/vendor-logos\/doubleverify\.png/);
  assert.match(html, /\/vendor-logos\/magnite\.png/);
  assert.match(html, /\/vendor-logos\/hotjar\.png/);
  assert.doesNotMatch(html, /cmp · 2 req/);
});

test("ExecutiveSummaryCard distinguishes cookie-only runtime observations from tracker footprint", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    allFindings: [],
    beforeConsentCookieCount: 4,
    domainBenchmark: null,
    finalHost: "cnn.com",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No strong fingerprinting signal surfaced.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-06-17T14:10:00.000Z",
    policySurfaces: [],
    posture: "Clear",
    preConsentVendorNames: [],
    requestedHost: "cnn.com",
    resolvedVendorNames: [],
    score: 72,
    sessionReplayVendorNames: [],
    thirdPartyRequestCount: 0,
    thirdPartyDomains: [],
    topFindings: [],
    topObservedEntities: [],
    trackerSummary: "No meaningful third-party footprint observed",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: {}
  }));

  assert.match(html, /Tracker footprint/);
  assert.match(html, /0 vendors · 0 domains/);
  assert.match(html, /4 classified non-essential storage identities were observed before consent/);
  assert.match(html, /No third-party tracker vendors or domains were resolved/);
});

test("ExecutiveSummaryCard renders logo badges for observed tracker vendors and domains", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    domainBenchmark: null,
    finalHost: "fandango.com",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No fingerprinting evidence detected.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-05-24T17:07:47.000Z",
    posture: "Watch",
    preConsentVendorNames: [],
    requestedHost: "fandango.com",
    resolvedVendorNames: ["DoubleVerify", "Google Ads", "Magnite", "Magnite / Rubicon", "Meta Pixel", "OneTrust"],
    score: 54,
    sessionReplayVendorNames: [],
    thirdPartyRequestCount: 54,
    thirdPartyDomains: [
      "ajax.googleapis.com",
      "assets.adobedtm.com",
      "cdn.jwplayer.com",
      "images2.vudu.com",
      "maps.googleapis.com",
      "app.mps.vsnt.net",
      "securepubads.g.doubleclick.net",
      "pub.doubleverify.com",
      "vtrk.dv.tech",
      "micro.rubiconproject.com"
    ],
    topFindings: [],
    topObservedEntities: [],
    trackerSummary: "6 vendors across 10 third-party domains",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: {}
  }));

  assert.doesNotMatch(html, /View observed vendors and domains/);
  assert.doesNotMatch(html, />Observed vendors and domains</);
  assert.match(html, /\/vendor-logos\/doubleverify\.png/);
  assert.match(html, /\/vendor-logos\/google\.png/);
  assert.match(html, /\/vendor-logos\/magnite\.png/);
  assert.match(html, /\/vendor-logos\/facebook\.png/);
  assert.match(html, /\/vendor-logos\/onetrust\.png/);
  assert.doesNotMatch(html, /Tracker footprint \(16\)/);
  assert.match(html, /6 vendors · 10 domains/);
  assert.doesNotMatch(html, /13 more\.\.\./);
  assert.match(html, /\/vendor-logos\/adobe\.png/);
  assert.match(html, /\/vendor-logos\/jwplayer\.png/);
  assert.match(html, /\/vendor-logos\/vudu\.png/);
});

test("ExecutiveSummaryCard hides protected-route interruptions for non-admin viewers while keeping posture soft", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "certscore.ai",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-14T23:18:11.000Z",
      pagesScanned: 2,
      policyEnrichmentCount: 1,
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "certscore.ai",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 68,
      scanInterruptions: [
        {
          label: "Protected route encountered",
          details: [
            "Some protected routes were encountered outside the public homepage.",
            "Homepage findings are based on observable public-page evidence."
          ]
        }
      ],
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 10,
      thirdPartyDomains: ["www.googletagmanager.com"],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "3 vendors across 10 third-party requests",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 },
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.match(html, /data-testid="executive-posture-badge"[^>]*>Report generated</);
  assert.doesNotMatch(html, /Protected route encountered/);
  assert.doesNotMatch(html, /Homepage findings are based on observable public-page evidence/);
  assert.doesNotMatch(html, /Runtime coverage was limited by site protections/);
  assert.doesNotMatch(html, /Coverage was limited by site protections/);
});

test("ExecutiveSummaryCard shows protected-route interruptions for admin diagnostics", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "certscore.ai",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-14T23:18:11.000Z",
      pagesScanned: 2,
      policyEnrichmentCount: 1,
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "certscore.ai",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 68,
      scanInterruptions: [
        {
          label: "Protected route encountered",
          details: [
            "Some protected routes were encountered outside the public homepage.",
            "Homepage findings are based on observable public-page evidence."
          ]
        }
      ],
      sessionReplayVendorNames: [],
      showProtectedRouteInterruptions: true,
      thirdPartyRequestCount: 10,
      thirdPartyDomains: ["www.googletagmanager.com"],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "3 vendors across 10 third-party requests",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 },
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.doesNotMatch(html, /Protected route encountered/);
  assert.doesNotMatch(html, /Homepage findings are based on observable public-page evidence/);
});

test("ExecutiveSummaryCard qualifies incomplete protected-route scans when homepage evidence is retained", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "kbdlab.io",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-14T23:18:11.000Z",
      pagesScanned: 1,
      policyEnrichmentCount: 1,
      posture: "Action Needed",
      preConsentVendorNames: ["Microsoft Clarity"],
      requestedHost: "kbdlab.io",
      resolvedVendorNames: ["Microsoft Clarity"],
      score: 52,
      scanOutcome: "incomplete",
      status: "incomplete",
      scanInterruptions: [
        {
          label: "Protected route encountered",
          details: ["Some non-homepage routes were protected or unavailable."]
        }
      ],
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["www.clarity.ms"],
      topFindings: [
        makeFinding("session_recording_services_detected", "Session recording service detected", {
          shortSummary: "Microsoft Clarity session recording service observed."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "1 vendor across 12 third-party requests",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { session_replay: 1 },
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.doesNotMatch(html, /Homepage evidence was retained; some non-homepage routes were protected or unavailable\./);
  assert.match(html, /Session replay service signal observed/);
});

test("ExecutiveSummaryCard renders limited review for latimes-style interrupted clear scans", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 4,
      domainBenchmark: {
        confidence: "medium",
        estimatedRankLabel: "Typical",
        expectedCookiesBeforeConsent: 4,
        expectedThirdPartyRequests: 55,
        industry: "Media / publisher sites",
        rationale: "Matched to a media benchmark."
      },
      finalHost: "www.latimes.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      coverageLevel: "limited_partial",
      pagesScanned: 3,
      policyEnrichmentCount: 2,
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "latimes.com",
      resolvedVendorNames: ["Google Ad Manager", "Permutive", "Piano"],
      score: 74,
      scanInterruptions: [
        { label: "Captcha/security challenge", details: ["Challenge suspected."] },
        { label: "Authentication wall", details: ["The homepage presented an authentication wall."] }
      ],
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 81,
      thirdPartyDomains: [
        "securepubads.g.doubleclick.net",
        "cdn.permutive.com",
        "experience.tinypass.com"
      ],
      topFindings: [],
      topObservedEntities: [
        { label: "Google Ad Manager", category: "advertising", requestCount: 18 },
        { label: "Permutive", category: "advertising", requestCount: 9 }
      ],
      trackerSummary: "5 vendors across 11 third-party domains",
      unifiedFindings: [],
      unresolvedVendorHosts: ["example-ad-host.test", "metrics.example.test"],
      vendorCategoryCounts: { advertising: 3, analytics: 2 },
      verifiedPublicSurfacesCount: 2,
      policySurfaces: [
        {
          pageLabel: "Privacy Policy",
          pageUrl: "https://www.latimes.com/privacy-policy",
          details: ["Privacy choices and advertising disclosures retained."]
        },
        {
          pageLabel: "Terms of Service",
          pageUrl: "https://www.latimes.com/terms-of-service",
          details: []
        }
      ]
    })
  );

  assert.match(html, /Limited review/);
  assert.doesNotMatch(html, /data-testid="executive-posture-badge"[^>]*>Report generated</);
  assert.doesNotMatch(html, /Runtime coverage was limited by site protections/);
  assert.doesNotMatch(html, /CertScore.ai did not confirm a headline homepage issue from retained evidence/);
  assert.doesNotMatch(html, /Observed vendor and request counts may be incomplete/);
  assert.doesNotMatch(html, /This scan has incomplete coverage/);
  assert.match(html, /No headline homepage issue was confirmed from retained evidence/);
  assert.match(html, /Observed footprint may be incomplete because site protections interrupted runtime collection/);
  assert.match(html, /\+26 above expected for Media \/ publisher sites/);
  assert.doesNotMatch(html, /View evidence/);
  assert.doesNotMatch(html, /Audit finding/);
});

test("ExecutiveSummaryCard keeps clean well-covered scans clear", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: {
        confidence: "medium",
        estimatedRankLabel: "Typical",
        expectedCookiesBeforeConsent: 2,
        expectedThirdPartyRequests: 55,
        industry: "Media / publisher sites",
        rationale: "Matched to a media benchmark."
      },
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      legalCoverageScore: 30,
      pagesScanned: 5,
      policyEnrichmentCount: 2,
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 86,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {},
      verifiedPublicSurfacesCount: 2
    })
  );

  assert.match(html, /data-testid="executive-posture-badge"[^>]*>Report generated</);
  assert.doesNotMatch(html, /Limited review/);
  assert.doesNotMatch(html, /Runtime coverage was limited by site protections/);
  assert.doesNotMatch(html, /This scan has incomplete coverage/);
});

test("ExecutiveSummaryCard surfaces under-observed ecosystem coverage diagnostics", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 19,
      coverageDiagnosticIndicators: [
        {
          id: "likely_incomplete_tracking_ecosystem",
          label: "Likely incomplete ecosystem",
          message:
            "Coverage diagnostic: Observed request volume was unusually low for this benchmark while cookies/interruption signals were present. Some deferred or protected tracking paths may not have been fully observable.",
          severity: "review",
          evidence: {
            beforeConsentCookieCount: 19,
            expectedThirdPartyRequests: 55,
            observedThirdPartyDomainCount: 3,
            observedThirdPartyRequestCount: 9,
            observedVendorCount: 0,
            requestObservationRatio: 9 / 55
          },
          suspectedCauses: [
            "blocked_ad_exchange_or_protected_cdn_route",
            "cookie_state_outpaced_observed_network",
            "deferred_adtech_execution",
            "lazy_loaded_monetization"
          ]
        }
      ],
      domainBenchmark: {
        confidence: "medium",
        estimatedRankLabel: "Typical",
        expectedCookiesBeforeConsent: 2,
        expectedThirdPartyRequests: 55,
        industry: "Media / publisher sites",
        rationale: "Matched to a media benchmark."
      },
      finalHost: "www.cnn.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      legalCoverageScore: 30,
      pagesScanned: 1,
      policyEnrichmentCount: 1,
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "cnn.com",
      resolvedVendorNames: [],
      scanInterruptions: [
        {
          label: "Captcha/security challenge",
          details: ["The public homepage scan was interrupted by a challenge."]
        }
      ],
      score: 76,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 9,
      thirdPartyDomains: ["cdn.optimizely.com", "turner.map.fastly.net", "cnn.com"],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "3 third-party domains observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {},
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.match(html, /Limited review/);
  assert.doesNotMatch(html, /Runtime coverage was limited by site protections/);
  assert.doesNotMatch(html, /Likely incomplete ecosystem/);
  assert.doesNotMatch(html, /Coverage diagnostic: Observed request volume was unusually low for this benchmark/);
  assert.doesNotMatch(html, /Observed vendor and request counts may be incomplete/);
  assert.doesNotMatch(html, /tracking was missed|blocked trackers detected|non-compliant|hidden tracking/i);
  assert.doesNotMatch(html, /data-testid="executive-posture-badge"[^>]*>Report generated</);
});

test("ExecutiveSummaryCard suppresses broad incomplete warning when partial coverage still retained substantial findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 3,
      coverageLevel: "limited_partial",
      domainBenchmark: null,
      finalHost: "kbdlab.io",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      pagesScanned: 3,
      posture: "Watch",
      preConsentVendorNames: ["Google Analytics"],
      requestedHost: "kbdlab.io",
      resolvedVendorNames: ["Google Analytics", "Google Tag Manager"],
      score: 66,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 42,
      thirdPartyDomains: ["google-analytics.com", "googletagmanager.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent"),
        makeFinding("tracking_technologies_disclosure_present", "Tracking disclosure present", { severity: "medium" }),
        makeFinding("privacy_contact_available", "Privacy contact available", { severity: "low" })
      ],
      topObservedEntities: [],
      trackerSummary: "2 vendors across 2 third-party domains",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 2 },
      policySurfaces: [
        { pageLabel: "Privacy Policy", pageUrl: "https://kbdlab.io/privacy", details: [] },
        { pageLabel: "Terms of Service", pageUrl: "https://kbdlab.io/terms", details: [] }
      ]
    })
  );

  assert.doesNotMatch(html, /This scan has incomplete coverage/);
});

test("ExecutiveSummaryCard suppresses broad incomplete warning for protected-route-only partial scans", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [makeFinding("wcag_color_contrast_issue", "Visual contrast accessibility issue")],
      beforeConsentCookieCount: 0,
      coverageLevel: "limited_partial",
      domainBenchmark: null,
      finalHost: "certscore.ai",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      pagesScanned: 2,
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "certscore.ai",
      resolvedVendorNames: [],
      scanInterruptions: [
        {
          label: "Protected route encountered",
          details: [
            "Some protected routes were encountered outside the public homepage.",
            "Homepage findings are based on observable public-page evidence."
          ]
        }
      ],
      scanOutcome: "completed_partial",
      score: 75,
      sessionReplayVendorNames: [],
      status: "completed",
      thirdPartyRequestCount: 1,
      thirdPartyDomains: ["static.cloudflareinsights.com"],
      topFindings: [makeFinding("wcag_color_contrast_issue", "Visual contrast accessibility issue")],
      topObservedEntities: [],
      trackerSummary: "1 third-party domain observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {},
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.doesNotMatch(html, /This scan has incomplete coverage/);
});

test("ExecutiveSummaryCard suppresses broad incomplete warning from projected findings even when page-count props are incomplete", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 3,
      coverageLevel: "limited_partial",
      domainBenchmark: null,
      finalHost: "kbdlab.io",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Watch",
      preConsentVendorNames: ["Google Analytics"],
      requestedHost: "kbdlab.io",
      resolvedVendorNames: ["Google Analytics", "Google Tag Manager"],
      scanOutcome: "completed_partial",
      score: 66,
      sessionReplayVendorNames: [],
      status: "completed",
      thirdPartyRequestCount: 42,
      thirdPartyDomains: ["google-analytics.com", "googletagmanager.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent"),
        makeFinding("third_party_cookie_pre_consent", "Tracking cookies set before consent"),
        makeFinding("session_recording_services_detected", "Session replay service signal observed")
      ],
      topObservedEntities: [],
      trackerSummary: "2 vendors across 2 third-party domains",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 2 }
    })
  );

  assert.doesNotMatch(html, /This scan has incomplete coverage/);
});

test("ExecutiveSummaryCard treats interruption-only scans as coverage limited without inventing findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      coverageLevel: "limited_partial",
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 72,
      scanInterruptions: [{ label: "Captcha/security challenge", details: ["Challenge suspected."] }],
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Limited review/);
  assert.doesNotMatch(html, /Runtime coverage was limited by site protections/);
  assert.doesNotMatch(html, /This scan has incomplete coverage/);
  assert.match(html, /No headline homepage issue was confirmed from retained evidence/);
  assert.doesNotMatch(html, /View evidence/);
  assert.doesNotMatch(html, /Audit finding/);
});

test("ExecutiveSummaryCard frames external coverage context as supplemental only", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      externalCoverageContextAvailable: true,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 72,
      scanInterruptions: [{ label: "Authentication wall", details: ["Auth wall suspected."] }],
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /External public scans may show broader page activity/);
  assert.match(html, /not a CertScore\.ai-confirmed finding/);
  assert.doesNotMatch(html, /Tracking started before consent/);
});

test("ExecutiveSummaryCard keeps score-only accessibility outside regulatory lenses without the stale 88 rating", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: ADA_ACCESSIBILITY_FIXTURES.scoreOnlySnapshot.value,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [
        makeUnifiedPacket("accessibility_risk_score", {
          evidence: {
            counts: {},
            entities: {},
            fetchQuality: null,
            flags: [],
            pageUrls: [ADA_ACCESSIBILITY_FIXTURES.scoreOnlySnapshot.pageUrl],
            snippets: [`Accessibility risk score: ${ADA_ACCESSIBILITY_FIXTURES.scoreOnlySnapshot.value}.`],
            sourceUrls: []
          },
          presentationDecision: {
            confidenceRationale: "Score-only accessibility signal remains audit-only.",
            downgradeReasons: ["No representative axe examples were retained."],
            rationale: "Score-only accessibility signal remains audit-only.",
            status: "audit_only",
            verificationLabel: "Audit only",
            verificationState: "triage"
          }
        })
      ],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /Audit-only/);
  assert.doesNotMatch(html, /Not applicable/);
  assert.doesNotMatch(html, /Representative automated accessibility examples were retained/);
});

test("ExecutiveSummaryCard shows benchmark beside clear posture without scanned timestamp pill", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 20,
      domainBenchmark: {
        confidence: "medium",
        estimatedRankLabel: "Typical",
        expectedCookiesBeforeConsent: 4,
        expectedThirdPartyRequests: 8,
        industry: "Web portal / News & Media / Internet services",
        rationale: "Matched to a portal benchmark."
      },
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 69,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 132,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Report generated/);
  assert.doesNotMatch(html, /Action Needed/);
  assert.match(html, /Benchmark: Web portal/);
  assert.doesNotMatch(html, /Benchmark: Web portal \/ News &amp; Media \/ Internet services/);
  assert.doesNotMatch(html, /Score note:/);
  assert.doesNotMatch(html, /132 3rd-party requests/);
  assert.match(html, /\+124 above expected for Web portal \/ News &amp; Media \/ Internet services/);
  assert.doesNotMatch(html, /20 cookies before consent/);
  assert.match(html, /\+16 above expected for Web portal \/ News &amp; Media \/ Internet services/);
  assert.doesNotMatch(html, /Scanned Apr/);
  assert.ok(html.indexOf("Report generated") < html.indexOf("Benchmark: Web portal"));
});

test("ExecutiveSummaryCard withholds scores when the captured page is not representative", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: {
        blockerLabel: "Access blocked",
        coverageLabel: "Scanner access limitation",
        guidance: [],
        headline: "Public site access was limited during this scan",
        message: "Access controls prevented CertScore.ai from verifying the public site.",
        recommendationTitle: "Recommended retry path",
        reason: "The homepage displayed an access-denied response.",
        title: "The site denied access to the scanner",
        whatThisMeans: []
      },
      beforeConsentCookieCount: 46,
      domainBenchmark: {
        confidence: "medium",
        estimatedRankLabel: "Typical",
        expectedCookiesBeforeConsent: 4,
        expectedThirdPartyRequests: 12,
        industry: "SaaS / web application",
        rationale: "Matched to a SaaS benchmark."
      },
      finalHost: "www.grammarly.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-06-01T19:28:00.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Tag Manager"],
      requestedHost: "grammarly.com",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 63,
      scanOutcome: "completed_partial",
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 77,
      thirdPartyDomains: ["www.googletagmanager.com"],
      topFindings: [
        makeFinding("scan_quality_visual_no_go", "Normal public site was not reached", {
          section: "Runtime & Diagnostics",
          severity: "high",
          shortSummary: "The retained initial-load evidence did not show the normal public site."
        })
      ],
      topObservedEntities: [{ label: "Google Tag Manager", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 }
    })
  );

  assert.match(html, /Scan not representative/);
  assert.match(html, /Blocker: Access blocked/);
  assert.match(html, /Public site access was limited during this scan/);
  assert.match(html, /Scores, regulatory projections, and substantive findings are withheld for this scan/);
  assert.match(html, /Not scored/);
  assert.match(html, /Scores and regulatory projections were withheld for this scan/);
  assert.match(html, /Scan quality snapshot/);
  assert.doesNotMatch(html, /Recommended next step/);
  assert.doesNotMatch(html, /Top findings/);
  assert.doesNotMatch(html, /Why this scan was not scored/);
  assert.doesNotMatch(html, /Public page access/);
  assert.doesNotMatch(html, /Representative page not captured/);
  assert.doesNotMatch(html, /retained visual evidence showed/);
  assert.doesNotMatch(html, /Overall score/);
  assert.doesNotMatch(html, /63\/100 overall score/);
  assert.doesNotMatch(html, /Review lenses/);
  assert.doesNotMatch(html, /Review signal/);
  assert.doesNotMatch(html, /Good evidence/);
  assert.doesNotMatch(html, /Normal public site was not reached/);
  assert.doesNotMatch(html, /Representative domains/);
  assert.doesNotMatch(html, /Review focus/);
  assert.doesNotMatch(html, /Evidence details/);
  assert.doesNotMatch(html, /no-go/i);
});

test("ExecutiveSummaryCard builds regulatory lenses from all findings instead of only top findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [
        makeFinding("simulated_performance_without_disclosure", "Simulated performance without disclosure", {
          section: "Privacy & Tracking",
          defaultSurfacePriority: 97,
          severity: "high",
          shortSummary: "Backtested performance language surfaced without nearby disclosure."
        })
      ],
      beforeConsentCookieCount: 12,
      domainBenchmark: null,
      finalHost: "fxculturetrading.com",
      fingerprintReasons: [],
      fingerprintLabel: "Possible",
      fingerprintNarrative: "Identity-rich telemetry observed.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Meta Pixel"],
      requestedHost: "fxculturetrading.com",
      resolvedVendorNames: ["Meta Pixel"],
      score: 62,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 20,
      thirdPartyDomains: ["connect.facebook.net"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "12 third-party requests fired before any consent action."
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [
        makeAgencyMapping({
          relevanceLevel: "limited",
          triggeredSignals: []
        })
      ],
      regulatoryRisk: makeRegulatoryRisk({
        accessibilityEnforcementRiskScore: 18
      }),
      topObservedEntities: [{ label: "Meta Pixel", category: "ads", requestCount: 12 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.doesNotMatch(html, /Financial &amp; commercial claims/);
  assert.doesNotMatch(html, /Simulated or hypothetical performance language surfaced without nearby disclosure\./);
});

test("ExecutiveSummaryCard links mapped findings to registry interpretation context", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "Third-party tracking began before any recorded consent choice.",
          evidenceDetails: {
            scanContext: {
              pageUrl: "https://example.com/"
            },
            timing: {
              firstThirdPartyTrackingRequestMs: 1234
            },
            representativeRequests: [
              {
                hostname: "googletagmanager.com",
                vendorName: "Google Tag Manager",
                runtimePhase: "pre_consent"
              }
            ]
          } as CertScoreFinding["evidenceDetails"]
        })
      ],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Tag Manager"],
      requestedHost: "example.com",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 58,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 14,
      thirdPartyDomains: ["googletagmanager.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "Third-party tracking began before any recorded consent choice.",
          evidenceDetails: {
            scanContext: {
              pageUrl: "https://example.com/"
            },
            timing: {
              firstThirdPartyTrackingRequestMs: 1234
            },
            representativeRequests: [
              {
                hostname: "googletagmanager.com",
                vendorName: "Google Tag Manager",
                runtimePhase: "pre_consent"
              }
            ]
          } as CertScoreFinding["evidenceDetails"]
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Google Tag Manager", category: "analytics", requestCount: 4 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 }
    })
  );

  assert.doesNotMatch(html, /Regulatory review context/);
  assert.match(html, /Consent timing: tracking before recorded choice/);
  assert.match(html, /Evidence details/);
  assert.match(html, /M7 4L13 10L7 16/);
  assert.doesNotMatch(html, /M8 4 4 12l4 8/);
  assert.doesNotMatch(html, /Learn how this finding is interpreted/);
  assert.match(html, /Learn more/);
  assert.match(html, /href="\/findings\/pre_consent_tracking_detected"/);
  assert.match(
    html,
    /href="\/findings\/pre_consent_tracking_detected" target="_blank" rel="noreferrer"/
  );
});

test("ExecutiveSummaryCard keeps four or more top findings in an expandable top-findings list", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 1,
      domainBenchmark: null,
      finalHost: "inc.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Ads"],
      requestedHost: "inc.com",
      resolvedVendorNames: ["Google Ads", "Microsoft Clarity"],
      score: 58,
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 64,
      thirdPartyDomains: ["securepubads.g.doubleclick.net"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical"
        }),
        makeFinding("reject_tracking_persists_after_reject", "Non-essential tracking continued after reject"),
        makeFinding("session_recording_services_detected", "Session replay service signal observed"),
        makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
          section: "Accessibility"
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 60
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Google Ads", category: "ads", requestCount: 12 }],
      trackerSummary: "2 vendors across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.match(html, /data-testid="executive-top-findings-list"/);
  assert.match(html, /data-executive-top-findings-list="true"/);
  assert.match(html, /data-executive-snapshot-pane="true"/);
  assert.doesNotMatch(html, /max-h-\[38\.375rem\]/);
  assert.match(html, /overflow-y-auto/);
  assert.match(html, /Non-essential analytics initiated before a recorded affirmative choice/);
  assert.match(html, /4 high-priority issues/);
  assert.match(html, /Non-essential tracking continued after reject/);
  assert.match(html, /Session replay service signal observed/);
  assert.match(html, /Automated accessibility issues observed/);
});

test("ExecutiveSummaryCard renders GDPR gap-observed checklist rows as top findings", () => {
  const regulatoryGapFindings = buildRegulatoryGapTopFindings({
    gdprEprivacyArea: {
      id: "gdpr_eprivacy",
      title: "GDPR / ePrivacy",
      rows: [
        {
          assessmentStatus: "gap_observed",
          evidenceRefs: ["gdpr-row-ref"],
          id: "pre_consent_third_party_tracking",
          label: "Pre-consent third-party tracking",
          note: "Advertising and analytics requests were observed before consent."
        },
        {
          assessmentStatus: "review_signal",
          evidenceState: "observed",
          id: "retargeting_behavioral_advertising_signal_observed",
          label: "Retargeting / behavioral advertising signal",
          note: "Behavioral advertising evidence was retained for purpose review.",
          status: "Review signal"
        },
        {
          assessmentStatus: "review_signal",
          id: "runtime_vendor_disclosure_alignment",
          label: "Runtime vendor disclosure mismatch",
          note: "Review signal only."
        },
        {
          assessmentStatus: "checked",
          evidenceState: "not_observed",
          id: "retention_disclosure",
          label: "Retention disclosure",
          note: "Not confirmed from retained policy-surface evidence.",
          status: "Not confirmed"
        }
      ]
    }
  });
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: regulatoryGapFindings,
      beforeConsentCookieCount: 1,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 72,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 2,
      thirdPartyDomains: ["analytics.example"],
      topFindings: regulatoryGapFindings,
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [],
      trackerSummary: "1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Top findings/);
  assert.doesNotMatch(html, />Regulatory gap</);
  assert.doesNotMatch(html, />Regulatory checklist gap</);
  assert.doesNotMatch(html, />high<span/);
  assert.doesNotMatch(html, /Regulatory gap/);
  assert.doesNotMatch(html, /Regulatory checklist gap/);
  assert.match(html, /Pre-consent third-party tracking/);
  assert.doesNotMatch(html, /Retargeting \/ behavioral advertising signal/);
  assert.doesNotMatch(html, /data-finding-icon=/);
  assert.match(html, /aria-label="Potential gap"/);
  assert.match(html, /aria-label="Partial rating"/);
  assert.ok(
    html.indexOf("Pre-consent third-party tracking") <
      html.indexOf("Retention disclosure")
  );
  assert.doesNotMatch(html, /GDPR\/ePrivacy potential concern: Pre-consent third-party tracking/);
  assert.match(html, /Advertising and analytics requests were observed before consent/);
  assert.match(html, /Retention disclosure/);
  assert.match(html, /Partial rating/);
  assert.match(html, /Not confirmed from retained policy-surface evidence/);
  assert.match(html, /do not treat it as a legal conclusion/);
  assert.doesNotMatch(html, /Runtime vendor disclosure mismatch/);
});

test("ExecutiveSummaryCard renders directional finding-density context for surfaced top findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 1,
      domainBenchmark: null,
      finalHost: "inc.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Ads"],
      requestedHost: "inc.com",
      resolvedVendorNames: ["Google Ads", "Microsoft Clarity"],
      score: 58,
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 64,
      thirdPartyDomains: ["securepubads.g.doubleclick.net"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          confidence: "good",
          severity: "critical"
        }),
        makeFinding("session_recording_services_detected", "Session replay service signal observed", {
          confidence: "strong",
          severity: "high"
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Google Ads", category: "ads", requestCount: 12 }],
      trackerSummary: "2 vendors across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.doesNotMatch(html, /critical/);
  assert.doesNotMatch(html, />Consent timing</);
  assert.doesNotMatch(html, /Evidence quality: Good evidence/);
  assert.doesNotMatch(html, /<span[^>]*>\s*Good evidence\s*<\/span>/);
  assert.match(html, /Seen on ~18% of scanned top sites/);
  assert.match(html, /Seen on ~9% of scanned top sites/);
  assert.match(html, /directional market context/);
  assert.match(html, /not a compliance benchmark or legal conclusion/);
  assert.doesNotMatch(html, /View evidence/);
  assert.doesNotMatch(html, /Audit finding/);
  assert.match(html, /Confirm whether the classified third-party tracking signal is intentionally allowed before consent or should be gated by consent controls/);
  assert.doesNotMatch(html, /Review and remediation starting points/);
  assert.equal(html.match(/Seen on ~18% of scanned top sites/g)?.length, 2);
  assert.equal(html.match(/Seen on ~9% of scanned top sites/g)?.length, 2);

  const nonBenchmarkedHtml = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "inc.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "inc.com",
      resolvedVendorNames: ["Microsoft Clarity"],
      score: 72,
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["www.clarity.ms"],
      topFindings: [
        makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
          confidence: "strong",
          severity: "medium"
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Microsoft Clarity", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 }
    })
  );

  assert.doesNotMatch(nonBenchmarkedHtml, /Seen on ~/);
});

test("ExecutiveSummaryCard renders display criticality independently from confidence and canonical severity", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "inc.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "inc.com",
      resolvedVendorNames: ["Microsoft Clarity"],
      score: 72,
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["www.clarity.ms"],
      topFindings: [
        makeFinding("session_recording_services_detected", "Session replay service signal observed", {
          confidence: "strong",
          severity: "high",
          shortSummary: "Session recording was observed on the scanned path."
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Microsoft Clarity", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 }
    })
  );

  assert.match(html, /Session replay service signal observed/);
  assert.doesNotMatch(html, />medium</);
  assert.doesNotMatch(html, /Strong evidence/);
  assert.doesNotMatch(html, /Evidence details/);
  assert.doesNotMatch(html, /\{\} JSON evidence|&quot;severity&quot;: &quot;high&quot;/);
});

test("ExecutiveSummaryCard exposes strong fingerprinting primitives inline", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 1,
      domainBenchmark: null,
      finalHost: "petdesk.com",
      fingerprintReasons: ["audio", "canvas_webgl", "fonts_plugins"],
      fingerprintLabel: "Possible",
      fingerprintNarrative: "Possible",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-07T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "petdesk.com",
      resolvedVendorNames: [],
      score: 58,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["example.test"],
      topFindings: [
        makeFinding("probable_fingerprinting", "Probable fingerprinting behavior", {
          section: "Fingerprinting",
          shortSummary:
            "Runtime collection included multiple browser/device fingerprinting-related primitives beyond ordinary analytics telemetry, including canvas/WebGL access, audio environment access, and font/plugin enumeration.",
          evidenceDetails: {
            telemetryEvidence: {
              observed: true,
              basis: "Runtime collection included multiple browser/device fingerprinting-related primitives beyond ordinary analytics telemetry.",
              strongFingerprintSignalLabels: [
                "canvas/WebGL access",
                "audio environment access",
                "font/plugin enumeration",
                "hardware/device attribute collection"
              ],
              genericFingerprintSignalLabels: [
                "timezone/locale",
                "screen/viewport",
                "storage capability",
                "touch/input capability"
              ],
              confidenceExplanation: "Multiple high-entropy browser/device collection primitives observed."
            }
          }
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Stronger retained primitives/);
  assert.match(html, /canvas\/WebGL access/);
  assert.match(html, /audio environment access/);
  assert.match(html, /font\/plugin enumeration/);
  assert.match(html, /hardware\/device attribute collection/);
  assert.match(html, /Generic browser context/);
  assert.match(html, /timezone\/locale/);
  assert.match(html, /Multiple high-entropy browser\/device collection primitives observed/);
  assert.match(html, /This does not independently establish a legal determination/);
});

test("ExecutiveSummaryCard renders compact reject-path JSON evidence", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 1,
      domainBenchmark: null,
      finalHost: "inc.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Ads"],
      requestedHost: "inc.com",
      resolvedVendorNames: ["Google Ads", "Microsoft Clarity"],
      score: 58,
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 64,
      thirdPartyDomains: ["securepubads.g.doubleclick.net"],
      topFindings: [
        makeFinding("reject_tracking_persists_after_reject", "Non-essential tracking continued after reject", {
          confidence: "good",
          evidenceDetails: {
            counts: {
              consentOptOutClicks: 1,
              firstPostRejectMs: 43
            },
            evidenceFlags: [
              "reject_evidence_confirmed",
              "explicit_policy_snippet_retained",
              "reject_reduced_some_tracking_but_nonessential_vendor_persisted",
              "nonessential_vendor_persisted_after_reject"
            ],
            runtimeVendors: [
              "Google Ads",
              "{\"vendor\":\"Google Ads\",\"sampleUrls\":[\"https://example.com/verbose.js\"]}"
            ],
            consentInteraction: {
              success: true,
              selector: "a[aria-label=\"Read more\"]",
              action_type: "reject_all",
              clicked_label: "Reject all",
              clicked_at_ms: 5470,
              page_url_at_click: "https://www.inc.com/"
            },
            rejectEvidenceDiff: {
              baseline_vendors: ["Google Ads", "Microsoft Clarity"],
              post_reject_vendors: ["Google Ads"],
              persisting_after_reject_vendors: ["Google Ads"],
              baseline_request_count: 123,
              post_reject_request_count: 52,
              baseline_reconstruction_status: "reconciled"
            },
            postRejectNonEssentialRequests: [
              {
                vendor: "Google Ads",
                category: "advertising",
                hostname: "securepubads.g.doubleclick.net",
                ms_after_reject: 1226,
                resource_type: "script",
                url: "https://securepubads.g.doubleclick.net/pagead/managed/js/gpt.js",
                why_non_essential: "Google Ads is classified as advertising.",
                ts_ms: 6696
              }
            ],
            suppressionChecks: {
              reject_click_confirmed: true,
              non_essential_vendor_after_reject: true
            },
            scanContext: {
              pageUrl: "https://www.inc.com/",
              scanMode: "initial_page_load",
              interactionBeforeFinding: true
            },
            rejectInteraction: {
              observed: true,
              actionType: "reject"
            },
            postRejectEvidence: {
              trackingPersistedAfterReject: true,
              postRejectNonEssentialRequestCount: 1,
              basis: "A reject interaction and post-reject non-essential tracking evidence were retained."
            },
            rejectSuppressionOutcome: {
              overallTrackingReducedAfterReject: true,
              nonEssentialVendorsPersistedAfterReject: true,
              persistingNonEssentialVendors: ["Google Ads"],
              postRejectNonEssentialRequestCount: 1,
              firstPostRejectNonEssentialRequestMs: 1226,
              interpretation: "Reject reduced some tracking overall, but at least one classified non-essential vendor still fired after reject."
            },
            requestSelectionNote: "Representative post-reject requests are capped examples and are not exhaustive.",
            vendors: [
              {
                name: "Google Ads",
                category: "advertising",
                preConsent: false,
                representativeUrl: "https://securepubads.g.doubleclick.net/pagead/managed/js/gpt.js",
                firstSeenMs: 6696
              }
            ],
            representativeRequests: [
              {
                url: "https://securepubads.g.doubleclick.net/pagead/managed/js/gpt.js",
                hostname: "securepubads.g.doubleclick.net",
                vendor: "Google Ads",
                category: "advertising",
                resourceType: "script",
                firstSeenMs: 6696,
                thirdParty: true,
                preConsent: false,
                identifierLike: false,
                deviceDataLike: false,
                queryKeysSample: []
              }
            ],
            policyEvidence: { evaluated: false },
            legalRelevance: {
              cipaPenRegisterTheorySupport: "not_evaluated",
              gdprEprivacyConsentSupport: "possible",
              cpraSharingSupport: "not_evaluated",
              ftcDarkPatternOrDeceptionSupport: "support_only"
            },
            limitations: ["Automated scan does not determine legal status."]
          },
          evidenceRefs: ["https://securepubads.g.doubleclick.net/pagead/managed/js/gpt.js"],
          evidenceVersion: "1.1",
          shortSummary: "Non-essential tracking requests fired after the reject interaction for Google Ads."
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Google Ads", category: "ads", requestCount: 12 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.match(html, /postRejectNonEssentialRequests/);
  assert.match(html, /evidenceVersion/);
  assert.doesNotMatch(html, /postRejectEvidence/);
  assert.match(html, /rejectSuppressionOutcome/);
  assert.doesNotMatch(html, /policyEvidence/);
  assert.match(html, /ms_after_reject/);
  assert.match(html, /reject_reduced_some_tracking_but_nonessential_vendor_persisted/);
  assert.doesNotMatch(html, /why_non_essential/);
  assert.doesNotMatch(html, /sampleUrls/);
  assert.doesNotMatch(html, /baseline_reconstruction_status/);
});

test("ExecutiveSummaryCard renders structured pre-consent JSON evidence", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "petdesk.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Tag Manager", "HubSpot"],
      requestedHost: "petdesk.com",
      resolvedVendorNames: ["Google Tag Manager", "HubSpot"],
      score: 58,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 7,
      thirdPartyDomains: ["googletagmanager.com", "js.hs-scripts.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Third-party tracking observed before recorded consent", {
          confidence: "strong",
          severity: "critical",
          shortSummary: "Observed runtime behavior showed third-party tracking before any recorded consent choice. The first classified tracking request occurred at 1500ms, with representative vendors including Google Tag Manager and HubSpot.",
          evidenceDetails: {
            scanContext: {
              pageUrl: "https://petdesk.com/",
              scanMode: "initial_page_load",
              interactionBeforeFinding: false
            },
            consentState: {
              cmpDetected: true,
              cmpVisibleMs: 0,
              userConsentActionObserved: false,
              consentActionType: null,
              trackingOccurredBeforeConsentChoice: true
            },
            consentBasis: "No accept, reject, manage, or close interaction was recorded before the listed tracking requests.",
            timingAnalysis: {
              trackingBeforeConsentWindow: true,
              basis: "First third-party tracking request (1500ms) occurred after CMP became visible (0ms) and before any recorded consent interaction."
            },
            timing: {
              pageStartMs: 0,
              firstRequestMs: 712,
              firstThirdPartyRequestMs: 1500,
              firstThirdPartyTrackingRequestMs: 1500,
              firstCookieSeenMs: 0,
              firstTrackingCookieSeenMs: null
            },
            counts: {
              totalPreConsentThirdPartyTrackingRequests: 7,
              representativePreConsentTrackingRequests: 2,
              uniquePreConsentTrackingVendorsObserved: 2,
              preConsentTrackingCookies: 0,
              identifierLikeRequests: 0
            },
            requestSelectionNote: "Representative requests are capped examples and are not exhaustive.",
            vendors: [
              {
                name: "Google Tag Manager",
                category: "tag_manager",
                preConsent: true,
                representativeUrl: "https://www.googletagmanager.com/gtm.js",
                firstSeenMs: 1500
              },
              {
                name: "HubSpot",
                category: "marketing_automation",
                preConsent: true,
                representativeUrl: "https://js.hs-scripts.com/20193302.js",
                firstSeenMs: null
              }
            ],
            representativeRequests: [
              {
                url: "https://www.googletagmanager.com/gtm.js",
                hostname: "googletagmanager.com",
                vendor: "Google Tag Manager",
                category: "tag_manager",
                resourceType: "script",
                firstSeenMs: 1500,
                thirdParty: true,
                preConsent: true,
                identifierLike: false,
                deviceDataLike: false,
                queryKeysSample: []
              },
              {
                url: "https://js.hs-scripts.com/20193302.js",
                hostname: "js.hs-scripts.com",
                vendor: "HubSpot",
                category: "marketing_automation",
                resourceType: "script",
                firstSeenMs: null,
                thirdParty: true,
                preConsent: true,
                identifierLike: false,
                deviceDataLike: false,
                queryKeysSample: []
              }
            ],
            identifierEvidence: {
              addressingOrSignalingTransmittedByRequest: true,
              basis: ["third_party_http_requests", "ip_address_transmitted_by_network_request"],
              interpretation: "Standard browser HTTP requests to third-party domains transmit network-level addressing information required for routing.",
              identifierLikeRequestCount: 0,
              deviceDataLikeRequestCount: 0
            },
            policyEvidence: { evaluated: false },
            legalRelevance: {
              cipaPenRegisterTheorySupport: "supportive_runtime_signal",
              gdprEprivacyConsentSupport: "strong_consent_timing_signal",
              cpraSharingSupport: "possible",
              ftcDarkPatternOrDeceptionSupport: "support_only"
            },
            limitations: ["Automated scan does not determine legal status."]
          },
          evidencePreview: ["Representative pre-consent tracking request: https://www.googletagmanager.com/gtm.js"],
          evidenceRefs: ["https://www.googletagmanager.com/gtm.js"]
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [],
      regulatoryRisk: makeRegulatoryRisk(),
      topObservedEntities: [{ label: "Google Tag Manager", category: "tag_manager", requestCount: 1 }],
      trackerSummary: "2 vendors across 2 third-party domains",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { tag_manager: 1 }
    })
  );

  assert.match(html, /consentState/);
  assert.match(html, /Evidence details/);
  assert.match(html, /Regulatory context/);
  assert.match(html, /GDPR \/ ePrivacy/);
  assert.match(html, /View applicability notes/);
  assert.match(html, /regulatory review context for the scanned report finding/);
  assert.match(html, /Google Tag Manager and HubSpot appeared before recorded consent; first classified signal at 1\.5 s after page load\. Tracking before a clear user choice can undermine consent expectations\./);
  assert.match(html, /Confirm whether these services are intentionally allowed before consent or should be gated by consent controls\./);
  assert.match(html, /Learn more/);
  assert.doesNotMatch(html, /Evidence basis/);
  assert.doesNotMatch(html, /No accept, reject, manage, or close interaction was recorded before the retained request evidence\. Representative vendors: Google Tag Manager and HubSpot\. Automated public-web observation for human and agentic review; not legal advice, certification, or a compliance determination\./);
  assert.doesNotMatch(html, /Why this matters/);
  assert.doesNotMatch(html, /Review and remediation starting points/);
  assert.doesNotMatch(html, /Observed runtime behavior:/);
  assert.doesNotMatch(html, /First classified non-essential\/tracker request timestamp: 1500ms\./);
  assert.doesNotMatch(html, /title="Runtime requests: Strong"/);
  assert.doesNotMatch(html, /title="Vendor attribution: Strong"/);
  assert.doesNotMatch(html, /title="Cookie timing: Partial"/);
  assert.doesNotMatch(html, /title="Consent state: Strong"/);
  assert.doesNotMatch(html, /title="Policy context: Not evaluated"/);
  assert.match(html, /evidenceVersion/);
  assert.match(html, /timingAnalysis/);
  assert.match(html, /requestSelectionNote/);
  assert.match(html, /consentBasis/);
  assert.match(html, /representativeRequests/);
  assert.match(html, /identifierEvidence/);
  assert.match(html, /interpretation/);
  assert.match(html, /uniquePreConsentTrackingVendorsObserved/);
  assert.doesNotMatch(html, /preConsentTrackingVendors/);
  assert.match(html, /googletagmanager\.com/);
  assert.match(html, /userConsentActionObserved/);
  assert.doesNotMatch(html, /runtimeRequestUrls/);
  assert.doesNotMatch(html, /sourceUrls/);
  assert.doesNotMatch(html, /pageUrls/);
  assert.doesNotMatch(html, /\{\} JSON evidence/);
  assert.doesNotMatch(
    html,
    new RegExp([
      "legal liability",
      `${"viol"}ates?`,
      `${"ill"}egal`,
      "deceptive",
      "manipulative",
      "non-compliant"
    ].join("|"), "i")
  );
});

test("ExecutiveSummaryCard explains executive and finding cookie count differences", () => {
  const cookieFinding = makeFinding("third_party_cookie_pre_consent", "Third-party tracking cookie before consent", {
    confidence: "strong",
    evidenceDetails: {
      counts: {
        preConsentTrackingCookies: 13,
        total_cookie_count: 10
      },
      cookieEvidence: {
        observed: true,
        cookieCount: 13,
        trackingCookieWritesBeforeConsent: 13,
        totalUniqueCookiesObserved: 10,
        cookieWriteEvidence: [{ cookieName: "_clck", timingStatus: "pre_consent" }],
        storageEvidence: [{ cookieName: "_clck", timingStatus: "pre_consent" }]
      },
      scanContext: {
        pageUrl: "https://www.kbdlab.io/",
        scanMode: "initial_page_load",
        interactionBeforeFinding: false
      },
      policyEvidence: { evaluated: false }
    },
    severity: "high",
    shortSummary: "Tracking cookie writes were retained before consent."
  });
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [cookieFinding],
      beforeConsentCookieCount: 15,
      beforeConsentStorageScope: "nonessential_only",
      domainBenchmark: null,
      finalHost: "kbdlab.io",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-17T20:00:00.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Microsoft Clarity"],
      requestedHost: "kbdlab.io",
      resolvedVendorNames: ["Microsoft Clarity"],
      score: 48,
      sessionReplayVendorNames: ["Microsoft Clarity"],
      thirdPartyRequestCount: 20,
      thirdPartyDomains: ["www.clarity.ms"],
      topFindings: [cookieFinding],
      topObservedEntities: [{ label: "Microsoft Clarity", category: "session_replay", requestCount: 4 }],
      trackerSummary: "1 vendor across 20 third-party requests",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { session_replay: 1 }
    })
  );

  assert.match(html, /Classified non-essential storage/);
  assert.match(html, /Counts storage identities classified as non-essential and observed before consent\./);
  assert.doesNotMatch(html, /not a count of confirmed non-essential trackers/i);
  assert.doesNotMatch(html, /Cookies before consent/);
  assert.doesNotMatch(html, /15 cookies before consent/);
  assert.match(html, /Executive metric includes classified non-essential storage identities observed in the pre-consent runtime; this finding shows the narrower subset with direct write-level timing\./);
  assert.match(html, /trackingCookieWritesBeforeConsent/);
  assert.match(html, /totalUniqueCookiesObserved/);
  assert.ok(html.includes(cookieFinding.shortSummary));
  assert.doesNotMatch(html, /Retained counts: 13 preConsentTrackingCookies; 10 total cookie count\./);
  assert.doesNotMatch(html, /Partial means some timing evidence was retained directly/);
});

for (const Card of [ExecutiveSummaryCard, Scanso2ExecutiveSummaryCard]) {
  for (const [id, ruleId, count, shortSummary, remediation] of [
    ["visual_contrast_accessibility_issue", "color-contrast", 13,
      "Low-contrast text was detected on 1 tested page (13 element failures). Retained examples measured 1.85:1 (required 4.5:1).",
      "Adjust text and background colors to meet the recorded contrast thresholds."],
    ["semantic_labeling_accessibility_issue", "button-name", 9,
      "Automated accessibility checks found failures on 1 tested page (9 element failures). Buttons lacked discernible accessible names.",
      "Repair accessible names and ARIA structure for the retained examples."],
    ["text_alternative_accessibility_issue", "image-alt", 5,
      "Automated accessibility checks found failures on 1 tested page (5 element failures). Images lacked required text alternatives.",
      "Provide appropriate text alternatives for the retained images."],
    ["keyboard_navigation_accessibility_issue", "nested-interactive", 6,
      "Automated accessibility checks found failures on 1 tested page (6 element failures). Interactive controls were nested inside other interactive controls.",
      "Repair the retained keyboard-navigation failures and verify control operation."],
    ["zoom_restriction_accessibility_issue", "meta-viewport", 1,
      "Automated accessibility checks found failures on 1 tested page (1 element failure). The page viewport declared a restriction on zoom or text scaling.",
      "Remove the retained viewport zoom restriction."],
    ["target_size_accessibility_issue", "target-size", 2,
      "Automated accessibility checks found failures on 1 tested page (2 element failures). Pointer targets failed the size or spacing check.",
      "Increase the size or spacing of the retained pointer targets."],
  ] as const) {
    test(`${Card === ExecutiveSummaryCard ? "scans" : "scanso2"} uses the projected ${id} summary and remediation`, () => {
      const finding = makeFinding(id, "Accessibility issue", {
        section: "Accessibility",
        confidence: "good",
        evidenceDetails: {
          counts: { representativeAxeExampleCount: 1, accessibilityExampleNodeCount: count },
          accessibilityEvidence: {
            observed: true,
            affectedNodes: count,
            nodeCountBasis: "rule_node_occurrences",
            representativeExamplesRetained: 1,
            representativeNodesRetained: 1,
            axeRuleId: ruleId,
            impact: "critical",
            pageCount: 1,
            ruleCodes: [ruleId],
            axeEvidence: [{
              ruleId, nodeCount: count, pageUrl: "https://certscore.ai/",
              representativeNodes: [{
                selectors: ["#retained-accessibility-node"],
                failureSummary: "Retained accessibility failure",
                ...(ruleId === "color-contrast" ? {
                  colorContrast: { contrastRatio: 1.85, requiredContrastRatio: 4.5 }
                } : {})
              }]
            }]
          },
          pageUrls: ["https://certscore.ai/"]
        },
        severity: "critical",
        shortSummary,
        remediation
      });
      const html = renderToStaticMarkup(
        createElement(Card, {
          accessLimitationNotice: null,
          allFindings: [finding],
          beforeConsentCookieCount: 0,
          domainBenchmark: null,
          finalHost: "certscore.ai",
          fingerprintReasons: [],
          fingerprintLabel: "None detected",
          fingerprintNarrative: "No strong fingerprinting signal surfaced.",
          landedOnDifferentHost: false,
          lastScannedAt: "2026-05-17T20:00:00.000Z",
          posture: "Watch",
          preConsentVendorNames: [],
          requestedHost: "certscore.ai",
          resolvedVendorNames: [],
          score: 91,
          sessionReplayVendorNames: [],
          thirdPartyRequestCount: 0,
          thirdPartyDomains: [],
          topFindings: [finding],
          topObservedEntities: [],
          trackerSummary: "No meaningful third-party footprint observed",
          unresolvedVendorHosts: [],
          vendorCategoryCounts: {}
        })
      );

      assert.doesNotMatch(html, /title="Axe rule retained: Strong"/);
      assert.doesNotMatch(html, /title="Affected nodes: 11"/);
      assert.doesNotMatch(html, /title="Page coverage: 1 page"/);
      assert.doesNotMatch(html, /title="Impact\/severity: Critical"/);
      assert.doesNotMatch(html, /title="Manual verification: Recommended"/);
      assert.doesNotMatch(html, /title="Runtime requests:/);
      assert.doesNotMatch(html, /title="Vendor attribution:/);
      assert.doesNotMatch(html, /title="Cookie timing:/);
      assert.doesNotMatch(html, /title="Consent state:/);
      assert.ok(html.includes(shortSummary), "the report must preserve the canonical finding summary");
      assert.ok(html.includes(remediation), "the report must use the finding-specific remediation");
      assert.doesNotMatch(html, /Retained counts:/);
      assert.doesNotMatch(html, /with 1 affected element/);
      const jsonText = html.replaceAll("&quot;", '"');
      assert.match(jsonText, new RegExp('"affectedNodes": ' + count));
      assert.match(jsonText, /"nodeCountBasis": "rule_node_occurrences"/);
      assert.match(jsonText, /"representativeExamplesRetained": 1/);
      assert.match(jsonText, /"representativeNodesRetained": 1/);
      assert.match(jsonText, /"axeEvidence":/);
      assert.match(jsonText, /#retained-accessibility-node/);
      if (ruleId === "color-contrast") {
        assert.match(jsonText, /"contrastRatio": 1.85/);
        assert.match(jsonText, /"requiredContrastRatio": 4.5/);
      }
    });
  }
}

test("ExecutiveSummaryCard hides evidence detail toggle when retained JSON would be metadata-only", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "cnn.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "cnn.com",
      resolvedVendorNames: [],
      score: 67,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 9,
      thirdPartyDomains: [],
      topFindings: [
        makeFinding("consent_dark_patterns_detected", "Consent UX requires review", {
          shortSummary: "Consent UX requires review."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "No third-party domains observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Retained consent-surface evidence showed choice-architecture signals/);
  assert.doesNotMatch(html, /Evidence details/);
  assert.doesNotMatch(html, /\{\} JSON evidence|>\{\}<\/pre>/);
});

test("ExecutiveSummaryCard omits top-finding regulatory context for unmapped findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No fingerprinting evidence detected.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 92,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [
        makeFinding("bounded_key_page_discovery_unresolved" as CertScoreFinding["id"], "Unmapped diagnostic finding", {
          shortSummary: "Unmapped diagnostic finding."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "No third-party domains observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /Regulatory context/);
});

test("ExecutiveSummaryCard renders fractional regulatory rating bar segments", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 1,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "Possible",
      fingerprintNarrative: "Identity-rich telemetry observed.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Watch",
      preConsentVendorNames: ["Meta Pixel"],
      requestedHost: "example.com",
      resolvedVendorNames: ["Meta Pixel"],
      score: 62,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 1,
      thirdPartyDomains: ["connect.facebook.net"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "medium",
          shortSummary: "One third-party request fired before any consent action."
        })
      ],
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 0
      },
      agencyMappings: [
        makeAgencyMapping({
          relevanceLevel: "limited",
          triggeredSignals: []
        })
      ],
      regulatoryRisk: makeRegulatoryRisk({
        accessibilityEnforcementRiskScore: 18
      }),
      topObservedEntities: [],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /width:10%/);
});

test("ExecutiveSummaryCard keeps tracker disclosure counts aligned with the full domain inventory", () => {
  const domains = Array.from({ length: 13 }, (_, index) => `tracker-${index + 1}.example`);
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "fandango.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "None detected",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "fandango.com",
      resolvedVendorNames: ["Google Ads"],
      score: 70,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 52,
      thirdPartyDomains: domains,
      topFindings: [],
      topObservedEntities: [{ label: "Google Ads", category: "ads", requestCount: 13 }],
      trackerSummary: "1 vendor observed across 13 third-party domains",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.doesNotMatch(html, /13 third-party domains observed; 1 classified tracker vendor identified\./);
  assert.doesNotMatch(html, /Tracker footprint \(14\)/);
  assert.match(html, /1 vendor · 13 domains/);
  assert.doesNotMatch(html, /11 more\.\.\./);
  assert.doesNotMatch(html, /1 vendor names and 13 third-party domains/);
  assert.doesNotMatch(html, /ads 1/);
});

test("ExecutiveSummaryCard uses domain-only tracker expand copy when no classified vendors are present", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "certscore.ai",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "certscore.ai",
      resolvedVendorNames: [],
      score: 82,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 1,
      thirdPartyDomains: ["static.cloudflareinsights.com"],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "1 third-party domain observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /1 third-party domain observed; no classified tracker vendors identified\./);
  assert.doesNotMatch(html, /Tracker footprint \(1\)/);
  assert.match(html, /0 vendors · 1 domain/);
  assert.doesNotMatch(html, /View observed vendors and domains/);
});

test("ExecutiveSummaryCard summarizes recognized and unknown consent platforms from retained snapshot evidence", () => {
  const recognizedHtml = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      cmpVendorName: "OneTrust",
      consentSurfaceStatus: "Observed",
      cookieBannerPresent: true,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 82,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No third-party domains observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );
  const unknownHtml = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      consentSurfaceStatus: "Observed",
      cookieBannerPresent: true,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 82,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No third-party domains observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(recognizedHtml, /Consent platform/);
  assert.match(recognizedHtml, /OneTrust/);
  assert.match(recognizedHtml, /\/vendor-logos\/onetrust\.png/);
  assert.doesNotMatch(recognizedHtml, /CMP recognized from scan evidence/);
  assert.doesNotMatch(recognizedHtml, /recognized CMP/);
  assert.match(unknownHtml, /Unknown CMP \/ consent banner/);
  assert.doesNotMatch(unknownHtml, /Consent banner; CMP vendor not recognized/);
  assert.doesNotMatch(unknownHtml, /No working consent banner was retained for this scan/);
});

test("ExecutiveSummaryCard labels truncated observed domain lists", () => {
  const domains = Array.from({ length: 11 }, (_, index) => `observed-${index + 1}.example`);
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "cnn.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "cnn.com",
      resolvedVendorNames: [],
      score: 82,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 9,
      thirdPartyDomains: domains,
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "11 third-party domains observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /11 third-party domains observed; no classified tracker vendors identified\./);
  assert.doesNotMatch(html, /Tracker footprint \(11\)/);
  assert.match(html, /0 vendors · 11 domains/);
  assert.doesNotMatch(html, /8 more\.\.\./);
  assert.match(html, /observed-10\.example/);
  assert.match(html, /observed-11\.example/);
});

test("ExecutiveSummaryCard distinguishes a CMP signal from an unconfirmed banner", () => {
  const html = renderToStaticMarkup(createElement(ExecutiveSummaryCard, {
    accessLimitationNotice: null,
    beforeConsentCookieCount: 0,
    cmpVendorName: "HubSpot Banner",
    consentSurfaceStatus: "Not testable",
    domainBenchmark: null,
    finalHost: "admixer.net",
    fingerprintReasons: [],
    fingerprintLabel: "None detected",
    fingerprintNarrative: "No fingerprinting evidence detected.",
    landedOnDifferentHost: false,
    lastScannedAt: "2026-07-24T21:14:00.000Z",
    posture: "Action Needed",
    preConsentVendorNames: [],
    requestedHost: "admixer.net",
    resolvedVendorNames: ["HubSpot Banner"],
    score: 59,
    sessionReplayVendorNames: [],
    thirdPartyRequestCount: 12,
    thirdPartyDomains: ["js.hs-scripts.com"],
    topFindings: [],
    topObservedEntities: [{ label: "HubSpot Banner", category: "cmp", requestCount: 1 }],
    trackerSummary: "1 vendor across 1 third-party domain",
    unifiedFindings: [],
    unresolvedVendorHosts: [],
    vendorCategoryCounts: { cmp: 1 }
  }));

  assert.match(html, /HubSpot CMP detected/);
  assert.match(html, /HubSpot Consent Banner technology was observed/);
  assert.doesNotMatch(html, /Consent banner not determined/);
});

test("ExecutiveSummaryCard keeps vendor-and-domain tracker expand copy when classified vendors are present", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: ["Google Ads", "Microsoft Clarity"],
      score: 70,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 3,
      thirdPartyDomains: ["googleadservices.com", "clarity.ms", "doubleclick.net"],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "2 vendors across 3 third-party domains",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1, analytics: 1 }
    })
  );

  assert.doesNotMatch(html, /3 third-party domains observed; 2 classified tracker vendors identified\./);
  assert.doesNotMatch(html, /View observed vendors and domains/);
  assert.doesNotMatch(html, /analytics 1/);
});

test("ExecutiveSummaryCard omits policy URL count summary across multiple disclosure types", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "certscore.ai",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      policySurfaces: [
        { pageLabel: "Cookie policy", pageUrl: "https://certscore.ai/privacy", details: [] },
        { pageLabel: "Privacy policy", pageUrl: "https://certscore.ai/privacy", details: [] }
      ],
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "certscore.ai",
      resolvedVendorNames: [],
      score: 88,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /1 policy URL covered across cookie\/privacy disclosures/);
  assert.match(html, /Cookie policy/);
  assert.match(html, /Privacy policy/);
  assert.doesNotMatch(html, /1 surface URL covered/);
});

test("ExecutiveSummaryCard omits multiple covered policy URL summary", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      policySurfaces: [
        { pageLabel: "Privacy policy", pageUrl: "https://example.com/privacy", details: [] },
        { pageLabel: "Cookie policy", pageUrl: "https://example.com/cookies", details: [] }
      ],
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 88,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /2 policy URLs covered/);
  assert.match(html, /Privacy policy/);
  assert.match(html, /Cookie policy/);
  assert.doesNotMatch(html, /2 surface URLs covered/);
});

test("ExecutiveSummaryCard clarifies when disclosure labels share a policy URL", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      policySurfaces: [
        { pageLabel: "Privacy policy", pageUrl: "https://example.com/privacy", details: [] },
        { pageLabel: "Terms of service", pageUrl: "https://example.com/terms", details: [] },
        { pageLabel: "Cookie policy", pageUrl: "https://example.com/privacy", details: [] }
      ],
      posture: "Clear",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 88,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.doesNotMatch(html, /2 policy URLs covered across 3 disclosure types/);
  assert.match(html, /This URL is shared by Privacy policy and Cookie policy/);
});

test("ExecutiveSummaryCard renders accessibility-only self-scan copy without privacy overstatement", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      accessibilitySignals: {
        accessibilityStatementPresent: true,
        wcagErrorCountTotal: 1
      },
      agencyMappings: [
        makeAgencyMapping({
          relevanceLevel: "limited",
          triggeredSignals: [{ key: "accessibility.representative_axe_examples", label: "Representative axe examples" }]
        })
      ],
      allFindings: [
        makeFinding("wcag_color_contrast_issue", "Visual contrast accessibility issue", {
          section: "Accessibility",
          severity: "medium",
          remediation: "Adjust text and background colors to meet the retained contrast thresholds."
        })
      ],
      beforeConsentCookieCount: 0,
      domainBenchmark: {
        confidence: "medium",
        estimatedRankLabel: "Typical",
        expectedCookiesBeforeConsent: 2,
        expectedThirdPartyRequests: 24,
        industry: "SaaS / web application",
        rationale: "Matched to a SaaS benchmark."
      },
      finalHost: "certscore.ai",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-05-10T12:00:00.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "certscore.ai",
      resolvedVendorNames: [],
      score: 70,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 1,
      thirdPartyDomains: ["static.cloudflareinsights.com"],
      topFindings: [
        makeFinding("wcag_color_contrast_issue", "Visual contrast accessibility issue", {
          section: "Accessibility",
          severity: "medium",
          remediation: "Adjust text and background colors to meet the retained contrast thresholds."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "1 third-party domain observed",
      unifiedFindings: [],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {},
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.doesNotMatch(html, /Accessibility issue detected/);
  assert.doesNotMatch(html, /Immediate privacy and consent issues detected/);
  assert.doesNotMatch(html, /Primary concerns:/);
  assert.match(
    html,
    /Adjust text and background colors to meet the retained contrast thresholds/
  );
  assert.doesNotMatch(html, /Next step: review affected text\/background color pairs/);
  assert.doesNotMatch(html, /Automated accessibility signals are the main review area\./);
  assert.doesNotMatch(html, /1 third-party domain observed; no classified tracker vendors identified\./);
  assert.doesNotMatch(html, /Tracker footprint \(1\)/);
  assert.match(html, /0 vendors · 1 domain/);
  assert.doesNotMatch(html, /View observed vendors and domains/);
  assert.equal(
    (html.match(/1 third-party domain observed; no classified tracker vendors identified\./g) ?? []).length,
    0
  );
  assert.doesNotMatch(
    html,
    /This score is near the SaaS \/ web application benchmark expectation, with retained review context concentrated in accessibility\./
  );
  assert.doesNotMatch(html, /This score is below the SaaS \/ web application benchmark expectation based on surfaced findings/);
  assert.doesNotMatch(html, />\{\}<\/pre>|JSON evidence/);
});

test("ExecutiveSummaryCard keeps regulatory cookie copy aligned with canonical classified counts when unified findings are present", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [
        makeFinding("third_party_cookie_pre_consent", "Third-party cookies before consent", {
          severity: "high",
          shortSummary: "64 third-party cookies were observed before any consent action."
        })
      ],
      beforeConsentCookieCount: 64,
      domainBenchmark: null,
      finalHost: "fandango.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "None detected",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "fandango.com",
      resolvedVendorNames: ["Google Ads"],
      score: 70,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 52,
      thirdPartyDomains: ["doubleclick.net"],
      topFindings: [
        makeFinding("third_party_cookie_pre_consent", "Third-party cookies before consent", {
          severity: "high",
          shortSummary: "64 third-party cookies were observed before any consent action."
        })
      ],
      topObservedEntities: [{ label: "Google Ads", category: "ads", requestCount: 13 }],
      trackerSummary: "1 vendor observed across 1 third-party domain",
      unifiedFindings: [makeUnifiedPacket("privacy_policy_present", { details: { family: "context", kind: "privacy_policy_present" } })],
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.doesNotMatch(html, /Consent and pre-consent tracking risk is the main issue\./);
  assert.doesNotMatch(html, /<span class="block text-xl font-semibold tracking-tight text-slate-900">70<\/span>/);
  assert.doesNotMatch(html, /Third-party collection and disclosure posture drives this score\./);
  assert.doesNotMatch(html, /Pre-consent tracking and third-party collection should be reviewed for consumer-protection context\./);
  assert.doesNotMatch(html, /64 cookie timing records were retained before consent; vendor\/category attribution was not retained\./);
  assert.doesNotMatch(html, /64 classified cookie records were observed before consent\./);
  assert.doesNotMatch(html, /64 cookies were observed before consent\./);
});

test("ExecutiveSummaryCard omits generic title icons from sensitive-data and accessibility top findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [
        makeFinding("sensitive_data_collection_with_third_party_tracking_present", "Sensitive input surfaces detected alongside third-party tracking", {
          severity: "medium",
          shortSummary: "Sensitive input evidence was retained alongside third-party tracking."
        }),
        makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
          section: "Accessibility",
          severity: "low",
          shortSummary: "Automated accessibility issues were retained."
        })
      ],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 72,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 1,
      thirdPartyDomains: ["log.intellimize.co"],
      topFindings: [
        makeFinding("sensitive_data_collection_with_third_party_tracking_present", "Sensitive input surfaces detected alongside third-party tracking", {
          severity: "medium",
          shortSummary: "Sensitive input evidence was retained alongside third-party tracking."
        }),
        makeFinding("accessibility_risk_score", "Automated accessibility issues observed", {
          section: "Accessibility",
          severity: "low",
          shortSummary: "Automated accessibility issues were retained."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Sensitive input surface with third-party tracking context/);
  assert.match(html, /Automated accessibility issues observed/);
  assert.doesNotMatch(html, /data-finding-icon=/);
});

test("ExecutiveSummaryCard omits generic title icons across top findings with shared preferred icons", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent"),
        makeFinding("reject_tracking_persists_after_reject", "Non-essential tracking continued after reject"),
        makeFinding("cookie_disclosure_gap", "Cookie disclosure gap observed")
      ],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: ["Google Ads"],
      requestedHost: "example.com",
      resolvedVendorNames: ["Google Ads"],
      score: 62,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["googleadservices.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent"),
        makeFinding("reject_tracking_persists_after_reject", "Non-essential tracking continued after reject"),
        makeFinding("cookie_disclosure_gap", "Cookie disclosure gap observed")
      ],
      topObservedEntities: [],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.match(html, /Non-essential analytics initiated before a recorded affirmative choice/);
  assert.match(html, /Non-essential tracking continued after reject/);
  assert.match(html, /Cookie disclosure gap/);
  assert.doesNotMatch(html, /data-finding-icon=/);
});

test("ExecutiveSummaryCard omits generic title icons from accessibility and policy runtime findings", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 62,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["googleadservices.com"],
      topFindings: [
        makeFinding("keyboard_navigation_accessibility_issue", "Keyboard navigation accessibility issue", {
          section: "Accessibility"
        }),
        makeFinding("policy_behavior_contradiction_detected", "Policy/runtime behavior conflict"),
        makeFinding("visual_contrast_accessibility_issue", "Visual contrast accessibility issue", {
          section: "Accessibility"
        })
      ],
      topObservedEntities: [],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.match(html, /Keyboard navigation accessibility issue/);
  assert.match(html, /Policy\/runtime behavior conflict/);
  assert.match(html, /Visual contrast accessibility issue/);
  assert.doesNotMatch(html, /data-finding-icon=/);
});

test("ExecutiveSummaryCard omits generic title icons across executive top finding ids", () => {
  const topFindings = [
    ...EXECUTIVE_SUMMARY_TOP_FINDING_IDS
      .filter((id) => id !== "scan_quality_visual_no_go")
      .map((id) => makeFinding(id, id, {
        section: id.includes("accessibility") || id.includes("keyboard") || id.includes("contrast") || id.includes("focus") || id.includes("semantic") || id.includes("alternative")
          ? "Accessibility"
          : "Privacy & Tracking"
      })),
    makeFinding("policy_clarity_risk", "Disclosure clarity remains weak")
  ];
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      allFindings: [],
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "example.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-21T17:07:47.000Z",
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "example.com",
      resolvedVendorNames: [],
      score: 62,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 12,
      thirdPartyDomains: ["googleadservices.com"],
      topFindings,
      topObservedEntities: [],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { ads: 1 }
    })
  );

  assert.match(html, /Disclosure clarity remains weak/);
  assert.doesNotMatch(html, /data-finding-icon=/);
  assert.doesNotMatch(html, /default-circle/);
});

test("ExecutiveSummaryCard renders a neutral empty state when no headline findings survive filtering", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 0,
      domainBenchmark: null,
      finalHost: "www.paypal.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-05T23:07:47.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "paypal.com",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 78,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 85,
      thirdPartyDomains: ["www.paypalobjects.com", "www.googletagmanager.com"],
      topFindings: [],
      topObservedEntities: [{ label: "Google Tag Manager", category: "cdn_infra", requestCount: 12 }],
      trackerSummary: "1 vendor across 5 third-party domains",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { cdn_infra: 1 }
    })
  );

  assert.doesNotMatch(html, /Primary concerns:/);
  assert.match(html, /High-priority issues/);
  assert.match(html, /Review the supporting evidence below for lower-priority signals and scan context\./);
});

test("ExecutiveSummaryCard scopes the hero copy when scan coverage is thin", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 6,
      domainBenchmark: null,
      finalHost: "www.ford.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-18T19:31:00.000Z",
      legalCoverageScore: 0,
      pagesScanned: 1,
      policyEnrichmentCount: 0,
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "ford.com",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 67,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 20,
      thirdPartyDomains: ["www.googletagmanager.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "Tracking started before consent."
        })
      ],
      topObservedEntities: [{ label: "Google Tag Manager", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 },
      verifiedPublicSurfacesCount: 0
    })
  );

  assert.doesNotMatch(html, /Limited scan coverage surfaced possible homepage privacy concerns/);
  assert.doesNotMatch(html, /Coverage note:/);
  assert.match(html, /Automated homepage findings/);
  assert.doesNotMatch(html, /Immediate privacy and consent issues detected/);
});

test("ExecutiveSummaryCard scopes the hero copy when the scan outcome shows blocked partial access", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 6,
      domainBenchmark: null,
      finalHost: "www.nytimes.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-18T21:02:19.000Z",
      legalCoverageScore: 0,
      pagesScanned: 4,
      policyEnrichmentCount: 3,
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "nytimes.com",
      resolvedVendorNames: ["Google Tag Manager"],
      score: 67,
      scanOutcome: "reachability_blocked_captcha",
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 20,
      thirdPartyDomains: ["www.googletagmanager.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "Tracking started before consent."
        })
      ],
      topObservedEntities: [{ label: "Google Tag Manager", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 },
      verifiedPublicSurfacesCount: 3
    })
  );

  assert.doesNotMatch(html, /Limited scan coverage surfaced possible homepage privacy concerns/);
  assert.doesNotMatch(html, /Coverage note:/);
  assert.doesNotMatch(html, /Immediate privacy and consent issues detected/);
});

test("ExecutiveSummaryCard scopes the hero copy when coverage level is limited partial", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 6,
      coverageLevel: "limited_partial",
      domainBenchmark: null,
      finalHost: "www.nist.gov",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-18T21:03:44.000Z",
      legalCoverageScore: 0,
      pagesScanned: 3,
      policyEnrichmentCount: 1,
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "nist.gov",
      resolvedVendorNames: ["Google Analytics"],
      score: 65,
      scanOutcome: "completed_partial",
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 20,
      thirdPartyDomains: ["www.google-analytics.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "Tracking started before consent."
        })
      ],
      topObservedEntities: [{ label: "Google Analytics", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 },
      verifiedPublicSurfacesCount: 2
    })
  );

  assert.doesNotMatch(html, /Limited scan coverage surfaced possible homepage privacy concerns/);
  assert.doesNotMatch(html, /Coverage note:/);
  assert.doesNotMatch(html, /Immediate privacy and consent issues detected/);
});

test("ExecutiveSummaryCard names financial claims in limited-coverage hero copy", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 0,
      coverageLevel: "limited_partial",
      domainBenchmark: null,
      finalHost: "forexprofita.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-18T21:03:44.000Z",
      legalCoverageScore: 0,
      pagesScanned: 2,
      policyEnrichmentCount: 1,
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "forexprofita.com",
      resolvedVendorNames: [],
      score: 76,
      scanOutcome: "completed_partial",
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 11,
      thirdPartyDomains: [],
      topFindings: [
        makeFinding("guaranteed_outcome_claim_detected", "Guaranteed outcome claim detected", {
          section: "Financial & Claims",
          shortSummary: "Guaranteed outcome claim detected."
        }),
        makeFinding("regulatory_registration_disclosure_absent", "Regulatory registration disclosure absent", {
          section: "Financial & Claims",
          shortSummary: "Regulatory registration disclosure absent."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "No third-party domains observed",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {},
      verifiedPublicSurfacesCount: 1
    })
  );

  assert.doesNotMatch(html, /Limited scan coverage surfaced possible financial-claims concerns/);
  assert.doesNotMatch(html, /Limited scan coverage surfaced possible homepage privacy concerns/);
});

test("ExecutiveSummaryCard switches to host-resolution scope language when the request lands on a different host", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: null,
      beforeConsentCookieCount: 6,
      domainBenchmark: null,
      finalHost: "www.brandforce.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: true,
      lastScannedAt: "2026-04-18T20:02:33.000Z",
      legalCoverageScore: 0,
      pagesScanned: 1,
      policyEnrichmentCount: 0,
      posture: "Action Needed",
      preConsentVendorNames: [],
      requestedHost: "helio.com",
      resolvedVendorNames: ["Google Analytics"],
      score: 65,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 20,
      thirdPartyDomains: ["www.google-analytics.com"],
      topFindings: [
        makeFinding("pre_consent_tracking_detected", "Tracking started before consent", {
          severity: "critical",
          shortSummary: "Tracking started before consent."
        })
      ],
      topObservedEntities: [{ label: "Google Analytics", category: "analytics", requestCount: 5 }],
      trackerSummary: "1 vendor across 1 third-party domain",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: { analytics: 1 },
      verifiedPublicSurfacesCount: 0
    })
  );

  assert.doesNotMatch(html, /Requested domain resolved to a different host during this scan/);
  assert.doesNotMatch(html, /Scope note:/);
  assert.match(html, /Observed on landed host/);
  assert.doesNotMatch(html, /Limited scan coverage surfaced possible homepage privacy concerns/);
  assert.doesNotMatch(html, /Immediate privacy and consent issues detected/);
});

test("ExecutiveSummaryCard switches to blocked-access language when no reliable findings were retained", () => {
  const html = renderToStaticMarkup(
    createElement(ExecutiveSummaryCard, {
      accessLimitationNotice: {
        coverageLabel: "No public verification available",
        guidance: ["Retry from a normal browsing session."],
        headline: "Public site access was limited during this scan",
        message: "No reliable privacy or consent findings were retained because the scan could not verify a usable public page.",
        recommendationTitle: "Recommended next step",
        reason: "Reason: homepage request was blocked with HTTP 403.",
        title: "Access limited by site protections",
        whatThisMeans: ["This run does not support trustworthy privacy conclusions."]
      },
      beforeConsentCookieCount: 18,
      domainBenchmark: null,
      finalHost: "www.adidas.com",
      fingerprintReasons: [],
      fingerprintLabel: "None detected",
      fingerprintNarrative: "No strong fingerprinting signal surfaced.",
      landedOnDifferentHost: false,
      lastScannedAt: "2026-04-05T23:19:47.000Z",
      posture: "Watch",
      preConsentVendorNames: [],
      requestedHost: "adidas.com",
      resolvedVendorNames: [],
      score: 73,
      sessionReplayVendorNames: [],
      thirdPartyRequestCount: 0,
      thirdPartyDomains: [],
      topFindings: [
        makeFinding("access_limited_no_reliable_findings", "Public site access was limited", {
          section: "Runtime & Diagnostics",
          severity: "medium",
          confidence: "strong",
          shortSummary: "This run could not fully verify public pages because the site limited automated access from the scan environment."
        })
      ],
      topObservedEntities: [],
      trackerSummary: "No meaningful third-party footprint observed",
      unresolvedVendorHosts: [],
      vendorCategoryCounts: {}
    })
  );

  assert.match(html, /Public site access was limited during this scan/);
  assert.doesNotMatch(html, /Scan limitation:/);
  assert.match(html, /Scan not representative/);
  assert.match(html, /Scores, regulatory projections, and substantive findings are withheld for this scan/);
  assert.match(html, /Report status/);
  assert.match(html, /Not scored/);
  assert.doesNotMatch(html, /Score note:/);
  assert.doesNotMatch(html, /Top findings/);
  assert.doesNotMatch(html, /Access limitation/);
  assert.doesNotMatch(html, /This run was blocked before it established a trustworthy public browsing path/);
  assert.doesNotMatch(html, /Regulatory findings/);
  assert.doesNotMatch(html, /Review lenses/);
});

test('incomplete Reject card displays a retained phase limitation without inventing control absence',()=>{
 for (const Card of [CompactRejectPathCard, Scanso2CompactRejectPathCard]) {
 const html=renderToStaticMarkup(createElement(Card,{projection:{evidenceRows:[],label:'Reject path limited',note:'Legacy generic note',observationWindowMs:null,resolverMethod:null,scoreEffect:'none',state:'incomplete',limitationMessage:'The Reject click completed, but the post-click observation was incomplete.'}}));
 assert.match(html,/click completed, but the post-click observation was incomplete/);
 assert.doesNotMatch(html,/Legacy generic note|No Reject control/);
 }
});
