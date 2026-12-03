import assert from "node:assert/strict";
import test from "node:test";
import type { DocumentSecurityHeaders, DomSnapshotArtifact } from "@certscore/contracts";
import type { ScanDetailResponse } from "../../server/scans/get-scan-by-id";
import { buildPersistedScanReportProjection, readPersistedScanReportProjection,
  SCAN_REPORT_PROJECTION_VERSION } from "../../server/scans/scan-report-projection-contract";
import { documentHstsEvidenceRow, projectDocumentHstsEvidence } from "./document-hsts-evidence";
import { detailedEvidenceCopy } from "./detailed-evidence-copy";

const scanId = "document-hsts-fixture";
const url = "https://fixture.test/";
const source = { verificationStatus: "verified", sha256: "a".repeat(64) };
type HeaderRead = Extract<DocumentSecurityHeaders, { status: "captured" }>["strictTransportSecurity"];
const trustedHeader = { state: "parsed", fieldCount: 1, facts: { maxAgeSeconds: 15_552_000, transport: "https_secure" } } as const;

function snapshot(header?: HeaderRead | "failed" | "unattempted"): DomSnapshotArtifact {
  const absent = { state: "absent" } as const;
  const version = "document_security_headers.v1" as const;
  const securityHeaders = typeof header === "string" ? { version, status: header } : header ? {
    version, status: "captured" as const, contentSecurityPolicy: absent, contentSecurityPolicyReportOnly: absent,
    strictTransportSecurity: header, referrerPolicy: absent, xContentTypeOptions: absent, xFrameOptions: absent, server: absent, xPoweredBy: absent,
  } : undefined;
  return { artifactId: "dom_text_pre_consent", path: "dom.txt", url, capturedAtMs: 100, consentStateAtTime: "pre_consent",
    pagePhase: "network_idle", documentIdentity: { source: "cdp_loader_id", token: "navigation-loader" },
    runtimeDocumentCapture: { version: "runtime_document_capture.v1", response: {
      origin: new URL(url).origin, requestUrlSha256: "b".repeat(64), status: 200, documentToken: "navigation-loader", route: "committed", securityHeaders,
    } },
  };
}

test("only projects verified headers bound to the report document and the runtime lane", () => {
  const bound = snapshot(trustedHeader);
  const bundle = { scanId, domSnapshots: [snapshot({ state: "absent" })], runtimeMetadataSnapshots: [bound] };
  const evidence = projectDocumentHstsEvidence(bundle, source, url);
  assert.deepEqual(evidence?.header, trustedHeader);
  assert.match(documentHstsEvidenceRow(evidence, scanId)?.evidenceRefs?.[0] ?? "", /runtimeMetadataSnapshots/);
  assert.equal(projectDocumentHstsEvidence(bundle, { ...source, verificationStatus: "unverified" }, url), null);
  assert.equal(projectDocumentHstsEvidence(bundle, source, `${url}different`), null);
  assert.equal(projectDocumentHstsEvidence({ ...bundle, runtimeMetadataSnapshots: [snapshot()] }, source, url), null);
  assert.equal(projectDocumentHstsEvidence({ scanId, domSnapshots: [bound, bound] }, source, url), null);
  assert.equal(projectDocumentHstsEvidence({ scanId, domSnapshots: [{ ...bound,
    documentIdentity: { source: "cdp_loader_id", token: "other-loader" } }] }, source, url), null);
});

test("keeps absent, failed, unattempted and historical evidence distinct", () => {
  for (const [input, status, summary] of [
    [{ state: "absent" }, "Not observed", /had no Strict-Transport-Security/],
    [{ state: "empty" }, "Limited", /contained an empty/],
    [{ state: "invalid" }, "Limited", /contained an invalid/],
    [{ state: "ambiguous" }, "Limited", /could not establish/],
    [{ state: "truncated" }, "Limited", /capture limits/],
    ["failed", "Limited", /could not be read/],
    ["unattempted", "Limited", /were not read/],
  ] as const) {
    const evidence = projectDocumentHstsEvidence({ scanId, domSnapshots: [snapshot(input)] }, source, url);
    const row = documentHstsEvidenceRow(evidence, scanId);
    assert.equal(row?.status, status);
    assert.match(row.summary, summary);
  }
  assert.equal(documentHstsEvidenceRow(undefined, scanId), undefined);
});

test("distinguishes trusted positive age from plaintext delivery, unverified TLS and max-age zero", () => {
  for (const [facts, status, summary] of [
    [trustedHeader.facts, "Observed", /trusted HTTPS.*max-age=15552000 seconds \(180 days\)/],
    [{ ...trustedHeader.facts, maxAgeSeconds: 15_551_999 }, "Observed", /max-age=15551999 seconds\./],
    [{ ...trustedHeader.facts, transport: "http" }, "Context", /delivered over HTTP.*plaintext/],
    [{ ...trustedHeader.facts, transport: "ip_literal" }, "Context", /IP address/],
    [{ ...trustedHeader.facts, transport: "https_unverified" }, "Limited", /unverified certificate/],
    [{ ...trustedHeader.facts, maxAgeSeconds: 0 }, "Context", /removal declared.*max-age=0 seconds/],
  ] as const) {
    const evidence = projectDocumentHstsEvidence({ scanId, domSnapshots: [snapshot({ ...trustedHeader, facts })] }, source, url);
    const row = documentHstsEvidenceRow(evidence, scanId);
    assert.equal(row?.status, status);
    assert.match(row.summary, summary);
    assert.equal(detailedEvidenceCopy({ ...row, id: `evidence-row-${row.id}` }).summary, row.summary);
  }
});

test("serializes and reloads HSTS independently of the existing score snapshot", () => {
  const documentHstsEvidence = projectDocumentHstsEvidence({ scanId, domSnapshots: [snapshot(trustedHeader)] }, source, url);
  const record = {
    scan: { id: scanId, status: "completed" }, snapshot: { certscore_overall: 98 }, runtimeArtifacts: { documentHstsEvidence },
  } as unknown as ScanDetailResponse;
  const persisted = buildPersistedScanReportProjection(record);
  const reloaded = readPersistedScanReportProjection({ scan: record.scan, snapshot: {
    report_projection_computed_at: "2026-12-03T18:00:00.000Z", report_projection_status: "ready",
    report_projection_version: SCAN_REPORT_PROJECTION_VERSION, report_projection_payload: JSON.parse(persisted.serialized),
    report_projection_payload_sha256: persisted.sha256, report_projection_payload_size_bytes: persisted.sizeBytes,
  } });
  assert.equal(reloaded?.snapshot?.certscore_overall, 98);
  const retained = reloaded?.runtimeArtifacts?.documentHstsEvidence;
  assert.deepEqual(retained, documentHstsEvidence);
  assert.match(documentHstsEvidenceRow(retained, scanId)?.summary ?? "", /180 days/);
  assert.equal(documentHstsEvidenceRow(retained, "different-scan"), undefined);
});
