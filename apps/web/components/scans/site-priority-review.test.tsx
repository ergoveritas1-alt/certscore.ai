import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sitePriorityFindingSchema } from "../../lib/scans/full-site-priority-review";
import { REGULATORY_PREVIEW_FINDINGS } from "../../app/dev-fixtures/regulatory-review/preview-data";
import { SitePriorityReview } from "./site-priority-review";
import { CrawlReportScope } from "./full-site-report-scope";
import { GDPR_POST_REJECT_FINDING_ID } from "../../lib/scans/post-reject-finding-copy";
import { FullSiteExecutiveSummary } from "./full-site-executive-summary";

test("crawl page overview and findings accept only evidence scoped to the selected page", () => {
  const home = { id: "home", url: "https://example.com/", homepage: true };
  const child = { id: "child", url: "https://example.com/clean", homepage: false };
  const pages = [home, child].map(page => ({ ...page, status: "completed", source: page.homepage ? "homepage" : "link" }));
  const finding = (id: string, title: string, sources: (typeof home)[]) => sitePriorityFindingSchema.parse({
    id, title, summary: title, status: "Potential gap", rank: 1, pages: sources, evidence: [], evidenceJson: {}, correctionSteps: [],
  });
  const findings = [
    finding("california_notice_at_collection_destination_error", "Starting-page notice error", [home]),
    finding("california_privacy_policy_link_unavailable", "Child-page policy error", [child]),
    finding("california_gpc_propagation", "Combined site finding", [home, child]),
  ];
  const render = (selected?: string) => renderToStaticMarkup(<CrawlReportScope pages={pages} selected={selected}>
    <FullSiteExecutiveSummary snapshot={<div id="signal-snapshot">Signal Snapshot</div>} scannedPages={selected ? 1 : 2}
      pending={false} reviewFocus="ccpa_cpra" score={{ value: 80, scoredPages: 2, priorityReview: findings }} />
    <SitePriorityReview findings={findings} pending={false} sitewideAvailable scannedPages={selected ? 1 : 2} reviewFocus="ccpa_cpra" />
  </CrawlReportScope>);
  assert.match(render(), /id="signal-snapshot"/);
  const homepage = render(home.id);
  assert.match(homepage, /id="signal-snapshot"/);
  assert.match(homepage, /Starting-page notice error/);
  assert.doesNotMatch(homepage, /Child-page policy error|Combined site finding/);
  const childPage = render(child.id);
  assert.match(childPage, /Child-page policy error/);
  assert.doesNotMatch(childPage, /id="signal-snapshot"|Starting-page notice error|Combined site finding/);
});

test("empty partial California priority review uses scoped review copy and links details",()=>{
  const html=renderToStaticMarkup(<SitePriorityReview findings={[]} pending={false} sitewideAvailable scannedPages={1} reviewFocus="ccpa_cpra"/>);
  assert.match(html,/California privacy review/);
  assert.match(html,/href="#evidence"/);
  assert.doesNotMatch(html,/Assessment incomplete|assessment is incomplete|unresolved checks|>0 issues</);
});

test("projected California findings remain visible while coverage is partial",()=>{
  const finding=sitePriorityFindingSchema.parse({id:"california_notice_at_collection_destination_error",title:"Notice-at-collection link unavailable",summary:"The named notice destination returned an error.",status:"Potential gap",rank:1,pages:[],evidence:[],evidenceJson:{},correctionSteps:["Repair the named notice destination."]});
  const findings=[finding],before=structuredClone(findings);
  const html=renderToStaticMarkup(<SitePriorityReview findings={findings} pending={false} sitewideAvailable scannedPages={1} reviewFocus="ccpa_cpra"/>);
  assert.match(html,/Notice-at-collection link unavailable/);
  assert.match(html,/1 issue/);
  assert.doesNotMatch(html,/Assessment incomplete|View the California privacy checks/);
  assert.deepEqual(findings,before);
});

