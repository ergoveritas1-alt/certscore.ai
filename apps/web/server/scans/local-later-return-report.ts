import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { siteAssessmentSchema } from "@certscore/api-contracts";
import { isErgoVeritasKlaroChoiceCanaryPage, localKlaroRejectReturnSchema, localOneTrustRejectReturnSchema } from "@certscore/contracts";
import { queryOne } from "@website-signal-risk-scanner/db";
import { z } from "zod";
import { projectLaterReturn } from "../../lib/api-v2/site-assessment";

// The completed baseline binds these focused localhost archives to their workspace.
const workspaceScanId = "f16fd725-e684-41fc-81c1-eccd2a5eed1b";
const paths = ["laterRejectReturns", "laterWithdrawalReturns"] as const;
const archiveTiming = {
  runId: z.string().uuid(),
  gapMs: z.number().int(),
  windowMs: z.literal(12_000),
};
const klaroArchive = z.object({
  ...archiveTiming,
  baselineScanId: z.literal(workspaceScanId).optional(),
  results: z.array(z.object({
    url: z.string().refine(isErgoVeritasKlaroChoiceCanaryPage),
    path: z.enum(paths),
    receipt: localKlaroRejectReturnSchema,
  })).length(4),
});
const oneTrustArchive = z.object({
  ...archiveTiming,
  rows: z.array(z.object({
    variant: z.enum(["quiet", "tracked"]),
    registration: z.object({ status: z.literal("confirmed"), refusalExercised: z.literal(true) }),
    receipt: localOneTrustRejectReturnSchema,
  })).length(2),
}).refine(archive => new Set(archive.rows.map(row => row.variant)).size === 2 &&
  archive.rows.every(row => new URL(row.receipt.url).pathname.endsWith(`/${row.variant}.html`)))
  .transform(({ rows, ...archive }) => ({
    ...archive,
    results: rows.map(({ receipt }) => ({ url: receipt.url, path: paths[0], receipt })),
  }));

const ergoVeritas = { title: "ErgoVeritas later-return evidence", fixture: "A_dirty and A_clean", slug: "ergoveritas", host: "www.ergoveritas.com" };
const oneTrust = { title: "OneTrust later-return evidence", fixture: "the quiet and tracked OneTrust fixture pages", slug: "onetrust", host: null };
const archives = new Map([
  ["3bd79f0e-078b-4873-b03f-102b3c4e096d", { file: "klaro-live-later-60s-evidence.json", gapMs: 60_000, read: klaroArchive, display: ergoVeritas }],
  ["59519ee0-78ff-448e-8e8c-289f33a65337", { file: "klaro-live-later-12s-evidence.json", gapMs: 12_000, read: klaroArchive, display: ergoVeritas }],
  ["e5ae65ca-2f4e-45f8-8f44-6dfbbc6e0495", { file: "onetrust-later-return/reject-lane-receipt.json", gapMs: 12_000, read: oneTrustArchive, display: oneTrust }],
]);

export function isLocalLaterReturnReport(scanId: string, request: Request) {
  return process.env.NODE_ENV === "development" && archives.has(scanId) &&
    ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname) &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.get("host") ?? "") &&
    !!process.env.DATABASE_URL && [process.env.DATABASE_URL, process.env.DATABASE_READ_URL]
      .every(url => !url || ["localhost", "127.0.0.1"].includes(new URL(url).hostname));
}

export async function loadLocalLaterReturnReport(scanId: string, organizationId: string) {
  const source = archives.get(scanId);
  if (!source) return null;
  const owned = await queryOne<{ id: string }>(
    "select id from scans where id = $1 and organization_id = $2 and status = 'completed'",
    [workspaceScanId, organizationId],
  );
  if (!owned) return null;
  const input = await readFile(resolve(process.cwd(), "../../artifacts/cross-page-reject-localhost", source.file));
  const archive = source.read.parse(JSON.parse(input.toString("utf8")));
  if (archive.runId !== scanId || archive.gapMs !== source.gapMs ||
      new Set(archive.results.map(row => `${row.url} ${row.path}`)).size !== archive.results.length ||
      archive.results.some(({ url, receipt }) => receipt.status !== "completed" ||
        receipt.url !== url || receipt.gapMs < archive.gapMs || receipt.windowMs !== archive.windowMs)) {
    throw new Error("Saved later-return evidence does not match archive scope.");
  }
  const withdrawal = archive.results.filter(row => row.path === paths[1]).map(row => projectLaterReturn(row.receipt));
  return {
    generation: createHash("sha256").update(input).digest("hex"),
    scan: { id: archive.runId, domainHostname: source.display.host, status: "completed" },
    display: source.display,
    scope: { kind: "focused_later_return", targetGapMs: archive.gapMs, observationWindowMs: archive.windowMs },
    siteAssessment: siteAssessmentSchema.parse({
      scope: "full_site",
      pagesScanned: 2,
      gdprEprivacyScore: null,
      ccpaCpraScore: null,
      scoredPages: null,
      limitedPages: null,
      laterRejectReturns: archive.results.filter(row => row.path === paths[0]).map(row => projectLaterReturn(row.receipt)),
      ...(withdrawal.length ? { laterWithdrawalReturns: withdrawal } : {}),
    }),
  };
}
