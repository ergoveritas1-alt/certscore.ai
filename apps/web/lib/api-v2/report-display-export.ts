import { CALIFORNIA_RIGHTS_DISCLOSURE_ID } from "@certscore/contracts";
import { findingApplicabilityContext } from "../scans/finding-applicability-context";
import {apiV2GpcResponseSchema} from "@certscore/api-contracts";
import { visibleFullSiteReport, visibleResourceInventory } from "./report-visible-fields";
import { apiFormSnapshotExport } from "./form-snapshot-export";
import { detailedEvidenceReportSchema, publicCmpAuditSchema, publicCmsSecuritySchema, privacyAuditEvidenceSchema } from "@certscore/api-contracts";
import { scopeReportPresentation } from "../scans/report-framework-scope";
/** Report content only: omit diagnostic downloads and encode repeated records once. */
const REPORT_FIELDS = new Set([
  "scan", "reviewFocus", "siteAssessment", "score", "postureScores", "californiaScore", "formsSummary", "scoreExplanation", "verdict", "executiveHeadline", "findings", "nextStep", "metrics",
  "gpcResponse", "gpcLaneStatus", "gpcTimeline", "coverage", "controls", "consentControlsAvailable", "consentVendor", "consentRows", "gdprTransparencyRows", "detailedEvidence", "cmpAudit", "cmsSecurity",
  "preConsentRuntimeRows", "trackingExternalRows", "transportRows", "relatedRows",
  "privacyAuditEvidence", "californiaPrivacyReview", "policySurfaceCoverage", "acceptPath", "rejectPath", "accessibilityAudit", "accessibilityEvidence",
  "choicePathComparison", "actionTimelines", "actionInventories", "gpcResourceInventory", "timeline", "inventory", "inventorySummary", "resourceInventory",
  "trackerVendors", "collectionFields", "collectionLimitations", "collectionStatus",
  "collectionSurfaces", "collectionTableRows", "siteMetadata", "fullSiteReport",
]);
const DIAGNOSTICS = new Set(["canonicalEvidenceJson", "evidenceJson", "runtimeEvidenceGraph"]);
const pointer = (key: string) => key.replace(/~/g, "~0").replace(/\//g, "~1");

export function buildReportDisplayExport(report: Record<string, unknown>, options: { scanId?: string } = {}) {
  report = scopeReportPresentation(report);
  const scanId = options.scanId ?? (report.scan as { id?: string } | undefined)?.id;
  const formRows = (rows: unknown) => Array.isArray(rows) && scanId ? rows.map(row => {
    if (!row?.snapshot || row.snapshot.status !== "available") return row;
    return { ...row, snapshot: apiFormSnapshotExport(scanId, row.snapshot) };
  }) : rows;
  const phaseInventory = (value: unknown, path: string) => {
    if (!value || typeof value !== "object" || !("inventory" in value) || !value.inventory || typeof value.inventory !== "object") return value;
    const { rejectAdEvents: _individualEvents, ...visible } = value as Record<string, unknown>;
    return { ...visible, inventory: visibleResourceInventory(value.inventory, `${path}/inventory/resources`) };
  };
  report = { ...report,
    ...(report.reviewFocus === "ccpa_cpra" && Array.isArray(report.findings) ? {
      findings: report.findings.map(row => row?.id === CALIFORNIA_RIGHTS_DISCLOSURE_ID
        ? { ...row, applicabilityGuidance: findingApplicabilityContext(row.id, "ccpa_cpra") } : row),
    } : {}),
    ...(report.actionInventories ? {actionInventories:Object.fromEntries(Object.entries(report.actionInventories as Record<string,unknown>).map(([key,value])=>[key,phaseInventory(value, `/actionInventories/${pointer(key)}`)]))} : {}),
    ...(report.gpcResourceInventory ? {gpcResourceInventory:phaseInventory(report.gpcResourceInventory, "/gpcResourceInventory")} : {}),
    ...(report.collectionTableRows ? { collectionTableRows: formRows(report.collectionTableRows) } : {}),
    ...(report.fullSiteReport ? { fullSiteReport: visibleFullSiteReport(report.fullSiteReport as Record<string, unknown>) } : {}),
    ...(report.resourceInventory ? { resourceInventory: visibleResourceInventory(report.resourceInventory as Record<string, unknown>) } : {}),
  };
  const gpc = apiV2GpcResponseSchema.safeParse(report.gpcResponse);
  const verifiedGpc = gpc.success && (gpc.data.comparison.delivery?.status === "verified" ||
    (gpc.data.observation?.status !== "unavailable" && gpc.data.observation?.delivery.httpHeaderRetained &&
      gpc.data.observation.delivery.mainNavigatorReadbackRetained));
  if (verifiedGpc && gpc.success) report.gpcResponse = gpc.data;
  else { delete report.gpcResponse; delete report.gpcLaneStatus; delete report.gpcResourceInventory; delete report.gpcTimeline; }
  for (const [key, schema] of [["detailedEvidence", detailedEvidenceReportSchema], ["cmpAudit", publicCmpAuditSchema], ["cmsSecurity", publicCmsSecuritySchema], ["privacyAuditEvidence", privacyAuditEvidenceSchema]] as const) {
    if (report[key] === undefined || report[key] === null) continue;
    const parsed = schema.safeParse(report[key]);
    if (parsed.success && (!scanId || parsed.data.scanId === scanId)) report[key] = key === "detailedEvidence" && "sections" in parsed.data ? { ...parsed.data, sections: parsed.data.sections.filter(row => row.id !== "gpc" || verifiedGpc) } : parsed.data;
    else delete report[key];
  }
  const entries = Object.entries(report).filter(([key]) => REPORT_FIELDS.has(key));
  const referenceContainers = new Set<string>();
  function collectReferenceContainers(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("reportContentRef" in value && typeof value.reportContentRef === "string" && value.reportContentRef.startsWith("/")) {
      const parts = value.reportContentRef.split("/");
      parts.pop();
      while (parts.length > 1) {
        referenceContainers.add(parts.join("/"));
        parts.pop();
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (!DIAGNOSTICS.has(key)) collectReferenceContainers(child);
    }
  }
  for (const [, value] of entries) collectReferenceContainers(value);

  const seen = new Map<string, string>();
  function project(value: unknown, path: string): unknown {
    if (!value || typeof value !== "object") return value;
    // Compare complete projected inputs before replacing children with references.
    // Comparing afterwards prevents identical parent records from deduplicating.
    const encoded = JSON.stringify(value);
    if (encoded.length >= 512) {
      const previous = seen.get(encoded);
      // JSON Pointers to individual rows still need their containing arrays.
      if (previous && !referenceContainers.has(path)) return { reportContentRef: previous };
      if (!previous) seen.set(encoded, path);
    }
    const projected: unknown = Array.isArray(value)
      ? value.map((child, i) => project(child, `${path}/${i}`))
      : Object.fromEntries(Object.entries(value).filter(([key]) => !DIAGNOSTICS.has(key))
        .map(([key, child]) => [key, project(child, `${path}/${pointer(key)}`)]));
    return projected;
  }
  return {
    exportContent: {
      scope: "report_display_content",
      exclusions: ["diagnostic_json_downloads", "internal_runtime_graph", "image_binary_bytes", "internal_page_state", "raw_resource_occurrences", "graph_json_viewers"],
      references: "reportContentRef is an RFC 6901 pointer into this exported document. Resolve it to retrieve an identical displayed record stored once. Form fields, inventory rows, coverage limitations and snapshot links are retained.",
    },
    ...Object.fromEntries(entries.map(([key, value]) => [key, project(value, `/${pointer(key)}`)])),
  };
}
