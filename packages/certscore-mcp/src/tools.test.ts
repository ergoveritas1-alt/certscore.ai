import assert from "node:assert/strict";
import test from "node:test";
import { MCP_FREE_AUTHENTICATION_MESSAGE, MCP_FREE_AUTHENTICATION_INTRO_MESSAGE } from "@website-signal-risk-scanner/shared/dist/mcp-free-authentication.js";
import { apiAccessibilityAuditSummarySchema } from "@certscore/api-contracts";
import { readFileSync } from "node:fs";
import { CertScoreError, type PulseResult } from "@certscore/sdk";
import { mcpScanBundleOutputSchema, mcpScanStatusOutputSchema, mcpPreConsentCookiesTrackersOutputSchema } from "@certscore/api-contracts";
import { boundEvidencePacket, buildScanBundle, explainFinding, exportFindings, limitPreConsentRows, paginateFindingList, pulseReportText, scanBundleText, scanSiteText, scanStatusText, toToolError, toToolResult, withMcpAgentGuidance, withMcpScanProvenanceGuidance } from "./tools.js";

const budgetCore = JSON.parse(readFileSync(new URL('./test-fixtures/bundle-budget-core.json', import.meta.url), 'utf8'));

test("optional free authentication guidance preserves the current scan and next tool", () => {
  const payload = { type: "certscore_scan_job", status: "queued", scanId: "current-scan",
    recommendedNextTool: "certscore_get_scan_status", upgradeMessage: MCP_FREE_AUTHENTICATION_MESSAGE };
  const result = toToolResult(payload);
  assert.deepEqual(result.structuredContent, payload);
  const text = (result.content[0] as { text: string }).text;
  assert.match(text, /scanId=current-scan/);
  assert.match(text, /No paid plan is required/);
  assert.match(text, /Finish the current scan workflow/);
  const scanText = scanSiteText({ ...payload, upgradeMessage: MCP_FREE_AUTHENTICATION_INTRO_MESSAGE });
  assert.match(scanText, /Keep scanning free/);
  assert.match(scanText, /certscore_get_scan_status/);
  assert.doesNotMatch((toToolResult({ ...payload, upgradeMessage: null }).content[0] as { text: string }).text, /Hosted OAuth/);
});

test('5 KB bundles preserve complete posture coverage, accessibility and forms without mutating retained input', () => {
  for (const detail of ['summary', 'findings', 'evidence', 'full'] as const) {
    const scan = structuredClone(budgetCore.scan);
    const findings = Array.from({ length: 12 }, (_, i) => ({ type: 'certscore_finding', id: `fixture_finding_${i}`,
      label: 'Fixture tracking finding', criticality: 'high', confidence: 'good',
      plainEnglish: 'Synthetic fixture: tracking before consent — review the retained evidence.' }));
    const input = { scan, detail, maxBytes: 5000, responseCeilingBytes: 25000,
      report: { type: 'certscore_pulse', scanId: scan.scanId, domain: scan.domain,
        transportSecurity: budgetCore.transportSecurity },
      findings: { type: 'certscore_finding_list', scanId: scan.scanId, findings } } as any;
    const before = structuredClone(input);
    const result = buildScanBundle(input);
    assert.ok(result.mcpMetadata.actualBytes <= 5000, `${detail}: ${result.mcpMetadata.actualBytes}`);
    assert.equal(result.mcpMetadata.actualBytes, Buffer.byteLength(JSON.stringify(result)));
    assert.deepEqual(result.postureScores, scan.postureScores);
    assert.deepEqual(result.accessibilityAudit, scan.accessibilityAudit);
    assert.deepEqual(result.formsSummary, scan.formsSummary);
    assert.equal(result.score, scan.score);
    assert.equal(result.reportUrl, scan.links.report);
    assert.equal(result.scanFrom, scan.scanFrom);
    assert.equal(result.findings[0].id, findings[0]!.id);
    assert.equal(result.findingsMetadata.total, findings.length);
    assert.ok(result.mcpMetadata.omittedSections.includes('contentUrls'));
    assert.equal(result.mcpMetadata.omittedContentAvailableViaUrl, true);
    assert.deepEqual(input, before);
    assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(result));
  }
});

test('an irreducible core returns a bounded non-retryable error instead of an oversized or altered report', () => {
  const scan = structuredClone(budgetCore.scan);
  scan.postureScores.ccpaCpra.policyVersion = 'version_' + 'x'.repeat(30000);
  const before = structuredClone(scan);
  let failure: unknown;
  try {
    buildScanBundle({ scan, detail: 'findings', maxBytes: 5000, responseCeilingBytes: 25000,
      report: null, findings: { type: 'certscore_finding_list', scanId: scan.scanId, findings: [] } });
  } catch (error) { failure = error; }
  assert.ok(failure instanceof CertScoreError);
  assert.equal(failure.code, 'response_budget_exceeded');
  const result = toToolError(failure);
  assert.equal(result.isError, true);
  const payload = JSON.parse((result.content[0] as any).text);
  assert.equal(payload.error.retryable, false);
  assert.match(payload.error.recommendedNextAction, /certscore_get_report_evidence_page/);
  assert.doesNotMatch(payload.error.recommendedNextAction, /maxBytes=/);
  assert.ok(Buffer.byteLength(JSON.stringify(payload)) < 5000);
  assert.deepEqual(scan, before);
});

test('a budget correction retrieves the same intact core when it fits below the transport ceiling', () => {
  const scan = structuredClone(budgetCore.scan);
  scan.postureScores.ccpaCpra.policyVersion = 'version_' + 'x'.repeat(6000);
  const input = { scan, detail: 'findings' as const, maxBytes: 5000, responseCeilingBytes: 25000,
    report: null, findings: { type: 'certscore_finding_list' as const, scanId: scan.scanId, findings: [] } };
  let failure: unknown;
  try { buildScanBundle(input); } catch (error) { failure = error; }
  assert.ok(failure instanceof CertScoreError);
  const result = toToolError(failure);
  const error = JSON.parse((result.content[0] as any).text).error;
  const nextBudget = Number(error.recommendedNextAction.match(/maxBytes=(\d+)/)?.[1]);
  assert.ok(nextBudget > 5000 && nextBudget <= 25000);
  const corrected = buildScanBundle({ ...input, maxBytes: nextBudget });
  assert.ok(corrected.mcpMetadata.actualBytes <= nextBudget);
  assert.equal(corrected.scanId, scan.scanId);
  assert.deepEqual(corrected.postureScores, scan.postureScores);
});

test("MCP bundles retain required accessibility status and link to rule evidence", () => {
  const accessibilityAudit = apiAccessibilityAuditSummarySchema.parse({ status: "limited", required: true, scope: "starting_page_rendered_content",
    engine: "axe-core", engineVersion: "4.11.3", durationMs: 8000, failedRuleCount: null, affectedNodeCount: null, reviewRuleCount: null });
  const bundle = buildScanBundle({ detail: "summary", maxBytes: 8000, report: null,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", url: "https://example.com/", status: "completed_limited",
      score: 85, scoreStatus: "final", accessibilityAudit } as any });
  assert.deepEqual(bundle.accessibilityAudit, accessibilityAudit);
  assert.deepEqual(bundle.reviewNavigation?.evidenceIndex.find((row: any) => row.key === "accessibility")?.retrieval?.arguments,
    { scanId: "scan_123", section: "accessibility" });
  assert.equal(mcpScanBundleOutputSchema.safeParse(bundle).success, true);
});

test("MCP bundles retain both typed posture scores in bounded output", () => {
  const postureScores = { contractVersion: "certscore.posture-scores.v1", gdprEprivacy: {
    posture: "gdpr_eprivacy", score: 78, policyVersion: "gdpr-eprivacy-posture.v20", coverage: "scored", scope: "starting_page" },
    ccpaCpra: { posture: "ccpa_cpra", score: 86, policyVersion: "california-regulatory-posture.v1", coverage: "bounded", scope: "starting_page" } };
  const bundle = buildScanBundle({ detail: "summary", maxBytes: 8000, report: null,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", url: "https://example.com/", status: "completed",
      score: 78, scoreStatus: "final", postureScores } as any });
  assert.deepEqual(bundle.postureScores, postureScores);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
  assert.ok(bundle.mcpMetadata.actualBytes <= 8000);
  assert.match(scanBundleText(bundle), /GDPR\/ePrivacy-weighted=78\/100; CCPA\/CPRA=86\/100/);
});

test("MCP preserves the canonical accessibility score and capped deduction explanation", () => {
  const scoreExplanation = { contractVersion: "certscore.score-explanation.v1", scope: "starting_page_canonical_score",
    scoreVersion: "overall-posture.v7", policyVersion: "gdpr-eprivacy-posture.v17", baseScore: 100, scoreFloor: 0,
    score: 88, totalPolicyDeductionPoints: 12, deductions: [{ family: "accessibility", label: "Accessibility (WCAG)",
      deductionPoints: 12, rules: [{ ruleId: "keyboard_navigation_accessibility_issue", label: "Keyboard navigation", policyDeductionPoints: 6,
        findingIds: ["keyboard_navigation_accessibility_issue"], decisionVerification: "not_applicable" },
      { ruleId: "semantic_labeling_accessibility_issue", label: "Names and labels", policyDeductionPoints: 4,
        findingIds: ["semantic_labeling_accessibility_issue"], decisionVerification: "not_applicable" },
      { ruleId: "visual_contrast_accessibility_issue", label: "Contrast (remaining cap)", policyDeductionPoints: 2,
        findingIds: ["visual_contrast_accessibility_issue"], decisionVerification: "not_applicable" }] }] };
  const bundle = buildScanBundle({ detail: "summary", maxBytes: 8000, report: null,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", url: "https://example.com/", status: "completed",
      score: 88, scoreStatus: "final", scoreExplanation } as any });
  assert.equal(bundle.score, 88);
  assert.deepEqual(bundle.scoreExplanation, scoreExplanation);
  assert.doesNotMatch(scanBundleText(bundle), /Canonical score deduction|decision verification=/);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("bounded MCP bundles retain form phases, canonical Reject deductions and focused forms navigation", () => {
  const formsSummary = { contractVersion: "certscore.forms-summary.v1", scope: "starting_page_reportable_observations",
    totalObserved: 2, preConsentObserved: 0, afterAcceptObserved: 2, preConsentCapture: "complete", afterAcceptCapture: "retained" };
  for (const decisionVerification of ["confirmed", "unconfirmed"]) {
    const scoreExplanation = { contractVersion: "certscore.score-explanation.v1", scope: "starting_page_canonical_score",
      scoreVersion: "overall-score.v1", policyVersion: "gdpr-eprivacy-posture.v16", baseScore: 100, scoreFloor: 0,
      score: 85, totalPolicyDeductionPoints: 15, deductions: [{ family: "post_refusal_enforcement", label: "Post-refusal",
        deductionPoints: 15, rules: [{ ruleId: "post_reject_tracking_reduction", label: "Post-Reject activity", policyDeductionPoints: 15,
          findingIds: ["regulatory_gap__gdpr_eprivacy__post_reject_tracking_reduction"], decisionVerification }] }] };
    const bundle = buildScanBundle({ detail: "summary", maxBytes: 8000, report: null,
      findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
      scan: { type: "certscore_scan", scanId: "scan_123", domain: "sits.example", url: "https://sits.example/en/", status: "completed",
        score: 85, scoreStatus: "final", formsSummary, scoreExplanation } as any });
    assert.deepEqual(bundle.formsSummary, formsSummary);
    assert.deepEqual(bundle.scoreExplanation, scoreExplanation);
    assert.equal(bundle.score, 85);
    assert.ok(bundle.mcpMetadata.actualBytes <= 8000);
    assert.deepEqual(bundle.reviewNavigation?.evidenceIndex.find((row: any) => row.key === "forms")?.retrieval?.arguments,
      { scanId: "scan_123", section: "forms" });
    assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
    const text = scanBundleText(bundle);
    assert.match(text, /Forms observed \(starting page\): 2; pre-consent=0; after Accept click=2/);
    assert.match(text, /section=forms/);
    assert.doesNotMatch(text, /Canonical score deduction|decision verification=/);

    const bounded = buildScanBundle({ detail: "summary", maxBytes: 8000, report: null,
      findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
      scan: { type: "certscore_scan", scanId: "scan_123", domain: "sits.example", url: "https://sits.example/en/", status: "completed",
        score: 85, scoreStatus: "final", formsSummary, scoreExplanation,
        gpcResponse: { retainedDiagnostic: "x".repeat(10_000) } } as any });
    assert.deepEqual(bounded.formsSummary, formsSummary);
    assert.deepEqual(bounded.scoreExplanation, scoreExplanation);
    assert.equal(bounded.gpcResponse, undefined);
    assert.ok(bounded.mcpMetadata.omittedSections.includes("gpcResponse"));
    assert.ok(bounded.mcpMetadata.actualBytes <= 8000);
    assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bounded));
    assert.doesNotMatch(scanBundleText(bounded), /Canonical score deduction|decision verification=/);
  }
});

const report = {
  type: "certscore_pulse",
  scanId: "scan_123",
  domain: "example.com",
  summary: {
    headline: "Automated scan surfaced review signals.",
    score: 72
  },
  topFindings: [
    {
      id: "pre_consent_tracking_detected",
      label: "Tracking started before consent",
      criticality: "critical",
      confidence: "strong",
      plainEnglish: "Runtime evidence showed non-essential tracking before a consent choice.",
      evidence: {
        summary: "A third-party tracking request was observed before consent.",
        exampleEvents: [{ type: "request", vendor: "Example Analytics" }],
        fullEvidenceUrl: "https://certscore.ai/scan/scan_123#finding-pre_consent_tracking_detected"
      },
      evidenceDigest: {
        basis: "runtime_observation",
        hasTimingAnchor: true
      },
      reviewLenses: ["GDPR / ePrivacy"],
      nextStep: "Review whether the vendor should be consent-gated."
    }
  ],
  coverage: {
    limitations: ["Automated public-web scan only."]
  },
  disclaimer: "Automated public-web observations for human and agentic review."
} satisfies PulseResult;

function publicFinding(id: string, text = "Observed evidence.") {
  return {
    type: "certscore_finding",
    id,
    scanId: "scan_123",
    label: `Finding ${id}`,
    criticality: "high",
    confidence: "good",
    plainEnglish: text,
    reviewLenses: ["GDPR / ePrivacy"],
    evidence: {
      basis: "runtime_observation",
      summary: text,
      phase: "pre_consent",
      exampleCount: 1,
      examplesShown: 1,
      examplesAvailable: 1,
      hasTimingAnchor: true
    },
    nextStep: "Review the retained evidence.",
    links: {
      self: `https://certscore.ai/api/v2/scans/scan_123/findings/${id}`,
      report: "https://certscore.ai/scan/scan_123"
    }
  };
}

test("exportFindings returns structured finding payloads", () => {
  const exported = exportFindings(report);
  assert.equal(exported.type, "certscore_mcp_findings_export");
  assert.equal(exported.scanId, "scan_123");
  assert.equal(exported.findings.length, 1);
  assert.equal(exported.findings[0]?.id, "pre_consent_tracking_detected");
  assert.equal(exported.findings[0]?.evidenceSummary, "A third-party tracking request was observed before consent.");
});

