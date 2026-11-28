import assert from "node:assert/strict";
import test from "node:test";
import { CertScoreClient } from "./client.js";
import { reconstructReportEvidencePages } from "./detailed-evidence.js";
import type { ReportEvidencePage } from "./types.js";

const scanId = "9ba99a8c-b1ad-44c1-985f-92cef760ab40";
function page(entries: ReportEvidencePage["entries"], changes: Partial<ReportEvidencePage> = {}): ReportEvidencePage {
  return { type: "certscore_report_evidence_page", version: 1, scanId, snapshot: "a".repeat(64), section: "cmp",
    reportUrl: `https://certscore.ai/scan/${scanId}`, entries,
    pagination: { offset: 0, returned: entries.length, total: entries.length, complete: true, nextCursor: null },
    coverage: { scope: "public_report_projection", exportTruncated: false, observationCompleteness: "see_report_coverage", exclusions: [] }, reconstruction: "JSON Pointer entries", ...changes };
}
test("reconstruction preserves Unicode, escaped keys, arrays and shared evidence records", () => {
  const result = reconstructReportEvidencePages([page([
    { path: "", value: {} }, { path: "/rows", value: [] }, { path: "/rows/0", value: { status: "Not assessed", sourceHash: "retained" } },
    { path: "/rows/1", value: { reportContentRef: "/rows/0" } }, { path: "/a~1b~0c", value: {} },
    { path: "/a~1b~0c/0", value: "first 🧪", stringPart: 0, stringParts: 2 },
    { path: "/a~1b~0c/0", value: " second", stringPart: 1, stringParts: 2 },
  ])]);
  assert.deepEqual(result.rows, [{ status: "Not assessed", sourceHash: "retained" }, { status: "Not assessed", sourceHash: "retained" }]);
  assert.deepEqual(result["a/b~c"], { "0": "first 🧪 second" });
});
test("incomplete, mixed or malicious evidence snapshots fail closed", () => {
  const valid = page([{ path: "", value: {} }]);
  for (const invalid of [
    { ...valid, pagination: { ...valid.pagination, complete: false } },
    { ...valid, entries: [{ path: "", value: {} }, { path: "/__proto__/polluted", value: true }], pagination: { offset: 0, returned: 2, total: 2, complete: true, nextCursor: null } },
    page([{ path: "", value: { bad: { reportContentRef: "/missing" } } }]),
    page([{ path: "", value: { bad: { reportContentRef: "/bad" } } }]),
    page([{ path: "", value: {} }, { path: "/text", value: "half", stringPart: 0, stringParts: 2 }]),
    page([{ path: "", value: {} }, { path: "", value: {} }]),
  ]) assert.throws(() => reconstructReportEvidencePages([invalid]));
  assert.equal(({} as any).polluted, undefined);
});
test("typed SDK evidence read preserves section and snapshot through bounded pagination without creating a scan", async () => {
  const first = page([{ path: "", value: {} }], { pagination: { offset: 0, returned: 1, total: 2, complete: false, nextCursor: "next" } });
  const last = page([{ path: "/detailedEvidence", value: { version: "certscore.detailed-evidence.v1", scanId, sections: [], interpretation: "Retained results" } }],
    { pagination: { offset: 1, returned: 1, total: 2, complete: true, nextCursor: null } });
  const original = globalThis.fetch, calls: string[] = [];
  globalThis.fetch = async (input) => { calls.push(String(input)); return new Response(JSON.stringify(calls.length === 1 ? first : last), { status: 200, headers: { "content-type": "application/json" } }); };
  try {
    const result = await new CertScoreClient({ baseUrl: "https://certscore.ai", apiKey: "test-key" }).getReportEvidence(scanId, { section: "cmp" });
    assert.equal(result.detailedEvidence?.scanId, scanId);
    assert.equal(calls.length, 2);
    assert.ok(calls.every(url => new URL(url).pathname.endsWith("/report-evidence") && new URL(url).searchParams.get("section") === "cmp"));
    assert.equal(new URL(calls[1]!).searchParams.get("cursor"), "next");
  } finally { globalThis.fetch = original; }
});
test("SDK evidence reads reject selector drift and stop at the caller's page bound", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify(page([{ path: "", value: {} }], { section: "cms" })), { status: 200 });
    const client = new CertScoreClient({ apiKey: "test-key" });
    await assert.rejects(client.getReportEvidence(scanId, { section: "cmp" }), /Mismatched/);
    globalThis.fetch = async () => new Response(JSON.stringify(page([{ path: "", value: {} }], { pagination: { offset: 0, returned: 1, total: 2, complete: false, nextCursor: "next" } })), { status: 200 });
    await assert.rejects(client.getReportEvidence(scanId, { section: "cmp", maxPages: 1 }), /maxPages/);
  } finally { globalThis.fetch = original; }
});

