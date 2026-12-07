import { postRefusalReportProjectionSchema } from "@certscore/contracts";
import { retainedRejectClickCapture } from "./retained-reject-click-capture";
import { isRejectPresencePolicy } from "./after-reject-scoring-contract";
import { afterRejectScoringNarrative, readAfterRejectScoringAssessment } from "./after-reject-scoring-policy";
import { GDPR_POST_REJECT_FINDING_ID } from "./post-reject-finding-copy";
import { projectCaliforniaRegulatoryPriorities } from "./california-regulatory-priorities";
import { projectAccessibilityPriorities } from "./accessibility-priority";
import { groupAccessibilityPriorityEntries } from "./accessibility-priority-group";
import { comparePriorityReviewFindings } from "./priority-review-order";
import { projectFormDestinationPriority } from "./form-destination-report";
import { projectCmsSecurityPriority } from "./cms-security-report";
import { projectSiteIntegrityPriority, projectSiteIntegritySitePriority, type SiteIntegritySiteReport } from "./site-integrity-report";
import type { UnifiedFindingDisplayPacket } from "./unified-findings";
import { z } from "zod";
import { readChecklistRemediation } from "./checklist-remediation";
import { buildChecklistConcernTopFindings, selectCanonicalHighPriorityFindings } from "./checklist-concern-top-findings";
import type { CertScoreFinding } from "./finding-registry";
import type { GdprEprivacyCoverageChecklistItem } from "./gdpr-eprivacy-coverage-checklist";

export const sitePriorityFindingSchema = z.object({
  priority: z.literal("high").optional(),
  severity: z.enum(["critical", "high", "medium", "low"]).optional(),
  id: z.string(), rank: z.number(), title: z.string(), summary: z.string(),
  status: z.enum(["Potential gap", "Partial concern", "Not confirmed", "Observed", "Review"]),
  evidence: z.array(z.string()), evidenceJson: z.record(z.unknown()),
  correctionSteps: z.array(z.string()),
  pages: z.array(z.object({ id: z.string(), url: z.string(), homepage: z.boolean() })),
  observations: z.array(z.object({ id: z.string(), title: z.string(), summary: z.string(), pages: z.array(z.object({ id: z.string(), url: z.string(), homepage: z.boolean() })) })).optional(),
});
export type SitePriorityFinding = z.infer<typeof sitePriorityFindingSchema>;
export type PriorityPage = { id: string; url: string; homepage: boolean; findingIds: string[] };

