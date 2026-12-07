import { isLocalLaterReturnReport, loadLocalLaterReturnReport } from "../../../../../../server/scans/local-later-return-report";
import { loadFullSiteRejectAssessment } from "../../../../../../server/scans/full-site-reject-evidence";
import { projectSiteAssessment } from "../../../../../../lib/api-v2/site-assessment";
import { loadScanSiteAssessment } from "../../../../../../server/scans/site-assessment";
import { buildFullEvidencePackage } from "../../../../../../lib/api-v2/full-evidence-package";
import { buildCanonicalReportExport } from "../../../../../../server/scans/report-export";
import { buildTrackingWorkpaper, renderTrackingWorkpaperCsv } from "../../../../../../server/scans/tracking-workpaper";
import { parseReportEvidenceRequest } from "../../../../../../lib/api-v2/report-evidence-request";
import { selectReportEvidenceSection } from "../../../../../../lib/api-v2/report-evidence-selection";
import { issueReportDownloadTicket, verifyReportDownloadTicket } from "../../../../../../lib/api-v2/report-download-ticket";
import { buildReportDisplayExport } from "../../../../../../lib/api-v2/report-display-export";
import { loadFullSiteReport } from "../../../../../../server/scans/full-site-report";
import { fullSiteEvidenceExport } from "../../../../../../lib/api-v2/full-site-evidence-export";
import { loadAuthorizedReportEvidence, ReportEvidenceAccessError } from "../../../../../../lib/api-v2/report-evidence-access";
import { reportEvidencePageSchema } from "@certscore/api-contracts";
import { API_V2_SCAN_ID_PATTERN, apiV2JsonResponse, buildApiV2Error, deriveApiV2GpcResponse } from "../../../../../../lib/api-v2/scan-resource";
import { buildReportEvidencePage, ReportPageCursorError } from "../../../../../../lib/api-v2/report-evidence-page";
import { parseBearerToken, validateCertScoreBearerToken } from "../../../../../../server/integrations/api-keys";
import { enforceApiV2ScanReadThrottle } from "../../../../../../server/pulse/api-v2-read-throttle";
import { loadAnonymousPersistedScanReportProjection, loadPersistedScanReportProjection } from "../../../../../../server/scans/scan-report-projection";
import { buildVerifiedTimelineReportModel } from "../../../../../../server/scans/verified-timeline-report-model";
import { buildDetailedEvidenceExport } from "../../../../../../lib/scans/detailed-evidence-report";
import { buildApiV2PostureScores } from "../../../../../../lib/api-v2/posture-scores";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request, context: { params: Promise<{ scanId: string }> }) {
  const requestId = crypto.randomUUID();
  const route = "api-v2-report-evidence";
  const reply = (body: unknown, status: number) => apiV2JsonResponse({ body, status, requestId, route, headers: { "Cache-Control": "private, no-store" } });
  const { scanId } = await context.params;
  const query = new URL(request.url).searchParams;
  const cursor = query.get("cursor");
  const selection = parseReportEvidenceRequest(query);
  if (!selection) return reply(buildApiV2Error({ code: "invalid_url", message: "Choose one supported section or workpaper=tracking, never both. Format must be download or csv (tracking workpaper only). reviewFocus must be gdpr_eprivacy or ccpa_cpra and cannot be combined with a tracking workpaper." }), 400);
  const { tracking, csv, download, section, reviewFocus } = selection;
  if (download && cursor) return reply(buildApiV2Error({ code: "invalid_url", message: "Full downloads do not accept a page cursor." }), 400);
  if (!API_V2_SCAN_ID_PATTERN.test(scanId) || (cursor !== null && !/^v1\.[a-f0-9]{64}\.(0|[1-9]\d{0,9})$/.test(cursor))) {
    return reply(buildApiV2Error({ code: "invalid_url", message: "Invalid scan ID or cursor. Restart without a cursor." }), 400);
  }
  const ticket = query.get("downloadTicket");
  const signingSecret = process.env.CERTSCORE_OAUTH_JWT_SECRET?.trim() || process.env.JWT_SIGNING_KEY?.trim() || "";
  const ticketScope = ticket && download ? verifyReportDownloadTicket(ticket, scanId, signingSecret) : null;
  if (ticket !== null && !ticketScope) return reply(buildApiV2Error({ code: "forbidden", message: "Download link is invalid or expired. Request a fresh report evidence page through MCP." }), 403);
  try {
    const throttled = await enforceApiV2ScanReadThrottle({ request, requestId, route, scanId, costClass: "report_page" });
    if (throttled) return throttled;
    let downloadOrganizationId: string | null = null;
    let displayReport: unknown;
    let sectionSelection: ReturnType<typeof selectReportEvidenceSection>["selection"] | undefined;
    const localArchive = isLocalLaterReturnReport(scanId, request);
    if (localArchive) {
      const { token } = parseBearerToken(request);
      const access = !ticketScope && token ? await validateCertScoreBearerToken(token, ["pulse:read"]) : null;
      const organizationId = ticketScope?.organizationId ?? (access?.ok ? access.key.organizationId : null);
      if (!organizationId) return reply(buildApiV2Error({ code: "forbidden", message: "An authorized workspace credential is required." }), 403);
      const archive = await loadLocalLaterReturnReport(scanId, organizationId);
      if (!archive) return reply(buildApiV2Error({ code: "not_found", message: "This saved report is unavailable in this workspace." }), 404);
      if (tracking || (section && section !== "consent")) return reply(buildApiV2Error({ code: "invalid_url", message: "This report covers later-return consent evidence. Choose the consent section or omit the section." }), 400);
      downloadOrganizationId = organizationId;
      const report = { scan: archive.scan, reviewFocus: reviewFocus ?? "gdpr_eprivacy", siteAssessment: archive.siteAssessment };
      const selected = section ? selectReportEvidenceSection(report, section) : null;
      sectionSelection = selected?.selection;
      const projected = buildReportDisplayExport(selected?.report ?? report, { scanId });
      displayReport = { ...projected, exportContent: { ...projected.exportContent, scope: archive.scope,
        ...(selected ? { section, selection: selected.selection } : {}) } };
    } else {
      const record = ticketScope
        ? await loadPersistedScanReportProjection({ scanId, organizationId: ticketScope.organizationId })
        : await loadAuthorizedReportEvidence({
        scanId, bearer: parseBearerToken(request), validate: validateCertScoreBearerToken,
        loadOwned: async scope => {
          const owned = await loadPersistedScanReportProjection(scope);
          if (owned) downloadOrganizationId = scope.organizationId;
          return owned;
        }, loadPublic: loadAnonymousPersistedScanReportProjection,
      });
      if (!record || record.scan.status !== "completed") return reply(buildApiV2Error({ code: "not_found", message: "A completed, authorized report projection is not available. Poll scan status; export after report readiness." }), 404);
      if (tracking) {
        const report = buildCanonicalReportExport(record);
        if (!report) return reply(buildApiV2Error({ code: "not_found", message: "The canonical tracking workpaper is unavailable." }), 404);
        if (csv) return new Response(renderTrackingWorkpaperCsv(report), { headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="certscore-tracking-${scanId}.csv"`,
          "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
        } });
        displayReport = buildTrackingWorkpaper(report);
      } else {
        const { fullSite: _privateConfiguration, ...baseReport } = await buildVerifiedTimelineReportModel(record, {includeGpcInventory:!section || section === "gpc" || section === "tracking"});

        const isFullSite = record.scan.scanConfigJson?.fullSite === true && (!section || section === "forms" || section === "tracking");
        const fullSite = isFullSite ? await loadFullSiteReport(scanId, new URLSearchParams({ kind: "all" }), true) : null;
        if (isFullSite && !fullSite) return reply(buildApiV2Error({ code: "not_found", message: "Full-site evidence is unavailable; no partial export was returned." }), 404);
        if (fullSite && ["waiting_homepage", "running"].includes(fullSite.summary.state.status)) {
          return reply(buildApiV2Error({ code: "invalid_url", message: "Full-site capture is still in progress. Wait for the full-site report to finish before starting its export." }), 409);
        }
        const siteAssessment = fullSite ? projectSiteAssessment({ ...fullSite, crossPageReject: await loadFullSiteRejectAssessment(record, fullSite.pageChoices) }) : baseReport.resultDisposition !== "no_go" ? await loadScanSiteAssessment(record) : undefined;
        const historicalPrivacyNotice = process.env.NODE_ENV === "development" && (!section || section === "policy") && baseReport.resultDisposition !== "no_go"
          ? await (await import("../../../../../../server/scans/local-historical-notice-report")).localHistoricalNoticeEvidence(scanId, request.headers.get("host"))
          : undefined;
        const report = { ...baseReport, ...(reviewFocus ? { reviewFocus } : {}), ...(siteAssessment ? { siteAssessment } : {}),
          ...(historicalPrivacyNotice ? { historicalPrivacyNotice } : {}) };
        if (!section && report.resultDisposition !== "no_go") {
          displayReport = buildFullEvidencePackage(record, report, fullSite ? fullSiteEvidenceExport(scanId, fullSite) : undefined);
        } else {
          const presented = report.resultDisposition === "no_go" ? report : { ...report,
            postureScores: buildApiV2PostureScores({ score: report.score.value,
              scoreExplanation: report.scoreExplanation, californiaScore: report.californiaScore }),
            ...buildDetailedEvidenceExport(report),
            gpcResponse: deriveApiV2GpcResponse(record) };
          const exportedReport = fullSite ? { ...presented, fullSiteReport: fullSiteEvidenceExport(scanId, fullSite) } : presented;
          const selected = section ? selectReportEvidenceSection(exportedReport, section) : null;
          sectionSelection = selected?.selection;
          const projected = buildReportDisplayExport(selected?.report ?? exportedReport, { scanId });
          displayReport = selected ? { ...projected, exportContent: { ...projected.exportContent, section, selection: selected.selection } } : projected;
        }
      }
    }
    const serialized = JSON.stringify(displayReport);
    if (download) return new Response(serialized, { headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="certscore-${tracking ? "tracking" : "report"}-${scanId}.json"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    } });
    const downloadUrl = new URL(`/api/v2/scans/${scanId}/report-evidence?format=download`, localArchive ? new URL(request.url).origin : process.env.NEXT_PUBLIC_APP_URL || "https://certscore.ai");
    if (tracking) downloadUrl.searchParams.set("workpaper", "tracking");
    if (section) downloadUrl.searchParams.set("section", section);
    if (reviewFocus) downloadUrl.searchParams.set("reviewFocus", reviewFocus);
    let expiresAt: string | undefined;
    if (downloadOrganizationId) {
      const issued = issueReportDownloadTicket(scanId, downloadOrganizationId, signingSecret);
      downloadUrl.searchParams.set("downloadTicket", issued.ticket);
      expiresAt = issued.expiresAt;
    }
    const csvUrl = new URL(downloadUrl);
    csvUrl.searchParams.set("format", "csv");
    const page = buildReportEvidencePage({ scanId, report: displayReport, cursor, section, reviewFocus });
    return reply(reportEvidencePageSchema.parse({ ...page, ...(tracking ? { workpaper: "tracking" } : {}), ...(sectionSelection ? { selection: sectionSelection } : {}), download: {
      url: downloadUrl.toString(),
      ...(tracking ? { csvUrl: csvUrl.toString() } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      mediaType: "application/json", bytes: Buffer.byteLength(serialized, "utf8"),
      authentication: expiresAt ? "short_lived_report_link" : "public",
      instructions: (localArchive ? "One HTTP download returns the saved later-return evidence. " : tracking ? "One HTTP download returns the starting-page tracking workpaper JSON; csvUrl downloads its inventory CSV. " : section ? `One HTTP download returns the selected ${section} report sections and shared context; unselected sections are excluded. Preserve section=${section} with every cursor. ` : (displayReport as Record<string, any>)?.exportContent?.version === "certscore.full-evidence.v2" ? "One HTTP download returns the versioned full customer evidence package: standard SDK evidence plus both regulatory report evidence views. Source caps and unavailable observations remain explicit. " : "One HTTP download returns the limited no-go report projection. This is not a full evidence superset. ") + " Open the returned URL directly with your HTTP/file download tool; do not attach or request OAuth credentials. Private-report links carry a report-only capability valid for five minutes; treat them as confidential and do not publish or log them. On expiry, call this MCP tool for a fresh link. If your host blocks file downloads, continue with this MCP tool and nextCursor. Resolve reportContentRef pointers within the downloaded document. Snapshot images remain separate links.",
    } }), 200);
  } catch (error) {
    if (error instanceof ReportEvidenceAccessError) return reply(buildApiV2Error({ code: "forbidden", message: error.message }), 403);
    if (error instanceof ReportPageCursorError) return reply(buildApiV2Error({ code: "invalid_url", message: error.message }), 409);
    console.error("[api-v2-report-evidence] request failed", { requestId, error });
    return reply(buildApiV2Error({ code: "internal_error", message: "Report evidence is temporarily unavailable. Try again later." }), 500);
  }
}
