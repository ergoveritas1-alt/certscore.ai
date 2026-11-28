import type { ReportEvidenceSection } from "@certscore/api-contracts";
import { scopeReportPresentation } from "../scans/report-framework-scope";

// Select existing display projections only. Never classify findings or infer observations.
const CONTEXT_FIELDS = ["scan", "reviewFocus", "siteAssessment", "score", "postureScores", "californiaScore", "scoreExplanation", "verdict", "findings", "nextStep", "coverage"] as const;
const SECTION_FIELDS: Record<ReportEvidenceSection, readonly string[]> = {
  consent: ["controls", "consentControlsAvailable", "consentVendor", "consentRows", "acceptPath", "rejectPath", "choicePathComparison", "actionTimelines", "actionInventories", "cmpAudit"],
  cmp: ["cmpAudit", "consentVendor"],
  cms: ["cmsSecurity"],
  gpc: ["gpcResponse", "gpcLaneStatus", "gpcTimeline", "gpcResourceInventory"],
  policy: ["gdprTransparencyRows", "policySurfaceCoverage", "consentRows", "privacyAuditEvidence", "californiaPrivacyReview"],
  tracking: ["preConsentRuntimeRows", "trackingExternalRows", "inventory", "inventorySummary", "resourceInventory", "trackerVendors", "fullSiteReport", "actionInventories", "actionTimelines", "gpcTimeline", "gpcResourceInventory"],
  transport: ["transportRows"],
  forms: ["formsSummary", "collectionFields", "collectionLimitations", "collectionStatus", "collectionSurfaces", "collectionTableRows", "fullSiteReport"],
  accessibility: ["accessibilityAudit", "accessibilityEvidence"],
};

export function selectReportEvidenceSection(report: Record<string, unknown>, section: ReportEvidenceSection) {
  report = scopeReportPresentation(report);
  const sections: Record<ReportEvidenceSection, readonly string[]> = { consent: ["cmp", "consent"], cmp: ["cmp"], cms: ["cms"], gpc: ["gpc"], policy: ["policy", "privacy"], tracking: ["tracking", "runtime"], transport: ["transport"], forms: [], accessibility: ["accessibility"] };
  const presentation = report.detailedEvidence as { sections?: Array<{ id: string }> } | undefined;
  report = { ...report,
    ...(presentation ? { detailedEvidence: { ...presentation, sections: presentation.sections?.filter(item => sections[section].includes(item.id)) ?? [] } } : {}),
    ...(section === "policy" && Array.isArray(report.consentRows) ? { consentRows: report.consentRows.filter(row => ["cookie_notice_policy_availability", "cookie-notice-policy"].includes(row.id)) } : {}),
  };
  const requested = [...CONTEXT_FIELDS, ...SECTION_FIELDS[section], "detailedEvidence"];
  const fields = requested.filter(key => Object.hasOwn(report, key) && report[key] !== undefined);
  return {
    report: Object.fromEntries(fields.map(key => [key, report[key]])),
    selection: {
      version: "certscore.report-evidence-selection.v1" as const,
      fields,
      notReturnedFields: requested.filter(key => !fields.includes(key)),
      interpretation: "Only the selected retained report sections and shared scan, score, findings and coverage context are returned. Site scans include the retained site assessment. Forms and tracking also include the full-site inventory. Not returned does not mean absent or compliant. Preserve each section's evidence limitations; no finding, confidence or score was changed.",
    },
  };
}
