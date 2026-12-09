import React from "react";
import { summarizeWithdrawalPages } from "../../lib/scans/withdrawal-report";
import type { ReportReviewFocus } from "@certscore/api-contracts";
import type { projectCrawlPageView } from "../../server/scans/full-site-page-view";
import { RegulatoryReviewFocus } from "./report-posture-tabs";
import { FullSiteExecutiveSummary } from "./full-site-executive-summary";
import { ConsentTrackingSummary } from "./consent-tracking-summary";
import { scopeReportPresentation } from "../../lib/scans/report-framework-scope";
import { projectAdTechRequestDetails } from "../../lib/scans/adtech-request-details";
import { DiscoveredPageEvidenceScope } from "./evidence-jump-link";
import { ShareReportActions } from "./share-report-actions";
import { ReportScopeSelect } from "./full-site-report-scope";
import { ReportPhaseEvidence } from "./report-phase-evidence";
import { ReportInventoryNavigation } from "./report-inventory-navigation";
import { SitePriorityReview } from "./site-priority-review";
import { FormDestinationEvidence } from "./form-destination-evidence";
import { CollectionSurfacesTable } from "./collection-surfaces-table";

export function FullSiteSelectedPage({ page, url, focus }: {
  page: Awaited<ReturnType<typeof projectCrawlPageView>>; url: string; focus: ReportReviewFocus;
}) {
  if (!page) return <section id="report-overview" className="my-4 rounded-xl border bg-white p-5">
    <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold">Executive overview</h2><ReportScopeSelect /></div>
    <p className="mt-3 text-sm">Page evidence unavailable for {url}.</p></section>;
  const report = page.evidenceReport ? scopeReportPresentation({ ...page.evidenceReport, reviewFocus: focus,
    californiaScore: page.california, californiaPrivacyReview: page.assessment, gpcResourceInventory: page.gpcResourceInventory,
    resourceInventory: page.inventory, actionInventories: page.actionInventories,
    adTechDetails: projectAdTechRequestDetails(page.evidenceReport, focus) }) : null;
  const identity = {scanId:page.assessment?.scanId ?? page.timeline.pageId, documentUrl:page.url, sourceHash:page.assessment?.sourceHash};
  const rejectJourneys = page.fullSiteCrossPageReject ? { results: [page.fullSiteCrossPageReject], missing: 0,
    servicesByScan: { [page.fullSiteCrossPageReject.scanId]: page.crossPageRejectServices ?? [] },
    inventory: page.crossPageRejectInventory, reviewCookies: page.crossPageReviewCookies } : undefined;
  return <DiscoveredPageEvidenceScope><ReportInventoryNavigation><main className="mx-auto max-w-[1500px] px-4 py-4 text-zinc-900 sm:px-6">
    <div className="flex flex-wrap items-center gap-2">
      {page.imageHref && <ShareReportActions key={page.imageHref} domainLabel={page.url} scanId={page.timeline.pageId}
        visualEvidenceHref={page.imageHref} visualEvidenceOnly />}
      <RegulatoryReviewFocus focus={focus} scores={{gdpr_eprivacy:page.score, ccpa_cpra:page.california.score}} />
    </div>
    <h1 className="mt-4 text-2xl font-semibold">{new URL(page.url).hostname}</h1>
    <p className="break-all font-mono text-sm text-slate-600">{page.url}</p>
    <FullSiteExecutiveSummary reviewFocus={focus} pending={false} scannedPages={1}
      score={{value:page.score, scoredPages:1, priorityReview:page.findings}} californiaScore={page.california} reportIdentity={identity}
      inventorySummary={<ConsentTrackingSummary crawl requestDetails={report?.adTechDetails} tiles={page.tiles[focus]}
        rejectJourneys={rejectJourneys} withdrawal={page.withdrawal ? summarizeWithdrawalPages([page.withdrawal]) : undefined}
        laterWithdrawalReturns={page.laterWithdrawalReturn ? [page.laterWithdrawalReturn] : undefined}
        laterRejectReturns={page.laterRejectReturn ? [page.laterRejectReturn] : undefined} />} />
    <SitePriorityReview carousel reviewFocus={focus} reportIdentity={identity} californiaAssessment={page.assessment}
      scannedPages={1} pending={false} sitewideAvailable findings={page.findings} />
    <ReportPhaseEvidence retainedPage report={{scan:{id:page.timeline.pageId,url:page.url}, reviewFocus:focus, timeline:page.timeline.events,
      actionTimelines:{accept:page.timeline.accept,reject:page.timeline.reject}, gpcTimeline:focus === "ccpa_cpra" ? page.timeline.gpc : null,
      rejectJourneys, withdrawal: page.withdrawal, withdrawalInventory: page.withdrawalInventory,
      resourceInventory:page.inventory, gpcResourceInventory:page.gpcResourceInventory ?? page.gpcRequestInventory, actionInventories:page.actionInventories, collectionTableRows:page.formRows, afterAcceptFormsLimited:page.afterAcceptLimited}} />
    <CollectionSurfacesTable rows={page.formRows} limitedPages={Number(page.formsLimited)} afterAcceptLimited={page.afterAcceptLimited} />
    {report && <FormDestinationEvidence projection={report.formDestinations} warning={report.formDestinationWarning} />}
  </main></ReportInventoryNavigation></DiscoveredPageEvidenceScope>;
}
