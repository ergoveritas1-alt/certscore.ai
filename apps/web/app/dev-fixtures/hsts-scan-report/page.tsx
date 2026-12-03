import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { boundRuntimeDocumentStatus, canonicalEvidenceBundleSchema } from "@certscore/contracts";
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ShadowScanReport } from "../../../components/scans/report-lab/shadow-scan-report";
import { buildTimelineReportModel } from "../../../components/scans/report-lab/timeline-report-model";
import type { ScanDetailResponse } from "../../../server/scans/get-scan-by-id";
import { buildMaterializedLocalV2Detail } from "../../../server/scans/local-v2-dag-report";
import { deriveScanReportProjection } from "../../../server/scans/scan-report-projection";
import { buildPersistedScanReportProjection, readPersistedScanReportProjection,
  SCAN_REPORT_PROJECTION_VERSION } from "../../../server/scans/scan-report-projection-contract";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Local HSTS scan report", robots: { index: false, follow: false } };

const fixtureHref = "/dev-fixtures/hsts-scan-report";

export default async function LocalHstsScanReport() {
  const host = (await headers()).get("host") ?? "";
  const run = process.env.CERTSCORE_LOCAL_HSTS_REPORT_RUN ?? "";
  const expectedSha256 = process.env.CERTSCORE_LOCAL_HSTS_REPORT_SHA256 ?? "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      !/^wsec-hsts-https-[A-Za-z0-9]{6}$/.test(run) || !/^[a-f0-9]{64}$/.test(expectedSha256)) notFound();

  const directory = resolve(process.cwd(), "../../artifacts/local-v2-dag-scans", run);
  const [bundleBytes, receiptBytes] = await Promise.all([
    readFile(resolve(directory, "CanonicalEvidenceBundle.json")),
    readFile(resolve(directory, "HstsBehaviorReceipt.json")),
  ]).catch(() => [null, null] as const);
  if (!bundleBytes || !receiptBytes || createHash("sha256").update(bundleBytes).digest("hex") !== expectedSha256) notFound();
  const bundle = canonicalEvidenceBundleSchema.parse(parseCanonicalEvidenceArtifact(bundleBytes));
  const receipt = JSON.parse(receiptBytes.toString("utf8"));
  const snapshot = bundle.domSnapshots.find(row => row.artifactId === "dom_text_pre_consent");
  if (!snapshot || boundRuntimeDocumentStatus(snapshot) !== 200 || snapshot.url !== bundle.normalizedUrl ||
      receipt.scanId !== bundle.scanId || receipt.artifactSha256 !== expectedSha256 || receipt.artifactSizeBytes !== bundleBytes.length) notFound();
  const captured = snapshot.runtimeDocumentCapture?.response?.securityHeaders;
  if (captured?.status !== "captured" || captured.strictTransportSecurity.state !== "parsed") notFound();
  const hsts = captured.strictTransportSecurity;
  const redirect = receipt.internalHstsRedirect;
  if (hsts.facts.transport !== "https_secure" || receipt.ignoreHttpsErrors !== false ||
      redirect?.status !== 307 || redirect.reason !== "HSTS" || receipt.upgradedPlaintextRequests !== 0) notFound();

  const record = {
    scan: { id: bundle.scanId, status: "completed", scanType: "full", domainHostname: new URL(snapshot.url).hostname,
      scanFromLabel: "Local browser fixture", scanFromValue: "local", scanConfigJson: { normalizedUrl: bundle.normalizedUrl },
      createdAt: bundle.startedAt, startedAt: bundle.startedAt, completedAt: bundle.completedAt, pagesRequested: 1, pagesScanned: 1 },
    events: [], pageEvidence: [], policyEnrichment: [], policyReviewQueue: [], preconsentViolations: [],
    primaryPolicyEnrichment: null, runtimeArtifacts: {}, signals: [], snapshot: {}, trackerVendors: [], validationFindings: [],
  } as unknown as ScanDetailResponse;
  const materialized = buildMaterializedLocalV2Detail(record, bundle, { policyTextEvidenceContext: {
    scanId: bundle.scanId, generatedAt: bundle.completedAt, sourceBundle: {
      verificationStatus: "verified", schemaVersion: bundle.schemaVersion, sha256: expectedSha256, sizeBytes: bundleBytes.length,
    },
  } });
  const { canonicalInputRecord, canonicalReportProjection } = await deriveScanReportProjection(materialized, { skipDomainRankLookup: true });
  const persisted = buildPersistedScanReportProjection(canonicalInputRecord, { canonicalReportProjection });
  const reloaded = readPersistedScanReportProjection({ scan: record.scan, snapshot: {
    report_projection_status: "ready", report_projection_version: SCAN_REPORT_PROJECTION_VERSION,
    report_projection_computed_at: bundle.completedAt, report_projection_source_hash: expectedSha256,
    report_projection_payload: JSON.parse(persisted.serialized), report_projection_payload_sha256: persisted.sha256,
    report_projection_payload_size_bytes: persisted.sizeBytes,
  } });
  if (!reloaded) notFound();
  const report = buildTimelineReportModel(reloaded);
  report.scan.reportUrl = fixtureHref;
  return <ShadowScanReport report={report} reviewFocus="gdpr_eprivacy" variant="timeline" />;
}