test("CMP disclosure sources survive SDK evidence reconstruction without becoming control tests", () => {
  const services=[{name:"Vimeo",source:"cmp_named_disclosure"},{name:"Google",source:"cmp_named_disclosure"}];
  const result=reconstructReportEvidencePages([page([{path:"",value:{cmpAudit:{scanId,rows:[{id:"services",status:"Observed",supportingEvidence:{inventory:{services}}}]}}}])]);
  assert.deepEqual(result.cmpAudit?.rows[0]?.supportingEvidence?.inventory?.services,services);
});

test("CMP availability survives SDK reconstruction while all criterion statuses remain unknown",async()=>{
  const {cmpAuditAvailabilityWording}=await import("../../certscore-api-contracts/src/cmp-audit-availability");
  const availability={contractVersion:"certscore.cmp-audit-availability.v1",reason:"visit_unusable",sourceAssessmentHash:"fnv1a-1234abcd",
    reasonCodes:["loading_or_stalled"],...cmpAuditAvailabilityWording("visit_unusable",["loading_or_stalled"]),scoreEffect:"none",findingEffect:"none"};
  const rows=[{id:"banner",status:"Not assessed"}];
  const result=reconstructReportEvidencePages([page([{path:"",value:{cmpAudit:{scanId,experience:{availability},rows}}}])]);
  assert.deepEqual(result.cmpAudit?.experience?.availability,availability);
  assert.deepEqual(result.cmpAudit?.rows,rows);
});

test("cookie comparison evidence preserves candidate templates and expiry arithmetic through SDK reconstruction", () => {
  const cookies = [{ name: "_ga_S4EX53B760", matchedPattern: null, observedIn: ["after_accept"],
    possibleTemplateMatch: { pattern: "_ga_xxxxxxxxxx", basis: "ga4_placeholder.v1" },
    observedExpiry: { visit: "Accept", name: "_ga_S4EX53B760", capturedAtEpochSeconds: 100, expiresAtEpochSeconds: 200, remainingSeconds: 100 } }];
  const result = reconstructReportEvidencePages([page([{ path: "", value: { cmpAudit: { scanId, rows: [
    { id: "found_not_declared", status: "Partially assessed", supportingEvidence: { inventory: { cookies }, cookieComparison: { unmatchedNameCount: 1, possibleTemplateNameCount: 1 } } },
  ] } } }])]);
  assert.deepEqual(result.cmpAudit?.rows[0]?.supportingEvidence?.inventory?.cookies, cookies);
  assert.equal(result.cmpAudit?.rows[0]?.supportingEvidence?.cookieComparison?.possibleTemplateNameCount, 1);
});


test("explicit report framework survives SDK pagination and drift fails closed", async () => {
  const original = globalThis.fetch, calls: string[] = [];
  try {
    globalThis.fetch = async input => {
      calls.push(String(input));
      assert.equal(new URL(String(input)).searchParams.get("reviewFocus"), "ccpa_cpra");
      return Response.json(page([{ path: "", value: { reviewFocus: "ccpa_cpra" } }], { reviewFocus: "ccpa_cpra" }));
    };
    const client = new CertScoreClient({ apiKey: "test-key" });
    assert.equal((await client.getReportEvidence(scanId, { section: "cmp", reviewFocus: "ccpa_cpra" })).reviewFocus, "ccpa_cpra");
    globalThis.fetch = async () => Response.json(page([{ path: "", value: {} }], { reviewFocus: "gdpr_eprivacy" }));
    await assert.rejects(client.getReportEvidence(scanId, { section: "cmp", reviewFocus: "ccpa_cpra" }), /Mismatched/);
    const a = page([{ path: "", value: {} }], { reviewFocus: "ccpa_cpra", pagination: { offset: 0, returned: 1, total: 2, complete: false, nextCursor: "next" } });
    const b = page([{ path: "/x", value: true }], { reviewFocus: "gdpr_eprivacy", pagination: { offset: 1, returned: 1, total: 2, complete: true, nextCursor: null } });
    assert.throws(() => reconstructReportEvidencePages([a, b]), /mismatched/);
  } finally { globalThis.fetch = original; }
});

test("a full site report downloads in one read and resolves the selected scan's references", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async input => {
      calls++;
      const endpoint = new URL(String(input));
      assert.equal(endpoint.pathname, `/api/v2/scans/${scanId}/report-evidence`);
      assert.equal(endpoint.searchParams.get("format"), "download");
      return Response.json({ scan: { id: scanId }, siteAssessment: { scope: "full_site" }, reportViews: { ccpa_cpra: { siteAssessment: { reportContentRef: "/siteAssessment" } } } });
    };
    const result = await new CertScoreClient({ apiKey: "test-key" }).getReportEvidence(scanId);
    assert.deepEqual((result.reportViews as any).ccpa_cpra.siteAssessment, result.siteAssessment);
    assert.equal(calls, 1);
    globalThis.fetch = async () => Response.json({ scan: { id: "different" } });
    await assert.rejects(new CertScoreClient().getReportEvidence(scanId), /Mismatched report evidence scan/);
  } finally { globalThis.fetch = original; }
});