/** Presentation of canonical checklist and policy-eligible unified findings only; never promote inventory labels. */
export function buildSitePriorityReview(rows: GdprEprivacyCoverageChecklistItem[], pages: PriorityPage[], executive: CertScoreFinding[] = [], unified: UnifiedFindingDisplayPacket[] = [], siteIntegrity?: SiteIntegritySiteReport): SitePriorityFinding[] {
  const priorities: SitePriorityFinding[] = selectCanonicalHighPriorityFindings([...buildChecklistConcernTopFindings(rows), ...executive.filter(finding => finding.section !== "Accessibility"), ...projectAccessibilityPriorities(unified)]).map((finding, index) => {
    const policy = finding.evidenceDetails?.policyEvidenceDetails;
    const rowId = policy?.rowId;
    const grouped = Array.isArray(policy?.groupedRuntimeSignals) ? policy.groupedRuntimeSignals : [];
    const rowIds = [String(rowId ?? finding.id), ...grouped.flatMap(item => item && typeof item === "object" && "id" in item && typeof item.id === "string" ? [item.id] : [])];
    const evidenceRows = rows.filter(item => rowIds.includes(item.id));
    const axeRows = finding.evidenceDetails?.accessibilityEvidence?.axeEvidence;
    const accessibilityPages = finding.section === "Accessibility" && Array.isArray(axeRows)
      ? axeRows.flatMap(row => row && typeof row === "object" && "pageUrl" in row && typeof row.pageUrl === "string" ? [row.pageUrl] : []) : [];
    const affected = pages.filter(page => page.findingIds.some(id => rowIds.includes(id)) || accessibilityPages.includes(page.url));
    const primary = policy?.primaryRuntimeSignal;
    const components = primary && typeof primary === "object" ? [primary, ...grouped] : [];
    const observations = components.flatMap(component => {
      if (!component || typeof component !== "object") return [];
      const part = component as Record<string, unknown>;
      if (typeof part.id !== "string" || typeof part.label !== "string" || typeof part.shortSummary !== "string") return [];
      return [{ id: part.id, title: part.label, summary: part.shortSummary,
        pages: pages.filter(page => page.findingIds.includes(part.id as string)).map(({ id, url, homepage }) => ({ id, url, homepage })) }];
    });
    const embedSources = evidenceRows.find(row => row.id === "third_party_iframe_pre_consent")?.criticalEvidence.retainedEvidence.embeddedFrameSources;
    const embedCount = Array.isArray(embedSources) ? new Set(embedSources.filter(value => typeof value === "string" && value.length > 0)).size : 0;
    const summary = finding.id === "regulatory_gap__gdpr_eprivacy__third_party_iframe_pre_consent" && embedCount
      ? `At least ${embedCount} distinct third-party ${embedCount === 1 ? "embed was" : "embeds were"} retained before a recorded consent action across ${affected.length} ${affected.length === 1 ? "page" : "pages"}. This establishes pre-consent embedded-service activity, not tracking classification by itself.`
      : finding.shortSummary;
    const correctionSteps = [...new Set(evidenceRows.flatMap(row => readChecklistRemediation(row.criticalEvidence.retainedEvidence?.remediation)?.steps ?? []))];
    return {
      id: finding.id, rank: index + 1, title: finding.label,
      ...(finding.section === "Accessibility" ? { priority: "high" as const } : {}),
      summary,
      status: finding.section === "Accessibility" ? "Observed" : (evidenceRows.length > 0 && !evidenceRows.some(row => row.assessmentStatus === "gap_observed") && evidenceRows.some(row => row.assessmentStatus === "review_signal")) || policy?.regulatoryConcernKind === "partial_rating" || finding.id === "acceptance_signal_contradicts_action" ? "Partial concern" : "Potential gap",
      evidence: finding.evidencePreview,
      evidenceJson: { findingId: finding.id, evidenceRefs: finding.evidenceRefs, ...(finding.section === "Accessibility" ? { evidenceDetails: finding.evidenceDetails } : {}), criticalEvidence: evidenceRows.map(row => ({ rowId: row.id, ...row.criticalEvidence })), pages: affected, observations },
      correctionSteps: correctionSteps.length ? correctionSteps : [finding.remediation],
      ...(observations.length ? { observations } : {}),
      pages: affected.map(({ id, url, homepage }) => ({ id, url, homepage })),
    };
  });
  const formDestination = projectFormDestinationPriority(unified);
  if (formDestination) priorities.unshift({ ...formDestination, rank: 1, pages: pages.filter(page => page.homepage).map(({ id, url, homepage }) => ({ id, url, homepage })) });
  const cms = projectCmsSecurityPriority(unified);
  if (cms) priorities.unshift({ ...cms, rank: 1,
    pages: pages.filter(page => page.homepage).map(({ id, url, homepage }) => ({ id, url, homepage })) });
  const integrity = siteIntegrity ? projectSiteIntegritySitePriority(siteIntegrity) : projectSiteIntegrityPriority(unified);
  if (integrity && !priorities.some(row => row.id === integrity.id)) priorities.push({
    ...integrity, rank: priorities.length + 1,
    pages: "pages" in integrity ? integrity.pages : pages.filter(page => page.homepage).map(({ id, url, homepage }) => ({ id, url, homepage })),
  });
  const californiaPages = pages.filter(page => page.homepage).map(({ id, url, homepage }) => ({ id, url, homepage }));
  const californiaPriorities = new Map<string, SitePriorityFinding>();
  for (const finding of projectCaliforniaRegulatoryPriorities(unified)) {
    const existing = californiaPriorities.get(finding.id);
    if (existing) {
      existing.observations ??= [];
      existing.observations.push({ id: finding.id, title: finding.title, summary: finding.summary, pages: californiaPages });
    } else if (!priorities.some(existing => existing.id === finding.id)) {
      californiaPriorities.set(finding.id, { ...finding, rank: 1, pages: californiaPages });
    }
  }
  priorities.push(...californiaPriorities.values());
  return groupAccessibilityPriorityEntries(priorities.sort(comparePriorityReviewFindings)).map((finding, index) => ({ ...finding, rank: index + 1 }));
}

