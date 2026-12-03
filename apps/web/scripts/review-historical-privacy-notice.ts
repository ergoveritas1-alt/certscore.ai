import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { replayLocalHistoricalPrivacyNotice } from "../server/scans/local-v2-dag-report";
import {
  LOCAL_V2_DAG_LAMBDA_RESULT_CONTRACT_VERSION, LOCAL_V2_DAG_LAMBDA_RESULT_RECEIVED_EVENT_TYPE,
} from "../server/scans/local-v2-dag-lambda-dispatch";

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

async function main() {
  const { values } = parseArgs({ options: {
    "scan-id": { type: "string" }, "archive": { type: "string" }, "receipt": { type: "string" },
    "customer-profile": { type: "string" },
  } });
  const { "scan-id": scanId, archive, receipt, "customer-profile": customerProfile } = values;
  if (!scanId || !/^[a-z0-9][a-z0-9-]{0,127}$/i.test(scanId) || !archive || !receipt ||
      (customerProfile !== undefined && customerProfile !== "sits")) {
    throw new Error("Usage: --scan-id ID --archive DIRECTORY --receipt FILE [--customer-profile sits]");
  }
  const source = await readFile(receipt, "utf8");
  const manifestName = path.extname(receipt) === ".jsonl" ? "LocalV2DagLambdaManifest.json" : "manifest.json";
  const bundleName = path.extname(receipt) === ".jsonl" ? "CanonicalEvidenceBundle.json" : "bundle.json";
  let completed: (Record<string, unknown> | undefined)[];
  if (path.extname(receipt) === ".jsonl") {
    completed = source.split(/\r?\n/).filter(line => line.trim()).map(line => record(JSON.parse(line))).filter(row =>
      row?.scanId === scanId && row.status === "completed" && row.contractVersion === LOCAL_V2_DAG_LAMBDA_RESULT_CONTRACT_VERSION);
  } else {
    const exported = record(JSON.parse(source));
    const scan = record(exported?.scan);
    if (scan?.id !== scanId || scan.status !== "completed" || !Array.isArray(exported?.events)) {
      throw new Error("The local scan export does not identify a completed scan with the requested ID.");
    }
    completed = exported.events.map(record)
      .filter(event => event?.type === LOCAL_V2_DAG_LAMBDA_RESULT_RECEIVED_EVENT_TYPE)
      .map(event => record(event?.metadata)).filter(metadata => metadata?.resultStatus === "completed");
  }
  const result = completed[0];
  if (!result || completed.length !== 1) throw new Error("Expected one retained completed result for the requested scan ID.");
  const pointer = (name: "scanArtifactUri" | "manifestUri") => {
    const uri = record(result.artifactPointers)?.[name];
    const metadata = record(record(result.artifactMetadata)?.[name]);
    const sha256 = metadata?.sha256;
    const sizeBytes = metadata?.sizeBytes;
    if (typeof uri !== "string" || typeof sha256 !== "string" || typeof sizeBytes !== "number") {
      throw new Error(`Retained result is missing the original ${name} pointer and byte verification metadata.`);
    }
    return { uri, sha256, sizeBytes };
  };
  const review = await replayLocalHistoricalPrivacyNotice({
    scanId, bundlePath: path.join(archive, bundleName), manifestPath: path.join(archive, manifestName),
    manifestPointer: pointer("manifestUri"), bundlePointer: pointer("scanArtifactUri"), customerProfile,
  });
  process.stdout.write(JSON.stringify(review, null, 2) + "\n");
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
