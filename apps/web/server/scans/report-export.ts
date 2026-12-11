import { CALIFORNIA_OPT_OUT_ACTIVITY_ID } from "@certscore/contracts";
import { withoutSaleSharingOptOutVisit } from "../../lib/scans/report-framework-scope";
import { getVerifiedScanLocation } from "../../lib/scans/scan-from";
import { reportScanExecution } from "../../lib/scans/report-scan-execution";
import { startingPageCrossPageRejectCaliforniaVisits } from "./cross-page-reject-california";
import { projectReportPriorityFindings } from "../../lib/scans/report-priority-projection";
import { retainedConsentAssessment } from "../../lib/scans/after-action-report-eligibility";
import { projectRetainedAdTechRequestDetails } from "../../lib/scans/adtech-request-details";
import { projectActionResourceInventory } from "../../lib/scans/action-resource-inventory";
import {buildReportVisualReferences} from './report-visual-references';
import {siteMetadataProjectionSchema,describeSiteTechnology} from '@certscore/contracts';
import { redactGpcProducerBindings } from "../../lib/scans/gpc-public-evidence";
import { buildTimelineReportModel } from "../../components/scans/report-lab/timeline-report-model";
import { buildDetailedEvidenceExport } from "../../lib/scans/detailed-evidence-report";
import { buildReportAppendixEvidence } from "./report-export-evidence";
import { deriveCanonicalOverallScoreForReport } from "./canonical-overall-score";
import { projectScanReportNoGo, resolveScanReportScore } from "../../lib/scans/scan-report-disposition";
import { californiaAssessmentPresentation } from "../../lib/scans/california-assessment-presentation";
import { readStartingPageWithdrawal, summarizeWithdrawalPages } from "../../lib/scans/withdrawal-report";
import { projectSiteAssessment } from "../../lib/api-v2/site-assessment";
import type { FullSiteReportExport } from "./full-site-report";
import { readAccessibilityAudit, projectAccessibilityAuditSummary } from "../../lib/scans/accessibility-audit-evidence";
import { deriveApiV2GpcResponse, deriveApiV2PostAcceptObservation, deriveApiV2PostRefusalObservation } from "../../lib/api-v2/scan-resource";
import { readPrivacyAuditEvidence, resolveReportReviewFocus, reviewFocusScopeNote, REVIEW_FOCUS_LABELS } from "../../lib/scans/report-review-focus";
import {
  consentControlAssessmentSchema,
  SITE_INTEGRITY_FINDING_ID,
  readCaliforniaPrivacyReviewFromConsent,
  type CollectionSurfaceAssessment,
} from "@certscore/contracts";
import {
  classifyInventoryEvidence,
  deriveRuntimeInventoryPresentationState,
} from "../../lib/scans/runtime-inventory-projection";
import type { ScanDetailResponse } from "./get-scan-by-id";
import { getPersistedCanonicalReportProjection } from "./persisted-canonical-report-projection";
import { isGdprTransparencyReportRowId } from "../../lib/scans/gdpr-transparency-report-contract";
import { selectSiteIntegrityFinding } from "../../lib/scans/site-integrity-report";
import { deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { projectReportFormInventory, type ReportFormInventory } from "../../lib/scans/report-form-inventory";

import { projectReportRuntimeInventory } from "../../lib/scans/report-runtime-inventory";

export const CANONICAL_REPORT_EXPORT_VERSION = "canonical-report-export-v8" as const;
const MAX_APPENDIX_INVENTORY_ROWS = 500;
const MAX_APPENDIX_ARRAY_ITEMS = 50;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function consentAssessment(scanRecord: ScanDetailResponse) {
  const runtime = record(scanRecord.runtimeArtifacts);
  const hybrid = record(runtime?.hybridRuntimeEvidence ?? runtime?.hybrid_runtime_evidence);
  for (const candidate of [
    runtime?.consentControlAssessment,
    runtime?.consent_control_assessment,
    hybrid?.consentControlAssessment,
    hybrid?.consent_control_assessment,
  ]) {
    const parsed = consentControlAssessmentSchema.safeParse(candidate);
    if (parsed.success && parsed.data.scan.scanId === scanRecord.scan.id) return parsed.data;
  }
  return null;
}

function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function joinCounts(values: Array<{ count: number; label: string }>) {
  const retained = values.filter((value) => value.count > 0)
    .map((value) => countLabel(value.count, value.label));
  if (retained.length === 0) return "no observed gaps or review signals";
  if (retained.length === 1) return retained[0]!;
  return `${retained.slice(0, -1).join(", ")}, and ${retained.at(-1)}`;
}

function findingName(finding: Record<string, unknown>) {
  const presentation = record(finding.presentation);
  for (const value of [presentation?.findingName, finding.title, finding.unifiedFindingId]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "retained finding";
}

function buildExecutiveSummary(input: {
  assessment: ReturnType<typeof consentAssessment>;
  checklistPresentation: NonNullable<ReturnType<typeof getPersistedCanonicalReportProjection>>["checklistPresentation"];
  findings: Array<Record<string, unknown>>;
}) {
  const counts = input.checklistPresentation?.summaryCounts;
  const gapCount = counts?.gap_observed ?? 0;
  const potentialConcernCount = counts?.potential_concern ?? 0;
  const reviewSignalCount = counts?.review_signal ?? 0;
  const technicalLimitationCount = counts?.technical_limitation ?? 0;
  const highPriorityFindings = input.findings.filter((finding) =>
    finding.severity === "high" || finding.severity === "critical"
  );
  const posture = !counts
    ? "evidence limited"
    : highPriorityFindings.length > 0 || gapCount > 0
      ? "elevated review priority"
      : potentialConcernCount > 0 || reviewSignalCount > 0
        ? "targeted review priority"
        : "routine monitoring priority";
  const inScopeCount = input.checklistPresentation?.rows.length ?? 0;
  const reviewCounts = joinCounts([
    { count: gapCount, label: "observed gap" },
    { count: potentialConcernCount, label: "additional potential concern" },
    { count: reviewSignalCount, label: "review signal" },
  ]);
  const sentenceOne = inScopeCount > 0
    ? `The retained evidence indicates ${posture}, with ${reviewCounts} across ${inScopeCount} in-scope GDPR/ePrivacy checklist rows.`
    : `The retained evidence indicates ${posture}; a complete GDPR/ePrivacy checklist presentation was not available for this scan.`;
  const leadFinding = highPriorityFindings[0] ?? input.findings[0];
  const coverageText = input.checklistPresentation?.reviewSummary.coverageText;
  const assessmentText = input.assessment
    ? `first-layer consent-control coverage was ${input.assessment.coverage.status}`
    : "a canonical first-layer consent-control assessment was not retained";
  const sentenceTwo = [
    leadFinding ? `The highest-priority retained finding was ${findingName(leadFinding).toLowerCase()}` : "No unified finding was retained",
    coverageText?.replace(/\.$/, ""),
    assessmentText,
  ].filter(Boolean).join("; ") + ".";
  const sentenceThree = "This is a technical risk-signal summary for review prioritization, not a determination of legal compliance or legal advice.";
  return {
    posture,
    sentences: [sentenceOne, sentenceTwo, sentenceThree],
    counts: {
      gapObserved: gapCount,
      potentialConcern: potentialConcernCount,
      reviewSignal: reviewSignalCount,
      technicalLimitation: technicalLimitationCount,
      highPriorityFindings: highPriorityFindings.length,
      inScopeChecklistRows: inScopeCount,
    },
  };
}

function buildRuntimeAppendix(scanRecord: ScanDetailResponse, normalizedConcerns: Array<Record<string, unknown>>) {
  let runtime: ReturnType<typeof projectReportRuntimeInventory>;
  try {
    runtime = projectReportRuntimeInventory({
      ...scanRecord,
      trackerVendors: Array.isArray(scanRecord.trackerVendors) ? scanRecord.trackerVendors : [],
    });
  } catch {
    return {
      title: "Appendix: Detailed cookie and tracker inventory",
      scopeNote: "Each retained cookie or tracker observation is listed separately. Missing activity means not observed within the bounded scan scope; it does not prove that the activity is absent from every page, session, geography, or consent state.",
      presentationStatus: "insufficient_evidence" as const,
      presentationMessage: "Cookie and tracker inventory was unavailable because the retained runtime projection could not be verified.",
      summary: {
        totalRows: 0,
        includedRows: 0,
        omittedRows: 0,
        cookieRows: 0,
        trackerRows: 0,
        groupedEntities: 0,
        requestEvidenceRows: 0,
        dataFlowRows: 0,
      },
      rows: [],
    };
  }
  const { projection, resources, inventorySummary } = runtime;
  const requestRows = resources.resources.filter(row => row.kind === "request");
  const requestMetric = resources.requestMetric;
  const runtimeCoverageLimited = normalizedConcerns.some((concern) => {
    const evidenceBundle = record(concern.evidenceBundle);
    const rawEvidence = record(evidenceBundle?.rawEvidence);
    return concern.originType === "runtime_artifact" &&
      typeof concern.originKey === "string" &&
      concern.originKey.startsWith("scan_quality.runtime_coverage.") &&
      rawEvidence?.runtimeCoverageStatus !== "usable";
  });
  const presentation = deriveRuntimeInventoryPresentationState({
    groupedRowCount: projection.groupedRows.length,
    runtimeCoverageLimited,
    scanCompleted: scanRecord.scan.status === "completed",
  });
  const retainedRows = projection.ungroupedRows.slice(0, MAX_APPENDIX_INVENTORY_ROWS);
  return {
    title: "Appendix: Detailed cookie and tracker inventory",
    scopeNote: "Each retained cookie or tracker observation is listed separately. Missing activity means not observed within the bounded scan scope; it does not prove that the activity is absent from every page, session, geography, or consent state.",
    presentationStatus: presentation.status,
    presentationMessage: presentation.message,
    summary: {
      inventoryMetrics: inventorySummary,
      totalRows: projection.ungroupedRows.length,
      includedRows: retainedRows.length,
      omittedRows: Math.max(0, projection.ungroupedRows.length - retainedRows.length),
      storageRows: projection.storageRows.length,
      cookieRows: projection.ungroupedRows.filter((row) => row.type === "cookie").length,
      trackerRows: projection.ungroupedRows.filter((row) => row.type === "tracker").length,
      groupedEntities: projection.groupedRows.length,
      requestEvidenceRows: projection.requestRows.length,
      dataFlowRows: projection.dataFlows.length,
    },
    requestInventory: {
      scope: "starting_page_before_choice" as const,
      status: requestMetric ? "retained" as const : "unavailable" as const,
      metric: requestMetric ?? null,
      totalResources: requestMetric ? requestRows.length : null,
      distinctHosts: requestMetric ? new Set(requestRows.map(row => row.occurrence.domain)).size : null,
      servicePurposes: [...new Set(resources.services.flatMap(service => service.purposes))].map(purpose => ({ label: purpose, value: resources.services.filter(service => service.context.identity && service.purposes.includes(purpose)).length })),
      omittedResources: Math.max(0, requestRows.length - MAX_APPENDIX_INVENTORY_ROWS),
      rows: requestRows.slice(0, MAX_APPENDIX_INVENTORY_ROWS).map(row => ({
        resource: row.name, vendor: row.occurrence.vendor, domain: row.occurrence.domain,
        method: typeof row.occurrence.details?.method === "string" ? row.occurrence.details.method : null,
        classification: row.inventoryEvidence, eventCount: row.eventCount, firstSeenMs: row.occurrence.firstSeenMs,
        evidenceRefs: row.occurrence.evidenceRefs,
      })),
    },
    rows: retainedRows.map((row, index) => ({
      rowNumber: index + 1,
      type: row.type,
      vendor: row.vendor,
      products: row.rawProducts.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
      evidenceRefs: [...new Set([...(row.storageDetails?.evidenceRefs ?? []), ...row.cookieDetails.flatMap(cookie => cookie.evidenceRefs ?? [])])].slice(0, MAX_APPENDIX_ARRAY_ITEMS),
      purpose: row.purposes.length > 0 ? row.purposes : [row.purpose],
      evidenceClassification: classifyInventoryEvidence(row),
      firstSeenMs: row.firstSeenMs,
      preConsent: row.preConsent,
      storageDetails: row.storageDetails,
      resourceNames: row.type === "cookie" ? row.cookieNames : row.rawProducts,
      cookieNames: row.cookieNames.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
      domains: row.domains.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
      confidence: row.confidence,
      relationship: {
        party: row.party,
        site: row.siteRelationship,
        entity: row.entityRelationship,
      },
      category: row.macroCategory,
      priority: row.priority,
      observedRecordCount: row.observedRecordCount,
      requestCount: row.requestCount,
      setByThirdPartyScript: row.setByThirdPartyScript,
      timingEvidence: row.timingEvidence ?? null,
      attributionSignatures: row.attributionSignatures.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
      regulatoryRelevance: row.regulatoryRelevance.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
      requestDetails: (row.requestDetails ?? []).map((request) => ({
        ...(request.resourceRole ? { resourceRole: request.resourceRole } : {}),
        method: request.method,
        hostname: request.hostname,
        path: request.path,
        vendor: request.vendor,
        responseObserved: request.responseObserved,
        responseStorageAttempted: request.responseStorageAttempted,
        cookieNamesSent: request.cookieNamesSent.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
        responseCookieNamesSet: request.responseCookieNamesSet.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
        identifierParameterNames: request.identifierParameterNames.slice(0, MAX_APPENDIX_ARRAY_ITEMS),
        essentiality: request.essentiality,
      })),
      dataFlows: row.dataFlows.map((flow) => ({
        endpoint: flow.endpoint,
        idSync: flow.idSync,
        controllingEntity: flow.controllingEntity,
        networkDestination: flow.networkDestination,
        transferMechanism: flow.transferMechanism,
      })),
      cookieDetails: row.cookieDetails.map((cookie) => ({
        cookieName: cookie.cookieName,
        category: cookie.category,
        description: cookie.description ?? null,
        domain: cookie.domain,
        path: cookie.cookiePath ?? null,
        expiresAt: cookie.expiresAt ?? null,
        lifespanSeconds: cookie.lifespanSeconds ?? null,
        lifespanSource: cookie.lifespanSource ?? null,
        party: cookie.party,
        essentiality: cookie.essentiality ?? null,
        essentialityConfidence: cookie.essentialityConfidence ?? null,
        essentialityReasonCodes: cookie.essentialityReasonCodes?.slice(0, MAX_APPENDIX_ARRAY_ITEMS) ?? [],
        firstObservedAtMs: cookie.firstObservedAtMs,
        setAtMs: cookie.setAtMs,
        setMethod: cookie.setMethod,
        initiatorDomain: cookie.initiatorDomain,
        initiatorVendor: cookie.initiatorVendor,
        sourceRequestUrl: cookie.sourceRequestUrl,
        setterScriptUrl: cookie.setterScriptUrl ?? null,
        timingEvidence: cookie.timingEvidence,
        evidenceGrade: cookie.evidenceGrade,
      })),
    })),
  };
}

function buildGdprTransparencyAppendix(
  checklistPresentation: NonNullable<ReturnType<typeof getPersistedCanonicalReportProjection>>["checklistPresentation"],
) {
  const rows = checklistPresentation?.rows.filter((row) =>
    isGdprTransparencyReportRowId(row.id)
  ) ?? [];
  return {
    title: "Appendix: GDPR Transparency",
    scopeNote: "These rows reproduce the persisted GDPR Transparency checklist projection. They describe retained policy-surface evidence and do not independently establish legal compliance or disclosure completeness.",
    summary: {
      totalRows: rows.length,
      observedRows: rows.filter((row) => row.evidenceLabel === "Observed").length,
      notConfirmedRows: rows.filter((row) => row.evidenceLabel === "Not confirmed").length,
      noMatchRows: rows.filter((row) => row.evidenceLabel === "No match found").length,
    },
    rows,
  };
}

function buildDataCollectionSurfacesAppendix(
  assessment: CollectionSurfaceAssessment | null | undefined,
  reportInventory?: ReportFormInventory,
) {
  const forms = assessment?.forms ?? [];
  const fieldCount = forms.reduce((total, form) => total + form.fields.length, 0);
  const candidateFormCount = assessment?.coverage?.candidateFormCount ?? forms.length;
  const candidateFieldCount = assessment?.coverage?.candidateFieldCount ?? fieldCount;
  const presentationMessage = !assessment
    ? "A persisted collection-surface assessment was not available for this scan."
    : assessment.assessmentStatus === "not_observed"
      ? "No forms were found in the completed, read-only main-document inventory."
      : assessment.assessmentStatus === "limited"
        ? "Retained forms are listed below, but collection-surface coverage was limited. Missing forms or fields remain unknown."
        : assessment.assessmentStatus === "not_testable"
          ? "Collection-surface evidence was not testable. No absence conclusion was created."
          : "The retained read-only main-document inventory is listed below. Field values are never captured or retained.";

  return {
    title: "Appendix: Data collection surfaces",
    scopeNote: "This appendix reproduces the persisted CollectionSurfaceAssessment projection from the runtime-evidence lane. It describes form and field structure observed in the rendered main document without submitting forms, entering data, or creating a finding from display context.",
    assessmentStatus: assessment?.assessmentStatus ?? "unavailable",
    presentationMessage,
    pageUrl: assessment?.pageUrl ?? null,
    coverage: assessment?.coverage ?? null,
    summary: {
      totalForms: forms.length,
      totalFields: fieldCount,
      candidateForms: candidateFormCount,
      candidateFields: candidateFieldCount,
      omittedForms: Math.max(0, candidateFormCount - forms.length),
      omittedFields: Math.max(0, candidateFieldCount - fieldCount),
    },
    limitationKeys: assessment?.limitationKeys ?? [],
    evidenceRefs: assessment?.evidenceRefs ?? [],
    forms,
    ...(reportInventory ? { reportInventory } : {}),
  };
}

export function buildCanonicalReportExport(scanRecord: ScanDetailResponse, fullSite?: FullSiteReportExport, requestedFocus?: unknown, gpcInventory?: import("../../lib/scans/action-resource-inventory").ActionResourceInventory | null,
  retainedPolicy?: import("@certscore/api-contracts").DetailedEvidenceSection) {
  const canonical = getPersistedCanonicalReportProjection(scanRecord);
  if (!canonical) return null;
  const noGo = projectScanReportNoGo(scanRecord);
  const retainedScore = scanRecord.snapshot?.certscore_overall;
  const usableRetainedScore = typeof retainedScore === "number" && Number.isFinite(retainedScore) && retainedScore >= 0 && retainedScore <= 100 &&
    (!scanRecord.snapshot?.report_projection_status || scanRecord.snapshot.report_projection_status === "ready") ? retainedScore : null;
  const startingPageScore = resolveScanReportScore(scanRecord, usableRetainedScore ?? deriveCanonicalOverallScoreForReport({
    scanRecord, checklistRows: canonical.checklistRows, unifiedFindings: canonical.ownerUnifiedFindings,
  }));
  const score = { value: fullSite ? fullSite.score?.value ?? null : startingPageScore,
    scope: fullSite ? "full_site" as const : "starting_page" as const };
  const assessment = consentAssessment(scanRecord);
  const californiaReview = readCaliforniaPrivacyReviewFromConsent(assessment);
  const startingPageWithdrawal = !noGo ? readStartingPageWithdrawal(scanRecord.runtimeArtifacts, scanRecord.scan.id) : undefined;
  const californiaScore = deriveCaliforniaRegulatoryScore({ assessment: californiaReview,
    checklistRows: canonical.checklistRows, unifiedFindings: canonical.ownerUnifiedFindings,
    withdrawalPages: startingPageWithdrawal ? [startingPageWithdrawal] : [] },
    startingPageCrossPageRejectCaliforniaVisits(scanRecord, californiaReview?.documentUrl));
  const reportFindings = canonical.ownerUnifiedFindings.filter(finding => finding.unifiedFindingId !== CALIFORNIA_OPT_OUT_ACTIVITY_ID);
  const findings = reportFindings as Array<Record<string, unknown>>;
  const siteIntegrity = selectSiteIntegrityFinding(canonical.ownerUnifiedFindings);
  const normalizedConcerns = canonical.normalizedConcerns as Array<Record<string, unknown>>;
  const focus = resolveReportReviewFocus(requestedFocus, scanRecord.scan.scanFromValue);
  if (!noGo && focus === "gdpr_eprivacy" && !retainedPolicy && scanRecord.retainedPrivacyNotice?.scanId === scanRecord.scan.id) {
    const model = buildTimelineReportModel(scanRecord);
    if (model.resultDisposition !== "no_go") {
      retainedPolicy = buildDetailedEvidenceExport({ ...model, reviewFocus: focus })
        .detailedEvidence.sections.find(section => section.id === "policy");
    }
  }
  const scanExecution = reportScanExecution(scanRecord.scan);
  const privacyAuditEvidence = readPrivacyAuditEvidence(scanRecord.runtimeArtifacts, scanRecord.scan.id);
  const metadata=siteMetadataProjectionSchema.safeParse(scanRecord.runtimeArtifacts?.siteMetadata);
  const pageInformation=metadata.success&&metadata.data.documentUrl===(assessment?.scan.finalUrl??assessment?.scan.requestedUrl)
    ? {title:metadata.data.observation.title,language:metadata.data.observation.language,...describeSiteTechnology(metadata.data.observation)}:undefined;
  const postAcceptObservation = deriveApiV2PostAcceptObservation(scanRecord);
  const postRefusalObservation = deriveApiV2PostRefusalObservation(scanRecord);
  const gpcResponse = deriveApiV2GpcResponse(scanRecord);
  const finalUrl = scanRecord.snapshot?.final_effective_url;
  const gpc = gpcResponse?.contractVersion === "certscore.gpc-response-assessment.v3" ? gpcResponse : undefined;
  const requestDetails = noGo ? [] : projectRetainedAdTechRequestDetails({
    scanId: scanRecord.scan.id,
    documentOrigin: typeof finalUrl === "string" ? URL.parse(finalUrl)?.origin : undefined,
    preConsentEvidence: canonical.checklistRows.find(row => row.id === "pre_consent_third_party_tracking")?.criticalEvidence?.retainedEvidence,
    rejectInventory: focus === "gdpr_eprivacy" ? projectActionResourceInventory({
      pageId: scanRecord.scan.id, action: "reject", assessment: retainedConsentAssessment(scanRecord),
      projection: scanRecord.runtimeArtifacts?.postRefusalEvidenceProjection,
    }) : undefined,
    gpcObservation: gpc?.observation?.sourceSha256 === gpc?.comparison.gpcArtifact?.sha256 ? gpc?.observation : undefined,
  }, focus);
  const siteAssessment = fullSite ? projectSiteAssessment(fullSite) : undefined;
  const executiveSummary = buildExecutiveSummary({ assessment, checklistPresentation: canonical.checklistPresentation,
    findings: findings.filter(finding => finding.unifiedFindingId !== SITE_INTEGRITY_FINDING_ID) });
  const cookieRetentionReviews = focus === "gdpr_eprivacy" ? projectReportPriorityFindings([], canonical.ownerUnifiedFindings
    .filter(finding => finding.unifiedFindingId === "cookie_retention_lifetime_review_signal"))
    .flatMap(finding => finding.cookieRetention ? [finding.cookieRetention] : []) : [];
  if (focus === "ccpa_cpra") executiveSummary.sentences = [
    "CCPA/CPRA review assesses privacy notices, California rights, request methods, collection notices, sale/sharing disclosures and choices.",
    privacyAuditEvidence ? `${privacyAuditEvidence.controls.length} observed privacy-choice/settings surfaces${privacyAuditEvidence.contractVersion === "certscore.privacy-audit-evidence.v2" && privacyAuditEvidence.controlCandidates.length ? ` and ${privacyAuditEvidence.controlCandidates.length} link candidates needing proof` : ""}, plus ${privacyAuditEvidence.notices.length} notice documents, are retained in the bounded workpaper. Presence does not establish a working opt-out or adequate disclosure.`
      : "Verified California privacy-choice and notice evidence is unavailable; absence and disclosure adequacy remain unknown.",
    ...(fullSite?.score?.californiaSiteScore?.score != null ? [
      `California site score: ${fullSite.score.californiaSiteScore.score}/100.${fullSite.score.choiceCoverage ? "" : " Privacy notices and choices were assessed on the starting page."}`,
    ] : []),
    californiaScore.score === null ? californiaAssessmentPresentation(californiaScore.reviewCoverage).unavailableScore :
      `California starting-page score: ${californiaScore.score}/100.`,
  ];

  return redactGpcProducerBindings({
    ...(noGo ?? {}),
    ...(fullSite ? { fullSite, siteAssessment } : {}),
    ...(!siteAssessment && startingPageWithdrawal
      ? { withdrawalAfterAccept: summarizeWithdrawalPages([startingPageWithdrawal]) } : {}),
    artifactType: "certscore_canonical_report_export",
    artifactVersion: CANONICAL_REPORT_EXPORT_VERSION,
    generatedAt: new Date().toISOString(),
    score,
    reviewFocus: focus,
    reviewFocusLabel: REVIEW_FOCUS_LABELS[focus],
    reviewScope: reviewFocusScopeNote(focus, scanRecord.scan.scanFromValue,
      scanExecution?.egressVerification === "unverified", scanExecution?.egressVerification === "verified_starting_page"),
    californiaScore,
    privacyAuditEvidence,
    accessibilityAudit: projectAccessibilityAuditSummary(scanRecord.runtimeArtifacts?.accessibilityAudit, scanRecord.scan.id),
    accessibilityEvidence: readAccessibilityAudit(scanRecord.runtimeArtifacts?.accessibilityAudit, scanRecord.scan.id)?.observation ?? null,
    gpcResponse: gpcResponse ?? null,
    ...(postAcceptObservation ? { postAcceptObservation } : {}),
    ...(postRefusalObservation ? { postRefusalObservation } : {}),
    scan: {
      id: scanRecord.scan.id,
      domainHostname: scanRecord.scan.domainHostname,
      requestedUrl: assessment?.scan.requestedUrl ?? null,
      status: scanRecord.scan.status,
      scanType: scanRecord.scan.scanType,
      scanFrom: scanRecord.scan.scanFromValue,
      verifiedScanLocation: getVerifiedScanLocation(scanRecord.scan.scanConfigJson),
      ...(scanExecution ? { execution: scanExecution } : {}),
      createdAt: scanRecord.scan.createdAt,
      startedAt: scanRecord.scan.startedAt,
      completedAt: scanRecord.scan.completedAt,
      durationMs: scanRecord.scan.durationMs ?? (scanRecord.scan.startedAt && scanRecord.scan.completedAt
        ? Math.max(0, new Date(scanRecord.scan.completedAt).getTime() - new Date(scanRecord.scan.startedAt).getTime()) : null),
      pagesRequested: scanRecord.scan.pagesRequested,
      pagesScanned: siteAssessment?.pagesScanned ?? scanRecord.scan.pagesScanned,
    },
    executiveSummary: { ...executiveSummary, ...(cookieRetentionReviews.length ? { cookieRetentionReviews } : {}) },
    visualReferences:buildReportVisualReferences(scanRecord,assessment?.scan.finalUrl??assessment?.scan.requestedUrl),
    ...(pageInformation?{pageInformation}:{}),
    gdprEprivacyReview: canonical.checklistPresentation
      ? {
          checklistScore: canonical.checklistPresentation.checklistScore,
          reviewSummary: canonical.checklistPresentation.reviewSummary,
          summaryCounts: canonical.checklistPresentation.summaryCounts,
          rows: canonical.checklistPresentation.rows,
        }
      : null,
    projection: {
      artifactVersion: canonical.artifactVersion,
      normalizedConcerns: canonical.normalizedConcerns.filter(concern => concern.suggestedUnifiedFindingId !== CALIFORNIA_OPT_OUT_ACTIVITY_ID),
      unifiedFindings: reportFindings,
      topFindingIds: canonical.topFindingIds.filter(id => id !== CALIFORNIA_OPT_OUT_ACTIVITY_ID),
      checklist: canonical.checklistRows,
      checklistPresentation: canonical.checklistPresentation ?? null,
      evidenceIndex: canonical.evidenceIndex ?? null,
      scoreAssessmentInput: canonical.legacyScoreAssessmentInput,
    },
    consentControlAssessment: assessment?.californiaPrivacyReview
      ? { ...assessment, californiaPrivacyReview: withoutSaleSharingOptOutVisit(assessment.californiaPrivacyReview) }
      : assessment,
    limitations: [
      {
        code: "bounded_observation_scope",
        detail: "Observations cover the retained pages, origin and capture windows. Missing evidence does not establish absence.",
      },
      ...(assessment?.limitations ?? []).map((limitation) => ({
        code: limitation.code,
        detail: limitation.detail,
        affectedFields: limitation.affectedFields,
      })),
    ],
    appendix: {
      ...(focus === "gdpr_eprivacy" && retainedPolicy?.id === "policy" ? { retainedPolicy } : {}),
      ...(requestDetails.length ? { requestDetails } : {}),
      ...(gpcInventory && focus === "ccpa_cpra" ? {gpcResourceInventory:gpcInventory} : {}),
      evidenceDossier: buildReportAppendixEvidence(scanRecord, canonical, assessment),
      ...(siteIntegrity ? { siteIntegrity } : {}),
      ...(fullSite?.score?.siteIntegrity ? { siteIntegritySite: fullSite.score.siteIntegrity } : {}),
      cookieAndTrackerInventory: buildRuntimeAppendix(scanRecord, normalizedConcerns),
      dataCollectionSurfaces: buildDataCollectionSurfacesAppendix(
        canonical.collectionSurfaceAssessment ?? null,
        projectReportFormInventory(scanRecord, canonical, fullSite?.collectionSurfaces),
      ),
      gdprTransparency: buildGdprTransparencyAppendix(canonical.checklistPresentation),
    },
    notice: "CertScore.ai reports observed risk signals and retained evidence. It is not a legal certification, a determination of compliance, or legal advice.",
  });
}

export type CanonicalReportExport = NonNullable<ReturnType<typeof buildCanonicalReportExport>>;
