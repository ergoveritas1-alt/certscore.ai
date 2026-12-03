import "server-only";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { loadLocalHistoricalPrivacyNoticeReplay } from "./local-v2-dag-report";
import {
  LOCAL_V2_DAG_LAMBDA_RESULT_CONTRACT_VERSION, LOCAL_V2_DAG_LAMBDA_RESULT_RECEIVED_EVENT_TYPE,
} from "./local-v2-dag-lambda-dispatch";

const scanIdPattern = /^[a-z0-9][a-z0-9-]{0,127}$/i;
const archiveConfiguration = z.object({
  archive: z.string().min(1),
  receipt: z.string().min(1),
  customerProfile: z.literal("sits").optional(),
}).strict();

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

/** Read only the completed result for this ID from an operator-supplied local receipt. */
export async function readHistoricalPrivacyNoticeReceipt(input: {
  scanId: string; archive: string; receipt: string; customerProfile?: "sits";
}) {
  const { scanId, archive, receipt, customerProfile } = input;
  if (!scanIdPattern.test(scanId)) throw new Error("Invalid retained scan ID.");
  const source = await readFile(receipt, "utf8");
  const parity = path.extname(receipt) === ".jsonl";
  const manifestName = parity ? "LocalV2DagLambdaManifest.json" : "manifest.json";
  const bundleName = parity ? "CanonicalEvidenceBundle.json" : "bundle.json";
  let completed: (Record<string, unknown> | undefined)[];
  if (parity) {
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
  return {
    scanId, bundlePath: path.join(archive, bundleName), manifestPath: path.join(archive, manifestName),
    manifestPointer: pointer("manifestUri"), bundlePointer: pointer("scanArtifactUri"), customerProfile,
  };
}

export function permitsLocalHistoricalPrivacyNotice(host: string | null) {
  return process.env.NODE_ENV === "development" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
}

/** Development reports may opt in per scan through the ignored artifacts directory. */
export async function loadConfiguredHistoricalPrivacyNotice(scanId: string, host: string | null) {
  if (!permitsLocalHistoricalPrivacyNotice(host) || !scanIdPattern.test(scanId)) return null;
  const artifactRoot = await realpath(path.resolve(process.cwd(), "../../artifacts"));
  const resolveArtifact = async (relative: string) => {
    const resolved = await realpath(path.resolve(artifactRoot, relative));
    if (!resolved.startsWith(artifactRoot + path.sep)) throw new Error("The replay configuration must reference local artifacts.");
    return resolved;
  };
  let configFile: string;
  try {
    configFile = await resolveArtifact(`local-privacy-notice-reports/${scanId}.json`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  const config = archiveConfiguration.parse(JSON.parse(await readFile(configFile, "utf8")));
  const [archive, receipt] = await Promise.all([resolveArtifact(config.archive), resolveArtifact(config.receipt)]);
  return loadLocalHistoricalPrivacyNoticeReplay(await readHistoricalPrivacyNoticeReceipt({ ...config, scanId, archive, receipt }));
}

/** Project the report fields only. Filesystem paths and storage pointers remain in the CLI receipt. */
export function historicalPrivacyNoticeReportEvidence(
  replay: Awaited<ReturnType<typeof loadLocalHistoricalPrivacyNoticeReplay>>["review"],
) {
  return {
    scanId: replay.scanId,
    startingPageUrl: replay.startingPageUrl,
    governingDocumentId: replay.governingDocumentId,
    coverageIssues: replay.coverageIssues,
    unresolvedSupplementCandidates: replay.unresolvedSupplementCandidates.map(({ id, url, status }) => ({ id, url, status })),
    documents: replay.documents.map(({ id, applicable, artifact, textVerified, textCoverage, sourceUrl, finalUrl, retrievedAt, language }) => ({
      id, applicable, textVerified, textCoverage: textCoverage?.status ?? null, sourceUrl, finalUrl, retrievedAt, language,
      artifact: artifact ? { id: artifact.id, sha256: artifact.sha256, sizeBytes: artifact.sizeBytes } : null,
    })),
    results: {
      controller_details: replay.results["DSE-002"],
      individual_rights: replay.results["DSE-003"],
      processing_purposes: replay.results["DSE-004"],
      legal_bases: replay.results["DSE-005"],
      retention: replay.results["DSE-006"],
      detected_services: replay.results["DSE-008"],
      detected_forms: replay.results["DSE-009"],
      dpo_address: replay.results["DSE-013"],
      recipients: replay.results["DSE-014"],
      legitimate_interests: replay.results["DSE-015"],
      consent_withdrawal: replay.results["DSE-016"],
      complaint_right: replay.results["DSE-017"],
    },
    dpoContacts: replay.contactContext.dpo,
    serviceComparisonScope: replay.serviceComparisonScope,
    recipientComparisonScope: replay.recipientComparisonScope,
    formCoverage: {
      passiveStatus: replay.formCoverage.passiveStatus,
      afterAcceptStatus: replay.formCoverage.afterAcceptStatus,
      afterAcceptRegistration: replay.formCoverage.afterAcceptRegistration,
    },
  };
}

export type HistoricalPrivacyNoticeReportEvidence = ReturnType<typeof historicalPrivacyNoticeReportEvidence>;
