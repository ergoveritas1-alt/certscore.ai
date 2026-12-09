import { withdrawalFinding } from "../../lib/scans/withdrawal-report";
import { projectWithdrawalInventory } from "../../lib/scans/withdrawal-inventory";
import { californiaRejectReturnMismatchFinding } from "../../lib/scans/california-cross-page-reject-policy";
import { verifiedCrawlPageImage } from "./crawl-page-image";
import { buildCrawlPageReportEvidence } from "./crawl-page-report-evidence";
import { mapChecklistRow } from "../../components/scans/report-lab/timeline-report-model";
import { CHECKLIST_GROUPS } from "../../lib/scans/report-priority-projection";
import { getReportableGdprEprivacyCoverageItems } from "../../lib/scans/gdpr-eprivacy-reportable-rows";
import { selectSiteIntegrityFinding } from "../../lib/scans/site-integrity-report";
import { projectAccessibilityAuditSummary } from "../../lib/scans/accessibility-audit-evidence";
import { projectCrawlPageAssessment } from "./crawl-page-assessment";
import { describeGpcObservedFacts } from "../../lib/scans/gpc-observed-facts";
import "server-only";
import { z } from "zod";
import { canonicalEvidenceBundleSchema, fullSiteCrossPageRejectForScan, gpcResponseAssessmentSchema, runtimeEvidenceEventSchema, scanModuleRunSchema } from "@certscore/contracts";
import { crawlDisplayUrl, type CrawlObservation } from "@website-signal-risk-scanner/shared";
import { loadVerifiedRejectJourneys, presentRejectJourney } from "./full-site-reject-evidence";
import { projectRuntimeEvidenceGraphs } from "./runtime-evidence-graph-projection";
import { projectGpcResourceInventory, projectGpcRequestLog } from "../../lib/scans/gpc-resource-inventory";
import { loadFullSiteGraphContext } from "./full-site-graph";
import { isFullSiteScoringCaptureComplete, projectFullSiteScoringEvidence } from "./full-site-score";
import { pageChoiceCounts, projectFullSiteChoiceEvidence } from "./full-site-choice-evidence";
import { addAdditionalChoiceActivity, addSiteGpcActivity, sitePageTimeline, type siteChoiceActivitySchema } from "./full-site-choice-timeline";
import { projectAdditionalPageSiteIntegrity } from "./site-integrity-projection";
import { projectAdditionalPageAccessibilityAudit } from "./accessibility-audit-projection";
import { projectExecutiveFindingsFromUnifiedPackets } from "../../lib/scans/executive-findings-projection";
import { buildSitePriorityReview, projectCrawlPostRejectPriority } from "../../lib/scans/full-site-priority-review";
import { GDPR_POST_REJECT_FINDING_ID } from "../../lib/scans/post-reject-finding-copy";
import { buildConsentTrackingOverview, buildCrawlPageGpcTile } from "../../lib/scans/consent-tracking-overview";
import { readChoicePathExecution } from "../../lib/scans/choice-path-execution";
import { projectVerifiedActionResourceInventory } from "../../lib/scans/action-resource-inventory";
import { reconcileStorageInventory } from "../../lib/scans/storage-inventory-reconciliation";
import { buildSinglePageResourceInventory } from "../../lib/scans/single-page-resource-inventory";
import { classifyCrawlInventoryResource } from "../../lib/scans/full-site-inventory-classification";
import { projectVerifiedPostAcceptForms } from "../../lib/scans/post-accept-form-projection";
import type { CollectionSurfaceTableRow } from "../../lib/scans/collection-surface-table-row";
import { withFormDestinationEvidence } from "../../lib/scans/form-destination-evidence";

import { projectCrossPageRejectInventory, projectCrossPageRejectServices } from "../../lib/scans/cross-page-reject-inventory";

export { loadReportScopePages } from "./full-site-reject-evidence";

export async function loadReportRejectJourneys(input: Parameters<typeof loadVerifiedRejectJourneys>[0]) {
  const report = await loadVerifiedRejectJourneys(input);
  if (!report) return;
  const { starting, results, missing } = report;
  return {
    results: results.map(presentRejectJourney), missing,
    servicesByScan: Object.fromEntries(results.map(journey => [journey.scanId, projectCrossPageRejectServices(journey)])),
    inventory: starting ? projectCrossPageRejectInventory(starting) : undefined,
  };
}