test("MCP export and explanation preserve structured no-go messaging", () => {
  const noGoReport = {
    ...report,
    scanStatus: "completed_limited",
    resultDisposition: "no_go",
    noGo: {
      reasonCode: "site_not_ready",
      title: "The site is not ready for scanning",
      explanation: "The retained page was a prelaunch experience.",
      summary: "A prelaunch page was observed.",
      limitationKind: "target_site_state",
      recommendedNextAction: "Retry after launch.",
      retryLikelyToHelp: false
    },
    topFindings: [{
      id: "scan_quality_visual_no_go",
      label: "The site is not ready for scanning",
      plainEnglish: "The retained page was a prelaunch experience.",
      nextStep: "Retry after launch."
    }]
  } satisfies PulseResult;
  const exported = exportFindings(noGoReport);
  const explained = explainFinding(noGoReport, "scan_quality_visual_no_go");
  assert.equal(exported.resultDisposition, "no_go");
  assert.equal(exported.noGo?.reasonCode, "site_not_ready");
  assert.equal(exported.noGo?.recommendedNextAction, "Retry after launch.");
  assert.equal(explained.noGo?.title, "The site is not ready for scanning");
});

test("MCP export preserves every supported no-go reason", () => {
  const reasons = [
    "blank_or_unusable_page", "loading_or_stalled", "redirect_only_page", "not_found_404", "parked_or_placeholder",
    "site_not_ready", "captcha_or_challenge", "access_denied_or_forbidden_page", "rate_limited_429",
    "server_error_5xx", "configuration_error", "maintenance_or_unavailable", "tls_or_certificate_error",
    "unsupported_region", "target_unreachable_or_unsuitable", "navigation_transport_failure", "visual_capture_failed_or_placeholder",
    "retained_visual_error_shell", "runtime_capture_unverified", "unknown"
  ] as const;
  for (const reasonCode of reasons) {
    const exported = exportFindings({
      ...report,
      scanStatus: "completed_limited",
      resultDisposition: "no_go",
      noGo: {
        reasonCode,
        title: "Customer-safe title",
        explanation: "Customer-safe explanation of the observed page state.",
        summary: "The scan completed with limited coverage.",
        limitationKind: "target_site_state",
        recommendedNextAction: "Review the retained evidence and retry when appropriate.",
        retryLikelyToHelp: true
      }
    });
    assert.equal(exported.noGo?.reasonCode, reasonCode, reasonCode);
  }
});

test("explainFinding includes evidence and caveats", () => {
  const explanation = explainFinding(report, "pre_consent_tracking_detected");
  assert.equal(explanation.found, true);
  assert.equal(explanation.label, "Tracking started before consent");
  assert.deepEqual(explanation.caveats, ["Automated public-web scan only."]);
});

test("explainFinding returns available IDs when finding is absent", () => {
  const explanation = explainFinding(report, "missing");
  assert.equal(explanation.found, false);
  assert.deepEqual(explanation.availableFindingIds, ["pre_consent_tracking_detected"]);
});

test("toToolResult returns concise text and structured content without duplicating JSON", () => {
  const result = toToolResult({ type: "fixture", ok: true });
  assert.deepEqual(result.structuredContent, { type: "fixture", ok: true });
  assert.equal(result.content[0]?.type, "text");
  assert.equal(result.content[0]?.text, "CertScore.ai fixture. Full result is in structuredContent.");
});

test("guided active scan status withholds the report URL until the canonical report is ready", () => {
  const result = toToolResult(withMcpAgentGuidance({
    type: "certscore_scan_job",
    scanId: "scan_123",
    status: "running"
  }));

  assert.equal((result.structuredContent as Record<string, unknown>).reportUrl, null);
  assert.doesNotMatch(result.content[0]?.type === "text" ? result.content[0].text : "", /full report=/);
});

test("MCP Light polling guidance waits 15 seconds after creation and adapts active status polling", () => {
  const created = withMcpAgentGuidance({
    type: "certscore_scan_job",
    scanId: "scan_created",
    status: "running",
    retryAfterSeconds: 1,
  }, "unknown", "scan_creation");
  const queued = withMcpScanProvenanceGuidance({
    type: "certscore_scan_job",
    scanId: "scan_queued",
    status: "queued",
    retryAfterSeconds: 1,
  }, "existing_scan_retrieved");
  const running = withMcpScanProvenanceGuidance({
    type: "certscore_scan_job",
    scanId: "scan_running",
    status: "running",
    retryAfterSeconds: 1,
  }, "existing_scan_retrieved");
  const finalizing = withMcpScanProvenanceGuidance({
    type: "certscore_scan_job",
    scanId: "scan_finalizing",
    status: "finalizing",
    retryAfterSeconds: 2,
  }, "existing_scan_retrieved");

  assert.equal(created.retryAfterSeconds, 15);
  assert.match(created.recommendedNextAction, /Wait at least 15 seconds/);
  assert.equal(queued.retryAfterSeconds, 10);
  assert.match(queued.recommendedNextAction, /Wait at least 10 seconds/);
  assert.equal(running.retryAfterSeconds, 5);
  assert.match(running.recommendedNextAction, /Wait at least 5 seconds/);
  assert.equal(finalizing.retryAfterSeconds, 5);
  assert.match(scanStatusText(finalizing), /Next: Wait at least 5 seconds/);
});

test("scanSiteText lists bounded partial-preview cookie, tracker, category, and timing observations", () => {
  const guided = withMcpAgentGuidance({
    type: "certscore_scan_job",
    scanId: "scan_preview_123",
    status: "running",
    retryAfterSeconds: 2,
    recommendedNextAction: "Poll status after the returned delay.",
    preConsentPreview: {
      type: "certscore_pre_consent_preview",
      resultStage: "preliminary",
      final: false,
      sourceLane: "runtime_evidence",
      generatedAt: "2026-08-29T04:00:03.000Z",
      runtimeCoverage: { status: "limited_partial", limitationKeys: ["six_second_checkpoint"] },
      summary: {
        cookieCount: 1,
        returnedCookieCount: 1,
        trackerCount: 1,
        trackingVendorCount: 1,
        returnedTrackingVendorCount: 1,
        operationalVendorCount: 1,
        returnedOperationalVendorCount: 1,
        thirdPartyRequestCount: 3,
        vendorCount: 2,
      },
      cookies: [{
        name: "_ga",
        domain: "example.com",
        party: "first_party",
        purpose: "analytics",
        essentiality: "non_essential",
        observedAtMs: 1200,
      }],
      trackers: [{
        vendor: "Example Analytics",
        product: "Example Analytics Pixel",
        purpose: "analytics",
        confidence: 0.95,
        domains: ["analytics.example.test"],
      }],
      operationalVendors: [{
        vendor: "Cloudflare",
        product: "Cloudflare Bot Management",
        purpose: "security",
        confidence: 0.98,
        domains: ["example.com"],
      }],
      truncated: { cookies: false, trackers: false, operationalVendors: false },
      mustContinuePolling: true,
      observationOnlyDisclaimer: "Preliminary passive runtime observations only.",
    },
  });
  const text = scanSiteText(guided);

  assert.match(guided.recommendedNextAction, /partial preview of passive evidence/i);
  assert.match(guided.recommendedNextAction, /not the full scan tally/i);
  assert.match(guided.recommendedNextAction, /Wait at least 2 seconds/);
  assert.match(guided.recommendedNextAction, /certscore_get_scan_bundle for the completed scan's final returned tally/i);
  assert.match(text, /scanId=scan_preview_123; status=running/);
  assert.match(text, /cookies captured=1; cookie identities returned=1; tracking vendors captured=1; tracking vendor identities returned=1/);
  assert.match(text, /operational\/security\/consent vendors captured=1; operational identities returned=1/);
  assert.match(text, /PARTIAL PREVIEW: These are checkpoint-only partial counts, not the full scan tally/i);
  assert.match(text, /do not present them as final totals or stop the workflow/i);
  assert.match(text, /Cookie _ga; domain=example\.com; party=first_party; category\/purpose=analytics; essentiality=non_essential; observedAtMs=1200ms \(t\+1\.200s\)/);
  assert.match(text, /Tracking vendor Example Analytics; product=Example Analytics Pixel; category\/purpose=analytics; confidence=0\.95; domains=analytics\.example\.test/);
  assert.match(text, /Operational vendor Cloudflare; product=Cloudflare Bot Management; category\/purpose=security; confidence=0\.98; domains=example\.com/);
  assert.match(text, /broader trackerCount may include those categories/i);
  assert.match(text, /per-tracker first-seen milliseconds are not part of the preliminary preview contract/i);
  assert.match(text, /Continue with certscore_get_scan_status using the unchanged scanId scan_preview_123/i);
  assert.match(text, /certscore_get_scan_bundle for the completed scan's final returned tally/i);
  assert.ok(text.length <= 8_000);
});

test("buildScanBundle honors the caller's byte budget", () => {
  const bundle = buildScanBundle({
    detail: "full",
    evidence: { ...report, evidenceSafetyNotes: ["x".repeat(20_000)] },
    findings: {
      type: "certscore_finding_list",
      findings: Array.from({ length: 20 }, (_, index) => ({ id: `finding_${index}`, label: "x".repeat(2_000) }))
    },
    maxBytes: 8_000,
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      rows: Array.from({ length: 20 }, (_, index) => ({ id: `row_${index}`, label: "y".repeat(2_000) })),
      summary: { rowCount: 20 }
    },
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      scanFrom: "eu_ie",
      score: 72
    }
  } as any);

  assert.ok(new TextEncoder().encode(JSON.stringify(bundle)).byteLength <= 8_000);
  assert.equal(bundle.scanFrom, "eu_ie");
  assert.equal((bundle.mcpMetadata as Record<string, unknown>).requestedMaxBytes, 8_000);
  assert.equal((bundle.mcpMetadata as Record<string, unknown>).effectiveMaxBytes, 8_000);
  assert.equal((bundle.mcpMetadata as Record<string, unknown>).responseCeilingBytes, 200_000);
  assert.equal((bundle.mcpMetadata as Record<string, unknown>).responseBudgetClamped, false);
  assert.equal((bundle.mcpMetadata as Record<string, unknown>).truncated, true);
  assert.equal((bundle.mcpMetadata as Record<string, unknown>).actualBytes, new TextEncoder().encode(JSON.stringify(bundle)).byteLength);
  assert.equal(typeof (bundle.mcpMetadata as Record<string, unknown>).truncationReason, "string");
  assert.equal(bundle.preConsentCookiesTrackers.total, 20);
  assert.equal(bundle.preConsentCookiesTrackers.returned, bundle.preConsentCookiesTrackers.rows.length);
  assert.equal(bundle.preConsentCookiesTrackers.truncated, true);
});

test("Light response ceiling is explicit and does not recommend refetching complete canonical findings", () => {
  const bundle = buildScanBundle({
    detail: "full",
    evidence: { ...report, evidenceSafetyNotes: ["x".repeat(20_000)] },
    findings: {
      type: "certscore_finding_list",
      findings: Array.from({ length: 20 }, (_, index) => ({
        ...publicFinding(`finding_${index}`),
        plainEnglish: `Observed canonical projection ${index}: ${"x".repeat(2_000)}`
      }))
    },
    maxBytes: 200_000,
    maxFindings: 20,
    preConsentCookiesTrackers: null,
    report,
    requestedMaxBytes: 200_000,
    responseCeilingBytes: 25_000,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      links: { report: "https://certscore.ai/scan/scan_123" }
    }
  } as any);

  assert.equal(bundle.mcpMetadata.requestedMaxBytes, 200_000);
  assert.equal(bundle.mcpMetadata.effectiveMaxBytes, 25_000);
  assert.equal(bundle.mcpMetadata.responseCeilingBytes, 25_000);
  assert.equal(bundle.mcpMetadata.responseBudgetClamped, true);
  assert.ok(bundle.mcpMetadata.fullPayloadBytes > 25_000);
  assert.equal(bundle.mcpMetadata.nextRecommendedMaxBytes, null);
  assert.equal(bundle.mcpMetadata.canonicalFindingsComplete, true);
  assert.match(bundle.recommendedNextAction, /Canonical findings complete/i);
  assert.match(bundle.recommendedNextAction, /retry only for omitted envelope detail/i);
  assert.ok(bundle.mcpMetadata.actualBytes <= 25_000);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("documented 8 KB findings budget preserves compact row-level pre-consent evidence", () => {
  const bundle = buildScanBundle({
    detail: "findings",
    evidence: null,
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_123",
      findings: Array.from({ length: 5 }, (_, index) => publicFinding(`finding_${index}`))
    },
    maxBytes: 8_000,
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      rows: Array.from({ length: 24 }, (_, index) => ({
        id: `tracker_${index}`,
        kind: "tracker",
        name: `Tracker ${index}`,
        cookieNames: [],
        vendor: `Vendor ${index}`,
        purpose: "Audience measurement",
        category: "Analytics",
        confidence: "high",
        firstObservedAtMs: 4_000 + index,
        domains: [`tracker-${index}.example`],
        requestCount: null,
        evidenceClassification: {
          basis: "public_report_projection",
          phase: "pre_consent",
          observedBeforeConsent: true,
          party: "third_party",
          priority: "high"
        }
      })),
      summary: { rowCount: 24 }
    },
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      url: "https://example.com",
      status: "completed",
      scanFrom: "eu_ie",
      score: 72,
      scoreStatus: "final",
      links: {
        self: "https://certscore.ai/api/v2/scans/scan_123",
        report: "https://certscore.ai/scan/scan_123",
        findings: "https://certscore.ai/api/v2/scans/scan_123/findings",
        pulse: "https://certscore.ai/api/v2/scans/scan_123/pulse",
        preConsentCookiesTrackers: "https://certscore.ai/api/v2/scans/scan_123/pre-consent-cookies-trackers"
      }
    }
  } as any);

  const text = scanBundleText(bundle);
  assert.ok(bundle.mcpMetadata.actualBytes <= 8_000);
  assert.ok(bundle.preConsentCookiesTrackers.returned >= 1);
  assert.ok(bundle.preConsentCookiesTrackers.rows.length >= 1);
  assert.match(text, /- tracker: Tracker 0;/);
  assert.match(text, /vendor=Vendor 0; purpose=Audience measurement; category=Analytics;/);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("5 KB floor keeps canonical post-refusal findings ahead of pre-consent findings", () => {
  const orderedIds = [
    "pre_consent_tracking_detected",
    "pre_consent_cookie_storage",
    "post_refusal_non_essential_activity",
    "pre_consent_storage_not_cleared",
    "refusal_signal_contradicts_action",
  ];
  const bundle = buildScanBundle({
    detail: "findings",
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_post_refusal_budget",
      findings: orderedIds.map((id) => publicFinding(id)),
    },
    maxBytes: 5_000,
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      rows: Array.from({ length: 20 }, (_, index) => ({
        id: `inventory_${index}`,
        kind: "tracker",
        name: `Inventory ${index}`,
        cookieNames: [],
        vendor: `Vendor ${index}`,
        purpose: "Analytics",
        category: "Analytics",
        confidence: "high",
      })),
      summary: { rowCount: 20 },
    },
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_post_refusal_budget",
      domain: "example.com",
      status: "completed",
      links: {
        findings: "https://certscore.ai/api/v2/scans/scan_post_refusal_budget/findings",
        report: "https://certscore.ai/scan/scan_post_refusal_budget",
      },
    },
  } as any);

  assert.deepEqual(
    bundle.findings.slice(0, 3).map((finding: Record<string, unknown>) => finding.id),
    [
      "post_refusal_non_essential_activity",
      "pre_consent_storage_not_cleared",
      "refusal_signal_contradicts_action",
    ],
  );
  assert.equal(bundle.findingsMetadata.returned, 5);
  assert.equal(bundle.mcpMetadata.canonicalFindingsComplete, true);
  assert.ok(bundle.mcpMetadata.actualBytes <= 5_000);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("buildScanBundle implements materially distinct detail modes", () => {
  const common = {
    evidence: { ...report, evidenceSafetyNotes: ["Retained evidence is bounded."] },
    findings: {
      type: "certscore_finding_list",
      findings: Array.from({ length: 8 }, (_, index) => ({
        id: `finding_${index}`,
        label: `Finding ${index}`,
        detail: { caveats: ["Review evidence."] },
        evidence: { summary: "Observed evidence.", examples: [{ type: "page" }] }
      }))
    },
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      rows: [{ id: "row_1" }],
      summary: { rowCount: 1 }
    },
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      score: 72
    }
  } as any;

  const summary = buildScanBundle({ ...common, detail: "summary" });
  const findings = buildScanBundle({ ...common, detail: "findings" });
  const evidence = buildScanBundle({ ...common, detail: "evidence" });
  const full = buildScanBundle({ ...common, detail: "full" });

  assert.equal(summary.detail, "summary");
  assert.equal(summary.findings.length, 5);
  assert.equal(summary.findingsMetadata.returned, 5);
  assert.equal(summary.findingsMetadata.total, 8);
  assert.equal(summary.findingsMetadata.truncated, true);
  assert.ok(summary.mcpMetadata.omittedSections.includes("additionalFindings"));
  assert.equal(findings.detail, "findings");
  assert.equal(findings.findings.length, 8);
  assert.equal(findings.findings[0]?.detail, undefined);
  assert.equal(evidence.detail, "evidence");
  assert.equal(evidence.evidenceSummary !== undefined, true);
  assert.ok(Array.isArray(evidence.evidenceSummary.digests));
  assert.equal(evidence.fullReport, undefined);
  assert.equal(full.detail, "full");
  assert.equal(full.evidenceSummary !== undefined, true);
  assert.equal(full.fullReport !== undefined, true);
  assert.equal(full.fullReport.findings, undefined);
  assert.equal(full.fullReport.topFindings !== undefined, true);
  assert.equal(full.fullReport.transportSecurity, undefined);
  assert.deepEqual(full.mcpMetadata.deduplicatedSections, []);
  assert.equal(summary.preConsentCookiesTrackers.returned, 1);
  assert.equal(summary.preConsentCookiesTrackers.rows[0]?.evidenceClassification.basis, "public_report_projection");
});

