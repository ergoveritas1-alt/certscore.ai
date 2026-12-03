import { reportDocumentFormatSchema, reportReviewFocusSchema } from "@certscore/api-contracts";
import { queryOne } from "@website-signal-risk-scanner/db";
import { issueReportDocumentTicket, verifyReportDocumentTicket } from "../../../../../../lib/api-v2/report-document-ticket";
import { API_V2_SCAN_ID_PATTERN, apiV2JsonResponse, buildApiV2Error } from "../../../../../../lib/api-v2/scan-resource";
import { resolveReportReviewFocus } from "../../../../../../lib/scans/report-review-focus";
import { isAdvancedCompanyRole } from "../../../../../../server/company/policy";
import { parseBearerToken, validateCertScoreBearerToken } from "../../../../../../server/integrations/api-keys";
import { enforceApiV2ScanReadThrottle } from "../../../../../../server/pulse/api-v2-read-throttle";
import { loadFullSiteExport } from "../../../../../../server/scans/full-site-report";
import { loadGpcResourceInventory } from "../../../../../../server/scans/gpc-resource-inventory";
import { buildCanonicalReportExport } from "../../../../../../server/scans/report-export";
import { renderCanonicalReportDocx, REPORT_DOCX_CONTENT_TYPE } from "../../../../../../server/scans/report-export-docx";
import { loadReportBrandLogo, loadReportCoverEvidence } from "../../../../../../server/scans/report-document-assets";
import { normalizeReportHeaderTheme } from "../../../../../../lib/report-header-theme";
import { renderCanonicalReportPdf } from "../../../../../../server/scans/report-export-pdf";
import { UnsafeReportPdfContentError } from "../../../../../../server/scans/report-pdf-public-safety";
import { pdfTimeZone } from "../../../../../../server/scans/report-pdf-time";
import { loadPersistedScanReportProjection } from "../../../../../../server/scans/scan-report-projection";
import { getOrganizationScanStatusProjection } from "../../../../../../server/scans/scan-status-projection";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const attachmentHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(request: Request, context: { params: Promise<{ scanId: string }> }) {
  const requestId = crypto.randomUUID();
  const route = "api-v2-report-document";
  const fail = (status: number, code: Parameters<typeof buildApiV2Error>[0]["code"], message: string) =>
    apiV2JsonResponse({ body: buildApiV2Error({ code, message }), status, requestId, route, headers: attachmentHeaders });
  const { scanId } = await context.params;
  if (!API_V2_SCAN_ID_PATTERN.test(scanId)) return fail(400, "invalid_url", "Invalid scan ID.");

  const query = new URL(request.url).searchParams;
  const ticket = query.get("downloadTicket");
  const signingSecret = process.env.CERTSCORE_OAUTH_JWT_SECRET?.trim() || process.env.JWT_SIGNING_KEY?.trim() || "";
  const signed = ticket !== null ? verifyReportDocumentTicket(ticket, scanId, signingSecret) : null;
  if (ticket !== null && (!signed || [...query].length !== 1)) return fail(403, "forbidden", "Invalid or expired document link.");

  const format = reportDocumentFormatSchema.safeParse(signed?.format ?? query.get("format"));
  const focus = reportReviewFocusSchema.safeParse(signed?.reviewFocus ?? query.get("reviewFocus") ?? undefined);
  const timeZone = pdfTimeZone(signed?.timeZone ?? query.get("timeZone"));
  const link = !signed && query.get("delivery") === "link";
  if (!format.success || (query.has("reviewFocus") && !focus.success) || !timeZone ||
      (!signed && [...query].some(([name]) => !["format", "reviewFocus", "timeZone", "delivery"].includes(name) || query.getAll(name).length !== 1)) ||
      (query.has("delivery") && !link)) return fail(400, "invalid_url", "Choose PDF or DOCX and a supported report view and time zone.");

  try {
    const throttled = await enforceApiV2ScanReadThrottle({ request, requestId, route, scanId, costClass: "report_page" });
    if (throttled) return throttled;
    let organizationId = signed?.organizationId;
    let userId = signed?.userId;
    if (!signed) {
      const { token } = parseBearerToken(request);
      const access = token ? await validateCertScoreBearerToken(token, ["pulse:read"]) : null;
      if (!access?.ok) return fail(403, "forbidden", "An authorized workspace credential is required.");
      organizationId = access.key.organizationId ?? undefined;
      userId = access.key.ownerUserId ?? undefined;
    }
    if (!organizationId || !userId) return fail(403, "forbidden", "A workspace member credential is required.");
    // Always revalidate current membership, including when redeeming a delegated link.
    const membership = await queryOne<{ role: string }>(
      "select role from organization_members where organization_id = $1 and user_id = $2",
      [organizationId, userId],
    );
    if (!isAdvancedCompanyRole(membership?.role)) return fail(403, "forbidden", "Advanced workspace access is required for document downloads.");

    const status = await getOrganizationScanStatusProjection({ scanId, organizationId });
    if (!status?.reportReady) return fail(404, "not_found", "A completed report is unavailable in this workspace.");
    const record = await loadPersistedScanReportProjection({ bypassCache: true, scanId, organizationId, generation: status.reportGeneration });
    if (!record || record.scan.status !== "completed") return fail(404, "not_found", "A completed report is unavailable in this workspace.");
    const fullSite = record.scan.scanConfigJson?.fullSite === true ? await loadFullSiteExport(scanId) : undefined;
    if (record.scan.scanConfigJson?.fullSite === true && (!fullSite || ["waiting_homepage", "running"].includes(fullSite.summary.state.status))) {
      return fail(409, "invalid_url", "The full-site report is still being prepared.");
    }
    const generation = record.snapshot?.report_projection_payload_sha256;
    if (typeof generation !== "string" || !/^[a-f0-9]{64}$/.test(generation)) return fail(409, "invalid_url", "The retained report generation is unavailable.");
    if (signed && signed.generation !== generation) return fail(409, "invalid_url", "The report changed. Request a fresh document link.");
    const reviewFocus = focus.success ? focus.data : resolveReportReviewFocus(undefined, record.scan.scanFromValue);
    if (link) {
      const issued = issueReportDocumentTicket({ scanId, organizationId, userId, format: format.data, reviewFocus, timeZone, generation }, signingSecret);
      const url = new URL(`/api/v2/scans/${scanId}/report-document`, process.env.NEXT_PUBLIC_APP_URL || "https://certscore.ai");
      url.searchParams.set("downloadTicket", issued.ticket);
      return apiV2JsonResponse({ body: { scanId, format: format.data, reviewFocus, url: url.href, expiresAt: issued.expiresAt }, status: 200, requestId, route, headers: attachmentHeaders });
    }
    const retainedPolicy = process.env.NODE_ENV === "development"
      ? await (await import("../../../../../../server/scans/local-historical-notice-report")).localHistoricalNoticeDocumentSection(record, request.headers.get("host"), reviewFocus)
      : undefined;
    const report = buildCanonicalReportExport(record, fullSite, reviewFocus,
      reviewFocus === "ccpa_cpra" ? await loadGpcResourceInventory(record) : undefined, retainedPolicy);
    if (!report) return fail(409, "invalid_url", "The canonical report is unavailable.");
    const options = { appUrl: process.env.NEXT_PUBLIC_APP_URL, timeZone };
    const pdf = format.data === "pdf";
    const [brandLogo, visualEvidence] = pdf
      ? await Promise.all([loadReportBrandLogo(normalizeReportHeaderTheme(undefined)), loadReportCoverEvidence(record.runtimeArtifacts)])
      : [null, null];
    const bytes = pdf ? renderCanonicalReportPdf(report, { ...options, brandLogo, visualEvidence }) : await renderCanonicalReportDocx(report, options);
    const host = (report.scan.domainHostname ?? "scan-report").replace(/[^a-z0-9.-]+/gi, "-").slice(0, 80);
    return new Response(new Uint8Array(bytes), { headers: {
      ...attachmentHeaders, "X-Request-Id": requestId,
      "Content-Type": pdf ? "application/pdf" : REPORT_DOCX_CONTENT_TYPE,
      "Content-Disposition": `attachment; filename="certscore-${host}-${reviewFocus}.${format.data}"`,
    } });
  } catch (error) {
    if (error instanceof UnsafeReportPdfContentError) return fail(422, "invalid_url", "This report cannot be exported as a document.");
    console.error("[api-v2-report-document] request failed", { requestId, reason: error instanceof Error ? error.name : "unknown" });
    return fail(500, "internal_error", "The report document is temporarily unavailable.");
  }
}
