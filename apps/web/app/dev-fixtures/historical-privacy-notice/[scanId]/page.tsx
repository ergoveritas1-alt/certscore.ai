import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ShadowScanReport } from "../../../../components/scans/report-lab/shadow-scan-report";
import { loadLocalHistoricalPrivacyNoticePreview } from "../../../../server/scans/local-historical-notice-preview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Local historical privacy notice review", robots: { index: false, follow: false } };

export default async function HistoricalPrivacyNoticePreview({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  const retained = await loadLocalHistoricalPrivacyNoticePreview(scanId, (await headers()).get("host"));
  if (!retained) notFound();
  return <ShadowScanReport report={retained.report} reviewFocus="gdpr_eprivacy" variant="timeline" />;
}
