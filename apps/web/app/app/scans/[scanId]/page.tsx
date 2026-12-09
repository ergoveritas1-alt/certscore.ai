import { fullSiteJourneyInventory } from "../../../../components/scans/full-site-journey-inventory";
import { CrawlReportScope } from "../../../../components/scans/full-site-report-scope";
import { FullSiteSelectedPage } from "../../../../components/scans/full-site-selected-page";
import { loadCrawlPageView, loadReportRejectJourneys, loadReportScopePages } from "../../../../server/scans/full-site-page-view";
import { resolveReportReviewFocus } from "../../../../lib/scans/report-review-focus";
import { requireReportUser, reportReturnPath } from "../../../../server/scans/report-access";
import { FullSiteReportContinuity } from "../../../../components/scans/full-site-report-continuity";
import { loadFullSiteNotice } from "../../../../server/scans/full-site-notice";
import { readFullSiteOptions } from "../../../../server/scans/full-site-options";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { PendingScanStartedEvent } from "../../../../components/analytics/data-layer-events";
import { PendingScanDetailView } from "../../../../components/scans/pending-scan-detail-view";
import { ShadowScanReport } from "../../../../components/scans/report-lab/shadow-scan-report";
import { EvidenceSectionHeader } from "../../../../components/scans/evidence-section-header";
import { LocalAuditSpiderGraphs } from "../../../../components/scans/local-audit-spider-graphs";
import { loadLocalAuditRadar } from "../../../../server/scans/local-audit-radar";
import { assessInitialConsentPreferences, isKlaroLoopbackCanaryPage, localIndividualSelectionSchema } from "@certscore/contracts";
import { buildTerminalRuntimeVisitReport, buildTimelineReportWithDeferredPolicyDisclosure, buildVerifiedTimelineReportModel } from "../../../../server/scans/verified-timeline-report-model";
import { ScanProgressReportVisible } from "../../../../components/scans/scan-progress-report-visible";
import { isPlatformAdminEmail } from "../../../../server/admin/platform-admin";
import { getDashboardContext } from "../../../../server/auth";
import { withServerTiming } from "../../../../server/performance/log-server-timing";
import { loadPersistedScanReportProjection } from "../../../../server/scans/scan-report-projection";
import { historicalPrivacyNoticeReportEvidence, loadConfiguredHistoricalPrivacyNotice } from "../../../../server/scans/local-historical-privacy-notice";
import {
  getOrganizationScanStatusProjection,
  getPublicScanStatusProjection,
  isCompletedScanStatus,
  isPendingScanStatus,
} from "../../../../server/scans/scan-status-projection";
import { canUseRestrictedScanOptions } from "../../../../server/scans/restricted-scan-options";
import { getOrganizationSettings } from "../../../../server/settings/get-organization-settings";
import { canManageCompanyLogo } from "../../../../server/company/policy";

