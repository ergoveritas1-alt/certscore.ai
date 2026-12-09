import { z } from "zod";

const purpose = z.enum(["advertising", "analytics", "session_replay"]);
export type SyntheticCollectorPurpose = z.infer<typeof purpose>;
const grant = z.object({
  pageUrl: z.string().url().max(500),
  collectors: z.array(z.object({ url: z.string().url().max(500), purpose }).strict()).min(1).max(8),
}).strict();
const grants = z.array(grant).max(3);

/** Exact local fixture inputs. They never classify ordinary site traffic. */
export function localSyntheticCollectors(scanId: string | undefined, pageUrl: string, env = process.env) {
  const result = new Map<string, SyntheticCollectorPurpose>();
  const raw = env.CERTSCORE_LOCAL_SYNTHETIC_COLLECTORS;
  if (!raw || raw.length > 8192 || !z.string().uuid().safeParse(scanId).success ||
      env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID !== scanId ||
      env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION !== "1" || env.CERTSCORE_V2_DAG_LAMBDA_SIMULATED !== "true" ||
      env.NODE_ENV === "production" || env.AWS_LAMBDA_RUNTIME_API || !URL.canParse(pageUrl)) return result;
  let configuration: unknown;
  try { configuration = JSON.parse(raw); } catch { return result; }
  const parsed = grants.safeParse(configuration);
  if (!parsed.success) return result;
  const page = new URL(pageUrl);
  if (page.href !== pageUrl || page.protocol !== "https:" || page.username || page.password || page.hash) return result;
  const matches = parsed.data.filter(entry => entry.pageUrl === pageUrl);
  if (matches.length !== 1) return result;
  for (const entry of matches[0]!.collectors) {
    const target = new URL(entry.url);
    if (target.origin !== page.origin || target.href !== entry.url || target.href === pageUrl ||
        target.username || target.password || target.search || target.hash || result.has(target.href)) {
      result.clear();
      return result;
    }
    result.set(target.href, entry.purpose);
  }
  return result;
}