test("zero-finding MCP evidence follow-up returns observed external activity and concise scope", () => {
  const scan = {
    type: "certscore_scan", scanId: "scan_123", domain: "example.com", status: "completed",
    score: 100, scoreStatus: "final", coverage: {
      status: "partial", scopeSummary: "1 public page scanned. Signed-in behavior was not assessed.",
      summary: "Automated public-web scan completed with coverage limitations.",
    },
  } as any;
  const reportWithEvidence = {
    ...report,
    topFindings: [],
    counts: { thirdPartyDomainsObserved: 1, classifiedTrackerVendors: 0 },
    unclassifiedExternalRequests: { items: [{
      hostname: "cdn.example.net",
      path: "/library.js", resourceType: "script", observedAtMs: 320,
    }] },
  } as any;
  const bundle = buildScanBundle({
    detail: "evidence", scan, report: reportWithEvidence, evidence: reportWithEvidence,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    responseCeilingBytes: 25_000, maxBytes: 8_000,
  });
  assert.equal(bundle.evidenceSummary.externalRequestSample[0]?.host, "cdn.example.net");
  assert.equal(bundle.evidenceSummary.digests.length, 0);
  assert.match(scanBundleText(bundle), /Observed external domains: 1; classified tracker vendors: 0/);
  assert.match(scanBundleText(bundle), /1 public page scanned/);
  assert.equal(mcpScanBundleOutputSchema.safeParse(bundle).success, true);
});

test("scan bundle exposes bounded canonical transport security across detail modes", () => {
  const transportSecurity = {
    status: "available",
    evidenceRetained: true,
    observationCounts: {
      total: 5,
      observedPositive: 5,
      concernOrReview: 0,
      notObserved: 0,
      unavailable: 0
    },
    observations: [
      ["transport_security_https_delivery", "HTTPS delivery for scanned pages", "The scanned page was served over HTTPS in the retained transport observation."],
      ["transport_security_tls_certificate", "Valid SSL/TLS certificate", "The strict TLS probe verified the HTTPS origin certificate."],
      ["transport_security_http_redirect", "HTTP redirects to HTTPS", "The explicit HTTP-origin probe redirected to HTTPS."],
      ["transport_security_mixed_content", "Mixed content", "No mixed-content HTTP subresources were retained for the scanned HTTPS page."],
      ["transport_security_form_transport", "Observed form transport", "No insecure observed form transport was retained for the scanned page."]
    ].map(([id, label, summary]) => ({
      id,
      label,
      status: "Observed",
      assessmentStatus: "checked",
      evidenceState: "observed",
      summary,
      evidenceRefs: ["ref_transport_security"]
    })),
    limitations: [
      "Only the listed canonical observations are represented. Do not infer HSTS, supported TLS versions, cipher suites, or certificate properties that are not explicitly returned."
    ],
    retainedSummary: {
      evidenceRetained: true,
      pageHttpsObserved: true,
      httpRedirectsToHttps: true,
      validTlsCertificate: true,
      mixedContentObserved: false,
      insecureFormTransportObserved: false
    }
  };
  const reportWithTransport = {
    ...report,
    findings: [publicFinding("tls")],
    topFindings: [publicFinding("tls")],
    transportSecurity,
    executiveSummary: {
      consentPlatform: "OneTrust",
      trackerFootprint: { vendors: 2, domains: 3, cookies: 1 },
      policySurfaces: [{
        type: "privacy_policy",
        title: "Privacy Policy",
        url: "https://example.com/privacy"
      }]
    }
  };
  const common = {
    evidence: { ...reportWithTransport, evidenceSafetyNotes: ["Bounded public evidence."] },
    findings: { type: "certscore_finding_list", findings: [publicFinding("tls")] },
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      rows: [{ id: "row_1", kind: "cookie", name: "cmp" }],
      summary: { rowCount: 1 }
    },
    report: reportWithTransport,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      score: 72,
      freshness: { status: "fresh" },
      scanFrom: "eu_ie"
    }
  } as any;

  const summary = buildScanBundle({ ...common, detail: "summary" });
  const evidence = buildScanBundle({ ...common, detail: "evidence" });
  const full = buildScanBundle({ ...common, detail: "full" });
  const tightFindings = buildScanBundle({
    ...common,
    detail: "findings",
    findings: {
      type: "certscore_finding_list",
      findings: Array.from({ length: 5 }, (_, index) => publicFinding(
        `finding_${index}`,
        "Observed runtime evidence surfaced a bounded review signal that should be reviewed against the retained evidence."
      ))
    },
    maxBytes: 5_000
  });

  mcpScanBundleOutputSchema.parse(summary);
  mcpScanBundleOutputSchema.parse(evidence);
  mcpScanBundleOutputSchema.parse(full);
  assert.equal(summary.transportSecurity.status, "available");
  assert.equal(summary.transportSecurity.observations.length, 5);
  assert.equal(summary.transportSecurity.observations[0]?.label, "HTTPS delivery for scanned pages");
  assert.deepEqual(summary.transportSecurity.observations[0]?.evidenceRefs, []);
  assert.equal(evidence.transportSecurity.observations.length, 5);
  assert.equal(evidence.transportSecurity.retainedSummary, undefined);
  assert.equal(full.transportSecurity.observations.length, 5);
  assert.equal(full.transportSecurity.retainedSummary.validTlsCertificate, true);
  assert.equal(full.fullReport.findings, undefined);
  assert.equal(full.fullReport.topFindings, undefined);
  assert.equal(full.fullReport.transportSecurity, undefined);
  assert.deepEqual(full.mcpMetadata.deduplicatedSections, [
    "fullReport.findings",
    "fullReport.topFindings",
    "fullReport.transportSecurity"
  ]);
  assert.equal(full.preConsentCookiesTrackers.rows[0]?.name, "cmp");
  assert.equal(full.findings[0]?.id, "tls");
  assert.equal(full.summary.executiveSummary.consentPlatform, "OneTrust");
  assert.deepEqual(full.summary.executiveSummary.trackerFootprint, { vendors: 2, domains: 3, cookies: 1 });
  assert.equal(full.summary.executiveSummary.policySurfaces[0]?.url, "https://example.com/privacy");
  assert.match(scanBundleText(summary), /Transport security: status=available/);
  assert.match(scanBundleText(summary), /Valid SSL\/TLS certificate; status=Observed/);
  assert.match(scanBundleText(evidence), /Transport security: status=available/);
  assert.match(scanBundleText(evidence), /Valid SSL\/TLS certificate; status=Observed/);
  assert.doesNotMatch(JSON.stringify(full.transportSecurity), /hstsEnabled|tlsVersionMinSupported|cipherSuites/);
  assert.equal(tightFindings.findingsMetadata.returned, 5);
  assert.equal(tightFindings.transportSecurity.observations.length, 0);
  assert.ok(tightFindings.mcpMetadata.omittedSections.includes("transportSecurityDetail"));
  assert.ok(tightFindings.mcpMetadata.actualBytes <= 5_000);
});

test("scan bundle explicitly reports unavailable transport evidence without a positive conclusion", () => {
  const bundle = buildScanBundle({
    detail: "full",
    evidence: report,
    findings: { type: "certscore_finding_list", findings: [] },
    preConsentCookiesTrackers: null,
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      score: 72
    }
  } as any);

  assert.equal(bundle.transportSecurity.status, "unavailable");
  assert.equal(bundle.transportSecurity.evidenceRetained, false);
  assert.deepEqual(bundle.transportSecurity.observations, []);
  assert.match(bundle.transportSecurity.limitations[0], /Do not infer a positive transport result/);
  assert.match(scanBundleText(bundle), /Transport security: status=unavailable/);
});

test("summary groups exact duplicate finding labels while findings mode preserves canonical rows", () => {
  const common = {
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_123",
      findings: [
        { ...publicFinding("decline_control", "First projected row."), label: "Decline consent control" },
        { ...publicFinding("regulatory_decline_control", "Second projected row."), label: "Decline consent control" },
        { ...publicFinding("tls", "TLS projected row."), label: "Valid SSL/TLS certificate" }
      ]
    },
    preConsentCookiesTrackers: null,
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      score: 60
    }
  } as any;

  const summary = buildScanBundle({ ...common, detail: "summary" });
  const findings = buildScanBundle({ ...common, detail: "findings" });

  assert.deepEqual(summary.findings.map((finding: Record<string, unknown>) => finding.label), [
    "Decline consent control",
    "Valid SSL/TLS certificate"
  ]);
  assert.deepEqual(summary.findingsMetadata, { shown: 2, returned: 2, total: 3, truncated: true });
  assert.equal(findings.findings.length, 3);
});

test("findings and evidence modes preserve useful content at the 5000-byte minimum", () => {
  const common = {
    evidence: { ...report, evidenceSafetyNotes: ["Public-safe retained evidence only."] },
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_123",
      findings: [publicFinding("finding_1", "x".repeat(1_200))]
    },
    maxBytes: 5_000,
    preConsentCookiesTrackers: null,
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      url: "https://example.com",
      status: "completed",
      scanFrom: "eu_ie",
      score: 72,
      scoreStatus: "final",
      links: {
        self: "https://certscore.ai/api/v2/scans/scan_123",
        status: "https://certscore.ai/api/v2/scans/scan_123/status",
        report: "https://certscore.ai/scan/scan_123",
        findings: "https://certscore.ai/api/v2/scans/scan_123/findings",
        pulse: "https://certscore.ai/api/v2/scans/scan_123/pulse",
        latestDomainScan: "https://certscore.ai/api/v2/domains/example.com/latest",
        docs: "https://certscore.ai/api/v2/openapi.json",
        diagnostics: "https://certscore.ai/api/v2/scans/scan_123/diagnostics",
        preConsentCookiesTrackers: "https://certscore.ai/api/v2/scans/scan_123/pre-consent-cookies-trackers",
        summaryJsonUrl: "https://certscore.ai/api/v1/pulse?scanId=scan_123&detail=summary",
        evidenceJsonUrl: "https://certscore.ai/api/v1/pulse?scanId=scan_123&detail=evidence",
        fullReportUrl: "https://certscore.ai/scan/scan_123",
        markdownUrl: "https://certscore.ai/api/v1/pulse?url=https%3A%2F%2Fexample.com&format=markdown",
        docsUrl: "https://certscore.ai/api-pulse",
        findingsReferenceUrl: "https://certscore.ai/findings",
        jsonUrl: "https://certscore.ai/api/v1/pulse?url=https%3A%2F%2Fexample.com",
        scanJsonUrl: "https://certscore.ai/api/v1/pulse?scanId=scan_123",
        fullJsonUrl: "https://certscore.ai/api/v1/pulse?url=https%3A%2F%2Fexample.com&detail=full"
      }
    }
  } as any;

  const findings = buildScanBundle({ ...common, detail: "findings" });
  const evidence = buildScanBundle({ ...common, detail: "evidence" });

  assert.equal(findings.findings.length, 1);
  assert.equal(findings.scanFrom, "eu_ie");
  assert.equal(findings.findings[0]?.id, "finding_1");
  assert.equal(
    findings.findings[0]?.links?.self ?? findings.findings[0]?.evidenceUrl,
    "https://certscore.ai/api/v2/scans/scan_123/findings/finding_1"
  );
  assert.ok(findings.mcpMetadata.actualBytes <= 5_000);
  assert.equal(evidence.findings.length, 1);
  assert.equal(evidence.scanFrom, "eu_ie");
  assert.equal(evidence.evidenceSummary.digests[0]?.findingId, "finding_1");
  assert.equal(typeof evidence.evidenceSummary.digests[0]?.evidenceUrl, "string");
  assert.ok(evidence.mcpMetadata.actualBytes <= 5_000);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(findings));
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(evidence));
});

