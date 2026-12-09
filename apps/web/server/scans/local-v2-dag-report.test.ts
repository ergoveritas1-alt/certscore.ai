import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import test, { before } from "node:test";
import { CALIFORNIA_TRANSPORT_FINDING_ID, consentControlAssessmentSchema, policySurfaceObservationSchema, transportSecurityObservationSchema,
  type CanonicalEvidenceBundle } from "@certscore/contracts";
import { CANONICAL_VENDOR_RESOLVER_VERSION } from "@certscore/vendor-resolver";
import { SCAN_NO_GO_REASON_CODES, SCAN_NO_GO_REASON_PRESENTATIONS } from "@website-signal-risk-scanner/shared";
import { deriveGdprEprivacyCoverageChecklist } from "../../lib/scans/gdpr-eprivacy-coverage-checklist";
import { deriveGdprEprivacyCoveragePolicyOutcomes } from "../../lib/scans/gdpr-eprivacy-coverage-policy";
import { buildNormalizedConcerns } from "../../lib/scans/normalized-concerns";
import { buildIframeInventoryRows, classifyInventoryEvidence } from "../../lib/scans/runtime-inventory-projection";
import { buildCanonicalGdprEprivacyShadowProjection, buildPulseProjection } from "../../lib/pulse/projection";
import { buildScanReportUnifiedFindingsForScan } from "../../lib/scans/scan-report-unified-findings";
import { LOCAL_V2_DAG_SCAN_PROCESSOR } from "./local-v2-dag-scan-config";
import type { ScanDetailResponse } from "./get-scan-by-id";

const require = createRequire(import.meta.url);
before(async () => {
  await mkdir(path.join(process.cwd(), "artifacts/local-v2-dag-scans"), { recursive: true });
});
const serverOnlyPath = require.resolve("server-only");
(require.cache as Record<string, unknown>)[serverOnlyPath] = {
  exports: {},
  filename: serverOnlyPath,
  id: serverOnlyPath,
  isPreloading: false,
  loaded: true,
  path: serverOnlyPath,
  paths: []
};

test("embedded timeline excludes font delivery and preserves canonical Facebook attribution", async () => {
  const { summarizeEmbeddedContentEvidence } = await import("./local-v2-dag-report");
  const { buildExecutiveTimelineEvents } = await import("../../components/scans/shared-scan-detail-view");
  const requests = [
    { url: "https://fonts.googleapis.com/css?family=Lato", hostname: "fonts.googleapis.com", timestampMs: 4093, thirdParty: true, resourceType: "stylesheet" },
    { url: "https://fonts.gstatic.com/s/lato/font.woff2", hostname: "fonts.gstatic.com", timestampMs: 4500, thirdParty: true, resourceType: "font" },
    { url: "https://www.facebook.com/plugins/page.php", hostname: "www.facebook.com", timestampMs: 9331, thirdParty: true, resourceType: "document" },
  ] as CanonicalEvidenceBundle["networkEvents"];
  const summary = summarizeEmbeddedContentEvidence([], requests);
  assert.equal(summary.observations.length, 1);
  assert.equal(summary.observations[0]?.vendorName, "Facebook");
  assert.equal(summary.observations[0]?.timestampMs, 9331);
  const events = buildExecutiveTimelineEvents({ hybridRuntimeEvidence: { embeddedContentSummary: summary } }, [
    { id: "embedded_content_pre_consent", status: "gap_observed" },
  ]);
  const embed = events.find(event => event.label === "Embedded content");
  assert.equal(embed?.atMs, 9331);
  assert.equal(embed?.vendorLabel, "Facebook");
  const both = buildExecutiveTimelineEvents({ hybridRuntimeEvidence: { embeddedContentSummary: {
    ...summary, observations: [{ evidenceType: "network_request", vendorName: "Google", timestampMs: 9330 }, ...summary.observations],
  } } });
  assert.deepEqual(both.filter(event => event.label === "Embedded content").map(event => [event.atMs, event.vendorLabel]), [[9330, "Google"], [9331, "Facebook"]]);
  assert.equal(summarizeEmbeddedContentEvidence([], requests.slice(0, 2)).embeddedContentObserved, false);
});

function completeUnknownGdprTransparencyTopicCoverageDiagnostics() {
  return [
    "controller_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "dpo_contact",
    "supervisory_authority",
    "automated_decision_making_or_profiling",
  ].map((topic) => ({
    contractVersion: "gdpr_transparency_topic_coverage_diagnostic.v1" as const,
    topic,
    evaluationState: "unknown" as const,
    coverageState: "complete" as const,
    reasonCodes: ["row_specific_disclosure_not_confirmed"],
  }));
}

async function loadLocalV2DagReport() {
  const report = await import("./local-v2-dag-report");
  return {
    ...report,
    summarizePolicySurfaces(
      surfaces: Parameters<typeof report.summarizePolicySurfaces>[0],
      rootDomain: Parameters<typeof report.summarizePolicySurfaces>[1],
      options: Parameters<typeof report.summarizePolicySurfaces>[2] = {},
    ) {
      const artifacts = new Map<string, Record<string, unknown>>();
      const canonicalSurfaces = surfaces.map((row, index) => {
        const existingPolicyTextRef = row.surface.artifactRefs?.find((ref) =>
          /policy_surface_text/i.test(`${ref.artifactId} ${ref.label ?? ""} ${ref.path ?? ""}`)
        );
        let retainedText = "";
        if (existingPolicyTextRef?.path) {
          try {
            if (statSync(existingPolicyTextRef.path).isFile()) {
              retainedText = readFileSync(existingPolicyTextRef.path, "utf8");
            }
          } catch {
            // Missing artifact references intentionally remain unavailable.
          }
        } else {
          retainedText = row.surface.textExcerpt ?? "";
        }
        if (!retainedText) {
          return row;
        }
        const artifactId = existingPolicyTextRef?.artifactId ?? `policy_surface_text_test_${index}`;
        const fileName = existingPolicyTextRef?.path
          ? path.basename(existingPolicyTextRef.path)
          : `${artifactId}.txt`;
        artifacts.set(artifactId, {
          artifactId,
          fileName,
          text: retainedText,
          sha256: createHash("sha256").update(retainedText).digest("hex"),
          sizeBytes: Buffer.byteLength(retainedText),
          uri: `s3://test-policy-artifacts/${fileName}`,
          verificationStatus: "verified",
        });
        return {
          ...row,
          surface: {
            ...row.surface,
            artifactRefs: existingPolicyTextRef
              ? row.surface.artifactRefs
              : [{
                  artifactId,
                  artifactType: "other" as const,
                  path: `/tmp/${fileName}`,
                  label: "privacy_policy normalized policy_surface_text",
                  redactionStatus: "redacted" as const,
                  relatedEventIds: [],
                  sensitivity: "redacted" as const,
                }],
            contentCoverage: row.surface.contentCoverage ?? {
              status: "complete" as const,
              sourceTextChars: retainedText.length,
              extractedSectionCount: 1,
              retainedSectionCount: 1,
              retainedTableRowCount: 0,
              limitationKeys: [],
            },
            documentTextCoverage: row.surface.documentTextCoverage ?? {
              status: "complete" as const,
              sourceTextChars: retainedText.length,
              retainedTextChars: retainedText.length,
              limitationKeys: [],
            },
            documentEvaluationState: row.surface.documentEvaluationState ?? "usable" as const,
            documentFetchState: row.surface.documentFetchState ?? "fetched" as const,
            documentFormat: row.surface.documentFormat ?? "text" as const,
            targetRelationship: row.surface.targetRelationship ?? "target_controller" as const,
          },
        };
      });
      return report.summarizePolicySurfaces(canonicalSurfaces, rootDomain, {
        ...options,
        policyTextEvidenceContext: {
          artifactsById: artifacts,
          generatedAt: "2026-07-31T12:00:00.000Z",
          scanId: "test-policy-summary",
          sourceBundle: {
            schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
            sha256: "a".repeat(64),
            sizeBytes: 1,
            uri: "s3://test-policy-artifacts/CanonicalEvidenceBundle.json",
            verificationStatus: "verified",
          },
        },
      } as never);
    },
  };
}

test("relative policy links retain their observed provider origin and cannot inherit target ownership", async () => {
  const {dedupePolicySurfaces, summarizePolicySurfaces} = await loadLocalV2DagReport();
  const observations = [
    {observationId: "vendor", surfaceType: "privacy_policy", url: "https://vendor.test/privacy", normalizedUrl: "https://vendor.test/privacy", status: "fetched", confidence: 0.98, linkObservationState: "observed", targetRelationship: "service_provider"},
    {observationId: "translation", parentObservationId: "vendor", parentSurfaceUrl: "https://vendor.test/privacy", linkSourcePageUrl: "https://vendor.test/privacy", traversalDepth: 1,
      surfaceType: "privacy_policy", url: "/fr/privacy", status: "observed", confidence: 0.98, linkObservationState: "observed", linkText: "Français", boundedTextExcerptIds: ["provider-link"]},
  ] as CanonicalEvidenceBundle["policySurfaceObservations"];
  const rows = dedupePolicySurfaces(observations, "https://target.test/");
  assert.equal(rows.find(row => row.surface.observationId === "translation")?.pageUrl, "https://vendor.test/fr/privacy");
  const summary = summarizePolicySurfaces(rows, "target.test", {discoveredPolicySurfaces: observations, privacyPolicyObserved: true});
  assert.equal(summary.privacyNoticeAvailabilityObserved, false);
  assert.deepEqual(summary.discoveredPrivacyPolicyUrls, []);
});

test("owned short-policy positive topics survive without authorizing missing-disclosure conclusions", async () => {
  const {dedupePolicySurfaces, summarizePolicySurfaces} = await loadLocalV2DagReport();
  const text = "Privacy policy. We use your personal information to answer support enquiries and provide requested services. ".repeat(12);
  const signal = {disclosureType: "processing_purposes", status: "observed", evidenceText: "We use your personal information to answer support enquiries and provide requested services.", confidence: 0.95, source: "deterministic"};
  const surface = {observationId: "short-policy", surfaceType: "privacy_policy", url: "https://example.test/privacy", normalizedUrl: "https://example.test/privacy", status: "fetched", confidence: 0.98,
    targetRelationship: "target_controller", documentRole: "policy_document", documentEvaluationState: "usable", textExcerpt: text, article13DisclosureSignals: [signal],
    governingPolicyBodyAssessment: {contractVersion: "governing_policy_body_assessment.v1", state: "insufficient", documentTextChars: text.length, canonicalContextTermCount: 3,
      evidenceBoundObservedTopicCount: 1, substantiveDisclosureSignalCount: 1, reasonCodes: ["policy_text_below_substantive_minimum", "evidence_bound_policy_topic_retained"]}} as CanonicalEvidenceBundle["policySurfaceObservations"][number];
  const summary = summarizePolicySurfaces(dedupePolicySurfaces([surface], "https://example.test/"), "example.test");
  assert.equal(summary.privacyPolicyPresent, true);
  assert.ok(summary.article13DisclosureTypesObserved.includes("processing_purposes"));
  assert.ok(summary.article13CoverageAssessments.every(row => row.status !== "not_observed_with_sufficient_coverage"));
});

test("fingerprinting projection requires retained API access plus a pre-consent device-data transmission", async () => {
  const { summarizeFingerprintingEvidence } = await loadLocalV2DagReport();
  const bundle = {
    networkEvents: [{
      consentStateAtTime: "pre_consent",
      eventId: "fingerprint_request_1",
      eventType: "network_request",
      evidenceRefs: [],
      hostname: "example.test",
      requestUrl: "https://example.test/runtime/fingerprint-collect.svg?canvas_hash=secret&webgl_renderer=secret&plugin_count=3",
      sourceScanner: "pre_consent_runtime",
      thirdParty: false,
      timestampMs: 900,
      url: "https://example.test/runtime/fingerprint-collect.svg?canvas_hash=secret&webgl_renderer=secret&plugin_count=3"
    }],
    runtimeTimeline: [
      ["canvas", "HTMLCanvasElement.toDataURL"],
      ["webgl", "WebGLRenderingContext.getParameter"],
      ["high_entropy_client_hints", "NavigatorUAData.getHighEntropyValues"]
    ].map(([excerpt, label], index) => ({
      consentStateAtTime: "pre_consent",
      eventId: `browser_api_${index}`,
      eventType: "browser_api_access",
      evidenceRefs: [{
        eventType: "browser_api_access",
        excerpt,
        label: `Browser API access: ${label}`,
        refId: `browser_api_${index}`
      }],
      hostname: "example.test",
      sourceScanner: "pre_consent_runtime",
      timestampMs: 500 + index,
      url: "https://example.test/"
    }))
  } as unknown as CanonicalEvidenceBundle;

  const summary = summarizeFingerprintingEvidence(bundle);
  assert.equal(summary.coordinatedSignalClusterObserved, true);
  assert.equal(summary.entropyTransmissionObserved, true);
  assert.equal(summary.strongCorroboratorObserved, true);
  assert.equal(summary.fingerprintingObserved, true);
  assert.equal(summary.deviceDataLikeRequestCount, 1);
  assert.equal(summary.deviceDataLikeRequests[0]?.requestShape?.includes("secret"), false);
  assert.equal(
    summary.deviceDataLikeRequests[0]?.requestShape,
    "https://example.test/runtime/fingerprint-collect.svg?canvas_hash&plugin_count&webgl_renderer"
  );
});

test("CollectionSurfaceAssessment v1 preserves verified provenance and fails closed on document drift", async () => {
  const { deriveCollectionSurfaceAssessment } = await loadLocalV2DagReport();
  const inventory: NonNullable<CanonicalEvidenceBundle["collectionSurfaceInventory"]> = {
    contractVersion: "certscore.collection-surface-inventory.v1",
    inventoryId: "inventory-1",
    sourceLane: "runtime_evidence",
    sourceScanner: "pre_consent_runtime",
    scenario: "fresh_pre_consent",
    observedAtMs: 100,
    consentStateAtTime: "pre_consent",
    pageUrl: "https://example.com/contact?ignored=1",
    coverage: {
      status: "complete",
      documentScope: "main_document",
      interactionMode: "none",
      candidateFormCount: 1,
      retainedFormCount: 1,
      candidateFieldCount: 1,
      retainedFieldCount: 1,
      inspectedFormCandidateCount: 1,
      inspectedFieldCandidateCount: 1,
      candidateScanTruncated: false,
      retentionTruncated: false,
      reasonCodes: [],
    },
    forms: [{
      formRef: "form-0",
      structure: "native_form",
      surfaceType: "contact",
      title: "Contact",
      pageUrl: "https://example.com/contact",
      method: "post",
      actionRelationship: "self",
      candidateFieldCount: 1,
      retainedFieldCount: 1,
      fieldsTruncated: false,
      fields: [{
        fieldRef: "field-0",
        elementType: "input",
        inputType: "email",
        semanticCategory: "email",
        label: "Email",
        required: true,
        disabled: false,
        readOnly: false,
        evidenceRefs: [],
        confidence: 0.9,
        directVsInferred: "direct",
      }],
      evidenceRefs: [],
      confidence: 0.9,
      directVsInferred: "direct",
    }],
    evidenceRefs: [],
    confidence: 0.9,
    directVsInferred: "direct",
  };
  const bundle = {
    collectionSurfaceInventory: inventory,
    scanId: "scan-1",
    scanLaneRuns: [{ laneId: "runtime_evidence", executionOutcome: "completed", accessOutcome: "representative_page" }],
  } as unknown as CanonicalEvidenceBundle;
  const observed = deriveCollectionSurfaceAssessment({
    bundle,
    canonicalDocumentUrl: "https://example.com/contact",
    scanId: "scan-1",
    assessedAt: "2026-08-24T12:00:00.000Z",
  });
  assert.equal(observed.assessmentStatus, "observed");
  assert.match(observed.sourceHash ?? "", /^[a-f0-9]{64}$/);
  assert.equal(observed.sourceLane, "runtime_evidence");
  assert.equal(observed.forms.length, 1);

  for (const accessOutcome of ["bot_challenge", "access_denied", "navigation_failed"]) {
    const unavailable = deriveCollectionSurfaceAssessment({ bundle: { ...bundle, scanLaneRuns: [{laneId: "runtime_evidence", executionOutcome: "completed", accessOutcome}] } as unknown as CanonicalEvidenceBundle,
      canonicalDocumentUrl: "https://example.com/contact", scanId: "scan-1" });
    assert.equal(unavailable.assessmentStatus, "not_testable");
    assert.deepEqual(unavailable.forms, []);
    assert.ok(unavailable.limitationKeys.includes("collection_surface_representative_access_unavailable"));
  }

  for (const reason of ["document_still_loading", "document_settle_incomplete"]) {
    const incompleteInventory = { ...inventory, forms: [], coverage: { ...inventory.coverage, status: "limited" as const, candidateFormCount: 0, retainedFormCount: 0, candidateFieldCount: 0, retainedFieldCount: 0, inspectedFormCandidateCount: 0, inspectedFieldCandidateCount: 0, reasonCodes: [reason] } };
    const incomplete = deriveCollectionSurfaceAssessment({ bundle: { ...bundle, collectionSurfaceInventory: incompleteInventory }, canonicalDocumentUrl: "https://example.com/contact", scanId: "scan-1" });
    assert.equal(incomplete.assessmentStatus, "limited", "unfinished empty inventory never becomes verified no-forms evidence");
    assert.deepEqual(incomplete.limitationKeys, [reason]);
    assert.deepEqual(incomplete.coverage, incompleteInventory.coverage);
    assert.match(incomplete.sourceHash ?? "", /^[a-f0-9]{64}$/);
    assert.notEqual(incomplete.sourceHash, observed.sourceHash);
  }

  const drifted = deriveCollectionSurfaceAssessment({
    bundle,
    canonicalDocumentUrl: "https://example.com/checkout",
    scanId: "scan-1",
    assessedAt: "2026-08-24T12:00:00.000Z",
  });
  assert.equal(drifted.assessmentStatus, "not_testable");
  assert.deepEqual(drifted.forms, []);
  assert.ok(drifted.limitationKeys.includes("collection_surface_document_mismatch"));

  const wrongScan = deriveCollectionSurfaceAssessment({
    bundle,
    canonicalDocumentUrl: "https://example.com/contact",
    scanId: "scan-2",
    assessedAt: "2026-08-24T12:00:00.000Z",
  });
  assert.equal(wrongScan.assessmentStatus, "not_testable");
  assert.ok(wrongScan.limitationKeys.includes("collection_surface_scan_identity_mismatch"));

  const unavailableFromLegacyBundle = deriveCollectionSurfaceAssessment({
    bundle: { scanId: "scan-1" } as unknown as CanonicalEvidenceBundle,
    canonicalDocumentUrl: "https://example.com/contact",
    scanId: "scan-1",
    assessedAt: "2026-08-24T12:00:00.000Z",
  });
  assert.equal(unavailableFromLegacyBundle.assessmentStatus, "not_testable");
  assert.ok(unavailableFromLegacyBundle.limitationKeys.includes("collection_surface_inventory_unavailable"));
});

test("policy/runtime projection persists a linked typed contradiction triplet", async () => {
  const { buildPolicyRuntimeComparisonProjection } = await loadLocalV2DagReport();
  const projection = buildPolicyRuntimeComparisonProjection({
    privacyPolicyUrls: ["https://example.test/privacy.html"],
    retainedPrivacyPolicyTextExcerpt:
      "This policy says optional analytics is consent-based and controlled by consent."
  }, [{
    confidence: 0.95,
    essentiality: "non_essential",
    hostname: "www.google-analytics.com",
    requestUrl: "https://www.google-analytics.com/g/collect?v=2",
    runtimePhase: "pre_consent",
    sourceArtifactRef: "network_request:ga",
    timestampMs: 700,
    vendor: "Google Analytics"
  }]);

  assert.equal(projection.policyClaimCandidates.length, 1);
  assert.equal(projection.runtimeBehaviorArtifacts.length, 1);
  assert.equal(projection.policyRuntimeBridgeCandidates.length, 1);
  assert.equal(projection.policyRuntimeBridgeCandidates[0]?.supportsPromotionCandidate, true);
  assert.equal(
    projection.policyRuntimeBridgeCandidates[0]?.policyAnchorRef,
    projection.policyClaimCandidates[0]?.id
  );
  assert.equal(
    projection.policyRuntimeBridgeCandidates[0]?.runtimeAnchorRef,
    projection.runtimeBehaviorArtifacts[0]?.id
  );

  const runtimeArtifacts = {
    policyRuntimeContradictionAssessment: projection.contradictionAssessment,
    policyClaimCandidates: projection.policyClaimCandidates,
    policyRuntimeBridgeCandidates: projection.policyRuntimeBridgeCandidates,
    runtimeBehaviorArtifacts: projection.runtimeBehaviorArtifacts
  };
  const concerns = buildNormalizedConcerns({
    reviewFindingCandidates: [],
    runtimeArtifacts,
    validationFindings: []
  });
  const contradictionConcern = concerns.find((concern) =>
    concern.suggestedUnifiedFindingId === "policy_behavior_conflict"
  );
  assert.ok(contradictionConcern);
  assert.equal(contradictionConcern.promotionEligibility, "eligible");

  const baselineRecord = makeScanRecord();
  const findings = buildScanReportUnifiedFindingsForScan(makeScanRecord({
    runtimeArtifacts,
    snapshot: {
      ...baselineRecord.snapshot,
      policy_behavior_conflict_detected: true
    }
  }));
  const policyBehaviorConflict = findings.find((finding) => finding.unifiedFindingId === "policy_behavior_conflict");
  assert.ok(policyBehaviorConflict);
  assert.equal(policyBehaviorConflict.presentationDecision.status, "surface");
});

test("policy/runtime projection accepts an equivalent classified collection endpoint", async () => {
  const { buildPolicyRuntimeComparisonProjection } = await loadLocalV2DagReport();
  const projection = buildPolicyRuntimeComparisonProjection({
    privacyPolicyUrls: ["https://example.test/privacy.html"],
    retainedPrivacyPolicyTextExcerpt:
      "This policy says optional analytics is consent-based and controlled by consent."
  }, [{
    classification: "tracker_beacon",
    collectionEndpointObserved: true,
    confidence: 0.95,
    essentiality: "unknown",
    hostname: "www.google-analytics.com",
    requestUrl: "https://www.google-analytics.com/g/collect?v=2",
    runtimePhase: "pre_consent",
    timestampMs: 700,
    vendor: "Google Analytics"
  }]);

  assert.ok(projection.contradictionAssessment);
  assert.equal(projection.runtimeBehaviorArtifacts.length, 1);
});

test("retained request relationships keep Amazon cross-site and same-entity dimensions separate", async () => {
  const { retainedRequestRelationships } = await loadLocalV2DagReport();

  assert.deepEqual(
    retainedRequestRelationships("aax-eu.amazon-adsystem.com", "amazon.de"),
    {
      entityRelationship: "same_entity",
      relationshipBasis: "canonical_entity_registry",
      siteRelationship: "cross_site",
    }
  );
});

test("remote report artifacts start geometry as soon as the manifest resolves", async () => {
  const { localV2DagReportPerformanceTestHelpers } = await loadLocalV2DagReport();
  const events: string[] = [];
  let resolveBundle: ((value: CanonicalEvidenceBundle) => void) | undefined;
  let resolveGeometry: ((value: Record<string, unknown>) => void) | undefined;

  const resultPromise = localV2DagReportPerformanceTestHelpers.loadLocalV2DagRemoteArtifacts({
    readBundle: () => {
      events.push("bundle:start");
      return new Promise<CanonicalEvidenceBundle>((resolve) => {
        resolveBundle = resolve;
      });
    },
    readGeometry: async () => {
      events.push("geometry:start");
      return new Promise<Record<string, unknown>>((resolve) => {
        resolveGeometry = resolve;
      });
    },
    readManifest: async () => {
      events.push("manifest:start");
      return { auxiliaryArtifacts: [] };
    }
  });

  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ["bundle:start", "manifest:start", "geometry:start"]);

  resolveGeometry?.({ retainedControlCount: 1 });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(events.includes("geometry:start"), true);

  const bundle = {
    schemaVersion: "certscore.v2.canonical-evidence-bundle.v1"
  } as CanonicalEvidenceBundle;
  resolveBundle?.(bundle);

  assert.deepEqual(await resultPromise, {
    bundle,
    consentControlGeometryEvidence: { retainedControlCount: 1 },
    manifest: { auxiliaryArtifacts: [] }
  });
});

test("verified policy text starts when bundle and manifest are ready without waiting for geometry", async () => {
  const { localV2DagReportPerformanceTestHelpers } = await loadLocalV2DagReport();
  const events: string[] = [];
  let resolveBundle: ((value: CanonicalEvidenceBundle) => void) | undefined;
  let resolveGeometry: ((value: Record<string, unknown>) => void) | undefined;

  const resultPromise = localV2DagReportPerformanceTestHelpers.loadLocalV2DagRemoteArtifacts({
    readBundle: () => new Promise<CanonicalEvidenceBundle>((resolve) => {
      resolveBundle = resolve;
    }),
    readGeometry: () => new Promise<Record<string, unknown>>((resolve) => {
      events.push("geometry:start");
      resolveGeometry = resolve;
    }),
    readManifest: async () => ({ auxiliaryArtifacts: [] }),
    readPolicyTextArtifacts: async () => {
      events.push("policy:start");
      return new Map();
    }
  });

  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ["geometry:start"]);
  const bundle = { schemaVersion: "certscore.v2.canonical-evidence-bundle.v1" } as CanonicalEvidenceBundle;
  resolveBundle?.(bundle);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ["geometry:start", "policy:start"]);

  resolveGeometry?.({ retainedControlCount: 1 });
  assert.deepEqual(await resultPromise, {
    bundle,
    consentControlGeometryEvidence: { retainedControlCount: 1 },
    manifest: { auxiliaryArtifacts: [] },
    policyTextArtifactsById: new Map()
  });
});

test("a local mirror remains active when immutable remote checksums are available", async () => {
  const { localV2DagReportPerformanceTestHelpers } = await loadLocalV2DagReport();
  const verifiedRemoteInput = {
    manifestArtifactSha256: "b".repeat(64),
    manifestArtifactSizeBytes: 456,
    manifestArtifactUri: "s3://certscore-artifacts/scan/LocalV2DagLambdaManifest.json",
    outDir: "/workspace/artifacts/local-v2-dag-scans/scan-1",
    scanArtifactSha256: "a".repeat(64),
    scanArtifactSizeBytes: 123,
    scanArtifactUri: "s3://certscore-artifacts/scan/CanonicalEvidenceBundle.json",
  };

  assert.equal(
    localV2DagReportPerformanceTestHelpers.shouldReadLocalV2DagReportOutDir(
      verifiedRemoteInput,
      true,
    ),
    true,
  );
  assert.equal(
    localV2DagReportPerformanceTestHelpers.shouldReadLocalV2DagReportOutDir({
      ...verifiedRemoteInput,
      manifestArtifactSha256: null,
      manifestArtifactSizeBytes: null,
      manifestArtifactUri: null,
      scanArtifactSha256: null,
      scanArtifactSizeBytes: null,
      scanArtifactUri: null,
    }, true),
    true,
  );
});

test("getLocalV2PrimaryLanguage ranks declared, retained text, and URL evidence", async () => {
  const { getLocalV2PrimaryLanguage } = await loadLocalV2DagReport();
  assert.equal(getLocalV2PrimaryLanguage({
    url: "https://example.com",
    normalizedUrl: "https://example.com/",
    domSnapshots: [{ documentLanguage: "fr-FR", textExcerpt: "Welcome to our site." }]
  } as unknown as CanonicalEvidenceBundle), "fr");
  assert.equal(getLocalV2PrimaryLanguage({
    url: "https://example.com/de/produkte",
    normalizedUrl: "https://example.com/de/produkte",
    domSnapshots: [{ textExcerpt: "Die Webseite bietet Informationen für unsere Kunden." }]
  } as unknown as CanonicalEvidenceBundle), "de");
});

test("deriveEndpointJurisdictionEvidence materializes bounded typed geography without query values", async () => {
  const { deriveEndpointJurisdictionEvidence } = await loadLocalV2DagReport();
  const rows = deriveEndpointJurisdictionEvidence([
    {
      collectionEndpointObserved: true,
      endpointGeographyBasis: ["host_only_endpoint_geography", "aws_region_hostname"],
      endpointGeographyJurisdiction: "US",
      endpointGeographyLocationLabel: "AWS US West (Oregon)",
      endpointGeographyPrecision: "provider_region",
      endpointGeographyRegion: "us-west-2",
      endpointGeographyStatus: "region_observed",
      hostname: "collector.us-west-2.example.net",
      requestUrl: "https://collector.us-west-2.example.net/collect?email=private@example.com",
      resourceType: "script",
      thirdParty: true
    },
    {
      collectionEndpointObserved: true,
      endpointGeographyJurisdiction: "US",
      endpointGeographyPrecision: "provider_region",
      endpointGeographyRegion: "us-west-2",
      endpointGeographyStatus: "region_observed",
      hostname: "collector.us-west-2.example.net",
      requestUrl: "https://collector.us-west-2.example.net/event?account=secret",
      thirdParty: true
    },
    {
      collectionEndpointObserved: false,
      endpointGeographyRegion: "us-west-2",
      endpointGeographyStatus: "region_observed",
      hostname: "static.us-west-2.example.net",
      thirdParty: true
    }
  ], [{
    category: "analytics",
    hostnames: ["example.net"],
    vendorName: "Example Analytics"
  }]);

  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    confidence: "high",
    etldPlusOne: "example.net",
    firstPartyStatus: "third_party",
    host: "collector.us-west-2.example.net",
    inferenceBasis: "host_only_endpoint_geography+aws_region_hostname",
    inferredCountryCode: "US",
    inferredRegion: "us-west-2",
    locationLabel: "AWS US West (Oregon)",
    matchedVendorCategory: "analytics",
    matchedVendorName: "Example Analytics",
    requestCount: 2,
    samplePaths: ["/collect", "/event"],
    scriptCount: 1,
    sources: ["request", "script"],
    transferReviewSignal: true
  });
  assert.doesNotMatch(JSON.stringify(rows), /private@example|account=secret/);
});

test("deriveEndpointJurisdictionEvidence requires direct third-party collection geography", async () => {
  const { deriveEndpointJurisdictionEvidence } = await loadLocalV2DagReport();
  assert.deepEqual(deriveEndpointJurisdictionEvidence([
    {
      collectionEndpointObserved: true,
      endpointGeographyRegion: "us-west-2",
      endpointGeographyStatus: "unknown",
      hostname: "unknown.example",
      thirdParty: true
    },
    {
      collectionEndpointObserved: true,
      endpointGeographyRegion: "us-west-2",
      endpointGeographyStatus: "region_observed",
      hostname: "first-party.example",
      thirdParty: false
    }
  ]), []);
});

test("deriveSensitiveThirdPartyTrackingCorrelation requires same-page promotion-grade tracking", async () => {
  const { deriveSensitiveThirdPartyTrackingCorrelation } = await loadLocalV2DagReport();
  const correlated = deriveSensitiveThirdPartyTrackingCorrelation({
    collectionSurfaceObservations: [{
      fieldTypes: ["text"],
      hasSensitiveFieldHint: true,
      labels: ["Medical condition"],
      pageUrl: "https://example.com/appointment?step=1"
    }],
    requestPurposeRows: [
      { category: "analytics", hostname: "analytics.example.net", pageUrl: "https://example.com/appointment?step=1", vendor: "Example Analytics" },
      { category: "advertising", hostname: "ads.example.net", pageUrl: "https://example.com/home", vendor: "Example Ads" }
    ],
    runtimeCoverageRetained: true
  });

  assert.equal(correlated.status, "ok");
  assert.equal(correlated.samePageTrackingObserved, true);
  assert.equal(correlated.thirdPartyTrackingRequestCount, 1);
  assert.deepEqual(correlated.thirdPartyTrackingVendors, ["Example Analytics"]);
  assert.deepEqual(correlated.sensitiveFormUrls, ["https://example.com/appointment?step=1"]);
});

test("deriveSensitiveThirdPartyTrackingCorrelation records a checked negative when inventory and runtime coverage are usable", async () => {
  const { deriveSensitiveThirdPartyTrackingCorrelation } = await loadLocalV2DagReport();
  const correlation = deriveSensitiveThirdPartyTrackingCorrelation({
    collectionSurfaceObservations: [],
    requestPurposeRows: [{ category: "analytics", pageUrl: "https://example.com/", vendor: "Analytics" }],
    runtimeCoverageRetained: true
  });

  assert.equal(correlation.status, "ok");
  assert.equal(correlation.eligibleSensitiveFieldCount, 0);
  assert.equal(correlation.samePageTrackingObserved, false);
});

test("getLocalV2FinalDocumentUrl prefers retained final-page evidence after a cross-domain redirect", async () => {
  const { getLocalV2FinalDocumentUrl, isThirdPartyRuntimeEventForDocument } = await loadLocalV2DagReport();
  assert.equal(getLocalV2FinalDocumentUrl({
    url: "https://requested.example/",
    normalizedUrl: "https://requested.example/",
    domSnapshots: [{ capturedAtMs: 20, url: "https://www.final-brand.example/home" }],
    screenshots: [{ capturedAtMs: 10, url: "https://requested.example/" }],
    transportSecurityObservations: [{ finalUrl: "https://requested.example/" }],
  } as unknown as CanonicalEvidenceBundle), "https://www.final-brand.example/home");
  assert.equal(isThirdPartyRuntimeEventForDocument({
    hostname: "www.final-brand.example",
    thirdParty: true,
  }, "https://www.final-brand.example/home"), false);
  assert.equal(isThirdPartyRuntimeEventForDocument({
    hostname: "analytics.vendor.test",
    thirdParty: true,
  }, "https://www.final-brand.example/home"), true);
});

test("verified original runtime redirect notices produce an unscored capture limitation without borrowing consent evidence", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  const notice = "You will be automatically re-directed to our consumer site momentarily, or you may navigate to Example Company content at our new location by following this link: https://destination.example/";
  const url = "https://original.example/";
  const snapshot = {artifactId:"runtime-dom",path:"/retained/runtime.txt",url,capturedAtMs:100,
    documentIdentity:{source:"cdp_loader_id",token:"runtime-loader"},textExcerpt:notice};
  const bundle = {scanId:"redirect-test",url,normalizedUrl:url,runtimeMetadataSnapshots:[snapshot],
    domSnapshots:[{...snapshot,url:"https://destination.example/",textExcerpt:"Substantive destination content",documentIdentity:{source:"cdp_loader_id",token:"consent-loader"}}],
    runtimeCoverage:{coverageStatus:"usable",silentEmpty:false},
    scanLaneRuns:[{laneId:"runtime_evidence",executionOutcome:"success",accessOutcome:"representative_page",challengeDetected:false}],
    modulesRun:[],screenshots:[],consentUiObservations:[],policySurfaceObservations:[]} as unknown as CanonicalEvidenceBundle;
  const input = {bundle,consentSurfaceLikelyPresent:false,runtimeActivityObserved:true,lowRuntimeActivity:false,
    requestedUrl:url,finalUrl:"https://destination.example/",sourceBundle:{verificationStatus:"verified",sha256:"a".repeat(64)}};
  const before = JSON.stringify(bundle);
  const result = buildLocalV2ScanNoGoAssessment(input);
  assert.equal(result?.primaryReasonCode,"redirect_only_page");
  assert.equal(result?.scanNoGoAssessment.decision,"no_go");
  assert.equal(result?.visualAccessReview,null,"A text-bound runtime assessment must not claim visual review");
  assert.equal(result?.scanNoGoAssessment.evidenceRefs[0],"CanonicalEvidenceBundle.json#runtimeMetadataSnapshots");
  assert.equal(JSON.stringify(bundle),before);
  for (const sourceBundle of [undefined,{verificationStatus:"unverified",sha256:"a".repeat(64)},{verificationStatus:"verified",sha256:"invalid"}])
    assert.equal(buildLocalV2ScanNoGoAssessment({...input,sourceBundle}),null);
  for (const change of [
    (b: CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots=[];},
    (b: CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots![0]!.documentIdentity=undefined;},
    (b: CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots![0]!.textExcerpt="Substantive runtime page";b.domSnapshots[0]!.textExcerpt=notice;},
    (b: CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots![0]!.textExcerpt="Article: "+notice;},
    (b: CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots!.push({...b.runtimeMetadataSnapshots![0]!,capturedAtMs:200,textExcerpt:"Destination loaded"});},
  ]) {const changed=structuredClone(bundle);change(changed);assert.equal(buildLocalV2ScanNoGoAssessment({...input,bundle:changed}),null);}
});

test("audit navigation guard evidence requires one matching original result", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const bundle = gpcRuntimeFixture({enabled:false}) as CanonicalEvidenceBundle;
  const guardDecision = {reason:"dns_resolution_failed", resolverCode:"ENOTFOUND"} as const;
  const attempt = {sequence:1, mode:"initial_https_navigation", outcome:"transport_error", failureCode:"timeout",
    httpStatus:null, durationMs:15_000, effectiveUrl:bundle.normalizedUrl} as const;
  bundle.scanLaneRuns = [{...bundle.scanLaneRuns[0]!, laneId:"runtime_evidence", accessOutcome:"navigation_failed",
    navigationAttempts:[attempt,{...attempt, sequence:2, mode:"https_apex_www_recovery", failureCode:"ERR_BLOCKED_BY_CLIENT", guardDecision}]}];
  const record = makeScanRecord();
  record.scan.id = bundle.scanId;
  const hash = "a".repeat(64);
  const uri = "s3://fixture/CanonicalEvidenceBundle.json";
  const sourceBundle = {verificationStatus:"verified" as const,sha256:hash,schemaVersion:bundle.schemaVersion,uri,sizeBytes:123};
  const options = {policyTextEvidenceContext:{sourceBundle,scanId:bundle.scanId,generatedAt:bundle.completedAt,localOutDir:null,artifactsById:new Map()}};
  const event:ScanDetailResponse["events"][number] = {id:"result",createdAt:bundle.completedAt,eventType:"v2_lambda_result.received",
    message:"Fixture result",metadataJson:{processor:LOCAL_V2_DAG_SCAN_PROCESSOR,artifactOnly:true,productionFindingIntegration:false,
      artifactPointers:{scanArtifactUri:uri},artifactMetadata:{scanArtifactUri:{sha256:hash,sizeBytes:123}}}};
  const project = () => buildMaterializedLocalV2Detail(record,bundle,options).runtimeArtifacts?.auditNavigationBlock;
  record.events = [event];
  assert.deepEqual(project(), {initial:"timeout",terminal:"ERR_BLOCKED_BY_CLIENT",mode:"https_apex_www_recovery",guard:guardDecision});
  sourceBundle.sha256 = "f".repeat(64);
  assert.equal(project(),undefined);
  sourceBundle.sha256 = hash;
  record.events = [event,event];
  assert.equal(project(),undefined);
});

test("a new materialization clears retention evidence inherited from an older bundle", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const bundle = gpcRuntimeFixture({ enabled: false }) as CanonicalEvidenceBundle;
  const record = makeScanRecord({
    runtimeArtifacts: { retainedCookieRetention: {
      version: "retained_cookie_retention.v1",
      scanId: bundle.scanId,
      sourceHash: "a".repeat(64),
      rows: [{ name: "_ga", durationDays: 730 }],
    } },
  });
  record.scan.id = bundle.scanId;
  assert.equal(buildMaterializedLocalV2Detail(record, bundle).runtimeArtifacts?.retainedCookieRetention, undefined);
});

test("a verified usable visit keeps its California score basis when a partial runtime inventory has no tracking signals", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const { withOriginalRuntimeForPublication } = require("./consent-canary-accuracy.fixture");
  const { deriveCaliforniaRegulatoryScore } = require("../../lib/scans/california-regulatory-score");
  const bundle = gpcRuntimeFixture({enabled:false}) as CanonicalEvidenceBundle;
  bundle.domSnapshots=[{artifactId:"dom",path:"/retained/page.txt",url:bundle.normalizedUrl,capturedAtMs:100,
    documentIdentity:{source:"cdp_loader_id",token:"consent"},textExcerpt:"Public information and useful services.",pagePhase:"network_idle",consentStateAtTime:"pre_consent"}];
  withOriginalRuntimeForPublication(bundle);
  bundle.runtimeCoverage!.coverageStatus="limited_partial";
  bundle.runtimeCoverage!.observationCounts={networkEvents:1,thirdPartyRequests:0,cookieEvents:0,cookiesBeforeConsent:0,normalizedVendors:0,observedJourneys:0};
  bundle.networkEvents=[];bundle.networkResponseEvents=[];bundle.cookieEvents=[];bundle.normalizedVendorObservations=[];
  bundle.policySurfaceObservations=[];
  const record=makeScanRecord();record.scan={...record.scan,id:bundle.scanId,domainHostname:"example.test",createdAt:bundle.startedAt,startedAt:bundle.startedAt,completedAt:bundle.completedAt};
  const sourceBundle={verificationStatus:"verified" as const,sha256:"a".repeat(64),schemaVersion:bundle.schemaVersion,uri:"s3://fixture/original.json",sizeBytes:1};
  const options={policyTextEvidenceContext:{sourceBundle,scanId:bundle.scanId,generatedAt:bundle.completedAt,localOutDir:null,artifactsById:new Map()}};
  const californiaChild=(value:ScanDetailResponse)=>{
    const parsed=consentControlAssessmentSchema.safeParse(value.runtimeArtifacts?.consentControlAssessment);
    assert.ok(parsed.success);return parsed.data.californiaPrivacyReview;
  };
  const before=JSON.stringify(bundle);const materialized=buildMaterializedLocalV2Detail(record,bundle,options);
  const child=californiaChild(materialized);
  assert.ok(child && "observedScoreBasis" in child && child.observedScoreBasis,"Inventory completeness must not gate a verified visit's existing score basis");
  const score=deriveCaliforniaRegulatoryScore({assessment:child,checklistRows:[],unifiedFindings:[]});
  assert.equal(score.score,100);assert.deepEqual(score.deductions,[]);assert.equal(score.coverage,"limited");
  assert.equal(bundle.runtimeCoverage!.coverageStatus,"limited_partial");assert.equal(JSON.stringify(bundle),before);
  for(const mutate of [
    (b:CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots=[];},
    (b:CanonicalEvidenceBundle)=>{b.runtimeMetadataSnapshots![0]!.documentIdentity=undefined;},
    (b:CanonicalEvidenceBundle)=>{b.scanLaneRuns[0]!.challengeDetected=true;},
    (b:CanonicalEvidenceBundle)=>{b.runtimeCoverage!.coverageStatus="limited_none";},
    (b:CanonicalEvidenceBundle)=>{b.policySurfaceInspection!.californiaReviewPolicy="california-privacy-review.v9";},
  ]){const changed=structuredClone(bundle);mutate(changed);const m=buildMaterializedLocalV2Detail(record,changed,options);assert.equal(californiaChild(m),undefined);}
  const unverified=buildMaterializedLocalV2Detail(record,bundle,{policyTextEvidenceContext:{...options.policyTextEvidenceContext,sourceBundle:{...sourceBundle,verificationStatus:"unavailable" as const}}});
  assert.equal(californiaChild(unverified),undefined);
});

test("verified materialization makes plaintext personal-information form transport reportable in California", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const { withOriginalRuntimeForPublication } = require("./consent-canary-accuracy.fixture");
  const bundle = gpcRuntimeFixture({ enabled: false }) as CanonicalEvidenceBundle;
  const url = bundle.normalizedUrl;
  bundle.completedAt = new Date(Date.parse(bundle.startedAt) + 1000).toISOString();
  bundle.domSnapshots = [{ artifactId: "dom", path: "/retained/page.txt", url, capturedAtMs: 100,
    documentIdentity: { source: "cdp_loader_id", token: "consent" }, textExcerpt: "Public information and useful services.",
    pagePhase: "network_idle", consentStateAtTime: "pre_consent" }];
  withOriginalRuntimeForPublication(bundle);
  bundle.transportSecurityObservations = [transportSecurityObservationSchema.parse({
    observationId: "transport_security_pre_consent", observedAtMs: 100,
    sourceScanner: "pre_consent_runtime", scenario: "fresh_pre_consent", directVsInferred: "direct", confidence: .94,
    requestedUrl: url, normalizedUrl: url, requestedScheme: "https", finalUrl: url, finalScheme: "https", pageHttpsObserved: true,
    httpProbe: { attempted: false }, tlsProbe: { attempted: false }, mixedContent: { observedCount: 0 },
    summary: { mixedContentObserved: false, insecureFormTransportObserved: true },
    evidenceRefs: [{ refId: "ref_transport_security", artifactId: "transport_security_observation" }],
    formTransports: [{ formId: "form_0", pageUrl: url, pageScheme: "https", method: "post", actionPresent: true,
      actionUrl: "http://forms.example.test/submit", actionScheme: "http", resolvesToHttps: false, insecureTransportObserved: true,
      personalDataFieldCategories: ["email"] }],
  })];
  const record = makeScanRecord();
  record.scan = { ...record.scan, id: bundle.scanId, domainHostname: new URL(url).hostname,
    createdAt: bundle.startedAt, startedAt: bundle.startedAt, completedAt: bundle.completedAt };
  const sourceBundle = { verificationStatus: "verified" as const, sha256: "a".repeat(64), schemaVersion: bundle.schemaVersion,
    uri: "s3://fixture/original.json", sizeBytes: 1 };
  const materialize = (source: typeof sourceBundle | (Omit<typeof sourceBundle, "verificationStatus"> & { verificationStatus: "unavailable" })) =>
    buildMaterializedLocalV2Detail(record, bundle, {
      policyTextEvidenceContext: { sourceBundle: source, scanId: bundle.scanId, generatedAt: bundle.completedAt,
        localOutDir: null, artifactsById: new Map() },
    });
  const hasFinding = (detail: ScanDetailResponse) => buildScanReportUnifiedFindingsForScan(detail)
    .some(row => row.unifiedFindingId === CALIFORNIA_TRANSPORT_FINDING_ID && row.surfacingDecision?.reportable);
  const verified = materialize(sourceBundle);
  assert.ok(verified.runtimeArtifacts?.californiaTransportSecurity);
  assert.equal(hasFinding(verified), true);
  assert.equal(hasFinding(materialize({ ...sourceBundle, verificationStatus: "unavailable" })), false);
});

test("summarizeFirstLayerConsentChoices fails closed when control geometry is missing", async () => {
  const { summarizeFirstLayerConsentChoices } = await loadLocalV2DagReport();
  const summary = summarizeFirstLayerConsentChoices({
    normalizedUrl: "https://example.test/",
    url: "https://example.test/",
    consentUiObservations: [{
      observationId: "consent_ui_pre_consent",
      observedAtMs: 1_420,
      likelyPresent: true,
      basis: ["control:manage_preferences:Manage", "control:reject_all:Reject", "control:accept_all:Accept"],
      textExcerpt: "We use cookies and similar technologies. You can accept, reject or manage your choices.",
      layerInspected: "first_layer",
      controls: [
        { actionType: "manage_preferences", label: "Manage", visible: true, classifierReasonCodes: [] },
        { actionType: "reject_all", label: "Reject", visible: true, classifierReasonCodes: [] },
        { actionType: "accept_all", label: "Accept", visible: true, classifierReasonCodes: [] }
      ],
      evidenceRefs: [{
        refId: "imou_banner_policy_link",
        eventType: "consent_ui",
        url: "https://www.imou.com/policy#privacy-policy"
      }],
      confidence: 0.92
    }]
  } as unknown as CanonicalEvidenceBundle) as Record<string, unknown> | null;

  assert.equal(summary?.geometryAssessment, "incomplete");
  assert.equal(summary?.layerInspected, "unknown");
  assert.equal(summary?.acceptControlObserved, false);
  assert.equal(summary?.rejectControlObserved, false);
  assert.equal(summary?.managePreferencesControlObserved, false);
  assert.deepEqual(summary?.visibleChoiceLabels, []);
});

test("summarizeFirstLayerConsentChoices uses only confirmed visible controls from completed geometry", async () => {
  const { summarizeFirstLayerConsentChoices } = await loadLocalV2DagReport();
  const summary = summarizeFirstLayerConsentChoices({
    normalizedUrl: "https://example.test/",
    url: "https://example.test/",
    consentUiObservations: [{
      observationId: "consent_ui_pre_consent",
      likelyPresent: true,
      layerInspected: "first_layer",
      controls: [
        { actionType: "accept_all", label: { text: "Accept" }, visible: true },
        { actionType: "reject_all", label: "Reject", visible: true }
      ]
    }]
  } as unknown as CanonicalEvidenceBundle, {
    pageUrl: "https://example.test/",
    candidates: [{
      actionType: "accept_all",
      boundingBox: { height: 40, width: 120 },
      decisionStatus: "confirmed_visible",
      enabled: true,
      intersectsViewport: true,
      label: "Accept",
      layer: "first_layer"
    }],
    summary: {
      cmpDetected: true,
      cmpName: "Fixture CMP",
      confidence: 0.9,
      firstLayerAccept: true,
      firstLayerOptions: false,
      firstLayerReject: false
    }
  }) as Record<string, unknown> | null;

  assert.equal(summary?.geometryAssessment, "complete");
  assert.deepEqual(summary?.visibleChoiceLabels, ["Accept"]);
  assert.deepEqual(
    (summary?.controls as Array<{ label: string }>).map((control) => control.label),
    ["Accept"]
  );
});

test("completed same-document geometry does not erase an earlier complete canonical control inventory", async () => {
  const { summarizeFirstLayerConsentChoices } = await loadLocalV2DagReport();
  const summary = summarizeFirstLayerConsentChoices({
    normalizedUrl: "https://oxfam.org/",
    url: "https://oxfam.org/",
    domSnapshots: [{
      capturedAtMs: 8_617,
      consentStateAtTime: "pre_consent",
      textExcerpt: "Cookie Settings",
      url: "https://www.oxfam.org/en"
    }],
    consentUiObservations: [{
      observationId: "consent_ui_pre_consent",
      observedAtMs: 7_758,
      likelyPresent: true,
      layerInspected: "first_layer",
      controls: [
        {
          actionType: "manage_preferences",
          classifierReasonCodes: ["matched_options"],
          label: "Cookie Settings",
          matchedTerm: "cookie settings",
          visible: true
        },
        {
          actionType: "accept_all",
          classifierReasonCodes: ["matched_accept"],
          label: "Accept all cookies",
          matchedTerm: "accept all cookies",
          visible: true
        },
        {
          actionType: "reject_all",
          classifierReasonCodes: ["matched_reject", "variant_necessary_only"],
          classifierVariant: "necessary_only",
          label: "Accept only essential cookies",
          matchedTerm: "only essential",
          visible: true
        }
      ],
      inventoryDiagnostics: {
        candidateContainerCount: 1,
        candidateControlCount: 3,
        retainedControlCount: 3,
        inventorySources: ["viewport"],
        candidateLabels: [
          "Cookie Settings",
          "Accept all cookies",
          "Accept only essential cookies"
        ],
        rejectionReasons: [],
        timingMarkers: ["rapid_inventory_completed"]
      }
    }]
  } as unknown as CanonicalEvidenceBundle, {
    artifactVersion: "consent_control_geometry.v1",
    pageUrl: "https://www.oxfam.org/en",
    candidates: [{
      actionType: "manage_preferences",
      boundingBox: { height: 41, width: 70 },
      decisionStatus: "confirmed_visible",
      enabled: true,
      intersectsViewport: true,
      label: "Cookie Settings",
      layer: "first_layer",
      matchedLocale: "en",
      matchedTerm: "cookie settings",
      matchStrength: "direct"
    }],
    summary: {
      cmpDetected: true,
      cmpName: "Drupal EU Cookie Compliance module, non-TCF",
      confidence: 0.77,
      firstLayerAccept: false,
      firstLayerOptions: true,
      firstLayerReject: false,
      limitations: [
        "accept_all:Accept all cookies:hidden",
        "reject_all:Accept only essential cookies:hidden"
      ]
    }
  }) as Record<string, unknown>;

  assert.equal(summary.acceptControlObserved, true);
  assert.equal(summary.rejectControlObserved, true);
  assert.equal(summary.managePreferencesControlObserved, true);
  assert.deepEqual(
    (summary.controls as Array<{ label: string }>).map((control) => control.label),
    ["Cookie Settings", "Accept all cookies", "Accept only essential cookies"]
  );
});

test("Oxfam-style completed geometry prevents rapid-DOM controls from reaching GDPR/ePrivacy rows", async () => {
  const {
    reconcileConsentSurfaceInspectionWithGeometry,
    summarizeFirstLayerConsentChoices,
  } = await loadLocalV2DagReport();
  const bundle = {
    url: "https://oxfam.org/",
    normalizedUrl: "https://oxfam.org/",
    domSnapshots: [{
      capturedAtMs: 9_100,
      consentStateAtTime: "pre_consent",
      textExcerpt: "Oxfam stands for equality",
      url: "https://www.oxfamamerica.org/",
    }],
    consentUiObservations: [{
      observationId: "consent_ui_pre_consent",
      observedAtMs: 7_813,
      likelyPresent: true,
      layerInspected: "first_layer",
      controls: [
        { actionType: "manage_preferences", label: "Cookie Settings", visible: true },
        { actionType: "accept_all", label: "Accept all cookies", visible: true },
        { actionType: "reject_all", label: "Accept only essential cookies", visible: true },
        { actionType: "manage_preferences", label: "Learn More", visible: true },
      ],
    }],
  } as unknown as CanonicalEvidenceBundle;
  const geometry = {
    artifactVersion: "consent_control_geometry.v1",
    pageUrl: "https://www.oxfamamerica.org/",
    candidates: [{
      actionType: "other",
      boundingBox: { height: 50, width: 200 },
      computedStyle: {
        display: "inline-block",
        opacity: "1",
        pointerEvents: "none",
        visibility: "hidden",
      },
      decisionStatus: "hidden",
      enabled: true,
      frameContext: {
        frameKind: "main_frame",
        frameUrl: "https://www.oxfamamerica.org/",
      },
      intersectsViewport: true,
      label: "Learn More",
      layer: "first_layer",
    }],
    summary: {
      cmpDetected: true,
      cmpName: "TrustArc",
      confidence: 0.65,
      firstLayerAccept: false,
      firstLayerOptions: false,
      firstLayerReject: false,
      limitations: ["cmp_detected_without_visible_first_layer_controls"],
    },
    access: { status: "loaded" },
  };
  const choices = summarizeFirstLayerConsentChoices(bundle, geometry) as Record<string, unknown>;
  const inspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    geometry,
    {
      outcome: "indeterminate_limited_coverage",
      coverageStatus: "limited",
      inspectionCompleted: false,
      inspectedPreInteraction: true,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      observedAtMs: 7_813,
      evidenceSources: ["consent_ui_observation", "cmp_runtime"],
      evidenceChannels: [],
      limitationKeys: [
        "cmp_runtime_without_actionable_surface",
        "consent_surface_inspection_settled_inventory_missing",
      ],
    } as never,
  );

  assert.equal(choices.geometryAssessment, "complete");
  assert.equal(choices.acceptControlObserved, false);
  assert.equal(choices.rejectControlObserved, false);
  assert.equal(choices.managePreferencesControlObserved, false);
  assert.deepEqual(choices.visibleChoiceLabels, []);
  assert.equal(inspection.outcome, "no_surface_observed_complete_coverage");
  assert.equal(inspection.coverageStatus, "complete");
  assert.equal(inspection.inspectionCompleted, true);
  assert.equal(inspection.consentSurfaceObserved, false);
  assert.equal(inspection.actionableControlObserved, false);
  assert.deepEqual(inspection.limitationKeys, []);

  const runtimeArtifacts = {
    cmpFrameworkSignalObserved: true,
    cmpRuntimeSignalLabels: ["js.hs-banner.com"],
    cmp_vendor_name: "HubSpot Banner",
    consentSurfaceInspection: inspection,
    consentSurfaceObserved: false,
    consentActionableChoiceObserved: false,
    firstLayerConsentChoices: choices,
    rejectPathDepthAndAvailability: {
      completeRejectPathAvailable: false,
      firstLayerConsentChoices: choices,
      firstLayerCookieConsentBannerObserved: false,
      gdprEprivacyConsentSurfaceObserved: "unconfirmed",
      rejectControlObserved: false,
    },
    hybridRuntimeEvidence: {
      consentSurfaceInspection: inspection,
      consentSurfaceObserved: false,
      firstLayerConsentChoices: choices,
      networkSummary: {
        preConsentThirdPartyRequestCount: 19,
      },
      consentSummary: {
        bannerPresent: false,
        cmpDetected: true,
        cmpFrameworkSignalObserved: true,
        cmpName: "HubSpot Banner",
      },
    },
  };
  const outcomes = deriveGdprEprivacyCoveragePolicyOutcomes({
    coverageLimited: false,
    events: [],
    runtimeArtifacts,
    scanCompleted: true,
    snapshot: {
      cookie_banner_present: false,
      runtime_capture_completed: true,
      third_party_request_count: 19,
    },
  });

  assert.equal(outcomes.cmp_framework_signal_observed?.status, "Observed");
  assert.equal(outcomes.consent_surface_observed?.status, "Not confirmed");
  assert.equal(
    outcomes.accept_consent_control?.status,
    "Not observed",
    JSON.stringify(outcomes.accept_consent_control, null, 2),
  );
  assert.equal(outcomes.options_settings_preferences_control?.status, "Not observed");
  assert.equal(outcomes.reject_all_path_availability?.status, "Review signal");

  const unrelatedLimitedInspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    geometry,
    {
      ...inspection,
      outcome: "indeterminate_limited_coverage",
      coverageStatus: "limited",
      inspectionCompleted: false,
      limitationKeys: [
        "cmp_runtime_without_actionable_surface",
        "visual_capture_unavailable",
      ],
    } as never,
  );
  assert.equal(unrelatedLimitedInspection.outcome, "indeterminate_limited_coverage");
  assert.equal(unrelatedLimitedInspection.coverageStatus, "limited");
  assert.equal(unrelatedLimitedInspection.inspectionCompleted, false);
});

test("visible consent-like controls outside the recognized first layer keep coverage limited", async () => {
  const { reconcileConsentSurfaceInspectionWithGeometry } = await loadLocalV2DagReport();
  const bundle = {
    url: "https://example.com/",
    normalizedUrl: "https://example.com/",
    domSnapshots: [{
      capturedAtMs: 9_100,
      consentStateAtTime: "pre_consent",
      url: "https://example.com/",
    }],
  } as unknown as CanonicalEvidenceBundle;
  const inspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    {
      artifactVersion: "consent_control_geometry.v1",
      pageUrl: "https://example.com/",
      access: { status: "loaded" },
      candidates: [{
        actionType: "accept_all",
        boundingBox: { x: 419, y: 348, width: 528, height: 45 },
        computedStyle: {
          display: "inline",
          opacity: "1",
          pointerEvents: "auto",
          visibility: "visible",
        },
        decisionStatus: "confirmed_visible",
        enabled: true,
        frameContext: {
          frameKind: "main_frame",
          frameUrl: "https://example.com/",
        },
        intersectsViewport: true,
        label: "Accept all",
        layer: "page_body",
      }],
      summary: {
        cmpDetected: true,
        cmpName: "Fixture CMP",
        confidence: 0.55,
        firstLayerAccept: false,
        firstLayerOptions: false,
        firstLayerReject: false,
      },
    },
    {
      outcome: "indeterminate_limited_coverage",
      coverageStatus: "limited",
      inspectionCompleted: false,
      inspectedPreInteraction: true,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      observedAtMs: 7_813,
      evidenceSources: ["consent_ui_observation", "cmp_runtime"],
      evidenceChannels: [],
      limitationKeys: ["consent_surface_inspection_settled_inventory_missing"],
    } as never,
  );

  assert.equal(inspection.outcome, "indeterminate_limited_coverage");
  assert.equal(inspection.coverageStatus, "limited");
  assert.equal(inspection.inspectionCompleted, false);
  assert.equal(inspection.consentSurfaceObserved, false);
  assert.equal(inspection.actionableControlObserved, false);
  assert.ok(inspection.limitationKeys.includes(
    "consent_control_geometry_visible_candidate_layer_ambiguous"
  ));
});

test("legacy SITS-style modal control clusters reconcile to observed first-layer controls", async () => {
  const {
    reconcileConsentSurfaceInspectionWithGeometry,
    summarizeFirstLayerConsentChoices,
  } = await loadLocalV2DagReport();
  const bundle = {
    url: "https://sits.example/",
    normalizedUrl: "https://sits.example/",
    domSnapshots: [{
      capturedAtMs: 9_100,
      consentStateAtTime: "pre_consent",
      url: "https://sits.example/",
    }],
  } as unknown as CanonicalEvidenceBundle;
  const candidateBase = {
    boundingBox: { x: 419, y: 348, width: 528, height: 45 },
    computedStyle: {
      display: "inline",
      opacity: "1",
      pointerEvents: "auto",
      visibility: "visible",
    },
    containerId: "container_11",
    decisionStatus: "confirmed_visible",
    enabled: true,
    frameContext: {
      frameKind: "main_frame",
      frameUrl: "https://sits.example/",
    },
    intersectsViewport: true,
    layer: "page_body",
    occlusion: {
      center: true,
      topLeft: true,
      topRight: true,
      bottomLeft: true,
      bottomRight: true,
      checkedPoints: 5,
      hitSelectorHints: [],
    },
  };
  const geometry = {
    artifactVersion: "consent_control_geometry.v1",
    pageUrl: "https://sits.example/",
    access: { status: "loaded" },
    containers: [{
      containerId: "container_11",
      htmlExcerpt: '<div data-borlabs-cookie-consent-required="true" id="BorlabsCookieBox">',
      layer: "page_body",
      selectorHint: "#BorlabsCookieBox",
      textExcerpt: "Data protection preference. We need your consent to use cookies.",
    }],
    candidates: [
      { ...candidateBase, actionType: "accept_all", label: "Accept all" },
      { ...candidateBase, actionType: "reject_all", label: "Accept essential cookies" },
      { ...candidateBase, actionType: "manage_preferences", label: "Individual preferences" },
      { ...candidateBase, actionType: "save_preferences", label: "Save consent" },
    ],
    summary: {
      cmpDetected: false,
      confidence: 0.55,
      firstLayerAccept: false,
      firstLayerOptions: false,
      firstLayerReject: false,
    },
  };
  const choices = summarizeFirstLayerConsentChoices(bundle, geometry);
  const inspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    geometry,
    {
      outcome: "indeterminate_limited_coverage",
      coverageStatus: "limited",
      inspectionCompleted: false,
      inspectedPreInteraction: true,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      observedAtMs: 7_813,
      evidenceSources: ["consent_ui_observation"],
      evidenceChannels: [],
      limitationKeys: ["consent_surface_inspection_settled_inventory_missing"],
    } as never,
  );

  assert.equal(choices?.acceptControlObserved, true);
  assert.equal(choices?.rejectControlObserved, true);
  assert.equal(choices?.managePreferencesControlObserved, true);
  assert.deepEqual(choices?.visibleChoiceLabels, [
    "Accept all",
    "Accept essential cookies",
    "Individual preferences",
    "Save consent",
  ]);
  assert.equal(inspection.outcome, "actionable_surface_observed");
  assert.equal(inspection.consentSurfaceObserved, true);
  assert.equal(inspection.actionableControlObserved, true);
});

test("missing auxiliary geometry does not erase completed canonical consent evidence", async () => {
  const { reconcileConsentSurfaceInspectionWithGeometry } = await loadLocalV2DagReport();
  const retainedInspection = {
    outcome: "actionable_surface_observed",
    coverageStatus: "complete",
    inspectionCompleted: true,
    inspectedPreInteraction: true,
    consentSurfaceObserved: true,
    actionableControlObserved: true,
    observedAtMs: 9_940,
    evidenceSources: ["consent_ui_observation", "control_inventory", "geometry"],
    evidenceChannels: [],
    limitationKeys: [],
  } as const;
  const reconciled = reconcileConsentSurfaceInspectionWithGeometry(
    {
      url: "https://sits.example/",
      normalizedUrl: "https://sits.example/",
      consentUiObservations: [{
        observationId: "consent_ui_pre_consent",
        observedAtMs: 9_940,
        likelyPresent: true,
        layerInspected: "first_layer",
        acceptControlObserved: true,
        rejectControlObserved: true,
        managePreferencesControlObserved: true,
        controls: [
          { actionType: "accept_all", label: "Accept all", visible: true },
          { actionType: "reject_all", label: "Accept essential cookies", visible: true },
          { actionType: "manage_preferences", label: "Individual preferences", visible: true },
        ],
      }],
    } as unknown as CanonicalEvidenceBundle,
    null,
    retainedInspection as never,
  );

  assert.deepEqual(reconciled, retainedInspection);
});

test("CNN retained Accept All and Show Purposes survive an incomplete geometry artifact", async () => {
  const {
    reconcileConsentSurfaceInspectionWithGeometry,
    summarizeFirstLayerConsentChoices,
  } = await loadLocalV2DagReport();
  const bundle = {
    url: "https://cnn.com/",
    normalizedUrl: "https://cnn.com/",
    screenshots: [{
      artifactId: "screenshot_pre_consent_settled",
      capturedAtMs: 29_670,
      captureMethod: "primary_viewport_fallback",
      path: "/tmp/screenshot-pre-consent-settled.png",
      url: "https://edition.cnn.com/",
      pagePhase: "network_idle",
      consentStateAtTime: "pre_consent",
    }],
    consentUiObservations: [{
      observationId: "consent_ui_pre_consent",
      observedAtMs: 16_194,
      captureStatus: "observed",
      captureDiagnostics: {
        completedChannels: [],
        timedOutChannels: [],
        failedChannels: [],
      },
      likelyPresent: true,
      basis: [
        "inventory:rapid_first_layer_controls",
        "control:accept_all:Accept All",
        "control:manage_preferences:Show Purposes, Opens the preference center dialog",
        "settled_control_inventory_completed",
      ],
      textExcerpt: "Accept All Essential Cookies Only Show Purposes Show Purposes",
      layerInspected: "first_layer",
      visibleChoiceLabels: [
        "Accept All",
        "Show Purposes, Opens the preference center dialog",
      ],
      acceptControlObserved: true,
      rejectControlObserved: false,
      managePreferencesControlObserved: true,
      controls: [
        {
          actionType: "accept_all",
          label: "Accept All",
          visible: true,
          selectorHint: "#onetrust-accept-btn-handler",
        },
        {
          actionType: "manage_preferences",
          label: "Show Purposes, Opens the preference center dialog",
          visible: true,
          selectorHint: "#onetrust-pc-btn-handler",
        },
      ],
      inventoryDiagnostics: {
        candidateContainerCount: 1,
        candidateControlCount: 2,
        retainedControlCount: 2,
        inventorySources: ["viewport"],
        candidateLabels: [
          "Accept All",
          "Show Purposes, Opens the preference center dialog",
        ],
        rejectionReasons: [],
        timingMarkers: [
          "rapid_inventory_completed",
          "rapid_first_layer_inventory",
          "early_exit_controls_found",
        ],
      },
      evidenceRefs: [],
      confidence: 0.86,
    }],
  } as unknown as CanonicalEvidenceBundle;
  const incompleteGeometry = {
    artifactVersion: "consent_control_geometry.v1",
    pageUrl: "https://cnn.com/",
    viewport: { width: 0, height: 0 },
    candidates: [],
    summary: {
      cmpDetected: false,
      confidence: 0,
      firstLayerAccept: false,
      firstLayerOptions: false,
      firstLayerReject: false,
      limitations: [
        "A/R/O not evaluated because page access did not reach a loaded pre-consent state.",
      ],
    },
    access: { status: "unknown" },
  };
  const choices = summarizeFirstLayerConsentChoices(
    bundle,
    incompleteGeometry,
  ) as Record<string, unknown>;
  const inspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    incompleteGeometry,
    {
      outcome: "actionable_surface_observed",
      coverageStatus: "limited",
      inspectionCompleted: false,
      inspectedPreInteraction: true,
      consentSurfaceObserved: true,
      actionableControlObserved: true,
      observedAtMs: 16_194,
      evidenceSources: ["consent_ui_observation", "control_inventory"],
      evidenceChannels: [],
      limitationKeys: ["consent_surface_inspection_runtime_partial"],
    } as never,
  );

  assert.equal(choices.geometryAssessment, "incomplete");
  assert.equal(choices.acceptControlObserved, true);
  assert.equal(choices.rejectControlObserved, false);
  assert.equal(choices.managePreferencesControlObserved, true);
  assert.deepEqual(choices.visibleChoiceLabels, [
    "Accept All",
    "Show Purposes, Opens the preference center dialog",
  ]);
  assert.equal(inspection.outcome, "actionable_surface_observed");
  assert.equal(inspection.consentSurfaceObserved, true);
  assert.equal(inspection.actionableControlObserved, true);
});

test("completed consent geometry from a different document fails closed", async () => {
  const { summarizeFirstLayerConsentChoices } = await loadLocalV2DagReport();
  const choices = summarizeFirstLayerConsentChoices({
    url: "https://before.example/",
    normalizedUrl: "https://before.example/",
    domSnapshots: [{
      capturedAtMs: 2_000,
      url: "https://after.example/",
    }],
    consentUiObservations: [{
      observationId: "consent_ui_pre_consent",
      observedAtMs: 1_000,
      likelyPresent: true,
      layerInspected: "first_layer",
      controls: [{ actionType: "accept_all", label: "Accept all", visible: true }],
    }],
  } as unknown as CanonicalEvidenceBundle, {
    pageUrl: "https://before.example/",
    candidates: [{
      actionType: "accept_all",
      boundingBox: { height: 40, width: 120 },
      decisionStatus: "confirmed_visible",
      enabled: true,
      intersectsViewport: true,
      label: "Accept all",
      layer: "first_layer",
    }],
    summary: {
      cmpDetected: true,
      confidence: 0.9,
      firstLayerAccept: true,
      firstLayerOptions: false,
      firstLayerReject: false,
    },
  }) as Record<string, unknown>;

  assert.equal(choices.geometryAssessment, "document_mismatch");
  assert.equal(choices.acceptControlObserved, false);
  assert.deepEqual(choices.visibleChoiceLabels, []);
});

test("policy summary distinguishes discovered-but-budget-skipped privacy notices from absent notices", async () => {
  const { summarizePolicySurfaces } = await loadLocalV2DagReport();
  const discoveredSurface = {
    observationId: "privacy-discovered",
    surfaceType: "privacy_policy",
    normalizedUrl: "https://example.test/privacy",
    url: "/privacy",
    status: "skipped_budget",
    confidence: 0.9,
  } as CanonicalEvidenceBundle["policySurfaceObservations"][number];
  const summary = summarizePolicySurfaces([], "example.test", {
    discoveredPolicySurfaces: [discoveredSurface],
  });

  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.privacyPolicyDiscovered, true);
  assert.equal(summary.privacyPolicyEvaluationState, "discovered_skipped_budget");
  assert.deepEqual(summary.discoveredPrivacyPolicyUrls, ["https://example.test/privacy"]);
});

test("observed rendered privacy links remain reportable when document fetch fails without becoming evaluated policy evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const discoveredSurface = {
    observationId: "privacy-rendered-fetch-failed",
    surfaceType: "privacy_policy",
    normalizedUrl: "https://example.test/privacy",
    url: "https://example.test/privacy",
    discoveryMethod: "footer_link",
    status: "failed",
    linkObservationState: "observed",
    documentFetchState: "failed",
    documentEvaluationState: "not_attempted",
    fetchFailureReason: "http_error",
    confidence: 0.9,
  } as CanonicalEvidenceBundle["policySurfaceObservations"][number];
  const surfaces = dedupePolicySurfaces([discoveredSurface], "https://example.test/");
  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    discoveredPolicySurfaces: [discoveredSurface],
    privacyPolicyObserved: true,
  });

  assert.equal(surfaces.length, 1);
  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.privacyNoticeAvailabilityObserved, true);
  assert.equal(summary.privacyPolicyDiscovered, true);
  assert.equal(summary.privacyPolicyEvaluationState, "discovered_fetch_failed");
  assert.deepEqual(summary.privacyPolicyUrls, []);
  assert.deepEqual(summary.discoveredPrivacyPolicyUrls, ["https://example.test/privacy"]);
});

test("localized consent settings shells remain discovered but project as fetched insufficient evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const discoveredSurface = {
    observationId: "privacy-consent-settings-shell",
    surfaceType: "privacy_policy",
    normalizedUrl: "https://example.test/politika-varstva-zasebnosti-in-piskotkov",
    url: "https://example.test/politika-varstva-zasebnosti-in-piskotkov",
    discoveryMethod: "footer_link",
    status: "failed",
    linkObservationState: "observed",
    documentFetchState: "fetched",
    documentEvaluationState: "insufficient",
    fetchFailureReason: "consent_settings_shell",
    confidence: 0.98,
  } as CanonicalEvidenceBundle["policySurfaceObservations"][number];
  const surfaces = dedupePolicySurfaces([discoveredSurface], "https://example.test/");
  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    discoveredPolicySurfaces: [discoveredSurface],
    primaryLanguage: "sl",
  });

  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.privacyPolicyDiscovered, true);
  assert.equal(summary.privacyPolicyEvaluationState, "fetched_insufficient");
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
  assert.deepEqual(summary.observedTopics, []);
  assert.deepEqual(summary.discoveredPrivacyPolicyDetails, [{
    targetRelationship: "unknown",
    documentEvaluationState: "insufficient",
    documentFetchState: "fetched",
    fetchFailureReason: "consent_settings_shell",
    linkObservationState: "observed",
    status: "failed",
    url: "https://example.test/politika-varstva-zasebnosti-in-piskotkov",
  }]);
});

test("policy summary preserves the typed one-hop privacy-index evidence path", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const childSurface = {
    observationId: "privacy-document-child",
    parentObservationId: "privacy-policy-index",
    parentSurfaceUrl: "https://example.test/privacy",
    traversalDepth: 1,
    selectionReasonCodes: [
      "linked_from_retained_privacy_policy_index",
      "mini_semantic_privacy_document_selection",
    ],
    surfaceType: "privacy_policy",
    normalizedUrl: "https://example.test/policies/privacy-notice",
    url: "https://example.test/policies/privacy-notice",
    linkText: "Privacy Policy for this service",
    status: "fetched",
    documentFetchState: "fetched",
    documentEvaluationState: "usable",
    confidence: 0.95,
    discoveryMethod: "footer_link",
    linkObservationState: "observed",
    matchedLocale: "en",
    title: "Example Privacy Notice",
    retrievedAt: "2026-08-01T18:05:00.000Z",
    effectiveDate: "1 July 2026",
    directlyLinkedFromScannedPage: false,
    translationApplied: false,
    lastUpdatedText: "Last updated: June 2026",
    textExcerpt: "Example Privacy Policy. We process personal data to provide the service.",
  } as CanonicalEvidenceBundle["policySurfaceObservations"][number];
  const surfaces = dedupePolicySurfaces([childSurface], "https://example.test/");
  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    discoveredPolicySurfaces: [childSurface],
    primaryLanguage: "de",
    scanStartedAt: "2026-08-01T18:00:00.000Z",
  });

  assert.deepEqual(summary.selectedPrivacyPolicyDocument, {
    documentUrl: "https://example.test/policies/privacy-notice",
    observationId: "privacy-document-child",
    parentObservationId: "privacy-policy-index",
    parentSurfaceUrl: "https://example.test/privacy",
    selectionReasonCodes: [
      "linked_from_retained_privacy_policy_index",
      "mini_semantic_privacy_document_selection",
    ],
    traversalDepth: 1,
  });
  assert.deepEqual(summary.privacyPolicyEvidencePaths, [{
    childObservationId: "privacy-document-child",
    documentEvaluationState: "usable",
    documentFetchState: "fetched",
    documentUrl: "https://example.test/policies/privacy-notice",
    parentObservationId: "privacy-policy-index",
    parentSurfaceUrl: "https://example.test/privacy",
    selectionReasonCodes: [
      "linked_from_retained_privacy_policy_index",
      "mini_semantic_privacy_document_selection",
    ],
    traversalDepth: 1,
  }]);
  assert.equal(summary.policyEvidenceProvenanceContractVersion, "certscore.policy-evidence-provenance.v1");
  assert.equal(summary.policyDocumentProvenance[0]?.policyTitle, "Example Privacy Notice");
  assert.equal(summary.policyDocumentProvenance[0]?.sourceUrl, "https://example.test/policies/privacy-notice");
  assert.equal(summary.policyDocumentProvenance[0]?.detectedLanguage, "en");
  assert.equal(summary.policyDocumentProvenance[0]?.directlyLinkedFromScannedPage, false);
  assert.equal(summary.policyDocumentProvenance[0]?.retrievalTimestamp, "2026-08-01T18:05:00.000Z");
  assert.equal(summary.policyDocumentProvenance[0]?.effectiveDate, "1 July 2026");
  assert.equal(summary.policyDocumentProvenance[0]?.translationApplied, false);
  assert.equal(summary.scannedPageLanguage, "de");
});

test("policy summary materializes structured named-cookie disclosures from cookie surfaces", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const sourceUrl = "https://www.oxfam.org/en/cookies";
  const surfaces = dedupePolicySurfaces([{
    observationId: "oxfam-cookie-policy",
    surfaceType: "cookie_policy",
    url: sourceUrl,
    normalizedUrl: sourceUrl,
    confidence: 0.96,
    status: "fetched",
    textExcerpt: "Cookie name Provider Expiry Purpose __stripe_mid Stripe 1 year",
    policyCookieDisclosures: [
      {
        cookieName: "__stripe_mid",
        provider: "Stripe",
        duration: "1 year",
        purpose: "Necessary for credit card transactions.",
        category: "essential",
        sourceUrl,
        evidenceRef: "policy_cookie_stripe_mid",
        parserProvenance: "policy_cookie_table_dom.v1",
        confidence: 0.96,
      },
      {
        cookieName: "fundraiseup_cid",
        provider: "Fundraise Up",
        duration: "10 years",
        purpose: "Persistent anti-fraud and analytics identifier.",
        category: "essential",
        sourceUrl,
        evidenceRef: "policy_cookie_fundraiseup_cid",
        parserProvenance: "policy_cookie_table_dom.v1",
        confidence: 0.96,
      },
    ],
  }] as never, "https://www.oxfam.org/");
  const summary = summarizePolicySurfaces(surfaces, "oxfam.org");

  assert.equal(summary.cookiePolicyPresent, true);
  assert.deepEqual(
    summary.policyCookieDisclosures.map((row) => row.cookieName),
    ["__stripe_mid", "fundraiseup_cid"],
  );
  assert.deepEqual(summary.cookieDisclosures, summary.policyCookieDisclosures);
});

test("buildLocalV2NoGoSnapshotFields preserves every canonical no-go reason classification", async () => {
  const { buildLocalV2NoGoSnapshotFields } = await loadLocalV2DagReport();
  for (const reasonCode of SCAN_NO_GO_REASON_CODES) {
    const presentation = SCAN_NO_GO_REASON_PRESENTATIONS[reasonCode];
    const snapshot = buildLocalV2NoGoSnapshotFields(reasonCode, presentation.pageState);
    assert.equal(snapshot.stop_reason_code, presentation.snapshotStopReasonCode, reasonCode);
    assert.equal(snapshot.stop_reason_label, presentation.snapshotStopReasonLabel, reasonCode);
    assert.equal(snapshot.stop_reason_detail, presentation.snapshotStopReasonDetail, reasonCode);
    assert.equal(snapshot.block_page_classification, presentation.snapshotBlockPageClassification, reasonCode);
    assert.notEqual(snapshot.stop_reason_label, "Homepage capture failed", reasonCode);
  }
});

test("final non-no-go materialization replaces a stale provisional no-go outcome", async () => {
  const {
    buildFinalMaterializedAccessFields,
    resolveFinalMaterializedScanOutcome,
    withoutStaleLocalV2NoGoArtifacts,
  } = await loadLocalV2DagReport();

  assert.equal(resolveFinalMaterializedScanOutcome({
    existingOutcome: "homepage_access_blocked",
  }), "completed_partial");
  assert.equal(resolveFinalMaterializedScanOutcome({
    existingOutcome: "homepage_visual_capture_failed",
  }), "completed_partial");
  assert.equal(resolveFinalMaterializedScanOutcome({
    existingOutcome: "completed_successfully",
  }), "completed_successfully");
  assert.deepEqual(buildFinalMaterializedAccessFields({
    existingOutcome: "homepage_visual_capture_failed",
    runtimeCoverageStatus: "usable",
  }), {
    access_posture_class: null,
    block_page_classification: null,
    blocked_flag: false,
    challenge_suspected: false,
    coverage_level: "broad",
    homepage_fetch_status: "success",
    scan_outcome: "completed_partial",
    stop_reason_code: null,
    stop_reason_detail: null,
    stop_reason_label: null,
  });
  assert.deepEqual(withoutStaleLocalV2NoGoArtifacts({
    retainedRuntimeFact: true,
    scanNoGoAssessment: { decision: "no_go" },
    scan_no_go_assessment: { decision: "no_go" },
    visualAccessReview: { go_no_go: "NO_GO" },
    visual_access_review: { go_no_go: "NO_GO" },
  }), {
    retainedRuntimeFact: true,
  });
});

test("buildLocalV2NoGoSnapshotFields gives Cerebras site-not-ready snapshot copy", async () => {
  const { buildLocalV2NoGoSnapshotFields } = await loadLocalV2DagReport();
  const snapshot = buildLocalV2NoGoSnapshotFields("site_not_ready", "parked_or_placeholder");
  assert.equal(snapshot.stop_reason_code, "homepage_site_not_ready");
  assert.equal(snapshot.stop_reason_label, "Site not ready for scanning");
  assert.match(snapshot.stop_reason_detail, /prelaunch/i);
  assert.doesNotMatch(snapshot.stop_reason_detail, /capture failed/i);
});

test("explicit scanner continue assessment blocks downstream raw-text no-go reconstruction", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  const result = buildLocalV2ScanNoGoAssessment({
    bundle: {
      scanNoGoAssessment: {
        status: "available",
        version: "scan-no-go-assessment-v1",
        decision: "continue_with_diagnostics",
        scanNoGoConfidence: 0.72,
        reasonCodes: ["potential_security_challenge", "scan_no_go_corroborated"],
        corroboratorCodes: ["network_cloudflare_challenge"],
        contradictorCodes: ["multiple_first_party_resources_loaded"],
        supportingSignals: {},
        evidenceRefs: [],
      },
      visualAccessReview: {
        confidence: 0.72,
        go_no_go: "GO",
        key_visual_evidence: ["Background challenge traffic was contradicted by retained normal-site evidence."],
        page_state: "degraded_but_useful",
        reason_code: "potential_security_challenge",
        short_explanation: "Normal-site evidence required the scan to continue.",
        status: "available",
        version: "visual-access-review-v1",
      },
    } as unknown as CanonicalEvidenceBundle,
    consentSurfaceLikelyPresent: false,
    runtimeActivityObserved: true,
    lowRuntimeActivity: false,
  });

  assert.equal(result, null);
});

test("policy-only blocking text cannot reconstruct a homepage no-go", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  for (const textExcerpt of ["Access denied. HTTP 403 Forbidden", "One moment... Checking your browser...", "This domain is for sale."]) {
    const bundle = {
      domSnapshots: [{ textExcerpt: "Welcome to the observed starting page." }],
      policySurfaceObservations: [{ textExcerpt, normalizedUrl: "https://example.test/privacy" }],
    } as unknown as CanonicalEvidenceBundle;
    const input = { bundle, consentSurfaceLikelyPresent: true, runtimeActivityObserved: true,
      lowRuntimeActivity: false, requestedUrl: "https://example.test/", finalUrl: "https://example.test/" };
    assert.equal(buildLocalV2ScanNoGoAssessment(input), null, textExcerpt);
    assert.equal(bundle.policySurfaceObservations[0]?.textExcerpt, textExcerpt, "Policy evidence remains intact");
    // The same retained text on the starting page still stops the scan.
    const homepageBlock = buildLocalV2ScanNoGoAssessment({ ...input,
      bundle: { ...bundle, domSnapshots: [{ textExcerpt }] } as unknown as CanonicalEvidenceBundle });
    assert.equal(homepageBlock?.scanNoGoAssessment.decision, "no_go", textExcerpt);
    assert.ok(homepageBlock?.scanNoGoAssessment.evidenceRefs.includes("CanonicalEvidenceBundle.json#domSnapshots[0].textExcerpt"));
    const fromUrl = (url: string) => buildLocalV2ScanNoGoAssessment({ ...input,
      bundle: { ...bundle, screenshots: [{ url, consentStateAtTime: "pre_consent" }] } as unknown as CanonicalEvidenceBundle });
    assert.equal(fromUrl("https://example.test/help?topic=forbidden"), null);
    const denied = fromUrl("https://example.test/403-forbidden.html?token=private");
    assert.equal(denied?.matchedText, "https://example.test/403-forbidden.html");
    assert.ok(denied?.scanNoGoAssessment.evidenceRefs.includes("CanonicalEvidenceBundle.json#screenshots[0].url"));
  }
});

test("a later placeholder attempt does not override a valid representative screenshot", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  const result = buildLocalV2ScanNoGoAssessment({
    bundle: {
      modulesRun: [{
        moduleName: "preConsentRuntimeScanner",
        status: "partial",
        startedAt: "2026-08-07T20:03:47.212Z",
        completedAt: "2026-08-07T20:03:49.967Z",
        durationMs: 2755,
        evidenceRefs: [],
        errors: [
          "CDP viewport screenshot failed: browser context closed.",
          "1x1 screenshot placeholder used after screenshot capture failures.",
        ],
      }],
      screenshots: [{
        artifactId: "screenshot_pre_consent",
        capturedAtMs: 924,
        captureMethod: "primary_viewport_fallback",
        path: "/tmp/screenshot-pre-consent.png",
        url: "https://example.test/page.html",
        pagePhase: "dom_content_loaded",
        consentStateAtTime: "pre_consent",
      }],
      visualCapture: {
        status: "available",
        captureMethod: "primary_viewport_fallback",
        artifactRefs: [],
        notes: ["A valid viewport screenshot was retained before the later capture attempt failed."],
      },
    } as unknown as CanonicalEvidenceBundle,
    consentSurfaceLikelyPresent: true,
    runtimeActivityObserved: true,
    lowRuntimeActivity: false,
  });

  assert.equal(result, null);
});

test("local v2 no-go classifies parked cross-domain placeholders before scoring", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  const result = buildLocalV2ScanNoGoAssessment({
    bundle: {
      domSnapshots: [{ textExcerpt: "This domain may be for sale. Domains may be for sale." }]
    } as unknown as CanonicalEvidenceBundle,
    consentSurfaceLikelyPresent: false,
    finalUrl: "https://domains.collinlove.com/query-default",
    requestedUrl: "https://noyb.com/",
    runtimeActivityObserved: true,
    lowRuntimeActivity: false
  });

  assert.equal(result?.primaryReasonCode, "parked_or_placeholder");
  assert.equal(result?.visualAccessReview?.page_state, "parked_or_placeholder");
});

test("local v2 no-go classifies application error pages as wrong-site or soft-404", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  const result = buildLocalV2ScanNoGoAssessment({
    bundle: {
      domSnapshots: [{ textExcerpt: "No company found! We couldn't find your company." }]
    } as unknown as CanonicalEvidenceBundle,
    consentSurfaceLikelyPresent: false,
    finalUrl: "https://timeacle.com/booking/company",
    requestedUrl: "https://timeacle.com/booking/",
    runtimeActivityObserved: true,
    lowRuntimeActivity: false
  });

  assert.equal(result?.primaryReasonCode, "wrong_site_or_soft_404");
  assert.equal(result?.visualAccessReview?.page_state, "wrong_site_or_soft_404");
});

test("buildLocalV2DagTimingArtifacts retains bounded module and policy timings", async () => {
  const { buildLocalV2DagTimingArtifacts } = await loadLocalV2DagReport();
  const bundle = {
    modulesRun: [
      {
        moduleName: "preConsentRuntimeScanner",
        status: "completed",
        startedAt: "2026-07-09T12:00:00.000Z",
        completedAt: "2026-07-09T12:00:04.000Z",
        durationMs: 4000,
        timingBreakdown: [{ label: "page navigation", durationMs: 1200 }],
        evidenceRefs: [],
        errors: []
      },
      {
        moduleName: "policySurfaceScanner",
        status: "completed",
        startedAt: "2026-07-09T12:00:00.500Z",
        completedAt: "2026-07-09T12:00:06.500Z",
        durationMs: 6000,
        timingBreakdown: [
          { label: "deterministic link ranking", durationMs: 5, detail: "Rank 18 policy candidates deterministically for planned-DAG fast mode." },
          { label: "policy candidate group fetch", durationMs: 4100, detail: "Fetch and project up to 5 ranked policy candidates with concurrency 3." },
          { label: "policy fetch 1", durationMs: 1000 },
          { label: "policy fetch 2", durationMs: 900 },
          { label: "rendered discovery skipped", durationMs: 0 }
        ],
        evidenceRefs: [],
        errors: []
      }
    ],
    policySurfaceObservations: [{ observationId: "privacy" }, { observationId: "terms" }]
  } as unknown as CanonicalEvidenceBundle;

  const timing = buildLocalV2DagTimingArtifacts(bundle);

  assert.equal(timing.buildPhaseSummaries[1]?.phase, "policySurfaceScanner");
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.candidatesDiscovered, 18);
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.requestsStarted, 2);
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.successfulDocuments, 2);
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.phaseWallMs, 6000);
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.maxConcurrency, 3);
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.shortCircuitReason, "static_core_policy_coverage");
});

test("buildLocalV2DagTimingArtifacts projects retained child outcomes independently from a partial module", async () => {
  const { buildLocalV2DagTimingArtifacts } = await loadLocalV2DagReport();
  const timing = buildLocalV2DagTimingArtifacts({
    modulesRun: [{
      moduleName: "preConsentRuntimeScanner",
      status: "partial",
      startedAt: "2026-08-08T20:00:00.000Z",
      completedAt: "2026-08-08T20:00:08.000Z",
      durationMs: 8000,
      timingBreakdown: [
        { label: "typed inventory", durationMs: 900, outcome: "completed" },
        { label: "protected screenshot", durationMs: 4500, outcome: "failed" },
        { label: "independent visual fallback", durationMs: 700, outcome: "recovered" },
        { label: "CMP probe", durationMs: 1250, outcome: "timed_out" },
      ],
      evidenceRefs: [],
      errors: ["Protected screenshot failed."],
    }],
    policySurfaceObservations: [],
  } as unknown as CanonicalEvidenceBundle);

  const childOutcomes = new Map(
    timing.buildPhaseSummaries.slice(1).map((phase) => [phase.phase, phase.outcome]),
  );
  assert.equal(timing.buildPhaseSummaries[0]?.outcome, "degraded");
  assert.equal(childOutcomes.get("preConsentRuntimeScanner:typed inventory"), "success");
  assert.equal(childOutcomes.get("preConsentRuntimeScanner:protected screenshot"), "failed");
  assert.equal(childOutcomes.get("preConsentRuntimeScanner:independent visual fallback"), "success");
  assert.equal(childOutcomes.get("preConsentRuntimeScanner:CMP probe"), "degraded");
});

test("buildLocalV2DagTimingArtifacts tolerates retained legacy bundles without module timings", async () => {
  const { buildLocalV2DagTimingArtifacts } = await loadLocalV2DagReport();
  const timing = buildLocalV2DagTimingArtifacts({
    policySurfaceObservations: []
  } as unknown as CanonicalEvidenceBundle);

  assert.deepEqual(timing.buildPhaseSummaries, []);
  assert.equal(timing.v2DagPolicyDiscoveryDiagnostics.phaseWallMs, null);
});

test("selectBoundedPreconsentRequestPurposeRows retains later promotion-grade evidence", async () => {
  const {
    firstPromotionGradePreconsentRequestMs,
    selectBoundedPreconsentRequestPurposeRows
  } = await loadLocalV2DagReport();
  const contextualRows = Array.from({ length: 30 }, (_, index) => ({
    category: "infrastructure",
    classification: "tracking",
    confidence: 0.95,
    essentiality: "non_essential",
    hostname: `static-${index}.example.test`,
    requestUrl: `https://static-${index}.example.test/asset.js`,
    runtimePhase: "pre_consent",
    tsMs: index,
    vendor: "Example CDN"
  }));
  const eligibleRow = {
    category: "advertising",
    classification: "tracking",
    collectionEndpointObserved: true,
    confidence: 0.95,
    essentiality: "non_essential",
    hostname: "ads.example.test",
    requestUrl: "https://ads.example.test/pixel.js",
    runtimePhase: "pre_consent",
    tsMs: 31,
    vendor: "Example Ads"
  };

  const selected = selectBoundedPreconsentRequestPurposeRows([...contextualRows, eligibleRow]);

  assert.equal(selected.length, 25);
  assert.equal(selected.some((row) => row.requestUrl === eligibleRow.requestUrl), true);
  assert.equal(
    firstPromotionGradePreconsentRequestMs([{ ...contextualRows[0], tsMs: 1 }, eligibleRow]),
    31,
    "contextual requests must not provide the promotion sequence timestamp"
  );
});

test("canonical report counters dedupe repeated cookie writes and request rows", async () => {
  const {
    countCanonicalCookieObservations,
    countCanonicalNetworkEvents,
    deriveApplicablePolicyCoverageComplete,
    deriveCriticalCoverageLimitationKeys
  } = await loadLocalV2DagReport();
  assert.equal(countCanonicalCookieObservations([
    { cookieDomain: ".example.test", cookiePath: "/", cookieName: "session", operation: "set_cookie_header" },
    { cookieDomain: ".example.test", cookiePath: "/", cookieName: "session", operation: "browser_snapshot" },
    { cookieDomain: ".example.test", cookiePath: "/account", cookieName: "session", operation: "set_cookie_header" }
  ]), 2);
  assert.equal(countCanonicalCookieObservations([
    { cookieDomain: ".example.test", cookiePath: "/", cookieName: "cf_clearance", operation: "set_cookie_header" },
    { cookieDomain: "example.test", cookiePath: "/", cookieName: "cf_clearance", operation: "browser_snapshot" }
  ]), 1, "leading-dot domain formatting must not create a second cookie identity");
  assert.equal(countCanonicalNetworkEvents([
    { eventId: "net-1", requestUrl: "https://vendor.test/a" },
    { eventId: "net-1", requestUrl: "https://vendor.test/a" },
    { eventId: "net-2", requestUrl: "https://vendor.test/a" }
  ]), 2);
  assert.deepEqual(deriveCriticalCoverageLimitationKeys({
    applicablePolicyCoverageComplete: false,
    consentCoverageComplete: true,
    transportCoverageComplete: false
  }), ["transport_security_observation_incomplete", "applicable_privacy_policy_unresolved"]);
  assert.equal(deriveApplicablePolicyCoverageComplete({
    policySurfaceInspection: {
      outcome: "indeterminate_limited_coverage",
      coverageStatus: "limited",
      linkDiscoveryCoverageStatus: "limited",
      documentRetrievalCoverageStatus: "limited",
      inspectionCompleted: false,
      privacyPolicyObserved: false,
      observedSurfaceTypes: [],
      limitationKeys: ["policy_surface_inspection_runtime_failed"]
    },
    privacyPolicyPresent: false,
    unresolvedObservedPrivacyPolicyCandidateCount: 0
  }), false, "a failed policy module must not project an absent policy as complete coverage");
  assert.equal(deriveApplicablePolicyCoverageComplete({
    policySurfaceInspection: {
      outcome: "no_privacy_policy_observed_complete_coverage",
      coverageStatus: "complete",
      linkDiscoveryCoverageStatus: "complete",
      documentRetrievalCoverageStatus: "insufficient",
      inspectionCompleted: true,
      privacyPolicyObserved: false,
      observedSurfaceTypes: [],
      limitationKeys: []
    },
    privacyPolicyPresent: false,
    unresolvedObservedPrivacyPolicyCandidateCount: 0
  }), true, "a completed bounded negative search remains complete coverage");
  assert.equal(deriveApplicablePolicyCoverageComplete({
    policySurfaceInspection: {
      outcome: "no_privacy_policy_observed_complete_coverage",
      coverageStatus: "complete",
      linkDiscoveryCoverageStatus: "complete",
      documentRetrievalCoverageStatus: "insufficient",
      inspectionCompleted: true,
      privacyPolicyObserved: false,
      observedSurfaceTypes: [],
      limitationKeys: []
    },
    privacyPolicyPresent: false,
    unresolvedObservedPrivacyPolicyCandidateCount: 1
  }), false, "an observed privacy link whose document remains unresolved must retain limited policy coverage");
});

test("settled geometry with no controls resolves an earlier consent inventory timeout", async () => {
  const { reconcileConsentSurfaceInspectionWithGeometry } = await loadLocalV2DagReport();
  const bundle = {
    url: "https://example.test/",
    normalizedUrl: "https://example.test/",
    domSnapshots: [{
      capturedAtMs: 11_000,
      consentStateAtTime: "pre_consent",
      textExcerpt: "Example homepage content without a consent surface.",
      url: "https://www.example.test/",
    }],
  } as unknown as CanonicalEvidenceBundle;
  const inspection = reconcileConsentSurfaceInspectionWithGeometry(
    bundle,
    {
      artifactVersion: "consent_control_geometry.v1",
      pageUrl: "https://www.example.test/",
      candidates: [],
      containers: [],
      summary: {
        cmpDetected: false,
        confidence: 0.55,
        firstLayerAccept: false,
        firstLayerOptions: false,
        firstLayerReject: false,
        limitations: [],
      },
      access: { status: "loaded" },
    },
    {
      outcome: "indeterminate_limited_coverage",
      coverageStatus: "limited",
      inspectionCompleted: false,
      inspectedPreInteraction: true,
      consentSurfaceObserved: false,
      actionableControlObserved: false,
      observedAtMs: 10_000,
      evidenceSources: ["consent_ui_observation", "dom_snapshot", "visual_capture"],
      evidenceChannels: [],
      limitationKeys: [
        "consent_ui_capture_timed_out",
        "consent_surface_inspection_observation_incomplete",
        "consent_surface_inspection_settled_inventory_missing",
      ],
    } as never,
  );

  assert.equal(inspection.outcome, "no_surface_observed_complete_coverage");
  assert.equal(inspection.coverageStatus, "complete");
  assert.equal(inspection.inspectionCompleted, true);
  assert.equal(inspection.consentSurfaceObserved, false);
  assert.equal(inspection.actionableControlObserved, false);
  assert.deepEqual(inspection.limitationKeys, []);
});

test("classifies script loading, ad collection, and identifier synchronization separately", async () => {
  const { classifyRetainedRequestActivity, retainedRequestEssentiality } = await loadLocalV2DagReport();
  assert.equal(classifyRetainedRequestActivity({
    category: "advertising",
    collectionEndpointObserved: false,
    url: "https://securepubads.g.doubleclick.net/tag/js/gpt.js"
  }), "library");
  assert.equal(classifyRetainedRequestActivity({
    category: "advertising",
    collectionEndpointObserved: true,
    url: "https://securepubads.g.doubleclick.net/gampad/ads"
  }), "ad_request");
  assert.equal(classifyRetainedRequestActivity({
    category: "advertising",
    collectionEndpointObserved: true,
    regulatoryRelevance: ["identifier_sync"],
    url: "https://sync.example.test/user_sync"
  }), "identifier_synchronization");
  for (const url of [
    "https://cm.g.doubleclick.net/pixel",
    "https://am-match.taboola.com/pixel",
    "https://ats.rlcdn.com/ats",
    "https://nbcuni.demdex.net/event",
    "https://gum.criteo.com/pixel"
  ]) {
    assert.equal(classifyRetainedRequestActivity({
      category: "advertising",
      collectionEndpointObserved: true,
      resourceType: "fetch",
      url
    }), "identifier_synchronization", `${url} is a canonical ID-sync endpoint`);
  }
  assert.equal(classifyRetainedRequestActivity({
    category: "analytics",
    collectionEndpointObserved: false,
    resourceType: "script",
    url: "https://cloud.umami.is/script.js"
  }), "library", "loading the bounded analytics library is not collection evidence");
  assert.equal(classifyRetainedRequestActivity({
    category: "analytics",
    collectionEndpointObserved: false,
    resourceType: "fetch",
    url: "https://gateway.umami.is/api/send"
  }), "tracker_beacon", "a canonical vendor fetch endpoint is collection evidence");
  // Retained production scan 02c70240-c2b3-402d-99d7-75233b670b28:
  // /async/spotlightcarousel was incorrectly classified by the substring sync/.
  assert.equal(classifyRetainedRequestActivity({ category: "analytics",
    collectionEndpointObserved: false, resourceType: "xhr",
    url: "https://www.universiteitleiden.nl/async/spotlightcarousel?redacted=1"
  }), "library");
  assert.equal(retainedRequestEssentiality("library"), "unknown");
  assert.equal(retainedRequestEssentiality("ad_request"), "non_essential");
});

test("segments auxiliary authorization and callback navigation from the primary page assessment", async () => {
  const { isPrimaryAssessmentRuntimeEvent } = await loadLocalV2DagReport();
  const pageUrl = "https://journal.example/";
  assert.equal(isPrimaryAssessmentRuntimeEvent({ topLevelUrl: pageUrl, requestUrl: "https://ad.doubleclick.net/activity" }, pageUrl), true);
  assert.equal(isPrimaryAssessmentRuntimeEvent({ topLevelUrl: "https://id.publisher.example/as/authorization.oauth2", requestUrl: "https://cdn.example/sdk.js" }, pageUrl), false);
  assert.equal(isPrimaryAssessmentRuntimeEvent({ documentUrl: "https://www.journal.example/callback?code=redacted", cookieName: "SESSION" }, pageUrl), false);
});

test("reports distinct cookies, timed writes, periodic snapshots, and initial snapshots separately", async () => {
  const { summarizeRuntimeCookieEvidenceCounts } = await loadLocalV2DagReport();
  const counts = summarizeRuntimeCookieEvidenceCounts([
    { consentStateAtTime: "pre_consent", cookieName: "session", cookieDomain: ".example.test", cookiePath: "/", operation: "set_cookie_header" },
    { consentStateAtTime: "pre_consent", cookieName: "session", cookieDomain: ".example.test", cookiePath: "/", operation: "initial_cookie_snapshot" },
    { consentStateAtTime: "pre_consent", cookieName: "_gcl_au", cookieDomain: ".example.test", cookiePath: "/", operation: "browser_snapshot", timestampMs: 12000 },
    { consentStateAtTime: "post_consent", cookieName: "later", cookieDomain: ".example.test", cookiePath: "/", operation: "document_cookie" }
  ]);
  assert.deepEqual(counts, {
    distinctCookieCount: 3,
    distinctPreConsentCookieCount: 2,
    timedCookieWriteCount: 2,
    timedPreConsentCookieWriteCount: 1,
    initialCookieSnapshotCount: 1,
    periodicCookieSnapshotCount: 1
  });
});

test("requires a concrete canonical host, request, cookie, or runtime signature for retained vendor rows", async () => {
  const { hasConcreteCanonicalVendorAnchor } = await loadLocalV2DagReport();

  assert.equal(hasConcreteCanonicalVendorAnchor({
    basis: ["canonical_product_label"],
    confidence: 0.8,
    entity: "bombora",
    matchedHostnames: ["yandex.ru"],
    matchedUrls: ["https://yandex.ru/sync_cookie_image_check"],
    observationId: "label-only-bombora",
    product: "Bombora Visitor Insights",
    purpose: "advertising",
    vendor: "Bombora"
  } as never), false);
  assert.equal(hasConcreteCanonicalVendorAnchor({
    basis: ["cookie_name_match"],
    confidence: 0.95,
    entity: "Yandex LLC",
    matchedCookieNames: ["_ym_uid"],
    matchedHostnames: ["life.ru"],
    observationId: "concrete-yandex-metrica",
    product: "Yandex Metrica",
    purpose: "analytics",
    vendor: "Yandex"
  } as never), true);

  const facebookPagePluginUrl = "https://www.facebook.com/plugins/page.php?href=https%3A%2F%2Fexample.test";
  assert.equal(hasConcreteCanonicalVendorAnchor({
    basis: ["meta_pixel_endpoint_or_cookie", "hostname_match"],
    confidence: 0.96,
    entity: "Meta Platforms, Inc.",
    matchedHostnames: ["www.facebook.com"],
    matchedUrls: [facebookPagePluginUrl],
    observationId: "stale-meta-pixel",
    product: "Meta Pixel",
    purpose: "advertising",
    vendor: "Meta"
  } as never), false);
  assert.equal(hasConcreteCanonicalVendorAnchor({
    basis: ["facebook_page_plugin_embed", "url_pattern_match"],
    confidence: 0.99,
    entity: "Meta Platforms, Inc.",
    matchedHostnames: ["www.facebook.com"],
    matchedUrls: [facebookPagePluginUrl],
    observationId: "facebook-page-plugin",
    product: "Facebook Page Plugin",
    purpose: "infrastructure",
    vendor: "Facebook"
  } as never), true);
});

function syntheticPngHeader(width: number, height: number, byteSize = 1024) {
  const buffer = Buffer.alloc(byteSize);
  Buffer.from("89504e470d0a1a0a", "hex").copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write("IHDR", 12, "ascii");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function makeScanRecord(overrides: Partial<ScanDetailResponse> = {}): ScanDetailResponse {
  return {
    events: [],
    pageEvidence: [],
    policyEnrichment: [],
    policyReviewQueue: [],
    preconsentViolations: [],
    primaryPolicyEnrichment: null,
    runtimeArtifacts: {},
    scan: {
      completedAt: "2026-06-17T13:14:02.000Z",
      createdAt: "2026-06-17T13:13:50.000Z",
      displayCreatedAt: "2026-06-17T13:13:50.000Z",
      displayStatus: "completed",
      domainHostname: "caltech.edu",
      domainId: null,
      errorMessage: null,
      executionSummary: null,
      id: "94d8855d-0347-4d5d-9bb1-b60f1cccc8fd",
      pagesRequested: 1,
      pagesScanned: 0,
      scanConfigJson: {
        hostname: "caltech.edu",
        normalizedUrl: "https://caltech.edu/",
        processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
        execution: {
          v2DagParallel: {
            artifactOnly: true,
            localOnly: true,
            profile: "standard",
            productionFindingIntegration: false
          }
        }
      },
      scanFromLabel: "Cloud",
      scanFromValue: "cloud",
      scanType: "full",
      startedAt: "2026-06-17T13:13:50.000Z",
      status: "completed"
    },
    signals: [],
    snapshot: {},
    trackerVendors: [],
    validationFindings: [],
    ...overrides
  } as ScanDetailResponse;
}

test("GPC response projection preserves the typed assessment without legal reinterpretation", async () => {
  const { gpcActivityComparisonFixture } = await import("../../../../packages/certscore-contracts/src/test-fixtures/gpc-activity-comparison");
  const { buildGpcResponseRuntimeProjection } = await loadLocalV2DagReport();
  const unchangedDelta = {
    baselineCount: 1,
    gpcCount: 1,
    countDelta: 0,
    baselineOnly: [],
    gpcOnly: [],
    shared: ["retained_identity"],
  };
  const assessment = {
    contractVersion: "certscore.gpc-response-assessment.v1" as const,
    generatedAt: "2026-08-20T12:00:00.000Z",
    status: "no_observable_response" as const,
    findingTitle: "No observable GPC response" as const,
    scoreEffect: "none" as const,
    legalInterpretation: "not_assessed" as const,
    comparison: {
      comparable: true,
      protocol: "passive_baseline_with_sec_gpc" as const,
      baselineArtifact: { lane: "runtime_evidence" as const, sha256: "a".repeat(64), sizeBytes: 100, uri: "s3://evidence/baseline.json" },
      gpcArtifact: { lane: "gpc_observation" as const, sha256: "b".repeat(64), sizeBytes: 100, uri: "s3://evidence/gpc.json" },
      enabledProof: { secGpcHeaderValue: "1" as const, requestsWithSecGpc: 2, requestEventIds: ["gpc-1", "gpc-2"], navigatorGlobalPrivacyControl: true as const },
      deltas: {
        cookies: unchangedDelta,
        trackers: unchangedDelta,
        advertisingOrMeasurementActivity: unchangedDelta,
        consentOrCmpBehavior: unchangedDelta,
      },
      evidenceRefs: ["s3://evidence/baseline.json", "s3://evidence/gpc.json"],
      limitationKeys: [],
    },
  } as CanonicalEvidenceBundle["gpcResponseAssessment"];

  assert.deepEqual(buildGpcResponseRuntimeProjection({}), {});
  assert.deepEqual(buildGpcResponseRuntimeProjection({ gpcResponseAssessment: assessment }), {
    gpcResponseAssessment: assessment,
    gpc_response_assessment: assessment,
  });
  const comparison = gpcActivityComparisonFixture();
  const input = { scanId: comparison.scanId, gpcResponseAssessment: assessment, gpcActivityComparison: comparison };
  assert.deepEqual(buildGpcResponseRuntimeProjection(input).gpcActivityComparison, comparison);
  assert.equal(buildGpcResponseRuntimeProjection({ ...input, scanId: "other-scan" }).gpcActivityComparison, undefined);
  assert.equal(buildGpcResponseRuntimeProjection({ ...input, gpcActivityComparison: { ...comparison,
    sourceHashes: { baseline: "c".repeat(64), gpc: "b".repeat(64) } } }).gpcActivityComparison, undefined);
});

function completedConsentGeometryFixture(input: {
  cmpName?: string;
  controls: Array<{
    actionType: "accept_all" | "reject_all" | "manage_preferences";
    label: string;
  }>;
  pageUrl: string;
}) {
  return {
    artifactVersion: "consent_control_geometry.v1",
    pageUrl: input.pageUrl,
    candidates: input.controls.map((control, index) => ({
      ...control,
      boundingBox: {
        bottom: 180 + index * 50,
        height: 40,
        left: 100,
        right: 300,
        top: 140 + index * 50,
        width: 200,
        x: 100,
        y: 140 + index * 50,
      },
      decisionStatus: "confirmed_visible",
      enabled: true,
      frameContext: {
        frameKind: "main_frame",
        frameUrl: input.pageUrl,
      },
      intersectsViewport: true,
      layer: "first_layer",
      tagName: "button",
    })),
    containers: [{
      layer: "first_layer",
      textExcerpt: "Cookie consent preferences",
    }],
    summary: {
      cmpDetected: Boolean(input.cmpName),
      cmpName: input.cmpName,
      confidence: 0.95,
      firstLayerAccept: input.controls.some((control) => control.actionType === "accept_all"),
      firstLayerOptions: input.controls.some((control) => control.actionType === "manage_preferences"),
      firstLayerReject: input.controls.some((control) => control.actionType === "reject_all"),
      limitations: [],
    },
    access: { status: "loaded" },
  };
}

test("getLocalV2DagReportInput reads Lambda scan artifact URI from retained result event", async () => {
  const { getLocalV2DagReportInput } = await loadLocalV2DagReport();
  const input = getLocalV2DagReportInput(makeScanRecord({
    events: [
      {
        createdAt: "2026-06-17T13:14:02.000Z",
        eventType: "v2_lambda_result.received",
        id: "event-1",
        message: "Local v2 DAG Lambda returned a completed artifact-only result.",
        metadataJson: {
          artifactAccess: {
            productionReadMode: "verified_s3"
          },
          artifactOnly: true,
          artifactMetadata: {
            manifestUri: {
              sha256: "manifest-sha256",
              sizeBytes: 456
            },
            scanArtifactUri: {
              sha256: "scan-sha256",
              sizeBytes: 123
            }
          },
          artifactPointers: {
            manifestUri: "s3://certscore-v2-dag-local-artifacts-199536052647-eu-central-1/v2-dag-lambda/local/manifest.json",
            scanArtifactUri: "s3://certscore-v2-dag-local-artifacts-199536052647-eu-central-1/v2-dag-lambda/local/scan.json"
          },
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          productionFindingIntegration: false
        }
      }
    ],
    scan: {
      ...makeScanRecord().scan,
      scanConfigJson: {
        hostname: "caltech.edu",
        normalizedUrl: "https://caltech.edu/",
        processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
        execution: {
          v2DagLambda: {
            resultQueueUrl: "https://sqs.eu-west-1.amazonaws.com/123/ie-results"
          },
          v2DagParallel: {
            artifactOnly: true,
            localOnly: true,
            profile: "standard",
            productionFindingIntegration: false
          }
        }
      }
    }
  }));

  assert.equal(
    input?.scanArtifactUri,
    "s3://certscore-v2-dag-local-artifacts-199536052647-eu-central-1/v2-dag-lambda/local/scan.json"
  );
  assert.equal(input?.outDir, null);
  assert.equal(input?.profile, "standard");
  assert.equal(input?.lambdaResultQueueUrl, "https://sqs.eu-west-1.amazonaws.com/123/ie-results");
  assert.equal(input?.scanArtifactSha256, "scan-sha256");
  assert.equal(input?.scanArtifactSizeBytes, 123);
  assert.equal(input?.manifestArtifactSha256, "manifest-sha256");
  assert.equal(input?.manifestArtifactSizeBytes, 456);
});

test("getLocalV2DagReportInput rejects new verified-S3 pointers without checksums", async () => {
  const { getLocalV2DagReportInput } = await loadLocalV2DagReport();
  const input = getLocalV2DagReportInput(makeScanRecord({
    events: [
      {
        createdAt: "2026-07-10T13:14:02.000Z",
        eventType: "v2_lambda_result.received",
        id: "event-unverified",
        message: "Unverifiable result.",
        metadataJson: {
          artifactAccess: { productionReadMode: "verified_s3" },
          artifactOnly: true,
          artifactPointers: { scanArtifactUri: "s3://certscore-artifacts/scan/bundle.json" },
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          productionFindingIntegration: false
        }
      }
    ]
  }));

  assert.equal(input?.scanArtifactUri, null);
});

test("resolveLocalV2DagVisualEvidencePointer resolves a mirrored screenshot without reading the canonical bundle", async () => {
  const { resolveLocalV2DagVisualEvidencePointer } = await loadLocalV2DagReport();
  const scanId = "94d8855d-0347-4d5d-9bb1-b60f1cccc8fd";
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/direct-visual-evidence-"));
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await writeFile(path.join(outDir, "screenshot-pre-consent.png"), syntheticPngHeader(1366, 900));
    await writeFile(path.join(outDir, "LocalV2DagLambdaManifest.json"), JSON.stringify({
      auxiliaryArtifacts: [{
        fileName: "screenshot-pre-consent.png",
        sha256: "a".repeat(64),
        sizeBytes: 1024,
        uri: `s3://certscore-v2-dag-local-artifacts-eu-west-1-199536052647/v2-dag-lambda/local/${scanId}/auxiliary/screenshot-pre-consent.png`
      }]
    }));

    const scanRecord = makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        id: scanId,
        scanConfigJson: {
          ...makeScanRecord().scan.scanConfigJson,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    });

    assert.deepEqual(
      await resolveLocalV2DagVisualEvidencePointer(scanRecord, "local_v2:screenshot_pre_consent"),
      {
        bucket: null,
        id: "local_v2:screenshot_pre_consent",
        key: `local-v2-dag-scans/${scanId}/screenshot-pre-consent.png`,
        mimeType: "image/png",
        status: "available"
      }
    );
    assert.equal(
      await resolveLocalV2DagVisualEvidencePointer(scanRecord, "local_v2:unknown_screenshot"),
      null,
      "unrecognized artifact IDs must not be converted into storage paths"
    );
    assert.equal(
      await resolveLocalV2DagVisualEvidencePointer(scanRecord, "toString"),
      null,
      "inherited object properties must not be accepted as artifact IDs"
    );
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("resolveLocalV2DagVisualEvidencePointer resolves the local full-page JPEG artifact", async () => {
  const { resolveLocalV2DagVisualEvidencePointer } = await loadLocalV2DagReport();
  const scanId = "8f3f4d54-3137-4f3b-a0d4-4bdcfb8f94f3";
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/full-page-jpeg-"));
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await writeFile(path.join(outDir, "screenshot-pre-consent-full-page.jpg"), Buffer.from("jpeg"));

    const scanRecord = makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        id: scanId,
        scanConfigJson: {
          ...makeScanRecord().scan.scanConfigJson,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    });

    assert.deepEqual(
      await resolveLocalV2DagVisualEvidencePointer(scanRecord, "local_v2:screenshot_pre_consent_full_page"),
      {
        bucket: null,
        id: "local_v2:screenshot_pre_consent_full_page",
        key: `local-v2-dag-scans/${scanId}/screenshot-pre-consent-full-page.jpg`,
        mimeType: "image/jpeg",
        status: "available"
      }
    );
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("verified S3 fallback enforces Lambda artifact checksum and size", async () => {
  const {
    classifyPolicyTextArtifactVerificationFailure,
    verifyLocalV2DagLambdaArtifactBody,
  } = await loadLocalV2DagReport();
  const body = Buffer.from('{"schemaVersion":"certscore.v2.canonical-evidence-bundle.v1"}');
  const sha256 = createHash("sha256").update(body).digest("hex");

  assert.equal(verifyLocalV2DagLambdaArtifactBody({
    body,
    expectedSha256: sha256,
    expectedSizeBytes: body.byteLength
  }), body);
  assert.throws(() => verifyLocalV2DagLambdaArtifactBody({
    body,
    expectedSha256: "0".repeat(64),
    expectedSizeBytes: body.byteLength
  }), /checksum mismatch/);
  assert.throws(() => verifyLocalV2DagLambdaArtifactBody({
    body,
    expectedSha256: sha256,
    expectedSizeBytes: body.byteLength + 1
  }), /size mismatch/);
  assert.equal(
    classifyPolicyTextArtifactVerificationFailure(
      new Error("Local v2 DAG Lambda S3 artifact checksum mismatch."),
      "s3",
    ),
    "policy_text_artifact_checksum_mismatch",
  );
  assert.equal(
    classifyPolicyTextArtifactVerificationFailure(
      new Error("Local v2 DAG Lambda S3 artifact size mismatch."),
      "s3",
    ),
    "policy_text_artifact_size_mismatch",
  );
  assert.equal(
    classifyPolicyTextArtifactVerificationFailure(
      new Error("Policy text artifact metadata is missing or outside the retained size bound."),
      "s3",
    ),
    "policy_text_artifact_pointer_metadata_invalid",
  );
  assert.equal(
    classifyPolicyTextArtifactVerificationFailure(new Error("S3 request failed."), "s3"),
    "policy_text_artifact_fetch_failed",
  );
});

test("getLocalV2DagReportInput ignores Lambda events that would enable production finding integration", async () => {
  const { getLocalV2DagReportInput } = await loadLocalV2DagReport();
  const input = getLocalV2DagReportInput(makeScanRecord({
    events: [
      {
        createdAt: "2026-06-17T13:14:02.000Z",
        eventType: "v2_lambda_result.received",
        id: "event-1",
        message: "Unexpected result.",
        metadataJson: {
          artifactOnly: true,
          artifactPointers: {
            scanArtifactUri: "s3://bucket/key.json"
          },
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          productionFindingIntegration: true
        }
      }
    ]
  }));

  assert.equal(input?.scanArtifactUri, null);
});

test("inferS3ArtifactRegion follows the regional Lambda artifact bucket", async () => {
  const { inferS3ArtifactRegion } = await loadLocalV2DagReport();

  assert.equal(
    inferS3ArtifactRegion("certscore-v2-dag-local-artifacts-eu-central-1-199536052647"),
    "eu-central-1"
  );
  assert.equal(
    inferS3ArtifactRegion("certscore-v2-dag-local-artifacts-eu-west-1-199536052647"),
    "eu-west-1"
  );
  assert.equal(
    inferS3ArtifactRegion("certscore-v2-dag-local-artifacts-us-west-1-199536052647"),
    "us-west-1"
  );
  assert.equal(
    inferS3ArtifactRegion("certscore-v2-dag-local-artifacts-us-west-2-199536052647"),
    "us-west-2"
  );
  assert.equal(inferS3ArtifactRegion("certscore-v2-dag-local-artifacts"), "eu-central-1");
});

test("shouldAttemptLocalV2DagLambdaResultRefresh keeps web pages out of SQS result ingestion", async () => {
  const { shouldAttemptLocalV2DagLambdaResultRefresh } = await loadLocalV2DagReport();
  const nowMs = Date.parse("2026-06-17T13:14:20.000Z");
  const baseScan = makeScanRecord().scan;

  assert.equal(
    shouldAttemptLocalV2DagLambdaResultRefresh(makeScanRecord({
      scan: {
        ...baseScan,
        completedAt: null,
        startedAt: "2026-06-17T13:13:50.000Z",
        status: "running"
      }
    }), nowMs),
    false
  );

  assert.equal(
    shouldAttemptLocalV2DagLambdaResultRefresh(makeScanRecord({
	    scan: {
	      ...baseScan,
	      completedAt: null,
	      startedAt: "2026-06-17T13:14:16.000Z",
	      status: "running"
	    }
	  }), nowMs),
    false
  );

  assert.equal(shouldAttemptLocalV2DagLambdaResultRefresh(makeScanRecord(), nowMs), false);
  assert.equal(
    shouldAttemptLocalV2DagLambdaResultRefresh(makeScanRecord({
      events: [
        {
          createdAt: "2026-06-17T13:14:02.000Z",
          eventType: "v2_lambda_result.received",
          id: "event-1",
          message: "Local v2 DAG Lambda returned a completed artifact-only result.",
          metadataJson: {
            artifactOnly: true,
            artifactPointers: {
              scanArtifactUri: "s3://bucket/key.json"
            },
            processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
            productionFindingIntegration: false
          }
        }
      ],
      scan: {
        ...baseScan,
        completedAt: null,
        status: "running"
      }
    }), nowMs),
    false
  );
});

test("tryRefreshLocalV2DagLambdaResult does not poll SQS from report pages", async () => {
  const {
    resetLocalV2DagLambdaResultRefreshStateForTest,
    tryRefreshLocalV2DagLambdaResult
  } = await loadLocalV2DagReport();
  resetLocalV2DagLambdaResultRefreshStateForTest();

  const nowMs = Date.parse("2026-06-17T13:14:20.000Z");
  const baseScan = makeScanRecord().scan;
  const scanRecord = makeScanRecord({
    scan: {
      ...baseScan,
      completedAt: null,
      startedAt: "2026-06-17T13:13:50.000Z",
      status: "running"
    }
  });
  let pollCount = 0;
  const pollResultQueue = async () => {
    pollCount += 1;
    return { handled: 0 };
  };

  assert.equal(await tryRefreshLocalV2DagLambdaResult(scanRecord, { nowMs, pollResultQueue }), false);
  assert.equal(await tryRefreshLocalV2DagLambdaResult(scanRecord, { nowMs: nowMs + 4_000, pollResultQueue }), false);
  assert.equal(await tryRefreshLocalV2DagLambdaResult(scanRecord, { nowMs: nowMs + 6_000, pollResultQueue }), false);
  assert.equal(pollCount, 0);

  resetLocalV2DagLambdaResultRefreshStateForTest();
});

test("dedupePolicySurfaces collapses equivalent privacy URLs before report projection", async () => {
  const { dedupePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "privacy-relative",
      surfaceType: "privacy_policy",
      url: "/privacy",
      title: "Privacy center",
      confidence: 0.76,
      textExcerpt: "Privacy policy text"
    },
    {
      observationId: "privacy-www",
      surfaceType: "privacy_policy",
      url: "https://www.cnn.com/privacy",
      title: "Privacy center",
      confidence: 0.76,
      textExcerpt: "Privacy policy text"
    },
    {
      observationId: "terms",
      surfaceType: "terms",
      url: "/terms",
      confidence: 0.45,
      status: "fetched",
      textExcerpt: "Terms of service text"
    }
  ] as never, "https://cnn.com/");

  assert.deepEqual(
    surfaces.map((row) => ({ pageUrl: row.pageUrl, type: row.surface.surfaceType })),
    [
      { pageUrl: "https://cnn.com/privacy", type: "privacy_policy" },
      { pageUrl: "https://cnn.com/terms", type: "terms" }
    ]
  );
});

test("dedupePolicySurfaces canonicalizes locale aliases and separates cookie preferences", async () => {
  const { dedupePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "cookie-direct",
      surfaceType: "cookie_policy",
      url: "https://www.amazon.de/gp/help/customer/display.html?nodeId=201890250",
      title: "Cookie policy",
      confidence: 0.76,
      textExcerpt: "Cookie policy text"
    },
    {
      observationId: "cookie-locale-alias",
      surfaceType: "cookie_policy",
      url: "https://www.amazon.de/-/en/gp/help/customer/display.html?nodeId=201890250",
      title: "Cookie policy",
      confidence: 0.76,
      textExcerpt: "Cookie policy text"
    },
    {
      observationId: "cookie-preferences",
      surfaceType: "cookie_policy",
      url: "https://www.amazon.de/privacyprefs/customize?language=en&oCT=ads",
      title: "Privacy preferences",
      confidence: 0.82,
      textExcerpt: "Cookie preferences"
    }
  ] as never, "https://amazon.de/");

  assert.equal(surfaces.length, 2);
  assert.deepEqual(
    surfaces.map((row) => ({
      pageUrl: row.pageUrl,
      type: row.surface.surfaceType,
      aliases: row.aliasUrls
    })),
    [
      {
        pageUrl: "https://amazon.de/gp/help/customer/display.html?nodeId=201890250",
        type: "cookie_policy",
        aliases: [
          "https://www.amazon.de/gp/help/customer/display.html?nodeId=201890250",
          "https://www.amazon.de/-/en/gp/help/customer/display.html?nodeId=201890250"
        ]
      },
      {
        pageUrl: "https://amazon.de/privacyprefs/customize?language=en&oCT=ads",
        type: "cookie_settings",
        aliases: ["https://www.amazon.de/privacyprefs/customize?language=en&oCT=ads"]
      }
    ]
  );
});

test("cookie policy reports preserve an observed footer link's discovery source", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { gpcRuntimeFixture } = await import("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const record = makeScanRecord();
  const bundle = gpcRuntimeFixture({ enabled: false, url: "https://caltech.edu/" }) as CanonicalEvidenceBundle;
  const url = "https://caltech.edu/cookies";
  for (const [discoveryMethod, linkObservationState, directlyLinkedFromScannedPage, expectedGuessedOnly] of [
    ["footer_link", "observed", true, false],
    ["footer_link", "candidate", false, true],
    ["guessed_common_path", "not_observed", false, true],
  ] as const) {
    const detail = buildMaterializedLocalV2Detail(record, {
      ...bundle,
      scanId: record.scan.id,
      policySurfaceObservations: [policySurfaceObservationSchema.parse({
        observationId: "cookie-document", surfaceType: "cookie_policy", url, normalizedUrl: url,
        discoveryMethod, linkObservationState, directlyLinkedFromScannedPage,
        status: "fetched", documentFetchState: "fetched", documentEvaluationState: "usable",
        documentRole: "policy_document", documentRoleReasonCodes: ["substantive_cookie_policy_body_retained"],
        targetRelationship: "target_controller", title: "Cookie Policy", confidence: 0.95,
        textExcerpt: "We use session cookies to remember your preferences and analytics cookies to measure site usage. Session cookies expire when the browser closes. You can manage optional cookies in your browser settings.",
      })],
    });
    const report = buildCanonicalGdprEprivacyShadowProjection(detail);
    const finding = report.unifiedFindings.find(row => row.unifiedFindingId === "cookie_policy_present");
    assert.ok(finding?.evidence);
    assert.equal(finding.evidence.flags?.includes("guessed_only") ?? false, expectedGuessedOnly, `${discoveryMethod}: ${linkObservationState}`);
    assert.ok(finding.evidence.sourceUrls?.includes(url));
  }
});

test("dedupePolicySurfaces rejects IMOU 404 evidence and preserves typed semantic policy fragments", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "broken-regional-policy",
      surfaceType: "privacy_policy",
      normalizedUrl: "https://www.imou.com/uk/404",
      status: "fetched",
      confidence: 0.99,
      textExcerpt: "Ops, the page slips away. Back Home Products Support Privacy Policy Cookie Policy."
    },
    {
      observationId: "canonical-privacy",
      surfaceType: "privacy_policy",
      normalizedUrl: "https://www.imou.com/na/policy#privacy-policy",
      status: "fetched",
      confidence: 0.99,
      lastUpdatedText: "Last modified: 2022-01-19",
      textExcerpt: "IMOU privacy policy explains how the controller processes personal data and how to contact its privacy team."
    },
    {
      observationId: "canonical-cookie",
      surfaceType: "cookie_policy",
      normalizedUrl: "https://www.imou.com/na/policy#cookie-policy",
      status: "fetched",
      confidence: 0.99,
      textExcerpt: "IMOU cookie policy explains the cookies used by the website. Essential session cookies support requested services; optional analytics cookies measure visits and can be managed through the cookie settings."
    }
  ] as never, "https://www.imou.com/");

  assert.deepEqual(surfaces.map((row) => row.pageUrl), [
    "https://imou.com/policy#privacy-policy",
    "https://imou.com/policy#cookie-policy"
  ]);
  assert.deepEqual(
    summarizePolicySurfaces(surfaces, "imou.com").policyLastUpdatedTexts,
    ["Last modified: 2022-01-19"]
  );
});

test("dedupePolicySurfaces suppresses failed common-path privacy guesses", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "caltech-privacy",
      surfaceType: "privacy_policy",
      url: "/privacy",
      normalizedUrl: "https://caltech.edu/privacy",
      discoveryMethod: "guessed_common_path",
      status: "failed",
      fetchable: true,
      confidence: 0.58
    },
    {
      observationId: "caltech-privacy-policy",
      surfaceType: "privacy_policy",
      url: "/privacy-policy",
      normalizedUrl: "https://caltech.edu/privacy-policy",
      discoveryMethod: "guessed_common_path",
      status: "failed",
      fetchable: true,
      confidence: 0.58
    },
    {
      observationId: "caltech-privacy-notice",
      surfaceType: "privacy_policy",
      url: "/privacy-notice",
      normalizedUrl: "https://caltech.edu/privacy-notice",
      discoveryMethod: "guessed_common_path",
      status: "failed",
      fetchable: true,
      confidence: 0.58
    }
  ] as never, "https://caltech.edu/");

  assert.deepEqual(surfaces, []);
  const summary = summarizePolicySurfaces(surfaces, "caltech.edu", {
    discoveredPolicySurfaces: [
      {
        observationId: "caltech-privacy",
        surfaceType: "privacy_policy",
        url: "/privacy",
        normalizedUrl: "https://caltech.edu/privacy",
        discoveryMethod: "guessed_common_path",
        status: "failed",
        fetchable: true,
        confidence: 0.58
      }
    ] as never
  });
  assert.equal(summary.policySurfaceCount, 0);
  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.privacyPolicyDiscovered, false);
  assert.deepEqual(summary.privacyPolicyUrls, []);
  assert.deepEqual(summary.discoveredPrivacyPolicyUrls, []);
});

test("dedupePolicySurfaces keeps the strongest fetched privacy document over weaker candidates", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "weak-candidate",
      surfaceType: "privacy_policy",
      url: "/privacy",
      normalizedUrl: "https://example.edu/privacy",
      discoveryMethod: "guessed_common_path",
      status: "candidate",
      fetchable: true,
      confidence: 0.9
    },
    {
      observationId: "fetched-notice",
      surfaceType: "privacy_policy",
      url: "https://www.example.edu/privacy-notice",
      normalizedUrl: "https://www.example.edu/privacy-notice",
      discoveryMethod: "footer_link",
      status: "fetched",
      fetchable: true,
      confidence: 0.7,
      textExcerpt: "Privacy Notice. We explain controller contact, processing purposes, legal basis, retention, rights, and international transfers.",
      observedTopics: ["controller_contact", "processing_purposes", "legal_basis", "data_retention", "data_subject_rights", "international_transfers"]
    }
  ] as never, "https://example.edu/");

  assert.deepEqual(
    surfaces.map((row) => ({ pageUrl: row.pageUrl, status: row.surface.status, type: row.surface.surfaceType })),
    [{ pageUrl: "https://example.edu/privacy-notice", status: "fetched", type: "privacy_policy" }]
  );
  const summary = summarizePolicySurfaces(surfaces, "example.edu");
  assert.equal(summary.policySurfaceCount, 1);
  assert.equal(summary.privacyPolicyPresent, true);
  assert.deepEqual(summary.privacyPolicyUrls, ["https://example.edu/privacy-notice"]);
});

test("summarizePolicySurfaces limits Article 13 aggregation to target-relevant privacy notices", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "google-policy",
      surfaceType: "privacy_policy",
      url: "https://policies.google.com/privacy",
      confidence: 0.95,
      textExcerpt: "Google Privacy Policy. We retain data and explain legal basis.",
      observedTopics: ["legal_basis", "data_retention"],
      article13DisclosureSignals: [
        {
          disclosureType: "legal_basis",
          status: "observed",
          evidenceText: "Google legal basis",
          confidence: 0.9,
          source: "deterministic"
        }
      ]
    },
    {
      observationId: "trustarc-seal",
      surfaceType: "privacy_policy",
      url: "https://privacy.truste.com/privacy-seal/example",
      confidence: 0.8,
      textExcerpt: "TrustArc certification program.",
      observedTopics: ["controller_contact"]
    },
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://www.webmd.com/about-webmd-policies/about-privacy-policy",
      confidence: 0.9,
      textExcerpt: "WebMD Privacy Policy. You may exercise your rights to access and erasure.",
      observedTopics: ["data_subject_rights"],
      article13DisclosureSignals: [
        {
          disclosureType: "data_subject_rights",
          status: "observed",
          evidenceText: "You may exercise your rights to access and erasure.",
          confidence: 0.88,
          source: "deterministic"
        }
      ]
    },
    {
      observationId: "target-cookie",
      surfaceType: "cookie_policy",
      url: "https://www.webmd.com/cookie-policy",
      confidence: 0.9,
      textExcerpt: "Cookie Policy. Analytics partners.",
      observedTopics: ["analytics", "recipients_or_vendor_categories"],
      article13DisclosureSignals: [
        {
          disclosureType: "recipients_or_vendor_categories",
          status: "observed",
          evidenceText: "Analytics partners.",
          confidence: 0.8,
          source: "deterministic"
        }
      ]
    }
  ] as never, "https://www.webmd.com/");

  const summary = summarizePolicySurfaces(surfaces, "webmd.com");

  assert.deepEqual(summary.privacyPolicyUrls, ["https://webmd.com/about-webmd-policies/about-privacy-policy"]);
  assert.deepEqual(summary.observedTopics, ["data_subject_rights"]);
  assert.deepEqual(summary.article13DisclosureTypesObserved, ["data_subject_rights"]);
  assert.equal(summary.privacyPolicyPresent, true);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "thin");
  assert.equal(summary.policyTextExtractionHealth.minimumTextLengthRequired, 500);
  assert.equal(summary.policyTextExtractionHealth.policySurfaceObserved, true);
  assert.equal(summary.policyTextExtractionHealth.policyUrlRetained, true);
  assert.equal(summary.policy_text_extraction_health.policyTextExtractionStatus, "thin");
  assert.doesNotMatch(summary.retainedPrivacyPolicyTextExcerpt, /Google Privacy Policy|Cookie Policy|TrustArc/i);
});

test("summarizePolicySurfaces does not credit external vendor policies as first-party privacy notices", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "google-privacy",
      surfaceType: "privacy_policy",
      url: "https://policies.google.com/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: "Google Privacy Policy. We explain how Google collects and uses data.",
      observedTopics: ["controller_contact", "processing_purposes"],
      article13DisclosureSignals: [
        {
          disclosureType: "controller_contact",
          status: "observed",
          evidenceText: "Google LLC is the controller for this Google service.",
          confidence: 0.9,
          source: "deterministic"
        }
      ]
    },
    {
      observationId: "google-terms",
      surfaceType: "terms",
      url: "https://policies.google.com/terms",
      confidence: 0.9,
      status: "fetched",
      textExcerpt: "Google Terms of Service."
    }
  ] as never, "https://playsport.cc/");

  const summary = summarizePolicySurfaces(surfaces, "playsport.cc");

  assert.equal(summary.policySurfaceCount, 2);
  assert.equal(summary.privacyPolicyPresent, false);
  assert.deepEqual(summary.privacyPolicyUrls, []);
  assert.deepEqual(summary.observedTopics, []);
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
  assert.equal(summary.policyTextExtractionHealth.policySurfaceObserved, false);
  assert.equal(summary.policyTextExtractionHealth.policyUrlRetained, false);
});

test("summarizePolicySurfaces enforces typed policy ownership before GDPR projection", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "microsoft-provider-policy",
      surfaceType: "privacy_policy",
      url: "https://www.microsoft.com/en-us/privacy/privacystatement",
      status: "fetched",
      documentEvaluationState: "usable",
      documentRole: "policy_document",
      targetRelationship: "service_provider",
      ownershipConfidence: 0.94,
      confidence: 0.95,
      textExcerpt: "Microsoft is the controller. Contact the Microsoft privacy team.",
      observedTopics: ["controller_contact"],
      article13DisclosureSignals: [{
        disclosureType: "controller_contact",
        status: "observed",
        evidenceText: "Contact the Microsoft privacy team.",
        confidence: 0.9,
        source: "deterministic",
      }],
    },
  ] as never, "https://www.statefarm.com/");

  const summary = summarizePolicySurfaces(surfaces, "statefarm.com");
  assert.equal(summary.privacyPolicyPresent, false);
  assert.deepEqual(summary.observedTopics, []);
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
});

test("summarizePolicySurfaces does not project a privacy-policy index as a governing notice", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-index",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy-index",
    status: "fetched",
    documentEvaluationState: "usable",
    documentRole: "policy_index",
    targetRelationship: "target_controller",
    confidence: 0.95,
    textExcerpt: "Privacy resources with links to several governing notices.",
    observedTopics: ["processing_purposes"],
    article13DisclosureSignals: [{
      disclosureType: "processing_purposes",
      status: "observed",
      evidenceText: "We process personal data to provide the service.",
      confidence: 0.9,
      source: "deterministic",
    }],
  }] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");
  assert.equal(summary.privacyPolicyPresent, false);
  assert.deepEqual(summary.privacyPolicyUrls, []);
  assert.deepEqual(summary.observedTopics, []);
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
});

test("summarizePolicySurfaces requires retained ownership evidence for a cross-site brand policy", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "google-first-party-brand-policy",
      surfaceType: "privacy_policy",
      url: "https://policies.google.com/privacy",
      status: "fetched",
      documentEvaluationState: "usable",
      documentRole: "policy_document",
      targetRelationship: "first_party_brand",
      ownershipConfidence: 0.98,
      confidence: 0.95,
      textExcerpt: "Google explains the information it collects and the purposes for processing.",
      observedTopics: ["processing_purposes"],
      article13DisclosureSignals: [{
        disclosureType: "processing_purposes",
        status: "observed",
        evidenceText: "Google explains the purposes for processing.",
        confidence: 0.9,
        source: "deterministic",
      }],
    },
  ] as never, "https://www.tensorflow.org/");

  const unverified = summarizePolicySurfaces(surfaces, "tensorflow.org");
  assert.equal(unverified.privacyPolicyPresent, false);
  assert.deepEqual(unverified.observedTopics, []);

  const proven = surfaces.map(row => ({
    ...row,
    surface: { ...row.surface, ownershipReasonCodes: ["canonical_first_party_brand_relationship"] },
  }));
  const summary = summarizePolicySurfaces(proven, "tensorflow.org");
  assert.equal(summary.privacyPolicyPresent, true);
  assert.deepEqual(summary.observedTopics, ["processing_purposes"]);
});

test("summarizePolicySurfaces rejects consent-provider privacy policies without a provider host allowlist", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "piwik-provider-policy",
      surfaceType: "privacy_policy",
      url: "https://piwik.pro/privacy-policy/",
      normalizedUrl: "https://piwik.pro/privacy-policy/",
      linkText: "Learn more about this provider — Piwik Pro's privacy policy",
      status: "fetched",
      documentEvaluationState: "usable",
      confidence: 0.95,
      textExcerpt: "Piwik PRO Privacy Policy. Piwik PRO is the controller and explains its processing purposes.",
      observedTopics: ["controller_contact", "processing_purposes"]
    },
    {
      observationId: "cookiebot-provider-policy",
      surfaceType: "privacy_policy",
      url: "https://www.cookiebot.com/en/privacy-policy/",
      normalizedUrl: "https://www.cookiebot.com/en/privacy-policy/",
      linkText: "Learn more about this provider — Cookiebot's privacy policy",
      status: "fetched",
      documentEvaluationState: "usable",
      confidence: 0.95,
      textExcerpt: "Cookiebot Privacy Policy. Usercentrics is the controller and explains its processing purposes.",
      observedTopics: ["controller_contact", "processing_purposes"]
    }
  ] as never, "https://punktum.dk/");

  const summary = summarizePolicySurfaces(surfaces, "punktum.dk", {
    discoveredPolicySurfaces: surfaces.map((row) => row.surface)
  });

  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.privacyPolicyDiscovered, false);
  assert.deepEqual(summary.privacyPolicyUrls, []);
  assert.deepEqual(summary.discoveredPrivacyPolicyUrls, []);
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
});

test("summarizePolicySurfaces retains a legitimate externally hosted brand privacy notice", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "hosted-brand-policy",
      surfaceType: "privacy_policy",
      url: "https://privacy.example-cdn.test/acme/privacy-policy",
      normalizedUrl: "https://privacy.example-cdn.test/acme/privacy-policy",
      linkText: "Acme's privacy policy",
      status: "fetched",
      documentEvaluationState: "usable",
      confidence: 0.95,
      textExcerpt: "Acme Privacy Policy. Acme is the controller and explains its processing purposes.",
      observedTopics: ["controller_contact", "processing_purposes"]
    }
  ] as never, "https://acme.test/");

  const summary = summarizePolicySurfaces(surfaces, "acme.test", {
    discoveredPolicySurfaces: surfaces.map((row) => row.surface)
  });

  assert.equal(summary.privacyPolicyPresent, true);
  assert.equal(summary.privacyPolicyDiscovered, true);
  assert.deepEqual(summary.privacyPolicyUrls, ["https://privacy.example-cdn.test/acme/privacy-policy"]);
});

test("summarizePolicySurfaces prioritizes an explicitly general notice ahead of product-specific privacy material", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "product-policy",
      surfaceType: "privacy_policy",
      url: "https://example.test/products/learning/privacy",
      normalizedUrl: "https://example.test/products/learning/privacy",
      linkText: "Learning product privacy",
      status: "fetched",
      documentEvaluationState: "usable",
      confidence: 0.9,
      textExcerpt: "Product-specific privacy material for the learning application."
    },
    {
      observationId: "general-policy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy-policy-generale",
      normalizedUrl: "https://example.test/privacy-policy-generale",
      linkText: "Privacy Policy Generale",
      classifierReasonCodes: ["matched_privacy_policy", "variant_general_scope"],
      status: "fetched",
      documentEvaluationState: "usable",
      confidence: 0.95,
      textExcerpt: "General controller-level privacy notice with Article 13 transparency information."
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");
  assert.match(summary.retainedPrivacyPolicyTextExcerpt, /^General controller-level privacy notice/);
  assert.deepEqual(summary.privacyPolicyUrls, [
    "https://example.test/privacy-policy-generale",
    "https://example.test/products/learning/privacy"
  ]);
});

test("summarizePolicySurfaces does not credit an external challenge-provider policy on a no-go homepage", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "challenge-provider-policy",
      surfaceType: "privacy_policy",
      url: "https://www.cloudflare.com/privacypolicy/",
      normalizedUrl: "https://www.cloudflare.com/privacypolicy/",
      linkText: "Privacy",
      status: "fetched",
      documentEvaluationState: "usable",
      confidence: 0.95,
      textExcerpt: "Cloudflare Privacy Policy. Cloudflare explains its processing purposes and controller contact.",
      observedTopics: ["controller_contact", "processing_purposes"]
    }
  ] as never, "batmanapollo.ru");

  const summary = summarizePolicySurfaces(surfaces, "batmanapollo.ru", {
    discoveredPolicySurfaces: surfaces.map((row) => row.surface),
    homepageNoGo: true
  });

  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.privacyPolicyDiscovered, false);
  assert.deepEqual(summary.privacyPolicyUrls, []);
  assert.deepEqual(summary.discoveredPrivacyPolicyUrls, []);
});

test("policy projection rejects empty fetched documents and audience-specific privacy notices", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "empty-terms",
      surfaceType: "terms",
      url: "https://cnn.com/terms",
      status: "fetched",
      textExcerpt: "",
      evidenceRefs: [{ refId: "empty", excerpt: "" }]
    },
    {
      observationId: "children-privacy",
      surfaceType: "privacy_policy",
      url: "https://cnn.com/privacy",
      status: "fetched",
      title: "Children's Privacy Policy",
      textExcerpt: "Children's Privacy Policy. This document covers Services aimed at children. We collect and use personal information for those child-directed services.",
      observedTopics: ["controller_contact"],
      article13DisclosureSignals: [{
        disclosureType: "controller_contact",
        status: "observed",
        evidenceText: "The controller for these child-directed services is Warner Bros. Discovery.",
        confidence: 0.9,
        source: "deterministic"
      }]
    }
  ] as never, "https://cnn.com/");

  assert.equal(surfaces.some((row) => row.surface.surfaceType === "terms"), false);
  const summary = summarizePolicySurfaces(surfaces, "cnn.com");
  assert.equal(summary.privacyPolicyPresent, false);
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
});

test("summarizePolicySurfaces retains CNN's general WBD policy when its text mentions a child-specific policy", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const retainedPolicyText = [
    "Warner Bros. Discovery Privacy Policy. This Privacy Policy explains how we collect, use, retain, share, and protect personal information when people use our services.",
    "The controller determines the purposes and means of processing, and individuals may contact us about their privacy rights, legal basis, recipients, and international transfers.",
    "Children's Privacy Policy. Services aimed at children have additional information for parents and legal guardians."
  ].join(" ").repeat(24);
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "cnn-wbd-privacy",
      surfaceType: "privacy_policy",
      url: "https://www.wbdprivacy.com/policycenter/b2c/",
      normalizedUrl: "https://www.wbdprivacy.com/policycenter/b2c/",
      finalUrl: "https://www.wbdprivacy.com/policycenter/b2c/",
      status: "fetched",
      documentEvaluationState: "usable",
      title: "b2c | WBD Privacy Center",
      linkText: "Privacy Policy",
      textExcerpt: retainedPolicyText,
      article13DisclosureSignals: [
        {
          disclosureType: "controller_contact",
          status: "observed",
          evidenceText: "The controller determines the purposes and means of processing.",
          confidence: 0.9,
          source: "deterministic"
        },
        {
          disclosureType: "legal_basis",
          status: "observed",
          evidenceText: "We rely on consent as the lawful basis to process personal information.",
          confidence: 0.9,
          source: "deterministic"
        }
      ]
    },
    {
      observationId: "cnn-edition-privacy",
      surfaceType: "privacy_policy",
      url: "https://edition.cnn.com/privacy",
      status: "observed",
      linkObservationState: "observed"
    }
  ] as never, "https://edition.cnn.com/");

  const summary = summarizePolicySurfaces(surfaces, "cnn.com", {
    discoveredPolicySurfaces: surfaces.map((row) => row.surface)
  });

  assert.equal(summary.privacyPolicyPresent, true);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
  assert.deepEqual(summary.article13DisclosureTypesObserved, ["controller_contact", "legal_basis"]);
  assert.deepEqual(summary.privacyPolicyUrls, ["https://wbdprivacy.com/policycenter/b2c"]);
});

test("persisted policy projection accepts a verified cross-site first-party brand document", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const retainedPolicyText = [
    "Warner Example Discovery Privacy Policy. Our services include ExampleNews.",
    "Different members of our family of companies control information depending on the service used.",
    "We explain processing purposes, legal bases, recipients, retention, international transfers, privacy rights, and controller contact details.",
  ].join(" ").repeat(16);
  const surfaces = dedupePolicySurfaces([{
    observationId: "cross-site-first-party-policy",
    surfaceType: "privacy_policy",
    url: "https://privacy.example-parent.test/policycenter/consumer/en-us/",
    normalizedUrl: "https://privacy.example-parent.test/policycenter/consumer/en-us/",
    finalUrl: "https://privacy.example-parent.test/policycenter/consumer/en-us/",
    status: "fetched",
    documentRole: "policy_document",
    documentFetchState: "fetched",
    documentEvaluationState: "usable",
    documentOwnerEntity: "privacy.example-parent.test",
    targetRelationship: "first_party_brand",
    ownershipConfidence: 0.78,
    ownershipReasonCodes: [
      "cross_site_document",
      "target_brand_named_in_controller_context",
    ],
    textExcerpt: retainedPolicyText,
  }] as never, "examplenews.test");

  const summary = summarizePolicySurfaces(surfaces, "examplenews.test", { primaryLanguage: "en" });

  assert.equal(summary.privacyPolicyPresent, true);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
  assert.equal(summary.policyTextEvidenceProjection.projectionStatus, "verified_complete");
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.targetRelationship, "first_party_brand");
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.extractionStatus, "complete");
});

test("summarizePolicySurfaces prefers general privacy notices over cookie-specific surfaces for Article 13", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "cookie-policy-misclassified",
      surfaceType: "privacy_policy",
      url: "https://www.verkada.com/privacy/cookie-policy/",
      normalizedUrl: "https://www.verkada.com/privacy/cookie-policy/",
      discoveryMethod: "footer_link",
      status: "fetched",
      fetchable: true,
      confidence: 0.95,
      textExcerpt: "Cookie Policy. This page explains cookies, analytics, advertising tags, and similar technologies.",
      observedTopics: ["analytics", "advertising"],
      article13DisclosureSignals: [
        {
          disclosureType: "legal_basis",
          status: "partial",
          evidenceText: "Cookie consent may be used for analytics.",
          confidence: 0.66,
          source: "deterministic"
        }
      ]
    },
    {
      observationId: "general-privacy-policy",
      surfaceType: "privacy_policy",
      url: "https://www.verkada.com/privacy/privacy-policy/",
      normalizedUrl: "https://www.verkada.com/privacy/privacy-policy/",
      discoveryMethod: "footer_link",
      status: "fetched",
      fetchable: true,
      confidence: 0.9,
      textExcerpt: "Privacy Policy. The data controller can be contacted through our privacy contact. We process personal data to provide requested services and rely on consent as the legal basis for that processing. We disclose service providers that process personal data, rights, and international transfers of personal data.",
      observedTopics: [
        "controller_contact",
        "processing_purposes",
        "legal_basis",
        "recipients_or_vendor_categories",
        "data_subject_rights",
        "international_transfers"
      ],
      article13DisclosureSignals: [
        {
          disclosureType: "controller_contact",
          status: "observed",
          evidenceText: "The data controller can be contacted through our privacy contact.",
          confidence: 0.88,
          source: "deterministic"
        },
        {
          disclosureType: "legal_basis",
          status: "observed",
          evidenceText: "We rely on consent as the legal basis for processing personal data.",
          confidence: 0.88,
          source: "deterministic"
        }
      ]
    }
  ] as never, "https://www.verkada.com/");

  const summary = summarizePolicySurfaces(surfaces, "verkada.com");

  assert.deepEqual(summary.privacyPolicyUrls, ["https://verkada.com/privacy/privacy-policy"]);
  assert.equal(summary.article13DisclosureTypesObserved.includes("controller_contact"), true);
  assert.equal(summary.article13DisclosureTypesObserved.includes("legal_basis"), true);
  assert.doesNotMatch(summary.retainedPrivacyPolicyTextExcerpt, /Cookie Policy/i);
  assert.match(summary.retainedPrivacyPolicyTextExcerpt, /Privacy Policy/i);
});

test("summarizePolicySurfaces retains typed Article 13 evidence from a substantive combined website-and-cookies notice", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Website and Cookies Privacy Notice.",
    "Lancaster Example University is the Data Controller for personal data and can be contacted at privacy@example.test.",
    "The designated Data Protection Officer can be contacted at dpo@example.test.",
    "We process personal information to operate and improve the website.",
  ].join(" ").repeat(16);
  const surfaces = dedupePolicySurfaces([{
    observationId: "combined-website-cookie-policy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy/website-and-cookies-privacy/",
    normalizedUrl: "https://example.test/privacy/website-and-cookies-privacy/",
    status: "fetched",
    documentRole: "policy_document",
    documentFetchState: "fetched",
    documentEvaluationState: "usable",
    targetRelationship: "target_controller",
    classifierReasonCodes: [
      "variant_combined_privacy_cookie_surface",
      "combined_privacy_cookie_surface",
    ],
    textExcerpt: policyText,
    article13DisclosureSignals: [{
      disclosureType: "controller_contact",
      status: "observed",
      evidenceText: "Lancaster Example University is the Data Controller for personal data and can be contacted at privacy@example.test.",
      confidence: 0.9,
      source: "deterministic",
    }, {
      disclosureType: "dpo_contact",
      status: "observed",
      evidenceText: "The designated Data Protection Officer can be contacted at dpo@example.test.",
      confidence: 0.9,
      source: "deterministic",
    }],
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.equal(summary.privacyPolicyPresent, true);
  assert.equal(summary.article13DisclosureTypesObserved.includes("controller_contact"), true);
  assert.equal(summary.article13DisclosureTypesObserved.includes("dpo_contact"), true);
  assert.deepEqual(summary.privacyPolicyUrls, ["https://example.test/privacy/website-and-cookies-privacy"]);
});

test("summarizePolicySurfaces excludes privacy-service marketing when a canonical privacy policy was retained", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "canonical-policy",
      surfaceType: "privacy_policy",
      url: "https://sits.example/en/privacy-policy/",
      normalizedUrl: "https://sits.example/en/privacy-policy/",
      discoveryMethod: "footer_link",
      status: "fetched",
      fetchable: true,
      confidence: 0.95,
      textExcerpt: "Information on the controller pursuant to Art. 4 No. 7 GDPR: SITS Group AG. E-Mail: INFO@SITS.EXAMPLE. We process personal data for the purposes described in this privacy policy.",
      observedTopics: ["controller_contact", "processing_purposes"],
      article13DisclosureSignals: [{
        disclosureType: "controller_contact",
        status: "observed",
        evidenceText: "Information on the controller pursuant to Art. 4 No. 7 GDPR: SITS Group AG. E-Mail: INFO@SITS.EXAMPLE.",
        confidence: 0.9,
        source: "deterministic"
      }, {
        disclosureType: "processing_purposes",
        status: "observed",
        evidenceText: "Your contact details are stored for the purpose of processing your enquiry and follow-up questions.",
        confidence: 0.9,
        source: "deterministic"
      }]
    },
    {
      observationId: "privacy-services-marketing",
      surfaceType: "privacy_policy",
      url: "https://sits.example/en/security-advisory/dataprivacy/",
      normalizedUrl: "https://sits.example/en/security-advisory/dataprivacy/",
      discoveryMethod: "homepage_link",
      status: "fetched",
      fetchable: true,
      confidence: 0.78,
      title: "Data Privacy Solutions",
      textExcerpt: "Our DPO-as-a-Service provides a seamless approach to managing your data and supports customer compliance programs.",
      observedTopics: ["controller_contact"],
      article13DisclosureSignals: [{
        disclosureType: "controller_contact",
        status: "partial",
        evidenceText: "Our DPO-as-a-Service provides a seamless approach to managing your data and supports customer compliance programs.",
        confidence: 0.62,
        source: "deterministic"
      }]
    },
    {
      observationId: "customer-story-false-positive",
      surfaceType: "privacy_policy",
      url: "https://sits.example/en/customer-stories/finstreet/",
      normalizedUrl: "https://sits.example/en/customer-stories/finstreet/",
      discoveryMethod: "homepage_link",
      status: "fetched",
      fetchable: true,
      confidence: 0.76,
      title: "Efficient Data Protection Management at finstreet",
      textExcerpt: "Customer story: protection efforts. Everything had to be built from scratch.",
      observedTopics: ["controller_contact"],
      article13DisclosureSignals: [{
        disclosureType: "controller_contact",
        status: "partial",
        evidenceText: "Protection efforts. Everything had to be built from scratch.",
        confidence: 0.66,
        source: "deterministic"
      }]
    }
  ] as never, "https://sits.example/");

  const summary = summarizePolicySurfaces(surfaces, "sits.example");
  const controllerSignals = summary.article13DisclosureSignals.filter((signal) =>
    signal.disclosureType === "controller_contact"
  );

  assert.equal(controllerSignals.length, 1);
  assert.equal(controllerSignals[0]?.status, "observed");
  assert.match(controllerSignals[0]?.evidenceText ?? "", /SITS Group AG/i);
  assert.doesNotMatch(summary.retainedPrivacyPolicyTextExcerpt, /DPO-as-a-Service/i);
  assert.doesNotMatch(summary.retainedPrivacyPolicyTextExcerpt, /built from scratch/i);
  assert.equal(summary.article13DisclosureTypesPartial.includes("controller_contact"), false);
  assert.equal(summary.article13DisclosureTypesObserved.includes("processing_purposes"), true);
});

test("summarizePolicySurfaces retains substantive policy text beyond navigation chrome", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const navigationChrome = "Privacy Policy Privacy & Terms Overview Technologies FAQ Terms of Service Introduction ".repeat(18);
  const substantivePolicyText = [
    "Information we collect. We collect information you provide and information created when you use our services.",
    "Why we use information. We use personal information to provide services, maintain and improve them, personalize content, measure performance, and prevent abuse.",
    "Legal basis. We process information with consent, when needed to perform a contract, for legitimate interests, and when required by law.",
    "Retaining your information. We retain the data we collect for different periods depending on what it is, how we use it, and your settings.",
    "Data transfers. We maintain servers around the world and information may be processed outside the country where you live."
  ].join(" ");
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: `${navigationChrome}${substantivePolicyText}`,
      observedTopics: ["processing_purposes", "legal_basis", "data_retention", "international_transfers"]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(summary.privacyPolicyPresent, true);
  assert.ok(summary.retainedPrivacyPolicyTextExcerpt.length > 1_000);
  assert.match(summary.retainedPrivacyPolicyTextExcerpt, /Retaining your information/i);
  assert.match(summary.retainedPrivacyPolicyTextExcerpt, /Data transfers/i);
});

test("summarizePolicySurfaces surrounds Article 13 snippets with full retained policy artifact context", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const artifactRoot = path.join(process.cwd(), "artifacts/local-v2-dag-lambda-simulated");
  await mkdir(artifactRoot, { recursive: true });
  const outDir = await mkdtemp(path.join(artifactRoot, "policy-context-"));
  const artifactPath = path.join(outDir, "policy_surface_text_context.txt");
  const evidenceText = "If you have a complaint, it is best to contact us first so that we can try to make things right. If you are still not happy, you have the right to contact your data protection authority.";
  const supportingContactText = "Further details can be found by contacting us by email at wbdprivacy@wbd.com.";
  const fullPolicyText = [
    "Privacy Policy introduction. We explain how this policy works.",
    "Controller information. We describe the company responsible for processing.",
    "Information we collect. We collect account and usage information.",
    "How we use information. We use information to provide and improve services.",
    "Sharing information. We share information with vendors where needed.",
    "Your choices. You can adjust some preferences in account settings.",
    evidenceText,
    supportingContactText,
    "Retention. We retain information for different periods depending on the context.",
    "Security. We use safeguards designed to protect information.",
    "International transfers. Information may be processed outside your country.",
    "Policy changes. We may update this policy from time to time.",
    "Contact. You can contact us if you have questions."
  ].join(" ");

  try {
    await writeFile(artifactPath, fullPolicyText, "utf8");
    const surfaces = dedupePolicySurfaces([
      {
        observationId: "target-privacy",
        surfaceType: "privacy_policy",
        url: "https://example.test/privacy",
        normalizedUrl: "https://example.test/privacy",
        confidence: 0.95,
        status: "fetched",
        textExcerpt: "Privacy Policy introduction. We explain how this policy works.",
        observedTopics: ["supervisory_authority"],
        artifactRefs: [
          {
            artifactId: "policy_surface_text_context",
            label: "privacy_policy normalized text",
            path: artifactPath
          }
        ],
        article13DisclosureSignals: [
          {
            disclosureType: "supervisory_authority",
            status: "observed",
            evidenceText,
            confidence: 0.9,
            source: "deterministic"
          }
        ]
      }
    ] as never, "https://example.test/");

    const summary = summarizePolicySurfaces(surfaces, "example.test");
    const retainedContext = summary.article13DisclosureSignals[0]?.selectedPolicySectionExcerpt ?? "";

    assert.match(retainedContext, /collect account and usage information/i);
    assert.match(retainedContext, /If you have a complaint/i);
    assert.match(retainedContext, /wbdprivacy@wbd\.com/i);
    assert.match(retainedContext, /International transfers/i);
    assert.match(retainedContext, /Policy changes/i);
    assert.doesNotMatch(retainedContext, /Cookies What are cookies/i);
    assert.ok(retainedContext.length > evidenceText.length);
    assert.equal(summary.article13DisclosureSignals[0]?.selectedPolicySectionHeading, "Policy text context");
    assert.equal(summary.article13DisclosureSignals[0]?.supportingContactContext, "wbdprivacy@wbd.com");
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});

test("summarizePolicySurfaces retains outside-region service-provider transfer safeguards signals", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const evidenceText = "We share personal information with third parties, service providers, and business partners for the purposes described in this notice. These third parties may be in the Netherlands as well as within other countries in the European Economic Area (EEA). Sometimes they may also be outside the EEA. We have concluded agreements with our service providers and business partners, to ensure that your personal information is protected, both within and outside the EEA.";

  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      normalizedUrl: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: [
        "Privacy Policy introduction. We explain how this policy works.",
        "Information we collect. We collect account and usage information.",
        evidenceText,
        "Your privacy rights. You can exercise your rights by contacting us."
      ].join(" "),
      observedTopics: ["international_transfers"],
      article13DisclosureSignals: [
        {
          disclosureType: "international_transfers",
          status: "observed",
          evidenceText,
          confidence: 0.9,
          source: "deterministic"
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");
  const transferSignal = summary.article13DisclosureSignals.find((signal) =>
    signal.disclosureType === "international_transfers"
  );
  const discardedTransferSignals = summary.discardedArticle13DisclosureSignals.filter((signal) =>
    signal.disclosureType === "international_transfers"
  );

  assert.equal(transferSignal?.status, "observed");
  assert.match(transferSignal?.evidenceText ?? "", /Sometimes they may also be outside the EEA/i);
  assert.match(
    transferSignal?.evidenceText ?? "",
    /personal information is protected, both within and outside the EEA/i
  );
  assert.equal(discardedTransferSignals.length, 0);
});

test("summarizePolicySurfaces dedupes overlapping source quotes and preserves distinct Article 13 evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const shorterRightsText = "You have the right to access and correct your personal data.";
  const mediumRightsText = "You have the right to access, correct, delete, and erase your personal data.";
  const completeRightsText = "You have the right to access, correct, delete, erase, object to, restrict processing of, and port your personal data.";
  const distinctRightsText = "You may download a copy of your data through privacy controls.";
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      normalizedUrl: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: [
        "Privacy Policy. We explain how information is handled.",
        "We collect account information, device information, usage information, and contact information to provide services, maintain security, improve product features, personalize experiences, respond to requests, and measure performance. ".repeat(18),
        completeRightsText,
        distinctRightsText,
        "Retention. We retain information for different periods depending on the context and legal requirements. ".repeat(12)
      ].join(" "),
      observedTopics: ["data_subject_rights"],
      article13DisclosureSignals: [
        {
          disclosureType: "data_subject_rights",
          status: "observed",
          evidenceText: shorterRightsText,
          confidence: 0.8,
          source: "deterministic",
          selectedEvidenceStrength: "moderate",
          selectedPolicySectionExcerpt: shorterRightsText
        },
        {
          disclosureType: "data_subject_rights",
          status: "observed",
          evidenceText: completeRightsText,
          confidence: 0.9,
          source: "deterministic",
          selectedEvidenceStrength: "strong",
          selectedPolicySectionExcerpt: completeRightsText
        },
        {
          disclosureType: "data_subject_rights",
          status: "observed",
          evidenceText: mediumRightsText,
          confidence: 0.85,
          source: "deterministic",
          selectedEvidenceStrength: "moderate",
          selectedPolicySectionExcerpt: mediumRightsText
        },
        {
          disclosureType: "data_subject_rights",
          status: "observed",
          evidenceText: distinctRightsText,
          confidence: 0.86,
          source: "deterministic",
          selectedEvidenceStrength: "strong",
          selectedPolicySectionExcerpt: distinctRightsText
        }
      ],
      retainedArticle13SectionEvidence: [
        {
          coverageArea: "data_subject_rights",
          selectedPolicySectionExcerpt: shorterRightsText,
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "moderate",
          signalObserved: "observed"
        },
        {
          coverageArea: "data_subject_rights",
          selectedPolicySectionExcerpt: completeRightsText,
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "strong",
          signalObserved: "observed"
        },
        {
          coverageArea: "data_subject_rights",
          selectedPolicySectionExcerpt: distinctRightsText,
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "strong",
          signalObserved: "observed"
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.deepEqual(
    summary.article13DisclosureSignals.map((signal) => signal.evidenceText),
    [completeRightsText, distinctRightsText]
  );
  assert.deepEqual(
    summary.article13DisclosureSignals.map((signal) => signal.selectedPolicySectionExcerpt),
    [completeRightsText, distinctRightsText]
  );
  assert.deepEqual(
    summary.retainedArticle13SectionEvidence.map((evidence) => evidence.selectedPolicySectionExcerpt),
    [completeRightsText, distinctRightsText]
  );
});

test("summarizePolicySurfaces carries row-targeted retained policy section evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: [
        "Privacy Policy. Overview Privacy Policy Terms of Service Introduction Information Google collects Why Google collects data.",
        "Your privacy controls. You can review and update privacy controls, activity controls, ad settings, and personalization settings.",
        "Exporting and deleting your information. You can export a copy using Google Takeout, delete your information, and request correction.",
        "Retaining your information. Some data is deleted or anonymized automatically and some records are retained as long as necessary for legal purposes.",
        "Data transfers. We process information on servers outside the country where you live using data transfer safeguards.",
        "Compliance and cooperation with regulators. We work with regulatory authorities, including local data protection authorities, to resolve complaints."
      ].join(" "),
      observedTopics: ["data_retention", "data_subject_rights", "international_transfers", "supervisory_authority"],
      retainedPolicySections: [
        {
          sourceUrl: "https://example.test/privacy",
          heading: "Your privacy controls",
          textExcerpt: "Your privacy controls. You can review and update privacy controls, activity controls, ad settings, and personalization settings.",
          charStart: 120,
          charEnd: 255,
          quality: "partial"
        },
        {
          sourceUrl: "https://example.test/privacy",
          heading: "Exporting and deleting your information",
          textExcerpt: "Exporting and deleting your information. You can export a copy using Google Takeout, delete your information, and request correction.",
          charStart: 256,
          charEnd: 410,
          quality: "partial"
        },
        {
          sourceUrl: "https://example.test/privacy",
          heading: "Retaining your information",
          textExcerpt: "Retaining your information. Some data is deleted or anonymized automatically and some records are retained as long as necessary for legal purposes.",
          charStart: 411,
          charEnd: 570,
          quality: "partial"
        },
        {
          sourceUrl: "https://example.test/privacy",
          heading: "Data transfers",
          textExcerpt: "Data transfers. We process information on servers outside the country where you live using data transfer safeguards.",
          charStart: 571,
          charEnd: 690,
          quality: "partial"
        },
        {
          sourceUrl: "https://example.test/privacy",
          heading: "Compliance and cooperation with regulators",
          textExcerpt: "Compliance and cooperation with regulators. We work with regulatory authorities, including local data protection authorities, to resolve complaints.",
          charStart: 691,
          charEnd: 840,
          quality: "partial"
        }
      ],
      retainedArticle13SectionEvidence: [
        {
          coverageArea: "data_retention",
          selectedPolicySectionHeading: "Retaining your information",
          selectedPolicySectionExcerpt: "Retaining your information. Some data is deleted or anonymized automatically and some records are retained as long as necessary for legal purposes.",
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "strong",
          signalObserved: "observed"
        },
        {
          coverageArea: "data_subject_rights",
          selectedPolicySectionHeading: "Exporting and deleting your information",
          selectedPolicySectionExcerpt: "Exporting and deleting your information. You can export a copy using Google Takeout, delete your information, and request correction.",
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "strong",
          signalObserved: "observed"
        },
        {
          coverageArea: "international_transfers",
          selectedPolicySectionHeading: "Data transfers",
          selectedPolicySectionExcerpt: "Data transfers. We process information on servers outside the country where you live using data transfer safeguards.",
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "strong",
          signalObserved: "observed"
        },
        {
          coverageArea: "legal_basis",
          selectedPolicySectionHeading: "Policy body",
          selectedPolicySectionExcerpt: "Privacy Policy. Overview Privacy Policy Terms of Service.",
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "limited",
          signalObserved: "not_confirmed",
          extractionLimitation: "section_retained_without_row_specific_disclosure"
        }
      ],
      article13DisclosureSignals: [
        {
          disclosureType: "data_retention",
          status: "observed",
          evidenceText: "Retaining your information. Some data is deleted or anonymized automatically and some records are retained as long as necessary for legal purposes.",
          confidence: 0.82,
          source: "deterministic",
          selectedPolicySectionHeading: "Retaining your information",
          selectedPolicySectionExcerpt: "Retaining your information. Some data is deleted or anonymized automatically and some records are retained as long as necessary for legal purposes.",
          selectedPolicySectionUrl: "https://example.test/privacy",
          evidenceSource: "deterministic",
          selectedEvidenceStrength: "strong"
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(summary.policyTextCoverageMode, "section_targeted");
  assert.deepEqual(summary.missingExpectedPolicySections, ["European requirements"]);
  assert.equal(summary.policySectionCount, 5);
  assert.equal(summary.retainedPolicySectionHeadings.includes("Retaining your information"), true);
  assert.equal(summary.retainedPolicySectionHeadings.includes("Data transfers"), true);
  assert.equal(summary.retainedArticle13SectionEvidence.some((evidence) =>
    evidence.coverageArea === "legal_basis" &&
    evidence.signalObserved === "not_confirmed" &&
    evidence.extractionLimitation === "section_retained_without_row_specific_disclosure"
  ), true);
  assert.equal(summary.article13DisclosureSignals[0]?.selectedPolicySectionHeading, "Retaining your information");
  assert.equal(summary.article13DisclosureSignals[0]?.selectedPolicySectionExcerpt,
    surfaces[0]?.surface.article13DisclosureSignals?.[0]?.selectedPolicySectionExcerpt);
  assert.match(summary.article13DisclosureSignals[0]?.selectedPolicySectionExcerpt ?? "", /retained as long as necessary/i);
});

test("summarizePolicySurfaces rejects script/config text as Article 13 policy evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const codePolicyText = ";this.gbar_={CONFIG:[[[0,\"www.gstatic.com\",null,\"0\"]]]};_.z=function(a,b){Object.defineProperties(a,b)};var rights=function(){return Object.keys({access:1,delete:1})}; Copyright The Closure Library; ".repeat(40);
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: codePolicyText,
      observedTopics: ["data_subject_rights"],
      article13DisclosureSignals: [
        {
          disclosureType: "data_subject_rights",
          status: "observed",
          evidenceText: ":!!b};_.z=function(a,b){Object.defineProperties(a,b)}; rights Object access delete export",
          confidence: 0.9,
          source: "deterministic"
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(summary.privacyPolicyPresent, false);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "low_quality_extracted_code_or_config");
  assert.equal(summary.policyTextExtractionHealth.extractionFailureReason, "privacy_policy_text_extracted_code_or_config");
  assert.deepEqual(summary.article13DisclosureSignals, []);
  assert.deepEqual(summary.article13DisclosureTypesObserved, []);
  assert.equal(summary.discardedArticle13DisclosureSignals.some((signal) =>
    signal.disclosureType === "data_subject_rights" &&
    signal.rejectReason === "code_or_non_policy_excerpt"
  ), true);
});

test("summarizePolicySurfaces fails closed when the retained Lambda policy-text artifact is unavailable", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const retainedPolicyExcerpt = [
    "Warner Bros. Discovery Privacy Policy explains how we process personal information and how you can exercise your rights.",
    "We describe the purposes of processing, lawful bases, recipients and vendor categories, retention, international transfers, and contact details for the controller.",
    "You may contact our Data Protection Officer and lodge a complaint with the supervisory authority in your country.",
  ].join(" ").repeat(12);
  const surfaces = dedupePolicySurfaces([{
    observationId: "cnn-wbd-privacy",
    surfaceType: "privacy_policy",
    url: "https://www.wbdprivacy.com/policycenter/b2c/en-us/",
    normalizedUrl: "https://www.wbdprivacy.com/policycenter/b2c/en-us/",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: "short retained front-loaded excerpt",
    evidenceRefs: [{
      refId: "ref_policy",
      excerpt: retainedPolicyExcerpt,
    }],
    artifactRefs: [{
      artifactId: "policy_surface_text",
      path: "/tmp/certscore-v2-dag-lambda/missing/policy_surface_text.txt",
      label: "privacy_policy normalized text",
    }],
    article13DisclosureSignals: [{
      disclosureType: "legal_basis",
      status: "observed",
      evidenceText: "purposes of processing, lawful bases, recipients and vendor categories",
      confidence: 0.9,
      source: "deterministic",
    }],
  }] as never, "cnn.com");

  const summary = summarizePolicySurfaces(surfaces, "cnn.com");

  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "artifact_unavailable");
  assert.equal(summary.article13DisclosureTypesObserved.includes("legal_basis"), false);
  assert.equal(summary.privacyPolicyTextCharacterCount, 0);
});

test("summarizePolicySurfaces does not promote joined retained sections to whole-document coverage", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const retainedPolicySections = Array.from({ length: 4 }, (_, index) => ({
    sourceUrl: "https://example.test/privacy",
    heading: `Privacy section ${index + 1}`,
    textExcerpt: [
      `This is retained privacy policy section ${index + 1}.`,
      "This privacy policy explains how we collect and use personal information to provide services and protect accounts.",
      "We identify the processing purposes, legal basis, recipients, retention criteria, international transfers, and privacy rights available to you.",
      "You may contact our privacy team or data protection officer and lodge a complaint with a supervisory authority.",
    ].join(" ").repeat(3),
    quality: "strong" as const,
  }));
  const surfaces = dedupePolicySurfaces([{
    observationId: "retained-sections-privacy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    normalizedUrl: "https://example.test/privacy",
    confidence: 0.95,
    status: "fetched",
    artifactRefs: [{
      artifactId: "policy_surface_text_sections",
      path: "/tmp/certscore-v2-dag-lambda/missing/policy_surface_text_sections.txt",
      label: "privacy_policy normalized text",
    }],
    retainedPolicySections,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "artifact_unavailable");
  assert.equal(summary.privacyPolicyTextCharacterCount, 0);
});

test("summarizePolicySurfaces distinguishes bounded section inventory from complete document text", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Privacy Notice. We collect and use personal information for specified processing purposes.",
    "We describe legal bases, recipients, retention criteria, international transfers, privacy rights, and controller contact details.",
  ].join(" ").repeat(12);
  const surfaces = dedupePolicySurfaces([{
    observationId: "complete-document-bounded-sections",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    textExcerpt: policyText,
    documentRole: "policy_document",
    documentFetchState: "fetched",
    documentEvaluationState: "usable",
    targetRelationship: "target_controller",
    contentCoverage: {
      status: "truncated",
      sourceTextChars: policyText.length,
      extractedSectionCount: 14,
      retainedSectionCount: 13,
      retainedTableRowCount: 0,
      limitationKeys: ["policy_section_inventory_bounded"],
    },
    documentTextCoverage: {
      status: "complete",
      sourceTextChars: policyText.length,
      retainedTextChars: policyText.length,
      limitationKeys: [],
    },
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });
  const assessments = summary.article13CoverageAssessments as Array<Record<string, unknown>>;
  const unmatchedAssessments = assessments.filter((assessment) => assessment.status !== "observed");

  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
  assert.equal(summary.policyTextEvidenceProjection.projectionStatus, "verified_complete");
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.contentCoverage?.status, "truncated");
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.documentTextCoverage.status, "complete");
  assert.equal(unmatchedAssessments.length > 0, true);
  assert.equal(unmatchedAssessments.every((assessment) => assessment.coverageStatus === "insufficient"), true);
  assert.equal(unmatchedAssessments.every((assessment) => assessment.status === "insufficient_retained_evidence"), true);
  assert.equal(unmatchedAssessments.every((assessment) =>
    (assessment.reasonCodes as string[]).includes("policy_document_content_coverage_incomplete")
  ), true);
});

test("summarizePolicySurfaces uses a fetched child document instead of its privacy index", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const childText = "Privacy Notice. We process personal information for specified purposes, identify the controller, and explain privacy rights. ".repeat(14);
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-index",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_index",
    textExcerpt: "Privacy documents PDF file. Legal basis marketing shell. ".repeat(24),
    article13DisclosureSignals: [{
      disclosureType: "legal_basis",
      status: "observed",
      evidenceText: "Legal basis marketing shell.",
      confidence: 0.9,
      source: "deterministic",
    }],
  }, {
    observationId: "privacy-child-pdf",
    surfaceType: "privacy_policy",
    url: "https://example.test/docs/privacy-current.pdf",
    status: "fetched",
    documentRole: "policy_document",
    documentFormat: "pdf",
    compressedSizeBytes: 51_200,
    decompressedSizeBytes: 51_200,
    traversalDepth: 1,
    parentObservationId: "privacy-index",
    parentSurfaceUrl: "https://example.test/privacy",
    textExcerpt: childText,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.deepEqual(summary.privacyPolicyUrls, ["https://example.test/docs/privacy-current.pdf"]);
  assert.equal(summary.article13DisclosureTypesObserved.includes("legal_basis"), false);
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.documentRole, "policy_document");
  assert.deepEqual(summary.privacyPolicySize, {
    measurementScope: "selected_usable_privacy_policy",
    url: "https://example.test/docs/privacy-current.pdf",
    documentFormat: "pdf",
    compressedBytes: 51_200,
    decompressedBytes: 51_200,
    completeness: "complete",
  });
});

test("summarizePolicySurfaces never uses a privacy index as sufficient Article 13 absence coverage", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const indexText = [
    "Privacy notices. Select the notice that applies to you.",
    "Website and Cookies Privacy Notice. Student Privacy Notice. Staff Privacy Notice.",
  ].join(" ").repeat(30);
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-index-only",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_index",
    textExcerpt: indexText,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });
  const assessments = summary.article13CoverageAssessments as Array<Record<string, unknown>>;

  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.documentRole, "policy_index");
  assert.equal(assessments.every((assessment) => assessment.coverageStatus === "insufficient"), true);
  assert.equal(assessments.every((assessment) => assessment.status === "insufficient_retained_evidence"), true);
  assert.equal(assessments.every((assessment) =>
    (assessment.reasonCodes as string[]).includes("policy_index_is_not_substantive_policy_document")
  ), true);
  assert.equal(
    summary.policyTextExtractionHealth.extractionFailureReason,
    "privacy_policy_index_governing_document_unresolved",
  );
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "artifact_unavailable");
});

test("persisted policy projection cannot be verified_complete for an index-only artifact", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const retainedText = "Privacy notices. Select the governing notice for your relationship with Example. ".repeat(40);
  const artifactId = "policy_surface_text_index_only";
  const artifactFileName = "policy-surface-index-only.txt";
  const surfaces = dedupePolicySurfaces([{
    observationId: "verified-index-only",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    normalizedUrl: "https://example.test/privacy",
    confidence: 0.95,
    status: "fetched",
    documentRole: "policy_index",
    documentFetchState: "fetched",
    documentEvaluationState: "usable",
    targetRelationship: "target_controller",
    textExcerpt: retainedText.slice(0, 800),
    contentCoverage: {
      status: "complete",
      sourceTextChars: retainedText.length,
      extractedSectionCount: 1,
      retainedSectionCount: 1,
      retainedTableRowCount: 0,
      limitationKeys: [],
    },
    documentTextCoverage: {
      status: "complete",
      sourceTextChars: retainedText.length,
      retainedTextChars: retainedText.length,
      limitationKeys: [],
    },
    artifactRefs: [{
      artifactId,
      path: `/tmp/${artifactFileName}`,
      label: "privacy_policy normalized policy_surface_text",
    }],
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    primaryLanguage: "en",
    policyTextEvidenceContext: {
      artifactsById: new Map([[artifactId, {
        artifactId,
        fileName: artifactFileName,
        text: retainedText,
        sha256: createHash("sha256").update(retainedText).digest("hex"),
        sizeBytes: Buffer.byteLength(retainedText),
        verificationStatus: "verified" as const,
      }]]),
      generatedAt: "2026-08-18T20:00:00.000Z",
      scanId: "verified-index-only-scan",
      sourceBundle: {
        schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
        verificationStatus: "verified",
      },
    },
  });

  assert.equal(summary.policyTextEvidenceProjection.projectionStatus, "verified_partial");
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "artifact_unavailable");
  assert.equal(
    summary.policyTextEvidenceProjection.limitationKeys.includes(
      "verified_owned_complete_policy_document_unavailable",
    ),
    true,
  );
});

test("summarizePolicySurfaces does not infer one language from a multilingual privacy index", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const multilingualIndex = [
    "Privacy Policy English United States",
    "Politique de Confidentialité Français",
    "Política de Privacidad Español",
    "นโยบายความเป็นส่วนตัว ตัวเลือกโฆษณา",
  ].join(" ").repeat(40);
  const surfaces = dedupePolicySurfaces([{
    observationId: "multilingual-privacy-index",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_index",
    textExcerpt: multilingualIndex,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, "en");
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "artifact_unavailable");
  assert.equal(
    summary.policyTextExtractionHealth.extractionFailureReason,
    "privacy_policy_index_governing_document_unresolved",
  );
});

test("summarizePolicySurfaces keeps absence coverage insufficient while a material privacy-index child is unresolved", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const childText = [
    "Website and Cookies Privacy Notice.",
    "We process personal information to operate this website and identify the controller.",
    "Our legal bases include consent, contract, and legitimate interests.",
  ].join(" ").repeat(30);
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-index",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_index",
    textExcerpt: "Select the privacy notice that applies to you. ".repeat(30),
  }, {
    observationId: "website-privacy-child",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy/website-and-cookies",
    status: "fetched",
    documentRole: "policy_document",
    traversalDepth: 1,
    parentObservationId: "privacy-index",
    parentSurfaceUrl: "https://example.test/privacy",
    selectionReasonCodes: ["linked_from_retained_privacy_policy_index"],
    textExcerpt: childText,
    article13DisclosureSignals: [{
      disclosureType: "legal_basis",
      status: "observed",
      evidenceText: "Our legal bases include consent, contract, and legitimate interests.",
      confidence: 0.94,
      source: "deterministic",
    }],
  }] as never, "example.test");
  const unresolvedChild = {
    observationId: "student-privacy-child",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy/student",
    normalizedUrl: "https://example.test/privacy/student",
    confidence: 0.8,
    status: "observed",
    documentRole: "policy_document",
    documentFetchState: "not_attempted",
    documentEvaluationState: "not_attempted",
    traversalDepth: 1,
    parentObservationId: "privacy-index",
    parentSurfaceUrl: "https://example.test/privacy",
    selectionReasonCodes: [
      "linked_from_retained_privacy_policy_index",
      "not_selected_for_bounded_fetch",
    ],
  } as never;

  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    discoveredPolicySurfaces: [unresolvedChild],
    primaryLanguage: "en",
  });
  const assessments = summary.article13CoverageAssessments as Array<Record<string, unknown>>;
  const legalBasis = assessments.find((assessment) => assessment.topic === "legal_basis");
  const retention = assessments.find((assessment) => assessment.topic === "data_retention");

  assert.equal(legalBasis?.status, "observed");
  assert.equal(retention?.status, "insufficient_retained_evidence");
  assert.equal(retention?.coverageStatus, "insufficient");
  assert.deepEqual(retention?.unresolvedMaterialPolicyChildUrls, ["https://example.test/privacy/student"]);
  assert.equal(
    (retention?.reasonCodes as string[]).includes("material_linked_policy_supplements_not_fully_evaluated"),
    true,
  );
});

test("summarizePolicySurfaces keeps absence coverage insufficient while a material supplement from a substantive notice is unresolved", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Privacy Notice. Example Institute is the controller for personal information.",
    "We process personal information for stated purposes and share it with service providers.",
  ].join(" ").repeat(30);
  const surfaces = dedupePolicySurfaces([{
    observationId: "substantive-privacy-notice",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_document",
    textExcerpt: policyText,
    gdprTransparencyTopicCoverageDiagnostics:
      completeUnknownGdprTransparencyTopicCoverageDiagnostics(),
  }] as never, "example.test");
  const unresolvedSupplement = {
    observationId: "linked-gdpr-supplement",
    surfaceType: "privacy_policy",
    url: "https://example.test/general-data-protection-regulation-notice",
    normalizedUrl: "https://example.test/general-data-protection-regulation-notice",
    confidence: 0.9,
    status: "skipped_budget",
    documentRole: "policy_document",
    documentFetchState: "skipped_budget",
    documentEvaluationState: "not_attempted",
    traversalDepth: 1,
    parentObservationId: "substantive-privacy-notice",
    parentSurfaceUrl: "https://example.test/privacy",
    selectionReasonCodes: [
      "linked_from_retained_privacy_surface",
      "material_gdpr_notice_supplement",
      "one_hop_policy_document_candidate",
    ],
  } as never;

  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    discoveredPolicySurfaces: [unresolvedSupplement],
    primaryLanguage: "en",
  });
  const { POLICY_SUPPLEMENT_DISPOSITION } = await import("../../../../packages/certscore-contracts/src/audit-policy-provenance");
  assert.equal(summary.transferFrameworkAssessment?.supplementMask, POLICY_SUPPLEMENT_DISPOSITION.skipped_budget);
  const retention = (summary.article13CoverageAssessments as Array<Record<string, unknown>>)
    .find((assessment) => assessment.topic === "data_retention");

  assert.equal(retention?.coverageStatus, "insufficient");
  assert.equal(retention?.status, "insufficient_retained_evidence");
  assert.deepEqual(
    retention?.unresolvedMaterialPolicyChildUrls,
    ["https://example.test/general-data-protection-regulation-notice"],
  );
  assert.equal(
    (retention?.reasonCodes as string[]).includes("material_linked_policy_supplements_not_fully_evaluated"),
    true,
  );
});

test("summarizePolicySurfaces permits absence coverage for a verified substantive governing policy", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We process personal information to provide services under contract and legitimate interests.",
  ].join(" ").repeat(30);
  const surfaces = dedupePolicySurfaces([{
    observationId: "direct-privacy-policy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_document",
    documentRoleReasonCodes: ["evidence_bound_substantive_policy_document"],
    governingPolicySelection: {
      contractVersion: "governing_policy_selection.v1",
      state: "primary",
      rank: 1,
      score: 96,
      reasonCodes: ["highest_ranked_eligible_governing_policy"],
    },
    textExcerpt: policyText,
    gdprTransparencyTopicCoverageDiagnostics:
      completeUnknownGdprTransparencyTopicCoverageDiagnostics(),
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });
  const assessments = summary.article13CoverageAssessments as Array<Record<string, unknown>>;
  const retention = assessments.find((assessment) => assessment.topic === "data_retention");

  assert.equal(retention?.coverageStatus, "sufficient");
  assert.equal(retention?.status, "not_observed_with_sufficient_coverage");
  assert.deepEqual(retention?.policyDocumentRoles, ["policy_document"]);
  assert.equal(
    summary.policyTextEvidenceProjection.documents[0]
      ?.gdprTransparencyTopicCoverageDiagnostics?.length,
    10,
  );
  assert.equal(
    summary.policyTextEvidenceProjection.documents[0]?.governingPolicySelection?.state,
    "primary",
  );
  assert.deepEqual(
    summary.policyTextEvidenceProjection.documents[0]?.documentRoleReasonCodes,
    ["evidence_bound_substantive_policy_document"],
  );
});

test("transfer framework check records verified completion and signals independently", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policy = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We process personal information to provide services under contract and legitimate interests.",
  ].join(" ").repeat(30);
  const date = "2026-10-03T00:00:00.000Z";
  const run = (textExcerpt: string, policyEvidenceLaneStatus: "complete" | "degraded" = "complete", sectionLimits?: string[]) =>
    summarizePolicySurfaces(dedupePolicySurfaces([{
      observationId: "transfer-policy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      status: "fetched",
      documentRole: "policy_document",
      textExcerpt,
      ...(sectionLimits ? {
        documentFormat: "html",
        documentTextCoverage: { status: "complete", sourceTextChars: textExcerpt.length, retainedTextChars: textExcerpt.length, limitationKeys: [] },
        contentCoverage: { status: "truncated", sourceTextChars: textExcerpt.length, extractedSectionCount: 2, retainedSectionCount: 1,
          retainedTableRowCount: 0, limitationKeys: sectionLimits },
      } : {}),
    }] as never, "example.test"), "example.test", { scanStartedAt: date, policyEvidenceLaneStatus, primaryLanguage: "en" });
  const clear = run(policy);
  assert.deepEqual(clear.transferFrameworkAssessment, {
    version: "certscore.transfer-framework-assessment.v1",
    matcher: "outdated_transfer_disclosure.v1",
    status: "checked_no_signal",
    checkedDocumentIndexes: [0],
    signalDocumentIndex: null,
    reasonMask: 0,
  });
  assert.equal(clear.staleLegalFrameworkReferenceObserved, false);
  const current = "Our service provider is certified under the EU-US Privacy Shield. We use this framework for transfers. ";
  const positive = run(current + policy);
  assert.equal(positive.transferFrameworkAssessment?.status, "checked_review_signal");
  assert.equal(positive.transferFrameworkAssessment?.signalDocumentIndex, 0);
  assert.equal(positive.legalFrameworkValidityMatches[0]?.outdatedTransferDisclosureAssessment?.assessment, "obsolete_current_guidance");
  const { TRANSFER_FRAMEWORK_REASON } = await import("../../../../packages/certscore-contracts/src/audit-policy-provenance");
  const partial = run(current + policy, "degraded").transferFrameworkAssessment;
  assert.equal(partial?.status, "partial_review_signal");
  assert.equal(partial?.reasonMask, TRANSFER_FRAMEWORK_REASON.policy_evidence_lane_degraded);
  const inconclusive = run(policy, "degraded").transferFrameworkAssessment;
  assert.equal(inconclusive?.status, "inconclusive_policy_coverage");
  assert.equal(inconclusive?.reasonMask, TRANSFER_FRAMEWORK_REASON.policy_evidence_lane_degraded);
  const excerptsBounded = run(policy, "complete", ["policy_section_inventory_bounded"]);
  assert.equal(excerptsBounded.transferFrameworkAssessment?.status, "checked_no_signal");
  assert.ok(excerptsBounded.article13CoverageAssessments.every(assessment => assessment.coverageStatus === "insufficient"));
  const sourceBounded = run(policy, "complete", ["policy_section_inventory_bounded", "policy_source_text_reached_retention_limit"]);
  assert.equal(sourceBounded.transferFrameworkAssessment?.reasonMask, TRANSFER_FRAMEWORK_REASON.document_content_scope_incomplete);
});

test("summarizePolicySurfaces keeps missing typed topic coverage unknown instead of inferring absence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We process personal information to provide services under contract and legitimate interests.",
  ].join(" ").repeat(30);
  const surfaces = dedupePolicySurfaces([{
    observationId: "legacy-policy-without-topic-coverage",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_document",
    textExcerpt: policyText,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });
  const retention = (summary.article13CoverageAssessments as Array<Record<string, unknown>>)
    .find((assessment) => assessment.topic === "data_retention");

  assert.equal(retention?.coverageStatus, "insufficient");
  assert.equal(retention?.status, "insufficient_retained_evidence");
  assert.equal(
    (retention?.reasonCodes as string[]).includes("typed_topic_coverage_diagnostic_missing_or_limited"),
    true,
  );
});

test("a complete 2,104-character governing policy supports deterministic absence coverage", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We collect and use personal information to provide, secure, and improve the service.",
    "Our hosting providers may process request information to deliver and protect the site."
  ].join(" ").repeat(20).slice(0, 2_104);
  const surfaces = dedupePolicySurfaces([{
    observationId: "compact-complete-privacy-policy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_document",
    textExcerpt: policyText,
    gdprTransparencyTopicCoverageDiagnostics:
      completeUnknownGdprTransparencyTopicCoverageDiagnostics(),
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });
  const retention = (summary.article13CoverageAssessments as Array<Record<string, unknown>>)
    .find((assessment) => assessment.topic === "data_retention");

  assert.equal(policyText.length, 2_104);
  assert.equal(retention?.coverageStatus, "sufficient");
  assert.equal(retention?.status, "not_observed_with_sufficient_coverage");
});

test("500-character policies support positive evaluation without supporting absence gaps", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const legalBasisEvidence =
    "Our legal bases for processing personal information include contract and legitimate interests.";
  const policyText = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We collect and use personal information to provide and secure our services.",
    legalBasisEvidence,
    "You may contact our privacy team to ask questions about this notice.",
  ].join(" ").repeat(4).slice(0, 800);
  const surfaces = dedupePolicySurfaces([{
    observationId: "short-complete-privacy-policy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_document",
    textExcerpt: policyText,
    article13DisclosureSignals: [{
      disclosureType: "legal_basis",
      status: "observed",
      evidenceText: legalBasisEvidence,
      confidence: 0.94,
      source: "deterministic",
    }],
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });
  const assessments = summary.article13CoverageAssessments as Array<Record<string, unknown>>;
  const legalBasis = assessments.find((assessment) => assessment.topic === "legal_basis");
  const retention = assessments.find((assessment) => assessment.topic === "data_retention");

  assert.equal(summary.policyTextExtractionHealth.minimumTextLengthRequired, 500);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
  assert.equal(legalBasis?.status, "observed");
  assert.equal(retention?.coverageStatus, "insufficient");
  assert.equal(retention?.status, "insufficient_retained_evidence");
  assert.equal(
    (retention?.reasonCodes as string[]).includes("policy_text_below_absence_coverage_minimum_length"),
    true,
  );
});

test("summarizePolicySurfaces does not prove policy absence when the policy evidence lane is degraded", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We process personal information to provide services under contract and legitimate interests.",
  ].join(" ").repeat(30);
  const surfaces = dedupePolicySurfaces([{
    observationId: "degraded-direct-privacy-policy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    status: "fetched",
    documentRole: "policy_document",
    textExcerpt: policyText,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    policyEvidenceLaneStatus: "degraded",
    primaryLanguage: "en",
  });
  const retention = (summary.article13CoverageAssessments as Array<Record<string, unknown>>)
    .find((assessment) => assessment.topic === "data_retention");

  assert.equal(retention?.coverageStatus, "insufficient");
  assert.equal(retention?.status, "insufficient_retained_evidence");
  assert.equal((retention?.reasonCodes as string[]).includes("policy_evidence_lane_degraded"), true);
});

test("summarizePolicySurfaces preserves an empty retained policy-text failure", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([{
    observationId: "empty-retained-privacy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    normalizedUrl: "https://example.test/privacy",
    confidence: 0.95,
    status: "observed",
    artifactRefs: [{
      artifactId: "policy_surface_text_empty",
      path: "/tmp/certscore-v2-dag-lambda/missing/policy_surface_text_empty.txt",
      label: "privacy_policy normalized text",
    }],
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.equal(summary.privacyPolicyPresent, true);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "artifact_unavailable");
  assert.equal(summary.policyTextExtractionHealth.extractionFailureReason, "privacy_policy_verified_text_artifact_unavailable");
});

test("summarizePolicySurfaces preserves access-challenge text as a distinct failure", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const accessChallengeText = "Client challenge. A required part of this site couldn't load. Please check your connection and disable any ad blockers. Captcha required.";
  const surfaces = dedupePolicySurfaces([{
    observationId: "challenged-privacy",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    normalizedUrl: "https://example.test/privacy",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: accessChallengeText,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "low_quality_access_challenge");
  assert.equal(summary.policyTextExtractionHealth.extractionFailureReason, "privacy_policy_access_challenge_retained");
});

test("summarizePolicySurfaces keeps mixed-page text with a delayed localized policy heading limited", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const unrelatedOpening =
    "Public profiles advertisements telephone listings navigation and unrelated community content ".repeat(12);
  const delayedPolicy = [
    "Privaatsustingimused. Isikuandmete töötlemisel selgitame eesmärke, õiguslikku alust ja õigusi.",
    "Andmesubjekt võib taotleda juurdepääsu, parandamist ja kustutamist ning võtta ühendust vastutava töötlejaga.",
  ].join(" ").repeat(10);
  const surfaces = dedupePolicySurfaces([{
    observationId: "mixed-page-privacy-et",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacypolicy",
    normalizedUrl: "https://example.test/privacypolicy",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: `${unrelatedOpening} ${delayedPolicy}`,
  }] as never, "example.test");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "et" });

  assert.equal(summary.policyTextExtractionHealth.policyTextQuality.usable, false);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "low_quality_non_policy_text");
});

test("summarizePolicySurfaces accepts substantive Portuguese policy text and production-credit topic evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const evidenceText = "A base legal para o tratamento de dados pessoais inclui consentimento, contrato e legítimo interesse.";
  const policyText = [
    "Esta política de privacidade explica como tratamos dados pessoais e como você pode exercer seus direitos.",
    "Nós utilizamos dados pessoais para prestar serviços, proteger contas e atender às solicitações dos usuários.",
    "Os titulares podem entrar em contato com o controlador para obter informações sobre proteção de dados.",
    evidenceText,
  ].join(" ").repeat(12);
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-pt",
    surfaceType: "privacy_policy",
    url: "https://example.test/politica-de-privacidade",
    normalizedUrl: "https://example.test/politica-de-privacidade",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: policyText,
    gdprTransparencyTopicCandidates: [{
      topic: "legal_basis",
      status: "diagnostic_only",
      evidenceText,
      confidence: 0.9,
      classifierProvenance: "gdpr_transparency_topic_classifier.v1",
      matchedLocale: "pt",
      matchedTerm: "base legal para o tratamento de dados pessoais",
      matchStrength: "direct",
      classifierReasonCodes: ["matched_legal_basis", "match_strength_direct"],
      productionCredit: false,
    }],
  }] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "pt-BR" });

  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, "pt");
  assert.equal(summary.policyTextExtractionHealth.gdprTransparencyLanguageSupported, true);
  assert.equal(summary.policyTextExtractionHealth.policyTextQuality.usable, true);
  assert.equal(summary.article13DisclosureSignals.some((signal) =>
    signal.disclosureType === "legal_basis" &&
    "matchedLocale" in signal &&
    signal.matchedLocale === "pt"
  ), true);
  assert.equal(summary.gdprTransparencyProductionEvidenceDiagnostics.productionCreditSignalCount, 1);
});

test("summarizePolicySurfaces treats all twenty-one expansion policy languages as usable", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policies = [
    ["ru", "Настоящая политика описывает цели обработки персональных данных, правовые основания обработки персональных данных и права субъекта персональных данных. "],
    ["ja", "本プライバシーポリシーでは、個人データを処理する目的、個人データ処理の法的根拠、およびデータ主体の権利について説明します。"],
    ["zh", "本隐私政策说明处理个人数据的目的、处理个人数据的法律依据以及数据主体的权利，并介绍我们如何保护个人信息。"],
    ["ar", "توضح سياسة الخصوصية أغراض معالجة البيانات الشخصية والأساس القانوني لمعالجة البيانات الشخصية وحقوق صاحب البيانات وطرق حماية المعلومات. "],
    ["sv", "Denna integritetspolicy beskriver ändamålen med behandlingen av personuppgifter, rättslig grund för behandling av personuppgifter och den registrerades rättigheter. "],
    ["ro", "Această politică de confidențialitate descrie scopurile prelucrării datelor cu caracter personal, temeiul juridic al prelucrării datelor cu caracter personal și drepturile persoanei vizate. "],
    ["cs", "Tyto zásady ochrany osobních údajů popisují účely zpracování osobních údajů, právní základ pro zpracování osobních údajů a práva subjektu údajů. "],
    ["el", "Η παρούσα πολιτική απορρήτου περιγράφει τους σκοπούς της επεξεργασίας δεδομένων προσωπικού χαρακτήρα, τη νομική βάση για την επεξεργασία δεδομένων προσωπικού χαρακτήρα και τα δικαιώματα του υποκειμένου των δεδομένων. "],
    ["hu", "Ez az adatvédelmi tájékoztató ismerteti a személyes adatok kezelésének célját, az adatkezelés jogalapját és az érintett jogait. "],
    ["da", "Denne privatlivspolitik beskriver formålene med behandlingen af personoplysninger, retsgrundlaget for behandlingen af personoplysninger og den registreredes rettigheder. "],
    ["fi", "Tämä tietosuojakäytäntö kuvaa henkilötietojen käsittelyn tarkoitukset, henkilötietojen käsittelyn oikeusperusteen ja rekisteröidyn oikeudet. "],
    ["sk", "Tieto zásady ochrany osobných údajov opisujú účely spracúvania osobných údajov, právny základ spracúvania osobných údajov a práva dotknutej osoby. "],
    ["bg", "Тази политика за поверителност описва целите на обработването на лични данни, правното основание за обработването на лични данни и правата на субекта на данните. "],
    ["hr", "Ova pravila privatnosti opisuju svrhe obrade osobnih podataka, pravnu osnovu za obradu osobnih podataka i prava ispitanika. "],
    ["nb", "Denne personvernerklæringen beskriver formålene med behandlingen av personopplysninger, rettslig grunnlag for behandling av personopplysninger og den registrertes rettigheter. "],
    ["sl", "Ta pravilnik o zasebnosti opisuje namene obdelave osebnih podatkov, pravno podlago za obdelavo osebnih podatkov in pravice posameznika na katerega se nanašajo osebni podatki. "],
    ["lt", "Ši privatumo politika aprašo asmens duomenų tvarkymo tikslus, teisinį asmens duomenų tvarkymo pagrindą ir duomenų subjekto teises. "],
    ["lv", "Šī privātuma politika apraksta personas datu apstrādes nolūkus, personas datu apstrādes juridisko pamatu un datu subjekta tiesības. "],
    ["et", "Käesolevas privaatsuspoliitikas selgitame, kuidas me teie isikuandmeid kogume, kasutame ja kaitseme, millised on isikuandmete töötlemise eesmärgid ja õiguslik alus ning kuidas andmesubjekt saab oma õigusi kasutada. "],
    ["uk", "Ця політика конфіденційності описує цілі обробки персональних даних, правову підставу для обробки персональних даних і права суб'єкта персональних даних. "],
    ["tr", "Bu gizlilik politikası kişisel verilerin işlenme amaçlarını, kişisel verilerin işlenmesinin hukuki dayanağını ve ilgili kişinin haklarını açıklar. "],
  ] as const;

  for (const [locale, sentence] of policies) {
    const surfaces = dedupePolicySurfaces([{
      observationId: `privacy-${locale}`,
      surfaceType: "privacy_policy",
      url: `https://example.test/privacy-${locale}`,
      normalizedUrl: `https://example.test/privacy-${locale}`,
      confidence: 0.95,
      status: "fetched",
      textExcerpt: sentence.repeat(80),
    }] as never, "https://example.test/");
    const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: locale });

    assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, locale, locale);
    assert.equal(summary.policyTextExtractionHealth.gdprTransparencyLanguageSupported, true, locale);
    assert.equal(summary.policyTextExtractionHealth.policyTextQuality.usable, true, locale);
    assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok", locale);
  }
});

test("summarizePolicySurfaces prefers the selected policy language over a different homepage language", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policies = [
    [
      "pt",
      "tr",
      "Esta política de privacidade explica como tratamos dados pessoais, as finalidades do tratamento, a base legal, os direitos dos titulares e o contato de proteção de dados. ",
    ],
    [
      "ar",
      "en",
      "توضح سياسة الخصوصية أغراض معالجة البيانات الشخصية والأساس القانوني لمعالجة البيانات الشخصية وحقوق صاحب البيانات وبيانات الاتصال بمسؤول حماية البيانات. ",
    ],
  ] as const;

  for (const [policyLocale, siteLocale, sentence] of policies) {
    const surfaces = dedupePolicySurfaces([{
      observationId: `mixed-language-${policyLocale}`,
      surfaceType: "privacy_policy",
      url: `https://example.test/privacy-${policyLocale}`,
      normalizedUrl: `https://example.test/privacy-${policyLocale}`,
      confidence: 0.95,
      status: "fetched",
      textExcerpt: sentence.repeat(45),
    }] as never, "https://example.test/");
    const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: siteLocale });

    assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, policyLocale, policyLocale);
    assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguageSource, "policy_surface", policyLocale);
    assert.equal(summary.policyTextExtractionHealth.gdprTransparencyLanguageSupported, true, policyLocale);
    assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok", policyLocale);
  }
});

test("summarizePolicySurfaces uses the retained supported Korean policy language instead of the homepage language", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = "이 개인정보 처리방침은 개인정보 처리 목적, 이용자 권리, 보관 기간 및 연락 방법을 설명합니다. ".repeat(35);
  const surfaces = dedupePolicySurfaces([{
    observationId: "mixed-language-ko",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy-ko",
    normalizedUrl: "https://example.test/privacy-ko",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: policyText,
  }] as never, "https://example.test/");
  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "en" });

  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, "ko");
  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguageSource, "policy_surface");
  assert.equal(summary.policyTextExtractionHealth.gdprTransparencyLanguageSupported, true);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
});

test("summarizePolicySurfaces reports unknown when usable policy text has no reliable language evidence", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = "Privacy datum rights informatio regula principa transparen documenta. ".repeat(55);
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-language-unknown",
    surfaceType: "privacy_policy",
    url: "https://example.test/notice",
    normalizedUrl: "https://example.test/notice",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: policyText,
  }] as never, "https://example.test/");
  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, null);
  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguageSource, null);
  assert.equal(summary.policyTextExtractionHealth.gdprTransparencyLanguageSupported, null);
  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "language_unknown");
  assert.equal(summary.policyTextExtractionHealth.extractionFailureReason, "privacy_policy_language_unknown");
});

test("summarizePolicySurfaces treats substantive Korean policy text as supported", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const policyText = "이 개인정보 처리방침은 개인정보 처리 목적, 이용자 권리 및 연락 방법을 설명합니다. ".repeat(35);
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-ko",
    surfaceType: "privacy_policy",
    url: "https://example.test/privacy",
    confidence: 0.95,
    status: "fetched",
    textExcerpt: policyText,
  }] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test", { primaryLanguage: "ko" });

  assert.equal(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
  assert.equal(summary.policyTextExtractionHealth.extractionFailureReason, undefined);
  assert.equal(summary.policyTextExtractionHealth.detectedPolicyLanguage, "ko");
  assert.equal(summary.policyTextExtractionHealth.gdprTransparencyLanguageSupported, true);
});

test("summarizePolicySurfaces separates weak Article 13 candidates from validated disclosure signals", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "google-like-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: [
        "We use personal information to provide our services, maintain and improve them, personalize content, and measure performance.",
        "We share information with service providers and partners that process data on our behalf.",
        "Privacy Policy - Privacy & Terms - Google Skip to main content Privacy & Terms Overview Privacy Policy Terms of Service Technologies FAQ.",
        "Introduction Information Google collects Why Google collects data Your privacy controls Sharing your information Keeping your information.",
        "We use various technologies to collect and store information, including cookies, local storage, databases, and server logs.",
        "Data transfers. We may process information on servers outside the European Economic Area using standard contractual clauses."
      ].join(" "),
      observedTopics: ["controller_contact", "processing_purposes", "recipients_or_vendor_categories", "data_retention", "international_transfers"],
      article13DisclosureSignals: [
        {
          disclosureType: "controller_contact",
          status: "observed",
          evidenceText: "Privacy Policy - Privacy & Terms - Google Skip to main content Privacy & Terms Overview Privacy Policy Terms of Service Technologies FAQ.",
          confidence: 0.82,
          source: "deterministic"
        },
        {
          disclosureType: "data_retention",
          status: "partial",
          evidenceText: "Introduction Information Google collects Why Google collects data Your privacy controls Sharing your information Keeping your information.",
          confidence: 0.62,
          source: "deterministic"
        },
        {
          disclosureType: "data_retention",
          status: "partial",
          evidenceText: "We use various technologies to collect and store information, including cookies, local storage, databases, and server logs.",
          confidence: 0.62,
          source: "deterministic"
        },
        {
          disclosureType: "processing_purposes",
          status: "observed",
          evidenceText: "We use personal information to provide our services, maintain and improve them, personalize content, and measure performance.",
          confidence: 0.78,
          source: "deterministic"
        },
        {
          disclosureType: "recipients_or_vendor_categories",
          status: "observed",
          evidenceText: "We share information with service providers and partners that process data on our behalf.",
          confidence: 0.78,
          source: "deterministic"
        },
        {
          disclosureType: "international_transfers",
          status: "observed",
          evidenceText: "Data transfers. We may process information on servers outside the European Economic Area using standard contractual clauses.",
          confidence: 0.78,
          source: "deterministic"
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.deepEqual(
    summary.article13DisclosureSignals.map((signal) => signal.disclosureType),
    ["processing_purposes", "recipients_or_vendor_categories", "international_transfers"]
  );
  assert.equal(summary.article13DisclosureTypesObserved.includes("controller_contact"), false);
  assert.equal(summary.article13DisclosureTypesPartial.includes("data_retention"), false);
  assert.equal(summary.observedPolicyTopicHints.includes("controller_contact"), true);
  assert.equal(summary.observedPolicyTopicHints.includes("data_retention"), true);
  assert.equal(summary.discardedArticle13DisclosureSignals.some((signal) =>
    signal.disclosureType === "controller_contact" &&
    signal.rejectReason === "page_chrome_or_navigation"
  ), true);
  assert.equal(summary.discardedArticle13DisclosureSignals.some((signal) =>
    signal.disclosureType === "data_retention" &&
    signal.rejectReason === "table_of_contents_only"
  ), true);
  assert.equal(summary.discardedArticle13DisclosureSignals.some((signal) =>
    signal.disclosureType === "data_retention" &&
    signal.rejectReason === "generic_storage_not_retention"
  ), true);
});

test("summarizePolicySurfaces retains stale transfer frameworks even when the source candidate was discarded", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const staleExcerpt = [
    "Our payment provider is certified under the EU-US Privacy Shield.",
    "When you provide your information to us, we will only use the information for the purposes for which it is provided."
  ].join(" ");
  const retentionExcerpt =
    "How long do we keep your data? We retain it as long as necessary for the purpose for which it was collected.";
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "oxfam-like-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      normalizedUrl: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: `${retentionExcerpt} ${staleExcerpt}`,
      discardedArticle13DisclosureSignals: [
        {
          confidence: 0.75,
          disclosureType: "processing_purposes",
          evidenceText: staleExcerpt,
          rejectReason: "insufficient_row_specific_terms",
          source: "deterministic",
          status: "discarded"
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    scanStartedAt: "2026-07-25T12:00:00.000Z"
  });

  assert.equal(summary.staleLegalFrameworkReferenceObserved, true);
  assert.equal(summary.legalFrameworkValidityMatches.length, 1);
  assert.equal(summary.legalFrameworkValidityMatches[0]?.canonicalId, "eu_us_privacy_shield");
  assert.equal(summary.legalFrameworkValidityMatches[0]?.statusAtScan, "invalidated");
  assert.match(summary.legalFrameworkValidityMatches[0]?.evidenceText ?? "", /Privacy Shield/i);
  assert.equal(
    summary.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "processing_purposes" &&
      /How long do we keep/i.test(signal.evidenceText ?? "")
    ),
    false
  );
});

test("summarizePolicySurfaces accepts GDPR Transparency candidates by default", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const legacySignalText = "The legal basis for processing your personal data includes consent, contract, and legitimate interests.";
  const candidateText = "La base jurídica del tratamiento de datos personales incluye el consentimiento, contrato e intereses legítimos.";
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      normalizedUrl: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: [
        "Privacy Policy. We explain how we process personal data.",
        legacySignalText,
        candidateText
      ].join(" "),
      observedTopics: ["legal_basis"],
      article13DisclosureSignals: [
        {
          disclosureType: "legal_basis",
          status: "observed",
          evidenceText: legacySignalText,
          confidence: 0.9,
          source: "deterministic"
        }
      ],
      gdprTransparencyTopicCandidates: [
        {
          topic: "legal_basis",
          status: "diagnostic_only",
          evidenceText: candidateText,
          confidence: 0.93,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "es",
          matchedTerm: "base jurídica",
          matchStrength: "direct",
          classifierReasonCodes: ["matched_legal_basis"],
          productionCredit: false
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(summary.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
  assert.equal(summary.gdprTransparencyProductionEvidenceEnabled, true);
  assert.deepEqual(summary.observedTopics, ["legal_basis"]);
  assert.deepEqual(
    summary.article13DisclosureSignals.map((signal) => signal.evidenceText),
    [candidateText]
  );
  assert.deepEqual(summary.article13DisclosureTypesObserved, ["legal_basis"]);
  assert.deepEqual(summary.gdprTransparencyProductionEvidenceDiagnostics, {
    acceptedCandidateCount: 1,
    candidateDispositions: [{
      confidence: 0.93,
      disposition: "accepted",
      matchStrength: "direct",
      matchedLocale: "es",
      rejectionReason: null,
      sourceObservationId: "target-privacy",
      topic: "legal_basis"
    }],
    diagnosticCandidateCount: 0,
    discardedCandidateCount: 0,
    productionCreditSignalCount: 1,
    rejectedCandidateCount: 0,
    sourceCandidateCount: 1
  });
});

test("canonical privacy policy is not discarded by neighboring editorial footer text", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const legalBasisText =
    "The legal basis for processing your personal data includes consent, contract, and legitimate interests.";
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "footer-privacy-policy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy-policy/",
      normalizedUrl: "https://example.test/privacy-policy/",
      confidence: 0.95,
      status: "fetched",
      documentEvaluationState: "usable",
      documentRole: "policy_document",
      linkText: "Privacy Policy",
      title: "Privacy Policy",
      surroundingTextExcerpt:
        "Advertise Case Study: B2B SaaS Banner Ads Company Subscribe About Contact Careers Privacy Policy",
      textExcerpt: `Privacy Policy. ${legalBasisText}`,
      observedTopics: ["legal_basis"],
      gdprTransparencyTopicCandidates: [
        {
          topic: "legal_basis",
          status: "diagnostic_only",
          evidenceText: legalBasisText,
          confidence: 0.9,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "en",
          matchedTerm: "legal basis",
          matchStrength: "equivalent",
          classifierReasonCodes: ["matched_legal_basis", "match_strength_equivalent"],
          productionCredit: false
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(summary.privacyPolicyPresent, true);
  assert.deepEqual(summary.privacyPolicyUrls, ["https://example.test/privacy-policy"]);
  assert.deepEqual(summary.article13DisclosureTypesObserved, ["legal_basis"]);
  assert.equal(summary.gdprTransparencyProductionEvidenceDiagnostics.acceptedCandidateCount, 1);
});

test("summarizePolicySurfaces supplements Article 13 signals only from opt-in accepted GDPR Transparency candidates", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const acceptedSpanish = "La base jurídica del tratamiento de datos personales incluye el consentimiento, contrato e intereses legítimos.";
  const rejectedToc = "Privacy Policy Introduction Controller contact Legal basis Recipients Retention Rights International transfers DPO Complaints";
  const weakRights = "You have the right to access privacy information, but this weak candidate is diagnostic only.";
  const termsCandidate = "La base jurídica del tratamiento de datos personales incluye consentimiento y contrato.";
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "target-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacy",
      normalizedUrl: "https://example.test/privacy",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: [
        "Privacy Policy. We explain how we process personal data.",
        acceptedSpanish,
        "Your privacy rights and transfers are described in this notice."
      ].join(" "),
      observedTopics: [],
      gdprTransparencyTopicCandidates: [
        {
          topic: "legal_basis",
          status: "diagnostic_only",
          evidenceText: acceptedSpanish,
          confidence: 0.93,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "es",
          matchedTerm: "base jurídica",
          matchStrength: "direct",
          classifierReasonCodes: ["matched_legal_basis"],
          productionCredit: false
        },
        {
          topic: "legal_basis",
          status: "diagnostic_only",
          evidenceText: rejectedToc,
          confidence: 0.94,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "en",
          matchedTerm: "legal basis",
          matchStrength: "direct",
          classifierReasonCodes: ["matched_legal_basis"],
          productionCredit: false
        },
        {
          topic: "data_subject_rights",
          status: "diagnostic_only",
          evidenceText: weakRights,
          confidence: 0.91,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "en",
          matchedTerm: "right to access",
          matchStrength: "weak",
          classifierReasonCodes: ["matched_data_subject_rights"],
          productionCredit: false
        }
      ]
    },
    {
      observationId: "terms",
      surfaceType: "terms",
      url: "https://example.test/terms",
      normalizedUrl: "https://example.test/terms",
      confidence: 0.9,
      status: "fetched",
      textExcerpt: termsCandidate,
      gdprTransparencyTopicCandidates: [
        {
          topic: "legal_basis",
          status: "diagnostic_only",
          evidenceText: termsCandidate,
          confidence: 0.94,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "es",
          matchedTerm: "base jurídica",
          matchStrength: "direct",
          classifierReasonCodes: ["matched_legal_basis"],
          productionCredit: false
        }
      ]
    }
  ] as never, "https://example.test/");

  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    gdprTransparencyEvidenceProfile: "gdpr_transparency_multilingual_article13_v1"
  });

  assert.equal(summary.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
  assert.equal(summary.gdprTransparencyProductionEvidenceEnabled, true);
  assert.deepEqual(summary.observedTopics, []);
  assert.deepEqual(summary.article13DisclosureTypesObserved, ["legal_basis"]);
  assert.equal(summary.article13DisclosureSignals.length, 1);
  const acceptedSignal = summary.article13DisclosureSignals[0] as Record<string, unknown> | undefined;
  assert.equal(acceptedSignal?.disclosureType, "legal_basis");
  assert.equal(acceptedSignal?.productionCredit, true);
  assert.equal(acceptedSignal?.matchedLocale, "es");
  assert.equal(acceptedSignal?.evidenceText, acceptedSpanish);
  assert.deepEqual(summary.gdprTransparencyProductionEvidenceDiagnostics, {
    acceptedCandidateCount: 1,
    candidateDispositions: [
      {
        confidence: 0.93,
        disposition: "accepted",
        matchStrength: "direct",
        matchedLocale: "es",
        rejectionReason: null,
        sourceObservationId: "target-privacy",
        topic: "legal_basis"
      },
      {
        confidence: 0.94,
        disposition: "discarded",
        matchStrength: "direct",
        matchedLocale: "en",
        rejectionReason: "table_of_contents_only",
        sourceObservationId: "target-privacy",
        topic: "legal_basis"
      },
      {
        confidence: 0.91,
        disposition: "diagnostic_only",
        matchStrength: "weak",
        matchedLocale: "en",
        rejectionReason: "candidate_strength_not_creditworthy",
        sourceObservationId: "target-privacy",
        topic: "data_subject_rights"
      }
    ],
    diagnosticCandidateCount: 1,
    discardedCandidateCount: 1,
    productionCreditSignalCount: 1,
    rejectedCandidateCount: 2,
    sourceCandidateCount: 3
  });
});

test("summarizePolicySurfaces credits French Article 13 candidates through the production profile by default", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const purposesText =
    "Les finalités du traitement comprennent la gestion de votre compte et la fourniture des services demandés.";
  const legalBasisText =
    "La base légale du traitement des données personnelles comprend le consentement, le contrat et l'intérêt légitime.";
  const retentionText =
    "Les données personnelles sont conservées pendant la durée nécessaire aux finalités du traitement.";
  const recipientsText =
    "Nous pouvons communiquer vos données personnelles à nos prestataires et sous-traitants qui agissent pour notre compte.";
  const candidates = [
    {
      topic: "processing_purposes",
      evidenceText: purposesText,
      matchedTerm: "finalités du traitement"
    },
    {
      topic: "legal_basis",
      evidenceText: legalBasisText,
      matchedTerm: "base légale du traitement"
    },
    {
      topic: "data_retention",
      evidenceText: retentionText,
      matchedTerm: "conservées pendant la durée nécessaire"
    },
    {
      topic: "recipients_or_vendor_categories",
      evidenceText: recipientsText,
      matchedTerm: "prestataires et sous-traitants"
    }
  ].map((candidate) => ({
    ...candidate,
    classifierProvenance: "gdpr_transparency_topic_classifier.v1",
    classifierReasonCodes: [`matched_${candidate.topic}`, "match_strength_equivalent"],
    confidence: 0.82,
    matchStrength: "equivalent",
    matchedLocale: "fr",
    productionCredit: false,
    status: "diagnostic_only"
  }));
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "lefigaro-style-privacy",
      surfaceType: "privacy_policy",
      url: "https://mentions-legales.example.test/page/politique-de-confidentialite",
      normalizedUrl: "https://mentions-legales.example.test/page/politique-de-confidentialite",
      confidence: 0.96,
      status: "fetched",
      textExcerpt: [
        "Politique de confidentialité. Cette politique explique le traitement des données personnelles.",
        purposesText,
        legalBasisText,
        retentionText,
        recipientsText,
      ].join(" "),
      observedTopics: [],
      gdprTransparencyTopicCandidates: candidates
    }
  ] as never, "https://lefigaro.fr/");

  const summary = summarizePolicySurfaces(surfaces, "lefigaro.fr");

  assert.equal(summary.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
  assert.equal(summary.gdprTransparencyProductionEvidenceEnabled, true);
  assert.deepEqual(
    summary.article13DisclosureTypesObserved.sort(),
    [
      "data_retention",
      "legal_basis",
      "processing_purposes",
      "recipients_or_vendor_categories"
    ]
  );
  const acceptedSignals = summary.article13DisclosureSignals as Array<Record<string, unknown>>;
  assert.equal(
    acceptedSignals.every((signal) =>
      signal.productionCredit === true &&
      signal.productionCreditProfile === "gdpr_transparency_multilingual_article13_v1" &&
      signal.matchedLocale === "fr"
    ),
    true
  );
  assert.deepEqual(summary.gdprTransparencyProductionEvidenceDiagnostics, {
    acceptedCandidateCount: 4,
    candidateDispositions: candidates.map((candidate) => ({
      confidence: candidate.confidence,
      disposition: "accepted",
      matchStrength: candidate.matchStrength,
      matchedLocale: candidate.matchedLocale,
      rejectionReason: null,
      sourceObservationId: "lefigaro-style-privacy",
      topic: candidate.topic
    })),
    diagnosticCandidateCount: 0,
    discardedCandidateCount: 0,
    productionCreditSignalCount: 4,
    rejectedCandidateCount: 0,
    sourceCandidateCount: 4
  });
});

test("summarizePolicySurfaces uses multilingual policy quality by default for GDPR Transparency candidates", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const dpoEvidence = "satisfacción en el ejercicio de sus derechos ante los responsables de los Datos Personales, puede contactar con nuestro Delegado de Protección de datos a través del mail dpo@example.test";
  const authorityEvidence = "los Datos Personales, puede contactar con nuestro Delegado de Protección de datos y/o presentar una reclamación ante la Agencia Española de Protección de Datos a través de su página web";
  const spanishPolicyText = [
    "Navidad Niños Recetas de cocina Información General Política de cookies Configuración de cookies.",
    "Esta política de privacidad describe el tratamiento de datos personales de los usuarios.",
    "El responsable explica los derechos de acceso, rectificación, supresión y oposición sobre sus datos personales.",
    "Si no obtiene satisfacción en el ejercicio de sus derechos ante los responsables de los Datos Personales,",
    dpoEvidence,
    "y/o",
    authorityEvidence,
    "También se informa sobre la protección de datos, la base jurídica del tratamiento y otros derechos de privacidad."
  ].join(" ");
  const surfaces = dedupePolicySurfaces([
    {
      observationId: "spanish-privacy",
      surfaceType: "privacy_policy",
      url: "https://example.test/privacidad/",
      normalizedUrl: "https://example.test/privacidad/",
      confidence: 0.95,
      status: "fetched",
      textExcerpt: spanishPolicyText,
      observedTopics: [],
      gdprTransparencyTopicCandidates: [
        {
          topic: "dpo_contact",
          status: "diagnostic_only",
          evidenceText: dpoEvidence,
          confidence: 0.9,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "es",
          matchedTerm: "delegado de protección de datos",
          matchStrength: "direct",
          classifierReasonCodes: ["matched_dpo_contact"],
          productionCredit: false
        },
        {
          topic: "supervisory_authority",
          status: "diagnostic_only",
          evidenceText: authorityEvidence,
          confidence: 0.9,
          classifierProvenance: "gdpr_transparency_topic_classifier.v1",
          matchedLocale: "es",
          matchedTerm: "presentar una reclamación ante la agencia española de protección de datos",
          matchStrength: "direct",
          classifierReasonCodes: ["matched_supervisory_authority"],
          productionCredit: false
        }
      ]
    }
  ] as never, "https://example.test/");

  const legacySummary = summarizePolicySurfaces(surfaces, "example.test", {
    gdprTransparencyEvidenceProfile: "legacy_only"
  });
  assert.equal(legacySummary.gdprTransparencyEvidenceProfile, "legacy_only");
  assert.equal(legacySummary.gdprTransparencyProductionEvidenceEnabled, false);
  assert.deepEqual(legacySummary.article13DisclosureSignals, []);

  const optInSummary = summarizePolicySurfaces(surfaces, "example.test");

  assert.equal(optInSummary.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
  assert.equal(optInSummary.gdprTransparencyProductionEvidenceEnabled, true);
  assert.deepEqual(optInSummary.article13DisclosureTypesObserved, ["dpo_contact", "supervisory_authority"]);
  assert.equal(optInSummary.article13DisclosureSignals.length, 2);
  const optInSignals = optInSummary.article13DisclosureSignals as Array<Record<string, unknown>>;
  assert.equal(optInSignals.every((signal) =>
    signal.productionCredit === true &&
    signal.productionCreditProfile === "gdpr_transparency_multilingual_article13_v1" &&
    signal.matchedLocale === "es"
  ), true);
});

test("summarizePolicySurfaces retains approved production provenance when a stronger legacy signal overlaps", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const authorityEvidence = "In the European Union, you can lodge a complaint with an E.U. data protection authority.";
  const policyText = [
    "Privacy Policy. This policy describes how we process personal information and the rights available to individuals.",
    authorityEvidence,
    "Contact our privacy team with questions about this policy and the exercise of your privacy rights.",
  ].join(" ");
  const surfaces = dedupePolicySurfaces([{
    observationId: "publisher-privacy",
    surfaceType: "privacy_policy",
    url: "https://publisher.example/privacy",
    normalizedUrl: "https://publisher.example/privacy",
    confidence: 0.96,
    status: "fetched",
    textExcerpt: policyText,
    observedTopics: ["supervisory_authority"],
    article13DisclosureSignals: [{
      disclosureType: "supervisory_authority",
      status: "observed",
      evidenceText: authorityEvidence,
      confidence: 0.9,
      source: "deterministic",
      selectedEvidenceStrength: "strong",
    }],
    gdprTransparencyTopicCandidates: [{
      topic: "supervisory_authority",
      status: "diagnostic_only",
      evidenceText: authorityEvidence,
      confidence: 0.82,
      classifierProvenance: "gdpr_transparency_topic_classifier.v1",
      matchedLocale: "en",
      matchedTerm: "lodge a complaint with an e.u. data protection authority",
      matchStrength: "equivalent",
      classifierReasonCodes: ["matched_supervisory_authority", "match_strength_equivalent"],
      productionCredit: false,
    }],
  }] as never, "https://publisher.example/");

  const summary = summarizePolicySurfaces(surfaces, "publisher.example");
  const signal = (summary.article13DisclosureSignals as Array<Record<string, unknown>>)
    .find((row) => row.disclosureType === "supervisory_authority");
  assert.equal(signal?.productionCredit, true);
  assert.equal(signal?.productionCreditProfile, "gdpr_transparency_multilingual_article13_v1");
  assert.equal(signal?.classifierProvenance, "gdpr_transparency_topic_classifier.v1");
  assert.equal(summary.gdprTransparencyProductionEvidenceDiagnostics.productionCreditSignalCount, 1);
});

test("materializeLocalV2DagScanDetail records stable GDPR Transparency profile metadata from scan config", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/gdpr-profile-"));
  const acceptedSpanish = "La base jurídica del tratamiento de datos personales incluye el consentimiento, contrato e intereses legítimos.";
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-25T02:16:00.000Z",
      consentUiObservations: [],
      cookieEvents: [],
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [],
      policySurfaceObservations: [
        {
          observationId: "target-privacy",
          surfaceType: "privacy_policy",
          url: "https://example.test/privacy",
          normalizedUrl: "https://example.test/privacy",
          confidence: 0.95,
          status: "fetched",
          textExcerpt: [
            "Privacy Policy. We explain how we process personal data.",
            acceptedSpanish
          ].join(" "),
          observedTopics: [],
          gdprTransparencyTopicCandidates: [
            {
              topic: "legal_basis",
              status: "diagnostic_only",
              evidenceText: acceptedSpanish,
              confidence: 0.93,
              classifierProvenance: "gdpr_transparency_topic_classifier.v1",
              matchedLocale: "es",
              matchedTerm: "base jurídica",
              matchStrength: "direct",
              classifierReasonCodes: ["matched_legal_basis"],
              productionCredit: false
            }
          ]
        }
      ],
      runtimeCoverage: {
        coverageStatus: "usable",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 0,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId: "gdpr-profile-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [],
      startedAt: "2026-06-25T02:15:50.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");

    const baseScanConfig = {
      hostname: "example.test",
      normalizedUrl: "https://example.test/",
      processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
      execution: {
        localV2Dag: { outDir },
        v2DagParallel: {
          artifactOnly: true,
          localOnly: true,
          profile: "standard",
          productionFindingIntegration: false
        }
      }
    };
    const defaultDetail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: baseScanConfig
      }
    }));
    const defaultSummary = defaultDetail.runtimeArtifacts?.policyDisclosureSummary as Record<string, unknown> | undefined;
    const defaultSignals = defaultSummary?.article13DisclosureSignals as Array<Record<string, unknown>> | undefined;
    assert.equal(defaultSummary?.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
    assert.equal(defaultSummary?.gdprTransparencyProductionEvidenceEnabled, true);
    assert.equal(defaultDetail.runtimeArtifacts?.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
    assert.equal(defaultDetail.runtimeArtifacts?.gdprTransparencyProductionEvidenceEnabled, true);
    assert.deepEqual(defaultDetail.runtimeArtifacts?.wc01ProductionProjection, {
      approved: true,
      artifactBoundaryPreserved: true,
      mode: "gdpr_transparency_observed_only",
      pipeline: "normalized_concern_policy_unified_finding",
      scannerExecutionMode: "artifact_capture_only",
      scope: ["gdpr_transparency_observed_topics", "post_accept_review", "post_refusal_enforcement"],
      source: "verified_canonical_evidence_bundle",
      version: "wc01.normalized-concern-policy.v4",
    });
    assert.equal(defaultSignals?.length, 0);

    const legacyDetail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: {
          ...baseScanConfig,
          execution: {
            ...baseScanConfig.execution,
            v2DagParallel: {
              ...baseScanConfig.execution.v2DagParallel,
              gdprTransparencyEvidenceProfile: "legacy_only"
            }
          }
        }
      }
    }));
    const legacySummary = legacyDetail.runtimeArtifacts?.policyDisclosureSummary as Record<string, unknown> | undefined;
    assert.equal(legacySummary?.gdprTransparencyEvidenceProfile, "legacy_only");
    assert.equal(legacySummary?.gdprTransparencyProductionEvidenceEnabled, false);
    assert.deepEqual(legacySummary?.article13DisclosureSignals, []);
    assert.equal(legacyDetail.runtimeArtifacts?.gdprTransparencyEvidenceProfile, "legacy_only");

    const optInDetail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: {
          ...baseScanConfig,
          execution: {
            ...baseScanConfig.execution,
            v2DagParallel: {
              ...baseScanConfig.execution.v2DagParallel,
              gdprTransparencyEvidenceProfile: "gdpr_transparency_multilingual_article13_v1"
            }
          }
        }
      }
    }));
    const optInSummary = optInDetail.runtimeArtifacts?.policyDisclosureSummary as Record<string, unknown> | undefined;
    const optInSignals = optInSummary?.article13DisclosureSignals as Array<Record<string, unknown>> | undefined;
    assert.equal(optInSummary?.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
    assert.equal(optInSummary?.gdprTransparencyProductionEvidenceEnabled, true);
    assert.equal(optInDetail.runtimeArtifacts?.gdprTransparencyEvidenceProfile, "gdpr_transparency_multilingual_article13_v1");
    assert.equal(optInDetail.runtimeArtifacts?.gdprTransparencyProductionEvidenceEnabled, true);
    assert.equal(optInSignals?.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail preserves a source-matched historical privacy workpaper", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/legacy-privacy-workpaper-"));
  const scanId = "legacy-privacy-workpaper-fixture";
  const completedAt = "2026-09-25T12:00:00.000Z";
  const pageUrl = "https://example.test/";
  const destinationUrl = "https://example.test/choices";
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    const bundleBody = Buffer.from(JSON.stringify({
      completedAt, consentUiObservations: [], cookieEvents: [], modulesRun: [], networkEvents: [],
      normalizedUrl: pageUrl, normalizedVendorObservations: [],
      policySurfaceObservations: [{ observationId: "legacy-dns", confidence: 0.92,
        surfaceType: "do_not_sell_or_share", url: destinationUrl, normalizedUrl: destinationUrl,
        linkText: "Do Not Sell or Share", linkObservationState: "observed",
        directlyLinkedFromScannedPage: true, discoveryMethod: "footer_link", status: "observed", fetchable: false }],
      runtimeCoverage: { coverageStatus: "usable", fallbackModesUsed: [], limitationKeys: [], notes: [],
        observationCounts: { cookieEvents: 0, cookiesBeforeConsent: 0, networkEvents: 0,
          normalizedVendors: 0, observedJourneys: 0, thirdPartyRequests: 0 }, silentEmpty: false },
      runtimeTimeline: [], scanId, schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [], startedAt: "2026-09-25T11:59:50.000Z", url: pageUrl,
    }), "utf8");
    const manifestBody = Buffer.from(JSON.stringify({ auxiliaryArtifacts: [] }), "utf8");
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), bundleBody);
    await writeFile(path.join(outDir, "LocalV2DagLambdaManifest.json"), manifestBody);
    const sourceHash = createHash("sha256").update(bundleBody).digest("hex");
    const workpaper = { contractVersion: "certscore.privacy-audit-evidence.v1", scanId,
      documentUrl: pageUrl, capturedAt: completedAt, sourceHash, verificationStatus: "verified",
      scoreEffect: "none", passagePolicy: "california_notice_passages.v1",
      controls: [{ kind: "do_not_sell_or_share", label: "Do Not Sell or Share", sourceUrl: pageUrl,
        destinationUrl: null, placement: "footer_link", evidenceRef: "policy-surface:legacy-dns",
        retrieval: "not_attempted", interaction: "not_tested" }], notices: [],
      negativeControlCoverage: "not_verified", collectionPointNoticeAssessment: "not_assessed", truncated: false };
    const record = makeScanRecord({
      runtimeArtifacts: { privacyAuditEvidence: workpaper },
      events: [{ createdAt: completedAt, eventType: "v2_lambda_result.received", id: "legacy-result",
        message: "Verified Lambda artifacts retained.", metadataJson: { artifactAccess: { productionReadMode: "verified_s3" },
          artifactOnly: true, artifactMetadata: {
            manifestUri: { sha256: createHash("sha256").update(manifestBody).digest("hex"), sizeBytes: manifestBody.byteLength },
            scanArtifactUri: { sha256: sourceHash, sizeBytes: bundleBody.byteLength },
          }, artifactPointers: { manifestUri: "s3://test-policy-artifacts/LocalV2DagLambdaManifest.json",
            scanArtifactUri: "s3://test-policy-artifacts/CanonicalEvidenceBundle.json" },
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR, productionFindingIntegration: false } }],
      scan: { ...makeScanRecord().scan, id: scanId, domainHostname: "example.test",
        scanConfigJson: { hostname: "example.test", normalizedUrl: pageUrl, processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: { localV2Dag: { outDir }, v2DagParallel: { artifactOnly: true, localOnly: true,
            profile: "standard", productionFindingIntegration: false } } } },
    } as Partial<ScanDetailResponse>);
    const materialized = await materializeLocalV2DagScanDetail(record, { requireBundle: true });
    assert.deepEqual(materialized.runtimeArtifacts?.privacyAuditEvidence, workpaper);
    const stale = await materializeLocalV2DagScanDetail({ ...record, runtimeArtifacts: {
      privacyAuditEvidence: { ...workpaper, sourceHash: "b".repeat(64) },
    } }, { requireBundle: true });
    assert.deepEqual((stale.runtimeArtifacts?.privacyAuditEvidence as { controls?: unknown[] } | undefined)?.controls, []);
  } finally {
    if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});

for (const malformedUtf8 of [false, true]) test(`materializeLocalV2DagScanDetail checks local policy mirror bytes and UTF-8 (${malformedUtf8 ? "malformed" : "valid"})`, async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const scanId = "94d8855d-0347-4d5d-9bb1-b60f1cccc8fd";
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/verified-policy-mirror-"));
  const policyFileName = "policy_surface_text_verified.txt";
  const policyArtifactId = "policy_surface_text_verified";
  const policyArtifactPath = path.join(outDir, policyFileName);
  const policyText = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We collect and use personal information to provide, secure, and improve the service.",
    "Our hosting and content-delivery providers may process request information to deliver and protect the site."
  ].join(" ").repeat(20).slice(0, 2_104);
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    const policyArtifactBody = Buffer.from(policyText, "utf8");
    if (malformedUtf8) policyArtifactBody[policyArtifactBody.length - 1] = 0x80;
    await writeFile(policyArtifactPath, policyArtifactBody);
    const bundleBody = Buffer.from(`${JSON.stringify({
      completedAt: "2026-06-25T02:16:00.000Z",
      consentUiObservations: [],
      cookieEvents: [],
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [],
      policySurfaceObservations: [{
        artifactRefs: [{
          artifactId: policyArtifactId,
          artifactType: "other",
          label: "privacy_policy normalized policy_surface_text",
          path: policyArtifactPath,
          redactionStatus: "redacted",
          relatedEventIds: [],
          sensitivity: "redacted"
        }],
        confidence: 0.98,
        contentCoverage: {
          extractedSectionCount: 1,
          limitationKeys: [],
          retainedSectionCount: 1,
          retainedTableRowCount: 0,
          sourceTextChars: policyText.length,
          status: "complete"
        },
        documentEvaluationState: "usable",
        documentFetchState: "fetched",
        documentFormat: "text",
        documentRole: "policy_document",
        documentRoleReasonCodes: ["evidence_bound_substantive_policy_document"],
        documentTextCoverage: {
          limitationKeys: [],
          retainedTextChars: policyText.length,
          sourceTextChars: policyText.length,
          status: "complete"
        },
        gdprTransparencyTopicCoverageDiagnostics:
          completeUnknownGdprTransparencyTopicCoverageDiagnostics(),
        governingPolicySelection: {
          contractVersion: "governing_policy_selection.v1",
          rank: 1,
          reasonCodes: ["highest_ranked_eligible_governing_policy"],
          score: 96,
          state: "primary"
        },
        normalizedUrl: "https://example.test/privacy",
        observationId: "verified-policy",
        ownershipConfidence: 0.99,
        status: "fetched",
        surfaceType: "privacy_policy",
        targetRelationship: "target_controller",
        textExcerpt: policyText.slice(0, 1_000),
        url: "https://example.test/privacy"
      }],
      runtimeCoverage: {
        coverageStatus: "usable",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 0,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId,
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [],
      startedAt: "2026-06-25T02:15:50.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");
    const manifestBody = Buffer.from(`${JSON.stringify({
      auxiliaryArtifacts: [{
        fileName: policyFileName,
        sha256: createHash("sha256").update(policyArtifactBody).digest("hex"),
        sizeBytes: policyArtifactBody.byteLength,
        uri: `s3://test-policy-artifacts/${policyFileName}`
      }]
    }, null, 2)}\n`, "utf8");
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), bundleBody);
    await writeFile(path.join(outDir, "LocalV2DagLambdaManifest.json"), manifestBody);

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      events: [{
        createdAt: "2026-06-25T02:16:01.000Z",
        eventType: "v2_lambda_result.received",
        id: "verified-result",
        message: "Verified Lambda artifacts retained.",
        metadataJson: {
          artifactAccess: { productionReadMode: "verified_s3" },
          artifactOnly: true,
          artifactMetadata: {
            manifestUri: {
              sha256: createHash("sha256").update(manifestBody).digest("hex"),
              sizeBytes: manifestBody.byteLength
            },
            scanArtifactUri: {
              sha256: createHash("sha256").update(bundleBody).digest("hex"),
              sizeBytes: bundleBody.byteLength
            }
          },
          artifactPointers: {
            manifestUri: "s3://test-policy-artifacts/LocalV2DagLambdaManifest.json",
            scanArtifactUri: "s3://test-policy-artifacts/CanonicalEvidenceBundle.json"
          },
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          productionFindingIntegration: false
        }
      }],
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }), { requireBundle: true });
    const summary = detail.runtimeArtifacts?.policyDisclosureSummary as Record<string, unknown>;
    const projection = summary.policyTextEvidenceProjection as Record<string, unknown>;
    const documents = projection.documents as Array<Record<string, unknown>>;
    const assessments = summary.article13CoverageAssessments as Array<Record<string, unknown>>;
    const retention = assessments.find((assessment) => assessment.topic === "data_retention");

    if (malformedUtf8) {
      assert.equal(documents[0]?.artifactVerificationStatus, "verification_failed");
      assert.notEqual(projection.projectionStatus, "verified_complete");
      assert.notEqual(retention?.coverageStatus, "sufficient");
      assert.notEqual(retention?.status, "not_observed_with_sufficient_coverage");
    } else {
      assert.equal(projection.projectionStatus, "verified_complete");
      assert.equal(documents[0]?.artifactVerificationStatus, "verified");
      assert.equal(retention?.coverageStatus, "sufficient");
      assert.equal(retention?.status, "not_observed_with_sufficient_coverage");
    }
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail projects row-specific runtime signal summaries", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/runtime-summaries-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-17T13:14:02.000Z",
      cookieEvents: [
        {
          confidence: 0.9,
          consentStateAtTime: "pre_consent",
          cookieDomain: "c.clarity.ms",
          cookieEssentiality: "unknown",
          cookieEssentialityReasonCodes: ["canonical_cookie_knowledge_no_match"],
          cookieName: "unclassified-session-cookie",
          cookieParty: "third_party",
          cookiePath: "/",
          cookiePurpose: "unknown",
          directVsInferred: "direct",
          eventId: "cookie_unknown_1",
          eventType: "cookie",
          evidenceRefs: [],
          firstParty: false,
          hostname: "c.clarity.ms",
          httpOnly: false,
          initiatorChain: [],
          operation: "browser_snapshot",
          pagePhase: "network_idle",
          registrableDomain: "clarity.ms",
          scenario: "fresh_pre_consent",
          secure: true,
          setByThirdPartyScript: false,
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 875,
          topLevelUrl: "https://example.test/",
          url: "https://c.clarity.ms/collect"
        }
      ],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: false,
        preConsentTrackingObserved: true
      },
      iframeEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "frame_1",
          eventType: "iframe",
          frameUrl: "https://www.youtube.com/embed/example",
          sourceScanner: "pre_consent_runtime",
          timestampMs: 1250,
          url: "https://example.test/"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "frame_2",
          eventType: "iframe",
          frameUrl: "https://www.google.com/maps/embed?pb=fixture",
          sourceScanner: "pre_consent_runtime",
          timestampMs: 1350,
          url: "https://example.test/"
        }
      ],
      modulesRun: [
        {
          moduleName: "preConsentRuntimeScanner",
          status: "completed",
          startedAt: "2026-06-17T13:13:50.000Z",
          completedAt: "2026-06-17T13:14:02.000Z",
          durationMs: 12000,
          timingBreakdown: [
            { label: "browser api probe install", durationMs: 1 }
          ],
          evidenceRefs: [],
          errors: []
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_1",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "c.clarity.ms",
          requestId: "request_1",
          method: "POST",
          identifierParamNames: ["client_id"],
          hasIdentifierLikeParameters: true,
          cookieHeaderPresent: true,
          cookieNamesSent: ["session-id"],
          responsibleScriptUrl: "https://www.clarity.ms/tag/example.js?secret=value",
          resourceType: "fetch",
          requestUrl: "https://c.clarity.ms/collect",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 800,
          url: "https://c.clarity.ms/collect"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_social_1",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "connect.facebook.net",
          initiatorType: "script",
          requestHeaders: {
            referer: "https://example.test/"
          },
          requestUrl: "https://connect.facebook.net/en_US/fbevents.js",
          resourceType: "script",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 980,
          topLevelUrl: "https://example.test/",
          url: "https://connect.facebook.net/en_US/fbevents.js"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_sourcebuster_library",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "example.test",
          requestId: "request_sourcebuster_library",
          method: "GET",
          resourceType: "script",
          requestUrl: "https://example.test/wp-content/plugins/woocommerce/assets/js/sourcebuster/sourcebuster.min.js",
          sourceScanner: "pre_consent_runtime",
          thirdParty: false,
          timestampMs: 700,
          topLevelUrl: "https://example.test/",
          url: "https://example.test/wp-content/plugins/woocommerce/assets/js/sourcebuster/sourcebuster.min.js"
        },
        {
          collectionEndpointObserved: true,
          consentStateAtTime: "pre_consent",
          eventId: "net_sourcebuster_collect",
          eventType: "network_request",
          evidenceRefs: [],
          hasIdentifierLikeParameters: true,
          hostname: "example.test",
          identifierParamNames: ["visitor_id"],
          requestId: "request_sourcebuster_collect",
          method: "POST",
          resourceType: "fetch",
          requestUrl: "https://example.test/analytics/collect?visitor_id=fixture",
          sourceScanner: "pre_consent_runtime",
          thirdParty: false,
          timestampMs: 760,
          topLevelUrl: "https://example.test/",
          url: "https://example.test/analytics/collect?visitor_id=fixture"
        }
      ],
      networkResponseEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "response_1",
          eventType: "network_response",
          evidenceRefs: [],
          hostname: "c.clarity.ms",
          requestId: "request_1",
          responseUrl: "https://c.clarity.ms/collect",
          cookieNamesSet: ["clarity-id"],
          status: 204,
          sourceScanner: "pre_consent_runtime",
          timestampMs: 825,
          url: "https://c.clarity.ms/collect"
        }
      ],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [
        {
          confidence: 0.92,
          entity: "Microsoft",
          matchedEvidenceRefs: [
            { refId: "net_1", url: "https://c.clarity.ms/collect" }
          ],
          observationId: "vendor_1",
          product: "Microsoft Clarity",
          purpose: "session_replay",
          vendor: "Microsoft"
        },
        {
          confidence: 0.98,
          entity: "Sourcebuster.js",
          matchedEvidenceRefs: [
            {
              refId: "net_sourcebuster_library",
              url: "https://example.test/wp-content/plugins/woocommerce/assets/js/sourcebuster/sourcebuster.min.js"
            },
            {
              refId: "net_sourcebuster_collect",
              url: "https://example.test/analytics/collect?visitor_id=fixture"
            }
          ],
          observationId: "vendor_sourcebuster",
          product: "Sourcebuster first-party attribution",
          purpose: "analytics",
          vendor: "Sourcebuster.js"
        }
      ],
      policySurfaceObservations: [],
      runtimeTimeline: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "browser_api_1",
          eventType: "browser_api_access",
          evidenceRefs: [
            {
              eventType: "browser_api_access",
              excerpt: "canvas",
              label: "Browser API access: HTMLCanvasElement.toDataURL",
              refId: "browser_api_1"
            }
          ],
          hostname: "example.test",
          sourceScanner: "pre_consent_runtime",
          timestampMs: 900,
          url: "https://example.test/"
        }
      ],
      scanId: "runtime-summary-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      startedAt: "2026-06-17T13:13:50.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");
    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));
    assert.ok(detail.runtimeArtifacts);
    const hybrid = detail.runtimeArtifacts.hybridRuntimeEvidence as Record<string, Record<string, unknown>>;
    const embeddedSummary = hybrid.embeddedContentSummary;
    const iframeSummary = hybrid.iframeSummary;
    const sessionReplaySummary = hybrid.sessionReplayEvidenceSummary;
    const fingerprintingSummary = hybrid.fingerprintingEvidenceSummary;
    const firstLayerConsentChoices = hybrid.firstLayerConsentChoices as Record<string, unknown>;
    const rejectPath = detail.runtimeArtifacts.rejectPathDepthAndAvailability as Record<string, unknown>;
    assert.ok(embeddedSummary);
    assert.ok(iframeSummary);
    assert.ok(sessionReplaySummary);
    assert.ok(fingerprintingSummary);
    assert.ok(firstLayerConsentChoices);
    assert.ok(rejectPath);
    assert.equal(detail.scan.pagesScanned, 1);
    assert.equal(detail.accessPostureSummary.pagesScanned, 1);
    assert.equal(detail.accessPostureSummary.homepageFetchStatus, "success");
    assert.equal(detail.accessPostureSummary.stopReason, null);
    assert.equal(detail.snapshot?.verified_public_surfaces_count, 1);

    assert.equal(embeddedSummary.embeddedContentObserved, true);
    assert.equal(iframeSummary.preConsentIframeCount, 2);
    assert.equal(iframeSummary.thirdPartyPreConsentIframeCount, 2);
    const iframeInventory = buildIframeInventoryRows(hybrid, "example.test");
    assert.equal(iframeInventory.length, 2);
    assert.ok(iframeInventory.every(row => row.type === "embed" && classifyInventoryEvidence(row) === "Contextual"));
    assert.ok(iframeInventory.every(row => row.requestCount === null && row.cookieDetails.length === 0));
    assert.ok(iframeInventory.some(row => row.domains.includes("www.google.com") || row.domains.includes("google.com")));
    assert.equal(iframeInventory.find(row => row.rawProducts.includes("Google Maps embed"))?.purpose, "Embedded maps");
    // An iframe-only fixture must not acquire a synthetic request observation.
    assert.equal(detail.trackerVendors.some(row => row.vendorName === "Google Maps embed"), false);
    const vendorObservations = hybrid.requestToVendorObservations as unknown as Array<Record<string, unknown>>;
    assert.equal(vendorObservations.find(row => row.vendor === "Microsoft Clarity")?.servicePurpose, "Session replay");
    // Replayed current matches identify the registry used for this projection;
    // legacy compatibility is checked independently at the retained contract.
    const registry = vendorObservations.find(row => row.vendor === "Microsoft Clarity")?.registryAttribution as Record<string, unknown>;
    assert.equal(registry.contractVersion, "vendor-registry-attribution-v1");
    assert.equal(registry.resolverVersion, CANONICAL_VENDOR_RESOLVER_VERSION);
    assert.match(String(registry.serviceId), /^svc_[a-f0-9]{12}$/);
    assert.deepEqual(embeddedSummary.embeddedContentHosts, ["youtube.com", "google.com", "connect.facebook.net"]);
    assert.deepEqual(embeddedSummary.embeddedContentPurposeBuckets, {
      fontStaticResource: [],
      formOrChatWidget: [],
      mapEmbed: ["google.com"],
      mediaEmbed: ["youtube.com"],
      otherEmbeddedContent: [],
      socialEmbed: ["connect.facebook.net"],
      videoAdSdk: []
    });
    const embeddedObservations = embeddedSummary.observations as Array<Record<string, unknown>>;
    const facebookObservation = embeddedObservations.find((row) => row.hostname === "connect.facebook.net");
    assert.equal(facebookObservation?.initiatorType, "script");
    assert.equal(facebookObservation?.resourceType, "script");
    assert.equal(facebookObservation?.referrerSent, true);
    assert.equal(facebookObservation?.pageUrlSharedViaReferrer, true);
    assert.equal(sessionReplaySummary.preConsentObserved, true);
    assert.deepEqual(sessionReplaySummary.vendors, ["Microsoft Clarity"]);
    assert.equal(fingerprintingSummary.coverageRetained, true);
    assert.equal(fingerprintingSummary.fingerprintingObserved, false);
    assert.equal(fingerprintingSummary.assessmentContractVersion, "fingerprinting_evidence_assessment.v1");
    assert.equal(fingerprintingSummary.assessmentStrength, "contextual_only");
    assert.equal(fingerprintingSummary.coordinatedSignalClusterObserved, false);
    assert.equal(fingerprintingSummary.distinctAttributeFamilyCount, 1);
    assert.equal(fingerprintingSummary.strongCorroboratorObserved, false);
    assert.deepEqual(fingerprintingSummary.highEntropySignals, ["HTMLCanvasElement.toDataURL"]);
    assert.equal(firstLayerConsentChoices.rejectControlObserved, false);
    const requestPurposeRows = hybrid.requestPurposeClassificationConfidence as unknown as Array<Record<string, unknown>>;
    const clarityRequest = requestPurposeRows.find((row) => row.requestUrl === "https://c.clarity.ms/collect");
    assert.equal(clarityRequest?.method, "POST");
    assert.equal(clarityRequest?.essentiality, "non_essential");
    assert.deepEqual(clarityRequest?.identifierParameterNames, ["client_id"]);
    assert.deepEqual(clarityRequest?.cookieNamesSent, ["session-id"]);
    assert.equal(clarityRequest?.initiatorUrl, "https://www.clarity.ms/tag/example.js?secret=[redacted]");
    assert.equal(clarityRequest?.responseObserved, true);
    assert.equal(clarityRequest?.responseStorageAttempted, true);
    assert.deepEqual(clarityRequest?.responseCookieNamesSet, ["clarity-id"]);
    const sourcebusterLibraryRequest = requestPurposeRows.find((row) =>
      row.requestUrl === "https://example.test/wp-content/plugins/woocommerce/assets/js/sourcebuster/sourcebuster.min.js"
    );
    const sourcebusterCollectionRequest = requestPurposeRows.find((row) =>
      row.requestUrl === "https://example.test/analytics/collect?visitor_id=[redacted]"
    );
    assert.equal(sourcebusterLibraryRequest?.classification, "library");
    assert.equal(sourcebusterLibraryRequest?.essentiality, "unknown");
    assert.equal(sourcebusterLibraryRequest?.firstPartyOrThirdParty, "first_party");
    assert.equal(sourcebusterCollectionRequest?.classification, "tracker_beacon");
    assert.equal(sourcebusterCollectionRequest?.essentiality, "non_essential");
    assert.equal(sourcebusterCollectionRequest?.firstPartyOrThirdParty, "first_party");
    assert.deepEqual(sourcebusterCollectionRequest?.identifierParameterNames, ["visitor_id"]);
    assert.ok(
      (detail.runtimeArtifacts.consent_baseline_tracker_evidence_urls as string[]).includes(
        "https://example.test/analytics/collect?visitor_id=[redacted]"
      ),
      "a concrete same-site analytics collection event must enter the canonical pre-consent tracking evidence"
    );
    assert.equal(detail.snapshot?.preconsent_tracking_detected, true);
    const cookieWriteRows = hybrid.cookieWriteObservations as unknown as Array<Record<string, unknown>>;
    const unknownCookie = cookieWriteRows.find((row) => row.cookieName === "unclassified-session-cookie");
    assert.ok(unknownCookie, JSON.stringify(cookieWriteRows));
    assert.equal(unknownCookie?.category, "unknown");
    assert.equal(unknownCookie?.essentiality, "unknown");
    assert.equal(unknownCookie?.nonEssential, false);
    assert.equal(
      requestPurposeRows.some((row) =>
        row.requestUrl === "https://connect.facebook.net/en_US/fbevents.js" && row.vendor === "Microsoft Clarity"
      ),
      false,
      "an unmatched request must not borrow the first retained vendor"
    );
    assert.equal(rejectPath.rejectControlObserved, false);
    assert.equal(rejectPath.rejectAvailableOnFirstLayer, false);
    assert.equal(rejectPath.gdprEprivacyConsentSurfaceObserved, "unconfirmed");

    const outcomes = deriveGdprEprivacyCoveragePolicyOutcomes({
      coverageLimited: false,
      events: detail.events,
      runtimeArtifacts: detail.runtimeArtifacts,
      scanCompleted: true,
      snapshot: detail.snapshot
    });
    const socialMediaEmbed = outcomes.social_media_embed_pre_consent;
    assert.equal(socialMediaEmbed?.status, "Gap observed");
    assert.deepEqual(socialMediaEmbed?.criticalEvidence.retainedEvidence.providers, ["YouTube", "Meta/Facebook"]);
    assert.equal(socialMediaEmbed?.criticalEvidence.retainedEvidence.firstSocialMediaEmbedObservedMs, 980);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail keeps unknown third-party requests and lone browser API reads out of findings", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/inventory-only-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-07-16T13:44:14.000Z",
      consentUiObservations: [],
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: false,
        preConsentTrackingObserved: false
      },
      modulesRun: [{
        completedAt: "2026-07-16T13:44:14.000Z",
        durationMs: 14000,
        errors: [],
        evidenceRefs: [],
        moduleName: "preConsentRuntimeScanner",
        startedAt: "2026-07-16T13:44:00.000Z",
        status: "completed",
        timingBreakdown: [{ label: "browser api probe install", durationMs: 1 }]
      }],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "unknown_1",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "mwa.example.digital",
          requestUrl: "https://mwa.example.digital/app.js",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 1400,
          url: "https://mwa.example.digital/app.js"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "unknown_2",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "mwa.example.digital",
          requestUrl: "https://mwa.example.digital/config.json",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 1600,
          url: "https://mwa.example.digital/config.json"
        }
      ],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [],
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "complete",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 2,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 2
        },
        silentEmpty: false
      },
      runtimeTimeline: [{
        consentStateAtTime: "pre_consent",
        eventId: "browser_api_1",
        eventType: "browser_api_access",
        evidenceRefs: [{
          eventType: "browser_api_access",
          excerpt: "plugins",
          label: "Browser API access: Navigator.mimeTypes",
          refId: "browser_api_1"
        }],
        hostname: "example.test",
        sourceScanner: "pre_consent_runtime",
        timestampMs: 6400,
        url: "https://example.test/"
      }],
      scanId: "inventory-only-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      startedAt: "2026-07-16T13:44:00.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");

    const base = makeScanRecord();
    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...base.scan,
        domainHostname: "example.test",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: { artifactOnly: true, localOnly: true, productionFindingIntegration: false }
          }
        }
      }
    }));

    assert.equal(detail.snapshot?.preconsent_tracking_detected, false);
    assert.equal(detail.snapshot?.tracking_before_consent_detected, false);
    assert.equal(detail.snapshot?.tracker_count_total, 0);
    assert.equal(detail.runtimeArtifacts?.consent_preconsent_violation_count, 0);
    assert.deepEqual(detail.runtimeArtifacts?.consent_baseline_tracker_evidence_urls, []);
    assert.equal(detail.signals.some((signal) => signal.key === "privacy.preconsent_tracking_detected"), false);
    const fingerprintingSummary = detail.runtimeArtifacts?.fingerprintingEvidenceSummary as Record<string, unknown>;
    assert.equal(fingerprintingSummary.fingerprintingObserved, false);
    assert.equal(fingerprintingSummary.artifactCount, 1);
    assert.equal(fingerprintingSummary.assessmentStrength, "contextual_only");
    assert.equal(fingerprintingSummary.coordinatedSignalClusterObserved, false);
    assert.equal(fingerprintingSummary.promotionEligible, false);

    const outcomes = deriveGdprEprivacyCoveragePolicyOutcomes({
      coverageLimited: false,
      events: detail.events,
      runtimeArtifacts: detail.runtimeArtifacts,
      scanCompleted: true,
      snapshot: detail.snapshot
    });
    assert.equal(outcomes.device_identification_fingerprinting_signal_observed?.status, "Not observed");
    assert.equal(outcomes.session_replay_fingerprinting_review?.status, "Not observed");
  } finally {
    process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail promotes a canonical Umami gateway fetch into report and score findings", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/umami-gateway-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-07-22T09:48:26.000Z",
      consentUiObservations: [],
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: false,
        preConsentTrackingObserved: true
      },
      modulesRun: [{
        completedAt: "2026-07-22T09:48:26.000Z",
        durationMs: 12000,
        errors: [],
        evidenceRefs: [],
        moduleName: "preConsentRuntimeScanner",
        startedAt: "2026-07-22T09:48:14.000Z",
        status: "completed",
        timingBreakdown: []
      }],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "umami_script",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "cloud.umami.is",
          requestUrl: "https://cloud.umami.is/script.js",
          resourceType: "script",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 6400,
          url: "https://cloud.umami.is/script.js"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "umami_send",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "gateway.umami.is",
          collectionEndpointObserved: true,
          requestUrl: "https://gateway.umami.is/api/send",
          resourceType: "fetch",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 6550,
          url: "https://gateway.umami.is/api/send"
        }
      ],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [{
        basis: ["umami_cloud_analytics_runtime", "hostname_match", "url_pattern_match"],
        confidence: 0.9,
        entity: "Umami Software, Inc.",
        matchedCookieNames: [],
        matchedEvidenceIds: ["umami_script", "umami_send"],
        matchedEvidenceRefs: [
          { eventId: "umami_script", eventType: "network_request", refId: "ref_umami_script", url: "https://cloud.umami.is/script.js" },
          { eventId: "umami_send", eventType: "network_request", refId: "ref_umami_send", url: "https://gateway.umami.is/api/send" }
        ],
        matchedHostnames: ["cloud.umami.is", "gateway.umami.is"],
        matchedUrls: ["https://cloud.umami.is/script.js", "https://gateway.umami.is/api/send"],
        observationId: "vendor_umami",
        product: "Umami Analytics",
        purpose: "analytics",
        regulatoryRelevance: ["consent", "analytics", "audience_measurement", "third_party_runtime"],
        vendor: "Umami"
      }],
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "complete",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 2,
          normalizedVendors: 1,
          observedJourneys: 0,
          thirdPartyRequests: 2
        },
        silentEmpty: false
      },
      scanId: "umami-gateway-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      startedAt: "2026-07-22T09:48:14.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");

    const base = makeScanRecord();
    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...base.scan,
        domainHostname: "example.test",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: { artifactOnly: true, localOnly: true, productionFindingIntegration: false }
          }
        }
      }
    }));

    assert.equal(detail.snapshot?.preconsent_tracking_detected, true);
    assert.equal(detail.runtimeArtifacts?.consent_preconsent_violation_count, 1);
    assert.deepEqual(detail.runtimeArtifacts?.consent_baseline_tracker_vendor_names, ["Umami Analytics"]);
    assert.equal(detail.preconsentViolations.some((row) => row.vendorName === "Umami Analytics"), true);
    const reportFindings = buildScanReportUnifiedFindingsForScan(detail as unknown as Record<string, unknown>);
    assert.equal(reportFindings.some((finding) => finding.unifiedFindingId === "preconsent_tracking"), true);
    const scoreProjection = buildCanonicalGdprEprivacyShadowProjection(detail);
    assert.equal(scoreProjection.unifiedFindings.some((finding) => finding.unifiedFindingId === "preconsent_tracking"), true);
  } finally {
    process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail fails closed when scoring requires a missing evidence bundle", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/missing-required-bundle-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    const base = makeScanRecord();
    const scanRecord = makeScanRecord({
      scan: {
        ...base.scan,
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: { artifactOnly: true, localOnly: true, productionFindingIntegration: false }
          }
        }
      }
    });

    await assert.rejects(
      materializeLocalV2DagScanDetail(scanRecord, { requireBundle: true }),
      /Required local v2 DAG evidence bundle was unavailable/
    );
  } finally {
    process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail projects retained first-layer optional toggle defaults", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/consent-toggle-defaults-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-17T13:14:02.000Z",
      consentUiObservations: [
        {
          observationId: "consent_ui_pre_consent",
          observedAtMs: 900,
          likelyPresent: true,
          basis: ["keyword:cookie", "control:accept_all:Accept All", "control:reject_all:Reject All"],
          textExcerpt: "We use cookies for analytics and advertising. Manage optional cookie purposes below.",
          layerInspected: "first_layer",
          visibleChoiceLabels: ["Reject All", "Accept All"],
          defaultToggleStatesObserved: true,
          nonEssentialDefaultsOff: false,
          defaultTogglePurposeLabels: ["Analytics cookies"],
          precheckedOptionalPurposeCount: 1,
          precheckedOptionalPurposeLabels: ["Analytics cookies"],
          acceptControlObserved: true,
          rejectControlObserved: true,
          managePreferencesControlObserved: false,
          controls: [
            {
              actionType: "reject_all",
              classifierReasonCodes: ["canonical_match"],
              label: "Reject All",
              visible: true
            },
            {
              actionType: "accept_all",
              classifierReasonCodes: ["canonical_match"],
              label: "Accept All",
              visible: true
            }
          ],
          confidence: 0.86,
          evidenceRefs: []
        }
      ],
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: true,
        preConsentTrackingObserved: false
      },
      iframeEvents: [],
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [],
      policySurfaceObservations: [],
      runtimeTimeline: [],
      scanId: "consent-toggle-defaults-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      startedAt: "2026-06-17T13:13:50.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");
    await writeFile(
      path.join(outDir, "ConsentControlGeometryEvidence.json"),
      `${JSON.stringify(completedConsentGeometryFixture({
        controls: [
          { actionType: "reject_all", label: "Reject All" },
          { actionType: "accept_all", label: "Accept All" },
        ],
        pageUrl: "https://example.test/",
      }), null, 2)}\n`,
      "utf8",
    );

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));
    const firstLayerChoices = detail.runtimeArtifacts?.firstLayerConsentChoices as Record<string, unknown> | undefined;
    assert.equal(firstLayerChoices?.defaultToggleStatesObserved, true);
    assert.equal(firstLayerChoices?.nonEssentialDefaultsOff, false);
    assert.deepEqual(firstLayerChoices?.precheckedOptionalPurposeLabels, ["Analytics cookies"]);
    assert.equal(detail.runtimeArtifacts?.consentActionableChoiceObserved, true);
    assert.equal(detail.runtimeArtifacts?.cmpFrameworkSignalObserved, undefined);
    assert.equal(
      (detail.runtimeArtifacts?.consentTimeline as Record<string, unknown> | undefined)?.firstConsentSurfaceVisibleMs,
      null // This legacy fixture lacks document-bound assessment proof; raw inventory time is not a timeline fallback.
    );

    const outcomes = deriveGdprEprivacyCoveragePolicyOutcomes({
      coverageLimited: false,
      events: detail.events,
      runtimeArtifacts: detail.runtimeArtifacts,
      scanCompleted: true,
      snapshot: detail.snapshot
    });
    assert.equal(outcomes.cookie_banner_preticked_or_implied_consent, undefined);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail reconciles canonical redirects, CMP traffic, consent evidence, and policy surfaces", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/canonical-redirect-cmp-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-07-20T18:10:31.000Z",
      cmpRuntimeObservations: [{
        entity: "Osano",
        observedAtMs: 25700,
        product: "Osano CMP",
        signals: [{ matchedField: "script_host", matchedValueRedacted: "cmp.osano.com", signalType: "script" }],
        vendor: "Osano"
      }],
      consentUiObservations: [{
        observationId: "consent_ui_pre_consent",
        observedAtMs: 25700,
        likelyPresent: true,
        basis: ["control:accept_all:Accept All", "control:reject_all:Reject Non-Essential"],
        textExcerpt: "We use cookies for targeted advertising, personalization, and analytics.",
        layerInspected: "first_layer",
        defaultToggleStatesObserved: true,
        nonEssentialDefaultsOff: true,
        defaultTogglePurposeLabels: ["Targeted advertising", "Personalization", "Analytics"],
        precheckedOptionalPurposeCount: 0,
        controls: [
          { actionType: "manage_preferences", label: "Storage Preferences", visible: true },
          { actionType: "accept_all", label: "Accept All", visible: true },
          { actionType: "reject_all", label: "Reject Non-Essential", visible: true }
        ],
        confidence: 0.95,
        evidenceRefs: []
      }],
      cookieEvents: [],
      derivedRuntimeSignals: { consentBannerLikelyPresent: true, preConsentTrackingObserved: false },
      domSnapshots: [{
        capturedAtMs: 26000,
        textExcerpt: "CIRA Cybersecurity Services helps Canadian organizations improve their security posture with training, protection, and public resources.",
        url: "https://www.cira.ca/en/cybersecurity/"
      }],
      iframeEvents: [],
      modulesRun: [],
      networkEvents: [{
        consentStateAtTime: "pre_consent",
        eventId: "osano-request",
        eventType: "network_request",
        isThirdParty: true,
        method: "GET",
        requestHostname: "cmp.osano.com",
        requestId: "osano-request",
        requestUrl: "https://cmp.osano.com/example/config.js",
        resourceType: "script",
        documentUrl: "https://www.cira.ca/en/cybersecurity/",
        timestampMs: 1800,
        url: "https://cmp.osano.com/example/config.js"
      }],
      normalizedUrl: "https://d-zone.ca/",
      normalizedVendorObservations: [{
        confidence: 0.99,
        entity: "Osano",
        matchedEventIds: ["osano-request"],
        matchedHostnames: ["cmp.osano.com"],
        observedVia: ["network_request"],
        product: "Osano CMP",
        purpose: "consent_management"
      }],
      policySurfaceObservations: [{
        observationId: "privacy-policy",
        surfaceType: "privacy_policy",
        normalizedUrl: "https://www.cira.ca/en/privacy-policy/",
        url: "https://www.cira.ca/en/privacy-policy/",
        status: "fetched",
        confidence: 0.95,
        textExcerpt: "CIRA collects personal information to provide services. Service providers may process it outside Canada. You may request access or correction by contacting our Chief Privacy Officer at privacy@example.test."
      }],
      runtimeTimeline: [],
      scanLaneRuns: [{
        laneId: "consent_proof",
        physicalInvocationId: "aws-request-consent-proof",
        region: "eu-central-1",
        phaseName: "preConsentRuntimeScanner",
        startedAt: "2026-07-20T18:10:00.000Z",
        firstResponseAt: "2026-07-20T18:10:01.000Z",
        firstResponseOffsetMs: 1000,
        firstHttpStatus: 200,
        firstEffectiveUrl: "https://www.cira.ca/en/cybersecurity/",
        navigationCount: 1,
        challengeDetected: false,
        challengeType: null,
        executionOutcome: "success",
        accessOutcome: "representative_page",
        completedAt: "2026-07-20T18:10:20.000Z",
        durationMs: 20000
      }],
      scanId: "canonical-redirect-cmp-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [{
        artifactId: "screenshot_pre_consent",
        capturedAtMs: 25700,
        consentStateAtTime: "pre_consent",
        path: "screenshots/pre-consent.png",
        url: "https://www.cira.ca/en/cybersecurity/"
      }],
      startedAt: "2026-07-20T18:10:00.000Z",
      transportSecurityObservations: [{
        finalUrl: "https://www.cira.ca/en/cybersecurity/",
        httpProbe: {
          redirectChain: ["https://d-zone.ca/", "https://www.cira.ca/en/cybersecurity/"]
        }
      }],
      url: "https://d-zone.ca/"
    }, null, 2)}\n`, "utf8");
    await writeFile(
      path.join(outDir, "ConsentControlGeometryEvidence.json"),
      `${JSON.stringify(completedConsentGeometryFixture({
        cmpName: "Osano CMP",
        controls: [
          { actionType: "manage_preferences", label: "Storage Preferences" },
          { actionType: "accept_all", label: "Accept All" },
          { actionType: "reject_all", label: "Reject Non-Essential" },
        ],
        pageUrl: "https://www.cira.ca/en/cybersecurity/",
      }), null, 2)}\n`,
      "utf8",
    );

    const base = makeScanRecord({
      policyEnrichment: [
        { pageType: "policy_surface", sourceUrl: "https://www.cira.ca/en/cybersecurity/" },
        { pageType: "policy_surface", sourceUrl: "https://www.cira.ca/en/cybersecurity" }
      ] as never,
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "d-zone.ca",
        scanConfigJson: {
          hostname: "d-zone.ca",
          normalizedUrl: "https://d-zone.ca/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: { artifactOnly: true, localOnly: true, profile: "standard", productionFindingIntegration: false }
          }
        }
      }
    });
    const detail = await materializeLocalV2DagScanDetail(base);
    const hybrid = detail.runtimeArtifacts?.hybridRuntimeEvidence as Record<string, unknown>;
    const navigation = hybrid.navigationSummary as Record<string, unknown>;
    const network = hybrid.networkSummary as Record<string, unknown>;
    const consent = detail.runtimeArtifacts?.consentSummary as Record<string, unknown>;
    const choices = detail.runtimeArtifacts?.firstLayerConsentChoices as Record<string, unknown>;
    const consentAssessment = detail.runtimeArtifacts?.consentControlAssessment as Record<string, unknown>;
    const consentAssessmentScan = consentAssessment.scan as Record<string, unknown>;

    assert.equal(detail.accessPostureSummary?.finalEffectiveUrl, "https://www.cira.ca/en/cybersecurity/");
    assert.deepEqual(navigation.redirectChain, ["https://d-zone.ca/", "https://www.cira.ca/en/cybersecurity/"]);
    assert.equal(network.thirdPartyRequestCount, 1);
    assert.equal(detail.runtimeArtifacts?.consentPlatform, "Osano CMP");
    assert.equal(consent.cmpName, "Osano CMP");
    assert.equal(choices.nonEssentialDefaultsOff, true);
    assert.deepEqual(choices.rejectLabels, ["Reject Non-Essential"]);
    assert.equal((choices.screenshotRefs as unknown[]).length, 1);
    assert.equal(consentAssessmentScan.scanId, base.scan.id);
    assert.equal(
      (detail.runtimeArtifacts?.scanLaneRuns as Array<Record<string, unknown>>)[0]?.physicalInvocationId,
      "aws-request-consent-proof",
    );
    assert.deepEqual(detail.policyEnrichment.map((row) => row.pageUrl), ["https://cira.ca/en/privacy-policy"]);
  } finally {
    if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail carries all gstatic matched hosts for inventory grouping", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/gstatic-hosts-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-17T13:14:02.000Z",
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: false,
        preConsentTrackingObserved: true
      },
      iframeEvents: [],
      modulesRun: [
        {
          completedAt: "2026-06-17T13:14:02.000Z",
          durationMs: 12000,
          errors: [],
          evidenceRefs: [],
          moduleName: "preConsentRuntimeScanner",
          startedAt: "2026-06-17T13:13:50.000Z",
          status: "completed",
          timingBreakdown: []
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_t0",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "t0.gstatic.com",
          requestUrl: "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://caltech.edu&size=64",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 1184,
          url: "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://caltech.edu&size=64"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_t1",
          eventType: "network_request",
          evidenceRefs: [],
          hostname: "t1.gstatic.com",
          requestUrl: "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://nbcnews.com&size=64",
          sourceScanner: "pre_consent_runtime",
          thirdParty: true,
          timestampMs: 1220,
          url: "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://nbcnews.com&size=64"
        }
      ],
      normalizedUrl: "https://example.test/",
      normalizedVendorObservations: [
        {
          confidence: 0.9,
          entity: "Google LLC",
          matchedEvidenceRefs: [
            { eventId: "net_t0", eventType: "network_request", label: "t0.gstatic.com", refId: "ref_net_t0" },
            { eventId: "net_t1", eventType: "network_request", label: "t1.gstatic.com", refId: "ref_net_t1" }
          ],
          matchedHostnames: ["t0.gstatic.com", "t1.gstatic.com"],
          observationId: "vendor_google_static",
          product: "Google Static Assets",
          purpose: "infrastructure",
          regulatoryRelevance: ["cdn", "embedded_content", "static_assets", "third_party_runtime"],
          vendor: "Google"
        }
      ],
      observedJourneys: [
        {
          confidence: 0.52,
          displayName: "t0.gstatic.com",
          entryPoint: "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://caltech.edu&size=64",
          evidenceRefs: [
            {
              eventId: "net_t0",
              eventType: "network_request",
              label: "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://caltech.edu&size=64",
              refId: "ref_net_t0",
              url: "https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://caltech.edu&size=64"
            }
          ],
          firstObservedAtMs: 1184,
          journeyType: "endpoint",
          key: "endpoint:t0.gstatic.com"
        },
        {
          confidence: 0.52,
          displayName: "t1.gstatic.com",
          entryPoint: "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://nbcnews.com&size=64",
          evidenceRefs: [
            {
              eventId: "net_t1",
              eventType: "network_request",
              label: "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://nbcnews.com&size=64",
              refId: "ref_net_t1",
              url: "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&url=http://nbcnews.com&size=64"
            }
          ],
          firstObservedAtMs: 1220,
          journeyType: "endpoint",
          key: "endpoint:t1.gstatic.com"
        }
      ],
      policySurfaceObservations: [],
      runtimeTimeline: [],
      scanId: "gstatic-hosts-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      startedAt: "2026-06-17T13:13:50.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "example.test",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const googleStatic = detail.trackerVendors.find((vendor) => vendor.vendorName === "Google Static Assets");
    assert.ok(googleStatic);
    assert.equal(googleStatic.vendorCategory, "infrastructure");
    assert.equal(
      (googleStatic as unknown as Record<string, unknown>).vendorDisplayCategory,
      "CDN"
    );
    assert.deepEqual(
      ((googleStatic as unknown as Record<string, unknown>).matchedHostnames as string[]).sort(),
      ["t0.gstatic.com", "t1.gstatic.com"]
    );
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail derives visual evidence key from Lambda artifact URI", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/visual-evidence-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-17T13:14:02.000Z",
      cookieEvents: [],
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://example.test/",
      policySurfaceObservations: [],
      runtimeTimeline: [],
      scanId: "visual-evidence-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent_settled",
          capturedAtMs: 1500,
          captureMethod: "primary_viewport_fallback",
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/visual-evidence-fixture/screenshot-pre-consent-settled.png",
          url: "https://example.test/"
        },
        {
          artifactId: "screenshot_pre_consent_full_page",
          capturedAtMs: 1400,
          captureMethod: "primary_full_page",
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/visual-evidence-fixture/screenshot-pre-consent-full-page.jpg",
          url: "https://example.test/"
        },
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 1200,
          captureMethod: "primary_viewport_fallback",
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/visual-evidence-fixture/screenshot-pre-consent.png",
          url: "https://example.test/"
        }
      ],
      startedAt: "2026-06-17T13:13:50.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");

    const scanRecord = makeScanRecord({
      events: [
        {
          createdAt: "2026-06-17T13:14:02.000Z",
          eventType: "v2_lambda_result.received",
          id: "event-visual-1",
          message: "Local v2 DAG Lambda returned a completed artifact-only result.",
          metadataJson: {
            artifactOnly: true,
            artifactPointers: {
              scanArtifactUri: "s3://ws01-scan-artifacts-199536052647-us-west-1/v2-dag-lambda/local/visual-evidence-fixture/CanonicalEvidenceBundle.json"
            },
            processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
            productionFindingIntegration: false
          }
        }
      ],
      scan: {
        ...makeScanRecord().scan,
        id: "5e7bcbc6-aa9f-41de-80da-a04335cc2b6a",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    });
    const detail = await materializeLocalV2DagScanDetail(scanRecord);

    const visualArtifacts = detail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined;
    assert.equal(visualArtifacts?.[0]?.bucket, "ws01-scan-artifacts-199536052647-us-west-1");
    assert.equal(visualArtifacts?.[0]?.id, "local_v2:screenshot_pre_consent_settled");
    assert.equal(visualArtifacts?.[0]?.capture_method, "primary_viewport_fallback");
    assert.equal(
      visualArtifacts?.[0]?.key,
      "v2-dag-lambda/local/visual-evidence-fixture/auxiliary/screenshot-pre-consent-settled.png"
    );
    assert.equal(
      visualArtifacts?.[1]?.key,
      "v2-dag-lambda/local/visual-evidence-fixture/auxiliary/screenshot-pre-consent-full-page.jpg"
    );
    assert.equal(
      visualArtifacts?.[2]?.key,
      "v2-dag-lambda/local/visual-evidence-fixture/auxiliary/screenshot-pre-consent.png"
    );

    const bundlePath = path.join(outDir, "CanonicalEvidenceBundle.json");
    const withheldBundle = JSON.parse(await readFile(bundlePath, "utf8")) as Record<string, unknown>;
    withheldBundle.homepageScreenshot = {
      status: "withheld",
      reason: "sensitive_visual_content"
    };
    withheldBundle.screenshots = (withheldBundle.screenshots as Array<Record<string, unknown>>).map((screenshot) => ({
      ...screenshot,
      retentionStatus: "withheld",
      withheldReason: "sensitive_visual_content"
    }));
    await writeFile(bundlePath, `${JSON.stringify(withheldBundle, null, 2)}\n`, "utf8");
    const withheldDetail = await materializeLocalV2DagScanDetail(scanRecord);
    const withheldArtifacts = withheldDetail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined;
    assert.deepEqual(withheldDetail.runtimeArtifacts?.homepage_screenshot, {
      status: "withheld",
      reason: "sensitive_visual_content"
    });
    assert.equal(withheldArtifacts?.[0]?.status, "withheld");
    assert.equal(withheldArtifacts?.[0]?.status_reason, "sensitive_visual_content");
    assert.equal(withheldArtifacts?.[0]?.key, null);

    const partiallyRetainedBundle = JSON.parse(await readFile(bundlePath, "utf8")) as Record<string, unknown>;
    partiallyRetainedBundle.homepageScreenshot = { status: "available" };
    partiallyRetainedBundle.screenshots = (
      partiallyRetainedBundle.screenshots as Array<Record<string, unknown>>
    ).map((screenshot, index) => {
      if (index === 0) {
        return {
          ...screenshot,
          displayStatus: "withheld",
          displayWithheldReason: "safety_check_unavailable",
          retentionStatus: "withheld",
          safetyFailureCode: "finalization_deadline_exceeded",
          withheldReason: "safety_check_unavailable"
        };
      }
      const {
        displayWithheldReason: _displayWithheldReason,
        safetyFailureCode: _safetyFailureCode,
        withheldReason: _withheldReason,
        ...retained
      } = screenshot;
      return {
        ...retained,
        displayStatus: "available",
        retentionStatus: "available"
      };
    });
    await writeFile(bundlePath, `${JSON.stringify(partiallyRetainedBundle, null, 2)}\n`, "utf8");
    const partiallyRetainedDetail = await materializeLocalV2DagScanDetail(scanRecord);
    const partiallyRetainedArtifacts = partiallyRetainedDetail.runtimeArtifacts
      ?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined;
    assert.deepEqual(partiallyRetainedDetail.runtimeArtifacts?.homepage_screenshot, {
      status: "available"
    });
    assert.equal(partiallyRetainedArtifacts?.[0]?.status, "withheld");
    assert.equal(partiallyRetainedArtifacts?.[0]?.key, null);
    assert.equal(partiallyRetainedArtifacts?.[1]?.status, "available");
    assert.equal(typeof partiallyRetainedArtifacts?.[1]?.key, "string");

    const { RUNTIME_VIEWPORT_ID, RUNTIME_VIEWPORT_FILENAME } = await import("@certscore/contracts");
    const documentIdentity = {source: "cdp_loader_id", token: "runtime-only"};
    const url = "https://example.test/";
    const hash = "a".repeat(64);
    const snapshot = { artifactId: "dom_text_pre_consent", url, documentIdentity, capturedAtMs: 100,
      consentStateAtTime: "pre_consent", textExcerpt: "Our catalog describes products and services for our customers. ".repeat(6),
      runtimeDocumentCapture: {version: "runtime_document_capture.v1",
        response: {origin: "https://example.test", status: 200, route: "committed", documentToken: documentIdentity.token,
          requestUrlSha256: createHash("sha256").update(url).digest("hex")}, viewportAttempted: true,
        viewport: {sha256: hash, sizeBytes: 90000}} };
    partiallyRetainedBundle.runtimeMetadataSnapshots = [snapshot];
    (partiallyRetainedBundle.screenshots as unknown[]).push({ artifactId: RUNTIME_VIEWPORT_ID, url, documentIdentity,
      path: "/worker/worker-runtime_evidence-" + RUNTIME_VIEWPORT_FILENAME, capturedAtMs: 200,
      captureMethod: "primary_viewport_fallback", consentStateAtTime: "pre_consent", retentionStatus: "available", displayStatus: "available" });
    await writeFile(bundlePath, JSON.stringify(partiallyRetainedBundle));
    const runtimeDetail = await materializeLocalV2DagScanDetail(scanRecord);
    const runtimeImage = (runtimeDetail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>>)
      .find(row => row.id === "local_v2:" + RUNTIME_VIEWPORT_ID);
    assert.equal(runtimeImage?.capture_step, "runtime_viewport");
    assert.equal(runtimeImage?.sha256, hash);
    assert.equal(runtimeImage?.mime_type, "image/jpeg");
    assert.equal(runtimeImage?.bannerCrop, undefined);
    assert.match(String(runtimeImage?.key), /auxiliary\/worker-runtime_evidence-screenshot-pre-consent-runtime-viewport\.jpg$/);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail prefers pre-consent geometry proof screenshots for visual evidence", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/visual-geometry-proof-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-29T13:43:12.000Z",
      consentUiObservations: [
        {
          observationId: "consent_ui_pre_consent",
          likelyPresent: true,
          layerInspected: "first_layer",
          acceptControlObserved: true,
          rejectControlObserved: false,
          managePreferencesControlObserved: false,
          visibleChoiceLabels: ["Accept All"],
          controls: [
            {
              actionType: "accept_all",
              classifierReasonCodes: ["matched_accept", "match_strength_direct", "context_satisfied"],
              label: "Accept All",
              matchedLocale: "en",
              matchedTerm: "accept all",
              matchStrength: "direct",
              role: "button",
              selectorHint: "#onetrust-accept-btn-handler",
              tagName: "button",
              visible: true
            }
          ],
          basis: ["control:accept_all:Accept All"],
          inventoryDiagnostics: {
            retainedControlCount: 1
          }
        }
      ],
      cookieEvents: [],
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://example.test/",
      policySurfaceObservations: [],
      runtimeTimeline: [],
      scanId: "visual-geometry-proof-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        ...["cmp_controls", "packet_recovery", "cmp_empty"].map((kind) => ({
          artifactId: `screenshot_pre_consent_${kind}`,
          capturedAtMs: 32000,
          captureMethod: "primary_viewport_fallback",
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: `/tmp/certscore-v2/visual-geometry-proof-fixture/screenshot-pre-consent-${kind.replaceAll("_", "-")}.png`,
          url: "https://example.test/",
          displayStatus: kind === "cmp_empty" ? "withheld" : "available",
          retentionStatus: kind === "cmp_empty" ? "withheld" : "available",
          ...(kind === "cmp_empty" ? { displayWithheldReason: "safety_check_unavailable" } : {}),
        })),
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 8402,
          captureMethod: "primary_viewport_fallback",
          consentStateAtTime: "pre_consent",
          pagePhase: "dom_content_loaded",
          path: "/tmp/certscore-v2/visual-geometry-proof-fixture/screenshot-pre-consent.png",
          url: "https://example.test/"
        },
        {
          artifactId: "screenshot_pre_consent_geometry_proof",
          capturedAtMs: 32005,
          captureMethod: "primary_viewport_fallback",
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/visual-geometry-proof-fixture/screenshot-pre-consent-geometry-proof.png",
          url: "https://example.test/"
        }
      ],
      startedAt: "2026-06-29T13:42:39.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");
    await writeFile(path.join(outDir, "ConsentControlGeometryEvidence.json"), `${JSON.stringify({
      artifactVersion: "consent_control_geometry.v1",
      candidates: [
        {
          actionType: "reject_all",
          boundingBox: { x: 780, y: 201, width: 166, height: 22, top: 201, right: 946, bottom: 223, left: 780 },
          decisionStatus: "confirmed_visible",
          enabled: true,
          intersectsViewport: true,
          label: "Continue without accepting",
          layer: "first_layer",
          selectorHint: "button.continue-without-accepting",
          tagName: "button"
        },
        {
          actionType: "other",
          boundingBox: { x: 419, y: 631, width: 256, height: 44, top: 631, right: 675, bottom: 675, left: 419 },
          decisionStatus: "ambiguous",
          enabled: true,
          intersectsViewport: true,
          label: "Set up the collection of your data",
          layer: "first_layer",
          selectorHint: "button.setup",
          tagName: "button"
        },
        {
          actionType: "accept_all",
          boundingBox: { x: 691, y: 631, width: 256, height: 44, top: 631, right: 947, bottom: 675, left: 691 },
          decisionStatus: "clipped",
          enabled: true,
          intersectsViewport: true,
          label: "Accept all the collection of your data",
          layer: "first_layer",
          selectorHint: "button.accept-all",
          tagName: "button"
        },
        {
          actionType: "reject_all",
          boundingBox: { x: 419, y: 691, width: 528, height: 16, top: 691, right: 947, bottom: 707, left: 419 },
          decisionStatus: "confirmed_visible",
          enabled: true,
          intersectsViewport: true,
          label: "Refuse all the collection of your data",
          layer: "first_layer",
          selectorHint: "button.refuse-all",
          tagName: "button"
        }
      ],
      cmp: { detected: true, name: "Consentmanager", confidence: 0.89, reasonCodes: [], matchedSignals: [], detections: [] },
      containers: [
        {
          layer: "first_layer",
          textExcerpt: "We and our partners use cookies and process personal data for advertising purposes. Set up. Accept all. Refuse all."
        }
      ],
      pageUrl: "https://example.test/",
      sourceScanner: "consent_control_geometry_diagnostic",
      summary: {
        cmpDetected: true,
        cmpName: "Consentmanager",
        confidence: 0.89,
        firstLayerAccept: true,
        firstLayerOptions: false,
        firstLayerReject: true,
        limitations: []
      }
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      events: [
        {
          createdAt: "2026-06-29T13:43:12.000Z",
          eventType: "v2_lambda_result.received",
          id: "event-visual-proof-1",
          message: "Local v2 DAG Lambda returned a completed artifact-only result.",
          metadataJson: {
            artifactOnly: true,
            artifactPointers: {
              scanArtifactUri: "s3://certscore-v2-dag-local-artifacts-eu-west-1-199536052647/v2-dag-lambda/local/visual-geometry-proof-fixture/CanonicalEvidenceBundle.json"
            },
            processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
            productionFindingIntegration: false
          }
        }
      ],
      scan: {
        ...makeScanRecord().scan,
        id: "39567926-04da-4596-a44e-a48d9a8091a3",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const visualArtifacts = detail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined;
    assert.equal(visualArtifacts?.[0]?.id, "local_v2:screenshot_pre_consent_geometry_proof");
    assert.equal(visualArtifacts?.[0]?.capture_method, "primary_viewport_fallback");
    assert.equal(
      visualArtifacts?.[0]?.key,
      "v2-dag-lambda/local/visual-geometry-proof-fixture/auxiliary/screenshot-pre-consent-geometry-proof.png"
    );
    assert.deepEqual(visualArtifacts?.map((artifact) => artifact.id), [
      "local_v2:screenshot_pre_consent_geometry_proof",
      "local_v2:screenshot_pre_consent_packet_recovery",
      "local_v2:screenshot_pre_consent_cmp_controls",
      "local_v2:screenshot_pre_consent_cmp_empty",
      "local_v2:screenshot_pre_consent",
    ]);
    assert.equal(visualArtifacts?.[2]?.status, "available");
    assert.equal(visualArtifacts?.[2]?.key,
      "v2-dag-lambda/local/visual-geometry-proof-fixture/auxiliary/screenshot-pre-consent-cmp-controls.png");
    assert.equal(visualArtifacts?.[3]?.status, "withheld");
    assert.equal(visualArtifacts?.[3]?.key, null, "withheld images must not acquire a serving pointer");
    assert.equal(visualArtifacts?.[3]?.status_reason, "safety_check_unavailable");
    const firstLayerChoices = detail.runtimeArtifacts?.firstLayerConsentChoices as Record<string, unknown> | undefined;
    assert.equal(detail.runtimeArtifacts?.cmpFrameworkSignalObserved, true);
    assert.equal(detail.runtimeArtifacts?.cmp_vendor_name, "Consentmanager");
    assert.equal(firstLayerChoices?.acceptControlObserved, false);
    assert.equal(firstLayerChoices?.rejectControlObserved, true);
    assert.equal(firstLayerChoices?.managePreferencesControlObserved, false);
    assert.deepEqual(firstLayerChoices?.preferenceLabels, []);
    assert.equal(
      (firstLayerChoices?.controls as Array<Record<string, unknown>> | undefined)?.some((control) =>
        control.actionType === "accept_all" && control.label === "Accept All"
      ),
      false,
      "rapid structured controls must not survive a completed geometry rejection",
    );
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail does not count reject-and-subscribe geometry labels as reject availability", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/consent-reject-subscribe-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-29T13:42:59.000Z",
      consentUiObservations: [],
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: true,
        journeySummary: { journeyCount: 0 },
        preConsentTrackingObserved: false,
        sessionReplayOrBehavioralAnalyticsObserved: false,
        thirdPartyCookiesPreConsentObserved: false,
        thirdPartyVendorsObserved: false
      },
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://example.test/",
      policySurfaceObservations: [],
      runtimeTimeline: [],
      scanId: "consent-reject-subscribe-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [],
      startedAt: "2026-06-29T13:42:39.000Z",
      url: "https://example.test/"
    }, null, 2)}\n`, "utf8");
    await writeFile(path.join(outDir, "ConsentControlGeometryEvidence.json"), `${JSON.stringify({
      artifactVersion: "consent_control_geometry.v1",
      candidates: [
        {
          actionType: "accept_all",
          boundingBox: { x: 691, y: 631, width: 256, height: 44, top: 631, right: 947, bottom: 675, left: 691 },
          decisionStatus: "confirmed_visible",
          enabled: true,
          intersectsViewport: true,
          label: "Accept all",
          layer: "first_layer",
          selectorHint: "button.accept-all",
          tagName: "button"
        },
        {
          actionType: "manage_preferences",
          boundingBox: { x: 419, y: 631, width: 256, height: 44, top: 631, right: 675, bottom: 675, left: 419 },
          decisionStatus: "confirmed_visible",
          enabled: true,
          intersectsViewport: true,
          label: "Cookie settings",
          layer: "first_layer",
          selectorHint: "button.settings",
          tagName: "button"
        },
        {
          actionType: "reject_all",
          boundingBox: { x: 419, y: 691, width: 528, height: 44, top: 691, right: 947, bottom: 735, left: 419 },
          decisionStatus: "confirmed_visible",
          enabled: true,
          intersectsViewport: true,
          label: "Reject all and subscribe",
          layer: "first_layer",
          selectorHint: "button.reject-subscribe",
          tagName: "button"
        }
      ],
      cmp: { detected: true, name: "Consentmanager", confidence: 0.89, reasonCodes: [], matchedSignals: [], detections: [] },
      containers: [
        {
          layer: "first_layer",
          textExcerpt: "We use cookies and process personal data for advertising purposes. Cookie settings. Accept all. Reject all and subscribe."
        }
      ],
      pageUrl: "https://example.test/",
      sourceScanner: "consent_control_geometry_diagnostic",
      summary: {
        cmpDetected: true,
        cmpName: "Consentmanager",
        confidence: 0.89,
        firstLayerAccept: true,
        firstLayerOptions: true,
        firstLayerReject: false,
        limitations: []
      }
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        id: "2b56a6bc-ef9a-4b42-98af-56f1a395b612",
        scanConfigJson: {
          hostname: "example.test",
          normalizedUrl: "https://example.test/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const firstLayerChoices = detail.runtimeArtifacts?.firstLayerConsentChoices as Record<string, unknown> | undefined;
    const rejectPath = detail.runtimeArtifacts?.rejectPathDepthAndAvailability as Record<string, unknown> | undefined;
    assert.equal(firstLayerChoices?.acceptControlObserved, true);
    assert.equal(firstLayerChoices?.managePreferencesControlObserved, true);
    assert.equal(firstLayerChoices?.rejectControlObserved, false);
    assert.deepEqual(firstLayerChoices?.rejectLabels, []);
    assert.equal(
      (firstLayerChoices?.visibleChoiceLabels as string[] | undefined)?.some((label) => /subscribe/i.test(label)),
      false,
    );
    assert.equal(rejectPath?.rejectControlObserved, false);
    assert.equal(rejectPath?.rejectAvailableOnFirstLayer, false);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail promotes retained access-denied pages to scan no-go", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/no-go-access-denied-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-17T13:14:02.000Z",
      consentUiObservations: [
        {
          basis: ["dom_text_fallback_after_consent_ui_timeout"],
          confidence: 0.9,
          likelyPresent: false,
          observationId: "consent_ui_pre_consent",
          textExcerpt: "Access to this site has been denied.",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [
        {
          consentStateAtTime: "pre_consent",
          domain: ".latimes.com",
          firstParty: true,
          httpOnly: true,
          name: "_abck",
          sameSite: "Lax",
          secure: true,
          timestampMs: 700,
          valueHash: "blocked-page-cookie"
        }
      ],
      modulesRun: [],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "static.latimes.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 650,
          url: "https://static.latimes.com/error.css"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "bot-manager.example",
          isThirdParty: true,
          thirdParty: true,
          timestampMs: 790,
          url: "https://bot-manager.example/fingerprint.js"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "bot-manager.example",
          isThirdParty: true,
          thirdParty: true,
          timestampMs: 820,
          url: "https://bot-manager.example/collect"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "static.latimes.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 940,
          url: "https://static.latimes.com/error.js"
        }
      ],
      normalizedVendorObservations: [
        {
          confidence: 0.92,
          evidenceRefs: [],
          observedEventIds: [],
          product: "Bot Manager",
          purposes: ["security"],
          vendor: "Example Bot Manager"
        }
      ],
      normalizedUrl: "https://www.latimes.com/",
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "limited_none",
        fallbackModesUsed: ["dom_text_fallback_after_consent_ui_timeout"],
        limitationKeys: ["access_denied_page"],
        notes: ["Access denied page captured before consent/runtime evidence was retained."],
        observationCounts: {
          cookiesBeforeConsent: 1,
          normalizedVendors: 1,
          thirdPartyRequests: 2
        }
      },
      runtimeTimeline: [],
      scanId: "latimes-no-go-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 1200,
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/latimes-no-go-fixture/screenshot-pre-consent.png",
          url: "https://www.latimes.com/"
        }
      ],
      startedAt: "2026-06-17T13:13:50.000Z",
      url: "https://latimes.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "latimes.com",
        scanConfigJson: {
          hostname: "latimes.com",
          normalizedUrl: "https://latimes.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualAccessReview = detail.runtimeArtifacts?.visual_access_review as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.equal(scanNoGoAssessment?.scanNoGoConfidence, 0.95);
    assert.deepEqual(scanNoGoAssessment?.reasonCodes, ["access_denied_or_forbidden_page", "scan_no_go_corroborated"]);
    assert.equal(visualAccessReview?.go_no_go, "NO_GO");
    assert.equal(visualAccessReview?.page_state, "access_blocked");
    assert.equal(detail.snapshot?.homepage_fetch_status, "blocked");
    assert.equal(detail.snapshot?.blocked_flag, true);
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.snapshot?.pages_scanned, 0);
    assert.equal(detail.snapshot?.runtime_counts_retained, false);
    assert.equal(detail.snapshot?.third_party_request_count, 0);
    assert.equal(detail.snapshot?.tracking_before_consent_detected, false);
    assert.equal(detail.runtimeArtifacts?.runtime_coverage_status, "limited_none");
    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, false);
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.some((signal) => signal.key === "tracking_before_consent_detected"), false);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail treats Vercel security checkpoint as scan-level no-go", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/vercel-checkpoint-no-go-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "screenshot-pre-consent.png"), syntheticPngHeader(1366, 900, 16_672));
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-23T14:59:04.472Z",
      consentUiObservations: [
        {
          acceptControlObserved: false,
          basis: [
            "bounded_capture_timeout_or_failure",
            "dom_text_fallback_after_consent_ui_timeout",
            "insufficient_banner_keywords"
          ],
          confidence: 0.5,
          controls: [],
          layerInspected: "unknown",
          likelyPresent: false,
          managePreferencesControlObserved: false,
          observationId: "consent_ui_pre_consent",
          observedAtMs: 44746,
          rejectControlObserved: false,
          textExcerpt:
            "Wir überprüfen Ihren Browser\n\nVercel Sicherheitskontrollpunkt\n\n|\n\nfra1::1782226738-6uaer6kpJr2r8BVOQq1yMdHRP0Z12W8K",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [],
      modulesRun: [
        {
          completedAt: "2026-06-23T14:59:04.052Z",
          durationMs: 45809,
          errors: [],
          evidenceRefs: [],
          moduleName: "preConsentRuntimeScanner",
          startedAt: "2026-06-23T14:58:18.243Z",
          status: "completed"
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_2",
          firstParty: true,
          hostname: "numastays.com",
          isThirdParty: false,
          requestUrl: "https://numastays.com/",
          resourceType: "document",
          thirdParty: false,
          timestampMs: 40569,
          url: "https://numastays.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_5",
          firstParty: true,
          hostname: "numastays.com",
          isThirdParty: false,
          requestUrl: "https://numastays.com/.well-known/vercel/security/static/challenge.v2.min.js",
          resourceType: "script",
          thirdParty: false,
          timestampMs: 40926,
          url: "https://numastays.com/.well-known/vercel/security/static/challenge.v2.min.js"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_8",
          firstParty: true,
          hostname: "numastays.com",
          isThirdParty: false,
          requestUrl: "https://numastays.com/.well-known/vercel/security/static/challenge.v2.wasm",
          resourceType: "fetch",
          thirdParty: false,
          timestampMs: 41334,
          url: "https://numastays.com/.well-known/vercel/security/static/challenge.v2.wasm"
        },
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_12",
          firstParty: true,
          hostname: "numastays.com",
          isThirdParty: false,
          requestUrl: "https://numastays.com/.well-known/vercel/security/request-challenge",
          resourceType: "fetch",
          thirdParty: false,
          timestampMs: 45097,
          url: "https://numastays.com/.well-known/vercel/security/request-challenge"
        }
      ],
      normalizedUrl: "https://numastays.com/",
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "usable",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 4,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId: "numastays-vercel-checkpoint-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 41243,
          captureMethod: "primary_viewport_fallback",
          consentStateAtTime: "pre_consent",
          pagePhase: "dom_content_loaded",
          path: path.join(outDir, "screenshot-pre-consent.png"),
          url: "https://numastays.com/"
        }
      ],
      startedAt: "2026-06-23T14:58:18.234Z",
      url: "https://numastays.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "numastays.com",
        scanConfigJson: {
          hostname: "numastays.com",
          normalizedUrl: "https://numastays.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualAccessReview = detail.runtimeArtifacts?.visual_access_review as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.deepEqual(scanNoGoAssessment?.reasonCodes, ["access_denied_or_forbidden_page", "scan_no_go_corroborated"]);
    assert.ok((scanNoGoAssessment?.corroboratorCodes as string[] | undefined)?.includes("low_runtime_activity"));
    assert.equal(visualAccessReview?.go_no_go, "NO_GO");
    assert.equal(visualAccessReview?.page_state, "access_blocked");
    assert.equal(detail.snapshot?.homepage_fetch_status, "blocked");
    assert.equal(detail.snapshot?.blocked_flag, true);
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.snapshot?.pages_scanned, 0);
    assert.equal(detail.snapshot?.runtime_counts_retained, false);
    assert.equal(detail.runtimeArtifacts?.runtime_coverage_status, "limited_none");
    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, false);
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail promotes security block pages even when cookie text resembles consent copy", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/no-go-security-block-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-23T04:37:16.000Z",
      consentUiObservations: [
        {
          basis: ["keyword:cookie", "keyword:cookies"],
          confidence: 0.62,
          likelyPresent: true,
          observationId: "consent_ui_pre_consent",
          textExcerpt: "Please enable cookies. Sorry, you have been blocked You are unable to access www.ikea.com Why have I been blocked? This website is using a security service to protect itself from online attacks. Cloudflare Ray ID: a100cba4df09f3ce",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [
        {
          consentStateAtTime: "pre_consent",
          domain: ".ikea.com",
          firstParty: true,
          name: "cf_clearance",
          sameSite: "Lax",
          timestampMs: 900,
          valueHash: "blocked-page-cookie"
        }
      ],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: true
      },
      modulesRun: [],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.ikea.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 120,
          url: "https://www.ikea.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.ikea.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 500,
          url: "https://www.ikea.com/favicon.ico"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.ikea.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 700,
          url: "https://www.ikea.com/cdn-cgi/challenge-platform/h/b/orchestrate/chl_page/v1"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.ikea.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 760,
          url: "https://www.ikea.com/cdn-cgi/styles/challenges.css"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.ikea.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 820,
          url: "https://www.ikea.com/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js"
        }
      ],
      normalizedVendorObservations: [],
      normalizedUrl: "https://www.ikea.com/",
      policySurfaceObservations: [
        {
          normalizedUrl: "https://ikea.com/privacy-policy",
          status: "failed",
          surfaceType: "privacy_policy",
          url: "/privacy-policy"
        }
      ],
      runtimeCoverage: {
        coverageStatus: "usable",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 1,
          cookiesBeforeConsent: 1,
          networkEvents: 5,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId: "ikea-security-block-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 1986,
          consentStateAtTime: "pre_consent",
          pagePhase: "dom_content_loaded",
          path: "/tmp/certscore-v2/ikea-security-block-fixture/screenshot-pre-consent.png",
          url: "https://www.ikea.com/"
        }
      ],
      startedAt: "2026-06-23T04:37:03.000Z",
      url: "https://ikea.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "ikea.com",
        scanConfigJson: {
          hostname: "ikea.com",
          normalizedUrl: "https://ikea.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualAccessReview = detail.runtimeArtifacts?.visual_access_review as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.deepEqual(scanNoGoAssessment?.reasonCodes, ["access_denied_or_forbidden_page", "scan_no_go_corroborated"]);
    assert.equal(visualAccessReview?.go_no_go, "NO_GO");
    assert.equal(visualAccessReview?.page_state, "access_blocked");
    assert.equal(detail.snapshot?.homepage_fetch_status, "blocked");
    assert.equal(detail.snapshot?.blocked_flag, true);
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.snapshot?.pages_scanned, 0);
    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, false);
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail treats retained bot verification DOM as scan-level no-go", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/no-go-bot-verification-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-25T02:16:00.000Z",
      consentUiObservations: [],
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: false
      },
      domSnapshots: [
        {
          artifactId: "dom_text_pre_consent",
          capturedAtMs: 1400,
          consentStateAtTime: "pre_consent",
          path: "/tmp/certscore-v2/lufthansa-security-check/dom-text-pre-consent.txt",
          textExcerpt: "Security check We apologise for the interruption. We detected unusual behaviour from your browser, which resembles that of a bot. The reasons could be the following: you are using a VPN or privacy software often used by bots."
        }
      ],
      modulesRun: [],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.lufthansa.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 120,
          url: "https://www.lufthansa.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.lufthansa.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 620,
          url: "https://www.lufthansa.com/cdn-cgi/challenge-platform/scripts/jsd/main.js"
        }
      ],
      normalizedVendorObservations: [],
      normalizedUrl: "https://www.lufthansa.com/",
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "usable",
        fallbackModesUsed: [],
        limitationKeys: [],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 2,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId: "lufthansa-security-check-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 1600,
          consentStateAtTime: "pre_consent",
          pagePhase: "dom_content_loaded",
          path: "/tmp/certscore-v2/lufthansa-security-check/screenshot-pre-consent.png",
          url: "https://www.lufthansa.com/"
        }
      ],
      startedAt: "2026-06-25T02:15:48.000Z",
      url: "https://lufthansa.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "lufthansa.com",
        scanConfigJson: {
          hostname: "lufthansa.com",
          normalizedUrl: "https://lufthansa.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualAccessReview = detail.runtimeArtifacts?.visual_access_review as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.equal(visualAccessReview?.go_no_go, "NO_GO");
    assert.equal(detail.snapshot?.homepage_fetch_status, "blocked");
    assert.equal(detail.snapshot?.blocked_flag, true);
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.snapshot?.pages_scanned, 0);
    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, false);
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail withholds missing controls and score when consent coverage is incomplete", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/missing-reject-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      cmpRuntimeObservations: [
        {
          entity: "OneTrust",
          observedAtMs: 1200,
          product: "OneTrust",
          signals: [
            {
              matchedField: "script_host",
              matchedValueRedacted: "cdn.cookielaw.org",
              signalType: "script"
            },
            {
              matchedField: "cookie_name",
              matchedValueRedacted: "OptanonConsent",
              signalType: "cookie"
            }
          ],
          vendor: "OneTrust"
        }
      ],
      completedAt: "2026-06-21T21:53:14.000Z",
      consentUiObservations: [
        {
          acceptControlObserved: false,
          basis: [
            "bounded_capture_timeout_or_failure",
            "dom_text_fallback_after_consent_ui_timeout",
            "keyword:cookie",
            "keyword:consent"
          ],
          confidence: 0.72,
          likelyPresent: true,
          managePreferencesControlObserved: false,
          observationId: "consent_ui_pre_consent",
          rejectControlObserved: false,
          textExcerpt: "We and our partners use cookies on this site to improve our service. Continue",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [
        {
          consentStateAtTime: "pre_consent",
          cookieDomain: ".nbcnews.com",
          cookieName: "OptanonConsent",
          cookieParty: "first_party",
          cookiePurpose: "consent_management",
          operation: "set",
          thirdParty: false,
          timestampMs: 1400,
          url: "https://www.nbcnews.com/"
        }
      ],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: true
      },
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "tags.example.test",
          isThirdParty: true,
          thirdParty: true,
          timestampMs: 1300,
          url: "https://tags.example.test/pixel.js"
        }
      ],
      modulesRun: [],
      normalizedUrl: "https://www.nbcnews.com/",
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["cmp_runtime_without_actionable_surface"],
        notes: [
          "CMP runtime evidence was observed, but no actionable consent surface or first-layer controls were retained in bounded capture."
        ],
        observationCounts: {
          cookieEvents: 1,
          cookiesBeforeConsent: 1,
          networkEvents: 1,
          normalizedVendors: 1,
          observedJourneys: 1,
          thirdPartyRequests: 1
        },
        silentEmpty: false
      },
      scanId: "missing-reject-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 900,
          consentStateAtTime: "pre_consent",
          pagePhase: "domcontentloaded",
          path: "/tmp/certscore-v2/missing-reject-fixture/screenshot-pre-consent.png",
          url: "https://www.nbcnews.com/"
        }
      ],
      startedAt: "2026-06-21T21:53:00.000Z",
      url: "https://www.nbcnews.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "nbcnews.com",
        scanConfigJson: {
          hostname: "nbcnews.com",
          normalizedUrl: "https://www.nbcnews.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, true);
    assert.equal(detail.runtimeArtifacts?.consent_surface_observed, null);
    assert.equal(detail.runtimeArtifacts?.critical_coverage_complete, false);
    assert.equal(detail.snapshot?.certscore_overall, null);
    assert.equal(detail.snapshot?.score_confidence, "withheld_incomplete_critical_coverage");
    assert.equal(
      detail.runtimeArtifacts?.consent_preconsent_violation_count,
      0,
      "inventory-only requests must not become pre-consent violations without promotion-grade classification"
    );

    const outcomes = deriveGdprEprivacyCoveragePolicyOutcomes({
      coverageLimited: false,
      events: detail.events,
      normalizedConcerns: buildNormalizedConcerns({
        reviewFindingCandidates: [],
        runtimeArtifacts: detail.runtimeArtifacts,
        validationFindings: [],
      }),
      runtimeArtifacts: detail.runtimeArtifacts,
      scanCompleted: true,
      snapshot: detail.snapshot
    });
    const checklist = deriveGdprEprivacyCoverageChecklist({
      coverageLimited: false,
      coverageOutcomes: outcomes,
      scanCompleted: true,
      unifiedFindings: buildScanReportUnifiedFindingsForScan(detail)
    });
    const rejectPath = checklist.find((item) => item.id === "reject_all_path_availability");
    const rejectPathArtifact = detail.runtimeArtifacts?.rejectPathDepthAndAvailability as Record<string, unknown> | undefined;

    assert.equal(rejectPathArtifact?.firstLayerCookieConsentBannerObserved, false);
    assert.equal(rejectPathArtifact?.gdprEprivacyConsentSurfaceObserved, "unconfirmed");
    assert.equal(rejectPath?.status, "Not testable");
    assert.equal(rejectPath?.evidenceState, "not_testable");
    assert.match(
      rejectPath?.limitation ?? "",
      /assessment is incomplete.*reject or equivalent refusal control availability cannot be determined/i
    );
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("screenshot timeout wording does not invent a closed page or change the no-go decision", async () => {
  const {buildLocalV2ScanNoGoAssessment}=await loadLocalV2DagReport();
  const base={scanId:"timeout-wording-fixture",url:"https://example.test/",normalizedUrl:"https://example.test/",
    consentUiObservations:[],cookieEvents:[],domSnapshots:[],networkEvents:[],networkResponseEvents:[],policySurfaceObservations:[],runtimeTimeline:[],
    screenshots:[{artifactId:"screenshot_pre_consent",captureMethod:"primary_placeholder",path:"screenshot-pre-consent.png"}],
    visualCapture:{status:"placeholder",failureReason:"placeholder_used"},
    modulesRun:[{moduleName:"preConsentRuntimeScanner",errors:["Screenshot transaction deadline exhausted after 3000ms.","1x1 screenshot placeholder used after screenshot capture failures."]}],
  } as unknown as Parameters<typeof buildLocalV2ScanNoGoAssessment>[0]["bundle"];
  const input={bundle:base,consentSurfaceLikelyPresent:false,runtimeActivityObserved:true,lowRuntimeActivity:false};
  const timeout=buildLocalV2ScanNoGoAssessment(input)!;
  assert.equal(timeout.primaryReasonCode,"visual_capture_failed_or_placeholder");
  assert.equal(timeout.scanNoGoAssessment.decision,"no_go");
  assert.doesNotMatch(timeout.matchedText,/page\/context closure/);
  const closed=structuredClone(base);closed.modulesRun[0]!.errors!.push("Target page, context or browser has been closed");
  const closure=buildLocalV2ScanNoGoAssessment({...input,bundle:closed})!;
  assert.match(closure.matchedText,/page\/context closure/);
  assert.deepEqual(closure.scanNoGoAssessment.reasonCodes,timeout.scanNoGoAssessment.reasonCodes);
});

test("materializeLocalV2DagScanDetail promotes 1x1 screenshot placeholders to scan no-go", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/no-go-placeholder-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-19T23:05:28.000Z",
      consentUiObservations: [
        {
          basis: ["insufficient_banner_keywords"],
          confidence: 0.5,
          likelyPresent: false,
          observationId: "consent_ui_pre_consent",
          textExcerpt: "",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [],
      modulesRun: [
        {
          moduleName: "preConsentRuntimeScanner",
          status: "partial",
          errors: [
            "Observation settle ended early because the page/context closed: page.waitForTimeout: Target page, context or browser has been closed",
            "Full-page screenshot failed: page.screenshot: Target page, context or browser has been closed",
            "Viewport screenshot fallback failed: page.screenshot: Target page, context or browser has been closed",
            "1x1 screenshot placeholder used after screenshot capture failures."
          ]
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.latimes.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 700,
          url: "https://www.latimes.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.latimes.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 780,
          url: "https://www.latimes.com/favicon.ico"
        }
      ],
      normalizedUrl: "https://www.latimes.com/",
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["pre_consent_runtime_partial"],
        notes: [],
        observationCounts: {
          cookiesBeforeConsent: 0,
          normalizedVendors: 0,
          thirdPartyRequests: 0
        }
      },
      runtimeTimeline: [],
      scanId: "latimes-placeholder-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 3273,
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/latimes-placeholder-fixture/screenshot-pre-consent.png",
          url: "https://www.latimes.com/"
        }
      ],
      startedAt: "2026-06-19T23:05:21.000Z",
      url: "https://latimes.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "latimes.com",
        scanConfigJson: {
          hostname: "latimes.com",
          normalizedUrl: "https://latimes.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualAccessReview = detail.runtimeArtifacts?.visual_access_review as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.deepEqual(scanNoGoAssessment?.reasonCodes, ["visual_capture_failed_or_placeholder", "scan_no_go_corroborated"]);
    assert.equal(visualAccessReview?.go_no_go, "NO_GO");
    assert.equal(visualAccessReview?.page_state, "capture_failed");
    assert.equal(detail.snapshot?.homepage_fetch_status, "capture_failed");
    assert.equal(detail.snapshot?.block_page_classification, "capture_failed");
    assert.equal(detail.snapshot?.stop_reason_code, "homepage_visual_capture_failed");
    assert.equal(detail.snapshot?.stop_reason_label, "Homepage visual capture failed");
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.snapshot?.pages_scanned, 0);
    assert.equal(detail.runtimeArtifacts?.runtime_coverage_status, "limited_none");
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail promotes retained full-viewport visual error shells to scan no-go", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/no-go-visual-error-shell-"));
  const screenshotPath = path.join(outDir, "screenshot-pre-consent.png");
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(screenshotPath, syntheticPngHeader(1366, 900, 9_000));
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-20T00:11:28.000Z",
      consentUiObservations: [
        {
          basis: ["insufficient_banner_keywords"],
          confidence: 0.5,
          likelyPresent: false,
          observationId: "consent_ui_pre_consent",
          textExcerpt: "",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [
        {
          consentStateAtTime: "pre_consent",
          domain: ".latimes.com",
          firstParty: true,
          name: "_abck",
          sameSite: "Lax",
          timestampMs: 700,
          valueHash: "blocked-page-cookie"
        },
        {
          consentStateAtTime: "pre_consent",
          domain: ".latimes.com",
          firstParty: true,
          name: "bm_sz",
          sameSite: "Lax",
          timestampMs: 760,
          valueHash: "blocked-page-cookie-2"
        }
      ],
      modulesRun: [
        {
          moduleName: "preConsentRuntimeScanner",
          status: "partial",
          errors: [
            "Cookie capture unavailable because the page/context closed: browserContext.cookies: Target page, context or browser has been closed"
          ]
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.latimes.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 100,
          url: "https://www.latimes.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.latimes.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 600,
          url: "https://www.latimes.com/favicon.ico"
        }
      ],
      normalizedUrl: "https://www.latimes.com/",
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["pre_consent_runtime_partial"],
        notes: [],
        observationCounts: {
          cookieEvents: 2,
          cookiesBeforeConsent: 2,
          networkEvents: 2,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId: "latimes-visual-error-shell-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 2565,
          consentStateAtTime: "pre_consent",
          pagePhase: "dom_content_loaded",
          path: screenshotPath,
          url: "https://www.latimes.com/"
        }
      ],
      startedAt: "2026-06-20T00:11:21.000Z",
      url: "https://latimes.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "latimes.com",
        scanConfigJson: {
          hostname: "latimes.com",
          normalizedUrl: "https://latimes.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualAccessReview = detail.runtimeArtifacts?.visual_access_review as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.deepEqual(scanNoGoAssessment?.reasonCodes, ["retained_visual_error_shell", "scan_no_go_corroborated"]);
    assert.equal(visualAccessReview?.go_no_go, "NO_GO");
    assert.equal(visualAccessReview?.page_state, "visual_error_shell");
    assert.equal(detail.snapshot?.homepage_fetch_status, "visual_error");
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.snapshot?.pages_scanned, 0);
    assert.equal(detail.runtimeArtifacts?.runtime_coverage_status, "limited_none");
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail resolves mirrored Lambda screenshot paths for visual error shells", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const scanId = "cnn-lambda-visual-error-shell-fixture";
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/lambda-visual-error-shell-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "screenshot-pre-consent.png"), syntheticPngHeader(1366, 900, 6_925));
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-20T16:45:20.000Z",
      consentUiObservations: [
        {
          basis: ["bounded_capture_timeout_or_failure", "dom_text_fallback_after_consent_ui_timeout"],
          confidence: 0.5,
          likelyPresent: false,
          observationId: "consent_ui_pre_consent",
          textExcerpt: "Unknown Error",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [
        {
          consentStateAtTime: "pre_consent",
          domain: ".cnn.com",
          firstParty: true,
          name: "OptanonConsent",
          timestampMs: 1200,
          valueHash: "first-party-cookie"
        }
      ],
      modulesRun: [],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "cnn.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 100,
          url: "https://cnn.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "www.cnn.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 400,
          url: "https://www.cnn.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "edition.cnn.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 900,
          url: "https://edition.cnn.com/"
        }
      ],
      normalizedUrl: "https://cnn.com/",
      policySurfaceObservations: [],
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["pre_consent_runtime_partial"],
        notes: [],
        observationCounts: {
          cookieEvents: 14,
          cookiesBeforeConsent: 4,
          networkEvents: 3,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      runtimeTimeline: [],
      scanId,
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 4827,
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: `/tmp/certscore-v2-dag-lambda/${scanId}/screenshot-pre-consent.png`,
          url: "https://edition.cnn.com/"
        }
      ],
      startedAt: "2026-06-20T16:44:35.000Z",
      url: "https://cnn.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "cnn.com",
        scanConfigJson: {
          hostname: "cnn.com",
          normalizedUrl: "https://cnn.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;
    const visualArtifacts = detail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined;

    assert.equal(scanNoGoAssessment?.decision, "no_go");
    assert.deepEqual(scanNoGoAssessment?.reasonCodes, ["retained_visual_error_shell", "scan_no_go_corroborated"]);
    assert.equal(visualArtifacts?.[0]?.status, "capture_failed");
    assert.equal(visualArtifacts?.[0]?.status_reason, "pre_consent_error_shell_captured");
    assert.equal(detail.snapshot?.homepage_fetch_status, "visual_error");
    assert.equal(detail.snapshot?.coverage_level, "limited_none");
    assert.equal(detail.scan.pagesScanned, 0);
    assert.equal(detail.signals.length, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail marks failed pre-consent runtime without screenshots as unreliable", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/missing-screenshot-retained-runtime-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-19T23:06:52.000Z",
      consentUiObservations: [],
      cookieEvents: [
        {
          consentStateAtTime: "pre_consent",
          domain: ".nvidia.com",
          firstParty: true,
          name: "visitor_id",
          sameSite: "Lax",
          timestampMs: 1800,
          valueHash: "cookie-hash"
        }
      ],
      modulesRun: [
        {
          moduleName: "preConsentRuntimeScanner",
          status: "failed",
          errors: [
            "page.goto: Target page, context or browser has been closed during navigation to https://nvidia.com/"
          ]
        },
        {
          moduleName: "policySurfaceScanner",
          status: "completed",
          errors: []
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "nvidia.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 100,
          url: "https://nvidia.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "assets.adobedtm.com",
          isThirdParty: true,
          thirdParty: true,
          timestampMs: 900,
          url: "https://assets.adobedtm.com/launch.js"
        }
      ],
      normalizedUrl: "https://nvidia.com/",
      normalizedVendorObservations: [
        {
          confidence: 0.91,
          evidenceRefs: [],
          observedEventIds: [],
          product: "Adobe Experience Platform Launch",
          purposes: ["analytics"],
          vendor: "Adobe"
        }
      ],
      observedJourneys: [
        {
          journeyId: "journey_1",
          journeyType: "homepage_load",
          status: "observed",
          evidenceRefs: []
        }
      ],
      policySurfaceObservations: [
        {
          confidence: 0.8,
          discoveryMethod: "homepage_link",
          observationId: "privacy",
          status: "fetched",
          surfaceType: "privacy_policy",
          textExcerpt: "Privacy Policy",
          url: "https://www.nvidia.com/privacy-policy"
        }
      ],
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["pre_consent_runtime_failed"],
        notes: [],
        observationCounts: {
          cookiesBeforeConsent: 1,
          normalizedVendors: 1,
          thirdPartyRequests: 1
        }
      },
      runtimeTimeline: [],
      scanId: "nvidia-missing-screenshot-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [],
      startedAt: "2026-06-19T23:06:49.000Z",
      url: "https://nvidia.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "nvidia.com",
        scanConfigJson: {
          hostname: "nvidia.com",
          normalizedUrl: "https://nvidia.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const scanNoGoAssessment = detail.runtimeArtifacts?.scan_no_go_assessment as Record<string, unknown> | undefined;

    assert.equal(scanNoGoAssessment, undefined);
    assert.equal(detail.runtimeArtifacts?.visual_access_review, undefined);
    assert.equal(detail.snapshot?.homepage_fetch_status, "success");
    assert.equal(detail.snapshot?.blocked_flag, undefined);
    assert.equal(detail.snapshot?.preconsent_tracking_detected, false);
    assert.equal(detail.snapshot?.tracking_before_consent_detected, false);
    assert.equal(detail.snapshot?.third_party_cookie_set_before_consent, false);
    assert.equal(detail.snapshot?.third_party_request_count, 0);
    assert.equal(detail.snapshot?.cookies_before_consent_count, 0);
    assert.equal(detail.snapshot?.tracker_vendor_count, 0);
    assert.equal(detail.runtimeArtifacts?.runtime_coverage_status, "limited_partial");
    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, false);
    assert.deepEqual(detail.runtimeArtifacts?.consent_baseline_tracker_evidence_urls, []);
    assert.deepEqual(detail.runtimeArtifacts?.consent_baseline_tracker_vendor_names, []);
    assert.equal(detail.runtimeArtifacts?.consent_preconsent_violation_count, 0);
    assert.deepEqual(detail.runtimeArtifacts?.runtime_limitation_keys, [
      "pre_consent_runtime_failed",
      "visual_capture_unavailable"
    ]);
    assert.equal(detail.snapshot?.runtime_counts_retained, false);
    assert.deepEqual(detail.snapshot?.runtime_limitation_keys, [
      "pre_consent_runtime_failed",
      "visual_capture_unavailable"
    ]);
    assert.equal(detail.scan.pagesScanned, 1);
    assert.equal(detail.preconsentViolations.length, 0);
    assert.equal(detail.signals.some((signal) => signal.key === "privacy.preconsent_tracking_detected"), false);
    assert.equal(detail.signals.some((signal) => signal.key === "tracking_before_consent_detected"), false);
    assert.equal(detail.trackerVendors.length, 0);
    const projectedFindings = buildScanReportUnifiedFindingsForScan(detail);
    assert.equal(projectedFindings.some((finding) => finding.unifiedFindingId === "preconsent_tracking"), false);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail withholds consent choice quality when fallback control inventory is incomplete", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/fallback-consent-controls-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-20T19:14:52.000Z",
      consentUiObservations: [
        {
          acceptControlObserved: true,
          basis: [
            "keyword:cookie",
            "keyword:accept all",
            "control:manage_preferences:Manage Settings, Opens the preference center dialog",
            "control:accept_all:Accept All",
            "control:reject_all:Reject Optional"
          ],
          confidence: 0.86,
          controls: [
            {
              actionType: "manage_preferences",
              label: "Manage Settings, Opens the preference center dialog",
              role: "button",
              selectorHint: "#onetrust-pc-btn-handler",
              tagName: "button",
              visible: true
            },
            {
              actionType: "reject_all",
              label: "Reject Optional",
              role: "button",
              selectorHint: "button",
              tagName: "button",
              visible: true
            },
            {
              actionType: "accept_all",
              label: "Accept All",
              role: "button",
              selectorHint: "button",
              tagName: "button",
              visible: true
            }
          ],
          layerInspected: "first_layer",
          likelyPresent: true,
          managePreferencesControlObserved: true,
          observationId: "consent_ui_pre_consent",
          rejectControlObserved: true,
          textExcerpt: "NVIDIA and our third-party partners use cookies. Manage Settings Reject Optional Accept All",
          visibleChoiceLabels: ["Manage Settings, Opens the preference center dialog", "Reject Optional", "Accept All"]
        }
      ],
      cookieEvents: [],
      derivedRuntimeSignals: {
        consentBannerLikelyPresent: true,
        journeySummary: { journeyCount: 0 },
        preConsentTrackingObserved: false,
        sessionReplayOrBehavioralAnalyticsObserved: false,
        thirdPartyCookiesPreConsentObserved: false,
        thirdPartyVendorsObserved: false
      },
      modulesRun: [
        {
          errors: [
            "page.goto: Target page, context or browser has been closed",
            "Visual fallback retained a pre-consent screenshot and bounded consent-surface evidence after the primary runtime page/context closed."
          ],
          moduleName: "preConsentRuntimeScanner",
          status: "failed"
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          hostname: "nvidia.com",
          isThirdParty: false,
          thirdParty: false,
          timestampMs: 100,
          url: "https://nvidia.com/"
        },
        {
          consentStateAtTime: "pre_consent",
          hostname: "cdn.optimizely.com",
          isThirdParty: true,
          thirdParty: true,
          timestampMs: 200,
          url: "https://cdn.optimizely.com/public/example.js"
        }
      ],
      normalizedUrl: "https://nvidia.com/",
      normalizedVendorObservations: [
        {
          confidence: 0.86,
          evidenceHostnames: ["cdn.optimizely.com"],
          evidenceUrls: ["https://cdn.optimizely.com/public/example.js"],
          matchedDomain: "optimizely.com",
          observationId: "vendor_optimizely",
          product: "Optimizely",
          purposes: ["analytics"],
          vendor: "Optimizely"
        }
      ],
      observedJourneys: [],
      policySurfaceObservations: [
        {
          confidence: 0.8,
          discoveryMethod: "homepage_link",
          observationId: "privacy",
          status: "fetched",
          surfaceType: "privacy_policy",
          textExcerpt: "Privacy Policy",
          url: "https://www.nvidia.com/privacy-policy"
        }
      ],
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["pre_consent_runtime_failed"],
        notes: [],
        observationCounts: {
          cookiesBeforeConsent: 0,
          normalizedVendors: 1,
          thirdPartyRequests: 1
        }
      },
      runtimeTimeline: [],
      scanId: "nvidia-fallback-consent-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 5343,
          captureMethod: "independent_visual_fallback_viewport",
          consentStateAtTime: "pre_consent",
          pagePhase: "dom_content_loaded",
          path: "/tmp/certscore-v2/nvidia-fallback/screenshot-pre-consent.png",
          url: "https://www.nvidia.com/en-gb/"
        }
      ],
      startedAt: "2026-06-20T19:14:43.000Z",
      url: "https://nvidia.com/",
      visualCapture: {
        artifactRefs: [],
        captureMethod: "independent_visual_fallback_viewport",
        notes: ["Screenshot and bounded consent-surface evidence retained by an independent visual fallback after the primary runtime page/context closed."],
        status: "available"
      }
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "nvidia.com",
        scanConfigJson: {
          hostname: "nvidia.com",
          normalizedUrl: "https://nvidia.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const firstLayerChoices = detail.runtimeArtifacts?.first_layer_consent_choices as Record<string, unknown> | undefined;
    const rejectPath = detail.runtimeArtifacts?.rejectPathDepthAndAvailability as Record<string, unknown> | undefined;

    assert.equal(detail.runtimeArtifacts?.scan_no_go_assessment, undefined);
    assert.equal(detail.snapshot?.homepage_fetch_status, "success");
    assert.equal(detail.snapshot?.cookie_banner_present, null);
    assert.equal(detail.runtimeArtifacts?.consent_surface_observed, null);
    assert.equal(rejectPath?.firstLayerCookieConsentBannerObserved, false);
    assert.equal(rejectPath?.gdprEprivacyConsentSurfaceObserved, "unconfirmed");
    assert.equal(firstLayerChoices?.rejectControlObserved, false);
    assert.deepEqual(firstLayerChoices?.rejectLabels, []);
    assert.equal(detail.runtimeArtifacts?.runtime_coverage_status, "limited_partial");
    assert.equal(detail.runtimeArtifacts?.runtime_counts_retained, false);
    assert.equal(detail.snapshot?.preconsent_tracking_detected, false);
    assert.equal(detail.snapshot?.third_party_request_count, 0);
    assert.equal(detail.runtimeArtifacts?.consent_preconsent_violation_count, 0);
    assert.deepEqual(detail.runtimeArtifacts?.consent_baseline_tracker_vendor_names, []);
    assert.equal(detail.runtimeArtifacts?.visual_capture_method, "independent_visual_fallback_viewport");
    assert.equal(
      (detail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined)?.[0]?.capture_method,
      "independent_visual_fallback_viewport",
    );
    assert.equal(detail.scan.pagesScanned, 1);
    const projectedFindings = buildScanReportUnifiedFindingsForScan(detail);
    assert.equal(projectedFindings.some((finding) => finding.unifiedFindingId === "preconsent_tracking"), false);
    const outcomes = deriveGdprEprivacyCoveragePolicyOutcomes({
      coverageLimited: false,
      events: detail.events,
      normalizedConcerns: buildNormalizedConcerns({
        reviewFindingCandidates: [],
        runtimeArtifacts: detail.runtimeArtifacts,
        validationFindings: [],
      }),
      runtimeArtifacts: detail.runtimeArtifacts,
      scanCompleted: true,
      snapshot: detail.snapshot
    });
    const checklist = deriveGdprEprivacyCoverageChecklist({
      coverageLimited: false,
      coverageOutcomes: outcomes,
      scanCompleted: true,
      unifiedFindings: projectedFindings
    });
    const choiceQuality = checklist.find((item) => item.id === "consent_choice_quality");
    assert.equal(choiceQuality?.status, "Not confirmed");
    assert.equal(choiceQuality?.evidenceState, "not_testable");
    assert.match(choiceQuality?.explanation ?? "", /control inventory was incomplete/i);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail does not surface pre-consent error-shell screenshots", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/visual-error-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-17T13:14:02.000Z",
      consentUiObservations: [
        {
          basis: ["bounded_capture_timeout_or_failure", "dom_text_fallback_after_consent_ui_timeout"],
          confidence: 0.5,
          likelyPresent: false,
          observationId: "consent_ui_pre_consent",
          textExcerpt: "Unknown Error",
          visibleChoiceLabels: []
        }
      ],
      cookieEvents: [],
      modulesRun: [],
      networkEvents: [],
      normalizedUrl: "https://cnn.com/",
      policySurfaceObservations: [],
      runtimeTimeline: [],
      scanId: "visual-error-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      screenshots: [
        {
          artifactId: "screenshot_pre_consent",
          capturedAtMs: 4827,
          consentStateAtTime: "pre_consent",
          pagePhase: "network_idle",
          path: "/tmp/certscore-v2/visual-error-fixture/screenshot-pre-consent.png",
          url: "https://edition.cnn.com/"
        }
      ],
      startedAt: "2026-06-17T13:13:50.000Z",
      url: "https://cnn.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      events: [
        {
          createdAt: "2026-06-17T13:14:02.000Z",
          eventType: "v2_lambda_result.received",
          id: "event-visual-error-1",
          message: "Local v2 DAG Lambda returned a completed artifact-only result.",
          metadataJson: {
            artifactOnly: true,
            artifactPointers: {
              scanArtifactUri: "s3://certscore-v2-dag-local-artifacts-eu-west-1-199536052647/v2-dag-lambda/local/visual-error-fixture/CanonicalEvidenceBundle.json"
            },
            processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
            productionFindingIntegration: false
          }
        }
      ],
      scan: {
        ...makeScanRecord().scan,
        id: "bc290424-9974-414e-ad48-558e1a2b469e",
        scanConfigJson: {
          hostname: "cnn.com",
          normalizedUrl: "https://cnn.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    const visualArtifacts = detail.runtimeArtifacts?.visual_evidence_artifacts as Array<Record<string, unknown>> | undefined;
    assert.equal(visualArtifacts?.[0]?.status, "capture_failed");
    assert.equal(visualArtifacts?.[0]?.key, null);
    assert.equal(visualArtifacts?.[0]?.status_reason, "pre_consent_error_shell_captured");
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("materializeLocalV2DagScanDetail marks failed pre-consent runtime counts as not retained", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/runtime-failed-"));
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), `${JSON.stringify({
      completedAt: "2026-06-18T18:50:42.000Z",
      cookieEvents: [],
      modulesRun: [
        {
          moduleName: "preConsentRuntimeScanner",
          status: "failed",
          startedAt: "2026-06-18T18:50:33.000Z",
          completedAt: "2026-06-18T18:50:34.000Z",
          durationMs: 1000,
          evidenceRefs: [],
          errors: ["page.goto: net::ERR_HTTP2_PROTOCOL_ERROR"]
        }
      ],
      networkEvents: [
        {
          consentStateAtTime: "pre_consent",
          eventId: "net_1",
          eventType: "network_request",
          hostname: "ford.com",
          sourceScanner: "pre_consent_runtime",
          thirdParty: false,
          url: "https://ford.com/"
        }
      ],
      normalizedUrl: "https://ford.com/",
      policySurfaceObservations: [
        {
          confidence: 0.8,
          discoveryMethod: "guessed_common_path",
          observationId: "privacy",
          status: "fetched",
          surfaceType: "privacy_policy",
          textExcerpt: "Ford privacy policy.",
          url: "https://ford.com/privacy"
        }
      ],
      runtimeCoverage: {
        coverageStatus: "limited_partial",
        fallbackModesUsed: [],
        limitationKeys: ["pre_consent_runtime_failed"],
        notes: [],
        observationCounts: {
          cookieEvents: 0,
          cookiesBeforeConsent: 0,
          networkEvents: 1,
          normalizedVendors: 0,
          observedJourneys: 0,
          thirdPartyRequests: 0
        },
        silentEmpty: false
      },
      scanId: "runtime-failed-fixture",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      startedAt: "2026-06-18T18:50:33.000Z",
      url: "https://ford.com/"
    }, null, 2)}\n`, "utf8");

    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({
      scan: {
        ...makeScanRecord().scan,
        domainHostname: "ford.com",
        scanConfigJson: {
          hostname: "ford.com",
          normalizedUrl: "https://ford.com/",
          processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
          execution: {
            localV2Dag: { outDir },
            v2DagParallel: {
              artifactOnly: true,
              localOnly: true,
              profile: "standard",
              productionFindingIntegration: false
            }
          }
        }
      }
    }));

    assert.ok(detail.snapshot);
    assert.ok(detail.runtimeArtifacts);
    assert.equal(detail.snapshot.runtime_counts_retained, false);
    assert.equal(detail.runtimeArtifacts.runtime_counts_retained, false);
    assert.deepEqual(detail.snapshot.runtime_limitation_keys, [
      "pre_consent_runtime_failed",
      "visual_capture_unavailable"
    ]);
    assert.equal(detail.snapshot.third_party_request_count, 0);
    assert.equal(detail.snapshot.cookies_before_consent_count, 0);
  } finally {
    if (previousAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    }
    await rm(outDir, { recursive: true, force: true });
  }
});

test("canonical request attribution does not spread cookie vendors to the host's page or assets", async () => {
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const { buildExecutiveTimelineEvents } = await import("../../components/scans/shared-scan-detail-view");
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/event-attribution-"));
  try {
    const request = (eventId: string, url: string, timestampMs: number, resourceType: string) => ({
      eventId, eventType: "network_request", requestId: eventId, url, requestUrl: url,
      hostname: new URL(url).hostname, timestampMs, resourceType, thirdParty: new URL(url).hostname !== "example.test", collectionEndpointObserved: resourceType === "fetch",
      consentStateAtTime: "pre_consent", sourceScanner: "pre_consent_runtime", evidenceRefs: [],
    });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), JSON.stringify({
      scanId: "event-attribution-fixture", url: "https://example.test/", normalizedUrl: "https://example.test/",
      startedAt: "2026-09-13T05:16:04.000Z", completedAt: "2026-09-13T05:16:18.000Z",
      schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
      networkEvents: [request("page", "https://example.test/", 1638, "document"), request("css", "https://example.test/styles.css", 1900, "stylesheet"), request("collect", "https://www.google-analytics.com/g/collect", 2601, "fetch")],
      cookieEvents: [{ eventId: "ga_cookie", eventType: "cookie_snapshot", cookieName: "_ga", cookieDomain: "example.test", hostname: "example.test", url: "https://example.test/", timestampMs: 4416, operation: "browser_snapshot", consentStateAtTime: "pre_consent", cookiePurpose: "analytics", cookieEssentiality: "non_essential", evidenceRefs: [] }],
      normalizedVendorObservations: [], observedJourneys: [], policySurfaceObservations: [], modulesRun: [], consentUiObservations: [], derivedRuntimeSignals: {},
      runtimeCoverage: { coverageStatus: "usable", limitationKeys: [], fallbackModesUsed: [], notes: [], silentEmpty: false, observationCounts: {} },
    }));
    const base = makeScanRecord();
    const detail = await materializeLocalV2DagScanDetail(makeScanRecord({ scan: { ...base.scan, domainHostname: "example.test", scanConfigJson: {
      hostname: "example.test", normalizedUrl: "https://example.test/", processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
      execution: { localV2Dag: { outDir }, v2DagParallel: { artifactOnly: true, localOnly: true, productionFindingIntegration: false } },
    } } }));
    const hybrid = detail.runtimeArtifacts?.hybridRuntimeEvidence as Record<string, unknown>;
    const rows = hybrid.requestPurposeClassificationConfidence as Array<Record<string, unknown>>;
    assert.ok(rows.some(row => row.requestUrl === "https://www.google-analytics.com/g/collect" && row.category === "analytics"));
    assert.ok(!rows.some(row => ["https://example.test/", "https://example.test/styles.css"].includes(String(row.requestUrl))));
    const timeline = buildExecutiveTimelineEvents(detail.runtimeArtifacts, []);
    const analytics = timeline.find(event => /analytics/i.test(JSON.stringify(event)));
    assert.ok(analytics);
    assert.equal(analytics.atMs, 2601);
    const markers = hybrid.timelineMarkers as Record<string, unknown>;
    assert.equal(markers.firstCookieObservedMs, 4416);
    assert.equal(markers.firstTrackingCookieSetMs, undefined);
    const cookie = timeline.find(event => event.label === "Cookie observed");
    assert.equal(cookie?.atMs, 4416);
    assert.equal(cookie?.tone, "slate");
    assert.match(cookie?.detail ?? "", /snapshot observation/);
    assert.equal(detail.snapshot?.preconsent_tracking_detected, true);
  } finally { process.env.NEXT_PUBLIC_APP_URL = previousAppUrl; await rm(outDir, { recursive: true, force: true }); }
});

test("cookie disclosure inside privacy policy is distinct from a dedicated cookie policy", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([{
    observationId: "privacy-cookies", surfaceType: "privacy_policy", url: "https://example.test/privacy", normalizedUrl: "https://example.test/privacy", confidence: 0.96, status: "fetched",
    observedTopics: ["cookies"], textExcerpt: "Cookies. We use cookies to remember preferences on your device.",
  }] as never, "https://example.test/");
  const summary = summarizePolicySurfaces(surfaces, "example.test");
  assert.equal(summary.cookiePolicyPresent, false);
  assert.equal(summary.dedicatedCookiePolicyPresent, false);
  assert.equal(summary.cookieDisclosurePresent, true);
});

test("verified policy artifact with mismatched retained length cannot support topics", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await import("./local-v2-dag-report");
  const artifactId = "policy_surface_text_mismatch";
  const surfaces = dedupePolicySurfaces([{
    observationId: "mismatched-policy", surfaceType: "privacy_policy",
    url: "https://example.test/privacy", normalizedUrl: "https://example.test/privacy",
    status: "fetched", documentFetchState: "fetched", documentEvaluationState: "usable",
    documentRole: "policy_document", targetRelationship: "target_controller",
    textExcerpt: "Privacy policy. We process account data for service delivery and explain your rights.",
    documentTextCoverage: { status: "complete", sourceTextChars: 800, retainedTextChars: 800, limitationKeys: [] },
    contentCoverage: { status: "complete", sourceTextChars: 800, extractedSectionCount: 1, retainedSectionCount: 1, retainedTableRowCount: 0, limitationKeys: [] },
    artifactRefs: [{ artifactId, path: `/tmp/${artifactId}.txt`, label: "privacy_policy normalized text" }]
  }] as never, "https://example.test/");
  const debugMap = new Map([[artifactId, { artifactId, fileName: `${artifactId}.txt`,
        text: "Privacy | Example", verificationStatus: "verified" as const }]]);
  const summary = summarizePolicySurfaces(surfaces, "example.test", {
    primaryLanguage: "en",
    policyTextEvidenceContext: {
      artifactsById: debugMap,
      generatedAt: "2026-09-25T00:00:00.000Z", scanId: "length-mismatch",
      sourceBundle: { schemaVersion: "certscore.v2.canonical-evidence-bundle.v1", verificationStatus: "verified" }
    }
  });
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.extractionStatus, "unavailable");
  assert.equal(summary.policyTextEvidenceProjection.documents[0]?.limitationKeys.includes("policy_text_artifact_length_mismatch"), true);
  assert.notEqual(summary.policyTextExtractionHealth.policyTextExtractionStatus, "ok");
});

test("title-only guessed cookie routes are not projected as dedicated policies", async () => {
  const { dedupePolicySurfaces, summarizePolicySurfaces } = await loadLocalV2DagReport();
  const surfaces = dedupePolicySurfaces([{
    observationId: "cookie-shell", surfaceType: "cookie_policy", url: "https://example.test/cookie-policy", normalizedUrl: "https://example.test/cookie-policy",
    confidence: 0.9, status: "fetched", documentEvaluationState: "usable",
    governingPolicyBodyAssessment: {
      contractVersion: "governing_policy_body_assessment.v1", state: "insufficient",
      canonicalContextTermCount: 0, documentTextChars: 21, evidenceBoundObservedTopicCount: 0,
      substantiveDisclosureSignalCount: 0, reasonCodes: ["no_substantive_disclosure"]
    },
    textExcerpt: "Example Site Home Page"
  }] as never, "https://example.test/");
  assert.equal(surfaces.length, 0);
  assert.equal(summarizePolicySurfaces(surfaces, "example.test").cookiePolicyPresent, false);
});

 test("obsolete current guidance requires a verified complete target-owned policy document", async () => {
  const wrapped = await loadLocalV2DagReport();
  const raw = await import("./local-v2-dag-report");
  const text = "Privacy policy. Our service provider is certified under the EU-US Privacy Shield. We use this framework for transfers.";
  const surfaces = wrapped.dedupePolicySurfaces([{observationId:"stale-current-policy", surfaceType:"privacy_policy", url:"https://example.test/privacy", normalizedUrl:"https://example.test/privacy", confidence:0.95, status:"fetched", textExcerpt:text}] as never,"https://example.test/");
  const options = {scanStartedAt:"2026-10-03T00:00:00.000Z"};
  const verified = wrapped.summarizePolicySurfaces(surfaces,"example.test",options);
  const assessment = verified.legalFrameworkValidityMatches[0]?.outdatedTransferDisclosureAssessment;
  assert.equal(assessment?.assessment,"obsolete_current_guidance");
  assert.equal(assessment?.sourceDocumentSha256,createHash("sha256").update(text).digest("hex"));
  const unverified = raw.summarizePolicySurfaces(surfaces,"example.test",options);
  assert.equal(unverified.legalFrameworkValidityMatches[0]?.outdatedTransferDisclosureAssessment,undefined);
  const originalHash = createHash("sha256").update(text.replaceAll(" ", "  ")).digest("hex");
  const normalizedVerified = raw.summarizePolicySurfaces(surfaces.map(row => ({...row,surface:{...row.surface,
    targetRelationship:"target_controller", documentTextCoverage:{status:"complete",sourceTextChars:text.length,retainedTextChars:text.length,limitationKeys:[]},
    artifactRefs:[{artifactId:"policy_surface_text_hash",path:"/tmp/policy_surface_text_hash.txt",label:"policy_surface_text"}],
  }})) as never,"example.test",{...options,policyTextEvidenceContext:{
    artifactsById:new Map([["policy_surface_text_hash",{artifactId:"policy_surface_text_hash",fileName:"policy_surface_text_hash.txt",text,sha256:originalHash,verificationStatus:"verified"}]]),
    sourceBundle:{schemaVersion:"certscore.v2.canonical-evidence-bundle.v1",verificationStatus:"verified"},
  }} as never);
  assert.equal(normalizedVerified.legalFrameworkValidityMatches[0]?.outdatedTransferDisclosureAssessment?.sourceDocumentSha256,originalHash);
  const partial = wrapped.summarizePolicySurfaces(surfaces.map(row => ({...row,surface:{...row.surface,documentTextCoverage:{status:"truncated",sourceTextChars:2000,retainedTextChars:text.length,limitationKeys:["truncated"]}}})) as never,"example.test",options);
  assert.equal(partial.legalFrameworkValidityMatches[0]?.outdatedTransferDisclosureAssessment,undefined);
 });


test("transferred artifacts and original S3 artifacts produce the same complete canonical report", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-10-08T12:00:00.000Z") });
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const { buildReportArtifactTransfer } = await import("../../../../packages/shared/src/report-artifact-transfer");
  const { S3Client } = await import("@aws-sdk/client-s3");
  const scanId = "report-transfer-parity";
  const completedAt = "2026-10-08T12:00:00.000Z";
  const pageUrl = "https://example.test/";
  const complaint = "You have the right to lodge a complaint with your supervisory authority.";
  const text = [
    "Privacy Notice. Example Test is the controller for personal information.",
    "We collect and use personal information to provide and protect the service.",
    "You can request access to your personal data and ask us to correct it.",
    "Our service providers process data according to our instructions.",
  ].join("\n").concat("\n").repeat(12) + complaint;
  const textBody = Buffer.from(text);
  const fileName = "policy_surface_text_verified_complaint.txt";
  const artifactId = fileName.replace(/\.txt$/, "");
  const prefix = `s3://transport-parity-us-west-1/${scanId}/`;
  const pointers = {
    manifestUri: prefix + "LocalV2DagLambdaManifest.json",
    scanArtifactUri: prefix + "CanonicalEvidenceBundle.json",
  };
  const metadata = (body: Buffer) => ({ sha256: createHash("sha256").update(body).digest("hex"), sizeBytes: body.byteLength });
  const bundle = Buffer.from(JSON.stringify({ scanId, schemaVersion: "certscore.v2.canonical-evidence-bundle.v1",
    completedAt, startedAt: "2026-10-08T11:59:50.000Z", url: pageUrl, normalizedUrl: pageUrl,
    consentUiObservations: [], cookieEvents: [], modulesRun: [], networkEvents: [], normalizedVendorObservations: [],
    policySurfaceObservations: [{
      observationId: "verified-notice", status: "fetched", surfaceType: "privacy_policy",
      url: pageUrl + "privacy", normalizedUrl: pageUrl + "privacy", finalUrl: pageUrl + "privacy",
      confidence: 0.99, ownershipConfidence: 0.99, targetRelationship: "target_controller",
      documentRole: "policy_document", documentEvaluationState: "usable", documentLanguage: "en",
      documentTextCoverage: { status: "complete", retainedTextChars: text.length, sourceTextChars: text.length, limitationKeys: [] },
      textExcerpt: text, artifactRefs: [{ artifactId, path: "/private/retained/" + fileName, label: "policy_surface_text" }],
    }], screenshots: [], runtimeTimeline: [],
    runtimeCoverage: { coverageStatus: "usable", fallbackModesUsed: [], limitationKeys: [], notes: [], silentEmpty: false,
      observationCounts: { cookieEvents: 0, cookiesBeforeConsent: 0, networkEvents: 0, normalizedVendors: 0, observedJourneys: 0, thirdPartyRequests: 0 } },
  }));
  const manifest = Buffer.from(JSON.stringify({
    scanId, processor: LOCAL_V2_DAG_SCAN_PROCESSOR, targetEnvironment: "production", pointers,
    auxiliaryArtifacts: [{ ...metadata(textBody), fileName, uri: prefix + "auxiliary/" + fileName }],
  }));
  const original = makeScanRecord();
  const record = makeScanRecord({ scan: { ...original.scan, id: scanId, domainHostname: "example.test",
    scanConfigJson: { hostname: "example.test", normalizedUrl: pageUrl, processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
      execution: { v2DagParallel: { artifactOnly: true, localOnly: true, profile: "standard", productionFindingIntegration: false } } } },
    events: [{ id: "transfer-event", eventType: "v2_lambda_result.received", createdAt: completedAt, message: "Retained originals",
      metadataJson: { artifactOnly: true, productionFindingIntegration: false, artifactAccess: { productionReadMode: "verified_s3" }, processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
        artifactMetadata: { manifestUri: metadata(manifest), scanArtifactUri: metadata(bundle) },
        artifactPointers: pointers } }],
  });
  const send = S3Client.prototype.send;
  let reads = 0;
  S3Client.prototype.send = (async (command: { input: { Key: string } }) => {
    reads++;
    if (command.input.Key.endsWith(fileName)) return { Body: textBody };
    return { Body: command.input.Key.endsWith("CanonicalEvidenceBundle.json") ? bundle : manifest };
  }) as typeof send;
  try {
    const remotelyRead = await materializeLocalV2DagScanDetail(record, { requireBundle: false });
    assert.equal(reads, 3);
    const transferred = await materializeLocalV2DagScanDetail(record, { requireBundle: true,
      artifactTransfer: buildReportArtifactTransfer({ scanId, bundle, manifest }) });
    assert.equal(reads, 3, "transfer does not add any S3 read");
    assert.deepEqual(transferred, remotelyRead, "all canonical runtime, assessment, finding and report outputs must match");
    const notice = transferred.retainedPrivacyNotice;
    assert.equal(notice?.governingDocumentId, "verified-notice");
    const answer = notice?.results.complaint_right[0];
    assert.equal(answer?.status, "passage_supported", JSON.stringify(notice));
    assert.equal(answer?.passages[0]?.text, complaint);
    assert.equal(answer?.passages[0]?.start, text.indexOf(complaint));
    assert.doesNotMatch(JSON.stringify(notice), /DSE-|s3:\/\/|\/private\/retained\//);
  } finally { S3Client.prototype.send = send; }
});

test("lossless oversized artifacts materialize identically from verified transfer and existing S3 reads", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-10-08T12:00:00.000Z") });
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const { buildReportArtifactTransfer } = await import("../../../../packages/shared/src/report-artifact-transfer");
  const { S3Client } = await import("@aws-sdk/client-s3");
  const scanId = "report-transfer-lossless-parity";
  const completedAt = "2026-10-08T12:00:00.000Z";
  const pageUrl = "https://example.test/";
  const { gpcCookieReadWideDictionaryFixture } = await import("../../../../packages/certscore-scan-core/src/test-fixtures/gpc-cookie-read.cases");
  const { serializeCanonicalEvidenceArtifact, parseCanonicalEvidenceArtifact } = await import("@certscore/contracts/dist/canonical-evidence-artifact.js");
  const logical = gpcCookieReadWideDictionaryFixture(scanId).bundle;
  logical.schemaVersion = "certscore.v2.alpha.1";
  const bundle = Buffer.from(serializeCanonicalEvidenceArtifact(logical));
  assert.ok(bundle.byteLength < 400 * 1024);
  assert.ok(Buffer.byteLength(JSON.stringify(logical)) > 400 * 1024);
  assert.deepEqual(parseCanonicalEvidenceArtifact(bundle), JSON.parse(JSON.stringify(logical)));
  const manifest = Buffer.from(JSON.stringify({ scanId, processor: LOCAL_V2_DAG_SCAN_PROCESSOR, targetEnvironment: "production", auxiliaryArtifacts: [] }));
  const metadata = (body: Buffer) => ({ sha256: createHash("sha256").update(body).digest("hex"), sizeBytes: body.byteLength });
  const original = makeScanRecord();
  const record = makeScanRecord({ scan: { ...original.scan, id: scanId, domainHostname: "example.test",
    scanConfigJson: { hostname: "example.test", normalizedUrl: pageUrl, processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
      execution: { v2DagParallel: { artifactOnly: true, localOnly: true, profile: "standard", productionFindingIntegration: false } } } },
    events: [{ id: "transfer-event", eventType: "v2_lambda_result.received", createdAt: completedAt, message: "Retained originals",
      metadataJson: { artifactOnly: true, productionFindingIntegration: false, artifactAccess: { productionReadMode: "verified_s3" }, processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
        artifactMetadata: { manifestUri: metadata(manifest), scanArtifactUri: metadata(bundle) },
        artifactPointers: { manifestUri: "s3://transport-lossless-parity/manifest", scanArtifactUri: "s3://transport-lossless-parity/bundle" } } }],
  });
  const send = S3Client.prototype.send;
  let reads = 0;
  S3Client.prototype.send = (async (command: { input: { Key: string } }) => {
    reads++; return { Body: command.input.Key === "bundle" ? bundle : manifest };
  }) as typeof send;
  try {
    const remotelyRead = await materializeLocalV2DagScanDetail(record, { requireBundle: false });
    assert.equal(reads, 2);
    const transferred = await materializeLocalV2DagScanDetail(record, { requireBundle: true,
      artifactTransfer: buildReportArtifactTransfer({ scanId, bundle, manifest }) });
    assert.equal(reads, 2, "transfer does not add any S3 read");
    assert.deepEqual(transferred, remotelyRead, "all canonical runtime, assessment, finding and report outputs must match");
    assert.ok(transferred.runtimeArtifacts, "decoded canonical evidence reaches report materialization");
    assert.doesNotMatch(JSON.stringify(transferred), /canonical-evidence-artifact|gzip_base64/, "private storage envelope never enters report facts");
  } finally { S3Client.prototype.send = send; }
});

test("materialization retains visual comparison only with the original image hash in the manifest", async (context) => {
  const { consentVisualFixture, separatedConsentVisualFixture, visualFixtureStartMs } = await import("../../../../packages/certscore-scan-core/src/test-fixtures/consent-visual-comparison");
  const { measureConsentControlVisualComparison } = await import("../../../../packages/certscore-scan-core/src/consent-control-visual-comparison");
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/prominence-proof-"));
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  try {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    const scenarios = [
      {
        name: "styling difference only", fixture: () => consentVisualFixture(),
        origin: "consent.visual_prominence.observed", promotion: "internal_only", checklist: "none", outcome: "styling_only",
      },
      {
        name: "styling and material geometry difference", fixture: () => separatedConsentVisualFixture("streamable"),
        origin: "consent.visual_prominence.observed", promotion: "eligible", checklist: "review_signal", outcome: "material",
      },
      {
        name: "equal styling", fixture: () => consentVisualFixture("equal"),
        origin: "consent.visual_comparison.observed", promotion: "internal_only", checklist: "none", outcome: null,
      },
    ] as const;
    for (const scenario of scenarios) await context.test(scenario.name, async () => {
      const fixture = await scenario.fixture();
      const geometry = fixture.geometry;
      geometry.visualComparison = await measureConsentControlVisualComparison(fixture);
      assert.ok(geometry.visualComparison);
      const geometryBytes = JSON.stringify(geometry);
      const bundle = { schemaVersion: "certscore.v2.canonical-evidence-bundle.v1", scanId: "prominence-fixture", url: geometry.pageUrl,
        normalizedUrl: geometry.pageUrl, startedAt: new Date(visualFixtureStartMs).toISOString(), completedAt: new Date(visualFixtureStartMs + 2000).toISOString(),
        modulesRun: [], networkEvents: [], cookieEvents: [], storageEvents: [], iframeEvents: [], scriptEvents: [], formEvents: [],
        policySurfaces: [], cmpRuntimeObservations: [], transportSecurityObservations: [], derivedRuntimeSignals: {},
        screenshots: [{ artifactId: "proof", path: "proof.png", capturedAtMs: 1000, url: geometry.pageUrl, documentIdentity: geometry.documentIdentity,
          consentStateAtTime: "pre_consent", pagePhase: "settled", retentionStatus: "available", displayStatus: "available" }],
        domSnapshots: [{ artifactId: "dom", path: "dom.json", capturedAtMs: 900, url: geometry.pageUrl, documentIdentity: geometry.documentIdentity,
          consentStateAtTime: "pre_consent", pagePhase: "settled", textExcerpt: "Optional cookies. Choose your consent preferences." }],
        consentUiObservations: [{ observationId: "inventory", observedAtMs: 900, documentUrl: geometry.pageUrl, documentIdentity: geometry.documentIdentity,
          likelyPresent: true, basis: ["control:accept_all:Accept all", "control:reject_all:Reject all"], confidence: 0.95, layerInspected: "first_layer", captureStatus: "observed", controls: geometry.candidates.map(c => ({ ...c, visible: true })),
          evidenceRefs: [], captureDiagnostics: { completedChannels: ["dom_inventory"], failedChannels: [], timedOutChannels: [] } }] };
      await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), JSON.stringify(bundle));
      await writeFile(path.join(outDir, "ConsentControlGeometryEvidence.json"), geometryBytes);
      const pointers = [
        { fileName: "ConsentControlGeometryEvidence.json", uri: "s3://test/geometry", sizeBytes: Buffer.byteLength(geometryBytes), sha256: createHash("sha256").update(geometryBytes).digest("hex") },
        { fileName: "proof.png", uri: "s3://test/proof", sizeBytes: fixture.screenshotBytes.length, sha256: geometry.visualComparison.screenshotSha256 },
      ];
      const scan = makeScanRecord();
      scan.scan.id = bundle.scanId;
      scan.scan.scanConfigJson = { hostname: "consent-visual.test", normalizedUrl: geometry.pageUrl, processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
        execution: { localV2Dag: { outDir }, v2DagParallel: { artifactOnly: true, localOnly: true, profile: "standard", productionFindingIntegration: false } } };
      for (const valid of [true, false]) {
        await writeFile(path.join(outDir, "LocalV2DagLambdaManifest.json"), JSON.stringify({ auxiliaryArtifacts: valid ? pointers : [pointers[0], { ...pointers[1], sha256: "b".repeat(64) }] }));
        const detail = await materializeLocalV2DagScanDetail(scan);
        const assessment = detail.runtimeArtifacts?.consentControlAssessment as { controls: { reject: { state: string } }; visualComparison?: unknown };
        assert.equal(Boolean(assessment.visualComparison), valid);
        assert.equal(assessment.controls.reject.state, "observed");
        const concerns = buildNormalizedConcerns({ runtimeArtifacts: detail.runtimeArtifacts, validationFindings: [], reviewFindingCandidates: [] });
        const visualConcerns = concerns.filter(concern => concern.originKey.startsWith("consent.visual_"));
        if (!valid) {
          assert.deepEqual(visualConcerns, [], "a mismatched image hash cannot create even an informational visual concern");
          continue;
        }
        assert.equal(visualConcerns.length, 1);
        const concern = visualConcerns[0]!;
        assert.equal(concern.originKey, scenario.origin);
        assert.equal(concern.promotionEligibility, scenario.promotion);
        assert.equal(concern.regulatoryChecklistEligibility, scenario.checklist);
        assert.deepEqual(concern.scoreEffects ?? [], [], "visual interpretation does not introduce score effects");
        if (scenario.outcome) {
          assert.equal((concern.evidenceBundle.rawEvidence?.consentProminenceMateriality as { outcome?: string })?.outcome, scenario.outcome);
        }
      }
    });
  } finally {
    if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL; else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});


test("consent-mode context follows canonical materialization without changing findings or score", async () => {
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
  const { materializeLocalV2DagScanDetail } = await loadLocalV2DagReport();
  const { captureGoogleConsentModeRequest, resolveVendorObservations } = await import("@certscore/vendor-resolver");
  const { projectPreconsentTrackingTiming, describePreconsentTrackingTiming } = await import("../../lib/scans/preconsent-tracking-timing");
  const outDir = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/consent-mode-"));
  const url = "https://www.google-analytics.com/g/collect?redacted=1";
  const networkEvent = { eventId: "net_ga", requestId: "req_ga", eventType: "network_request", method: "POST",
    documentUrl: "https://example.test/", topLevelUrl: "https://example.test/", scenario: "fresh_pre_consent", pagePhase: "settled",
    requestUrl: url, url, hostname: "www.google-analytics.com", timestampMs: 4929, resourceType: "fetch",
    collectionEndpointObserved: true, thirdParty: true, consentStateAtTime: "pre_consent", sourceScanner: "pre_consent_runtime", evidenceRefs: [] };
  const baseBundle = { scanId: "consent-mode-fixture", url: "https://example.test/", normalizedUrl: "https://example.test/",
    startedAt: "2026-10-14T12:00:00.000Z", completedAt: "2026-10-14T12:00:14.000Z",
    schemaVersion: "certscore.v2.canonical-evidence-bundle.v1", networkEvents: [networkEvent],
    normalizedVendorObservations: resolveVendorObservations([{ type: "request", evidenceId: "net_ga", url,
      hostname: "www.google-analytics.com", matchSource: "network_request", sourceEventType: "network_request",
      consentStateAtTime: "pre_consent", evidenceRef: { refId: "ref_net_ga", eventId: "net_ga", eventType: "network_request", url } }]),
    observedJourneys: [], cookieEvents: [], policySurfaceObservations: [],
    modulesRun: [{ moduleName: "preConsentRuntimeScanner", status: "completed", errors: [], evidenceRefs: [], durationMs: 14000, timingBreakdown: [], startedAt: "2026-10-14T12:00:00.000Z", completedAt: "2026-10-14T12:00:14.000Z" }],
    consentUiObservations: [], derivedRuntimeSignals: { consentBannerLikelyPresent: false, preConsentTrackingObserved: true },
    domSnapshots: [{ artifactId: "dom_page", url: "https://example.test/", capturedAtMs: 1000, consentStateAtTime: "pre_consent", textExcerpt: "This public website describes its products and documentation. It has a substantive page with an analytics measurement request in this deterministic fixture." }],
    runtimeCoverage: { coverageStatus: "usable", limitationKeys: [], fallbackModesUsed: [], notes: [], silentEmpty: false, observationCounts: { networkEvents: 1, normalizedVendors: 1, thirdPartyRequests: 1 } } };
  const original = makeScanRecord();
  const record = makeScanRecord({ scan: { ...original.scan, domainHostname: "example.test", scanConfigJson: {
    hostname: "example.test", normalizedUrl: "https://example.test/", processor: LOCAL_V2_DAG_SCAN_PROCESSOR,
    execution: { localV2Dag: { outDir }, v2DagParallel: { artifactOnly: true, localOnly: true, productionFindingIntegration: false } },
  } } });
  try {
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), JSON.stringify(baseBundle));
    const before = await materializeLocalV2DagScanDetail(record);
    const googleConsentMode = captureGoogleConsentModeRequest({ url: "https://www.google-analytics.com/g/collect?gcs=G100&gcd=13p3p3p2p5l1&npa=1", requestId: "req_ga", timestampMs: 4929 });
    await writeFile(path.join(outDir, "CanonicalEvidenceBundle.json"), JSON.stringify({ ...baseBundle, networkEvents: [{ ...networkEvent, googleConsentMode }] }));
    const after = await materializeLocalV2DagScanDetail(record);
    const beforeRows = before.runtimeArtifacts?.requestPurposeClassificationConfidence as Array<Record<string, unknown>>;
    const afterRows = after.runtimeArtifacts?.requestPurposeClassificationConfidence as Array<Record<string, unknown>>;
    assert.equal(beforeRows.length, 1);
    assert.equal(afterRows.length, 1);
    const { googleConsentMode: retained, requestId, eventId, ...unchanged } = afterRows[0]!;
    assert.deepEqual(unchanged, beforeRows[0]);
    assert.equal((retained as Record<string, unknown>).storageDeclaration, "denied");
    assert.deepEqual(after.validationFindings, before.validationFindings);
    const beforeProjection = buildCanonicalGdprEprivacyShadowProjection(before);
    const afterProjection = buildCanonicalGdprEprivacyShadowProjection(after);
    assert.deepEqual(afterProjection.legacyScoreAssessment, beforeProjection.legacyScoreAssessment);
    assert.deepEqual(afterProjection.checklistRows.map(row => [row.id, row.status]), beforeProjection.checklistRows.map(row => [row.id, row.status]));
    assert.deepEqual(after.snapshot, before.snapshot);
    assert.match(describePreconsentTrackingTiming(projectPreconsentTrackingTiming(afterRows)), /storage consent denied/);
    const unified = buildScanReportUnifiedFindingsForScan(after);
    assert.deepEqual(unified.map(row => [row.unifiedFindingId, row.severity, row.presentationDecision]),
      buildScanReportUnifiedFindingsForScan(before).map(row => [row.unifiedFindingId, row.severity, row.presentationDecision]),
      "consent-mode context must not promote or suppress findings");
  } finally {
    if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL; else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
    await rm(outDir, { recursive: true, force: true });
  }
});

test('canonical surface admission cannot credit guessed privacy seeds or third-party cookie policies', async()=>{
 const {dedupePolicySurfaces,summarizePolicySurfaces}=await loadLocalV2DagReport();
 const raw=[
  {observationId:'guessed',surfaceType:'privacy_policy',url:'https://example.test/privacy',normalizedUrl:'https://example.test/privacy',finalUrl:'https://provider.test/',linkText:'Privacy policy',discoveryMethod:'guessed_common_path',linkObservationState:'observed',status:'fetched',documentFetchState:'fetched',documentEvaluationState:'insufficient',documentRole:'unknown',targetRelationship:'unknown',confidence:0.9,textExcerpt:'Web hosting plans for everyone.',governingPolicySelection:{contractVersion:'governing_policy_selection.v1',state:'ineligible',score:0,reasonCodes:[]},governingPolicyBodyAssessment:{contractVersion:'governing_policy_body_assessment.v1',state:'insufficient',canonicalContextTermCount:0,documentTextChars:30,evidenceBoundObservedTopicCount:0,substantiveDisclosureSignalCount:0,reasonCodes:[]}},
  {observationId:'vendor',surfaceType:'cookie_policy',url:'https://provider.test/privacy',normalizedUrl:'https://provider.test/privacy',linkText:'Cookies',discoveryMethod:'page_text_link',linkObservationState:'observed',status:'fetched',documentFetchState:'fetched',documentEvaluationState:'usable',targetRelationship:'service_provider',confidence:0.9,textExcerpt:'Provider cookie policy and preference settings. '.repeat(10)},
 ];
 const summary=summarizePolicySurfaces(dedupePolicySurfaces(raw as never,'https://example.test/'),'example.test',{discoveredPolicySurfaces:raw as never,privacyPolicyObserved:true});
 assert.equal(summary.privacyNoticeAvailabilityObserved,false);assert.equal(summary.cookieDisclosurePresent,false);
 const runtimeArtifacts={policyDisclosureSummary:summary,policySurfaceInspection:{observedSurfaceTypes:['cookie_policy']}};
 const normalizedConcerns=buildNormalizedConcerns({runtimeArtifacts,reviewFindingCandidates:[],validationFindings:[]});
 const outcomes=deriveGdprEprivacyCoveragePolicyOutcomes({runtimeArtifacts,normalizedConcerns,scanCompleted:true,coverageLimited:true});
 assert.notEqual(outcomes.cookie_notice_policy_availability?.status,'Observed');
 const authentic={...raw[0]!,discoveryMethod:'footer_link',status:'failed',linkObservationState:'observed',finalUrl:undefined};
 const linked=summarizePolicySurfaces(dedupePolicySurfaces([authentic] as never,'https://example.test/'),'example.test',{discoveredPolicySurfaces:[authentic] as never,privacyPolicyObserved:true});
 assert.equal(linked.privacyNoticeAvailabilityObserved,true,'a genuine target link remains factual evidence even without the body');
});


test("audit comparison metadata survives materialization and persistence only with the verified original bundle", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { buildPersistedScanReportProjection } = await import("./scan-report-projection-contract");
  const { buildAuditComparison } = await import("../../../../packages/certscore-contracts/src/audit-comparison");
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const bundle=gpcRuntimeFixture({enabled:false}) as CanonicalEvidenceBundle;
  bundle.scanId="11111111-1111-4111-8111-111111111111";
  bundle.scannerBuildProvenance={contractVersion:"scanner_build_provenance.v1",gitSha:"b".repeat(40)};
  const record=makeScanRecord();record.scan={...record.scan,id:bundle.scanId,createdAt:bundle.startedAt};
  const auditComparison=buildAuditComparison({scanId:bundle.scanId,createdAt:record.scan.createdAt,bundle,
    manifest:{scanId:bundle.scanId,privacyCaptureProfile:"presence_only_six_workers.v1"},bundleSha256:"a".repeat(64),manifestSha256:"c".repeat(64)});
  assert.ok(auditComparison);
  const sourceBundle={verificationStatus:"verified" as const,sha256:"a".repeat(64),schemaVersion:bundle.schemaVersion,uri:"s3://fixture/original.json",sizeBytes:1};
  const options={auditComparison,policyTextEvidenceContext:{sourceBundle,scanId:bundle.scanId,generatedAt:bundle.completedAt,localOutDir:null,artifactsById:new Map()}};
  const detail=buildMaterializedLocalV2Detail(record,bundle,options);
  assert.deepEqual(detail.runtimeArtifacts?.auditComparison,auditComparison);
  const {buildAuditComparisonDelivery}=await import("../../../../packages/certscore-contracts/src/audit-comparison");
  const unavailable=buildAuditComparisonDelivery({scanId:bundle.scanId,createdAt:record.scan.createdAt,bundle,manifest:null,sourcesVerified:false});
  const unavailableDetail=buildMaterializedLocalV2Detail(record,bundle,{...options,auditComparison:unavailable});
  assert.deepEqual(unavailableDetail.runtimeArtifacts?.auditComparison,unavailable);
  assert.deepEqual(buildPersistedScanReportProjection(unavailableDetail).payload.runtimeArtifacts?.auditComparison,unavailable);
  const persisted=buildPersistedScanReportProjection(detail);
  assert.deepEqual(persisted.payload.runtimeArtifacts?.auditComparison,auditComparison);
  for(const patch of [{auditComparison:{...auditComparison,bundle:"f".repeat(64)}},{auditComparison:{...auditComparison,scanId:"22222222-2222-4222-8222-222222222222"}},{auditComparison:null}]){
    const rejected=buildMaterializedLocalV2Detail({...record,runtimeArtifacts:{auditComparison}},bundle,{...options,...patch});
    assert.equal(rejected.runtimeArtifacts?.auditComparison,null);
  }
});

test("retained short governing notices reach the report without granting omission coverage", async () => {
  const {dedupePolicySurfaces, summarizePolicySurfaces} = await import('./local-v2-dag-report');
  const {assessGoverningPolicyBodyEvidence, assessPolicyDocumentSubstance} = await import('../../../../packages/certscore-scan-core/src/scanners/policy-surface-scanner');
  const fixtures = JSON.parse(readFileSync(new URL('../../../../packages/certscore-scan-core/src/test-fixtures/short-policy-retained.json', import.meta.url), 'utf8'));
  for (const row of fixtures) {
    const surface = structuredClone(row.observation);
    const host = new URL(surface.finalUrl).hostname;
    const ref = surface.artifactRefs.find((ref: {artifactId: string}) => ref.artifactId.startsWith('policy_surface_text_'));
    const summarize = () => summarizePolicySurfaces(dedupePolicySurfaces([surface], host), host, {
      policyTextEvidenceContext: {
        scanId: row.scanId, generatedAt: surface.retrievedAt,
        sourceBundle: {schemaVersion: 'certscore.v2.alpha.1', verificationStatus: 'verified', sha256: row.bundleSha256},
        artifactsById: new Map([[ref.artifactId, {artifactId: ref.artifactId, fileName: path.basename(ref.path),
          text: row.text, sha256: row.textSha256, sizeBytes: Buffer.byteLength(row.text), verificationStatus: 'verified'}]]),
      },
    });
    assert.equal(summarize().privacyPolicyPresent, false, 'historical assessment remains historical');
    surface.governingPolicyBodyAssessment = assessGoverningPolicyBodyEvidence({
      candidate: {normalizedUrl: surface.normalizedUrl, deterministicSurfaceType: surface.surfaceType,
        deterministicClassifierReasonCodes: surface.classifierReasonCodes} as never,
      text: row.text, title: surface.title, documentOwnerEntity: surface.documentOwnerEntity, documentTextChars: row.text.length,
      documentTextCoverageStatus: surface.documentTextCoverage.status, targetRelationship: surface.targetRelationship,
      documentSubstance: assessPolicyDocumentSubstance({surfaceType: surface.surfaceType, text: row.text, title: surface.title, finalUrl: surface.finalUrl}),
      evidenceBoundObservedTopicCount: 0, substantiveDisclosureSignalCount: 0,
    });
    const result = summarize();
    assert.equal(result.privacyPolicyPresent, true);
    assert.equal(result.evaluatedPrivacyPolicySurfaceCount, 1);
    assert.ok(result.article13CoverageAssessments.every(row => row.status === 'insufficient_retained_evidence'));
    assert.ok(result.article13CoverageAssessments.some(row => row.reasonCodes.includes('policy_text_below_absence_coverage_minimum_length')), JSON.stringify(result.policyTextEvidenceProjection));
    surface.targetRelationship = 'unrelated';
    assert.equal(summarize().privacyPolicyPresent, false);
    surface.targetRelationship = row.observation.targetRelationship;
    surface.governingPolicySelection.state = 'ineligible';
    assert.equal(summarize().privacyPolicyPresent, false);
  }
});

test("Leiden first-party script cookie carriage does not establish a Google Analytics endpoint", async () => {
  const { hasRequestLocalGoogleAnalyticsAnchor } = await loadLocalV2DagReport();
  assert.equal(hasRequestLocalGoogleAnalyticsAnchor("https://www.universiteitleiden.nl/design-1.0/scripts/lib/jquery.js", false), false);
  assert.equal(hasRequestLocalGoogleAnalyticsAnchor("https://www.universiteitleiden.nl/async/spotlightcarousel", false), false);
  assert.equal(hasRequestLocalGoogleAnalyticsAnchor("https://gtm.universiteitleiden.nl/g/collect", true), true);
  assert.equal(hasRequestLocalGoogleAnalyticsAnchor("https://gtm.universiteitleiden.nl/g/collect", false), false);
  assert.equal(hasRequestLocalGoogleAnalyticsAnchor("https://www.google-analytics.com/g/collect", true), true);
});

test("historical runtime classification preserves retained decisions, score eligibility and findings", async () => {
  const { buildLocalV2ScanNoGoAssessment, buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { assessRuntimeVisitSnapshot, classifyRuntimeErrorPage } = await import("@certscore/contracts");
  const { projectCaliforniaObservedScoreBasis } = await import("./california-observed-score-basis");
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const url = "https://accounts.google.com/v3/signin/identifier";
  const texts = [
    "Google Sign in Use your Google Account Email or phone Forgot email? Next",
    "One moment... Checking your browser... Go back Main Page If you wish to report an error, please e-mail to: webmaster@astro.com",
    "Luarmor Checking Your Browser.. Show Details",
  ];
  for (const field of ["scanNoGoAssessment", "scan_no_go_assessment"] as const) {
    for (const text of texts) {
      const bundle = gpcRuntimeFixture({enabled:false, url}) as CanonicalEvidenceBundle;
      const snapshot: CanonicalEvidenceBundle["domSnapshots"][number] = {
        artifactId:"runtime-dom",path:"/retained/runtime.txt",url,capturedAtMs:100,
        pagePhase:"network_idle",consentStateAtTime:"pre_consent",
        documentIdentity:{source:"cdp_loader_id",token:"runtime-loader"},textExcerpt:text,
        siteMetadata:{title:"Retained page title"} as CanonicalEvidenceBundle["domSnapshots"][number]["siteMetadata"],
        runtimeDocumentCapture:{version:"runtime_document_capture.v1",response:{
          origin:"https://accounts.google.com",requestUrlSha256:"a".repeat(64),
          documentToken:"runtime-loader",status:200,route:"committed",
        }},
      };
      bundle.runtimeMetadataSnapshots = [snapshot];
      bundle.domSnapshots = [snapshot];
      bundle[field] = {status:"available",version:"scan-no-go-assessment-v1",decision:"continue_with_diagnostics",
        scanNoGoConfidence:0.7,reasonCodes:[],corroboratorCodes:[],contradictorCodes:[],supportingSignals:{},evidenceRefs:[]};
      const before = JSON.stringify(bundle);
      const sourceBundle = {verificationStatus:"verified" as const,sha256:"a".repeat(64),schemaVersion:bundle.schemaVersion};
      const input = {bundle,consentSurfaceLikelyPresent:false,runtimeActivityObserved:true,lowRuntimeActivity:false,
        requestedUrl:url,finalUrl:url,sourceBundle};
      assert.equal(buildLocalV2ScanNoGoAssessment(input),null);
      assert.equal(assessRuntimeVisitSnapshot(bundle,[snapshot],url).status,"usable");
      assert.equal(classifyRuntimeErrorPage(text),undefined,"Historical template set must stay fixed");
      assert.equal(classifyRuntimeErrorPage(text,"runtime_page_classification.v2"),
        text.startsWith("Google") ? undefined : "captcha_or_challenge");
      assert.equal(classifyRuntimeErrorPage("Help article: " + text,"runtime_page_classification.v2"),undefined);
      assert.ok(projectCaliforniaObservedScoreBasis(bundle,sourceBundle,url),"Historical score eligibility survives");
      const record = makeScanRecord();
      record.scan = {...record.scan,id:bundle.scanId,domainHostname:"accounts.google.com",createdAt:bundle.startedAt};
      const options = {policyTextEvidenceContext:{sourceBundle,scanId:bundle.scanId,generatedAt:bundle.completedAt,localOutDir:null,artifactsById:new Map()}};
      const ordinary = structuredClone(bundle);
      ordinary.runtimeMetadataSnapshots![0]!.textExcerpt = "Retained representative page content";
      ordinary.domSnapshots[0]!.textExcerpt = "Retained representative page content";
      const reference = buildMaterializedLocalV2Detail(record,ordinary,options);
      const actual = buildMaterializedLocalV2Detail(record,bundle,options);
      assert.equal(actual.scan.status,reference.scan.status);
      assert.equal(actual.snapshot?.certscore_overall,reference.snapshot?.certscore_overall);
      assert.equal(actual.snapshot?.privacy_score,reference.snapshot?.privacy_score);
      assert.deepEqual(buildScanReportUnifiedFindingsForScan(actual),buildScanReportUnifiedFindingsForScan(reference));
      assert.deepEqual(buildCanonicalGdprEprivacyShadowProjection(actual).legacyScoreAssessment,
        buildCanonicalGdprEprivacyShadowProjection(reference).legacyScoreAssessment);
      assert.equal(JSON.stringify(bundle),before,"Projection must not mutate retained evidence");
    }
  }
});

test("new scanner no-go decisions survive report reads without applying new rules to unassessed history", async () => {
  const { buildLocalV2ScanNoGoAssessment } = await loadLocalV2DagReport();
  const { buildScanNoGoAssessment } = await import("../../../../packages/certscore-scan-core/src/index");
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const url = "https://accounts.google.com/v3/signin/identifier";
  const bundle = gpcRuntimeFixture({enabled:false,url}) as CanonicalEvidenceBundle;
  bundle.domSnapshots = [{artifactId:"runtime-dom",path:"/retained/runtime.txt",url,capturedAtMs:100,
    pagePhase:"network_idle",consentStateAtTime:"pre_consent",documentIdentity:{source:"cdp_loader_id",token:"runtime-loader"},
    textExcerpt:"Google Sign in Use your Google Account Email or phone Forgot email? Next",
    runtimeDocumentCapture:{version:"runtime_document_capture.v1",response:{origin:"https://accounts.google.com",
      requestUrlSha256:"a".repeat(64),documentToken:"runtime-loader",status:200,route:"committed"}}}];
  bundle.runtimeMetadataSnapshots = bundle.domSnapshots;
  const sourceBundle = {verificationStatus:"verified",sha256:"a".repeat(64)};
  const input = {bundle,consentSurfaceLikelyPresent:false,runtimeActivityObserved:true,lowRuntimeActivity:false,
    requestedUrl:url,finalUrl:url,sourceBundle};
  assert.equal(buildLocalV2ScanNoGoAssessment(input),null,"An unassessed historical sign-in page is not newly reclassified");
  const fresh = buildScanNoGoAssessment({...bundle,screenshots:[]});
  assert.equal(fresh?.primaryReasonCode,"authentication_required");
  assert.equal(fresh?.scanNoGoAssessment.supportingSignals.runtimePageClassificationVersion,"runtime_page_classification.v2");
  bundle.scanNoGoAssessment = fresh!.scanNoGoAssessment;
  bundle.visualAccessReview = fresh!.visualAccessReview;
  const retained = JSON.stringify(bundle);
  const projected = buildLocalV2ScanNoGoAssessment(input);
  assert.equal(projected?.primaryReasonCode,"authentication_required");
  assert.deepEqual(projected?.scanNoGoAssessment,fresh!.scanNoGoAssessment);
  assert.equal(JSON.stringify(bundle),retained);
});

test("the controlled cPanel fixture produces a No-Go report with both posture scores withheld", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { runScan } = await import("../../../../packages/certscore-scan-core/src/index");
  const { startCpanelHostingPlaceholderFixture } = await import("../../../../packages/certscore-scan-core/src/test-fixtures/cpanel-hosting-placeholder");
  const fixture = await startCpanelHostingPlaceholderFixture();
  const directory = await mkdtemp(path.join(process.cwd(), "artifacts/local-v2-dag-scans/cpanel-report-"));
  try {
    const bundle = await runScan({ url: fixture.url, profile: "tiny", outDir: directory,
      evidenceLane: "runtime_evidence", preConsentScreenshotMode: "never" });
    assert.equal(bundle.scanNoGoAssessment?.decision, "no_go");
    assert.ok(bundle.scanNoGoAssessment.corroboratorCodes.includes("cpanel_default_hosting_page_observed"));
    const record = makeScanRecord();
    record.scan = { ...record.scan, id: bundle.scanId, domainHostname: "127.0.0.1",
      createdAt: bundle.startedAt, startedAt: bundle.startedAt, completedAt: bundle.completedAt };
    // A stale pre-existing score must also be removed when this scan is materialized.
    record.snapshot = { certscore_overall: 80, privacy_score: 94 };
    const retainedBytes = await readFile(path.join(directory, "CanonicalEvidenceBundle.json"));
    const retainedBundle = JSON.parse(retainedBytes.toString("utf8")) as CanonicalEvidenceBundle;
    assert.equal(retainedBundle.scanId, bundle.scanId);
    const detail = buildMaterializedLocalV2Detail(record, retainedBundle, {
      policyTextEvidenceContext: {
        scanId: bundle.scanId, generatedAt: bundle.completedAt, localOutDir: directory, artifactsById: new Map(),
        sourceBundle: { verificationStatus: "verified", sha256: createHash("sha256").update(retainedBytes).digest("hex"),
          sizeBytes: retainedBytes.length, schemaVersion: bundle.schemaVersion },
      },
    });
    assert.equal(detail.snapshot?.final_effective_url, fixture.placeholderUrl);
    assert.equal(detail.snapshot?.stop_reason_code, "homepage_parked_or_placeholder");
    assert.equal(detail.snapshot?.certscore_overall, null);
    assert.equal(detail.snapshot?.privacy_score, null);
    assert.equal(detail.scan.pagesScanned, 0);
    const pulse = buildPulseProjection({ scanRecord: detail, detail: "summary", format: "json", freshnessMode: "latest",
      pulseRequestId: "local-placeholder", requestedUrl: bundle.url, resolutionMode: "existing_scan", waitSeconds: 0 });
    const { summary, noGo } = pulse;
    assert.ok(summary && typeof summary === "object" && "score" in summary);
    assert.equal(summary.score, null);
    assert.ok(noGo && typeof noGo === "object" && "reasonCode" in noGo);
    assert.equal(noGo.reasonCode, "parked_or_placeholder");
    assert.equal("postureScores" in summary, false);
  } finally {
    await fixture.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("the Accept stop diagnostic requires the joined packet to belong to the verified parent", async () => {
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { postAcceptEvidencePacketSchema } = await import("@certscore/contracts");
  const { gpcRuntimeFixture } = require("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const bundle = gpcRuntimeFixture({ enabled: false }) as CanonicalEvidenceBundle;
  const record = makeScanRecord();
  record.scan = { ...record.scan, id: bundle.scanId, createdAt: bundle.startedAt };
  const hash = "a".repeat(64);
  const options = { policyTextEvidenceContext: { scanId: bundle.scanId, generatedAt: bundle.completedAt, localOutDir: null,
    sourceBundle: { verificationStatus: "verified" as const, sha256: hash, uri: "s3://fixture/original.json",
      sizeBytes: 1, schemaVersion: bundle.schemaVersion }, artifactsById: new Map() } };
  const reason = "dispatch_guard_failed_before_action";
  const packet = postAcceptEvidencePacketSchema.parse({
    artifactVersion: "certscore.post_accept_evidence.v1", artifactOnly: true, productionProjectable: false,
    scanId: bundle.scanId, parentScanId: bundle.scanId, targetUrl: bundle.url, normalizedUrl: bundle.url,
    observationBranch: "accept_only", phase: "post_action", consentAction: "accept",
    startedAt: bundle.startedAt, completedAt: bundle.completedAt,
    resolver: { found: false, method: "cmp_registry_recipe", recipeId: "canonical-control:accept:fixture", confidence: 0, reason },
    acceptanceRegistration: { status: "not_attempted", acceptanceExercised: false, reason, witnesses: [] },
    observationWindowMs: 0,
    timing: { dispatchDelayMs: 0, navigationMs: 0, resolverMs: 0, confirmationMs: 0, observationMs: 0, totalMs: 0, readyAtMs: 0 },
    network: { requests: [], postAcceptNonEssentialRequests: [], activeRequestIdsAtAcceptanceRegistration: [] },
    storage: { preAction: [], postAction: [], writesAfterAccept: [], itemsCreatedOrChangedAfterAccept: [] },
    observations: [], cancellation: { requested: false, outcome: "not_requested" }, limitations: [],
  });
  bundle.postAcceptEvidence = packet;
  const sameScan = buildMaterializedLocalV2Detail(record, bundle, options);
  assert.deepEqual(sameScan.runtimeArtifacts?.acceptPathDiagnostic, [hash, "dispatch_guard_rejected"]);
  const otherParent = buildMaterializedLocalV2Detail(record, { ...bundle,
    postAcceptEvidence: { ...packet, parentScanId: "another-scan" } }, options);
  assert.equal(otherParent.runtimeArtifacts?.acceptPathDiagnostic, null);
});

test("verified click receipts survive report persistence and JSON export without after-click coverage", async (t) => {
  const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  process.env.NEXT_PUBLIC_APP_URL = "https://certscore.ai";
  t.after(() => {
    if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl;
  });
  const { buildMaterializedLocalV2Detail } = await loadLocalV2DagReport();
  const { canonicalEvidenceBundleSchema, postAcceptReportProjectionSchema, postRefusalReportProjectionSchema } = await import("@certscore/contracts");
  const { buildApiV2ScanResource } = await import("../../lib/api-v2/scan-resource");
  const { buildPersistedScanReportProjection, readPersistedScanReportProjection,
    SCAN_REPORT_PROJECTION_VERSION } = await import("./scan-report-projection-contract");
  const { gpcRuntimeFixture } = await import("../../../../packages/certscore-contracts/src/test-fixtures/gpc-runtime");
  const { observedControlAssessment } = await import("../../lib/scans/test-fixtures/observed-control-assessment");
  const bundle = gpcRuntimeFixture({ enabled: false, url: "https://caltech.edu/" });
  const record = makeScanRecord();
  bundle.scanId = record.scan.id;
  bundle.startedAt = record.scan.createdAt;
  bundle.completedAt = record.scan.completedAt!;
  const documentIdentity = { source: "cdp_loader_id" as const, token: "click-receipt-fixture" };
  bundle.domSnapshots = [{
    artifactId: "dom_page", url: bundle.url, path: "/", pagePhase: "network_idle",
    capturedAtMs: 900, consentStateAtTime: "pre_consent", documentIdentity,
    textExcerpt: "This fixture represents a functioning homepage with substantive public content and a first-layer consent banner.",
  }];
  const sourceHash = "a".repeat(64);
  const sourceUri = "s3://fixture/CanonicalEvidenceBundle.json";
  record.events = [{
    createdAt: bundle.completedAt, eventType: "v2_lambda_result.received", id: "exact-click-result",
    message: "Retained scan evidence.", metadataJson: {
      artifactOnly: true, processor: LOCAL_V2_DAG_SCAN_PROCESSOR, productionFindingIntegration: false,
      artifactPointers: { scanArtifactUri: sourceUri },
      artifactMetadata: { scanArtifactUri: { sha256: sourceHash, sizeBytes: 100 } },
      artifactAccess: { productionReadMode: "verified_s3" },
    },
  }];
  const options = { policyTextEvidenceContext: {
    sourceBundle: { verificationStatus: "verified" as const, sha256: sourceHash,
      schemaVersion: bundle.schemaVersion, uri: sourceUri, sizeBytes: 100 },
    scanId: bundle.scanId, generatedAt: bundle.completedAt, localOutDir: null, artifactsById: new Map(),
  } };
  const verifiedReceipt = (action: "accept" | "reject") => ({
    policyVersion: "verified_choice_click_receipt.v1" as const,
    action, scanId: bundle.scanId, requestedTargetSha256: createHash("sha256").update(bundle.url).digest("hex"),
    gateProofSha256: "b".repeat(64), receiptSha256: "c".repeat(64),
    completedAtMs: Date.parse(bundle.completedAt) - 100,
  });
  const lane = { completedAt: bundle.completedAt, evidenceJoined: false, maxTailWaitMs: 6000, status: "timed_out" as const };
  bundle.postAcceptLaneOutcome = { ...lane, contractVersion: "certscore.post_accept_lane_outcome.v1",
    limitationCode: "accept_path_timeout" };
  bundle.postRefusalLaneOutcome = { ...lane, contractVersion: "certscore.post_refusal_lane_outcome.v1",
    limitationCode: "reject_path_timeout" };
  const before = buildMaterializedLocalV2Detail(record, bundle, options);
  const retained = canonicalEvidenceBundleSchema.parse({
    ...bundle,
    postAcceptLaneOutcome: { ...bundle.postAcceptLaneOutcome, verifiedClickReceipt: verifiedReceipt("accept") },
    postRefusalLaneOutcome: { ...bundle.postRefusalLaneOutcome, verifiedClickReceipt: verifiedReceipt("reject") },
  });
  const detail = buildMaterializedLocalV2Detail(record, retained, options);
  const runtime = detail.runtimeArtifacts;
  const accept = postAcceptReportProjectionSchema.parse(runtime?.postAcceptEvidenceProjection);
  const reject = postRefusalReportProjectionSchema.parse(runtime?.postRefusalEvidenceProjection);
  assert.equal(accept.afterActionCapture, undefined);
  assert.equal(reject.afterActionCapture, undefined);
  assert.equal(runtime?.afterRejectScoringAssessment, null);
  assert.equal(runtime?.californiaPostRejectAssessment, null);
  assert.deepEqual(buildScanReportUnifiedFindingsForScan(detail), buildScanReportUnifiedFindingsForScan(before));
  assert.deepEqual(buildCanonicalGdprEprivacyShadowProjection(detail).legacyScoreAssessment,
    buildCanonicalGdprEprivacyShadowProjection(before).legacyScoreAssessment);
  // This fixture supplies the independently observed first-layer report controls.
  const assessment = { ...observedControlAssessment,
    scan: { ...observedControlAssessment.scan, scanId: bundle.scanId } };
  detail.runtimeArtifacts = { ...runtime, consentControlAssessment: assessment };
  if (detail.snapshot) detail.snapshot = { ...detail.snapshot, consentControlAssessment: assessment };
  const { buildLegacyGdprEprivacyVersionedAssessmentInput } = await import("./score-assessment-projection");
  const score = buildCanonicalGdprEprivacyShadowProjection(detail);
  const { debugBuildScanReportUnifiedFindingStateForScan } = await import("../../lib/scans/scan-report-unified-findings");
  const { derivedContext } = debugBuildScanReportUnifiedFindingStateForScan(detail);
  const persisted = buildPersistedScanReportProjection(detail, { canonicalReportProjection: {
    artifactVersion: "persisted-canonical-report-projection-v2",
    checklistRows: [], derivedContext, globalUnifiedFindings: [],
    normalizedConcerns: [], ownerUnifiedFindings: [], topFindingIds: [], collectionSurfaceAssessment: null,
    legacyScoreAssessmentInput: buildLegacyGdprEprivacyVersionedAssessmentInput({
      assessment: score.legacyScoreAssessment, checklistRows: score.checklistRows,
      scanId: bundle.scanId, scoredAt: bundle.completedAt, unifiedFindings: [],
    }),
  } });
  const restored = readPersistedScanReportProjection({ scan: detail.scan, snapshot: {
    report_projection_payload: JSON.parse(persisted.serialized), report_projection_payload_sha256: persisted.sha256,
    report_projection_payload_size_bytes: persisted.sizeBytes, report_projection_status: "ready",
    report_projection_version: SCAN_REPORT_PROJECTION_VERSION, report_projection_computed_at: bundle.completedAt,
  } });
  assert.ok(restored);
  const exported = buildApiV2ScanResource({ ...detail, runtimeArtifacts: restored.runtimeArtifacts });
  for (const observation of [exported.postAcceptObservation, exported.postRefusalObservation]) {
    assert.deepEqual(observation?.execution, {
      policyVersion: "choice_path_execution.v1", status: "limited", clickCompleted: true,
      observationCompleted: false, consentConfirmed: false,
    });
    assert.equal(observation?.afterAction, undefined);
    assert.equal(observation?.termination?.kind, "unavailable");
    assert.equal(observation?.productionProjectable, false);
  }
  const { buildTimelineReportModel } = await import("../../components/scans/report-lab/timeline-report-model");
  const { buildReportDisplayExport } = await import("../../lib/api-v2/report-display-export");
  const { buildConsentTrackingOverview } = await import("../../lib/scans/consent-tracking-overview");
  const report = buildTimelineReportModel(restored);
  assert.ok("findings" in report);
  const display: Record<string, unknown> = buildReportDisplayExport(report);
  const tiles = buildConsentTrackingOverview(report, "gdpr_eprivacy");
  for (const [action, path] of [["accept", report.acceptPath], ["reject", report.rejectPath]] as const) {
    assert.equal(path?.execution?.clickCompleted, true);
    assert.equal(path?.observationWindowMs, null);
    assert.equal(path?.note, "Post-click activity was not assessed.");
    assert.deepEqual(display[action === "accept" ? "acceptPath" : "rejectPath"], path);
    const tile: { count: number | null; state: string } | undefined = tiles.find(row => row.id === action);
    assert.equal(tile?.count, null);
    assert.equal(tile?.state, "unavailable");
  }
  const pulse = buildPulseProjection({ scanRecord: restored, detail: "full", format: "json", freshnessMode: "latest",
    requestedUrl: bundle.url, resolutionMode: "test", pulseRequestId: "click-receipt-fixture", waitSeconds: 0 });
  const { extractExportRow } = await import("../../../../scripts/lib/audit-progress-export");
  const audit = extractExportRow(pulse, { file: "receipt-routed-export.json", sha256: sourceHash, role: "canonical_export" });
  assert.equal(audit.states["click.accept"], "completed");
  assert.equal(audit.states["click.reject"], "completed");
  assert.equal(buildMaterializedLocalV2Detail(record, retained).runtimeArtifacts?.postAcceptEvidenceProjection, undefined);
  const limited = canonicalEvidenceBundleSchema.parse({
    ...retained, runtimeCoverage: { ...retained.runtimeCoverage, coverageStatus: "limited_partial" },
  });
  assert.equal(postAcceptReportProjectionSchema.parse(
    buildMaterializedLocalV2Detail(record, limited, options).runtimeArtifacts?.postAcceptEvidenceProjection,
  ).execution?.clickCompleted, true);
  const wrongTarget = structuredClone(retained);
  wrongTarget.postAcceptLaneOutcome!.verifiedClickReceipt!.requestedTargetSha256 = "d".repeat(64);
  assert.equal(buildMaterializedLocalV2Detail(record, wrongTarget, options).runtimeArtifacts?.postAcceptEvidenceProjection, undefined);
  assert.equal(postAcceptReportProjectionSchema.safeParse({ ...accept, afterActionRequests: [] }).success, false);
  assert.equal(postRefusalReportProjectionSchema.safeParse({ ...reject, productionProjectable: true }).success, false);
});
