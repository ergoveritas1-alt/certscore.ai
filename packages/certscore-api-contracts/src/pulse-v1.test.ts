import assert from "node:assert/strict";
import test from "node:test";
import {
  apiV2CreateScanRequestSchema,
  apiV2EvidenceSummarySchema,
  apiV2FindingDetailSchema,
  apiV2FindingListSchema,
  apiV2PreConsentCookiesTrackersSchema,
  apiV2PreConsentRuntimePreviewSchema,
  apiV2PostureScoresSchema,
  apiV2ScanResourceSchema,
  buildCertScoreApiV2OpenApiDocument,
  buildPulseChatGptOpenApiDocument,
  buildPulseV1OpenApiDocument,
  certScoreMcpToolContracts,
  isCanonicalScanId,
  mcpFindingListOutputSchema,
  mcpPreConsentCookiesTrackersOutputSchema,
  mcpPulseFreshnessSchema,
  mcpScanFromSchema,
  mcpScanSiteOutputSchema,
  PULSE_SCHEMA_VERSION,
  pulseErrorSchema,
  pulseResponseSchema,
  pulseStatusSchema
} from "./index.js";

test("canonical scan IDs require the database UUID shape", () => {
  assert.equal(isCanonicalScanId("11111111-1111-4111-8111-111111111111"), true);
  assert.equal(isCanonicalScanId("x"), false);
  assert.equal(isCanonicalScanId("scan_123"), false);
  assert.equal(isCanonicalScanId("------------------------------------"), false);
  assert.equal(isCanonicalScanId("11111111-1111-4111-8111-111111111111-extra"), false);
});

const retrievedMcpGuidance = {
  scoreLabel: "CertScore score" as const,
  provenance: {
    mode: "existing_scan_retrieved" as const,
    retrievalMode: "scan_id_lookup" as const,
    creationDecision: "unknown" as const,
    scanAgeSeconds: null,
    executionMode: null,
    reused: null,
    freshnessDecision: null
  },
  interpretationGuidance: {
    scoreLabel: "CertScore score" as const,
    observableSignalsOnly: true as const,
    doNotInferUnobservedTechnologies: true as const,
    doNotInferLegalComplianceStatus: true as const,
    statement: "Observable scan signals only; do not infer unobserved technologies or legal compliance status."
  },
  reportUrl: "https://certscore.ai/scan/scan_123",
  recommendedNextTool: null,
  recommendedNextAction: "Review the result and retained limitations.",
  error: null,
  observationOnlyDisclaimer: "Automated public-web observations for human and agentic review, not legal advice, certification, or a compliance determination."
};

test("Pulse v1 schemas accept public-safe response shapes", () => {
  const parsed = pulseResponseSchema.parse({
    type: "certscore_pulse",
    scanId: "scan_123",
    summary: { score: 88, riskLevel: "monitor" },
    topFindings: [
      {
        id: "pre_consent_tracking_detected",
        label: "Tracking started before consent",
        evidenceDigest: { basis: "runtime_observation", hasTimingAnchor: true }
      }
    ],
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
      limitations: ["Do not infer unreturned transport properties."]
    },
    links: { fullReportUrl: "https://certscore.ai/scan/scan_123" }
  });

  assert.equal(parsed.type, "certscore_pulse");
  assert.equal(parsed.topFindings?.[0]?.id, "pre_consent_tracking_detected");
  assert.equal(parsed.transportSecurity?.observations[0]?.status, "Observed");
});

test("Pulse ChatGPT OpenAPI stays compact and action-compatible", () => {
  const document = buildPulseChatGptOpenApiDocument();
  const serialized = JSON.stringify(document);
  const operations: string[] = [];
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") {
      return;
    }
    if ("operationId" in value && typeof value.operationId === "string") {
      operations.push(value.operationId);
    }
    for (const child of Object.values(value)) {
      walk(child);
    }
  };
  walk(document.paths);

  assert.equal(document.openapi, "3.1.1");
  assert.equal(document.info.version, PULSE_SCHEMA_VERSION);
  assert.ok(document.info.title.includes("GPT Action"));
  assert.ok(document.paths["/api/v1/pulse/gpt"].get.responses["200"].content["application/json"].schema);
  assert.deepEqual(operations.sort(), ["checkPulseConnectivity", "getPulseByScanId", "getPulseForUrl", "getPulseJobStatus"]);
  assert.equal(serialized.includes("\"refresh\""), false);
  assert.equal(serialized.includes("\"full\""), true);
  assert.equal(serialized.includes("\"summary\""), true);
  assert.equal(serialized.includes("\"evidence\""), true);
  assert.equal(serialized.includes("\"text/markdown\""), false);
  assert.equal(serialized.includes("\"const\""), false);
  assert.ok(document.components.schemas.PulseResponse.properties.accessibilityAudit);
  assert.ok(document.components.schemas.PulseResponse.properties.gpcResponse);
  assert.ok(document.components.schemas.PulseResponse.properties.postAcceptObservation);
  assert.ok(document.components.schemas.PulseResponse.properties.postRefusalObservation);
});