test("5000-byte findings bundles preserve realistic core finding rows before optional inventory", () => {
  const scanId = "00000000-0000-4000-8000-000000000500";
  const fixtureFindings = [
    {
      id: "regulatory_gap__gdpr_eprivacy__pre_consent_cookies_storage",
      label: "Non-essential pre-consent cookies/storage",
      plainEnglish: "2 non-essential cookie or browser-storage items were observed before consent. First observed at 4.48s after scan start."
    },
    {
      id: "regulatory_gap__gdpr_eprivacy__pre_consent_third_party_tracking",
      label: "Pre-consent non-essential tracking",
      plainEnglish: "Pre-consent non-essential tracking evidence was retained before consent: Example Analytics; first seen 2.74s after scan start; no consent action was recorded first."
    },
    {
      id: "regulatory_gap__gdpr_eprivacy__reject_all_path_availability",
      label: "Decline consent control",
      plainEnglish: "Partial support from scan evidence; no observable refusal path was retained before non-essential activity."
    },
    {
      id: "regulatory_gap__gdpr_eprivacy__session_replay_fingerprinting_review",
      label: "Session replay signal",
      plainEnglish: "Session replay or behavioral analytics signals were observed before any recorded consent action."
    },
    {
      id: "session_recording_services_detected",
      label: "Session replay service signal observed",
      plainEnglish: "A session-replay collection endpoint was observed during runtime collection."
    }
  ];
  const bundle = buildScanBundle({
    detail: "findings",
    findings: {
      type: "certscore_finding_list",
      scanId,
      findings: fixtureFindings.map((fixtureFinding, index) => ({
        ...publicFinding(fixtureFinding.id, fixtureFinding.plainEnglish),
        label: fixtureFinding.label,
        scanId,
        links: {
          self: `https://certscore.ai/api/v2/scans/${scanId}/findings/${fixtureFinding.id}`,
          report: `https://certscore.ai/scan/${scanId}`
        },
        nextStep: index === 0
          ? "Delay non-essential requests until consent state is established."
          : "Review the retained checklist evidence, confirm whether the row is applicable to the site, and address the underlying implementation or disclosure gap if confirmed."
      }))
    },
    maxBytes: 5_000,
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      scanId,
      domain: "example.com",
      summary: { rowCount: 3, trackerCount: 3, cookieCount: 2, requestCount: 8 },
      rows: Array.from({ length: 3 }, (_, index) => ({
        id: `tracker_${index}`,
        kind: "tracker",
        name: `Vendor ${index}`,
        vendor: `Vendor ${index}`,
        purpose: "Analytics",
        category: "Analytics",
        confidence: "high",
        party: "third_party",
        priority: "high",
        domains: [`tracker${index}.example`],
        cookieDetails: [{ name: `cookie_${index}` }],
        firstObservedAtMs: 1_000 + index * 250,
        phase: "pre_consent",
        observedBeforeConsent: true,
        evidenceBasis: "public_report_projection"
      }))
    },
    report: {
      ...report,
      summary: {
        headline: "Automated scan surfaced public-web review signals with retained evidence.",
        score: 61
      },
      transportSecurity: {
        status: "available",
        evidenceRetained: true,
        observationCounts: {
          total: 5,
          observedPositive: 5,
          concernOrReview: 0,
          notObserved: 0,
          unavailable: 0
        },
        observations: [],
        limitations: [
          "Only the listed canonical observations are represented. Do not infer HSTS, supported TLS versions, cipher suites, or certificate properties that are not explicitly returned."
        ]
      }
    },
    scan: {
      type: "certscore_scan",
      scanId,
      domain: "example.com",
      url: "https://example.com",
      status: "completed",
      scanFrom: "eu_ie",
      createdAt: "2026-08-26T05:39:14.256Z",
      startedAt: "2026-08-26T05:39:14.256Z",
      completedAt: "2026-08-26T05:39:33.077Z",
      scanTimeSeconds: 18.8,
      score: 61,
      scoreStatus: "final",
      scoreVersion: "gdpr-eprivacy-canonical-shadow-v7",
      scoreUpdatedAt: "2026-08-26T05:39:33.077Z",
      riskLevel: "review_recommended",
      coverage: {
        status: "partial",
        summary: "Automated public-web scan completed with coverage limitations.",
        limitations: ["Automated public-web scan only."]
      },
      links: {
        self: `https://certscore.ai/api/v2/scans/${scanId}`,
        report: `https://certscore.ai/scan/${scanId}`,
        findings: `https://certscore.ai/api/v2/scans/${scanId}/findings`,
        pulse: `https://certscore.ai/api/v2/scans/${scanId}/pulse`,
        preConsentCookiesTrackers: `https://certscore.ai/api/v2/scans/${scanId}/pre-consent-cookies-trackers`
      }
    }
  } as any);

  assert.equal(bundle.findingsMetadata.returned, 5);
  assert.equal(bundle.findingsMetadata.total, 5);
  assert.equal(bundle.findingsMetadata.truncated, false);
  assert.equal(bundle.mcpMetadata.canonicalFindingsComplete, true);
  assert.match(bundle.recommendedNextAction, /Canonical findings complete/);
  assert.match(bundle.recommendedNextAction, /only for omitted envelope detail/);
  assert.equal(bundle.evidenceUrlTemplate, "{contentUrls.findings}/{findingId}");
  assert.ok(bundle.findings.every((finding: Record<string, any>) => !("evidenceUrl" in finding)));
  assert.equal(bundle.mcpMetadata.contentUrls.findings, `https://certscore.ai/api/v2/scans/${scanId}/findings`);
  assert.equal(bundle.findings[0]?.nextStep, "Delay non-essential requests until consent state is established.");
  assert.ok(bundle.findings.slice(1).every((finding: Record<string, any>) => finding.nextStep === undefined));
  assert.equal(bundle.preConsentCookiesTrackers, undefined);
  assert.equal(bundle.links, undefined);
  assert.equal(bundle.timing, undefined);
  assert.equal(bundle.summary, undefined);
  assert.ok(bundle.mcpMetadata.omittedSections.includes("additionalPreConsentRows"));
  assert.ok(bundle.mcpMetadata.omittedSections.includes("findingEvidenceUrls"));
  assert.ok(bundle.mcpMetadata.omittedSections.includes("preConsentCookiesTrackers"));
  assert.ok(bundle.mcpMetadata.omittedSections.includes("links"));
  assert.ok(bundle.mcpMetadata.omittedSections.includes("timing"));
  assert.ok(bundle.mcpMetadata.omittedSections.includes("summary"));
  assert.ok(bundle.mcpMetadata.actualBytes <= 5_000);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("full bundles deduplicate per-finding disclaimers into the top-level guidance", () => {
  const finding = {
    ...publicFinding("finding_with_disclaimer"),
    disclaimer: "Repeated finding disclaimer."
  };
  const bundle = buildScanBundle({
    detail: "full",
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [finding] },
    preConsentCookiesTrackers: null,
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      score: 72
    }
  } as any);

  assert.equal(bundle.findings[0]?.disclaimer, undefined);
  assert.ok(bundle.mcpMetadata.deduplicatedSections.includes("findings[].disclaimer"));
  assert.equal(typeof bundle.observationOnlyDisclaimer, "string");
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("byte-budget truncation explains omissions and the next useful limit", () => {
  const bundle = buildScanBundle({
    detail: "full",
    evidence: { ...report, evidenceSafetyNotes: ["x".repeat(15_000)] },
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_123",
      findings: Array.from({ length: 10 }, (_, index) => publicFinding(`finding_${index}`, "y".repeat(2_000)))
    },
    maxBytes: 5_000,
    preConsentCookiesTrackers: null,
    report: { ...report, executiveSummary: { narrative: "z".repeat(10_000) } },
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      links: {
        report: "https://certscore.ai/scan/scan_123",
        findings: "https://certscore.ai/api/v2/scans/scan_123/findings",
        pulse: "https://certscore.ai/api/v2/scans/scan_123/pulse"
      }
    }
  } as any);

  assert.equal(bundle.mcpMetadata.truncated, true);
  assert.equal(bundle.mcpMetadata.canonicalFindingsComplete, false);
  assert.ok(bundle.mcpMetadata.omittedSections.length > 0);
  assert.ok(bundle.mcpMetadata.fullPayloadBytes > bundle.mcpMetadata.actualBytes);
  assert.equal(bundle.mcpMetadata.nextRecommendedMaxBytes, Math.ceil(bundle.mcpMetadata.fullPayloadBytes / 1_000) * 1_000);
  assert.equal(bundle.mcpMetadata.omittedContentAvailableViaUrl, true);
  assert.equal(typeof bundle.mcpMetadata.contentUrls.report, "string");
  assert.match(bundle.recommendedNextAction, /Retry with maxBytes=/);
  assert.ok(bundle.mcpMetadata.actualBytes <= 5_000);
});

test("terminal status guidance always includes a complete actionable error", () => {
  for (const status of ["failed", "expired", "rate_limited"] as const) {
    const result = withMcpAgentGuidance({
      type: "certscore_scan_job",
      scanId: `scan_${status}`,
      status,
      ...(status === "rate_limited" ? { retryAfterSeconds: 45 } : {})
    });
    assert.equal(result.recommendedNextTool, null);
    assert.equal(typeof result.error?.code, "string");
    assert.equal(typeof result.error?.message, "string");
    assert.equal(result.error?.retryable, true);
    assert.equal(typeof result.error?.retryAfterSeconds, "number");
    assert.equal(typeof result.error?.recommendedNextAction, "string");
  }

  const noGo = withMcpAgentGuidance({
    type: "certscore_scan",
    scanId: "scan_no_go",
    status: "completed_limited",
    resultDisposition: "no_go",
    noGo: {
      reasonCode: "parked_or_placeholder",
      explanation: "A placeholder page was retained.",
      retryLikelyToHelp: false,
      recommendedNextAction: "Publish the intended site, then retry."
    }
  });
  assert.equal(noGo.recommendedNextTool, "certscore_get_scan_bundle");
  assert.equal(noGo.error?.code, "parked_or_placeholder");
  assert.equal(noGo.error?.retryable, false);
  assert.equal(noGo.error?.retryAfterSeconds, null);
  assert.match(noGo.observationOnlyDisclaimer, /not proof of compliance/i);
});

test("scan bundle text exposes compact row evidence, neutral score terminology, provenance, and legal framing", () => {
  const bundle = buildScanBundle({
    detail: "summary",
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      scanId: "scan_123",
      domain: "cnn.com",
      summary: { rowCount: 1, trackerCount: 1, cookieCount: 1, requestCount: 1 },
      rows: [{
        id: "tracker:bombora",
        kind: "tracker",
        name: "Bombora",
        vendor: "Bombora",
        purpose: "Advertising",
        category: "Advertising",
        confidence: "high",
        party: "third_party",
        priority: "high",
        domains: ["cdn.ml314.com"],
        cookieDetails: [{ name: "visitor_id", domain: "ml314.com" }],
        firstObservedAtMs: 1698,
        phase: "pre_consent",
        observedBeforeConsent: true,
        evidenceBasis: "public_report_projection"
      }]
    },
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "cnn.com",
      status: "completed",
      score: 56
    }
  } as any);
  const text = scanBundleText(bundle);
  assert.match(text.split("\n")[0] ?? "", /^CertScore scan bundle/);
  assert.match(text, /Report only observed CertScore\.ai evidence and persisted CertScore\.ai classifications/);
  assert.match(text, /not regulatory criticality or legal exposure/i);
  assert.match(text, /Without corresponding captured post-action evidence, do not infer/i);
  assert.match(text, /Do not infer extra cookies, fingerprinting or tracking from an embed, vendor or request alone/i);
  assert.match(text, /CertScore score=56/);
  assert.doesNotMatch(text, /compliance score/i);
  assert.match(text, /retrieval mode=scan_id_lookup/i);
  assert.match(text, /original creation decision=unknown/i);
  assert.match(text, /Full report: https:\/\/certscore\.ai\/scan\/scan_123/);
  assert.match(text, /tracker: Bombora/);
  assert.match(text, /cookies=visitor_id/);
  assert.match(text, /first observed=1\.698s/);
  assert.match(text, /public_report_projection\/pre_consent\/third_party/);
  assert.match(text, /automated public-web observations for human and agentic review/i);
  assert.match(text, /not legal advice, certification, or a compliance determination/i);
  assert.match(text, /Report only observed CertScore\.ai evidence and persisted CertScore\.ai classifications/i);
  assert.match(text, /Without corresponding captured post-action evidence, do not infer what Accept, Reject, Decline, or another consent action would do/i);
  assert.match(text, /Omit after-action discussion when no corresponding control or verified action evidence was returned/i);
  assert.match(text, /Do not infer extra cookies, fingerprinting or tracking from an embed, vendor or request alone/i);
  assert.match(text, /Treat returned priority or severity as a CertScore\.ai classification, not regulatory criticality or legal exposure/i);
  assert.match(text, /prefer ‘observed privacy risk signal’ or ‘CertScore\.ai finding’/i);
  assert.match(text, /Do not infer unobserved technologies, legal compliance, or a legal violation from scores or findings/i);
  assert.match(text, /CertScore priority=high/i);
  assert.doesNotMatch(text, /compliance score|compliant baseline|criticality=/i);
  assert.match(bundle.interpretationGuidance.statement, /When postAcceptObservation or postRefusalObservation is confirmed and termination\.kind is evidence_satisfied/i);
  assert.match(bundle.interpretationGuidance.statement, /observation stopped intentionally after qualifying evidence was retained/i);
  assert.match(bundle.interpretationGuidance.statement, /mention unmeasured longer-term persistence only when relevant/i);
  assert.equal(bundle.gpcResponse, undefined);
  assert.equal(bundle.postAcceptObservation, null);
  assert.equal(bundle.postRefusalObservation, null);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
  assert.ok(text.length <= 8_000);
});

