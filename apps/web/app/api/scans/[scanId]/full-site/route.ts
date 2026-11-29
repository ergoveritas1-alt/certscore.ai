import { reportApiAccessError } from "../../../../../server/scans/report-access";
import { streamFullSiteReport } from "../../../../../server/scans/full-site-report-stream";
import { loadFullSiteFormSnapshot } from "../../../../../server/scans/full-site-forms";
import { readFullSiteOptions } from "../../../../../server/scans/full-site-options";
import { NextResponse } from "next/server";
import { getPublicScanStatusProjection } from "../../../../../server/scans/scan-status-projection";
import { enforceApiV2ScanReadThrottle } from "../../../../../server/pulse/api-v2-read-throttle";
import { runtimeGraphQuotaRequest } from "../../../../../server/scans/runtime-evidence-graph-access";
import { loadFullSiteReport, loadFullSiteReportPreview } from "../../../../../server/scans/full-site-report";
import { loadFullSiteCrawl } from "@website-signal-risk-scanner/db";
import { verifiedCrawlPageImage } from "../../../../../server/scans/crawl-page-image";
import { loadFullSiteGraph, loadFullSiteGraphContext } from "../../../../../server/scans/full-site-graph";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  context: { params: Promise<{ scanId: string }> },
) {
  const accessError = await reportApiAccessError();
  if (accessError) return accessError;
  if (!(await readFullSiteOptions()).allowed) return new Response(null, { status: 404 });
  const { scanId } = await context.params;
  if (!/^[a-f0-9-]{36}$/i.test(scanId))
    return new Response(null, { status: 400 });
  const params = new URL(request.url).searchParams;
  const crawl = await loadFullSiteCrawl(scanId);
  const running =
    crawl && ["waiting_homepage", "running"].includes(crawl.status);
  const throttled = await enforceApiV2ScanReadThrottle({
    request: runtimeGraphQuotaRequest(request),
    requestId: crypto.randomUUID(),
    scanId,
    route: "full-site-inventory",
    profile: running ? "status" : "terminal",
    detail: (params.has("detailPage") || params.has("graphPage") || params.has("formPage") || params.has("imagePage")) ? "evidence" : "summary",
  });
  if (throttled) return throttled;
  // Internal browser session and rollout gate are required; API credentials cannot enable inventory.
  if (!(await getPublicScanStatusProjection(scanId)))
    return new Response(null, { status: 404 });
  if (params.get("view") === "scope-scores") {
    const preview = await loadFullSiteReportPreview(scanId, crawl);
    const score = preview?.score;
    if (!preview || !score?.pageScores) return new Response(null, { status: 404 });
    const onlyPage = preview.completedPages?.length === 1 ? preview.completedPages[0] : null;
    const ca = score.californiaSiteScore?.score ?? (onlyPage?.source === "homepage" ? score.pageScores[onlyPage.id]?.ca : null) ?? null;
    return NextResponse.json({ scanId, site: { eu: score.value, ca }, pages: score.pageScores },
      { headers: { "Cache-Control": "private, no-store" } });
  }
  if (params.get("view") === "overview") {
    const preview = await loadFullSiteReportPreview(scanId, crawl);
    return NextResponse.json(preview, { status: preview ? 200 : 404, headers: { "Cache-Control": "private, no-store" } });
  }
  if (params.has("imagePage")) {
    const ctx = await loadFullSiteGraphContext(scanId, params.get("imagePage")!, crawl ?? undefined);
    const bytes = ctx?.source === "discovered" && ctx.observation.attemptId === params.get("attempt")
      ? verifiedCrawlPageImage(ctx.evidence, ctx.observation) : null;
    return bytes ? new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } }) : new Response(null, { status: 404 });
  }
  if (params.has("formPage")) {
    try {
      const bytes = await loadFullSiteFormSnapshot(scanId, params.get("formPage")!, params.get("formRef") ?? "");
      return bytes ? new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Disposition": 'inline; filename="form.jpg"' } }) : new Response(null, { status: 404 });
    } catch { return new Response(null, { status: 404 }); }
  }
  if (params.get("stream") === "1" && !params.has("graphPage")) {
    if (!crawl) return new Response(null, { status: 404 });
    const gzip = (request.headers.get("accept-encoding") ?? "").split(",").some(value => {
      const [encoding, ...parameters] = value.trim().split(";");
      return encoding?.toLowerCase() === "gzip" && !parameters.some(parameter => /^\s*q=0(?:\.0*)?\s*$/i.test(parameter));
    });
    return streamFullSiteReport((onOverview, onSupporting) => loadFullSiteReport(scanId, params, false, { crawl, onOverview, onSupporting }), gzip);
  }
  const report = params.has("graphPage") ? await loadFullSiteGraph(scanId, params.get("graphPage")!) : await loadFullSiteReport(scanId, params, false, { crawl });
  return NextResponse.json(report, {
    status: report ? 200 : 404,
    headers: { "Cache-Control": "private, no-store" },
  });
}
