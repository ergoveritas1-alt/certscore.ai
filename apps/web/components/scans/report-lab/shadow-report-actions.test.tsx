import React from "react";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ReportGuestShareProvider, ReportPdfAccessProvider, ShadowReportShareMenu } from "./shadow-report-actions";

function markup(allowed: boolean, fullSite = false, focus = "?reviewFocus=ccpa_cpra") {
  return renderToStaticMarkup(<ReportPdfAccessProvider allowed={allowed}>
    <ShadowReportShareMenu reportUrl={`/scan/scan-1${focus}`} scanId="scan-1" siteLabel="example.test" fullSite={fullSite} />
  </ReportPdfAccessProvider>);
}

test("the existing Share menu emails the same workspace-aware PDF link it downloads", () => {
  for (const [query, expectedFocus] of [
    ["?reviewFocus=ccpa_cpra", "ccpa_cpra"],
    ["?reviewFocus=gdpr_eprivacy", "gdpr_eprivacy"],
    ["", "gdpr_eprivacy"],
  ]) {
    const html = markup(true, true, query);
    const href = html.match(/href="([^"]*report-export\?format=pdf[^"]*)"/)![1]!.replaceAll("&amp;", "&");
    const pdf = new URL(href, "https://certscore.ai");
    const mailto = html.match(/href="(mailto:[^"]+)"/)![1]!.replaceAll("&amp;", "&");
    const body = new URL(mailto).searchParams.get("body")!;
    assert.equal(pdf.searchParams.get("reviewFocus"), expectedFocus);
    assert.equal(pdf.searchParams.get("scope"), "full-site");
    assert.ok(body.includes(`https://certscore.ai/scan/scan-1${query}`));
    assert.ok(body.endsWith(pdf.href));
    assert.match(body, /workspace header \(sign-in and workspace access required\)/);
    assert.match(html, /Download full-site PDF/);
    assert.doesNotMatch(body, /branding=|organizationId=|workspaceId=/);
  }
});

test("public or regular viewers keep lightweight sharing without an unavailable PDF link", () => {
  const html = markup(false);
  const mailto = html.match(/href="(mailto:[^"]+)"/)![1]!.replaceAll("&amp;", "&");
  const body = new URL(mailto).searchParams.get("body")!;
  assert.match(body, /CertScore.ai scan report/);
  assert.doesNotMatch(body, /format=pdf|workspace header/);
  assert.doesNotMatch(html, /Download PDF report/);
});

test("signed-out readers get a dismissible Share prompt that returns to the top of the report", () => {
  const reportUrl = "/scan/scan-1?reviewFocus=ccpa_cpra#report-overview";
  for (const allowCreateAccount of [true, false]) {
    const html = renderToStaticMarkup(<ReportGuestShareProvider allowCreateAccount={allowCreateAccount}>
      <ShadowReportShareMenu reportUrl={reportUrl} scanId="scan-1" siteLabel="example.test" />
    </ReportGuestShareProvider>);
    assert.match(html, /aria-haspopup="dialog"/);
    assert.match(html, /Sign in to share this report/);
    assert.match(html, /You’ll be able to view and share this report once signed in\./);
    assert.match(html, /Keep reading/);
    assert.doesNotMatch(html, /Close Share dialog|mailto:|report-export|Share report link/);
    const authLinks = [...html.matchAll(/href="(\/login\?[^\"]+)"/g)].map(match => new URL(match[1]!.replaceAll("&amp;", "&"), "https://certscore.ai"));
    assert.equal(authLinks.length, allowCreateAccount ? 2 : 1);
    assert.deepEqual(authLinks.map(link => link.searchParams.get("mode")), allowCreateAccount ? [null, "create_account"] : [null]);
    for (const link of authLinks) {
      assert.equal(link.searchParams.get("intent"), "share_report");
      assert.equal(link.searchParams.get("next"), "/scan/scan-1?reviewFocus=ccpa_cpra#top");
    }
  }
});

test("Share menus retain the report downloads without tracking workpaper options", () => {
  for (const fullSite of [false, true]) {
    const html = markup(true, fullSite);
    assert.match(html, /format=pdf/);
    assert.match(html, /format=docx/);
    assert.match(html, /reviewFocus=ccpa_cpra/);
    assert.match(html, /Download (?:full-site )?Word report \(DOCX\)|Download full-site Word \(DOCX\)/);
    assert.doesNotMatch(html, /format=json|Download JSON/);
    assert.doesNotMatch(html, /Download tracking|format=csv|workpaper=tracking/);
  }
});

test("authenticated scan pages no longer add a workspace banner or separate white-label button", async () => {
  const report = await readFile(new URL("./shadow-scan-report.tsx", import.meta.url), "utf8");
  const page = await readFile(new URL("../../../app/app/scans/[scanId]/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(report, /WorkspaceReportBrand|Download white-label PDF/);
  assert.doesNotMatch(page, /getWorkspaceReportBranding|branding=/);
  assert.match(report, /ReportPdfAccessProvider allowed=\{canExportPdf\}/);
});
