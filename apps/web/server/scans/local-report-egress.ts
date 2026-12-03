import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { z } from "zod";
import { reportScanExecution } from "../../lib/scans/report-scan-execution";
import type { ScanDetailRecord, ScanDetailResponse } from "./get-scan-by-id";

const lanes = ["consent_proof", "runtime_evidence", "policy_evidence", "gpc_observation"] as const;
const regions: Record<string, string> = { eu_ie: "eu-west-1", eu_de: "eu-central-1", california: "us-west-1" };
const egressFile = "EgressPreflight.json";
const manifestSchema = z.object({
  contractVersion: z.literal("certscore.v2.lambda-dag-artifact-manifest.v1"),
  targetEnvironment: z.literal("local"),
  scanId: z.string(),
  targetUrl: z.string(),
  auxiliaryArtifacts: z.array(z.object({
    fileName: z.string(),
    uri: z.string(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    sizeBytes: z.number().int().positive(),
  })),
});
const probeSchema = z.object({
  artifactVersion: z.literal("certscore.v2.lambda-egress-preflight.v1"),
  expectedEgressRegion: z.string(),
  expectedEgressPublicIpHash: z.string().regex(/^sha256:[a-f0-9]{64}$/),
  proxyModeEnabled: z.literal(true),
  probeStatus: z.literal("available"),
  regionVerificationSource: z.literal("configured_exact_ip_binding"),
  observed: z.object({ ip: z.string().refine(ip => isIP(ip) !== 0) }),
});
const sha256 = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");

async function readBoundedFile(file: string, maxBytes: number) {
  const handle = await open(file, "r");
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size === 0 || stat.size > maxBytes) throw new Error("Invalid local egress artifact size");
    const buffer = Buffer.alloc(stat.size + 1);
    const { bytesRead } = await handle.read(buffer);
    if (bytesRead !== stat.size) throw new Error("Local egress artifact changed while reading");
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

export async function verifyLocalStartingPageEgress(
  scan: Pick<ScanDetailRecord, "id" | "status" | "scanConfigJson" | "scanFromValue">,
  workspaceRoot = process.cwd().endsWith(`${path.sep}apps${path.sep}web`) ? path.resolve("../..") : process.cwd(),
): Promise<true | undefined> {
  // Local simulator sidecars are never an evidence source for an AWS scan.
  const execution = scan.scanConfigJson?.execution as { v2DagLambda?: { simulatedLocalLambda?: boolean } } | undefined;
  const targetUrl = scan.scanConfigJson?.normalizedUrl;
  const region = regions[scan.scanFromValue];
  if (!reportScanExecution(scan) || execution?.v2DagLambda?.simulatedLocalLambda !== true ||
      scan.status !== "completed" || !z.string().uuid().safeParse(scan.id).success ||
      !region || typeof targetUrl !== "string") return undefined;

  const scanDir = path.join(workspaceRoot, "artifacts/local-v2-dag-lambda-simulated", scan.id, "lanes");
  try {
    const ipHashes = await Promise.all(lanes.map(async lane => {
      const dir = path.join(scanDir, lane);
      const manifest = manifestSchema.parse(JSON.parse((await readBoundedFile(
        path.join(dir, "LocalV2DagLambdaManifest.json"), 512 * 1024)).toString("utf8")));
      const pointer = manifest.auxiliaryArtifacts.find(entry => entry.fileName === egressFile);
      if (manifest.scanId !== scan.id || new URL(manifest.targetUrl).href !== new URL(targetUrl).href ||
          !pointer || !pointer.uri.startsWith("s3://") ||
          !new URL(pointer.uri).pathname.endsWith(`/${scan.id}/lanes/${lane}/auxiliary/${egressFile}`)) {
        throw new Error("Local egress manifest does not bind this scan lane");
      }
      const bytes = await readBoundedFile(path.join(dir, egressFile), 16 * 1024);
      if (bytes.length !== pointer.sizeBytes || sha256(bytes) !== pointer.sha256) throw new Error("Local egress digest mismatch");
      const probe = probeSchema.parse(JSON.parse(bytes.toString("utf8")));
      const ipHash = `sha256:${sha256(probe.observed.ip)}`;
      if (probe.expectedEgressRegion !== region || ipHash !== probe.expectedEgressPublicIpHash) {
        throw new Error("Local egress did not match the configured route");
      }
      return ipHash;
    }));
    return new Set(ipHashes).size === 1 ? true : undefined;
  } catch {
    return undefined;
  }
}

export async function withLocalStartingPageEgress(report: ScanDetailResponse | null) {
  if (!report || !reportScanExecution(report.scan)) return report;
  const localStartingPageEgressVerified = await verifyLocalStartingPageEgress(report.scan);
  return { ...report, scan: { ...report.scan, localStartingPageEgressVerified } };
}
