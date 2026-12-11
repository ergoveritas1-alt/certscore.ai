import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildSiteAssessmentSummary, FullSiteExecutiveSummary } from "./full-site-executive-summary";
import { deriveCanonicalOverallScoreExplanationForReport } from "../../server/scans/canonical-overall-score";
import { deriveGdprEprivacyCoveragePolicyOutcomes } from "../../lib/scans/gdpr-eprivacy-coverage-policy";
import { deriveGdprEprivacyCoverageChecklist } from "../../lib/scans/gdpr-eprivacy-coverage-checklist";
import { buildSitePriorityReview } from "../../lib/scans/full-site-priority-review";
import { buildExecutiveOverview } from "./report-lab/executive-overview-copy";
import { FullSiteChoiceSummary } from "./full-site-choice-summary";
import { CrawlReportScope, ReportScopeSelect } from "./full-site-report-scope";
import { ConsentTrackingSummary } from "./consent-tracking-summary";
import { buildConsentTrackingOverview, type ConsentTrackingTile } from "../../lib/scans/consent-tracking-overview";
import { SHADOW_REPORT } from "./report-lab/shadow-report-data";

const score = {version: "test", value: 29, assessedNonEssentialStorage: 9, scoredPages: 10, limitedPages: 0, scope: "Retained evidence", priorityReview: [], sources: []};

function consentTileMarkup(html: string, id: ConsentTrackingTile["id"]) {
  const tile = html.match(new RegExp(`<(button|div)\\b[^>]*\\bid="[^"]+-${id}"[^>]*>[\\s\\S]*?</\\1>`))?.[0];
  assert.ok(tile, `Expected the ${id} consent tile`);
  return tile;
}

test("the recorded before-consent panel shows identified services without a redundant status", () => {
  const html = renderToStaticMarkup(<ConsentTrackingSummary initialTile="before" tiles={[
    { id: "before", label: "Before consent", state: "recorded", unit: "flagged items",
      count: 1, breakdown: { nonEssential: 1 }, services: ["FullStory"] },
  ]} />);
  assert.match(html, /Before consent<\/h4>.*Identified services.*FullStory/);
  assert.doesNotMatch(html, /Recorded/);
});

test("a verified withdrawal reversal is visible when the request count is unavailable", () => {
  const html = renderToStaticMarkup(<ConsentTrackingSummary crawl initialTile="accept" tiles={[
    { id: "accept", label: "After Accept", state: "recorded", unit: "flagged items", count: 2 },
  ]} withdrawal={{ itemCount: null, measuredPages: 0, incompletePages: 1, pages: [{
    pageId: "page", auditedUrl: "https://example.test/", status: "incomplete", reason: "withdrawal_changed",
    readback: { cookie: false, manager: null }, terminalReadback: { cookie: true, manager: null },
    readbackLabel: "One or more optional services switched back on after verified withdrawal",
    confirmedAtMs: 30, windowMs: 8000, extended: false, itemCount: null, requests: [],
  }] }} />);
  assert.match(consentTileMarkup(html, "accept"), />Reversed<\/span>[\s\S]*>Withdrawal<\/span>/);
  assert.match(html, /No verified request count/);
  assert.match(html, /optional services switched back on after verified withdrawal/);
});

test("retained baseline counts appear in the normal report when the distinct summary is missing", () => {
  const tiles = buildConsentTrackingOverview({ scan: SHADOW_REPORT.scan, inventorySummary: [
    { label: "Requests", value: 25, counts: { nonEssential: 12, review: 12, contextual: 1, essential: 0 } },
    { label: "Cookies & storage", value: 10, counts: { nonEssential: 9, review: 1, contextual: 0, essential: 0 } },
  ] }, "ccpa_cpra");
  const before = tiles.find(tile => tile.id === "before");
  assert.ok(before);
  assert.equal(before.count, null);
  assert.equal(before.state, "partial");
  const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[before]} />);
  assert.match(html, /Partial inventory.*Non-essential · 12 requests · 9 cookies &amp; storage/);
  assert.match(html, /<button id="[^"]+-before" type="button" aria-expanded="false"/);
});