/** A positive finding from the selected crawl page's verified action packet.
 * This projection never supplies a first-layer control inventory. */
export function projectCrawlPostRejectPriority(
  rows: GdprEprivacyCoverageChecklistItem[], projection: unknown, page: SitePriorityFinding["pages"][number],
): SitePriorityFinding | null {
  const row = rows.find(item => item.id === "post_reject_tracking_reduction");
  if (!row || !["gap_observed", "review_signal"].includes(row.assessmentStatus)) return null;
  const assessment = readAfterRejectScoringAssessment(row.criticalEvidence.retainedEvidence.afterRejectScoringAssessment);
  if (!assessment || !isRejectPresencePolicy(assessment.policyVersion) || assessment.deductionPoints <= 0 ||
      !(assessment.cookieRefs?.length || assessment.requestIds.length)) return null;
  const parsed = postRefusalReportProjectionSchema.safeParse(projection);
  const proof = parsed.data?.actionControlProof;
  if (proof?.action !== "reject" || !proof.visible) return null;
  const capture = retainedRejectClickCapture(assessment, parsed.data);
  if (!capture?.execution?.clickCompleted || !capture.execution.observationCompleted) return null;
  const narrative = afterRejectScoringNarrative(assessment), confirmed = capture.execution.consentConfirmed;
  const summary = narrative?.description ?? "Classified non-essential activity was observed after the Reject click.";
  return {
    id: GDPR_POST_REJECT_FINDING_ID, rank: 1,
    title: "Non-essential activity after Reject", status: "Partial concern",
    summary: `${summary} ${confirmed ? "The refusal was confirmed." : "The refusal was unconfirmed."}`,
    pages: [page],
    evidence: row.evidenceRefs,
    evidenceJson: { findingId: GDPR_POST_REJECT_FINDING_ID, retainedEvidence: { afterRejectScoringAssessment: assessment } },
    correctionSteps: ["Review the retained activity and how the Reject choice governs the affected cookies and services."],
  };
}

export function mergeCrawlPostRejectPriorities(
  findings: SitePriorityFinding[], additional: readonly SitePriorityFinding[],
): SitePriorityFinding[] {
  if (additional.length === 0) return findings;
  const existing = findings.find(finding => finding.id === GDPR_POST_REJECT_FINDING_ID);
  const shown = new Set(existing?.observations?.flatMap(observation => observation.pages.map(page => page.id)));
  const newFindings = additional.filter(finding => finding.pages.some(page => !shown.has(page.id)));
  if (!newFindings.length) return findings;
  const candidates = [...(existing ? [existing] : []), ...newFindings];
  const pages = [...new Map(candidates.flatMap(finding => finding.pages.map(page => [page.id, page] as const))).values()];
  const updatedPages = new Set(newFindings.flatMap(finding => finding.pages.map(page => page.id)));
  const existingObservations = existing?.observations ?? (existing ? [existing] : []);
  const observations = [
    ...existingObservations.map(observation => ({
      id: observation.id, title: observation.title, summary: observation.summary,
      pages: observation.pages.filter(page => !updatedPages.has(page.id)),
    })).filter(observation => observation.pages.length > 0),
    ...newFindings.map(({ id, title, summary, pages }) => ({ id, title, summary, pages })),
  ];
  const first = candidates[0]!;
  const grouped = { ...first, pages, observations, evidence: [...new Set(candidates.flatMap(finding => finding.evidence))],
    summary: pages.length > 1
      ? `Classified non-essential activity was observed after Reject on ${pages.length} pages. The page observations show the retained activity and refusal confirmation.`
      : first.summary,
    evidenceJson: { findingId: first.id, pages },
  };
  return [...findings.filter(finding => finding.id !== GDPR_POST_REJECT_FINDING_ID), grouped];
}
