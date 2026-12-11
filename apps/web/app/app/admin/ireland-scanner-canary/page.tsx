import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SCANNER_ORIGIN_LOCATIONS, fullSitePolicy } from "@website-signal-risk-scanner/shared";
import { query } from "@website-signal-risk-scanner/db";
import { createOrganizationDomain, findOrganizationDomainByNormalizedUrl } from "../../../../server/domains/repository";
import { buildQueuedFullScanConfig } from "../../../../server/scans/full-scan-config";
import { irelandScannerCanaryScanId, requireIrelandScannerCanary } from "../../../../server/scans/ireland-scanner-canary";
import { createQueuedFullScan } from "../../../../server/scans/repository";

export const dynamic = "force-dynamic";

const page = "/app/admin/ireland-scanner-canary";

async function launchCanary(form: FormData) {
  "use server";
  const { canary, context } = await requireIrelandScannerCanary();
  const target = canary.targets.find(candidate => candidate.route.origin === form.get("origin"));
  if (!target) throw new Error("Unknown canary origin.");

  const id = irelandScannerCanaryScanId(canary.batch, target.route.origin);
  const existing = await query<{ id: string }>("select id from scans where id = $1 and organization_id = $2", [id, context.organization.id]);
  if (existing.rows.length) redirect(`/app/scans/${id}`);

  const hostname = new URL(canary.fixture).hostname;
  const lookup = { organizationId: context.organization.id, normalizedUrl: canary.fixture };
  const domain = await findOrganizationDomainByNormalizedUrl(lookup) ??
    await createOrganizationDomain({ ...lookup, hostname, scanFrequency: "manual" });
  const config = buildQueuedFullScanConfig({
    env: { ...process.env, CERTSCORE_FIXED_SCANNER_TARGETS: JSON.stringify(canary.targets) },
    hostname,
    maxPages: 2,
    normalizedUrl: canary.fixture,
    scanFrom: target.route.origin,
    source: "ireland_scanner_rollout_canary",
    profile: "standard",
    localV2DagRunViaLambda: true,
  });
  // The owned host only serves the two fixture pages. Do not attach generic legal-surface hints.
  if (config.execution) delete config.execution.crawlSeedHints;

  await createQueuedFullScan({
    domainId: domain.id,
    organizationId: context.organization.id,
    submittedByUserId: context.user.id,
    pagesRequested: 2,
    initialStatus: "running",
    scanConfigJson: {
      ...config,
      fullSite: true,
      crawlOptions: { maxPages: 2, concurrency: 1, waitSeconds: fullSitePolicy(process.env).waitSeconds.default },
    },
  }, { ownedFixtureId: id });
  revalidatePath(page);
  redirect(`/app/scans/${id}`);
}

export default async function IrelandScannerCanaryPage() {
  const { canary, context } = await requireIrelandScannerCanary();
  const ids = canary.targets.map(target => irelandScannerCanaryScanId(canary.batch, target.route.origin));
  const { rows } = await query<{
    id: string;
    status: string;
    crawl_status: string;
    ip_hash: string | null;
    completed_pages: number;
    exact_pages: number;
  }>(
    `select s.id, s.status, c.status as crawl_status,
       s.scan_config_json #>> '{execution,v2DagLambda,runtimeProvenance,verifiedRoute,publicIpHash}' as ip_hash,
       count(p.id) filter (where p.status = 'completed')::int as completed_pages,
       count(distinct p.final_url) filter (where p.status = 'completed' and p.final_url = any($3::text[]))::int as exact_pages
      from scans s
      join full_site_crawls c on c.scan_id = s.id
      left join full_site_pages p on p.scan_id = s.id
      where s.id = any($1::uuid[]) and s.organization_id = $2
        and s.scan_config_json ->> 'source' = 'ireland_scanner_rollout_canary'
      group by s.id, c.status`,
    [ids, context.organization.id, [canary.fixture, new URL("/privacy", canary.fixture).href]],
  );
  const statuses = new Map(rows.map(row => [row.id, row]));
  return <section className="space-y-4">
    <h2 className="text-xl font-semibold">Ireland scanner canaries</h2>
    <p>Run one private two-page fixture scan from each outbound origin.</p>
    <ul className="space-y-3">
      {canary.targets.map((target, index) => {
        const origin = target.route.origin;
        const label = SCANNER_ORIGIN_LOCATIONS[origin].label;
        const id = ids[index]!;
        const row = statuses.get(id);
        const verified = row?.status === "completed" && row.crawl_status === "completed" &&
          row.completed_pages === 2 && row.exact_pages === 2 && row.ip_hash === target.route.expectedPublicIpHash;
        return <li key={origin} className="flex items-center gap-4">
          <span>{label}</span>
          {row ? <Link href={`/app/scans/${id}`}>{verified ? "Verified both pages" : `${row.status} · ${row.completed_pages} complete`}</Link> :
            <form action={launchCanary}>
              <input type="hidden" name="origin" value={origin} />
              <button type="submit" className="app-raised-button rounded-full px-3 py-1">Run {label} canary</button>
            </form>}
        </li>;
      })}
    </ul>
  </section>;
}
