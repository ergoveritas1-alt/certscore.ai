import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { localScanOrigin, reportScanExecution } from "../../lib/scans/report-scan-execution";
import { verifyLocalStartingPageEgress } from "./local-report-egress";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

test("local starting-page egress needs matching evidence from all four report lanes", async () => {
  const workspace = await mkdtemp(path.join(tmpdir(), "certscore-report-egress-"));
  const scan = {
    id: "00000000-0000-4000-8000-000000000007",
    status: "completed",
    scanFromValue: "eu_ie",
    scanConfigJson: { normalizedUrl: "https://example.com/", execution: { v2DagLambda: { simulatedLocalLambda: true } } },
  };
  const proof = {
    artifactVersion: "certscore.v2.lambda-egress-preflight.v1",
    expectedEgressRegion: "eu-west-1",
    expectedEgressPublicIpHash: `sha256:${hash("192.0.2.100")}`,
    proxyModeEnabled: true,
    probeStatus: "available",
    regionVerificationSource: "configured_exact_ip_binding",
    observed: { ip: "192.0.2.100" },
  };
  async function writeLane(lane: string, record = proof, targetUrl = scan.scanConfigJson.normalizedUrl) {
    const dir = path.join(workspace, "artifacts/local-v2-dag-lambda-simulated", scan.id, "lanes", lane);
    await mkdir(dir, { recursive: true });
    const body = JSON.stringify(record);
    await writeFile(path.join(dir, "EgressPreflight.json"), body);
    await writeFile(path.join(dir, "LocalV2DagLambdaManifest.json"), JSON.stringify({
      contractVersion: "certscore.v2.lambda-dag-artifact-manifest.v1",
      targetEnvironment: "local",
      scanId: scan.id,
      targetUrl,
      auxiliaryArtifacts: [{
        fileName: "EgressPreflight.json",
        uri: `s3://local/path/${scan.id}/lanes/${lane}/auxiliary/EgressPreflight.json`,
        sha256: hash(body),
        sizeBytes: Buffer.byteLength(body),
      }],
    }));
    return dir;
  }
  try {
    await Promise.all(["consent_proof", "runtime_evidence", "policy_evidence"].map(lane => writeLane(lane)));
    assert.equal(await verifyLocalStartingPageEgress(scan, workspace), undefined);
    const dir = await writeLane("gpc_observation");
    const verified = await verifyLocalStartingPageEgress(scan, workspace);
    assert.equal(verified, true);
    assert.equal(localScanOrigin(reportScanExecution({ ...scan, localStartingPageEgressVerified: verified }), "Ireland"),
      "Ireland egress verified · starting page");
    assert.equal(localScanOrigin(reportScanExecution(scan), "Ireland"), "Local capture · egress unverified");
    assert.equal(await verifyLocalStartingPageEgress({ ...scan, scanFromValue: "eu_de" }, workspace), undefined);
    assert.equal(await verifyLocalStartingPageEgress({ ...scan, scanConfigJson: {
      ...scan.scanConfigJson, execution: { v2DagLambda: { simulatedLocalLambda: false } },
    } }, workspace), undefined);
    await writeFile(path.join(dir, "EgressPreflight.json"), JSON.stringify({ ...proof, probeStatus: "skipped" }));
    assert.equal(await verifyLocalStartingPageEgress(scan, workspace), undefined);
    await writeLane("gpc_observation", proof, "https://other.example/");
    assert.equal(await verifyLocalStartingPageEgress(scan, workspace), undefined);
    await writeLane("gpc_observation", {
      ...proof, observed: { ip: "192.0.2.101" }, expectedEgressPublicIpHash: `sha256:${hash("192.0.2.101")}`,
    });
    assert.equal(await verifyLocalStartingPageEgress(scan, workspace), undefined);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});