test("the consent overview displays missing counts as NA, plain form counts, and visible classification markers", () => {
  const tiles = renderToStaticMarkup(<ConsentTrackingSummary tiles={[
    { id: "before", label: "Before choice", count: 0, unit: "flagged items", state: "recorded", breakdown: { nonEssential: 0, review: 0 } },
    { id: "accept", label: "After Accept", count: 44, unit: "flagged items", state: "partial", breakdown: { nonEssential: 44 } },
    { id: "reject", label: "After Reject", count: null, unit: "flagged items", state: "unavailable" },
    { id: "forms", label: "Forms", count: 1, unit: "observed forms", state: "partial" },
  ]} />);
  assert.match(consentTileMarkup(tiles, "reject"), /title="No verified count"[^>]*>NA</);
  assert.match(consentTileMarkup(tiles, "before"), /title="0">0</);
  assert.match(consentTileMarkup(tiles, "forms"), /title="1">1</);
  const accept = consentTileMarkup(tiles, "accept");
  assert.match(accept, /title="44">44</);
  assert.match(accept, /title="44 non-essential">44 non-essential</);
  assert.doesNotMatch(tiles, />(?:flagged items|observed forms)<\/span>/);
  assert.doesNotMatch(tiles, /title="0 non-essential"|title="0 review"/);
  assert.doesNotMatch(tiles, /Unavailable|≥|>Partial</);
});

test("positive flagged totals show only positive classification subcounts", () => {
  const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[
    { id: "before", label: "Before consent", count: 2, unit: "flagged items", state: "recorded", breakdown: { nonEssential: 0, review: 2 } },
  ]} />);
  assert.doesNotMatch(html, /title="0 non-essential"/);
  assert.match(html, /title="2 review">2 review</);
});

test("consent tiles showing zero or NA are static even when details are retained", () => {
  const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[
    { id: "forms", label: "Forms", count: null, unit: "observed forms", state: "partial", notes: ["After Accept form capture was limited."] },
    { id: "opt-out", label: "After Opt-out", count: 0, unit: "responses", state: "recorded", evidence: "privacy" },
    { id: "services", label: "Services", count: 3, unit: "identified services", state: "recorded" },
    { id: "accept", label: "After Accept", count: null, unit: "requests", state: "partial", notes: ["The target changed during capture."] },
    { id: "before", label: "Before consent", count: 0, unit: "requests", state: "recorded", metrics: [{ label: "Distinct requests", value: 0 }] },
    { id: "reject", label: "After Reject", count: 2, unit: "requests", state: "recorded", metrics: [{ label: "Distinct requests", value: 2 }] },
  ]} />);

  for (const id of ["forms", "opt-out", "services", "accept", "before"] as const) {
    const tile = consentTileMarkup(html, id);
    assert.match(tile, /^<div\b/);
    assert.doesNotMatch(tile, /<svg|aria-expanded/);
  }
  assert.match(html, /<button id="[^"]+-reject" type="button" aria-expanded="false"[^>]*>.*?<svg/);
});

test("GPC captions never expand a zero-count tile and each zero classification is hidden", () => {
  for (const [nonEssential, review] of [[0, 0], [1, 0], [0, 1]] as const) {
    const count = nonEssential + review;
    const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[{
      id: "gpc", label: "GPC enabled", count, unit: "classified requests", state: "recorded",
      caption: "Classified requests during the GPC visit", breakdown: { nonEssential, review },
    }]} />);
    assert.equal(/<button id="[^"]+-gpc"/.test(html), count > 0);
    assert.equal(html.includes('title="1 non-essential"'), nonEssential > 0);
    assert.equal(html.includes('title="1 review"'), review > 0);
    assert.doesNotMatch(html, /title="0 (?:non-essential|review)"/);
  }
});