test("scan bundle makes intentional post-refusal evidence termination explicit", () => {
  const bundle = buildScanBundle({
    detail: "summary",
    findings: { type: "certscore_finding_list", scanId: "scan_reject", findings: [] },
    preConsentCookiesTrackers: null,
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_reject",
      domain: "example.com",
      status: "completed",
      score: 42,
      postRefusalObservation: {
        afterAction: {
          policyVersion: "bounded_after_action_capture.v2", action: "reject", activationStatus: "completed",
          stopReason: "window_elapsed", requestsDropped: 0, requestCount: 3, storageWriteCount: 1, storageSnapshotRetained: true,
        },
        status: "confirmed_observation",
        refusalExercised: true,
        observationCount: 2,
        productionProjectable: true,
        evidenceDisposition: "confirmed",
        indeterminateReason: null,
        verdict: "eligible_nonessential_activity_observed_after_confirmed_refusal",
        interpretation: "Reject was confirmed, and eligible non-essential storage activity was observed afterward.",
        observationStrategy: "stop_on_first_eligible_activity",
        termination: {
          kind: "evidence_satisfied",
          intentional: true,
          trigger: "non_essential_storage_write_observed",
        },
        completedAt: "2026-08-26T12:00:09.000Z",
        coverageLimitations: ["The remainder of the persistence window was not measured."],
        limitations: ["The remainder of the persistence window was not measured."],
      },
    },
  } as any);

  const text = scanBundleText(bundle);
  assert.equal(bundle.postRefusalObservation?.afterAction?.requestCount, 3);
  assert.match(text, /Reject Path: Reject was confirmed, and eligible non-essential storage activity was observed afterward\./);
  assert.match(text, /observation then stopped intentionally because qualifying evidence had been captured/i);
  assert.match(text, /Reject Path coverage limitation: The remainder of the persistence window was not measured\./);
  assert.doesNotMatch(text, /observation_early_exit|persistence_observation_not_settled_due_to_early_exit/);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("scan bundle surfaces the typed GPC response and keeps California scoring separate", () => {
  const delta = {
    baselineCount: 1,
    gpcCount: 1,
    countDelta: 0,
    baselineOnly: [],
    gpcOnly: [],
    shared: ["Example Ads|pixel|advertising"],
  };
  const bundle = buildScanBundle({
    detail: "summary",
    findings: { type: "certscore_finding_list", scanId: "scan_gpc", findings: [] },
    preConsentCookiesTrackers: null,
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_gpc",
      domain: "example.com",
      status: "completed",
      score: 42,
      postureScores: {contractVersion:"certscore.posture-scores.v1",
        gdprEprivacy:{posture:"gdpr_eprivacy",score:42,policyVersion:null,coverage:"scored",scope:"starting_page"},
        ccpaCpra:{posture:"ccpa_cpra",score:83,policyVersion:"california-regulatory-posture.v31-policy-date",coverage:"bounded",scope:"starting_page",
          privacyPolicyRevision:{status:"current",revisionDate:"2026-11-30"}}},
      gpcResponse: {
        californiaStatusDisplay: "undetermined",
        status: "no_observable_response",
        findingTitle: "No observable GPC response",
        summary: "No observable baseline delta was retained under the equivalent passive GPC condition.",
        scoreEffect: "none",
        legalInterpretation: "not_assessed",
        comparison: {
          comparable: true,
          protocol: "passive_baseline_with_sec_gpc",
          baselineArtifact: { lane: "runtime_evidence", sha256: "a".repeat(64), sizeBytes: 100 },
          gpcArtifact: { lane: "gpc_observation", sha256: "b".repeat(64), sizeBytes: 110 },
          enabledProof: {
            secGpcHeaderValue: "1",
            requestsWithSecGpc: 2,
            requestEventIds: ["gpc-request-1", "gpc-request-2"],
            navigatorGlobalPrivacyControl: true,
          },
          deltas: {
            cookies: delta,
            trackers: delta,
            advertisingOrMeasurementActivity: delta,
            consentOrCmpBehavior: delta,
          },
          limitationKeys: [],
        },
        californiaPolicy: { applied: true, deductionPoints: 15 },
        evidenceUrl: "https://certscore.ai/api/v2/scans/scan_gpc/findings/gpc_response",
      },
    },
  } as any);

  const text = scanBundleText(bundle);
  assert.equal(bundle.gpcResponse?.californiaStatusDisplay, "undetermined");
  assert.match(text, /California privacy policy revision date 2026-11-30/);
  assert.equal(bundle.gpcResponse?.status, "no_observable_response");
  assert.match(text, /GPC response: No observable GPC response; status=no_observable_response/);
  assert.match(text, /Sec-GPC: 1 proof retained on 2 request\(s\)/);
  assert.match(text, /California privacy-choice enforcement risk observed/);
  assert.doesNotMatch(text, /−15 points/);
  assert.match(bundle.interpretationGuidance.statement, /do not call the result a GPC violation or claim GPC was honored or not honored/i);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("terminal MCP status text surfaces GPC, Accept, and Reject lane results", () => {
  const text = scanStatusText({
    status: "completed",
    scanId: "scan_lane_results",
    gpcResponse: {
      status: "responsive",
      findingTitle: "GPC response",
      comparison: { enabledProof: { requestsWithSecGpc: 3 } },
    },
    postAcceptObservation: { interpretation: "Accept was confirmed and eligible activity was observed afterward." },
    postRefusalObservation: { interpretation: "Reject was confirmed and no eligible activity was observed during the completed window." },
  });

  assert.match(text, /GPC response: GPC response; status=responsive; Sec-GPC: 1 proof retained on 3 request\(s\)/);
  assert.match(text, /Accept Path: Accept was confirmed/);
  assert.match(text, /Reject Path: Reject was confirmed/);
});

test("terminal failed status keeps preliminary preview as diagnostic context without stale polling guidance", () => {
  const value = withMcpAgentGuidance({
    status: "failed",
    scanId: "scan_failed_preview",
    recommendedNextAction: "Retry certscore_scan_site with freshness=refresh after the recommended delay.",
    preConsentPreview: {
      generatedAt: "2026-09-08T16:11:19.488Z",
      sourceLane: "runtime_evidence",
      runtimeCoverage: { status: "limited_partial" },
      cookies: [],
      trackers: [],
      operationalVendors: [],
      summary: {
        cookieCount: 0,
        returnedCookieCount: 0,
        trackingVendorCount: 0,
        returnedTrackingVendorCount: 0,
        operationalVendorCount: 0,
        returnedOperationalVendorCount: 0,
        vendorCount: 0,
        thirdPartyRequestCount: 0,
      },
      observationOnlyDisclaimer: "Partial preview only. Continue polling, then retrieve the canonical scan bundle.",
    },
  });
  const text = scanStatusText(value);

  assert.match(text, /status=failed/);
  assert.match(text, /retained diagnostic context only/);
  assert.match(text, /do not continue polling/);
  assert.match(text, /Next: .*retry certscore_scan_site/i);
  assert.match(text, /Full report: not available/);
  assert.doesNotMatch(text, /Continue sequential status polling|Wait for terminal scan status/);
  assert.doesNotMatch(text, /Continue polling, then retrieve/);
  assert.equal(value.preConsentPreview.observationOnlyDisclaimer, "Preliminary passive observations only; not findings, a score, or a final result.");
});

test("Light bundle leads with findings, retains useful actions and omits a universal trial pitch", () => {
  const nextStep = "Inspect the retained cookie identity and timing, distinguish a directly observed write from snapshot presence, then confirm the vendor purpose and manually verify the configured consent behavior before proposing a change.";
  const text = scanBundleText({ status: "completed", scanId: "retained", domain: "example.test", score: 88,
    findings: [{ id: "retained-finding", label: "Storage review", plainEnglish: "Storage was observed.", nextStep }],
    findingsMetadata: { total: 1, returned: 1 },
  }, { toolProfile: "light" });
  assert.match(text, /^CertScore scan bundle/);
  assert.ok(text.includes(nextStep));
  assert.ok(text.indexOf("retained-finding") < text.indexOf("Evidence index"));
  assert.doesNotMatch(text, /7-day CertScore trial|utm_source=mcp_light|certscore_get_pre_consent_cookies_trackers/);
  assert.match(text, /certscore_get_report_evidence_page/);
  assert.ok(text.length <= 8000);
});

test("bundle retains complete practical next steps and navigation within the output contract", () => {
  const nextStep = "Inspect the retained cookie identity and timing, distinguish a directly observed write from snapshot presence, then confirm the vendor purpose and manually verify the configured consent behavior before proposing a change.";
  const finding = { ...publicFinding("retained-finding"), nextStep };
  const bundle = buildScanBundle({ detail: "findings", maxBytes: 25000,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [finding] }, report,
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", status: "completed", score: 72 } as any,
  });
  assert.equal(bundle.findings[0]?.nextStep, nextStep);
  assert.equal(bundle.reviewNavigation?.baseline.scanId, "scan_123");
  assert.ok(mcpScanBundleOutputSchema.safeParse(bundle).success);
  assert.ok(bundle.mcpMetadata.actualBytes <= 25000);
});

test("Light bundle preserves bounded findings and makes text omissions explicit", () => {
  const text = scanBundleText({ status: "completed", scanId: "retained", domain: "example.test",
    findings: Array.from({ length: 40 }, (_, i) => ({ id: `finding_${i}`, label: `Finding ${i}`, plainEnglish: "Retained observation. ".repeat(30), nextStep: "Review the evidence. ".repeat(30) })),
    findingsMetadata: { total: 40, returned: 40 },
  }, { toolProfile: "light" });
  assert.ok(text.length <= 8000);
  assert.match(text, /additional returned finding.*omitted from TextContent/);
  assert.doesNotMatch(text, /7-day CertScore trial/);
});

test("scan bundle surfaces canonical post-Accept findings and observation metadata", () => {
  const finding = publicFinding(
    "post_accept_consent_dependent_activity",
    "Confirmed acceptance was followed by eligible non-essential analytics activity.",
  );
  const bundle = buildScanBundle({
    detail: "summary",
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_accept",
      findings: [finding],
    },
    preConsentCookiesTrackers: null,
    report: {
      ...report,
      scanId: "scan_accept",
      topFindings: [{
        ...report.topFindings[0],
        id: "post_accept_consent_dependent_activity",
        label: "Activity observed after confirmed acceptance",
        plainEnglish: "Confirmed acceptance was followed by eligible non-essential analytics activity.",
      }],
    },
    scan: {
      type: "certscore_scan",
      scanId: "scan_accept",
      domain: "example.com",
      status: "completed",
      score: 42,
      postAcceptObservation: {
        status: "confirmed_observation",
        acceptanceExercised: true,
        observationCount: 3,
        productionProjectable: true,
        evidenceDisposition: "confirmed",
        indeterminateReason: null,
        verdict: "eligible_nonessential_activity_observed_after_confirmed_acceptance",
        interpretation: "Accept was confirmed, and eligible non-essential network and storage activity was observed afterward.",
        observationStrategy: "stop_on_first_eligible_activity",
        termination: {
          kind: "evidence_satisfied",
          intentional: true,
          trigger: "acceptance_signal_contradiction_observed",
        },
        completedAt: "2026-09-01T12:00:09.000Z",
        coverageLimitations: [],
        limitations: [],
      },
    },
  } as any);

  const text = scanBundleText(bundle);
  assert.equal(bundle.findings[0]?.id, "post_accept_consent_dependent_activity");
  assert.equal(bundle.postAcceptObservation?.productionProjectable, true);
  assert.match(text, /Accept Path: Accept was confirmed, and eligible non-essential network and storage activity was observed afterward\./);
  assert.match(text, /observation then stopped intentionally because qualifying evidence had been captured/i);
  assert.match(text, /post_accept_consent_dependent_activity/);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("Light read projections expose canonical provenance for reused and newly created scans", () => {
  for (const fixture of [
    { executionMode: "reused_scan", reused: true, expectedMode: "existing_completed_scan_reused" },
    { executionMode: "new_scan", reused: false, expectedMode: "new_scan_started" }
  ] as const) {
    const status = withMcpScanProvenanceGuidance({
      type: "certscore_scan_job",
      jobId: "scan_provenance",
      scanId: "scan_provenance",
      status: "completed",
      scanFrom: "eu_ie",
      createdAt: "2026-08-15T03:39:14.064Z",
      startedAt: "2026-08-15T03:39:14.064Z",
      completedAt: "2026-08-15T03:39:36.015Z",
      ...fixture
    }, "unknown");
    const text = scanStatusText(status);

    assert.equal(status.scanFrom, "eu_ie");
    assert.equal(status.completedAt, "2026-08-15T03:39:36.015Z");
    assert.equal(status.provenance.mode, fixture.expectedMode);
    assert.equal(status.provenance.retrievalMode, "creation_response");
    assert.equal(status.provenance.creationDecision, fixture.executionMode);
    assert.equal(typeof status.provenance.scanAgeSeconds, "number");
    assert.match(text, /scanId=scan_provenance/);
    assert.match(text, /scanFrom\/execution region=eu_ie/);
    assert.match(text, /completedAt=2026-08-15T03:39:36\.015Z/);
    assert.match(text, /startedAt=2026-08-15T03:39:14\.064Z/);
    assert.match(text, /retrieval mode=creation_response/);
    assert.match(text, new RegExp(`original creation decision=${fixture.executionMode}`));
    assert.match(text, new RegExp(`compatibility provenance mode=${fixture.expectedMode}`));
    assert.match(text, /Never infer its original scan region from the current request, the user's location, or a default execution region/);
    assert.match(status.interpretationGuidance.statement, /use only persisted scanFrom and timestamps/);
    assert.doesNotThrow(() => mcpScanStatusOutputSchema.parse(status));

    const bundle = buildScanBundle({
      detail: "summary",
      evidence: null,
      findings: { type: "certscore_finding_list", scanId: "scan_provenance", findings: [] },
      preConsentCookiesTrackers: null,
      report: null,
      scan: {
        type: "certscore_scan",
        scanId: "scan_provenance",
        domain: "example.com",
        status: "completed",
        scanFrom: "eu_ie",
        createdAt: "2026-08-15T03:39:14.064Z",
        startedAt: "2026-08-15T03:39:14.064Z",
        completedAt: "2026-08-15T03:39:36.015Z",
        executionMode: fixture.executionMode,
        reused: fixture.reused
      }
    } as any);
    const bundleText = scanBundleText(bundle);
    assert.equal(bundle.scanFrom, "eu_ie");
    assert.equal(bundle.completedAt, "2026-08-15T03:39:36.015Z");
    assert.equal(bundle.provenance.mode, fixture.expectedMode);
    assert.equal(bundle.provenance.retrievalMode, "scan_id_lookup");
    assert.equal(bundle.provenance.creationDecision, fixture.executionMode);
    assert.equal(typeof bundle.provenance.scanAgeSeconds, "number");
    assert.match(bundleText, /scanFrom\/execution region=eu_ie/);
    assert.match(bundleText, /retrieval mode=scan_id_lookup/);
    assert.match(bundleText, new RegExp(`original creation decision=${fixture.executionMode}`));
    assert.match(bundleText, new RegExp(`compatibility provenance mode=${fixture.expectedMode}`));
    assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
  }
});

test("Light read projections report legacy missing provenance as unavailable without assigning a default region", () => {
  const status = withMcpScanProvenanceGuidance({
    type: "certscore_scan_job",
    jobId: "scan_legacy",
    scanId: "scan_legacy",
    status: "completed",
    scanFrom: null,
    createdAt: null,
    startedAt: null,
    completedAt: null
  }, "existing_scan_retrieved");
  const statusText = scanStatusText(status);
  const bundle = buildScanBundle({
    detail: "summary",
    evidence: null,
    findings: { type: "certscore_finding_list", scanId: "scan_legacy", findings: [] },
    preConsentCookiesTrackers: null,
    report: null,
    scan: {
      type: "certscore_scan",
      scanId: "scan_legacy",
      domain: "legacy.example",
      status: "completed"
    }
  } as any);
  const bundleText = scanBundleText(bundle);

  assert.equal(status.scanFrom, null);
  assert.equal(bundle.scanFrom, null);
  assert.deepEqual(
    {
      retrievalMode: status.provenance.retrievalMode,
      creationDecision: status.provenance.creationDecision,
      scanAgeSeconds: status.provenance.scanAgeSeconds
    },
    { retrievalMode: "scan_id_lookup", creationDecision: "unknown", scanAgeSeconds: null }
  );
  assert.deepEqual(
    {
      retrievalMode: bundle.provenance.retrievalMode,
      creationDecision: bundle.provenance.creationDecision,
      scanAgeSeconds: bundle.provenance.scanAgeSeconds
    },
    { retrievalMode: "scan_id_lookup", creationDecision: "unknown", scanAgeSeconds: null }
  );
  for (const text of [statusText, bundleText]) {
    assert.match(text, /scanFrom\/execution region=unavailable/);
    assert.match(text, /completedAt=unavailable; startedAt=unavailable; createdAt=unavailable/);
    assert.match(text, /retrieval mode=scan_id_lookup; original creation decision=unknown; scan age seconds=unavailable/);
    assert.match(text, /Never infer its original scan region from the current request, the user's location, or a default execution region/);
    assert.doesNotMatch(text, /scanFrom\/execution region=(eu_de|eu_ie|california)/);
  }
  assert.doesNotThrow(() => mcpScanStatusOutputSchema.parse(status));
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
  assert.ok(bundleText.length <= 8_000);
});

test("default scan bundle exposes cross-domain projected findings and canonical overview facts in TextContent", () => {
  const finding = (id: string, label: string, plainEnglish: string) => ({
    ...publicFinding(id, plainEnglish),
    label
  });
  const bundle = buildScanBundle({
    detail: "summary",
    findings: {
      type: "certscore_finding_list",
      scanId: "scan_123",
      findings: [
        finding("consent_reject_not_observed", "First-layer reject control not observed", "The retained canonical consent assessment did not establish a same-layer reject control."),
        finding("transport_security_tls_certificate", "Valid SSL/TLS certificate", "The strict TLS probe did not verify a valid certificate chain."),
        finding("gdpr_transparency_legal_basis", "Processing legal-basis language", "The retained policy projection surfaced a legal-basis disclosure review signal."),
        finding("social_media_embed_pre_consent", "Social/media embeds loaded before consent", "An Instagram asset was observed before any recorded consent action.")
      ]
    },
    preConsentCookiesTrackers: null,
    report: {
      ...report,
      executiveSummary: {
        consentPlatform: "TrustArc",
        cookiesPreConsent: 2,
        nonEssentialPreConsentStorage: 2,
        thirdPartyRequests: 19,
        trackerFootprint: { domains: 8, vendors: 8 },
        policySurfaces: [{ type: "privacy_policy", title: "Privacy Notice", url: "https://example.com/privacy" }],
        score: 46
      }
    },
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "caltech.edu",
      status: "completed",
      score: 46,
      coverage: { status: "partial", summary: "Automated public-web scan completed with coverage limitations." }
    }
  } as any);
  const text = scanBundleText(bundle);

  assert.equal(bundle.findingsMetadata.returned, 4);
  assert.equal(bundle.findingsMetadata.total, 4);
  assert.equal(bundle.findingsMetadata.truncated, false);
  assert.equal(bundle.summary.executiveSummary.consentPlatform, "TrustArc");
  assert.equal(bundle.summary.executiveSummary.preConsentStorageAssessment, undefined);
  assert.equal(bundle.reportUrl, "https://certscore.ai/scan/scan_123");
  assert.match(text, /Full report: https:\/\/certscore\.ai\/scan\/scan_123/);
  assert.match(text, /CMP\/consent platform=TrustArc/);
  assert.match(text, /First-layer reject control not observed/);
  assert.match(text, /Valid SSL\/TLS certificate/);
  assert.match(text, /Processing legal-basis language/);
  assert.match(text, /Social\/media embeds loaded before consent/);
  assert.match(text, /already-projected review signals, not inferred technologies or legal conclusions/i);
  assert.match(text, /CertScore priority\/classification=/i);
  assert.doesNotMatch(text, /compliance score|compliant baseline|criticality=/i);
  assert.ok(text.length <= 8_000);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("scan bundle text remains bounded while preserving interpretation guidance", () => {
  const bundle = buildScanBundle({
    detail: "summary",
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    maxBytes: 50_000,
    maxPreConsentRows: 50,
    preConsentCookiesTrackers: {
      type: "certscore_pre_consent_cookies_trackers",
      scanId: "scan_123",
      domain: "example.com",
      summary: { rowCount: 50, trackerCount: 50, cookieCount: 50, requestCount: 50 },
      rows: Array.from({ length: 50 }, (_, index) => ({
        id: `tracker_${index}`,
        kind: "tracker",
        name: `Observed Tracker ${index}`,
        vendor: `Observed Vendor ${index}`,
        purpose: "Audience measurement",
        category: "Analytics",
        confidence: "high",
        party: "third_party",
        priority: "high",
        domains: [`tracker-${index}.example.test`, `collect-${index}.example.test`],
        cookieDetails: [{ name: `cookie_${index}`, domain: "example.test" }],
        firstObservedAtMs: 1_000 + index,
        phase: "pre_consent",
        observedBeforeConsent: true,
        evidenceBasis: "public_report_projection"
      }))
    },
    report,
    scan: {
      type: "certscore_scan",
      scanId: "scan_123",
      domain: "example.com",
      status: "completed",
      score: 60
    }
  } as any);
  const text = scanBundleText(bundle);

  assert.ok(text.length <= 8_000);
  assert.match(text.split("\n")[0] ?? "", /^CertScore scan bundle/);
  assert.match(text, /additional returned pre-consent rows? .*omitted from TextContent/i);
  assert.match(text, /automated public-web observations for human and agentic review/i);
  assert.match(text, /Omit after-action discussion when no corresponding control or verified action evidence was returned/i);
  assert.match(text, /not regulatory criticality or legal exposure/i);
});

test("toToolError marks CertScoreError results as MCP errors and truncates response bodies", () => {
  const responseBody = "x".repeat(2_100);
  const result = toToolError(new CertScoreError("Nope", {
    code: "fixture",
    responseBody,
    status: 401
  }));
  const payload = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}") as {
    error?: { responseBody?: string };
  };

  assert.equal(result.isError, true);
  assert.equal(result.structuredContent, undefined);
  assert.equal(payload.error?.responseBody?.length, 2_012);
  assert.match(payload.error?.responseBody ?? "", /…\[truncated\]$/);
});

test("toToolError marks generic errors as MCP errors", () => {
  const result = toToolError(new Error("Boom"));
  const payload = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}") as {
    error?: { code?: string; message?: string; recommendedNextAction?: string; retryable?: boolean };
  };

  assert.equal(result.isError, true);
  assert.equal(result.structuredContent, undefined);
  assert.equal(payload.error?.code, "internal_error");
  assert.equal(payload.error?.message, "Boom");
  assert.equal(payload.error?.retryable, false);
  assert.equal(typeof payload.error?.recommendedNextAction, "string");
});

test("toToolError promotes typed creation quota details", () => {
  const creationRateLimit = {
    kind: "concurrency",
    limit: 4,
    remaining: 0,
    scope: "session",
    used: 4,
    windowId: "concurrent",
    windowSeconds: null
  };
  const result = toToolError(new CertScoreError("Wait", {
    code: "rate_limited",
    responseBody: { error: { creationRateLimit } },
    status: 429
  }));
  const payload = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}") as {
    error?: { creationRateLimit?: unknown; recommendedNextAction?: string; retryAfterSeconds?: number | null };
  };
  assert.deepEqual(payload.error?.creationRateLimit, creationRateLimit);
  assert.equal(payload.error?.retryAfterSeconds, 30);
  assert.match(payload.error?.recommendedNextAction ?? "", /No scan was created/i);
  assert.match(payload.error?.recommendedNextAction ?? "", /certscore_get_latest_domain_scan/);
});

