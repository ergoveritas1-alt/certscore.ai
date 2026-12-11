import assert from "node:assert/strict";
import test from "node:test";
import { fullSiteEvidenceExport } from "./full-site-evidence-export";
import { buildReportEvidencePage } from "./report-evidence-page";
import type { FullSiteReportResponse } from "../../server/scans/full-site-report";
const scanId = "9ba99a8c-b1ad-44c1-985f-92cef760ab40";
const pageId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
function fixture() {
  return {
    pages: { rows: Array.from({ length: 75 }, (_, i) => ({ id: `page${i}`, status: "completed" })), total: 75, offset: 0, limit: 50 },
    resources: { rows: Array.from({ length: 120 }, (_, i) => ({ key: `resource${i}`, evidence: "observed ".repeat(200) })), total: 120, offset: 0, limit: 50 },
    services: [{ key: "service", origins: [{ pageId }] }],
    collectionSurfaces: { pagesWithoutInventory: 2, limitedPages: 1, rows: [
      { id: "form", capturedAt: "2026-09-12T00:00:00Z", form: { formRef: "collection_form_0", fields: Array.from({ length: 70 }, (_, i) => ({ fieldRef: `field${i}`, controlKind: "checkbox", checkedState: "checked", evidenceRefs: [{ refId: `e${i}` }] })), fieldsTruncated: true, candidateFieldCount: 75, retainedFieldCount: 70 }, snapshot: { status: "available", url: `/api/scans/${scanId}/full-site?formPage=${pageId}&formRef=collection_form_0` } },
      { id: "withheld", form: { fields: [] }, snapshot: { status: "withheld" } },
      { id: "unavailable", form: { fields: [] }, snapshot: { status: "unavailable" } },
    ] },
  } as unknown as FullSiteReportResponse;
}
test("full-site export preserves all pages, resources, form fields and coverage through pagination", () => {
  const source = fixture();
  const fullSiteReport = fullSiteEvidenceExport(scanId, source);
  const entries: any[] = [];
  let cursor: string | undefined;
  do {
    const page = buildReportEvidencePage({ scanId, report: { fullSiteReport }, cursor });
    assert.ok(Buffer.byteLength(JSON.stringify(page)) < 68000);
    entries.push(...page.entries);
    cursor = page.pagination.nextCursor ?? undefined;
  } while (cursor);
  let reconstructed: any;
  for (const entry of entries) {
    if (!entry.path) { reconstructed = entry.value; continue; }
    const keys = entry.path.slice(1).split('/').map((key: string) => key.replace(/~1/g, '/').replace(/~0/g, '~'));
    let parent = reconstructed;
    for (const key of keys.slice(0, -1)) parent = parent[key];
    const key = keys.at(-1)!;
    Object.defineProperty(parent, key, { value: entry.stringPart > 0 ? parent[key] + entry.value : entry.value, writable: true, configurable: true, enumerable: true });
  }
  assert.deepEqual(reconstructed.fullSiteReport, JSON.parse(JSON.stringify(fullSiteReport)));
  assert.equal(reconstructed.fullSiteReport.pages.rows.length, 75);
  assert.equal(reconstructed.fullSiteReport.resources.rows.length, 120);
  const exportRows = reconstructed.fullSiteReport.collectionSurfaces.rows as FullSiteReportResponse["collectionSurfaces"]["rows"];
  const exportedForm = exportRows.find(row => row.id === "form");
  assert.ok(exportedForm);
  assert.deepEqual(exportedForm.form, source.collectionSurfaces.rows.find(row => row.id === "form")?.form);
  assert.equal(reconstructed.fullSiteReport.collectionSurfaces.pagesWithoutInventory, 2);
});
test("available snapshots use scoped downloads; withheld and unavailable states are unchanged", () => {
  const exported = fullSiteEvidenceExport(scanId, fixture());
  const rows = exported.collectionSurfaces.rows;
  const available = rows.find(row => row.id === "form")?.snapshot;
  assert.ok(available?.status === "available");
  assert.equal(available.url, `https://certscore.ai/api/v2/scans/${scanId}/report-evidence/form-snapshot?formPage=${pageId}&formRef=collection_form_0`);
  assert.deepEqual(rows.find(row => row.id === "withheld")?.snapshot, { status: "withheld" });
  assert.deepEqual(rows.find(row => row.id === "unavailable")?.snapshot, { status: "unavailable" });
});
test("accidental table pagination and malformed image references fail closed", () => {
  const report = fixture();
  assert.throws(() => fullSiteEvidenceExport(scanId, { ...report, pages: { ...report.pages, rows: [] } }), /all retained/);
  assert.throws(() => fullSiteEvidenceExport(scanId, { ...report, resources: { ...report.resources, rows: [] } }), /all retained/);
  const form = report.collectionSurfaces.rows.find(row => row.id === "form");
  assert.ok(form);
  form.snapshot = { status: "available", url: "/bad" };
  assert.throws(() => fullSiteEvidenceExport(scanId, report), /Invalid retained/);
});

test("site exports preserve both aggregate scores and an observed zero across filtered report sections", async () => {
  const { projectSiteAssessment } = await import("./site-assessment");
  const { selectReportEvidenceSection } = await import("./report-evidence-selection");
  const { visibleFullSiteReport } = await import("./report-visible-fields");
  const coverage = { verifiedAcceptClicks: 8, verifiedRejectClicks: 7, gpcDelivered: 12, visibleGpcAcknowledgments: 0 };
  const score = { value: 28, californiaSiteScore: null, scoredPages: 12, limitedPages: 0, choiceCoverage: coverage };
  const summary = { counts: { completed: 11, partial: 2, blockedFailed: 1, excluded: 4 } };
  const retained = { summary, score, individualSelection: {
    version: "local_individual_selection.v1", status: "unavailable", url: "https://example.test/", reason: "target_changed",
  } };
  const siteAssessment = projectSiteAssessment(retained);
  assert.deepEqual(siteAssessment, { scope: "full_site", pagesScanned: 13, gdprEprivacyScore: 28, ccpaCpraScore: null, scoredPages: 12, limitedPages: 0, choiceCoverage: coverage });
  assert.equal(projectSiteAssessment({ summary, score: null }).pagesScanned, 13);
  assert.equal(projectSiteAssessment({ summary: { counts: { completed: 0, partial: 0 } }, score: null }).pagesScanned, 0);
  assert.equal(projectSiteAssessment({ summary, score: { ...score, choiceCoverage: undefined } })?.choiceCoverage, undefined);
  for (const section of ["gpc", "consent"] as const) {
    const selection = selectReportEvidenceSection({ siteAssessment }, section);
    assert.deepEqual(selection.report.siteAssessment, siteAssessment);
  }
  const visible = visibleFullSiteReport({ score: { ...score, californiaSiteScore: { score: 81 }, deductions: ["private"] } });
  assert.deepEqual(visible.score?.californiaSiteScore, { score: 81 });
  assert.deepEqual(visible.score?.choiceCoverage, coverage);
  assert.ok(!Object.hasOwn(visible.score!, "deductions"));
});