test("the GPC tile shows one total across both measured GPC request categories", () => {
  const tile = { id: "gpc", label: "GPC enabled", count: null, unit: "flagged items", state: "unavailable" } as const;
  const activity = { baselineRequests: 24, gpcRequests: 18, baselineServices: 1, gpcServices: 1 };
  const analytics = { baselineRequests: 1, gpcRequests: 1, baselineServices: 1, gpcServices: 1 };
  const observed = {
    ...tile,
    gpcWindow: { durationMs: 5000, activity: { advertisingMarketing: activity, analyticsReplay: analytics } },
    gpcSignal: { received: true, choices: [], visibleAcknowledgment: false },
  };
  for (const itemInventory of [{}, { state: "partial" as const, count: 13, breakdown: { nonEssential: 2, review: 11 } }]) {
    const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[{ ...observed, ...itemInventory }]} />);
    assert.match(html, /<button id="[^"]+-gpc"[^>]*aria-expanded="false"/);
    assert.match(html, /title="19"[^>]*>19<\/span><\/span><\/button>/);
    assert.doesNotMatch(html, /Analytics &amp; session replay requests?/);
    assert.doesNotMatch(html, /≥|title="2 non-essential"|title="11 review"|>13<|>NA</);
  }
  for (const analyticsRequests of [0, 2]) {
    const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[{
      ...observed, gpcWindow: { ...observed.gpcWindow, activity: {
        advertisingMarketing: { ...activity, gpcRequests: 0 },
        analyticsReplay: { ...analytics, gpcRequests: analyticsRequests },
      } },
    }]} />);
    assert.ok(html.includes(`title="${analyticsRequests}">${analyticsRequests}</span></span></button>`));
  }
  assert.doesNotMatch(renderToStaticMarkup(<ConsentTrackingSummary tiles={[tile]} />), /GPC enabled/);
});

test("the storage tile shows the distinct total without a classification caption", () => {
  const tile = { id: "storage", label: "Cookies & storage", count: 14, unit: "distinct items",
    state: "recorded", storageReviewCount: 3 } as const; // A previously saved tile.
  const html = renderToStaticMarkup(<ConsentTrackingSummary tiles={[tile]} />);
  assert.match(html, /title="14">14</);
  assert.doesNotMatch(html, />distinct items</);
  assert.doesNotMatch(html, /3 need classification review/);
});

test("page and site scores preserve findings without displaying deduction amounts", () => {
  for (const complete of [true, false]) {
    const coverageOutcomes = deriveGdprEprivacyCoveragePolicyOutcomes({ scanCompleted: true, coverageLimited: false,
      runtimeArtifacts: { policyDisclosureSummary: { privacyPolicyPresent: false }, policySurfaceInspection: { coverageStatus: complete ? "complete" : "limited",
        inspectionCompleted: complete, linkDiscoveryCoverageStatus: complete ? "complete" : "limited",
        documentRetrievalCoverageStatus: "insufficient", limitationKeys: complete ? [] : ["inspection_incomplete"],
        observedSurfaceTypes: [], outcome: "no_privacy_policy_observed_complete_coverage", privacyPolicyObserved: false } },
      snapshot: { privacy_policy_present: false } });
    const checklistRows = deriveGdprEprivacyCoverageChecklist({ scanCompleted: true, coverageLimited: false,
      coverageOutcomes, unifiedFindings: [] }).filter(row => row.id === "privacy_notice_availability");
    const explanation = deriveCanonicalOverallScoreExplanationForReport({ scanRecord: { runtimeArtifacts: null },
      checklistRows, unifiedFindings: [] });
    assert.equal(explanation?.score ?? null, complete ? 91 : null);
    assert.equal(explanation?.totalPolicyDeductionPoints ?? 0, complete ? 9 : 0);
    const priorityReview = buildSitePriorityReview(checklistRows, []);
    const homepageVerdict = buildExecutiveOverview({ findings: priorityReview });
    for (const scannedPages of [1, 10]) {
      const html = renderToStaticMarkup(<FullSiteExecutiveSummary pending={false} scannedPages={scannedPages}
        homepageVerdict={homepageVerdict}
        score={{ ...score, priorityReview, value: explanation?.score ?? null, deductions: explanation?.deductions }} />);
      assert.doesNotMatch(html, /privacy-policy-score-deduction|−9 points/);
      const highlights = html.match(/Assessment highlights<\/h3><p[^>]*>(.*?)<\/p>/)?.[1];
      assert.ok(highlights);
      if (complete) assert.match(highlights, /Privacy policy not found/);
      else assert.doesNotMatch(highlights, /Privacy policy not found/);
    }
    const unscored = renderToStaticMarkup(<FullSiteExecutiveSummary pending={false} scannedPages={10}
      score={{ ...score, value: null, deductions: explanation?.deductions }} />);
    assert.doesNotMatch(unscored, /privacy-policy-score-deduction/);
  }
});

