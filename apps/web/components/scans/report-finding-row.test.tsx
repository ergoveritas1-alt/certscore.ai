import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FindingRow } from "./report-finding-row";
import { SitePriorityReview } from "./site-priority-review";
import { FindingRow as AlternateFindingRow } from "../scanso2/report-finding-row";
import { evidenceRowAnchor, findingEvidenceAnchor } from "../../lib/scans/report-evidence-navigation";
import { REGULATORY_PREVIEW_FINDINGS, ACCESSIBILITY_PREVIEW } from "../../app/dev-fixtures/regulatory-review/preview-data";
import { withdrawalFindingId } from "../../lib/scans/withdrawal-report";

test("a top issue orders affected pages and items, recommended fixes, then JSON evidence", () => {
  const page = { id: "home", url: "https://example.com/", homepage: true };
  const html = renderToStaticMarkup(<FindingRow priority pages={[page]} observations={[{ id: "affected-area", title: "Affected area", summary: "Observed item", pages: [page] }]} finding={{
    id: "regulatory_gap__gdpr_eprivacy__privacy_notice_availability", title: "Privacy policy not found", rank: 1,
    summary: "Completed discovery did not identify a policy.", status: "Potential gap", focus: "", vendors: [],
    evidence: ["Retained discovery evidence"], evidenceJson: {}, correctionSteps: ["Publish a privacy policy.", "Link it from the scanned page."],
  }}/>);
  assert.match(html, /href="#evidence-row-privacy_notice_availability"/);
  assert.ok(html.indexOf("Affected pages") < html.indexOf("Affected area"));
  assert.ok(html.indexOf("Affected area") < html.indexOf("Recommended fixes"));
  assert.ok(html.indexOf("Retained discovery evidence") < html.indexOf("Recommended fixes"));
  assert.ok(html.indexOf("Publish a privacy policy.") < html.indexOf("JSON evidence"));
  assert.ok(html.indexOf("Publish a privacy policy.") < html.indexOf("Link it from the scanned page."));
  assert.doesNotMatch(html, />Correction steps</);
  const fixes = html.match(/<details\b([^>]*)aria-label="Recommended fixes"[^>]*>(.*?)<\/details>/s);
  assert.ok(fixes, "recommended fixes use a disclosure");
  assert.doesNotMatch(fixes[1]!, /\bopen(?:=|\s|$)/, "fixes start collapsed");
  const summaries = [...html.matchAll(/<summary\b([^>]*)>(.*?)<\/summary>/gs)];
  const fixesSummary = summaries.find(match => match[2]!.includes("Recommended fixes"))!;
  const jsonSummary = summaries.find(match => match[2]!.includes("JSON evidence"))!;
  assert.equal(fixesSummary[1], jsonSummary[1], "fixes and JSON evidence share the same summary layout");
});

test("navigation supports grouped accessibility and specialized canonical findings", () => {
  assert.equal(findingEvidenceAnchor("accessibility_priority_group", "accessibility"), "accessibility-evidence");
  assert.equal(findingEvidenceAnchor("site_integrity_cms_security"), "cms-security-evidence");
  assert.equal(findingEvidenceAnchor("form_data_unexpected_destination"), "form-destination-evidence");
  assert.equal(findingEvidenceAnchor("acceptance_signal_contradicts_action"), "consent-review-evidence");
  assert.equal(findingEvidenceAnchor("unmapped"), "evidence");
  assert.equal(evidenceRowAnchor("pre_consent_cookies_storage"), "evidence-row-pre_consent_cookies_storage");
});

test("priority cards show a specific reader summary and retain canonical assessment detail in both report variants", () => {
  const summary = "Partial support from scan evidence; An obsolete EU-US Privacy Shield reference was observed. The current transfer basis was not established by this scan.";
  const finding = {
    id: "regulatory_gap__gdpr_eprivacy__international_transfers_disclosure",
    title: "Outdated transfer framework referenced", rank: 1, summary,
    status: "Partial concern" as const, focus: "", vendors: [], evidence: ["Policy excerpt retained"], evidenceJson: {}, correctionSteps: [],
  };
  for (const Row of [FindingRow, AlternateFindingRow]) {
    const priorityHtml = renderToStaticMarkup(<Row priority finding={finding}/>);
    assert.match(priorityHtml, /An obsolete EU-US Privacy Shield reference was observed\. Scan evidence only partially supports this finding\./);
    assert.match(priorityHtml, /Assessment detail: <\/span>Partial support from scan evidence;/);
    const ordinaryHtml = renderToStaticMarkup(<Row finding={finding}/>);
    assert.doesNotMatch(ordinaryHtml, /Assessment detail:/);
    assert.match(ordinaryHtml, /Partial support from scan evidence;/);
  }
});