type ScanDetailPageProps = {
  params: Promise<{ scanId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function legacyScanHref(scanId: string) {
  return `/app/scanso/${encodeURIComponent(scanId)}`;
}

export default async function ScanDetailPage({ params, searchParams }: ScanDetailPageProps) {
  const reportParams = await params;
  const reportSearch = await searchParams;
  await requireReportUser(reportReturnPath(`/app/scans/${encodeURIComponent(reportParams.scanId)}`, reportSearch));
  const requestedFocus = (await searchParams)?.reviewFocus;
  const [{ scanId }, { membership, organization, user }] = await Promise.all([
    params,
    withServerTiming("app.scan_detail.context", () => getDashboardContext()),
  ]);
  const isPlatformAdmin = isPlatformAdminEmail(user.email);
  const statusProjection = await withServerTiming("app.scan_detail.status_projection", () =>
    isPlatformAdmin
      ? getPublicScanStatusProjection(scanId)
      : getOrganizationScanStatusProjection({ organizationId: organization.id, scanId })
  );
  if (!statusProjection) notFound();
  const terminalReport = buildTerminalRuntimeVisitReport(statusProjection);
  if (terminalReport) return <ShadowScanReport mode="authenticated" report={terminalReport} variant="timeline" />;
  const reportCacheScope = `${organization.id}:${user.id}:${statusProjection.reportGeneration ?? ""}`;

  const fullSiteNotice = statusProjection.fullSite && (await readFullSiteOptions()).allowed
    ? await loadFullSiteNotice(scanId, organization.id, user.id) : null;
  const waitingForReportProjection =
    isCompletedScanStatus(statusProjection.status) &&
    statusProjection.reportProjectionRequired &&
    !statusProjection.reportReady;
  if (isPendingScanStatus(statusProjection.status) || waitingForReportProjection) {
    return (
      <FullSiteReportContinuity scanId={scanId} cacheScope={reportCacheScope}>
        <PendingScanStartedEvent />
        <PendingScanDetailView
          fullSiteClassName="-mx-5 min-h-screen overflow-x-hidden bg-[#fcfcfb] text-zinc-950 lg:-mx-10"
          fullSiteNotice={fullSiteNotice}
          fullSite={(await readFullSiteOptions()).allowed ? statusProjection.fullSite : undefined}
          createdAt={statusProjection.createdAt}
          domainHostname={statusProjection.domainHostname}
          initialPreConsentPreview={statusProjection.preConsentPreview ?? null}
          pageUrl={statusProjection.pageUrl}
          pendingPostCompletionWork={waitingForReportProjection}
          profile={statusProjection.profile}
          scanId={statusProjection.id}
          startedAt={statusProjection.startedAt}
          status={waitingForReportProjection ? "processing" : statusProjection.status}
        />
      </FullSiteReportContinuity>
    );
  }

  if (!isCompletedScanStatus(statusProjection.status)) {
    redirect(legacyScanHref(scanId));
  }

  const [persistedReportProjection, organizationSettings] = await Promise.all([
    statusProjection.reportReady
      ? withServerTiming("app.scan_detail.persisted_projection", () =>
          loadPersistedScanReportProjection({
            generation: statusProjection.reportGeneration,
            organizationId: isPlatformAdmin ? null : organization.id,
            scanId,
          })
        )
      : Promise.resolve(null),
    getOrganizationSettings(organization.id),
  ]);

  if (!persistedReportProjection) {
    if (!statusProjection.reportProjectionRequired) redirect(legacyScanHref(scanId));
    return (
      <FullSiteReportContinuity scanId={scanId} cacheScope={reportCacheScope}>
        <PendingScanDetailView
          fullSiteClassName="-mx-5 min-h-screen overflow-x-hidden bg-[#fcfcfb] text-zinc-950 lg:-mx-10"
          fullSiteNotice={fullSiteNotice}
          fullSite={(await readFullSiteOptions()).allowed ? statusProjection.fullSite : undefined}
          createdAt={statusProjection.createdAt}
          domainHostname={statusProjection.domainHostname}
          initialPreConsentPreview={statusProjection.preConsentPreview ?? null}
          pageUrl={statusProjection.pageUrl}
          pendingPostCompletionWork
          profile={statusProjection.profile}
          scanId={statusProjection.id}
          startedAt={statusProjection.startedAt}
          status="processing"
        />
      </FullSiteReportContinuity>
    );
  }

  const fullSiteAllowed = (await readFullSiteOptions()).allowed;
  const scopePages = fullSiteAllowed && statusProjection.fullSite ? await loadReportScopePages(scanId) : null;
  const liveReplay = scopePages?.some(page => page.source === "operator_live_vendor_replay");
  const loopbackCanary = scopePages?.some(page => page.source === "ergoveritas_three_page_roster" && isKlaroLoopbackCanaryPage(page.url));
  const canaryNotice = process.env.NODE_ENV === "development" && (liveReplay || loopbackCanary)
    ? <p className="my-3 text-sm text-slate-600">
        {liveReplay ? "Live ErgoVeritas canary · Vendor requests simulated locally" : "Local canary · Simulated vendor traffic"}
      </p>
    : null;
  const selectedId = reportSearch?.reportPage;
  const selected = scopePages?.find(page => page.id === selectedId);
  if (selectedId && !selected) notFound();
  if (selected && selected.source !== "homepage") {
    const page = await loadCrawlPageView(scanId, selected.id);
    return <CrawlReportScope scanId={scanId} pages={scopePages!} selected={selected.id}>
      {canaryNotice}
      <FullSiteSelectedPage page={page} url={selected.url} focus={resolveReportReviewFocus(requestedFocus, statusProjection.scanFrom)} />
    </CrawlReportScope>;
  }
  let completedReport: ReturnType<typeof buildTimelineReportWithDeferredPolicyDisclosure>;
  try {
    completedReport = statusProjection.fullSite && fullSiteAllowed
      ? { report: await buildVerifiedTimelineReportModel(persistedReportProjection) }
      : buildTimelineReportWithDeferredPolicyDisclosure(persistedReportProjection);
  } catch {
    redirect(legacyScanHref(scanId));
  }
  const { report, phaseInventories } = completedReport;
  const replay = process.env.NODE_ENV === "development" && report.resultDisposition !== "no_go" &&
    resolveReportReviewFocus(requestedFocus, statusProjection.scanFrom) === "gdpr_eprivacy"
    ? await loadConfiguredHistoricalPrivacyNotice(scanId, (await headers()).get("host")).catch(() => null)
    : null;
  const reportWithLocalEvidence = replay && report.resultDisposition !== "no_go" && replay.review.scanId === report.scan.id
    ? { ...report, historicalPrivacyNotice: historicalPrivacyNoticeReportEvidence(replay.review) }
    : report;
  const startingUrl = scopePages?.find(page => page.source === "homepage")?.url;
  const rejectJourneys = startingUrl && report.resultDisposition !== "no_go" ? await loadReportRejectJourneys({
    scanId, startingUrl, startingEvidence: persistedReportProjection.runtimeArtifacts?.fullSiteCrossPageReject,
    additionalPages: selected ? undefined : scopePages ?? undefined,
  }) : undefined;
  const scopedReport = reportWithLocalEvidence.resultDisposition === "no_go" ? reportWithLocalEvidence : {
    ...reportWithLocalEvidence, rejectJourneys, fullSite: fullSiteAllowed && !selected ? reportWithLocalEvidence.fullSite : undefined,
  };
  const initialSelection = localIndividualSelectionSchema.safeParse(persistedReportProjection.runtimeArtifacts?.individualSelection).data;
  const initialPreferences = !selected && scopedReport.fullSite && startingUrl && initialSelection?.url === startingUrl
    ? initialSelection.initialPreferences : undefined;
  const initialPreferenceAssessment = initialPreferences ? assessInitialConsentPreferences(initialPreferences) : undefined;
  const auditRadar = process.env.NODE_ENV === "development" && !selected && scopedReport.resultDisposition !== "no_go"
    ? await loadLocalAuditRadar(scanId, (await headers()).get("host"), initialPreferences)
    : null;

  const content = (
    <FullSiteReportContinuity scanId={scanId} cacheScope={reportCacheScope}>
      <PendingScanStartedEvent />
      <ScanProgressReportVisible scanId={scanId} />
      {canaryNotice}
      <ShadowScanReport
        afterDetailedEvidence={auditRadar ? <LocalAuditSpiderGraphs snapshot={auditRadar} reportScanId={scanId} /> : undefined}
        individualSelectionEvidence={initialPreferenceAssessment ? <details id="individual-selection" data-evidence-no-auto-open="" className="border-b border-r border-zinc-200 p-5">
          <EvidenceSectionHeader title="Individual selection" recap="Starting page · Choices before consent" />
          <p className="mt-3 text-sm font-medium">CM-014 · No preselection · {initialPreferenceAssessment.result}</p>
          <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
            {initialPreferenceAssessment.rows.map(({ label, state }) => <div key={label} className="contents">
              <dt>{label}</dt><dd className="font-medium">{state}</dd>
            </div>)}
          </dl>
        </details> : undefined}
        canExportPdf={canManageCompanyLogo({ isPlatformAdmin, membershipRole: membership.role })}
        reviewFocus={requestedFocus}
        fullSiteNotice={fullSiteNotice}
        journeyInventory={scopedReport.resultDisposition !== "no_go" && scopedReport.fullSite && scopePages
          ? fullSiteJourneyInventory({ report: { ...scopedReport, reviewFocus: resolveReportReviewFocus(requestedFocus, statusProjection.scanFrom) }, pages: scopePages, search: reportSearch })
          : undefined}
        allowRestrictedScanOptions={canUseRestrictedScanOptions({
          membershipRole: membership.role,
          userEmail: user.email,
        })}
        defaultScanFrom={organizationSettings?.defaultScanFrom ?? "eu_ie"}
        mode="authenticated"
        report={scopedReport}
        crawlPageId={selected?.id}
        phaseInventories={phaseInventories}
        variant="timeline"
      />
    </FullSiteReportContinuity>
  );
  return scopePages ? <CrawlReportScope scanId={scanId} pages={scopePages} selected={selected?.id}>{content}</CrawlReportScope> : content;
}