test("toToolError preserves the non-public target reason without exposing an address", () => {
  const result = toToolError(new CertScoreError("This target is not eligible for public website scanning.", {
    code: "invalid_url",
    responseBody: { error: { reasonCode: "non_public_target", retryable: false } },
    status: 400
  }));
  const payload = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}") as {
    error?: { code?: string; reasonCode?: string | null; retryable?: boolean };
  };
  assert.deepEqual(payload.error, {
    code: "invalid_url",
    message: "This target is not eligible for public website scanning.",
    retryable: false,
    retryAfterSeconds: null,
    recommendedNextAction: "Correct the request using the error details, then retry only if the requested operation is still appropriate.",
    reasonCode: "non_public_target",
    name: "CertScoreError",
    status: 400,
    responseBody: { error: { reasonCode: "non_public_target", retryable: false } }
  });
});

test("paginateFindingList applies MCP-side limit and offset", () => {
  const result = paginateFindingList({
    type: "certscore_finding_list",
    findings: [{ id: "a" }, { id: "b" }, { id: "c" }]
  }, { limit: 1, offset: 1 });

  assert.deepEqual(result.findings, [{ id: "b" }]);
  assert.deepEqual(result.pagination, {
    limit: 1,
    offset: 1,
    returned: 1,
    total: 3,
    truncated: true
  });
});

test("limitPreConsentRows caps inventory rows and records truncation metadata", () => {
  const result = limitPreConsentRows({
    type: "certscore_pre_consent_cookies_trackers",
    summary: { rowCount: 3 },
    rows: [{ id: "a" }, { id: "b" }, { id: "c" }]
  }, { maxRows: 2 });

  assert.deepEqual(result.rows, [{ id: "a" }, { id: "b" }]);
  assert.deepEqual(result.summary, {
    rowCount: 3,
    totalRowCount: 3,
    truncated: true
  });
});

test("dedicated inventory MCP output preserves graph identities independently of row pagination", () => {
  const graph = { contractVersion: "certscore.runtime-evidence-graph-projection.v1", scanId: "00000000-0000-4000-8000-000000000123", status: "limited", sourceBundle: { sha256: "a".repeat(64), sizeBytes: 1000, verified: true }, registryVersion: "fixture", graphs: [{ captureId: "fixture:runtime_evidence", scenario: "pre_consent", sourceHash: "b".repeat(64), startedAt: "2026-09-04T00:00:00.000Z", completedAt: "2026-09-04T00:00:01.000Z", nodes: [{ id: "request", kind: "request", label: "request", observedAtMs: 0 }, { id: "response", kind: "response", label: "response", observedAtMs: 1 }], edges: [{ id: "edge", from: "request", to: "response", relation: "response_to", basis: "cdp", directness: "direct" }], stacks: [], coverage: { status: "partial", capabilities: [], reasons: ["fixture"], droppedNodes: 0, droppedEdges: 0, unresolvedRequests: 0, pendingTasks: 0 } }], limitations: ["fixture"], findingOrScoreEffect: false };
  const input = { type: "certscore_pre_consent_cookies_trackers", scanId: graph.scanId, domain: "example.com", rows: [], summary: { rowCount: 0, trackerCount: 0, cookieCount: 0, requestCount: 0 }, runtimeEvidenceGraph: graph, links: { self: "https://certscore.ai/api/v2/scans/fixture/pre-consent-cookies-trackers", report: "https://certscore.ai/scan/fixture" }, disclaimer: "Fixture only" };
  const output = withMcpAgentGuidance(limitPreConsentRows(input, { maxRows: 1 }), "existing_scan_retrieved");
  const parsed = mcpPreConsentCookiesTrackersOutputSchema.parse(output);
  assert.deepEqual(parsed.runtimeEvidenceGraph, graph);
  assert.deepEqual(toToolResult(output).structuredContent?.runtimeEvidenceGraph, graph);
});

test("boundEvidencePacket leaves small evidence packets unchanged", () => {
  const payload = {
    type: "certscore_pulse_evidence",
    scanId: "scan_123",
    summary: { score: 72 }
  };

  assert.equal(boundEvidencePacket(payload), payload);
});

test("boundEvidencePacket truncates oversized evidence packets with MCP metadata", () => {
  const payload = {
    type: "certscore_pulse_evidence",
    scanId: "scan_123",
    domain: "example.com",
    summary: { headline: "Automated scan surfaced review signals." },
    findings: Array.from({ length: 120 }, (_, index) => ({
      id: `finding_${index}`,
      evidence: {
        summary: "x".repeat(3_000),
        exampleEvents: Array.from({ length: 20 }, () => ({ value: "y".repeat(1_000) }))
      }
    })),
    disclaimer: "Automated public-web observations for human and agentic review."
  };

  const result = boundEvidencePacket(payload, 20_000) as Record<string, unknown>;
  const metadata = result.mcpMetadata as Record<string, unknown>;

  assert.equal(result.scanId, "scan_123");
  assert.equal(metadata.truncated, true);
  assert.equal(metadata.maxSerializedChars, 20_000);
  assert.equal(typeof metadata.originalSerializedChars, "number");
  assert.ok(JSON.stringify(result).length <= 20_000);
});

const retainedAuthenticationNoGo = JSON.parse(readFileSync(new URL("./test-fixtures/authentication-no-go-scan.json", import.meta.url), "utf8")).scan;

test("retained 401 is explicit in every MCP text surface, including the default tool response", () => {
  const value = withMcpAgentGuidance(structuredClone(retainedAuthenticationNoGo));
  const texts = [scanStatusText(value), scanSiteText(value), scanBundleText(value), pulseReportText(value),
    (toToolResult(value).content[0] as { text: string }).text];
  for (const text of texts) {
    assert.match(text, /^CertScore\.ai scan: Sign-in required/);
    assert.match(text, /Not scored/);
    assert.ok(text.includes(value.noGo.explanation));
    assert.match(text, /HTTP 401/);
    assert.ok(text.includes(`Next: ${value.noGo.recommendedNextAction}`));
    assert.match(text, /Retry likely to help: no/);
    assert.match(text, /not proof of compliance/);
    assert.doesNotMatch(text, /7-day CertScore trial|utm_source=mcp_light/);
    assert.ok(text.length <= 8_000);
    assert.doesNotMatch(text, /CertScore score=|Canonical findings complete|GPC response:/);
  }
});

test("MCP text never promotes raw 401 hints or an inactive no-go object into a blocker", () => {
  const value = { ...retainedAuthenticationNoGo, resultDisposition: null, status: "completed", score: 92, mainDocumentStatus: 401 };
  for (const text of [scanStatusText(value), scanSiteText(value), scanBundleText(value), pulseReportText(value)]) {
    assert.doesNotMatch(text, /CertScore\.ai scan: Sign-in required|Not scored/);
  }
});

test("retained 401 no-go remedy and evidence survive all bundle tiers and supported tight budgets", () => {
  for (const detail of ["summary", "findings", "evidence", "full"] as const) {
    for (const maxBytes of [5_000, 8_000, 25_000]) {
      const scan = structuredClone(retainedAuthenticationNoGo);
      const bundle = buildScanBundle({ detail, maxBytes, responseCeilingBytes: 25_000, scan,
        findings: { type: "certscore_finding_list", scanId: scan.scanId, findings: [] },
        report: null, evidence: null, preConsentCookiesTrackers: null });
      assert.equal(bundle.resultDisposition, "no_go");
      assert.equal(bundle.score, null);
      assert.equal(bundle.riskLevel, null);
      assert.deepEqual(bundle.findings, []);
      assert.deepEqual(bundle.noGo, scan.noGo);
      assert.equal(bundle.recommendedNextAction, scan.noGo.recommendedNextAction);
      assert.equal(bundle.error.recommendedNextAction, scan.noGo.recommendedNextAction);
      assert.equal(bundle.error.retryable, false);
      assert.ok(bundle.mcpMetadata.actualBytes <= maxBytes, `${detail}/${maxBytes}: ${bundle.mcpMetadata.actualBytes}`);
      assert.equal(bundle.mcpMetadata.actualBytes, Buffer.byteLength(JSON.stringify(bundle)));
      assert.deepEqual(mcpScanBundleOutputSchema.safeParse(bundle).error?.issues ?? [], [], `${detail}/${maxBytes}`);
      const text = scanBundleText(bundle);
      assert.match(text, /HTTP 401/);
      assert.ok(text.includes(scan.noGo.recommendedNextAction));
      assert.doesNotMatch(text, /Canonical findings complete|retry only for omitted envelope/);
      for (const section of ["gpcResponse", "postAcceptObservation", "postRefusalObservation"]) {
        if (bundle[section]) assert.deepEqual(bundle[section], scan[section]);
        else assert.ok(bundle.mcpMetadata.omittedSections.includes(section));
      }
      if (maxBytes === 25_000) assert.equal(bundle.mcpMetadata.truncated, false);
      else assert.equal(bundle.mcpMetadata.truncated, true);
      assert.deepEqual(scan, retainedAuthenticationNoGo, "budgeting must not mutate retained input");
    }
  }
});