test("affected pages show on multi-page reports even when the finding affects only one page", () => {
  const page = { id: "home", url: "https://example.com/", homepage: true };
  const finding = sitePriorityFindingSchema.parse({
    id: "california_notice_at_collection_destination_error", title: "Notice-at-collection link unavailable",
    summary: "The named notice destination returned an error.", status: "Potential gap", rank: 1,
    pages: [page], evidence: ["Retained destination status"], evidenceJson: {}, correctionSteps: [],
  });
  const render = (scannedPages: number) => renderToStaticMarkup(<SitePriorityReview findings={[finding]} pending={false}
    sitewideAvailable scannedPages={scannedPages} reviewFocus="ccpa_cpra" />);

  const singlePage = render(1);
  assert.doesNotMatch(singlePage, /Affected pages|1 affected page/);
  assert.match(singlePage, /Regulatory applicability/);
  assert.match(singlePage, /Retained destination status/);
  assert.match(render(2), /1 affected page/);
  assert.match(render(2), /Affected pages[\s\S]*href="https:\/\/example\.com\/"/);
  assert.deepEqual(finding.pages, [page]);
});

test("single-page reviews offer scrolling only when there are more than two findings", () => {
  const findings = REGULATORY_PREVIEW_FINDINGS.filter(finding =>
    ["post-refusal", "preconsent-tracking", "transport"].includes(String(finding.evidenceJson.topicId)));
  assert.equal(findings.length, 3);
  const render = (scannedPages: number, count: number) => renderToStaticMarkup(<SitePriorityReview findings={findings.slice(0, count)}
    pending={false} sitewideAvailable scannedPages={scannedPages} />);

  const scrolling = render(1, 3);
  assert.match(scrolling, /aria-label="Priority issues" tabindex="0"/);
  assert.match(scrolling, /Scroll for more findings\./);
  assert.equal((scrolling.match(/data-finding-header/g) ?? []).length, 3);
  assert.doesNotMatch(render(1, 2), /Scroll for more findings/);
  assert.doesNotMatch(render(2, 3), /Scroll for more findings/);
});

test("grouped GDPR Reject findings link to the affected pages in the saved crawl", () => {
  const pages = ["article", "compliance"].map(id => ({ id, url: `https://example.test/${id}`, homepage: false }));
  const finding = sitePriorityFindingSchema.parse({
    id: GDPR_POST_REJECT_FINDING_ID, title: "Non-essential activity after Reject",
    summary: "Non-essential activity was observed after Reject on two pages.", status: "Partial concern", rank: 1,
    pages, evidence: [], evidenceJson: {}, correctionSteps: [],
  });
  const render = (reviewFocus: "gdpr_eprivacy" | "ccpa_cpra") => renderToStaticMarkup(
    <CrawlReportScope scanId="retained-crawl" pages={[]}>
      <SitePriorityReview findings={[finding]} pending={false} sitewideAvailable scannedPages={4} reviewFocus={reviewFocus} />
    </CrawlReportScope>
  );
  const html = render("gdpr_eprivacy");
  assert.match(html, /2 affected pages/);
  for (const page of pages) assert.ok(html.includes(`href="/app/scans/retained-crawl?reviewFocus=gdpr_eprivacy&amp;reportPage=${page.id}#report-top-issues"`));
  assert.doesNotMatch(render("ccpa_cpra"), /Non-essential activity after Reject/);
});

test("site and page carousels expose inline navigation and start with one collapsed finding", () => {
  const findings = REGULATORY_PREVIEW_FINDINGS.filter(finding =>
    ["post-refusal", "preconsent-tracking", "transport"].includes(String(finding.evidenceJson.topicId)));
  for (const scannedPages of [1, 6]) {
    const html = renderToStaticMarkup(<SitePriorityReview carousel findings={findings} pending={false} sitewideAvailable scannedPages={scannedPages} />);
    assert.match(html, /<header>[\s\S]*<h2[^>]*>Findings and review items[^<]*<\/h2><div role="group" aria-label="Finding navigation"/);
    assert.match(html, /Finding 1 of 3/);
    assert.match(html, /aria-label="Next finding"/);
    assert.match(html, /aria-label="Previous finding"/);
    assert.equal((html.match(/data-site-finding-slide="/g) ?? []).length, 3);
    assert.equal((html.match(/data-site-finding-slide="[^"]+" hidden=""/g) ?? []).length, 2);
    const firstFinding = html.slice(html.indexOf("data-finding-header"), html.indexOf('<details class="group/finding-details">'));
    assert.match(firstFinding, /Why it matters/);
    assert.doesNotMatch(firstFinding, /line-clamp-3/);
    assert.doesNotMatch(firstFinding, /Regulatory applicability/);
    assert.match(html, /<details class="group\/finding-details">/);
    assert.doesNotMatch(html, /<details[^>]+open[^>]+group\/finding-details|Scroll for more findings/);
  }
});
