import assert from "node:assert/strict";
import test from "node:test";
import type { CanonicalReportExport } from "./report-export";
import { pdfChoicePathEvidence, pdfCrossPageRejectEvidence } from "./report-pdf-appendices";

test("choice paths use one session summary and only actual request rows, without repeated per-vendor zeros", () => {
  const report = { scan: { id: "scan-1" }, projection: { unifiedFindings: [] }, appendix: {
    cookieAndTrackerInventory: { rows: [] }, evidenceDossier: { cmp: { audit: { rows: [{ supportingEvidence: { inventory: {
      consentStorage: [{ visit: "Accept", name: "ChoiceCookie", change: "stored" }, { visit: "Reject", name: "ChoiceCookie", change: "updated" }],
      choiceActivity: [
        { action: "accept", windowMs: 3000, requestCount: 0, nonEssentialRequestCount: 0, requests: [] },
        { action: "reject", clockOrigin: "action_click", windowMs: 346, requestCount: 1, nonEssentialRequestCount: 1, requests: [{ vendor: "Example", purpose: "analytics", hostname: "metrics.example.test", path: "/collect", msAfterClick: 71, nonEssential: true }] },
      ],
    } } }] } } },
  } } as unknown as CanonicalReportExport;
  const before = structuredClone(report);
  const layout = { text: (text: unknown) => [{ text: String(text) }], heading: (text: string) => ({ text }) };
  const lines = pdfChoicePathEvidence(report, layout);
  assert.equal(lines.filter(line => line.text === "Accept / Reject results").length, 1);
  assert.ok(lines.every(line => line.flowGroup === "consent-choice-results"));
  const summary = lines.filter(line => line.tableId === "choice-path-summary" && line.kind === "tableRow");
  assert.equal(summary.length, 2);
  assert.equal(summary[0]!.cells![2]!.join(" "), "3 s");
  assert.equal(summary[1]!.cells![2]!.join(" "), "0.346 s");
  const requests = lines.filter(line => line.tableId === "choice-path-requests" && line.kind === "tableRow");
  assert.equal(requests.length, 1);
  assert.match(requests[0]!.text, /Reject.*metrics.example.test\/collect.*0\.071 s after click/);
  assert.doesNotMatch(lines.map(line => line.text).join(" "), /0 displayed requests|Choice-state request comparison/);
  assert.match(lines.map(line => line.text).join(" "), /not a vendor-by-vendor pass/);
  assert.deepEqual(report, before);
});

test("document evidence preserves unknown counts and names the observed cross-page items", () => {
  const report = { siteAssessment: { crossPageReject: {
    itemCount: 3, lowerBound: true, measuredPages: 2, incompletePages: 0, completedWithoutCount: 1, verifiedClicks: 3,
    pages: [
      { auditedUrl: "https://example.com/", rejectUrl: "https://example.com/privacy/", status: "completed",
        verifiedClick: true, itemCount: null, observedItems: [], returned: { observedWindowMs: 5006,
          decisionCookie: "sent", decisionReadback: "denied", prompt: { start: "hidden", end: "hidden" } } },
      { auditedUrl: "https://example.com/dirty", status: "completed", verifiedClick: true, itemCount: 3,
        observedItems: ["analytics", "replay", "storage"], returned: { observedWindowMs: 5006,
          decisionCookie: "sent", decisionReadback: "accepted", prompt: { start: "hidden", end: "hidden" },
          reviewCookies: [{ name: "fs_uid", entity: "FullStory, Inc.", purpose: "session_replay" }] } },
      { auditedUrl: "https://example.com/clean", status: "completed", verifiedClick: true, itemCount: 0,
        observedItems: [], returned: { observedWindowMs: 5006,
          decisionCookie: "sent", decisionReadback: "denied", prompt: { start: "hidden", end: "hidden" } } },
    ],
  } } } as CanonicalReportExport;
  const layout = { text: (value: unknown) => [{ text: String(value) }], heading: (text: string) => ({ text }) };
  const lines = pdfCrossPageRejectEvidence({ ...report, reviewFocus: "ccpa_cpra" }, layout);
  const text = lines.map(line => line.text).join(" ");
  assert.match(text, /After rejecting on another page/);
  assert.match(text, /3 items after Reject/);
  assert.match(text, /Count unavailable/);
  assert.match(text, /https:\/\/example.com\/privacy\//);
  assert.match(text, /5\.006 s/);
  assert.match(text, /Simulated analytics request · Synthetic session replay request · Simulated analytics storage key/);
  const activity = lines.find(line => line.tableId === "cross-page-reject" && line.text.includes("/dirty"));
  assert.match(activity!.text, /Accept read back on return/);
  assert.doesNotMatch(activity!.text, /fs_uid/);
  const clean = lines.find(line => line.tableId === "cross-page-reject" && line.text.includes("/clean"));
  assert.match(clean!.text, /Reject read back on return/);
  assert.equal(clean!.sourceCells?.[2], "0");
  assert.doesNotMatch(text, /Choice readback: (?:Denied|Accepted)/);
  assert(!lines.some(line => line.tableId === "cross-page-review-cookies" && line.text.includes("/clean")));
  assert(lines.some(line => line.tableId === "cross-page-review-cookies" && /fs_uid.*FullStory.*Session replay/.test(line.text)));
  const gdpr = pdfCrossPageRejectEvidence({ ...report, reviewFocus: "gdpr_eprivacy" }, layout);
  assert(lines.some(line => line.text === "Return cookies used in California collection review"));
  assert.deepEqual(gdpr, lines.map(line => line.text === "Return cookies used in California collection review"
    ? { ...line, text: "Cookies observed on return" } : line));

  const cross = report.siteAssessment!.crossPageReject!;
  const document: CanonicalReportExport = { ...report, siteAssessment: { ...report.siteAssessment!, crossPageReject: {
    ...cross,
    pages: cross.pages.map(page => page.auditedUrl.endsWith("/dirty") ? { ...page, observedItemDetails: [
      { id: "analytics", kind: "request", label: "Simulated analytics request", method: "GET", resource: "analytics.json", httpStatus: 200 },
      { id: "replay", kind: "request", label: "Synthetic session replay request", method: "POST", resource: "replay.json", httpStatus: 204 },
      { id: "storage", kind: "storage", label: "Simulated analytics storage key", storageKey: "optional-analytics", state: "present" },
    ] } : page.auditedUrl.endsWith("/clean") && page.returned ? {
      ...page, returned: { ...page.returned, itemCountScope: "permitted_same_origin_requests" },
    } : page),
  } } };
  const withDetails = pdfCrossPageRejectEvidence(document, layout);
  const dirty = withDetails.find(line => line.tableId === "cross-page-reject" && line.text.includes("/dirty"))!;
  const scoped = withDetails.find(line => line.tableId === "cross-page-reject" && line.text.includes("/clean"))!;
  assert.equal(scoped.sourceCells?.[2], "0 · Scope: Permitted same-origin non-essential requests");
  assert.equal(dirty.sourceCells?.[2], "3 · Simulated analytics request · GET analytics.json · HTTP 200 · Synthetic session replay request · POST replay.json · HTTP 204 · Simulated analytics storage key · optional-analytics · Present on return");
  assert.deepEqual(withDetails.filter(line => line.tableId === "cross-page-review-cookies"), lines.filter(line => line.tableId === "cross-page-review-cookies"));
});