test("all priority issues have context, including accessibility, and GPC detail does not repeat unavailable diagnostics", () => {
  const base = { title: "Accessibility issues", rank: 1, summary: "Review retained WCAG examples.", status: "Observed" as const,
    focus: "", vendors: [], evidence: [], evidenceJson: {}, correctionSteps: [] };
  for (const id of ["accessibility_priority_group", "unmapped_priority"]) {
    const html = renderToStaticMarkup(<FindingRow priority finding={{ ...base, id }} />);
    assert.match(html, /Why it matters:/);
    if (id === "accessibility_priority_group") assert.match(html, /assistive technology/);
  }
  const html = renderToStaticMarkup(<FindingRow priority finding={{ ...base, id: "gpc_response",
    summary: "GPC was observed on the main-document request and browser property. The CMP's sale/sharing opt-out state was unavailable. Paired activity comparison: indeterminate." }} />);
  assert.match(html, /GPC delivery was verified/);
  assert.doesNotMatch(html, /indeterminate|state was unavailable|Assessment detail:/);
});


test("combined opt-out findings stay compact in the report flow with GPC evidence collapsed",()=>{
  const summary="Advertising observed with no identified opt-out and a conflicting GPC response.";
  const html=renderToStaticMarkup(<SitePriorityReview pending={false} sitewideAvailable scannedPages={1} reviewFocus="ccpa_cpra" findings={[{
    id:"california_privacy_choice_not_observed",rank:1,title:"Potential failure of California opt-out rights",summary,
    status:"Partial concern",priority:"high",pages:[],evidence:[],correctionSteps:[],
    evidenceJson:{combinedGpcAssessment:{fixture:true},combinedGpcFacts:[{label:"GPC signal",value:"Observed on the page request and in the browser"}],
      combinedGpcVendors:["Fixture Ads · first observed +200 ms from GPC visit start"],scoreEffects:[{deductionPoints:15}]},
  }]} />);
  const details=html.match(/<details\b([^>]*)aria-label="GPC evidence · …"[^>]*>(.*?)<\/details>/s);
  assert.ok(details,"GPC has an obvious expander");assert.doesNotMatch(details[1]!,/\bopen(?:=|\s|$)/);
  assert.match(details[2]!,/GPC signal/);assert.match(details[2]!,/Fixture Ads/);
  assert.match(html,/Visitors need a usable choice that reaches advertising recipients\./);
  assert.equal(html.split(summary).length-1,1,"Summary appears once in the finding");
  assert.doesNotMatch(html,/Review the business’s activities|Assessment detail:|deductionPoints|scoreEffects|15 points|deduct/i);
});

test("GDPR/ePrivacy citations appear under the title outside the finding disclosure", () => {
  const finding = REGULATORY_PREVIEW_FINDINGS.find(row => row.evidenceJson.topicId === "post-refusal")!;
  const html = renderToStaticMarkup(<FindingRow priority finding={{ ...finding, focus: "", vendors: [] }} pages={finding.pages} />);
  const header = html.slice(0, html.indexOf("<summary"));
  assert.match(header, /<h3[^>]*>HubSpot and LinkedIn activity after Reject<\/h3><span[^>]*>1 affected page<\/span><\/div><div role="group" aria-label="Relevant law"/);
  assert.match(header, /<button[^>]*popoverTarget="[^"]+"[^>]*>ePrivacy Art\. 5\(3\)<\/button>/i);
  assert.match(header, /<button[^>]*>GDPR Arts\. 6–7<\/button>/);
  assert.doesNotMatch(header, /Starting page|CCPA|11 CCR/);
  assert.match(html, /Affected pages[\s\S]*example\.com\/[\s\S]*Starting page/);
  assert.match(html, /Regulatory applicability/);
  assert.match(html, /Related enforcement/);
});

