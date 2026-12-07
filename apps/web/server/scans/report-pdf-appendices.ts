import { cmpCategoryEvidenceTables } from "../../lib/scans/cmp-category-evidence-copy";
import { cmpServiceComparisonCells, cmpServiceComparisonNotes, cmpServiceSourceLabel } from "../../lib/scans/cmp-service-comparison-copy";
import { withdrawalAvailabilityLabel } from "../../lib/scans/withdrawal-report";
import { formatReportSeconds, formatRetainedReportTiming } from "../../lib/scans/report-time";
import { formatRejectReturnItemDetail, rejectReturnCookieHeading, rejectReturnReadbackLabels } from "../../lib/scans/cross-page-reject-summary";
import { readAfterRejectScoringAssessment } from "../../lib/scans/after-reject-scoring-contract";
import {documentChoiceDetails} from './report-document-choice-details';
import { reportRequestInventory } from "./report-request-inventory";
import {describeCmpAuditAvailability} from "../../../../packages/certscore-api-contracts/src/cmp-audit-availability";
import { cmpCookieDeclarationLines, cmpCookieRemainingAfterAccept, cmpDeclarationSourceLabel } from "../../lib/scans/cmp-cookie-declaration-copy";
import { REPORT_TRANSPORT_CHECKS } from "../../lib/scans/report-runtime-inventory";
import { pdfNarrativeFindings } from "./report-pdf-evidence";
import type { CanonicalReportExport } from "./report-export";
import type { PdfLine, PdfTableCellLink } from "./report-export-pdf";
import { PDF_REPORT_TOPICS, pdfTopicForFinding, pdfTopicForRow, type PdfReportTopic } from "./report-pdf-topics";
import { wrapPdfText } from "./report-pdf-fonts";
import { evidenceSectionCounts, cmsEvidenceVersionLabel } from "../../lib/scans/detailed-evidence-presentation";
import { TECHNOLOGY_NAMES, TECHNOLOGY_CATEGORY_LABELS, TECHNOLOGY_SCOPE_LABELS } from "@certscore/contracts";
import { projectConsentControlReport } from "../../lib/scans/consent-control-report";
import { pdfChoiceWindows, pdfInventoryRows, pdfTimingEvents, pdfRejectTimingEvents, reportFormInventory } from "./report-pdf-reader";
import { reportSectionInFocus } from "../../lib/scans/report-framework-scope";
import { reportStatusLabel } from "../../lib/scans/report-status-presentation";
import { publicReportPdfBaseUrl } from "./report-pdf-public-safety";
import { laterRejectChoiceLabel, laterReturnUnavailableLabel, noOptionalRequestsBeforeNewChoice } from "../../lib/scans/later-reject-return-labels";

type Layout = { text(value: unknown, size?: number): PdfLine[]; heading(text: string): PdfLine };
const value = (input: unknown): string => input === null || input === undefined || input === "" ? "Not retained"
  : typeof input === "boolean" ? input ? "Yes" : "No" : Array.isArray(input) ? input.map(value).join(", ") : String(input);
const label = (input: string) => input
  .replace(/([a-z])([A-Z])/g, "$1 $2")
  .replace(/_/g, " ")
  .toLowerCase()
  .replace(/\b(url|urls|tls|ssl|http|https|cmp|gpc|gdpr|wcag|id)\b/g, token => token.toUpperCase())
  .replace(/^./, character => character.toUpperCase());
const setting = (checked: boolean | null) => checked === null ? "Not captured" : checked ? "On" : "Off";

/** Rows wrap and continue across pages; no retained cell is clipped to a character limit. */
export function pdfEvidenceTable(id: string, headers: string[], rows: Array<string[] | { cells: string[]; link: PdfTableCellLink }>, widths?: number[]): PdfLine[] {
  if (!rows.length) return [];
  const columnWidths = widths ?? headers.map(() => 512 / headers.length);
  const headerCells = headers.map((header, index) => wrapPdfText(header, columnWidths[index]! - 16, 8, true));
  const result: PdfLine[] = [{ text: headers.join(" | "), kind: "tableHeader", tableId: id,
    cells: headerCells, sourceCells: headers, columnWidths, reservedHeight: Math.max(...headerCells.map(cell => cell.length)) * 11 + 8, gapBefore: 8 }];
  for (const entry of rows) {
    const row = (Array.isArray(entry) ? entry : entry.cells).map(reportStatusLabel);
    const link = Array.isArray(entry) ? undefined : entry.link;
    const wrapped = row.map((cell, index) => wrapPdfText(cell, columnWidths[index]! - 16, 8));
    let linkLines: { first: number; end: number } | undefined;
    if (link) {
      const cell = row[link.column]!;
      const width = columnWidths[link.column]! - 16;
      const before = wrapPdfText(cell.slice(0, link.offset).trimEnd(), width, 8);
      const url = wrapPdfText(link.href, width, 8);
      const after = wrapPdfText(cell.slice(link.offset + link.href.length).trimStart(), width, 8);
      wrapped[link.column] = [...before, ...url, ...after];
      linkLines = { first: before.length, end: before.length + url.length };
    }
    const count = Math.max(...wrapped.map(cell => cell.length));
    for (let start = 0; start < count; start += 40) {
      const cells = wrapped.map(cell => cell.slice(start, start + 40));
      const height = Math.max(1, ...cells.map(cell => cell.length)) * 11 + 8;
      result.push({ text: row.join(" | "), kind: "tableRow", tableId: id, cells, columnWidths, sourceCells: start === 0 ? row : undefined,
        tableRowContinuation: start > 0, reservedHeight: height,
        ...(link && linkLines ? { cellLink: { ...link, firstLine: linkLines.first - start, endLine: linkLines.end - start } } : {}) });
    }
  }
  if (result[1]) result[0]!.keepWithNextHeight = result[1].reservedHeight;
  return result;
}
function chart(title: string, bars: Array<{ label: string; value: number }>): PdfLine[] {
  const lines: PdfLine[] = [];
  for (let start = 0; start < bars.length; start += 20) {
    const batch = bars.slice(start, start + 20);
    const caption = start ? `${title} (continued)` : title;
    lines.push({ text: caption, kind: "evidenceChart", chart: { title: caption, bars: batch }, reservedHeight: 36 + batch.length * 19, gapBefore: 14 });
  }
  return lines;
}
function distribution(rows: string[]) {
  return [...new Set(rows)].map(name => ({ label: name, value: rows.filter(item => item === name).length }));
}

