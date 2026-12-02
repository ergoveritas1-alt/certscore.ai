import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { apiRuntimeEvidenceGraphProjectionSchema } from "@certscore/api-contracts";
import { canonicalEvidenceBundleSchema } from "@certscore/contracts";
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import { ShadowScanReport } from "../../../components/scans/report-lab/shadow-scan-report";
import { projectGpcResourceInventory } from "../../../lib/scans/gpc-resource-inventory";
import { projectRuntimeEvidenceGraphs } from "../../../server/scans/runtime-evidence-graph-projection";
import { loadPersistedScanReportProjection } from "../../../server/scans/scan-report-projection";
import { buildVerifiedTimelineReportModel } from "../../../server/scans/verified-timeline-report-model";

export const dynamic = "force-dynamic";

const scanId = "a3b712cc-cb26-4a96-bf06-7ec8631f72e2";

async function readArchivedGpcInventory(saved: NonNullable<Awaited<ReturnType<typeof loadPersistedScanReportProjection>>>) {
  const expected = apiRuntimeEvidenceGraphProjectionSchema.safeParse(saved.runtimeArtifacts?.runtimeEvidenceGraphProjection);
  if (!expected.success || expected.data.scanId !== scanId || !expected.data.sourceBundle?.verified) return null;
  const source = expected.data.sourceBundle;
  const file = resolve(process.cwd(), "../../artifacts/local-v2-dag-scans", scanId, "CanonicalEvidenceBundle.json");
  const bytes = await readFile(file).catch(() => null);
  if (!bytes || bytes.byteLength !== source.sizeBytes || createHash("sha256").update(bytes).digest("hex") !== source.sha256) return null;
  const decoded = canonicalEvidenceBundleSchema.safeParse(parseCanonicalEvidenceArtifact(bytes));
  if (!decoded.success || decoded.data.scanId !== scanId) return null;

  // Replay the existing inventory rules from the report's original bundle. The
  // projector verifies the graph checksums and the GPC lane before counting.
  const projection = projectRuntimeEvidenceGraphs({ bundle: decoded.data, scanId,
    source: { verificationStatus: "verified", sha256: source.sha256, sizeBytes: source.sizeBytes } });
  return projectGpcResourceInventory({ scanId, projection, pageUrl: decoded.data.url,
    measurementInventory: saved.runtimeArtifacts?.gpcMeasurementInventory });
}

export default async function GpcReportWalkthrough() {
  const host = (await headers()).get("host") ?? "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) notFound();
  const saved = await loadPersistedScanReportProjection({ scanId });
  if (!saved || saved.scan.scanFromValue !== "california") notFound();
  const [report, gpcResourceInventory] = await Promise.all([buildVerifiedTimelineReportModel(saved), readArchivedGpcInventory(saved)]);
  if (report.resultDisposition === "no_go") notFound();

  return <>
    <aside className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm text-slate-700">
      <div className="mx-auto max-w-7xl lg:px-5">Local report · Fandango · Saved California scan</div>
    </aside>
    <ShadowScanReport report={{ ...report, gpcResourceInventory, fullSite: undefined }} variant="timeline" reviewFocus="ccpa_cpra" />
  </>;
}