test("site highlights preserve the missing-policy finding without changing ranks", () => {
  const priorities = Object.freeze([
    ...Array.from({ length: 4 }, (_, index) => Object.freeze({ id: `issue_${index}`, title: `Issue ${index + 1}` })),
    Object.freeze({ id: "regulatory_gap__gdpr_eprivacy__privacy_notice_availability", title: "Privacy policy not found" }),
  ]);
  const summary = buildSiteAssessmentSummary(priorities, 10);
  assert.match(summary, /Privacy policy not found/);
  assert.match(summary, /within the assessed scope/);
  assert.equal(priorities[0]?.id, "issue_0");
});

test("site paragraphs prioritize meaning and action while preserving the lead's qualifications", () => {
  const summary = buildSiteAssessmentSummary([
    { title: "Classified non-essential pre-consent storage", summary: "5 storage items were observed before consent. Direct write-level timing was captured for 2.", correctionSteps: ["Review the classified storage and its consent requirements."] },
    { title: "Decline consent control", summary: "No observable refusal path was retained." },
  ], 10);
  assert.match(summary, /5 storage items were observed before consent/);
  assert.match(summary, /Direct write-level timing was captured for 2/);
  assert.match(summary, /Review the classified storage and its consent requirements/);
  assert.match(summary, /“Decline consent control”: No observable refusal path was retained/);
  assert.doesNotMatch(summary, /all 10 pages|priority issues across/);
});

test("site score and coverage influence significance without inventing a finding", () => {
  assert.equal(buildSiteAssessmentSummary([], 10, { score: 100, coverage: { state: "complete" } }), "No priority issues were identified in the assessed evidence.");
  const limited = buildSiteAssessmentSummary([], 10, { score: 100, coverage: { state: "limited" } });
  assert.equal(limited, "No priority findings are available from this visit.");
  assert.doesNotMatch(limited, /all clear|compliant|safe/);
  const poor = buildSiteAssessmentSummary([{ title: "Projected issue", status: "Potential gap" }], 10, { score: 35 });
  assert.match(poor, /^“Projected issue”/);
  assert.doesNotMatch(poor, /compliant|no issues/);
});

test("executive score uses the full-site projection while homepage context remains scoped", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={score} pending={false} scannedPages={10} homepageVerdict="Retained homepage assessment." snapshot={<p>Consent controls</p>} />);
  assert.match(html, /Site score 29 out of 100/);
  assert.match(html, /10 pages scanned/);
  assert.match(html, /Consent controls/);
  assert.match(html, /Assessment highlights/);
  assert.doesNotMatch(html, /Retained homepage assessment|10 assessed/);
  assert.doesNotMatch(html, /benchmark/i);
  assert.doesNotMatch(html, /Diagnostic score|62 out of 100/);
});

test("pending site assessment never borrows a homepage score or claims no issues", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={null} pending scannedPages={1} homepageVerdict="Homepage assessment already ready." />);
  assert.match(html, /Score awaiting scored evidence/);
  assert.match(html, /page score will appear/i);
  assert.doesNotMatch(html, /No priority issues|0 priority issues|out of 100/);
});

test("a completed report waiting for its saved sitewide result does not claim assessment is running", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={null} pending loadingSavedResult scannedPages={null} />);
  assert.match(html, /Loading saved assessment/);
  assert.match(html, /sitewide score will appear when the saved result loads/);
  assert.doesNotMatch(html, /Assessment in progress|Waiting for page outcomes|Page evidence is still being assessed/);
});

test("a terminal unavailable score stays unavailable", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={null} pending={false} scannedPages={10} />);
  assert.match(html, /Site-wide scoring is unavailable/);
  assert.doesNotMatch(html, /Assessment in progress/);
});

test("one scanned page shows only the single page assessment", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={{...score,scoredPages:1}} pending={false} scannedPages={1} homepageVerdict="Retained single-page verdict." />);
  assert.match(html,/Score 29 out of 100/);
  assert.doesNotMatch(html,/>Page score</);
  assert.match(html,/Assessment highlights/);
  assert.doesNotMatch(html,/1 page scanned/);
  assert.doesNotMatch(html,/1 page assessed/);
  assert.match(html,/Retained single-page verdict/);
  assert.doesNotMatch(html,/>Site score</);
  assert.doesNotMatch(html,/<h3[^>]*>Site assessment/);
});

