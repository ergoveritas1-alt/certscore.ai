import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gpcActivityComparisonSchema } from "@certscore/contracts";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { EvidenceSectionHeader } from "../../../components/scans/evidence-section-header";
import { GpcActivityComparison } from "../../../components/scans/gpc-activity-comparison";
import { EVIDENCE_SECTION_TITLES } from "../../../lib/scans/detailed-evidence-presentation";

export const dynamic = "force-dynamic";

const retainedFixture = "artifacts/gpc-audience-retention-20261130/comparison.json";
const retainedFixtureSha256 = "f048d67a33d2c6b8cf1dc9d36b0f44db148db909d021e939eba07521583d68ad";

export default async function GpcIdentityRetainedPreview() {
  const host = (await headers()).get("host") ?? "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) notFound();
  const bytes = await readFile(resolve(process.cwd(), "../..", retainedFixture)).catch(() => null);
  if (!bytes || createHash("sha256").update(bytes).digest("hex") !== retainedFixtureSha256) notFound();
  const parsed = gpcActivityComparisonSchema.safeParse(JSON.parse(bytes.toString("utf8")));
  if (!parsed.success || !parsed.data.identityComparison) notFound();

  return <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
    <h1 className="text-xl font-semibold text-slate-950">Retained local fixture scan</h1>
    <details open id="gpc-evidence" className="rounded-xl border border-zinc-200 bg-white p-5">
      <EvidenceSectionHeader title={EVIDENCE_SECTION_TITLES.gpc} recap="Matched visits" />
      <div className="mt-4 space-y-3 text-xs leading-5 text-zinc-600">
        <GpcActivityComparison comparison={parsed.data} verifiedOnly />
      </div>
    </details>
  </main>;
}
