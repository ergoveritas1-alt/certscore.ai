import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReportHeaderTheme } from "../../lib/report-header-theme";
import { getVisualEvidenceArtifacts } from "../../lib/scans/visual-evidence";
import { loadVisualEvidenceObject } from "./visual-evidence-object";

export async function loadReportBrandLogo(headerTheme: ReportHeaderTheme) {
  const filename = headerTheme === "black" ? "certscore-mark-light.png" : "certscore-mark-dark.png";
  const candidates = [
    path.join(process.cwd(), "public", filename),
    path.join(process.cwd(), "apps", "web", "public", filename),
  ];
  for (const candidate of candidates) {
    try {
      return { body: await readFile(candidate), contentType: "image/png" };
    } catch {
      // Support both app-root and monorepo-root server working directories.
    }
  }
  return null;
}

export async function loadReportCoverEvidence(runtimeArtifacts: Parameters<typeof getVisualEvidenceArtifacts>[0]) {
  const visualArtifact = getVisualEvidenceArtifacts(runtimeArtifacts)
    .sort((left, right) => Number(left.captureStep !== "initial_load") - Number(right.captureStep !== "initial_load"))
    .find((artifact) => artifact.status === "available" && artifact.key) ?? null;
  return visualArtifact?.key
    ? await loadVisualEvidenceObject({
        bucket: visualArtifact.bucket,
        contentType: visualArtifact.mimeType,
        key: visualArtifact.key,
      })
    : null;
}