test("no-go text preserves reason-specific retry guidance rather than hardcoding authentication", () => {
  const value = { ...retainedAuthenticationNoGo, noGo: {
    ...retainedAuthenticationNoGo.noGo,
    reasonCode: "maintenance_or_unavailable",
    title: "Access temporarily restricted",
    explanation: "The requested content was temporarily unavailable to the scanner.",
    evidenceExcerpt: null,
    retryLikelyToHelp: true,
    recommendedNextAction: "Try again after the temporary restriction clears.",
  } };
  const text = scanStatusText(value);
  assert.match(text, /Access temporarily restricted/);
  assert.match(text, /Retry likely to help: yes/);
  assert.ok(text.includes(value.noGo.recommendedNextAction));
  assert.doesNotMatch(text, /HTTP 401|Sign-in required/);
});

test("MCP reports an incomplete starting-page capture with the retained evidence and no score", () => {
  const evidenceExcerpt = "The runtime capture retained a page title but no readable page text.";
  const value = { ...retainedAuthenticationNoGo, noGo: {
    ...retainedAuthenticationNoGo.noGo,
    reasonCode: "runtime_capture_unverified",
    title: "Starting-page capture incomplete",
    explanation: "CertScore.ai could not verify a representative starting page.",
    evidenceExcerpt,
    retryLikelyToHelp: false,
    recommendedNextAction: "Contact CertScore.ai with the scan ID for capture review.",
  } };
  const text = scanStatusText(value);
  assert.match(text, /Starting-page capture incomplete/);
  assert.match(text, /Not scored/);
  assert.ok(text.includes(evidenceExcerpt));
  assert.doesNotMatch(text, /HTTP 401|Sign-in required/);
});

test("scan-target rejection gives readable correction guidance while preserving the API reason", () => {
  for (const message of ["Enter a valid public URL or domain.", "We could not find DNS records for that domain. Check the spelling and try again."]) {
    const result = toToolError(new CertScoreError(message, { code: "invalid_url", status: 400 }), { scanCreation: true });
    const payload = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}");
    assert.equal(payload.error.code, "invalid_url");
    assert.equal(payload.error.field, "url");
    assert.equal(payload.error.scanStarted, false);
    assert.equal(payload.error.retryable, false);
    assert.ok(payload.error.message.includes(message));
    assert.match(payload.error.recommendedNextAction, /Do not repeat the same invalid request/);
    assert.match(payload.error.recommendedNextAction, /bare domain is accepted/);
    assert.match(payload.error.recommendedNextAction, /www only if it is the intended site/);
    assert.match(result.content[1]?.type === "text" ? result.content[1].text : "", /Scan target rejected\. No scan was started/);
  }
});

test("target guidance keeps private targets denied and leaves read errors and transient failures unchanged", () => {
  const denied = toToolError(new CertScoreError("This target is not eligible for public website scanning.", {
    code: "invalid_url", status: 400, responseBody: { error: { reasonCode: "non_public_target" } },
  }), { scanCreation: true });
  const error = JSON.parse(denied.content[0]?.type === "text" ? denied.content[0].text : "{}").error;
  assert.equal(error.reasonCode, "non_public_target");
  assert.match(error.recommendedNextAction, /Do not retry this private or ineligible target/);
  assert.doesNotMatch(error.recommendedNextAction, /www/);
  for (const [failure, context] of [
    [new CertScoreError("Invalid scan ID.", { code: "invalid_url", status: 400 }), {}],
    [new CertScoreError("DNS verification unavailable", { code: "internal_error", status: 503 }), { scanCreation: true }],
  ] as const) {
    const result = toToolError(failure, context);
    const payload = JSON.parse(result.content[0]?.type === "text" ? result.content[0].text : "{}");
    assert.equal(payload.error.scanStarted, undefined);
    assert.equal(payload.error.message, failure.message);
    assert.equal(payload.error.retryable, failure.status === 503);
  }
});


test("DNS reason codes survive MCP errors and terminal guidance identifies new-scan quota", () => {
  for (const reasonCode of ["domain_not_found", "dns_unavailable", "non_public_target"]) {
    const transient = reasonCode === "dns_unavailable";
    const result = toToolError(new CertScoreError("DNS validation failed", {
      code: transient ? "internal_error" : "invalid_url", status: transient ? 500 : 400,
      responseBody: { error: { reasonCode, retryAfterSeconds: transient ? 60 : null } },
    }), { scanCreation: true });
    const payload = JSON.parse((result.content[0] as { text: string }).text);
    assert.equal(payload.error.reasonCode, reasonCode);
    assert.equal(payload.error.retryable, transient);
  }
  for (const error of [undefined, { code: "scanner_runtime_failure", message: "Scan failed", retryable: false, recommendedNextAction: "Contact support." }]) {
    const result = withMcpAgentGuidance({ type: "certscore_scan_job", status: "failed", scanId: "00000000-0000-4000-8000-000000000123", error });
    assert.match(result.error!.recommendedNextAction, /polling the same scanId will not resume/);
    assert.match(result.error!.recommendedNextAction, /uses scan quota/);
    assert.match(result.error!.recommendedNextAction, /Support reference: 00000000/);
  }
});

test("GPC v3 MCP text preserves completed bounded findings alongside an indeterminate paired comparison", async () => {
  const { gpcProductionRuntimeFixture } = await import("../../certscore-contracts/src/test-fixtures/gpc-production");
  const { gpcRuntimeFixture } = await import("../../certscore-contracts/src/test-fixtures/gpc-runtime");
  const { buildGpcResponseAssessment } = await import("../../certscore-scan-core/src/gpc-response-assessment");
  const { buildGpcProductionAssessment } = await import("../../certscore-scan-core/src/gpc-production-observation");
  const { describeGpcBoundedObservation } = await import("../../certscore-contracts/src/gpc-bounded-observation");
  const { createHash } = await import("node:crypto");
  const gpc = gpcProductionRuntimeFixture(); gpc.gpcSignalObservation!.workerCount = 1;
  const bytes = Buffer.from(JSON.stringify(gpc));
  const pointer = { uri: "s3://fixture/gpc.json", sha256: createHash("sha256").update(bytes).digest("hex"), sizeBytes: bytes.length };
  const comparison = buildGpcResponseAssessment({ baseline: gpcRuntimeFixture({ enabled: false }), baselineArtifact: pointer, gpc, gpcArtifact: pointer });
  const assessment = buildGpcProductionAssessment({ scanId: gpc.scanId, source: { bytes, pointer }, comparison });
  const { baselineArtifact, gpcArtifact, delivery, evidenceRefs, ...rest } = assessment.comparison;
  const safePointer = { sha256: pointer.sha256, sizeBytes: pointer.sizeBytes };
  const { generatedAt, ...publicAssessment } = assessment;
  const { gpcActivityComparisonFixture } = await import("../../certscore-contracts/src/test-fixtures/gpc-activity-comparison");
  const activityComparison = gpcActivityComparisonFixture({ scanId: gpc.scanId, sourceHashes: { baseline: pointer.sha256, gpc: pointer.sha256 } });
  const gpcResponse = { ...publicAssessment, activityComparison, summary: describeGpcBoundedObservation(assessment.observation), comparison: { ...rest,
    baselineArtifact: { ...safePointer, lane: "runtime_evidence" }, gpcArtifact: { ...safePointer, lane: "gpc_observation" }, delivery: { status: delivery.status } },
    californiaPolicy: { applied: false, deductionPoints: 0 }, evidenceUrl: "https://certscore.ai/evidence" };
  const bundle = buildScanBundle({ detail: "summary", report, findings: { type: "certscore_finding_list", scanId: gpc.scanId, findings: [] },
    preConsentCookiesTrackers: null, scan: { type: "certscore_scan", scanId: gpc.scanId, domain: "example.test", status: "completed", score: 42, gpcResponse } } as any);
  const text = scanBundleText(bundle);
  assert.match(text, /GPC observation: Bounded GPC observation completed/);
  assert.match(text, /1 classified/);
  assert.match(text, /Baseline -> GPC, first 1000 ms after each document commit: advertising\/marketing requests 2 -> 1/);
  assert.deepEqual(bundle.gpcResponse.activityComparison, activityComparison);
  assert.match(text, /status=indeterminate/);
  assert.equal(bundle.gpcResponse.observation.registration.sale, "unknown");
  for (const guidance of [text, bundle.interpretationGuidance.statement]) {
    assert.match(guidance, /activityComparison request counts with their matched duration, even when the paired comparison is indeterminate/);
    assert.match(guidance, /completion does not mean GPC was honored/);
    assert.doesNotMatch(guidance, /For gpcResponse, use only/);
  }
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("completed bundle preserves unconfirmed after-click facts without a registered verdict", () => {
  const observation = {
    status: "unconfirmed", refusalExercised: false, observationCount: 0,
    productionProjectable: false, evidenceDisposition: "indeterminate", indeterminateReason: "registration_unconfirmed",
    verdict: "no_confirmed_post_refusal_verdict",
    interpretation: "Reject was clicked. 4 requests were retained afterward. Consent registration is reported separately.",
    observationStrategy: "not_applicable", termination: { kind: "unavailable", intentional: false, trigger: "unavailable" },
    completedAt: "2026-09-11T12:00:00.000Z", coverageLimitations: [], limitations: [],
    afterAction: {
      policyVersion: "bounded_after_action_capture.v2", action: "reject", activationStatus: "completed",
      stopReason: "window_elapsed", requestsDropped: 0, requestCount: 4, storageWriteCount: 0, storageSnapshotRetained: true,
    },
  };
  const bundle = buildScanBundle({
    detail: "summary", findings: { type: "certscore_finding_list", scanId: "scan_after_click", findings: [] },
    preConsentCookiesTrackers: null, report,
    scan: { type: "certscore_scan", scanId: "scan_after_click", domain: "example.com", status: "completed", score: 72,
      postRefusalObservation: observation },
  } as any);
  assert.deepEqual(bundle.postRefusalObservation?.afterAction, observation.afterAction);
  assert.equal(bundle.postRefusalObservation?.productionProjectable, false);
  assert.equal(bundle.postRefusalObservation?.verdict, "no_confirmed_post_refusal_verdict");
  assert.match(scanBundleText(bundle), /Reject was clicked\. 4 requests were retained afterward/);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
});

test("create permission errors expose structured next actions and support", () => {
  const result=toToolError(new CertScoreError('Missing scan:create',{status:403,code:'forbidden',responseBody:{error:{recommendedNextAction:'Reauthorize with scan:create.'}}}),{scanCreation:true});
  assert.equal(result.isError,true);
  const error=JSON.parse((result.content[0] as {text:string}).text).error;
  assert.equal(error.scanStarted,false);
  assert.equal(error.alternativeTool,'certscore_get_latest_domain_scan');
  assert.equal(error.upgradeSupportEmail,'support@certscore.ai');
  assert.match(error.recommendedNextAction,/Reauthorize/);
});

test("bundle text reserves scan identity, risk, finding IDs and inventory counts before long sections", () => {
  const text=scanBundleText({scanId:'00000000-0000-4000-8000-000000000123',status:'completed',score:92,riskLevel:'Monitor',findings:[{id:'storage_review'}],preConsentCookiesTrackers:{total:2,rows:[{},{}]},coverage:{summary:'x'.repeat(30000)}});
  assert.match(text,/score=92/);
  assert.match(text,/Risk: Monitor/);
  assert.match(text,/storage_review/);
  assert.match(text,/total=2; returned=2/);
  assert.match(text,/https:\/\/certscore.ai\/scan\//);
});


test('creation quota recovery is self-serve and does not recommend reconnecting', () => {
  const result = toToolError(new CertScoreError('Quota exhausted', {status:429, code:'rate_limited', responseBody:{error:{retryAfterSeconds:3600, creationRateLimit:{hourlyLimit:20}, recommendedNextAction:'Contact support for approval.'}}}), {scanCreation:true});
  const text = result.content[0]; assert.equal(text.type, 'text');
  const {error} = JSON.parse(text.text as string);
  assert.equal(error.scanStarted, false);
  assert.equal(error.quotaConsumed, false);
  assert.equal(error.recovery.requiresReauthorization, false);
  assert.equal(error.recovery.retryAfterSeconds, 3600);
  assert.equal(error.alternativeTool, 'certscore_get_latest_domain_scan');
  assert.doesNotMatch(error.recommendedNextAction, /support for approval/);
});


test("tiny report provides finding IDs and a read-only path to omitted descriptions", () => {
  const text = pulseReportText({scanId: "scan_tiny", topFindings: [{id: "storage_review", label: "Storage review", criticality: "high", confidence: "good"}]});
  assert.match(text, /findingId=storage_review/);
  assert.match(text, /description and evidence detail are not included in this response tier/);
  assert.match(text, /certscore_list_findings with scanId=scan_tiny/);
  assert.match(text, /certscore_explain_finding/);
  assert.doesNotMatch(text, /No compact description|evidence=unknown/);
});

test("bundle distinguishes byte-budget inventory omission from missing evidence", () => {
  const text = scanBundleText({scanId: "scan_bounded", status: "completed", mcpMetadata: {omittedSections: ["preConsentCookiesTrackers"]}});
  assert.match(text, /inventory: omitted to fit the response byte limit/);
  assert.match(text, /certscore_get_pre_consent_cookies_trackers with scanId=scan_bounded/);
  assert.doesNotMatch(text, /inventory: total=unknown|No row-level pre-consent inventory was available|7-day CertScore trial|mcp_light/);
  const unavailable = scanBundleText({scanId: "scan_active", status: "running"});
  assert.match(unavailable, /inventory: not included in this response/);
  assert.doesNotMatch(unavailable, /omitted to fit/);
});

test("read deadline expiration is retryable rather than an input correction", () => {
  const result = toToolError(new DOMException("CertScore request timed out.", "TimeoutError"));
  const item = result.content[0]; assert.equal(item.type, "text");
  const {error} = JSON.parse(item.text as string);
  assert.equal(error.retryable, true);
  assert.equal(error.retryAfterSeconds, 30);
  assert.match(error.recommendedNextAction, /retry the same request/);
  assert.doesNotMatch(error.recommendedNextAction, /Correct the request/);
});

test("MCP counts both execution successes including registered paths without afterAction", () => {
  for (const action of ["accept", "reject"] as const) {
    for (const confirmed of [false, true]) {
      const execution = {
        policyVersion: "choice_path_execution.v1", status: confirmed ? "succeeded_with_confirmation" : "succeeded",
        clickCompleted: true, observationCompleted: true, consentConfirmed: confirmed,
      };
      const observation = {
        execution, status: confirmed ? "confirmed_clean" : "unconfirmed",
        ...(!confirmed && action === "accept" ? {afterAction: {policyVersion:"bounded_after_action_capture.v1",action:"accept",activationStatus:"completed",stopReason:"window_elapsed",requestsDropped:0,requestCount:300,storageWriteCount:0,storageSnapshotRetained:true}} : {}),
        [action === "accept" ? "acceptanceExercised" : "refusalExercised"]: confirmed,
        observationCount: 0, productionProjectable: false,
        evidenceDisposition: confirmed ? "confirmed" : "indeterminate",
        indeterminateReason: confirmed ? null : "registration_unconfirmed",
        verdict: confirmed ? "no_eligible_nonessential_activity_observed_during_completed_window" :
          action === "accept" ? "no_confirmed_post_accept_verdict" : "no_confirmed_post_refusal_verdict",
        interpretation: "Bounded path completed. Consent registration is reported separately.",
        observationStrategy: "not_applicable", termination: { kind: "window_elapsed", intentional: false, trigger: "window_elapsed" },
        completedAt: "2026-09-22T12:00:00.000Z", coverageLimitations: [], limitations: [],
      };
      const bundle = buildScanBundle({ detail: "summary", report,
        findings: { type: "certscore_finding_list", scanId: "scan_execution", findings: [] }, preConsentCookiesTrackers: null,
        scan: { type: "certscore_scan", scanId: "scan_execution", domain: "example.com", status: "completed", score: 72,
          [action === "accept" ? "postAcceptObservation" : "postRefusalObservation"]: observation },
      } as any);
      const result = action === "accept" ? bundle.postAcceptObservation : bundle.postRefusalObservation;
      assert.deepEqual(result?.execution, execution);
      if (!confirmed && action === "accept") assert.equal(result?.afterAction?.requestCount,300);
      else assert.equal(result?.afterAction, undefined);
      assert.match(scanBundleText(bundle), new RegExp(`execution=${execution.status}; click completed=true; observation completed=true; consent confirmed=${confirmed}`));
      for (const guidance of [scanBundleText(bundle), bundle.interpretationGuidance.statement]) {
        assert.match(guidance, /succeeded and succeeded_with_confirmation as successful paths/);
        assert.match(guidance, /after-click observations even when registration is unconfirmed/);
        assert.match(guidance, /Missing legacy execution remains unavailable/);
      }
      assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
    }
  }
});

const privacyAuditFixture = {
  contractVersion: "certscore.privacy-audit-evidence.v1", scanId: "scan_123", documentUrl: "https://example.com/",
  capturedAt: "2026-09-25T12:00:00.000Z", sourceHash: "a".repeat(64), verificationStatus: "verified", scoreEffect: "none",
  passagePolicy: "california_notice_passages.v1", negativeControlCoverage: "not_verified", collectionPointNoticeAssessment: "not_assessed", truncated: false,
  controls: [{ kind: "do_not_sell_or_share", label: "Do Not Sell or Share", sourceUrl: "https://example.com/", destinationUrl: "https://example.com/choices", placement: "footer", evidenceRef: "control-1", retrieval: "not_attempted", interaction: "not_tested" }],
  notices: [{ kind: "privacy_policy", url: "https://example.com/privacy", evidenceRef: "notice-1", directlyLinkedFromScannedPage: true, coverage: "partial", passages: [{ topic: "sale_sharing", excerpt: "You can opt out of sharing." }] }],
};

test("privacy workpaper stays factual, source-bound and available in compact and full bundles", () => {
  const build = (audit: unknown, detail: "summary" | "full" = "summary", maxBytes = 50_000) => buildScanBundle({
    detail, maxBytes, report, evidence: report, findings: [], preConsentCookiesTrackers: null,
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", status: "completed", score: 72, privacyAuditEvidence: audit },
  } as any);
  const compact = build(privacyAuditFixture);
  assert.equal(compact.privacyAuditSummary.controls[0].kind, "do_not_sell_or_share");
  assert.deepEqual(compact.privacyAuditSummary.notices[0].topics, ["sale_sharing"]);
  assert.equal(compact.privacyAuditSummary.sourceHash, privacyAuditFixture.sourceHash);
  assert.equal(compact.privacyAuditEvidence, undefined);
  assert.match(scanBundleText(compact), /Do Not Sell or Share/);
  assert.match(scanBundleText(compact), /For inventory or export requests, retrieve.*workpaper=tracking/);
  assert.match(scanBundleText(compact), /Controls were not exercised/);
  assert.deepEqual(build(privacyAuditFixture, "full").privacyAuditEvidence, privacyAuditFixture);
  for (const audit of [undefined, { ...privacyAuditFixture, scanId: "different" }, { ...privacyAuditFixture, scoreEffect: "deduct" }]) {
    assert.equal(build(audit).privacyAuditSummary, undefined);
  }
  const big = { ...privacyAuditFixture, controls: Array.from({ length: 12 }, () => ({ ...privacyAuditFixture.controls[0], label: "x".repeat(200), sourceUrl: "https://example.com/" + "x".repeat(700), destinationUrl: "https://example.com/" + "y".repeat(700) })) };
  const bounded = build(big, "full", 5_000);
  assert.ok(bounded.mcpMetadata.actualBytes <= 5_000);
  assert.ok(bounded.mcpMetadata.omittedSections.includes("privacyAuditSummary"));
  assert.ok(bounded.mcpMetadata.omittedSections.includes("privacyAuditEvidence"));
  assert.equal(bounded.score, 72);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bounded));
});

test("full bundles preserve typed evidence arrays and nested fields; byte limits omit whole reports", () => {
  const delta = { baselineCount: 0, gpcCount: 0, countDelta: 0, baselineOnly: [], gpcOnly: [], shared: [] };
  const gpcResponse = {
    status: "no_observable_response", findingTitle: "No observable GPC response",
    summary: "No observable baseline delta was retained.", scoreEffect: "none", legalInterpretation: "not_assessed",
    comparison: { comparable: true, protocol: "passive_baseline_with_sec_gpc",
      baselineArtifact: { lane: "runtime_evidence", sha256: "a".repeat(64), sizeBytes: 100 },
      gpcArtifact: { lane: "gpc_observation", sha256: "b".repeat(64), sizeBytes: 110 },
      enabledProof: { secGpcHeaderValue: "1", requestsWithSecGpc: 80,
        requestEventIds: Array.from({ length: 80 }, (_, index) => `gpc-request-${index}`), navigatorGlobalPrivacyControl: true },
      deltas: { cookies: delta, trackers: delta, advertisingOrMeasurementActivity: delta, consentOrCmpBehavior: delta }, limitationKeys: [] },
    californiaPolicy: { applied: false, deductionPoints: 0 }, evidenceUrl: "https://certscore.ai/evidence",
  };
  const source = { ...report, gpcResponse, request: { nested: { a: { b: { c: { d: { e: { f: { g: ["retained"] } } } } } } } } };
  const before = structuredClone(source);
  const input = { detail: "full" as const, maxBytes: 100_000, report: source,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", status: "completed", score: 100, gpcResponse } } as any;
  const bundle = buildScanBundle(input);
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bundle));
  assert.deepEqual(bundle.fullReport.gpcResponse, gpcResponse);
  assert.deepEqual(bundle.fullReport.request, source.request);
  assert.equal(bundle.fullReport.gpcResponse.comparison.enabledProof.requestEventIds.length, 80);
  assert.deepEqual(source, before);
  const bounded = buildScanBundle({ ...input, maxBytes: 25_000, responseCeilingBytes: 25_000,
    report: { ...source, request: { retainedPayload: "x".repeat(100_000) } } });
  assert.doesNotThrow(() => mcpScanBundleOutputSchema.parse(bounded));
  assert.equal(bounded.fullReport, undefined);
  assert.ok(bounded.mcpMetadata.omittedSections.includes("fullReport"));
  assert.ok(bounded.mcpMetadata.actualBytes <= 25_000);
  assert.deepEqual(bounded.gpcResponse, gpcResponse);
  assert.equal(bounded.score, 100);
});