test("California GPC prioritizes an exact statute and signal regulation and retains the extra opt-out provision", () => {
  const finding = REGULATORY_PREVIEW_FINDINGS.find(row => row.id === "gpc_response")!;
  const html = renderToStaticMarkup(<FindingRow priority reviewFocus="ccpa_cpra" finding={{ ...finding, focus: "", vendors: [] }} />);
  const header = html.slice(0, html.indexOf("<summary"));
  const expanded = html.slice(html.indexOf("<summary"));
  assert.match(header, /<button[^>]*>CCPA §1798\.135<\/button>/);
  assert.match(header, /<button[^>]*>11 CCR §7025<\/button>/);
  assert.match(header, /20260101_ccpa_statute\.pdf#page=15/);
  assert.match(header, /ccpa_statute_eff_20260101\.pdf#page=44/);
  assert.doesNotMatch(header, /7026|GDPR|ePrivacy/);
  assert.match(expanded, /Additional references[\s\S]*11 CCR §7026/);
  assert.doesNotMatch(expanded, /CCPA §1798\.135|11 CCR §7025/);
});

test("technical references require a supported mapping in the selected mode or a matching retained rule", () => {
  const transport = REGULATORY_PREVIEW_FINDINGS.find(row => row.evidenceJson.topicId === "transport")!;
  const collection = REGULATORY_PREVIEW_FINDINGS.find(row => row.id === "california_collection_review")!;
  const render = (finding: SiteFinding, reviewFocus: "gdpr_eprivacy" | "ccpa_cpra") =>
    renderToStaticMarkup(<FindingRow priority reviewFocus={reviewFocus} finding={{ ...finding, focus: "", vendors: [] }} />);
  assert.match(render(transport, "gdpr_eprivacy"), /<button[^>]*>GDPR Art\. 32<\/button>/);
  assert.doesNotMatch(render(transport, "ccpa_cpra"), /Relevant law|GDPR Art\. 32/);
  const gpcCollection = render({ ...collection, title: "Non-essential activity under GPC" }, "ccpa_cpra");
  assert.match(gpcCollection, /Relevant law[\s\S]*CCPA §1798\.120[\s\S]*11 CCR §7025/);
  assert.match(gpcCollection, /people may still be tracked after opting out/);
  const rejectCollection = render({ ...collection, title: "Non-essential activity after Reject click" }, "ccpa_cpra");
  assert.doesNotMatch(rejectCollection, /Relevant law|§7025/);
  assert.match(render(ACCESSIBILITY_PREVIEW, "ccpa_cpra"), /Relevant standard[\s\S]*WCAG SC 1\.4\.3[\s\S]*WCAG22\/#contrast-minimum/);
  assert.doesNotMatch(render({ ...ACCESSIBILITY_PREVIEW, evidenceJson: { presentationGroup: "accessibility" } }, "gdpr_eprivacy"), /Relevant standard/);
});

type SiteFinding = (typeof REGULATORY_PREVIEW_FINDINGS)[number];

test("the withdrawal finding links to Article 7(3) in GDPR review", () => {
  const finding = { ...REGULATORY_PREVIEW_FINDINGS[0]!, id: withdrawalFindingId, title: "Consent withdrawal was reversed", focus: "", vendors: [] };
  const eu = renderToStaticMarkup(<FindingRow priority reviewFocus="gdpr_eprivacy" finding={finding} />);
  const ca = renderToStaticMarkup(<FindingRow priority reviewFocus="ccpa_cpra" finding={finding} />);
  assert.match(eu, /Relevant law[\s\S]*GDPR Art\. 7\(3\)[\s\S]*eur-lex\.europa\.eu\/eli\/reg\/2016\/679\/oj\/eng#art_7/);
  assert.doesNotMatch(ca, /Relevant law|GDPR Art\. 7\(3\)/);
});

test("California priority findings show reviewed provisions and explain the scope of a Reject mismatch", () => {
  const render = (id: string, reviewFocus: "ccpa_cpra" | "gdpr_eprivacy" = "ccpa_cpra") =>
    renderToStaticMarkup(<FindingRow priority reviewFocus={reviewFocus} finding={{
      ...REGULATORY_PREVIEW_FINDINGS[0]!, id, focus: "", vendors: [],
    }} />);
  const mismatchId = "california_cross_page_reject_return_mismatch";
  const mismatch = render(mismatchId);
  assert.match(mismatch, /Relevant law[\s\S]*CCPA §1798\.120[\s\S]*11 CCR §7026/);
  assert.match(mismatch, /Confirm that the tested Reject control communicates a California sale or sharing opt-out/);
  assert.doesNotMatch(render(mismatchId, "gdpr_eprivacy"), /CCPA §1798\.120|11 CCR §7026/);

  const policyDate = render("california_policy_revision_date_review");
  assert.match(policyDate, /CCPA §1798\.130\(a\)\(5\)[\s\S]*11 CCR §7011\(e\)\(4\)/);
  assert.match(policyDate, /20260101_ccpa_statute\.pdf#page=14/);
  assert.match(policyDate, /ccpa_statute_eff_20260101\.pdf#page=24/);
  assert.match(render("california_personal_data_transport_security"), /California Civil Code §1798\.100\(e\)/);
});

test("California collection evidence links identify the visits behind the finding", () => {
  const id = "california_collection_review";
  assert.equal(findingEvidenceAnchor(id), "evidence");
  assert.equal(findingEvidenceAnchor(id, undefined, "Non-essential activity after Reject click"), "consent-review-evidence");
  const html = renderToStaticMarkup(<FindingRow priority finding={{
    ...REGULATORY_PREVIEW_FINDINGS[0]!, id, rank: 1, focus: "CCPA/CPRA", vendors: [], title: "Non-essential activity after Reject click and under GPC",
  }} />);
  assert.match(html, /id="collection-review-visit-evidence"/);
  assert.match(html, /href="#gpc-evidence"/);
  assert.match(html, /href="#consent-review-evidence"/);
});