test("MCP contracts expose the current scoped tool surface", () => {
  assert.deepEqual(
    certScoreMcpToolContracts.map((tool) => tool.name).sort(),
    [
      "certscore_explain_finding",
      "certscore_export_findings",
      "certscore_get_connection_status",
      "certscore_get_evidence",
      "certscore_get_latest_domain_pre_consent_cookies_trackers",
      "certscore_get_latest_domain_scan",
      "certscore_get_pre_consent_cookies_trackers",
      "certscore_get_report",
      "certscore_get_report_evidence_page",
      "certscore_get_scan",
      "certscore_get_scan_bundle",
      "certscore_get_scan_status",
      "certscore_list_findings",
      "certscore_scan_site"
    ]
  );
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_evidence")?.inputSchema.scanId);
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan_bundle")?.inputSchema.scanId);
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_explain_finding")?.inputSchema.findingId);
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_latest_domain_scan")?.inputSchema.domain);
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site")?.inputSchema.waitForCompletion);
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site")?.inputSchema.maxWaitSeconds);
  assert.equal("detail" in (certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site")?.inputSchema ?? {}), false);
  assert.equal("format" in (certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site")?.inputSchema ?? {}), false);
  assert.deepEqual(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site")?.annotations, {
    title: "Scan site",
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true
  });
  assert.deepEqual(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan_status")?.annotations, {
    title: "Get scan status",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false
  });
  assert.deepEqual(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan_bundle")?.annotations, {
    title: "Get scan bundle",
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false
  });
  assert.deepEqual(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan")?.annotations, {
    title: "Get CertScore scan",
    readOnlyHint: true,
    openWorldHint: true
  });
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_list_findings")?.inputSchema.limit);
  assert.ok(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_pre_consent_cookies_trackers")?.inputSchema.maxRows);
});

test("Light tool descriptions explain task selection and lifecycle within the supported workflow", () => {
  const scanSite = certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site");
  const status = certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan_status");
  const bundle = certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan_bundle");
  assert.ok(scanSite);
  assert.ok(status);
  assert.ok(bundle);
  assert.match(scanSite.description, /Creates a privacy scan or reuses an eligible recent completed scan/i);
  assert.match(scanSite.description, /preConsentPreview/);
  assert.match(scanSite.description, /preliminary preConsentPreview is not final findings or totals/i);
  assert.match(scanSite.description, /https:\/\/certscore\.ai\/developers\/mcp/);
  assert.match(status.description, /Returns lifecycle status for a stable CertScore scanId/i);
  assert.match(status.description, /retryAfterSeconds/);
  assert.match(status.description, /Preliminary observations are distinct from completed findings/i);
  assert.match(bundle.description, /Main answer for a completed or completed-limited scan/i);
  assert.match(bundle.description, /Retained after-click facts remain distinct from registered decisions/i);
  assert.match(bundle.description, /absent or failed capture remains explicitly limited/i);
  for (const concept of [
    /pre-consent storage/,
    /trackers/,
    /consent and CMP signals/,
    /transport security/,
    /privacy-policy disclosures/,
    /GDPR\/ePrivacy or CCPA\/CPRA review signals/
  ]) {
    assert.match(scanSite.description, concept);
  }
  for (const tool of [scanSite, status, bundle]) {
    assert.ok(tool.description.length < 1500);
    for (const [name] of tool.description.matchAll(/certscore_[a-z_]+/g)) {
      assert.ok(["certscore_scan_site", "certscore_get_scan_status", "certscore_get_scan_bundle", "certscore_get_report_evidence_page"].includes(name), `Unsupported Light follow-up: ${name}`);
    }
    assert.doesNotMatch(tool.description, /ignore (?:all |any )?(?:previous|prior) instructions/i);
  }
});

test("certscore_scan_site parameter guidance preserves economical intent-aligned selection", () => {
  const scanSite = certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site");
  assert.ok(scanSite);
  assert.equal(
    scanSite.inputSchema.freshness.description,
    "Scan freshness policy. latest allows eligible recent completed-result reuse when available; refresh requests a new scan. Defaults to latest."
  );
  assert.equal(
    scanSite.inputSchema.scanFrom.description,
    "Optional outbound location for a newly queued scan. Omit to use the service default."
  );
  assert.deepEqual(mcpPulseFreshnessSchema.options, ["latest", "refresh"]);
  assert.deepEqual(mcpScanFromSchema.options, ["eu_de", "eu_ie", "california", "gb_london", "au_sydney", "sg_singapore"]);
  assert.equal(scanSite.inputSchema.freshness.parse(undefined), undefined);
  assert.equal(scanSite.inputSchema.scanFrom.parse(undefined), undefined);
});

test("MCP scan inputs accept every API v2 scanner location", () => {
  const scanSite = certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site");
  assert.ok(scanSite);
  for (const scanFrom of ["eu_de", "eu_ie", "california", "gb_london", "au_sydney", "sg_singapore"] as const) {
    assert.equal(scanSite.inputSchema.scanFrom.parse(scanFrom), scanFrom);
  }
});

test("MCP output contracts reuse stable API shapes with bounded MCP metadata", () => {
  assert.equal(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_scan_site")?.outputSchema, mcpScanSiteOutputSchema);
  assert.equal(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_scan")?.outputSchema, apiV2ScanResourceSchema);
  assert.equal(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_list_findings")?.outputSchema, mcpFindingListOutputSchema);
  assert.equal(certScoreMcpToolContracts.find((tool) => tool.name === "certscore_explain_finding")?.outputSchema, apiV2FindingDetailSchema);
  assert.equal(
    certScoreMcpToolContracts.find((tool) => tool.name === "certscore_get_pre_consent_cookies_trackers")?.outputSchema,
    mcpPreConsentCookiesTrackersOutputSchema
  );

  assert.doesNotThrow(() =>
    mcpFindingListOutputSchema.parse({
      type: "certscore_finding_list",
      scanId: "scan_123",
      findings: [],
      ...retrievedMcpGuidance,
      pagination: {
        limit: 50,
        offset: 0,
        returned: 0,
        total: 0,
        truncated: false
      }
    })
  );
  assert.doesNotThrow(() =>
    mcpPreConsentCookiesTrackersOutputSchema.parse({
      type: "certscore_pre_consent_cookies_trackers",
      scanId: "scan_123",
      domain: "example.com",
      summary: {
        rowCount: 0,
        trackerCount: 0,
        cookieCount: 0,
        requestCount: 0,
        totalRowCount: 12,
        truncated: true
      },
      evidenceMetadata: { total: 12, returned: 0, truncated: true },
      ...retrievedMcpGuidance,
      rows: []
    })
  );
  assert.throws(() =>
    apiV2PreConsentCookiesTrackersSchema.parse({
      type: "certscore_pre_consent_cookies_trackers",
      scanId: "scan_123",
      domain: "example.com",
      summary: {
        rowCount: 0,
        trackerCount: 0,
        cookieCount: 0,
        requestCount: 0,
        totalRowCount: 12
      },
      rows: []
    })
  );
});

test("preliminary runtime previews remain bounded, passive, and explicitly non-terminal", () => {
  const preview = {
    type: "certscore_pre_consent_preview" as const,
    resultStage: "preliminary" as const,
    final: false as const,
    sourceLane: "runtime_evidence" as const,
    generatedAt: "2026-08-28T18:00:03.000Z",
    runtimeCoverage: { status: "usable" as const, limitationKeys: [] },
    summary: {
      cookieCount: 1,
      returnedCookieCount: 1,
      trackerCount: 1,
      trackingVendorCount: 1,
      returnedTrackingVendorCount: 1,
      operationalVendorCount: 0,
      returnedOperationalVendorCount: 0,
      thirdPartyRequestCount: 1,
      vendorCount: 1,
    },
    cookies: [{
      name: "_ga",
      domain: "example.com",
      party: "first_party" as const,
      purpose: "analytics" as const,
      essentiality: "non_essential" as const,
      observedAtMs: 1_200,
    }],
    trackers: [{
      vendor: "Google",
      product: "Google Analytics",
      purpose: "analytics" as const,
      confidence: 0.96,
      domains: ["www.google-analytics.com"],
    }],
    operationalVendors: [],
    truncated: { cookies: false, trackers: false, operationalVendors: false },
    mustContinuePolling: true as const,
    observationOnlyDisclaimer: "Preliminary passive observations only; continue polling for the canonical result.",
  };

  assert.deepEqual(apiV2PreConsentRuntimePreviewSchema.parse(preview), preview);
  assert.throws(() => apiV2PreConsentRuntimePreviewSchema.parse({
    ...preview,
    cookies: Array.from({ length: 21 }, () => preview.cookies[0]),
  }));
  assert.throws(() => apiV2PreConsentRuntimePreviewSchema.parse({ ...preview, final: true }));
  assert.throws(() => apiV2PreConsentRuntimePreviewSchema.parse({ ...preview, mustContinuePolling: false }));
});

test("Pulse v1 schemas accept status and auth error envelopes", () => {
  const status = pulseStatusSchema.parse({
    type: "certscore_pulse_status",
    jobId: "pulse_job_123",
    status: "running"
  });
  const error = pulseErrorSchema.parse({
    type: "certscore_pulse_error",
    error: { code: "forbidden", message: "Missing scope." }
  });

  assert.equal(status.status, "running");
  assert.equal(error.error.code, "forbidden");
});

test("Pulse v1 OpenAPI has stable agent-facing operations", () => {
  const document = buildPulseV1OpenApiDocument();

  assert.equal(document.openapi, "3.1.0");
  assert.equal(document.info.version, PULSE_SCHEMA_VERSION);
  assert.equal(document.paths["/api/v1/pulse"].get.operationId, "getPulse");
  assert.equal(document.paths["/api/v1/pulse/status/{jobId}"].get.operationId, "getPulseJobStatus");
  assert.ok(document.components.securitySchemes.bearerAuth);
  assert.ok(document.components.schemas.PulseResponse);
  assert.ok(document.components.schemas.PulseResponse.properties.gpcResponse);
  assert.ok(document.components.schemas.PulseResponse.properties.postAcceptObservation);
  assert.ok(document.components.schemas.PulseResponse.properties.postRefusalObservation);
  assert.ok(document.components.schemas.PulseStatus);
  assert.ok(document.components.schemas.PulseError);
});

test("API v2 accepts EU-Germany, EU-Ireland, and California scan creation with the same resource schema", () => {
  const createRequest = apiV2CreateScanRequestSchema.parse({
    url: "https://example.com",
    scanFrom: "eu_ie",
    metadata: { source: "ci" }
  });
  const californiaCreateRequest = apiV2CreateScanRequestSchema.parse({
    url: "https://example.com",
    scanFrom: "california",
    metadata: { source: "daemon" }
  });
  const euGermanyCreateRequest = apiV2CreateScanRequestSchema.parse({
    url: "https://example.com",
    scanFrom: "eu_de",
    metadata: { source: "regional-api-test" }
  });
  const scan = apiV2ScanResourceSchema.parse({
    type: "certscore_scan",
    scanId: "scan_123",
    domain: "example.com",
    status: "completed",
    score: 88,
    riskLevel: "monitor",
    executionMode: "reused_scan",
    reused: true,
    reusedScanAgeSeconds: 90,
    freshnessDecision: "reused_existing_scan",
    quotaConsumed: false,
    anonymousQuotaLimit: 20,
    anonymousQuotaRemaining: 8,
    anonymousQuotaResetAt: "2026-07-16T00:00:00.000Z",
    recommendedNextTool: "certscore_get_scan_bundle"
  });
  const evidence = apiV2EvidenceSummarySchema.parse({
    basis: "runtime_observation",
    summary: "A public-safe request summary was retained.",
    exampleCount: 1,
    examplesShown: 1,
    projectionWarnings: ["canonical_endpoint_vendor_replaced_raw_vendor"],
    examples: [
      {
        type: "request",
        vendor: "Canonical Analytics",
        urlHost: "analytics.example.test",
        phase: "before_consent",
        requestUrl: "https://analytics.example.test/collect?redacted=1",
        rawObservedVendor: "Borrowed Label",
        rawObservedVendorCategory: "advertising",
        resolvedEndpointVendor: "Canonical Analytics",
        resolvedEndpointVendorCategory: "analytics",
        vendorAttributionBasis: "canonical_endpoint",
        initiatorHost: "www.example.com",
        redirectChain: ["https://analytics.example.test/start?redacted=1"],
        projectionWarnings: ["canonical_endpoint_vendor_replaced_raw_vendor"]
      }
    ]
  });
  const findingList = apiV2FindingListSchema.parse({
    type: "certscore_finding_list",
    scanId: "scan_123",
    findings: [
      {
        type: "certscore_finding",
        id: "pre_consent_tracking_detected",
        scanId: "scan_123",
        label: "Tracking started before consent",
        criticality: "critical",
        confidence: "strong",
        plainEnglish: "Runtime evidence showed non-essential tracking before a consent choice.",
        evidence
      }
    ]
  });

  assert.equal(createRequest.url, "https://example.com");
  assert.equal(createRequest.scanFrom, "eu_ie");
  assert.equal(euGermanyCreateRequest.scanFrom, "eu_de");
  assert.equal(californiaCreateRequest.scanFrom, "california");
  assert.equal(scan.score, 88);
  assert.equal(scan.reused, true);
  assert.equal(scan.anonymousQuotaRemaining, 8);
  assert.equal(scan.recommendedNextTool, "certscore_get_scan_bundle");
  assert.equal(findingList.findings[0]?.evidence.examples?.[0]?.urlHost, "analytics.example.test");
  assert.equal(findingList.findings[0]?.evidence.examples?.[0]?.resolvedEndpointVendor, "Canonical Analytics");
  assert.deepEqual(findingList.findings[0]?.evidence.projectionWarnings, ["canonical_endpoint_vendor_replaced_raw_vendor"]);
});

test("posture score contract preserves two independently covered scores", () => {
  const value = { contractVersion: "certscore.posture-scores.v1", gdprEprivacy: {
    posture: "gdpr_eprivacy", score: 82, policyVersion: "gdpr-eprivacy-posture.v20", coverage: "scored", scope: "starting_page" },
    ccpaCpra: { posture: "ccpa_cpra", score: null, policyVersion: "california-regulatory-posture.v1", coverage: "limited", scope: "starting_page" } };
  assert.deepEqual(apiV2PostureScoresSchema.parse(value), value);
  assert.equal(apiV2PostureScoresSchema.safeParse({ ...value, ccpaCpra: { ...value.ccpaCpra, score: 101 } }).success, false);
  assert.equal(apiV2PostureScoresSchema.safeParse({ ...value, ccpaCpra: { ...value.ccpaCpra, posture: "gdpr_eprivacy" } }).success, false);
});

test("API v2 draft evidence summaries reject raw unbounded fields", () => {
  assert.throws(() =>
    apiV2EvidenceSummarySchema.parse({
      basis: "runtime_observation",
      summary: "Bad raw evidence payload.",
      exampleCount: 1,
      examplesShown: 1,
      rawRequestBody: "not public safe"
    })
  );
  assert.throws(() =>
    apiV2EvidenceSummarySchema.parse({
      basis: "runtime_observation",
      summary: "Too many examples.",
      exampleCount: 6,
      examplesShown: 6,
      examples: [
        { type: "request" },
        { type: "request" },
        { type: "request" },
        { type: "request" },
        { type: "request" },
        { type: "request" }
      ]
    })
  );
  assert.throws(() =>
    apiV2EvidenceSummarySchema.parse({
      basis: "runtime_observation",
      summary: "Raw body on example should fail strict parsing.",
      exampleCount: 1,
      examplesShown: 1,
      examples: [{ type: "request", rawRequestBody: "not public safe" }]
    })
  );
});

test("API v2 draft OpenAPI locks resource path and operation names", () => {
  const document = buildCertScoreApiV2OpenApiDocument();
  const serialized = JSON.stringify(document);
  const operations: string[] = [];
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object") {
      return;
    }
    if ("operationId" in value && typeof value.operationId === "string") {
      operations.push(value.operationId);
    }
    for (const child of Object.values(value)) {
      walk(child);
    }
  };
  walk(document.paths);

  assert.equal(document.info.version, "0.1.15");
  assert.equal(document.components.schemas.Scan.properties.postureScores.$ref, "#/components/schemas/PostureScores");
  assert.equal(document.components.schemas.ScanJob.properties.postureScores.$ref, "#/components/schemas/PostureScores");
  assert.equal(document.paths["/api/v2/scans/{scanId}/report-evidence"].get.operationId, "getReportEvidencePage");
  assert.equal(document.components.schemas.ReportEvidencePage.properties.workpaper.const, "tracking");
  assert.deepEqual(document.components.schemas.ReportEvidencePage.properties.reviewFocus.enum, ["gdpr_eprivacy", "ccpa_cpra"]);
  assert.ok(document.paths["/api/v2/scans/{scanId}/report-evidence"].get.parameters.some(parameter => parameter.name === "reviewFocus"));
  assert.ok(document.components.schemas.ReportEvidencePage.properties.download.properties.csvUrl);
  assert.ok(document.paths["/api/v2/keys/request"]);
  assert.ok(document.paths["/api/v2/auth/check"]);
  assert.ok(document.paths["/api/v2/scans"]);
  assert.deepEqual(
    document.components.schemas.CreateScanRequest.properties.scanFrom.enum,
    ["eu_de", "eu_ie", "california", "gb_london", "au_sydney", "sg_singapore"]
  );
  assert.equal(
    document.components.schemas.Scan.properties.gpcResponse.$ref,
    "#/components/schemas/GpcResponse",
  );
  assert.deepEqual(
    document.components.schemas.GpcResponse.properties.status.enum,
    ["responsive", "no_observable_response", "indeterminate"],
  );
  assert.deepEqual(
    document.components.schemas.GpcResponse.properties.comparison.properties.enabledProof.properties.secGpcHeaderValue.enum,
    ["1", null],
  );
  const gpc = document.components.schemas.GpcResponse;
  assert.equal(gpc.properties.activityComparison.properties.scoreEffect.const, "none");
  assert.deepEqual(gpc.properties.activityComparison.properties.durationMs, {type:"integer",minimum:1,maximum:15000});
  assert.equal(gpc.properties.activityComparison.properties.activity.properties.analyticsReplay.properties.gpcRequests.maximum, 5000);
  assert.equal(gpc.required.includes("activityComparison"), false);
  assert.deepEqual(gpc.properties.contractVersion.enum, ["certscore.gpc-response-assessment.v1", "certscore.gpc-response-assessment.v2", "certscore.gpc-response-assessment.v3"]);
  assert.deepEqual(gpc.properties.comparison.properties.delivery.properties.status.enum, ["verified", "limited", "unavailable"]);
  assert.deepEqual(gpc.properties.comparison.properties.coverage.properties.status.enum, ["complete", "limited", "unavailable"]);
  assert.ok(gpc.properties.comparison.properties.deltas.properties.webStorage);
  assert.ok(gpc.properties.comparison.properties.deltas.properties.advertisingOrMarketingActivity.properties.sharedCount);
  assert.equal(gpc.properties.comparison.properties.deltas.properties.trackers.properties.shared.maxItems, 100);
  assert.equal(
    document.components.schemas.Scan.properties.postAcceptObservation.$ref,
    "#/components/schemas/PostAcceptObservation",
  );
  assert.deepEqual(
    document.components.schemas.PostAcceptObservation.properties.termination.properties.kind.enum,
    ["evidence_satisfied", "window_elapsed", "unavailable"],
  );
  assert.equal(
    document.components.schemas.Scan.properties.postRefusalObservation.$ref,
    "#/components/schemas/PostRefusalObservation",
  );
  assert.deepEqual(
    document.components.schemas.PostRefusalObservation.properties.termination.properties.kind.enum,
    ["evidence_satisfied", "window_elapsed", "unavailable"],
  );
  assert.equal(
    document.components.schemas.ScanJob.properties.preConsentPreview.$ref,
    "#/components/schemas/PreConsentRuntimePreview",
  );
  assert.equal(document.components.schemas.PreConsentRuntimePreview.properties.cookies.maxItems, 20);
  assert.equal(document.components.schemas.PreConsentRuntimePreview.properties.trackers.maxItems, 20);
  assert.equal(document.components.schemas.PreConsentRuntimePreview.properties.mustContinuePolling.const, true);
  assert.ok(document.paths["/api/v2/scans/{scanId}/findings/{findingId}"]);
  assert.ok(document.paths["/api/v2/domains/{domain}/latest"]);
  assert.ok(document.paths["/api/v2/scans/{scanId}/pulse"]);
  const documentDownload = document.paths["/api/v2/scans/{scanId}/report-document"].get;
  assert.equal(documentDownload.responses["200"].content["application/pdf"].schema.format, "binary");
  assert.equal(documentDownload.responses["200"].content["application/vnd.openxmlformats-officedocument.wordprocessingml.document"].schema.format, "binary");
  assert.deepEqual(operations.sort(), [
    "checkIntegrationCredential",
    "createScan",
    "downloadReportDocument",
    "getApiV2Health",
    "getLatestDomainPreConsentCookiesTrackers",
    "getLatestDomainScan",
    "getReportEvidencePage",
    "getRetainedFormSnapshot",
    "getScan",
    "getScanDiagnostics",
    "getScanFinding",
    "getScanPreConsentCookiesTrackers",
    "getScanPulse",
    "getScanStatus",
    "listScanFindings",
    "requestReadOnlyApiKey"
  ]);
  assert.match(document.info.description, /automated public-web observations for human and agentic review/i);
  assert.match(document.info.description, /not legal advice, certification, or a compliance determination/i);
  assert.equal(document.paths["/api/v2/scans"].post.responses["202"].headers["Retry-After"].description, "Recommended retry or polling delay in seconds.");
  assert.ok(document.paths["/api/v2/scans"].post.responses["200"].content["application/json"].examples.completed);
  assert.ok(document.paths["/api/v2/scans"].post.responses["202"].content["application/json"].examples.pending);
  assert.ok(document.paths["/api/v2/scans/{scanId}"].get.responses["200"].content["application/json"].examples.completed);
  assert.ok(document.paths["/api/v2/scans/{scanId}/status"].get.responses["200"].content["application/json"].examples.running);
  assert.ok(document.paths["/api/v2/scans/{scanId}/findings"].get.responses["200"].content["application/json"].examples.findings);
  assert.ok(document.paths["/api/v2/scans/{scanId}/findings/{findingId}"].get.responses["200"].content["application/json"].examples.finding);
  assert.ok(document.paths["/api/v2/domains/{domain}/latest"].get.responses["200"].content["application/json"].examples.latest);
  assert.ok(document.paths["/api/v2/scans/{scanId}/pulse"].get.responses["200"].content["application/json"].examples.pulse);
  assert.ok(document.paths["/api/v2/health"].get.responses["200"].content["application/json"].examples.ok);
  assert.match(serialized, /rawObservedVendor/);
  assert.match(serialized, /projectionWarnings/);
  assert.equal(document.paths["/api/v2/scans"].post.responses["429"].headers["Retry-After"].description, "Recommended retry or polling delay in seconds.");
  assert.ok(document.paths["/api/v2/scans"].post.responses["500"].content["application/json"].examples.internalError);
  assert.doesNotMatch(serialized, /raw DOM|raw request body|stack trace|DATABASE_URL|AUTH_SECRET|internal-only/i);
});

test("Pulse summary validates canonical posture scores and preserves legacy summaries", () => {
  const postureScores = { contractVersion: "certscore.posture-scores.v1",
    gdprEprivacy: { posture: "gdpr_eprivacy", score: 88, policyVersion: "eu-fixture", coverage: "scored", scope: "starting_page" },
    ccpaCpra: { posture: "ccpa_cpra", score: 93, policyVersion: "ca-fixture", coverage: "limited", scope: "starting_page" } };
  const response = { type: "certscore_pulse_summary", summary: { score: 88, postureScores } };
  assert.equal(pulseResponseSchema.safeParse(response).success, true);
  assert.equal(pulseResponseSchema.safeParse({ ...response, summary: { score: 88 } }).success, true);
  for (const score of [101, -1, "93"]) {
    assert.equal(pulseResponseSchema.safeParse({ ...response, summary: { postureScores: { ...postureScores, ccpaCpra: { ...postureScores.ccpaCpra, score } } } }).success, false);
  }
  for (const document of [buildPulseV1OpenApiDocument(), buildPulseChatGptOpenApiDocument()]) {
    assert.match(JSON.stringify(document), /"postureScores"/);
  }
});