test("executive overview does not render a separate assessment coverage note", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={score} pending={false} scannedPages={10} homepageVerdict="Retained homepage assessment." />);
  assert.doesNotMatch(html, /Assessment coverage:/);
});

test("completed clean score omits the redundant scope paragraph", () => {
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary score={{...score,value:100,scoredPages:4}} pending={false} scannedPages={4} />);
  assert.match(html, /Site score 100 out of 100/);
  assert.match(html, /0 priority issues/);
  assert.doesNotMatch(html, /Scope:/);
  assert.doesNotMatch(html, /network requests need classification review/);
  assert.doesNotMatch(html, /does not mean every policy topic was confirmed/);
});

test("empty California capture remains unscored without a global failure headline", () => {
  const html=renderToStaticMarkup(<FullSiteExecutiveSummary pending={false} scannedPages={1}
    reviewFocus="ccpa_cpra" score={{...score,priorityReview:[]}}
    californiaScore={{policyVersion:"california-regulatory-posture.v9",score:null,scope:"starting_page",coverage:"limited",assessmentSourceHash:null,deductions:[]}} />);
  assert.match(html,/California privacy review/);
  assert.match(html,/California score unavailable for this scan/);
  assert.doesNotMatch(html,/0 CCPA\/CPRA issues|No CCPA\/CPRA priority issues|out of 100/);
});

test("partial California empty assessments link the checks without a global failure headline",()=>{
  const html=renderToStaticMarkup(<FullSiteExecutiveSummary score={score} pending={false} scannedPages={4} reviewFocus="ccpa_cpra" />);
  assert.match(html,/View the California privacy checks in/);
  assert.match(html,/href="#evidence"[^>]*>Detailed evidence<\/a>/);
  assert.doesNotMatch(html,/No CCPA\/CPRA priority issues were identified/);
});


test("completed 86-point report with partial California checks keeps its result and scoped review",()=>{
  const reviewCoverage={families:[{assessmentState:"completed",status:"review"},...Array(4).fill({assessmentState:"partial",status:"review"}),{assessmentState:"limited",status:"limited"}]} as NonNullable<import("../../lib/scans/california-regulatory-score").CaliforniaRegulatoryScore["reviewCoverage"]>;
  const californiaScore={policyVersion:"california-regulatory-posture.v9" as const,score:86,scope:"starting_page" as const,coverage:"limited" as const,assessmentSourceHash:"a".repeat(64),deductions:[],reviewCoverage};
  const before=structuredClone(californiaScore);
  const html=renderToStaticMarkup(<FullSiteExecutiveSummary pending={false} scannedPages={1} reviewFocus="ccpa_cpra" score={{...score,priorityReview:[]}} californiaScore={californiaScore}/>);
  assert.match(html,/California score 86 out of 100/);
  assert.doesNotMatch(html,/Limited evidence ·|California evidence areas assessed/);
  assert.match(html,/California privacy review/);
  assert.doesNotMatch(html,/1 page scanned/);
  assert.match(html,/View the California privacy checks in/);
  assert.match(html,/href="#evidence"/);
  assert.doesNotMatch(html,/Assessment incomplete|assessment is incomplete|unresolved checks|0 CCPA\/CPRA issues|No CCPA\/CPRA priority issues/);
  assert.deepEqual(californiaScore,before);
});


test("California scores still loading are not presented as unavailable or complete",()=>{
  for(const loadingSavedResult of [false,true]){
    const html=renderToStaticMarkup(<FullSiteExecutiveSummary score={{...score,priorityReview:[]}} pending loadingSavedResult={loadingSavedResult} scannedPages={1} reviewFocus="ccpa_cpra" californiaScore={null}/>);
    assert.match(html,loadingSavedResult?/Loading saved assessment/:/Assessment in progress/);
    assert.doesNotMatch(html,/California score unavailable|Assessment incomplete|0 CCPA\/CPRA issues|out of 100/);
  }
});

