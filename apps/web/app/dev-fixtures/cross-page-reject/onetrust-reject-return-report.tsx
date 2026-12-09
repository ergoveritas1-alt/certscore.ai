import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { notFound } from "next/navigation";
import { localOneTrustRejectReturnSchema } from "@certscore/contracts";
import { z } from "zod";
import { LaterRejectReturnEvidence } from "../../../components/scans/later-reject-return-evidence";
import { REVIEW_FOCUS_LABELS, resolveReportReviewFocus } from "../../../lib/scans/report-review-focus";

const receiptSchema = z.object({
  rows: z.array(z.object({
    variant: z.enum(["quiet", "tracked"]),
    receipt: localOneTrustRejectReturnSchema,
  })).length(2),
});

export async function OneTrustRejectReturnReport({ reviewFocus }: { reviewFocus?: string | string[] }) {
  const focus = resolveReportReviewFocus(reviewFocus, null);
  const file = resolve(process.cwd(), "../../artifacts/cross-page-reject-localhost/onetrust-later-return/reject-lane-receipt.json");
  const input = await readFile(file, "utf8").catch(error => {
    if (error.code === "ENOENT") notFound();
    throw error;
  });
  const { rows } = receiptSchema.parse(JSON.parse(input));
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 text-slate-950">
    <header className="space-y-3">
      <h1 className="text-2xl font-semibold">OneTrust later return after Reject</h1>
      <p className="text-sm text-slate-600">Synthetic localhost fixture</p>
      <nav aria-label="Privacy posture" className="flex gap-4 border-b border-slate-200">
        {Object.entries(REVIEW_FOCUS_LABELS).map(([value, label]) =>
          <a key={value} aria-current={focus === value ? "page" : undefined}
            className={focus === value ? "border-b-2 border-sky-700 pb-2 font-semibold text-sky-900" : "pb-2 text-slate-600 hover:text-sky-900"}
            href={`?source=onetrust-later-reject&reviewFocus=${value}`}>{label}</a>)}
      </nav>
    </header>
    <div className="grid gap-4 md:grid-cols-2">
      {rows.map(({ variant, receipt }) => <article key={variant} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <h2 className="text-lg font-semibold">{variant === "quiet" ? "Quiet control" : "Tracked case"}</h2>
        {receipt.status === "completed" && <p>{receipt.requests.length} {receipt.requests.length === 1 ? "request" : "requests"} on return</p>}
        <LaterRejectReturnEvidence receipts={[receipt]} />
      </article>)}
    </div>
  </main>;
}