export function pdfPolicyEvidenceLines(report: CanonicalReportExport, layout: Layout): PdfLine[] {
  if(!reportSectionInFocus("gdpr-transparency",report.reviewFocus))return [];
  const retained = report.appendix.retainedPolicy;
  if (retained) {
    const sourceRefs = retained.rows.find(row => row.id === "privacy_notice_availability")?.evidenceRefs ?? [];
    const sources = sourceRefs.flatMap(ref => {
      const source = ref.match(/^(https?:\/\/\S+) · Verified text artifact$/)?.[1];
      return source && publicReportPdfBaseUrl(source) ? [source] : [];
    });
    const missingSupplements = sourceRefs.filter(ref => ref.startsWith("Linked supplement candidate: ")).length;
    return [
      ...layout.text(retained.recap, 9),
      ...layout.text("The JSON workpaper includes the full retained passages.", 9),
      ...sources.flatMap(source => layout.text(`Retained policy source: ${source}`, 9).map(line => ({ ...line, href: source }))),
      ...(missingSupplements ? layout.text(`${missingSupplements} linked supplement ${missingSupplements === 1 ? "candidate needs" : "candidates need"} review.`, 9) : []),
      ...pdfEvidenceTable("policy-disclosures", ["Disclosure", "Status", "Retained evidence"], retained.rows.map(row => {
        const citation = row.evidenceRefs.find(ref => ref.startsWith("Supporting excerpt (")) ??
          row.evidenceRefs.find(ref => ref.startsWith("Related wording (")) ??
          (row.id === "privacy_notice_availability" ? row.evidenceRefs.slice(0, 3).join("\n") : undefined);
        const isRights = row.id === "data_subject_rights_disclosure";
        const limit = isRights || row.id === "historical_notice_detected_services" ||
          row.id === "international_transfers_disclosure" || row.id === "legal_basis_disclosure_observed" ? 1200 : 600;
        const activityCitations = row.evidenceRefs.filter(ref =>
          /^Supporting excerpt \(.+\)\. (?:Purpose|Legal basis(?: and stated legitimate interest)?|Stated legitimate interest|Retention|Consent withdrawal) · https?:\/\//.test(ref)).slice(0, 6);
        const interestAssessments = row.id === "legal_basis_disclosure_observed"
          ? row.evidenceRefs.filter(ref => ref.startsWith("Legitimate interest unresolved (")).slice(0, 6) : [];
        const recipientCitations = row.evidenceRefs.filter(ref =>
          /^Supporting excerpt \(.+\)\. (?:Named recipient|Recipient category|General recipient disclosure): .+ · https?:\/\//.test(ref)).slice(0, 6);
        const transferCitations = row.id === "international_transfers_disclosure"
          ? row.evidenceRefs.filter(ref => ref.startsWith("Supporting excerpt (")).slice(0, 2) : [];
        const excerpts = [...new Set([citation, ...recipientCitations, ...activityCitations, ...transferCitations])].flatMap(ref =>
          ref ? [ref.length > limit ? `${ref.slice(0, limit - 1)}…` : ref] : []);
        const rightsAssessments = isRights
          ? row.evidenceRefs.filter(ref => /^(?:access|rectification|erasure|restriction|objection|portability): /.test(ref))
          : [];
        const formAssessments = row.id === "historical_notice_detected_forms"
          ? row.evidenceRefs.filter(ref => ref.startsWith("Form observation (")) : [];
        const beforeExcerpts = [row.summary, ...rightsAssessments, ...interestAssessments].filter(Boolean);
        const cells = [row.title, row.displayStatus, [...beforeExcerpts, ...excerpts, ...formAssessments].join("\n")];
        const source = isRights ? excerpts[0]?.match(/^((?:Supporting excerpt|Related wording) \([^\n]+?\)\. (?:Consent withdrawal · )?)(https?:\/\/\S+) · \S+ · UTF-16 offsets \d+[–-]\d+: /) : undefined;
        const [, prefix, href] = source ?? [];
        if (!prefix || !href || !sources.includes(href)) return cells;
        return { cells, link: { column: 2, href, offset: [...beforeExcerpts, prefix].join("\n").length } };
      }), [145, 77, 290]),
    ];
  }
  const appendix = report.appendix.gdprTransparency;
  const details = (report.appendix.evidenceDossier?.checklistDetails ?? []).filter(item => item.topic === "policy");
  const isSource = (key: string) => /(?:^|\/ )(?:sourceUrl|policyUrl|selectedPolicySectionUrl|surfaceUrl)$/i.test(key);
  const sources = [...new Set([...details.flatMap(item => item.facts.filter(fact => isSource(fact.label)).map(fact => fact.value)),
    ...(report.privacyAuditEvidence?.notices.map(notice => notice.url) ?? [])])].filter(source => /^https?:\/\//i.test(source));
  const excerpt = (text: string) => {
    const normalized = text.replace(/\s+/g, " ").trim();
    if (normalized.length <= 180) return normalized;
    const candidate = normalized.slice(0, 180);
    const boundary = candidate.lastIndexOf(" ");
    return `${candidate.slice(0, boundary > 90 ? boundary : 180)}...`;
  };
  const lines: PdfLine[] = [...layout.text(appendix.scopeNote, 9),
    ...layout.text("Condensed disclosure evidence. Excerpts below are shortened for this report; full passages, detailed checks and provenance remain in the JSON workpaper.", 9)];
  if (sources.length) lines.push(layout.heading("Policy sources"));
  sources.forEach((source, index) => {
    const detail = details.find(item => item.facts.some(fact => isSource(fact.label) && fact.value === source));
    const metadata = ["documentOwnerEntity", "retrievalTimestamp", "detectedLanguage", "lastUpdatedText"].flatMap(key => {
      const fact = detail?.facts.find(item => item.label.endsWith(`/ ${key}`));
      return fact ? [`${label(key)}: ${fact.value}`] : [];
    });
    lines.push(...layout.text(`S${index + 1}: ${source}`, 8).map(line => ({ ...line, href: source })),
      ...layout.text(metadata.join(" | "), 8));
  });
  lines.push(layout.heading("Transparency checks"), ...pdfEvidenceTable("policy-disclosures", ["Disclosure", "Status", "Condensed retained evidence"], appendix.rows.map(row => {
    const detail = details.find(item => item.id === row.id);
    const source = detail?.facts.find(fact => isSource(fact.label))?.value;
    const sourceIndex = source ? sources.indexOf(source) : -1;
    const passage = detail?.facts.find(fact => /(?:^|\/ )selectedPolicySectionExcerpt$/i.test(fact.label))?.value
      ?? detail?.facts.find(fact => /(?:^|\/ )evidence_?text$/i.test(fact.label))?.value;
    const context = sourceIndex >= 0 ? `S${sourceIndex + 1}. ` : "";
    const evidence = ["Not confirmed", "Not testable", "Insufficient evidence"].includes(row.status)
      ? "No confirmed disclosure retained; this does not establish absence."
      : passage && source ? `Excerpt: ${excerpt(passage)}` : excerpt(row.rationale);
    return [row.label, row.status, `${context}${evidence}`];
  }), [145, 77, 290]).map(line => line.kind === "tableRow" && ["Not confirmed", "Not testable", "Insufficient evidence"].includes(line.cells?.[1]?.join(" ") ?? "")
    ? { ...line, flowGroup: "policy-coverage-limitations" } : line));
  if (!appendix.rows.length) lines.push(...layout.text("No persisted transparency checklist rows were retained.", 9));
  const additional = (report.gdprEprivacyReview?.rows ?? details).filter(item => pdfTopicForRow(item.id) === "policy" && !appendix.rows.some(row => row.id === item.id));
  if (additional.length) lines.push(...layout.text(`Other policy checks: ${additional.map(item => `${item.label}: ${item.status}`).join("; ")}.`, 8));
  lines.push(...layout.text("Policy-related issues and remediation appear in Top issues and remediation. Detailed technical evidence is retained in the JSON workpaper.", 9)
    .map(line => ({ ...line, internalDestination: "findings" })));
  return lines;
}

/** Detailed presentation consumes only existing report projections and typed retained packets. */
export function appendixEvidenceLines(report: CanonicalReportExport, layout: Layout) {
  const sections: Record<PdfReportTopic, PdfLine[]> = { consent: [], storage: [], policy: [], forms: [], security: [], external: [], tls: [], accessibility: [] };
  const dossier = report.appendix.evidenceDossier;
  const runtime = report.appendix.cookieAndTrackerInventory;
  const requests = reportRequestInventory(report);
  const findings = pdfNarrativeFindings(report);
  const controls = projectConsentControlReport(report.consentControlAssessment, report.scan.id);
  const cmp = dossier?.cmp;
  const collection = report.appendix.dataCollectionSurfaces;
  const formInventory = reportFormInventory(report);
  const cms = dossier?.cmsSecurity;
  const { storage: storageRows, external: externalRows } = pdfInventoryRows(report);
  const domainCount = (rows: typeof runtime.rows) => new Set(rows.flatMap(row => row.domains)).size;
  const policyFacts = (dossier?.checklistDetails ?? []).filter(row => row.topic === "policy").flatMap(row => row.facts);
  const policySources = new Set([...(report.privacyAuditEvidence?.notices.map(notice => notice.url) ?? []), ...policyFacts.filter(fact => /(?:sourceUrl|policyUrl|selectedPolicySectionUrl|surfaceUrl)$/i.test(fact.label)).map(fact => fact.value)]);
  const policyPassages = new Set([...(report.privacyAuditEvidence?.notices.flatMap(notice => notice.passages.map(passage => passage.excerpt)) ?? []), ...policyFacts.filter(fact => /excerpt|evidence_?text/i.test(fact.label)).map(fact => fact.value)]);
  const stats: Record<PdfReportTopic, Array<{ label: string; value: string }>> = {
    consent: [{ label: "CMP checks", value: cmp ? String(cmp.audit.rows.length) : "Unavailable" }, { label: "First-layer choices observed", value: controls ? `${Object.values(controls.controls).filter(state => state === "observed").length} / 3` : "Unavailable" }, { label: "CMP provider", value: cmp?.audit.experience?.provider ?? cmp?.provider ?? "Not retained" }],
    storage: [{ label: "Cookie rows", value: String(runtime.summary.cookieRows) }, { label: "Local / session storage rows", value: String(runtime.summary.storageRows ?? 0) }, { label: "Retained domains", value: String(domainCount(storageRows)) }],
    policy: report.reviewFocus==="ccpa_cpra"?[{label:"California review areas",value:String(report.californiaScore?.reviewCoverage?.families.length??"Not retained") }]: report.appendix.retainedPolicy
      ? [{ label: "Disclosure checks", value: String(report.appendix.retainedPolicy.counts.checks) }]
      : [{ label: "Disclosure checks", value: String(report.appendix.gdprTransparency.rows.length) }, { label: "Retained policy source URLs", value: String(policySources.size) }, { label: "Retained policy passages", value: String(policyPassages.size) }],
    forms: [{ label: "Observed form records", value: String(formInventory.totalForms) }, { label: "Retained fields", value: String(formInventory.totalFields) }, { label: "Destination request records", value: dossier?.formDestinations ? String(dossier.formDestinations.trace.requests.length) : "Not retained" }],
    security: [{ label: "CMS platforms", value: cms ? String(cms.assessment.detections.length) : "Not retained" }, { label: "Plugins", value: cms?.pluginInventory ? String(cms.pluginInventory.detections.length) : "Not retained" }, { label: "Transport security checks", value: String((report.gdprEprivacyReview?.rows ?? []).filter(row => REPORT_TRANSPORT_CHECKS.some(([, id]) => id === row.id)).length) }],
    external: requests ? [{ label: "Identified services", value: String(requests.metric!.overview?.identifiedServices ?? "Unavailable") }, { label: "Request hosts", value: String(requests.distinctHosts) }, { label: "Request events", value: String(requests.metric!.value) }] : [{ label: "Service rows shown", value: String(externalRows.length) }, { label: "Retained domains", value: String(domainCount(externalRows)) }, { label: "Request evidence rows", value: String(runtime.summary.requestEvidenceRows) }],
    tls: [{ label: "TLS checklist rows", value: String((report.gdprEprivacyReview?.rows ?? []).filter(row => pdfTopicForRow(row.id) === "tls").length) }, { label: "Projected findings", value: String(findings.filter(finding => pdfTopicForFinding(finding) === "tls").length) }, { label: "Evidence scope", value: "Starting page" }],
    accessibility: [{ label: "Failed automated rules", value: value(report.accessibilityAudit?.failedRuleCount) }, { label: "Affected nodes", value: value(report.accessibilityAudit?.affectedNodeCount) }, { label: "Manual checks", value: value(report.accessibilityAudit?.reviewRuleCount) }],
  };
  for (const topic of PDF_REPORT_TOPICS) {
    const rows = topic.id === "consent" && cmp ? cmp.audit.rows : topic.id === "policy" ? report.appendix.retainedPolicy?.rows ?? report.appendix.gdprTransparency.rows
      : (report.gdprEprivacyReview?.rows ?? []).filter(row => pdfTopicForRow(row.id) === topic.id || topic.id === "security" && pdfTopicForRow(row.id) === "tls");
    const counts = evidenceSectionCounts(rows);
    sections[topic.id].push({ text: "Evidence overview", kind: "topicOverview", reservedHeight: counts.checks ? 90 : 65, gapBefore: 8,
      overview: { metrics: stats[topic.id], observed: counts.observed, review: counts.review, limited: counts.limited, checks: counts.checks } });
  }

  const a = sections.consent;
  if (dossier?.consentChoices) a.push(...layout.text(dossier.consentChoices.text));
  if (cmp) {
    if (cmp.audit.experience?.summary) a.push(...layout.text(formatRetainedReportTiming(cmp.audit.experience.summary)));
    if(cmp.audit.experience?.availability) a.push(layout.heading("Why detailed CMP checks are unavailable"),...layout.text(describeCmpAuditAvailability(cmp.audit.experience.availability)));
    a.push(layout.heading("CMP identity and consent choices"), ...layout.text(`Provider: ${cmp.audit.experience?.provider ?? cmp.provider ?? "Not retained"}. Consent experience: ${cmp.audit.experience?.title ?? "Consent choices"}.${cmp.audit.inspectionSupport ? ` Preference inspection: ${label(cmp.audit.inspectionSupport.state)}.` : ""}`, 9));
    a.push(layout.heading("CMP audit matrix"), ...pdfEvidenceTable("cmp-matrix", ["Criterion", "Result", "Evidence"], cmp.audit.rows.map(row => [row.label, row.status, formatRetainedReportTiming(row.detail ?? "")]), [190, 80, 242]));
    for (const row of cmp.audit.rows) {
      const support = row.supportingEvidence;
      if (!support) continue;
      const inventory = support.inventory;
      if (inventory && Object.keys(inventory).length > 0 && Object.keys(inventory).every(key => ["consentStorage", "choiceActivity", "expiries"].includes(key)) && !support.prominence && !support.cookieComparison && !support.requests?.length) continue;
      a.push(layout.heading(row.label), ...layout.text(`Result: ${reportStatusLabel(row.status)}. ${formatRetainedReportTiming(row.detail ?? "")}`));
      if (support?.prominence) {
        const geometry = support.prominence;
        a.push(...pdfEvidenceTable(`cmp-geometry-${row.id}`, ["Control", "Bounds: x, y, width, height", "Fill contrast / outer emphasis"], [
            ["Accept", geometry.accept.bounds.join(", "), `${geometry.accept.fillContrast}; ${geometry.accept.outerEmphasisFraction}`],
            ["Reject", geometry.reject.bounds.join(", "), `${geometry.reject.fillContrast}; ${geometry.reject.outerEmphasisFraction}`],
          ], [90, 242, 180]), ...layout.text(`Capture skew: ${formatReportSeconds(geometry.captureSkewMs)}.`, 8));
      }
      for (const [index, table] of cmpCategoryEvidenceTables(row).entries()) {
        a.push(layout.heading(table.title));
        if ("context" in table && table.context) a.push(...layout.text(table.context, 9));
        a.push(...pdfEvidenceTable(`cmp-categories-${row.id}-${index}`, table.columns, table.rows));
      }
      if (inventory?.privacyChoices?.length) a.push(...pdfEvidenceTable(`cmp-choices-${row.id}`, ["Privacy choice", "Availability", "Captured setting"], inventory.privacyChoices.map(item => [item.label, item.enabled ? "Enabled" : "Inactive", setting(item.checked)]), [256, 128, 128]));
      if (support.serviceComparison) a.push(
        ...pdfEvidenceTable(`cmp-service-comparison-${row.id}`, ["Observed service or provider", "Request evidence", "CMP comparison"],
          support.serviceComparison.rows.map(cmpServiceComparisonCells), [92, 135, 285]),
        ...cmpServiceComparisonNotes(support.serviceComparison).flatMap(note => layout.text(note, 9)),
      );
      if (inventory?.services?.length) a.push(...pdfEvidenceTable(`cmp-services-${row.id}`, ["CMP service", "Identification source", "Evidence reference"], inventory.services.map(item => [item.name, cmpServiceSourceLabel[item.source], value(item.sourceRef)]), [192, 160, 160]));
      for (const disclosure of inventory?.serviceDisclosures ?? []) a.push(...layout.text(`Named-service disclosure: ${disclosure.excerpt}`, 9));
      if (inventory?.declarations?.length) a.push(...pdfEvidenceTable(`cmp-declarations-${row.id}`, ["Cookie / pattern and source", "CMP-stated purpose", "CMP-stated duration / observed time remaining"], inventory.declarations.map(item => [`${item.name} · ${cmpDeclarationSourceLabel[item.source]}`,
        `${item.purpose || "Not captured"}${item.inferredPurpose ? ` | Inferred separately: ${item.inferredPurpose.category}; ${item.inferredPurpose.basis}` : ""}`,
        `${formatRetainedReportTiming(item.duration || "Not captured")}${item.observedExpiry ? ` | ${cmpCookieRemainingAfterAccept(item.observedExpiry.remainingSeconds)}` : ""}`]), [128, 192, 192]));
      if (inventory?.cookies?.length) a.push(...pdfEvidenceTable(`cmp-cookie-matches-${row.id}`, ["Observed cookie", "CMP comparison", "Capture"], inventory.cookies.map(item => [item.name,
        cmpCookieDeclarationLines(item).join(" · "),
        `${item.observedIn.map(label).join(", ")}${item.observedExpiry ? `; time remaining at browser inspection: ${cmpCookieRemainingAfterAccept(item.observedExpiry.remainingSeconds)}. Expires ${new Date(item.observedExpiry.expiresAtEpochSeconds * 1000).toISOString()}` : ""}`]), [106, 290, 116]));
      if (support?.requests?.length) a.push(...pdfEvidenceTable(`cmp-requests-${row.id}`, ["Vendor / purpose", "Request", "After Reject"], support.requests.map(item => [`${item.vendor}; ${item.category}`, `${item.hostname}${item.path}`, `+${formatReportSeconds(item.msAfterReject)}`]), [145, 257, 110]));
      if (support?.cookieComparison) {
        const c = support.cookieComparison;
        a.push(...pdfEvidenceTable(`cmp-comparison-${row.id}`, ["Comparison fact", "Retained value"], [["Declared patterns", String(c.declarationPatternCount)], ["Observed cookie names", String(c.observedCookieNameCount)], ["Unmatched names", `${c.unmatchedNameCount}: ${c.unmatchedNames.join(", ")}`], ["Possible template names (unverified)", value(c.possibleTemplateNameCount)], ["Omitted After Accept cookies", value(c.omittedAfterAcceptCookieCount)], ["Declaration inventory complete", value(c.declarationInventoryComplete)], ["All unmatched names only after Accept", value(c.allUnmatchedOnlyAfterAccept)]]));
      }
    }
  }
  const assessment = report.consentControlAssessment;
  if (assessment && controls) {
    a.push(layout.heading("First-layer control evidence"), ...pdfEvidenceTable("control-evidence", ["Intent / label", "Layer / visibility / actionable", "Timing"], assessment.evidence.filter((item, index, all) => all.findIndex(candidate => candidate.intent === item.intent && candidate.label === item.label) === index).map(item => [
      `${label(item.intent)}: ${value(item.label)}`, `${label(item.layer)}; visible ${value(item.visible)}; actionable ${value(item.actionable)}; ${[item.presentationType,item.placementType].filter(part => part && part !== "unknown").map(label).join("; ") || "Presentation not classified"}; locale ${value(item.locale)}`,
      `${formatReportSeconds(item.observedAtMs)} after page start`,
    ]), [180, 242, 90]));
  }

  a.push(...pdfChoicePathEvidence(report, layout), ...pdfIndividualSelection(report, layout), ...pdfWithdrawalEvidence(report, layout),
    ...pdfLaterReturnEvidence(report.siteAssessment?.laterWithdrawalReturns, layout, true),
    ...pdfCrossPageRejectEvidence(report, layout), ...pdfLaterReturnEvidence(report.siteAssessment?.laterRejectReturns, layout, false));

  sections.storage.push(...chart("Cookie and storage purposes", distribution(runtime.rows.filter(row => row.type === "cookie" || row.type === "storage").flatMap(row => row.purpose).map(purpose => /^unknown(?: purpose)?(?: -.*)?$/i.test(purpose) ? "Unknown purpose" : purpose))));
  sections.external.push(...chart("Initial-page service / tracker purposes", distribution(runtime.rows.filter(row => row.type !== "cookie" && row.type !== "storage").flatMap(row => row.purpose))));
  sections.forms.push(...chart("Field categories", distribution(collection.forms.flatMap(form => form.fields.map(field => label(field.semanticCategory))))));
  const trace = dossier?.formDestinations;
  if (trace) {
    const d = sections.forms;
    d.push(layout.heading("Form events and destinations"));
    for (const event of trace.trace.events) d.push(...pdfEvidenceTable(`form-event-${event.evidenceRef}`, ["Event", "Declared destination", "Fields"], [[`${event.kind} at ${formatReportSeconds(event.observedAtMs)}; form ${event.formIndex + 1}`, event.actionUrl, event.fields.map(field => `${field.name}: ${field.category}; personal ${value(field.personal)}`).join("; ")]], [130, 180, 202]));
    d.push(...pdfEvidenceTable("form-destination-requests", ["Request / recipient", "Relationship", "Timing"], trace.trace.requests.map(request => [
      `${request.method} ${request.url}; ${request.party}`, `${label(request.status)}; ${request.relation === "exact_field_value_match" ? "Exact field-value match" : "Timing association only"}; outside declared destination: ${value(request.outsideDeclaredDestination)}`,
      `${formatReportSeconds(request.observedAtMs)}`,
    ]), [190, 160, 162]));
  }
  if (cms) {
    const e = sections.security;
    e.push(layout.heading("Tech stack observed"), ...pdfEvidenceTable("cms-detections", ["Platform", "Retained version", "Identification evidence"], cms.assessment.detections.map(item => [item.name, cmsEvidenceVersionLabel(item), `${label(item.versionBasis)}; ${label(item.versionStatus)}; confidence ${item.confidence}; ${item.evidenceRefs.length} source observations`]), [145, 155, 212]));
    e.push(...pdfEvidenceTable("cms-plugins", ["Plugin", "Version", "Identification evidence"], (cms.pluginInventory?.detections ?? []).map(item => [item.name, `${item.version ?? (item.versionStatus === "conflicting" ? "Conflicting versions" : "Version not detected")}`, `${item.evidenceRefs.length} source observations`]), [180, 140, 192]));
    for (const match of cms.assessment.matches) e.push(...layout.text(`${match.record.id}: ${match.record.title}. ${match.record.qualification ?? ""}`, 9),
      ...layout.text(`Vendor fixes: ${match.record.fixedVersions?.join(", ") || "Not retained"}. Source: ${match.record.sourceUrl}. Evidence ${match.evidenceRef}; detection ${match.detectionRef}; confidence ${match.confidence}; matched range ${match.matchedRange}.`, 8));
    e.push(...pdfEvidenceTable("cms-signals", ["Identification source", "Value", "Source URL"], cms.signals.map(item => [label(item.kind), item.value, item.sourceUrl]), [120, 210, 182]));
    if (cms.technologyInventory) {
      e.push(...pdfEvidenceTable("technology-inventory", ["Technology / category", "Version / confidence", "Scope / evidence"], cms.technologyInventory.detections.map(item => [
        `${TECHNOLOGY_NAMES[item.id]}; ${TECHNOLOGY_CATEGORY_LABELS[item.category]}`,
        `${item.version ?? "Version not detected"}; ${item.confidence}`,
        `${TECHNOLOGY_SCOPE_LABELS[item.scope]}; ${item.evidenceRefs.length} source observations`,
      ]), [160, 140, 212]));
      e.push(...pdfEvidenceTable("technology-signals", ["Source / reference", "Observed value", "Source URL"], cms.technologyInventory.signals.map(item => [
        label(item.kind), item.value, item.sourceUrl,
      ]), [150, 180, 182]));
    }
  }
  if (report.accessibilityEvidence) sections.accessibility.push(...chart("Affected nodes by automated rule", report.accessibilityEvidence.violations.map(rule => ({ label: rule.ruleId, value: rule.nodeCount }))));
  sections.policy.push(...pdfPolicyEvidenceLines(report, layout));

  for (const item of dossier?.checklistDetails ?? []) {
    if (item.topic === "policy") continue;
    const destination = sections[item.topic ?? "policy"];
    if (!item.facts.length && !item.subchecks.length) continue;
    destination.push(layout.heading(`Evidence: ${item.label}`), ...layout.text(`${reportStatusLabel(item.status)}. ${formatRetainedReportTiming(item.explanation)}`, 9));
    const publicFacts = item.facts.filter(fact => !/hash|artifact|contractVersion|evidenceRef|discoveryMethod/i.test(fact.label));
    if (publicFacts.length) destination.push(...pdfEvidenceTable(`checklist-facts-${item.id}`, ["Evidence", "Detail"], publicFacts.map(fact => [label(fact.label), fact.value]), [165, 347]));
    if (item.subchecks.length) destination.push(...pdfEvidenceTable(`checklist-subchecks-${item.id}`, ["Check", "Status", "Evidence / note"], item.subchecks.map(check => [check.label, check.status, `${check.note}; ${check.evidenceRefs.join(", ")}`]), [180, 110, 222]));
  }
  return sections;
}

export function pdfWithdrawalEvidence(report: CanonicalReportExport, layout: Layout): PdfLine[] {
  const evidence = report.siteAssessment?.withdrawalAfterAccept ?? report.withdrawalAfterAccept;
  if (!evidence) return [];
  const pageName = (url: string) => new URL(url).pathname.split("/").at(-1) || url;
  const rows = evidence.pages.map(page => [
    page.auditedUrl,
    [withdrawalAvailabilityLabel(page.reason) ?? page.readbackLabel, page.readback && `Decision cookie: ${page.readback.cookie === false ? "Denied" : "Unknown"}`,
      page.windowMs !== null && `Observed for ${formatReportSeconds(page.windowMs)}`,
      page.extended && "Extended for late activity",
      page.analyticsStorage?.presentAtEnd === true ? "Analytics storage retained" :
        page.analyticsStorage?.presentAtEnd === false ? "Analytics storage absent at end" : ""].filter(Boolean).join(" · "),
    page.acceptRequestCount == null ? "Unavailable" : String(page.acceptRequestCount),
    page.itemCount === null ? "Unavailable" : String(page.itemCount),
  ]);
  const acceptRequests = evidence.pages.flatMap(page => (page.acceptRequests ?? []).map(request => [
    pageName(page.auditedUrl),
    [request.method, request.resource].filter(Boolean).join(" "),
    request.httpStatus === null ? "Unavailable" : `HTTP ${request.httpStatus}`,
    request.firstSeenMs === null ? "Unavailable" : formatReportSeconds(request.firstSeenMs),
    String(request.observations),
  ]));
  const requests = evidence.pages.flatMap(page => page.requests.map(request => [
    pageName(page.auditedUrl),
    request.phase === "confirmed_withdrawal" ? "After confirmed withdrawal" : request.phase === "save_transition" ? "During Save" : "Unverified timing",
    `${request.label} · ${request.method} ${request.resource}`,
    request.httpStatus ? `HTTP ${request.httpStatus}` : request.awaitingResponseAtEnd ? "Pending" : "Unavailable",
    request.startedAtMs === undefined ? "Unavailable" : formatReportSeconds(request.startedAtMs),
  ]));
  return [
    { ...layout.heading("Withdrawal after Accept"), keepWithNextHeight: 80 },
    ...layout.text(`${evidence.measuredPages} pages measured · ${evidence.itemCount ?? "Count unavailable"} requests after confirmed withdrawal.`, 9),
    ...pdfEvidenceTable("withdrawal-pages", ["Audited page", "Choice and observation", "Requests after Accept", "Requests after confirmed withdrawal"], rows, [192, 150, 78, 92]),
    ...pdfEvidenceTable("withdrawal-accept-requests", ["Page", "Initial Accept request", "HTTP status", "First seen after Accept click", "Count"], acceptRequests, [75, 218, 62, 88, 69]),
    ...pdfEvidenceTable("withdrawal-requests", ["Page", "Phase", "Service and resource", "HTTP status", "Time from withdrawal start"], requests, [72, 104, 192, 63, 81]),
  ];
}

function pdfIndividualSelection(report: CanonicalReportExport, layout: Layout): PdfLine[] {
  const selection = report.siteAssessment?.individualSelection;
  if (!selection) return [];
  const heading = layout.heading("Individual selection");
  if (selection.status === "unavailable") return [heading, ...layout.text("Starting page. Individual selection could not be verified.")];
  const { analyticsRequestCount, unexpectedAdvertisingRequestCount } = selection;
  return [
    heading,
    ...layout.text("Starting page. Verified saved choice. Analytics on, Advertising off."),
    ...layout.text(`${analyticsRequestCount} successful analytics ${analyticsRequestCount === 1 ? "request" : "requests"} and ${unexpectedAdvertisingRequestCount} unexpected advertising ${unexpectedAdvertisingRequestCount === 1 ? "request" : "requests"} in ${formatReportSeconds(selection.observationMs)}.`),
    ...pdfEvidenceTable("individual-selection-requests", ["Resource", "Purpose", "HTTP status", "After verification"],
      selection.requests.map(request => [
        request.resource, label(request.purpose), String(request.httpStatus), `${request.afterVerificationMs} ms`,
      ]), [240, 100, 70, 102]),
  ];
}

export function pdfCrossPageRejectEvidence(report: CanonicalReportExport, layout: Layout): PdfLine[] {
  const crossPage = report.siteAssessment?.crossPageReject;
  if (!crossPage) return [];
  const itemCount = crossPage.itemCount === null ? "Item count unavailable." :
    `${crossPage.itemCount} ${crossPage.itemCount === 1 ? "item" : "items"} after Reject.`;
  const labels = {
    analytics: "Simulated analytics request",
    replay: "Synthetic session replay request",
    storage: "Simulated analytics storage key",
    nonessential_request: "Non-essential request",
  } as const;
  const rows = crossPage.pages.map(page => {
    const outcome = [label(page.status), page.verifiedClick ? "Verified Reject click" : "Reject click unverified"];
    if (page.reason) outcome.push(label(page.reason));
    if (page.returned) {
      const { decisionReadback, decisionCookie, prompt, observedWindowMs } = page.returned;
      outcome.push(
        decisionReadback === "denied" || decisionReadback === "accepted"
          ? rejectReturnReadbackLabels[decisionReadback] : `Choice readback: ${label(decisionReadback)}`,
        `Decision cookie: ${label(decisionCookie)}`,
        ...(page.returned.localStorageDecision ? [
          "Decision saved on other page: Reject in local storage",
          `Local storage at start and end: ${[page.returned.localStorageDecision.onReturn.start, page.returned.localStorageDecision.onReturn.end]
            .map(state => state === "denied" ? "Reject" : state === "accepted" ? "Accept" : label(state)).join(", ")}`,
        ] : []),
        `Prompt at start and end: ${prompt.start}, ${prompt.end}`,
        `Return observed for ${formatReportSeconds(observedWindowMs)}`,
      );
    }
    const countLabel = page.itemCount === null ? "Unavailable" : String(page.itemCount);
    const crossOrigin = page.returned?.crossOriginAnalytics;
    const iframe = page.returned?.iframeAnalytics;
    const worker = page.returned?.workerAnalytics;
    const crossOriginIframe = page.returned?.crossOriginIframeAnalytics;
    const items = [
      crossOrigin || iframe || worker || crossOriginIframe
        ? `Same-origin items: ${countLabel}` : page.itemCount === null ? "Count unavailable" : countLabel,
      ...(crossOrigin ? [
        `${iframe || worker || crossOriginIframe ? "Main-document cross-origin analytics requests" : "Cross-origin analytics requests"}: ${crossOrigin.requestCount ?? "Unavailable"}`,
        `Earlier-document cross-origin requests excluded: ${crossOrigin.earlierDocumentRequestsExcluded}`,
      ] : []),
      ...(iframe ? [
        `${crossOriginIframe ? "Same-origin iframe analytics requests" : "Iframe analytics requests"}: ${iframe.requestCount ?? "Unavailable"}`,
        `Earlier ${crossOriginIframe ? "same-origin " : ""}iframe requests excluded: ${iframe.earlierDocumentRequestsExcluded}`,
      ] : []),
      ...(crossOriginIframe ? [
        `${crossOriginIframe.attribution === "nested" ? "Nested cross-origin iframe requests" : "Cross-origin iframe requests"}: ${crossOriginIframe.requestCount ?? "Unavailable"}`,
        `${crossOriginIframe.attribution === "nested" ? "Earlier nested iframe requests excluded" : "Earlier cross-origin iframe requests excluded"}: ${crossOriginIframe.earlierDocumentRequestsExcluded}`,
      ] : []),
      ...(worker ? [
        `Dedicated-worker analytics requests: ${worker.requestCount ?? "Unavailable"}`,
        `Earlier worker requests excluded: ${worker.earlierDocumentRequestsExcluded}`,
      ] : []),
      ...(page.itemCount !== null && page.returned?.itemCountScope === "permitted_same_origin_requests"
        ? ["Scope: Permitted same-origin non-essential requests"] : []),
      ...page.observedItems.map(item => {
        const detail = page.observedItemDetails?.find(row => row.id === item);
        return detail ? `${detail.label} · ${formatRejectReturnItemDetail(detail)}` : labels[item];
      })];
    return [[page.auditedUrl, page.rejectUrl && `Reject page ${page.rejectUrl}`].filter(Boolean).join(" · "),
      outcome.join(" · "), items.join(" · ")];
  });
  const reviewCookies = crossPage.pages.flatMap(page => (page.returned?.reviewCookies ?? []).map(cookie =>
    [page.auditedUrl, cookie.name, cookie.entity, label(cookie.purpose)]));
  return [
    { ...layout.heading("After rejecting on another page"), keepWithNextHeight: 80 },
    ...layout.text(`${itemCount} ${crossPage.verifiedClicks} verified clicks. Item counts measured on ${crossPage.measuredPages} pages.`, 9),
    ...(crossPage.completedWithoutCount || crossPage.incompletePages
      ? layout.text(`Completed without an item count: ${crossPage.completedWithoutCount}. Incomplete observations: ${crossPage.incompletePages}.`, 9)
      : []),
    ...(rows.length ? pdfEvidenceTable("cross-page-reject", ["Audited page and Reject page", "Choice and return", "Items observed"], rows, [220, 157, 135]) : []),
    ...(reviewCookies.length ? [
      { ...layout.heading(rejectReturnCookieHeading(report.reviewFocus)), keepWithNextHeight: 80 },
      ...pdfEvidenceTable("cross-page-review-cookies", ["Audited page", "Cookie", "Provider", "Purpose"], reviewCookies, [220, 82, 130, 80]),
    ] : []),
  ];
}

export function pdfLaterReturnEvidence(pages: NonNullable<CanonicalReportExport["siteAssessment"]>["laterRejectReturns"],
  layout: Layout, afterWithdrawal: boolean): PdfLine[] {
  if (!pages?.length) return [];
  const title = afterWithdrawal ? "Later return after withdrawal" : "Later return after Reject";
  const tablePrefix = afterWithdrawal ? "later-withdrawal-return" : "later-reject-return";
  const pageName = (url: string) => new URL(url).pathname.split("/").at(-1) || url;
  const readback = ({ cookie, manager }: { cookie: boolean | null; manager: boolean | null }, provider: string) =>
    `Cookie ${laterRejectChoiceLabel(cookie)} · ${provider} ${laterRejectChoiceLabel(manager)}`;
  const rows = pages.map(page => {
    const name = pageName(page.url);
    if (page.status === "unavailable") return [name, "Unavailable", laterReturnUnavailableLabel(page.reason, afterWithdrawal), "Unavailable"];
    const provider = page.version === "local_onetrust_reject_return.v1" ? "OneTrust" : "Klaro";
    const facts = [
      page.cookieExpiry
        ? page.cookieExpiry.onReturn === "expired"
          ? `Reject was saved in a cookie. The cookie expired before return. Undecided on return. ${page.requestCount === 0
            ? noOptionalRequestsBeforeNewChoice : "Requests observed before a new choice."}`
          : "Reject read back from the unexpired cookie on return."
        : page.localStorageChoice
        ? page.localStorageChoice.onReturn === "undecided"
          ? `Reject was saved in local storage. Undecided on return. ${page.requestCount === 0
            ? noOptionalRequestsBeforeNewChoice : "Requests observed before a new choice."}`
          : "Reject read back from local storage on return."
        : `Start: ${readback(page.start, provider)}. End: ${readback(page.end, provider)}.`,
      ...(page.cookieExpiry ? [`Cookie expiration: ${new Date(page.cookieExpiry.expiresAtMs).toISOString()}.`] : []),
      ...(page.localStorageChoice?.fixtureTtlMs !== undefined
        ? [`Fixture expiry ${formatReportSeconds(page.localStorageChoice.fixtureTtlMs)}.`] : []),
      `Consent prompt ${page.promptObserved ? "appeared" : "stayed hidden"}.`,
      `Session gap ${formatReportSeconds(page.gapMs)} · Observed for ${formatReportSeconds(page.windowMs)}.`,
      `Analytics storage before the visit: ${page.analyticsKeyBefore ? "Present" : "Absent"}.`,
      `Analytics storage on return: ${page.analyticsKeyOnReturn ? "Present" : "Absent"}.`,
    ];
    return [name, page.savedChoiceLabel, facts.join(" "), String(page.requestCount)];
  });
  const requests = pages.flatMap(page => page.status === "completed" ? page.requests.map(request => [
    pageName(page.url),
    `${request.method} ${request.resource}`,
    request.httpStatus === null ? "Unavailable" : `HTTP ${request.httpStatus}`,
    formatReportSeconds(request.startedAtMs),
  ]) : []);
  return [
    { ...layout.heading(title), keepWithNextHeight: 100 },
    ...pdfEvidenceTable(`${tablePrefix}-pages`, ["Page", "Saved choice", "Readback and observation", "Requests on return"], rows, [75, 76, 282, 79]),
    ...pdfEvidenceTable(`${tablePrefix}-requests`, ["Page", "Request", "HTTP status", "Time from return"], requests, [75, 236, 85, 116]),
  ];
}

export function pdfChoicePathEvidence(report: CanonicalReportExport, layout: Layout): PdfLine[] {
  const windows = pdfChoiceWindows(report);
  const cmpRows = report.appendix.evidenceDossier?.cmp?.audit.rows ?? [];
  if (!windows.length && !report.postAcceptObservation && !report.postRefusalObservation) return [];
  const lines: PdfLine[] = [{ ...layout.heading("Accept / Reject results"), keepWithNextHeight: 100 }];
  const records = cmpRows.flatMap(row => row.supportingEvidence?.inventory?.consentStorage ?? []);
  const executions = { accept: report.postAcceptObservation?.execution, reject: report.postRefusalObservation && "execution" in report.postRefusalObservation ? report.postRefusalObservation.execution : undefined };
  lines.push(...layout.text("Each choice was tested in a fresh, independent session. Window lengths apply to the whole session, not separately to each vendor.", 9),
    ...pdfEvidenceTable("choice-path-summary", ["Choice", "Execution", "Measured window", "Network events", "Consent record change"],
      (["accept", "reject"] as const).map(action => {
        const window = windows.find(item => item.action === action);
        const execution = executions[action];
        return [label(action), execution ? `${execution.clickCompleted ? "Click completed" : "Click incomplete"}; ${execution.consentConfirmed ? "decision confirmed" : "decision unconfirmed"}` : "Not captured",
          window ? `${formatReportSeconds(window.windowMs)}` : "Not captured",
          window ? `${window.requestCount} total; ${window.nonEssentialRequestCount} non-essential; ${window.requests.length} detailed records` : "Not captured",
          records.filter(record => record.visit.toLowerCase() === action).map(record => `${record.name}: ${record.change}`).join("; ") || "Not captured"];
      }), [48, 115, 70, 139, 140]));
  const decisions=documentChoiceDetails(report);
  if(decisions.length)lines.push(...pdfEvidenceTable("choice-verification-stages", ["Choice", "Execution status", "Initial registration", "Initial verification", "Terminal verification"], decisions, [48,116,116,116,116]),
    ...layout.text("Initial registration and terminal verification are separate stored assessments. Unknown is not failure; decision verification does not establish downstream effectiveness.",9));
  lines.push(...layout.text("Zero requests means none were observed in that bounded session; it is not a vendor-by-vendor pass or proof of future behavior. Different window lengths are not directly comparable rates. Instrumented request/write events and consent-cookie snapshots are separate measurements.", 9));
  const requests = windows.flatMap(window => window.requests.map(request => [label(window.action), `${request.vendor}; ${label(request.purpose)}`,
    `${request.hostname}${request.path}`, `+${formatReportSeconds(request.msAfterClick)} ${window.clockOrigin === "action_click" ? "after click" : window.clockOrigin === "consent_confirmation" ? "after confirmation" : "from saved session anchor"}; ${request.nonEssential ? "Non-essential" : "Other activity"}`]));
  if (requests.length) lines.push(...pdfEvidenceTable("choice-path-requests", ["Choice", "Service / purpose", "Observed request", "Timing / classification"], requests, [48, 125, 205, 134]));
  const snapshotRows = new Map<string, NonNullable<NonNullable<ReturnType<typeof readAfterRejectScoringAssessment>>["entityEvidence"]>["observations"][number]>();
  for (const finding of report.projection.unifiedFindings) {
    const evidence = readAfterRejectScoringAssessment(finding.concernContext?.afterRejectScoringAssessment);
    for (const row of evidence?.entityEvidence?.observations ?? []) if (row.kind === "cookie_snapshot") snapshotRows.set(row.evidenceRef, row);
  }
  if (snapshotRows.size) {
    lines.push(layout.heading("Post-Reject cookie snapshots"),
      ...layout.text("Cookie snapshots are sampled separately from the request window. Presence and sample time do not establish a write time or active use.", 9),
      ...pdfEvidenceTable("post-reject-cookie-snapshots", ["Cookie / domain", "Service / purpose", "Snapshot after Reject click"], [...snapshotRows.values()].map(row => [
        `${row.name}${row.hostname ? `; ${row.hostname}` : ""}`, `${row.vendor ?? row.entity ?? "Unidentified"}; ${label(row.purpose)}`, `+${formatReportSeconds(row.msAfterClick)}`,
      ]), [200, 180, 132]));
  }
  if (windows.some(window => window.requests.length < window.requestCount)) lines.push(...layout.text("Detailed request rows are a bounded sample; the summary totals include additional observed events.", 9));
  for (const [name, observation] of [["Accept", report.postAcceptObservation], ["Reject", report.postRefusalObservation]] as const) {
    if (observation?.interpretation) lines.push(...layout.text(`${name}: ${observation.interpretation}`, 9));
  }
  const timing = report.appendix.evidenceDossier?.rejectTiming;
  if (timing) lines.push(...layout.text(timing.inFlightExclusionVerified ? `Confirmed-refusal evidence: ${timing.networkRequestCount} eligible network requests and ${timing.storageWriteCount} storage writes. In-flight request chains were excluded.${timing.registrationTimeIsUpperBound ? " Confirmation time is the observed upper bound." : ""}` : "Confirmed-refusal timing was not established in this export. The click-session observations and separate cookie snapshots above remain usable.", 9));
  if (timing?.inFlightExclusionVerified) for (const request of timing.networkRequests ?? []) lines.push(...layout.text(`${request.vendor ?? "Service"}: ${request.url} started ${formatReportSeconds(request.millisecondsAfterConfirmation)} after the observed refusal confirmation.`, 9));
  const pageEvents = pdfTimingEvents(report);
  const rejectEvents = pdfRejectTimingEvents(report);
  if (pageEvents.length || rejectEvents.length) lines.push(...pdfEvidenceTable("choice-path-timing", ["Visit", "Time origin", "Observed event sequence"], [
    ...(pageEvents.length ? [["Initial page", "Page start", pageEvents.map(event => `${formatReportSeconds(event.milliseconds)}: ${event.label}`).join(" -> ")]] : []),
    ...(rejectEvents.length ? [["Reject session", "Refusal confirmation", rejectEvents.map(event => `+${formatReportSeconds(event.milliseconds)}: ${event.label}`).join(" -> ")]] : []),
  ], [80, 110, 322]));
  const expiryRows = cmpRows.filter(row => row.supportingEvidence?.inventory?.expiries?.length);
  for (const row of expiryRows) {
    lines.push(layout.heading("Consent-cookie expiry by visit"), ...layout.text(row.detail ?? "Observed expiry does not establish how long the choice remains effective.", 9),
      ...pdfEvidenceTable(`choice-expiry-${row.id}`, ["Visit / cookie", "Domain / path", "Captured / expires / remaining"], row.supportingEvidence!.inventory!.expiries!.map(item => [`${item.visit}: ${item.name}`, `Domain: ${value(item.domain)}; path: ${value(item.path)}`,
        `${new Date(item.capturedAtEpochSeconds * 1000).toISOString()} / ${new Date(item.expiresAtEpochSeconds * 1000).toISOString()} / ${(item.remainingSeconds / 86400).toFixed(2)} days`]), [150, 150, 212]));
  }
  return lines.map(line => ({ ...line, flowGroup: "consent-choice-results" }));
}