export async function loadCrawlPageView(scanId: string, pageId: string) {
  const ctx = await loadFullSiteGraphContext(scanId, pageId);
  if (!ctx || ctx.source === "homepage" || !isFullSiteScoringCaptureComplete(ctx) ||
    !ctx.evidence || typeof ctx.evidence !== "object" || Array.isArray(ctx.evidence)) return null;
  return projectCrawlPageView(ctx.evidence as Record<string, unknown>, ctx.observation, ctx.region);
}

const timelineInput = z.object({ moduleRun: scanModuleRunSchema, runtimeTimeline: runtimeEvidenceEventSchema.array() });
export async function projectCrawlPageView(evidence: Record<string, unknown>, visit: CrawlObservation, region: string) {
  const pageId = visit.pageJobId;
  const url = visit.finalUrl ?? visit.requestedUrl;
  const choice: Record<string, unknown> | null = projectFullSiteChoiceEvidence(evidence.pagePrivacy, visit, region);
  const rows = projectFullSiteScoringEvidence(evidence, pageId, visit.sourceHash, url, choice ?? {});
  if (!rows) return null;
  const accessibility = projectAdditionalPageAccessibilityAudit(evidence, visit, visit.parentScanId);
  const projection = projectCrawlPageAssessment({ pagePrivacy: evidence.pagePrivacy, visit, rows, choice,
    fullSiteCrossPageReject: evidence.fullSiteCrossPageReject,
    accessibilityAudit: accessibility,
    siteIntegrity: projectAdditionalPageSiteIntegrity(evidence, visit, visit.parentScanId) });
  if (!projection) return null;
  const { raw, assessment, packets, crossPageFindings, california, score } = projection;
  const executive = projectExecutiveFindingsFromUnifiedPackets(packets.filter(f => f.unifiedFindingId === "acceptance_signal_contradicts_action")).topFindings;
  const findings = buildSitePriorityReview(rows, [{id: pageId, url, homepage: true, findingIds: [...rows.map(row => row.id), ...executive.map(f => f.id)]}], executive, [...packets, ...crossPageFindings]);
  if (projection.crossPageChoiceVisit) {
    const mismatch = californiaRejectReturnMismatchFinding([projection.crossPageChoiceVisit], () => ({ id: pageId, url, homepage: false }), findings.length + 1);
    if (mismatch) findings.push(mismatch);
  }
  const withdrawal = projection.withdrawal;
  const withdrawalIssue = withdrawal && withdrawalFinding([withdrawal], findings.length + 1);
  if (withdrawalIssue) findings.push(withdrawalIssue);
  const postReject = projectCrawlPostRejectPriority(rows, choice?.postRefusalEvidenceProjection, { id: pageId, url, homepage: false });
  if (postReject && !findings.some(finding => finding.id === GDPR_POST_REJECT_FINDING_ID)) findings.push(postReject);
  const timeline = sitePageTimeline(pageId, url, choice, timelineInput.safeParse(evidence).data, packets, visit.attemptId);
  const activity: z.infer<typeof siteChoiceActivitySchema> = {accept:{measuredPages:0, partialPages:0, flaggedItems:0}, reject:{measuredPages:0, partialPages:0, flaggedItems:0}, gpc:{measuredPages:0,partialPages:0,classifiedRequests:0}};
  if (choice) {
    addAdditionalChoiceActivity(activity, pageId, choice);
    addSiteGpcActivity(activity.gpc, choice);
  }
  const coverage = choice ? pageChoiceCounts(choice) : undefined;
  const storage = rows.find(row => row.id === "pre_consent_cookies_storage")?.criticalEvidence.retainedEvidence.eligiblePreconsentCookieStorageRows;
  const matched = reconcileStorageInventory(Array.isArray(storage) ? storage : [], visit.occurrences.map(occurrence => ({occurrence}))).matched;
  const inventory = buildSinglePageResourceInventory(pageId, [], visit.occurrences.filter(row => row.kind === "request"), [],
    visit.occurrences.filter(row => ["embed","cookie","storage"].includes(row.kind)).map(occurrence => ({occurrence, evidence: matched.has(occurrence.identity) ? "Non-essential" : classifyCrawlInventoryResource(occurrence)})));
  const receipt = gpcResponseAssessmentSchema.safeParse(choice?.gpcResponseAssessment).data;
  const gpcBundle = receipt?.contractVersion === "certscore.gpc-response-assessment.v3"
    ? canonicalEvidenceBundleSchema.safeParse(raw?.gpc).data : undefined;
  const gpcResourceInventory = gpcBundle && receipt?.contractVersion === "certscore.gpc-response-assessment.v3"
    ? projectGpcResourceInventory({ scanId: visit.attemptId, pageUrl: url, projection: projectRuntimeEvidenceGraphs({
        bundle: gpcBundle, scanId: visit.attemptId, source: { verificationStatus: "verified",
          sha256: receipt.observation.sourceSha256 ?? undefined, sizeBytes: Buffer.byteLength(JSON.stringify(raw!.gpc)) },
      }) }) : null;
  const gpcRequestInventory = !gpcResourceInventory && gpcBundle && coverage?.gpcDelivered && receipt?.contractVersion === "certscore.gpc-response-assessment.v3" && receipt.observation.sourceSha256
    ? projectGpcRequestLog(gpcBundle, receipt.observation.sourceSha256) : null;
  const forms = visit.collectionSurfaces?.inventory;
  const afterAccept = coverage?.verifiedAcceptClicks ? projectVerifiedPostAcceptForms(choice?.postAcceptEvidenceProjection) : {rows:[], limited:false};
  const formRows: CollectionSurfaceTableRow[] = (forms?.forms ?? []).map(form => {
    const snapshot = visit.collectionSurfaces?.snapshots.find(item => item.formRef === form.formRef);
    return { id: form.formRef, form: { ...form, pageUrl: crawlDisplayUrl(form.pageUrl) }, capturedAt: snapshot?.capturedAt ?? visit.completedAt,
      snapshot: snapshot?.status === "available" && visit.collectionSurfaces?.sourceSizeBytes
        ? {status:"available", url: `/api/scans/${visit.parentScanId}/full-site?formPage=${pageId}&formRef=${encodeURIComponent(form.formRef)}`}
        : {status: snapshot?.status === "withheld" ? "withheld" : "unavailable"} };
  });
  const formObservations = [...formRows, ...afterAccept.rows].map(withFormDestinationEvidence);
  const report = {scan:{id:visit.attemptId}, resourceInventory:inventory, gpcResourceInventory, californiaPrivacyReview:assessment,
    collectionTableRows:formObservations, afterAcceptFormsLimited:afterAccept.limited,
    actionInventories:{
      accept:projectVerifiedActionResourceInventory({pageId,action:"accept",projection:choice?.postAcceptEvidenceProjection}),
      reject:projectVerifiedActionResourceInventory({pageId,action:"reject",projection:choice?.postRefusalEvidenceProjection}),
    }};
  function tilesFor(focus: "ccpa_cpra" | "gdpr_eprivacy") {
    return buildConsentTrackingOverview(report, focus).map(tile => {
      if (tile.id === "gpc" && coverage) return {...buildCrawlPageGpcTile(receipt),
        caption: coverage.gpcDelivered ? "GPC delivery verified" : "GPC delivery could not be verified",
        facts: receipt?.contractVersion === "certscore.gpc-response-assessment.v3"
          ? describeGpcObservedFacts(receipt.observation) : undefined};
      if ((tile.id === "accept" || tile.id === "reject") && coverage) {
        const verified = tile.id === "accept" ? coverage.verifiedAcceptClicks : coverage.verifiedRejectClicks;
        const projection = tile.id === "accept" ? choice?.postAcceptEvidenceProjection : choice?.postRefusalEvidenceProjection;
        const execution = verified && !tile.facts?.length ? readChoicePathExecution(projection, tile.id) : undefined;
        const facts = execution ? [{ label: "Choice", value: execution.consentConfirmed ? "Confirmed" : "Click recorded, choice unconfirmed" }] : tile.facts;
        const count = withdrawal?.acceptRequestCount;
        if (tile.id === "accept" && count != null) {
          return { ...tile, count, unit: "requests after Accept click", state: "recorded" as const,
            breakdown: undefined, facts, caption: `Verified click · ${count} ${count === 1 ? "request" : "requests"} after click` };
        }
        return {...tile, facts, caption: verified ? "Verified click" : "No verified click"};
      }
      if (tile.id === "forms") return {...tile, count:report.collectionTableRows.length || (forms?.coverage.status === "complete" && !afterAccept.limited ? 0 : null)};
      if (tile.id === "storage" && inventory.requestMetric?.overview) return {...tile, count:inventory.requestMetric.overview.distinctStorage};
      return tile;
    });
  }
  const tiles = {ccpa_cpra:tilesFor("ccpa_cpra"), gdpr_eprivacy:tilesFor("gdpr_eprivacy")};
  const evidenceReport = await buildCrawlPageReportEvidence(visit, raw?.baseline, choice);
  const retainedRows = getReportableGdprEprivacyCoverageItems(rows)
    .filter(row => row.evidenceRefs.length && (CHECKLIST_GROUPS.tracking.has(row.id) || CHECKLIST_GROUPS.runtime.has(row.id)))
    .map(row => mapChecklistRow(row, visit.completedAt));
  if (evidenceReport) {
    // The crawl packet can also retain observations outside the choice worker's baseline.
    const byId = new Map(retainedRows.filter(row => row.status === "Potential gap" || row.status === "Partial concern" || row.status === "Observed").map(row => [row.id, row]));
    const mergeRows = (baselineRows: typeof retainedRows, group: Set<string>) => [
      ...baselineRows.map(row => byId.get(row.id) ?? row),
      ...retainedRows.filter(row => group.has(row.id) && !baselineRows.some(prior => prior.id === row.id)),
    ];
    evidenceReport.preConsentRuntimeRows = mergeRows(evidenceReport.preConsentRuntimeRows, CHECKLIST_GROUPS.runtime);
    evidenceReport.trackingExternalRows = mergeRows(evidenceReport.trackingExternalRows, CHECKLIST_GROUPS.tracking);
    evidenceReport.siteIntegrity = selectSiteIntegrityFinding(packets) ?? evidenceReport.siteIntegrity;
    if (accessibility) {
      evidenceReport.accessibilityAudit = projectAccessibilityAuditSummary(accessibility, pageId);
      evidenceReport.accessibilityEvidence = accessibility.observation;
    }
    if (evidenceReport.accessibilityAudit?.status === "not_testable" && evidenceReport.accessibilityAudit.durationMs === 0) {
      evidenceReport.accessibilityAudit = null;
      evidenceReport.accessibilityEvidence = null;
    }
  }
  const imageHref = verifiedCrawlPageImage(evidence, visit)
    ? `/api/scans/${visit.parentScanId}/full-site?imagePage=${pageId}&attempt=${visit.attemptId}` : null;
  const fullSiteCrossPageReject = fullSiteCrossPageRejectForScan(evidence.fullSiteCrossPageReject, visit.attemptId, url);
  return {...(imageHref ? { imageHref } : {}), ...(gpcRequestInventory ? { gpcRequestInventory } : {}), evidenceReport, retainedRows, url, tiles, score, california, assessment, findings, timeline, activity, coverage, overview:inventory.requestMetric?.overview,
    inventory, gpcResourceInventory, actionInventories:report.actionInventories,
    ...(withdrawal ? { withdrawal, withdrawalInventory: projectWithdrawalInventory(withdrawal) } : {}),
    ...(projection.laterRejectReturn ? { laterRejectReturn: projection.laterRejectReturn } : {}),
    ...(projection.laterWithdrawalReturn ? { laterWithdrawalReturn: projection.laterWithdrawalReturn } : {}),
    ...(choice?.individualSelection ? { individualSelection: choice.individualSelection } : {}),
    formRows: formObservations, formsLimited:forms?.coverage.status !== "complete", afterAcceptLimited:afterAccept.limited,
    ...(fullSiteCrossPageReject ? { fullSiteCrossPageReject: presentRejectJourney(fullSiteCrossPageReject),
      crossPageRejectInventory: projectCrossPageRejectInventory(fullSiteCrossPageReject),
      crossPageRejectServices: projectCrossPageRejectServices(fullSiteCrossPageReject),
      crossPageReviewCookies: projection.crossPageReviewCookies } : {}),
    startedAt:visit.startedAt, completedAt:visit.completedAt};
}
