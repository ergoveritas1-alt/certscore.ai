import React from "react";
import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SitewideEvidenceCard, SitewideEvidenceContext } from "./sitewide-evidence-card";

test("groups tracking and storage checks without promoting mixed page statuses or listing pages", () => {
  const storage = { id: "pre_consent_cookies_storage", title: "Storage check", status: "Gap observed", assessmentStatus: "gap_observed", summary: "Retained storage evidence.", evidenceRefs: ["evidence-1"] };
  const tracking = { id: "pre_consent_third_party_tracking", title: "Tracking check", status: "Observed", assessmentStatus: "not_applicable", summary: "Retained tracking evidence.", evidenceRefs: ["evidence-2"] };
  const pages = [1, 2].map(id => ({pageId: String(id), url: `https://example.test/${id}`, sourceHash: "a".repeat(64), homepage: id === 1,
    rows: [tracking, id === 1 ? storage : {...storage, status: "Insufficient evidence", assessmentStatus: "unknown", summary: "Incomplete observation."}]}));
  const html = renderToStaticMarkup(<SitewideEvidenceContext.Provider value={{pages, limitedPages: 1}}><SitewideEvidenceCard /></SitewideEvidenceContext.Provider>);
  const visible = html.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/g, "");
  assert.equal((visible.match(/Storage check/g) ?? []).length, 1);
  assert.equal((visible.match(/Tracking check/g) ?? []).length, 1);
  assert.match(html, /Tracking &amp; embeds · Sitewide/);
  assert.doesNotMatch(html, /Cookies &amp; tracking/);
  assert.match(html, /2 checks · 2 pages · 1 to review/);
  assert.match(html, /id="evidence-row-pre_consent_cookies_storage"/);
  assert.match(html, /id="evidence-row-pre_consent_third_party_tracking"/);
  assert.match(html, /Gap observed: 1 page/);
  assert.match(html, /Insufficient evidence: 1 page/);
  assert.match(html, /unavailable or limited coverage/);
  assert.doesNotMatch(visible, /https:\/\/example.test|Homepage and verified/);
});
