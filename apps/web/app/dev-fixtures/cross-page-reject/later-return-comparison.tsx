import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import { localKlaroRejectReturnSchema } from "@certscore/contracts";
import { z } from "zod";
import { LaterRejectReturnEvidence } from "../../../components/scans/later-reject-return-evidence";
import { REVIEW_FOCUS_LABELS, resolveReportReviewFocus } from "../../../lib/scans/report-review-focus";

const comparisonSchema = z.object({
  comparisons: z.array(z.object({
    reviewFocus: z.enum(["gdpr_eprivacy", "ccpa_cpra"]),
    rows: z.array(z.object({
      url: z.string().url(),
      path: z.enum(["laterRejectReturns", "laterWithdrawalReturns"]),
      short: localKlaroRejectReturnSchema,
      long: localKlaroRejectReturnSchema,
    })).length(4),
  })).length(2),
});

export async function LaterReturnComparison({ reviewFocus, source }: {
  reviewFocus?: string | string[];
  source: "klaro-live-later-12s" | "klaro-live-later-60s";
}) {
  const focus = resolveReportReviewFocus(reviewFocus, null);
  const comparisonFile = path.resolve(process.cwd(), "../../artifacts/cross-page-reject-localhost", `${source}-comparison.json`);
  const input = await readFile(comparisonFile, "utf8").catch(error => {
    if (error.code === "ENOENT") notFound();
    throw error;
  });
  const comparison = comparisonSchema.parse(JSON.parse(input)).comparisons.find(view => view.reviewFocus === focus);
  if (!comparison) notFound();
  const urls = [...new Set(comparison.rows.map(row => row.url))];

  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-slate-950">
    <header className="space-y-3">
      <h1 className="text-2xl font-semibold">ErgoVeritas later-return comparison</h1>
      <nav aria-label="Privacy posture" className="flex gap-4 border-b border-slate-200">
        {Object.entries(REVIEW_FOCUS_LABELS).map(([value, label]) =>
          <a key={value} aria-current={focus === value ? "page" : undefined}
            className={focus === value ? "border-b-2 border-sky-700 pb-2 font-semibold text-sky-900" : "pb-2 text-slate-600 hover:text-sky-900"}
            href={`?source=${source}&reviewFocus=${value}`}>{label}</a>)}
      </nav>
    </header>
    {urls.map(url => <section key={url} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-lg font-semibold">{url.endsWith("/dirty.html") ? "A_dirty" : "A_clean"}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {(["short", "long"] as const).map(visit => <div key={visit} className="min-w-0 space-y-4 rounded-lg bg-slate-50 p-4 text-sm">
          <h3 className="font-semibold">{visit === "short" ? (source === "klaro-live-later-12s" ? "12-second rerun" : "Short-gap baseline") : "Saved 60-second run"}</h3>
          {comparison.rows.filter(row => row.url === url).map(row => <LaterRejectReturnEvidence key={row.path}
            receipts={[row[visit]]} afterWithdrawal={row.path === "laterWithdrawalReturns"} />)}
        </div>)}
      </div>
    </section>)}
  </main>;
}