test("all customer MCP summary formatters omit deduction narration while retaining typed scores", () => {
  for (const detail of ["summary", "findings", "evidence", "full"] as const) {
    const scan={...structuredClone(budgetCore.scan),score:88,scoreExplanation:{
      contractVersion:"certscore.score-explanation.v1",scope:"starting_page_canonical_score",
      scoreVersion:"overall-posture.v13",policyVersion:"gdpr-eprivacy-posture.v23",baseScore:100,scoreFloor:0,
      score:88,totalPolicyDeductionPoints:12,deductions:[{family:"accessibility",label:"Accessibility",
      deductionPoints:12,rules:[{ruleId:"accessibility",label:"Accessibility",policyDeductionPoints:12,
      findingIds:["accessibility"],decisionVerification:"not_applicable"}]}]}};
    const bundle=buildScanBundle({scan,detail,maxBytes:25000,report:null,
      findings:{type:"certscore_finding_list",scanId:scan.scanId,findings:[]}} as any);
    assert.ok(bundle.scoreExplanation);
    for (const text of [scanBundleText(bundle),scanBundleText(bundle,{toolProfile:"light"}),scanSiteText(scan),pulseReportText({...scan,summary:{score:scan.score}})]) {
      assert.doesNotMatch(text,/Canonical score deduction|decision verification=|points deducted/i);
    }
    assert.equal(bundle.score,scan.score);
    assert.deepEqual(bundle.scoreExplanation,scan.scoreExplanation);
  }
});


test("terminal publication failure removes stale preview, scores and polling instructions", () => {
  const value = withMcpAgentGuidance({ status: "finalizing", scanId: "scan_publication_failure",
    score: 79, postureScores: { gdprEprivacy: { score: 79 } }, scoreStatus: "final",
    scoreVersion: "stale", scoreUpdatedAt: "2026-10-26T00:00:00Z", scoreExplanation: { score: 79 },
    retryAfterSeconds: 5, preConsentPreview: { mustContinuePolling: true },
    error: { code: "report_publication_failed", message: "The report could not be published.", retryable: false,
      retryAfterSeconds: null, recommendedNextAction: "Stop polling this scan. Contact CertScore.ai support." } });
  assert.equal(value.status, "failed");
  assert.equal(value.score, null);
  assert.equal(value.postureScores, undefined);
  assert.equal(value.scoreExplanation, undefined);
  assert.equal(value.scoreStatus, "provisional");
  assert.equal(value.scoreVersion, null);
  assert.equal(value.preConsentPreview, undefined);
  assert.equal(value.retryAfterSeconds, null);
  assert.equal(value.recommendedNextTool, null);
  assert.equal(value.reportUrl, null);
  assert.equal(value.error?.retryable, false);
  assert.match(scanStatusText(value), /Stop polling this scan/i);
});

test("rate-limited MCP responses preserve the upstream retry delay", () => {
  assert.equal(withMcpAgentGuidance({ status: "rate_limited", retryAfterSeconds: 60 }).retryAfterSeconds, 60);
});

test("CMP snapshots and canonical guidance retain independent-visit wording in MCP text",async()=>{
  const {gpcProductFixture}=await import("../../../apps/web/lib/scans/test-fixtures/gpc-product");
  const {buildUnifiedFindingDisplayPackets}=await import("../../../apps/web/lib/scans/unified-findings");
  const {buildCanonicalGpcResponseProjection}=await import("../../../apps/web/lib/scans/gpc-response-projection");
  const f=gpcProductFixture({contradiction:true}),a=f.assessment;
  const packets=buildUnifiedFindingDisplayPackets({runtimeArtifacts:{gpcResponseAssessment:a,gpcCmpStateComparison:f.cmpStateComparison},reviewFindingCandidates:[],validationFindings:[],validationFindingLookup:new Map()});
  const projection=buildCanonicalGpcResponseProjection(packets)!;
  const {evidenceRefs,...comparison}=a.comparison;
  const publicResponse={contractVersion:a.contractVersion,status:a.status,findingTitle:a.findingTitle,summary:projection.summary,
    observation:a.observation,cmpStateComparison:projection.cmpStateComparison,guidance:projection.guidance,
    scoreEffect:'none',legalInterpretation:'not_assessed',comparison:{...comparison,delivery:{status:comparison.delivery.status},
      baselineArtifact:{lane:'runtime_evidence',sha256:comparison.baselineArtifact!.sha256,sizeBytes:comparison.baselineArtifact!.sizeBytes},
      gpcArtifact:{lane:'gpc_observation',sha256:comparison.gpcArtifact!.sha256,sizeBytes:comparison.gpcArtifact!.sizeBytes}},
    californiaPolicy:{applied:false,deductionPoints:0},evidenceUrl:'https://certscore.ai/scan/gpc-fixture#gpc-evidence'};
  const text=scanBundleText({scanId:a.observation.scanId,status:'completed',gpcResponse:publicResponse});
  assert.match(text,/Site-recorded opt-out settings/);assert.match(text,/Independent current-state snapshots from fresh visits/);
  assert.match(text,/A difference does not establish that GPC caused it/);assert.match(text,/site-recorded GPC receipt/);
  assert.match(text,/What to check/);assert.doesNotMatch(text,/fixture-loader|Opt-out changed because|gpc honored/i);
});

test("MCP bundles preserve cross-page Reject and present its bounded summary", () => {
  const crossPageReject = { itemCount: 3, lowerBound: true, measuredPages: 1, incompletePages: 0, completedWithoutCount: 1, verifiedClicks: 2,
    pages: [
      { auditedUrl: "https://example.com/", status: "completed", verifiedClick: true, itemCount: null, observedItems: [] },
      { auditedUrl: "https://example.com/dirty", status: "completed", verifiedClick: true, itemCount: 3, observedItems: ["analytics", "replay", "storage"],
        returned: { observedWindowMs: 5006, decisionCookie: "sent", decisionReadback: "accepted", decisionReadbackLabel: "Accept read back on return",
          prompt: { start: "hidden", end: "hidden" } } },
    ] };
  const bundle = buildScanBundle({ detail: "summary", maxBytes: 8000, report: null,
    findings: { type: "certscore_finding_list", scanId: "scan_123", findings: [] },
    scan: { type: "certscore_scan", scanId: "scan_123", domain: "example.com", url: "https://example.com/", status: "completed",
      score: 78, scoreStatus: "final", siteAssessment: { scope: "full_site", gdprEprivacyScore: 78, ccpaCpraScore: 86,
        scoredPages: 2, limitedPages: 0, crossPageReject } } as any });
  assert.deepEqual(mcpScanBundleOutputSchema.parse(bundle).siteAssessment?.crossPageReject, crossPageReject);
  assert.match(scanBundleText(bundle), /After rejecting on another page · 3 items observed · 2 verified clicks · 1 page/);
});
