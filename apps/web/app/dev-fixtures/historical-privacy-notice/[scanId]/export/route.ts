import { buildDetailedEvidenceExport } from "../../../../../lib/scans/detailed-evidence-report";
import { buildFullEvidencePackage } from "../../../../../lib/api-v2/full-evidence-package";
import { buildReportDisplayExport } from "../../../../../lib/api-v2/report-display-export";
import { buildReportEvidencePage, ReportPageCursorError } from "../../../../../lib/api-v2/report-evidence-page";
import { selectReportEvidenceSection } from "../../../../../lib/api-v2/report-evidence-selection";
import { loadLocalHistoricalPrivacyNoticePreview } from "../../../../../server/scans/local-historical-notice-preview";
import { buildCanonicalReportExport } from "../../../../../server/scans/report-export";
import { renderCanonicalReportDocx, REPORT_DOCX_CONTENT_TYPE } from "../../../../../server/scans/report-export-docx";
import { renderCanonicalReportPdf } from "../../../../../server/scans/report-export-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reviewFocus = "gdpr_eprivacy";

export async function GET(request: Request, context: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await context.params;
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "page";
  const requestedSection = url.searchParams.get("section");
  const section = requestedSection === "policy" ? "policy" : undefined;
  const cursor = url.searchParams.get("cursor");
  const preview = await loadLocalHistoricalPrivacyNoticePreview(scanId, request.headers.get("host"));
  if (!preview || preview.report.resultDisposition === "no_go") return new Response(null, { status: 404, headers });
  if ((requestedSection && !section) || !["page", "download", "pdf", "docx"].includes(format) ||
      (cursor && format !== "page") || (url.searchParams.has("reviewFocus") && url.searchParams.get("reviewFocus") !== reviewFocus))
    return new Response(null, { status: 400, headers });
  const report = { ...preview.report, reviewFocus } as const;
  const detailed = buildDetailedEvidenceExport(report);
  const attachment = (extension: string, contentType: string) => ({
    ...headers, "Content-Type": contentType, "Content-Disposition": `attachment; filename="certscore-local-${scanId}.${extension}"`,
  });
  if (format === "pdf" || format === "docx") {
    const policy = detailed.detailedEvidence.sections.find(item => item.id === "policy");
    const canonical = buildCanonicalReportExport(preview.record, undefined, reviewFocus, undefined, policy);
    if (!canonical) return new Response(null, { status: 404, headers });
    const options = { appUrl: url.origin, timeZone: "UTC" };
    const bytes = format === "pdf" ? renderCanonicalReportPdf(canonical, options) : await renderCanonicalReportDocx(canonical, options);
    return new Response(new Uint8Array(bytes), { headers: attachment(format, format === "pdf" ? "application/pdf" : REPORT_DOCX_CONTENT_TYPE) });
  }
  const selected = section ? selectReportEvidenceSection({ ...report, ...detailed }, section) : null;
  const payload = selected ? buildReportDisplayExport(selected.report, { scanId }) : buildFullEvidencePackage(preview.record, report);
  const json = JSON.stringify(payload);
  if (format === "download") return new Response(json, { headers: attachment("json", "application/json; charset=utf-8") });
  url.searchParams.delete("cursor");
  url.searchParams.set("format", "download");
  try {
    const page = buildReportEvidencePage({ scanId, report: payload, cursor, section, reviewFocus });
    return Response.json({ ...page, reportUrl: new URL(report.scan.reportUrl ?? url.pathname, url.origin).href, download: {
      url: url.href, mediaType: "application/json", bytes: Buffer.byteLength(json), authentication: "public",
      instructions: "Download the configured local replay. Resolve reportContentRef pointers inside the document.",
    } }, { headers });
  } catch (error) {
    if (error instanceof ReportPageCursorError) return new Response(null, { status: 409, headers });
    throw error;
  }
}
