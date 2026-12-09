import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FullSiteSelectedPage } from "./full-site-selected-page";
import { buildSinglePageResourceInventory } from "../../lib/scans/single-page-resource-inventory";
import { deriveCaliforniaRegulatoryScore } from "../../lib/scans/california-regulatory-score";
import { ReportInventorySummary } from "./report-inventory-summary";
import { FullSiteExecutiveSummary } from "./full-site-executive-summary";
import { EvidenceDirectory, SignalSnapshot } from "./report-lab/shadow-scan-report";
import { SHADOW_REPORT } from "./report-lab/shadow-report-data";

test("single-page overview uses the shared report card and keeps every retained classification in technical details", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary scannedPages={1} pending={false} score={{ value: 56, priorityReview: [], scoredPages: 1, limitedPages: 0 }} homepageVerdict="Retained page assessment" inventorySummary={<ReportInventorySummary metrics={[{ label: "Embedded content", value: 3, counts: { nonEssential: 0, review: 1, contextual: 2, essential: 0 } }]} />} />);
  assert.match(html, /Score 56 out of 100/);
  assert.doesNotMatch(html, /1 page scanned/);
  assert.match(html, /Retained page assessment/);
  for (const label of ["Non-essential", "Classification review", "Contextual", "Essential"]) assert.ok(html.includes(label));
  assert.doesNotMatch(html, /<details[^>]*open/);
  assert.doesNotMatch(html, /across your site|Site-wide scoring/);
});

test("single-page evidence keeps tracking and storage checks under one panel with their original anchors", () => {
  for (const compact of [false, true]) {
    const html = renderToStaticMarkup(<EvidenceDirectory compact={compact} report={{ ...SHADOW_REPORT, fullSite: undefined }} />);
    assert.match(html, /Detailed evidence/);
    assert.match(html, /JSON evidence/);
    assert.doesNotMatch(html, /Sitewide assessment unavailable|Verified sitewide evidence is not available|<h3>Cookies &amp; tracking<\/h3>/);
    const tracking = html.slice(html.indexOf('class="group/tracking'), html.indexOf('class="group/policy'));
    assert.match(tracking, /<h3>Tracking &amp; embeds<\/h3>/);
    for (const row of [...SHADOW_REPORT.trackingExternalRows, ...SHADOW_REPORT.preConsentRuntimeRows]) {
      assert.ok(tracking.includes(`id="evidence-row-${row.id}"`), row.id);
    }
  }
});

test("unavailable detailed checks explain coverage and link to the resource inventory only when present", () => {
  const report = { ...SHADOW_REPORT, reviewFocus: "ccpa_cpra" as const, fullSite: undefined, privacyAuditEvidence: undefined,
    consentRows: [], gdprTransparencyRows: [], preConsentRuntimeRows: [], trackingExternalRows: [], adTechDetails: [] };
  for (const hasResourceInventory of [false, true]) {
    const html = renderToStaticMarkup(<EvidenceDirectory compact report={report} hasResourceInventory={hasResourceInventory} />);
    for (const subject of ["tracking, embed, and browser storage", "policy and disclosure"]) {
      assert.ok(html.includes(`Detailed ${subject} checks are unavailable for this visit.`), subject);
    }
    assert.equal((html.match(/href="#report-resource-inventory"/g) ?? []).length, hasResourceInventory ? 1 : 0);
  }
});


test("single-page snapshots omit Starting page context and the visible score label", () => {
  const report = { ...SHADOW_REPORT, fullSite: undefined };
  const html = renderToStaticMarkup(<SignalSnapshot report={report} />);
  assert.match(html, /Signal Snapshot/);
  assert.doesNotMatch(html, /Starting page|Homepage only/);
  for (const reviewFocus of ["gdpr_eprivacy", "ccpa_cpra"] as const) {
    const overview = renderToStaticMarkup(<FullSiteExecutiveSummary reviewFocus={reviewFocus} pending={false} scannedPages={1} score={{value:71,priorityReview:[],scoredPages:1}} />);
    assert.doesNotMatch(overview, />Page score<|>California page score<|>California score<|>Score</);
  }
});

test("a discovered page omits the homepage snapshot and evidence directory in both postures, even with limited evidence", () => {
  const { id, url } = SHADOW_REPORT.scan;
  const inventory = buildSinglePageResourceInventory(id, [], [], []);
  const emptyActivity = { measuredPages: 0, partialPages: 0, flaggedItems: 0 };
  const page = {
    url, score: 58, california: deriveCaliforniaRegulatoryScore({assessment: null, checklistRows: [], unifiedFindings: []}),
    assessment: null, inventory, overview: inventory.requestMetric?.overview, findings: [], coverage: undefined,
    timeline: { pageId: id, url, events: [], accept: null, reject: null, gpc: null },
    tiles: { ccpa_cpra: [], gdpr_eprivacy: [] }, gpcResourceInventory: null,
    actionInventories: { accept: null, reject: null }, formRows: [], formsLimited: true, afterAcceptLimited: false,
    activity: { accept: emptyActivity, reject: emptyActivity, gpc: { measuredPages: 0, partialPages: 0, classifiedRequests: 0 } },
    startedAt: "2026-08-24T00:00:00Z", completedAt: "2026-08-24T00:01:00Z", retainedRows: SHADOW_REPORT.preConsentRuntimeRows,
  };
  for (const focus of ["gdpr_eprivacy", "ccpa_cpra"] as const) {
    for (const evidenceReport of [SHADOW_REPORT, null]) {
      const html = renderToStaticMarkup(<FullSiteSelectedPage page={{...page, evidenceReport}} url={url} focus={focus} />);
      assert.doesNotMatch(html, /signal-snapshot|Signal snapshot/i);
      assert.doesNotMatch(html, /aria-label="Consent controls"/);
      assert.doesNotMatch(html, /Detailed evidence ↓/);
      assert.doesNotMatch(html, /id="evidence"|href="#cmp-details"|href="#evidence"/);
      assert.doesNotMatch(html, /Detailed evidence/i);
      assert.match(html, /id="report-overview"/);
      assert.match(html, /Findings and review items on this page/);
    }
  }
});

test("the site overview identifies its snapshot as homepage evidence in both review modes", () => {
  for (const reviewFocus of ["ccpa_cpra", "gdpr_eprivacy"] as const) {
    const html = renderToStaticMarkup(<SignalSnapshot siteOverview report={{ ...SHADOW_REPORT, reviewFocus }} />);
    assert.match(html, /Homepage only/);
    assert.match(html, /Consent controls/);
    assert.doesNotMatch(html, /Detailed evidence ↓/);
    assert.ok(html.includes(reviewFocus === "ccpa_cpra" ? "California coverage" : "GDPR/ePrivacy coverage"));
  }
});


test("a crawl snapshot distinguishes action-proven controls from an unconfirmed Options control", () => {
  const html = renderToStaticMarkup(<SignalSnapshot report={{ ...SHADOW_REPORT, consentVendor: "Klaro",
    controls: { accept: "Observed", reject: "Observed", options: "Unknown" },
    crawlControlEvidence: { verifiedActions: ["accept", "reject"] } }} />);
  assert.match(html, /2 of 3 observed/);
  assert.match(html, /Options<[^]*?Unconfirmed</);
  assert.match(html, /Verified on this page during the Accept and Reject tests/);
  assert.doesNotMatch(html, /Initial visit · first layer|Detailed evidence ↓/);
});