test("California overview keeps the site score and homepage coverage concise", () => {
  const props = { pending: false, scannedPages: 29,
    score: { ...score, californiaSiteScore: { score: 70, scope: "full_site" as const, policyVersion: "fixture" } },
    additionalPageNoticeCoverage: { formsWithPersonalFields: 5, disclosureRetained: 1,
      noDisclosureNearForm: 3, limitedForms: 1, pagesWithoutCompleteInventory: 0 },
  };
  const html = renderToStaticMarkup(<FullSiteExecutiveSummary {...props} reviewFocus="ccpa_cpra" />);
  assert.match(html, /California site score 70 out of 100/);
  assert.match(html, /Privacy notices and choices were assessed on the starting page/);
  assert.doesNotMatch(html, /Notice at Collection evidence on additional pages/);
  assert.doesNotMatch(renderToStaticMarkup(<FullSiteExecutiveSummary {...props} reviewFocus="gdpr_eprivacy" />),
    /Notice at Collection evidence on additional pages/);
});

test("site choice coverage distinguishes verified clicks, delivered GPC, measured activity and unavailable counts", () => {
  const html = renderToStaticMarkup(<CrawlReportScope pages={[
    {id:"home", url:"https://example.test/", source:"homepage",status:"completed"},
    {id:"other",url:"https://example.test/page",source:"discovered",status:"completed"},
    {id:"failed",url:"https://example.test/failed",source:"discovered",status:"failed"}]}>
    <FullSiteExecutiveSummary pending={false} statusLabel="Completed" scannedPages={2} score={score}
      inventorySummary={<FullSiteChoiceSummary focus="ccpa_cpra" coverage={{verifiedAcceptClicks:8, verifiedRejectClicks:0, gpcDelivered:12, visibleGpcAcknowledgments:1}}
        activity={{accept:{measuredPages:4, partialPages:1, flaggedItems:9, breakdown:{nonEssential:7, review:2}}, reject:{measuredPages:0, partialPages:0, flaggedItems:0},
          gpc:{measuredPages:10, partialPages:0, classifiedRequests:19, breakdown:{nonEssential:15, review:4}}}} />} /></CrawlReportScope>);
  assert.match(html, /Full site \(2 pages\)/);
  assert.doesNotMatch(html, /example.test\/failed|Site assessment · Completed|Timeline page|Pre-consent resource counts/);
  assert.match(consentTileMarkup(html, "before"), /Before choice/);
  const accept = consentTileMarkup(html, "accept");
  assert.match(accept, /7 non-essential/);
  assert.match(accept, /2 review/);
  assert.match(html, /Verified clicks across the crawl · Accept 8 · Reject 0/);
  assert.doesNotMatch(html, /12 delivered|1 acknowledged/);
  assert.equal((html.match(/GPC enabled/g) ?? []).length, 1);
  assert.match(consentTileMarkup(html, "reject"), /<abbr title="No verified count"[^>]*>NA<\/abbr>/);
  assert.doesNotMatch(consentTileMarkup(html, "reject"), /Cross-page/);
  const gpc = consentTileMarkup(html, "gpc");
  assert.match(gpc, /GPC enabled/);
  assert.match(gpc, /title="19">19</);
  assert.match(gpc, /15 non-essential/);
  assert.match(gpc, /4 review/);
  assert.match(consentTileMarkup(html, "forms"), />Forms</);
  const optOut = consentTileMarkup(html, "opt-out");
  assert.match(optOut, /After Opt-out/);
  assert.match(optOut, /<abbr title="No verified count"[^>]*>NA<\/abbr>/);
});

test("page selector preserves a zero EU score and an unavailable California score", () => {
  const pages = [{ id: "one", url: "https://example.org/", source: "homepage", status: "completed" }];
  const html = renderToStaticMarkup(<CrawlReportScope pages={pages} selected="one">
    <ReportScopeSelect current={{ eu: 0, ca: null }} />
  </CrawlReportScope>);
  assert.match(html, /EU score 0 out of 100/);
  assert.match(html, /CA score unavailable/);
  assert.match(html, /aria-label="Report scope: https:\/\/example.org\/, Starting page, EU 0, CA unavailable"/);
  assert.match(html, />Starting page<\/span>/);
});
