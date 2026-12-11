import { isServerScanFrom, normalizeScanFrom, formatScanFromLabel } from "@website-signal-risk-scanner/shared/scan-location";
import { privacyAuditEvidenceSchema, type ReportReviewFocus } from "@certscore/api-contracts";

export const REVIEW_FOCUS_LABELS = { gdpr_eprivacy: "GDPR/ePrivacy", ccpa_cpra: "CCPA/CPRA" } as const;
function normalizedOrigin(value: unknown) {
  // Older retained report fixtures used display codes instead of API values.
  if (value === "EU-DE") return "eu_de";
  if (value === "EU-IR" || value === "EU-IE") return "eu_ie";
  if (value === "CA" || value === "us_ca") return "california";
  if (value === "uk" || value === "eu") return normalizeScanFrom(value);
  return value;
}
export function resolveReportReviewFocus(value: unknown, scanFrom: unknown): ReportReviewFocus {
  return value === "gdpr_eprivacy" || value === "ccpa_cpra" ? value
    : normalizedOrigin(scanFrom) === "california" ? "ccpa_cpra" : "gdpr_eprivacy";
}
export function reportOriginLabel(scanFrom: unknown) {
  const origin = normalizedOrigin(scanFrom);
  return isServerScanFrom(origin) ? formatScanFromLabel(origin) : null;
}
export function reviewFocusMismatchNote(focus: ReportReviewFocus, scanFrom: unknown, local = false, startingPageOnly = false): string | null {
  if (local) {
    const origin = reportOriginLabel(scanFrom);
    return origin ? `Configured region: ${origin}. Regional egress is unverified for this capture.` : "Regional egress is unverified for this capture.";
  }
  scanFrom = normalizedOrigin(scanFrom);
  if ((focus === "ccpa_cpra" && scanFrom === "california") ||
      (focus === "gdpr_eprivacy" && (scanFrom === "eu_de" || scanFrom === "eu_ie"))) return null;
  const origin = reportOriginLabel(scanFrom) ?? "an unverified location";
  if (!startingPageOnly) return focus === "ccpa_cpra"
    ? `Scanned from ${origin}; California site behavior should be scanned from California.`
    : `Scanned from ${origin}; EU site behavior should be scanned from the EU.`;
  const testedScope = `Starting-page egress verified from ${origin}.`;
  return focus === "ccpa_cpra"
    ? `${testedScope} A California capture is needed to assess California visitor behavior.`
    : `${testedScope} An EU capture is needed to assess EU visitor behavior.`;
}
export function reviewFocusScopeNote(focus: ReportReviewFocus, scanFrom: unknown, local = false, startingPageOnly = false) {
  if (local) return `${reviewFocusMismatchNote(focus, scanFrom, local)} Both review frameworks use the same retained evidence.`;
  scanFrom = normalizedOrigin(scanFrom);
  const origin = reportOriginLabel(scanFrom) ?? "an unverified origin";
  const mismatch = (focus === "ccpa_cpra" && scanFrom !== "california") || (focus === "gdpr_eprivacy" && !["eu_de", "eu_ie"].includes(String(scanFrom)));
  return `${startingPageOnly ? "Starting-page egress verified from" : "Observed from"} ${origin}. ${mismatch ? `${focus === "ccpa_cpra" ? "California" : "EU"} visitor behavior was not tested by this scan. ` : ""}Changing review focus uses the same evidence and does not run another scan.`;
}
export function reportUrlWithFocus(value: string, focus: ReportReviewFocus) {
  const url = new URL(value, "https://certscore.ai");
  url.searchParams.set("reviewFocus", focus);
  return value.startsWith("/") ? `${url.pathname}${url.search}${url.hash}` : url.toString();
}
export function readPrivacyAuditEvidence(runtime: unknown, scanId: string) {
  const value = runtime && typeof runtime === "object" ? (runtime as Record<string, unknown>).privacyAuditEvidence : undefined;
  const parsed = privacyAuditEvidenceSchema.safeParse(value);
  return parsed.success && parsed.data.scanId === scanId ? parsed.data : null;
}
