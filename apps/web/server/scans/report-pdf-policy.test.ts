import assert from "node:assert/strict";
import test from "node:test";
import type { CanonicalReportExport } from "./report-export";
import { pdfPolicyEvidenceLines } from "./report-pdf-appendices";
import { renderCanonicalReportPdf } from "./report-export-pdf";
import { priorityReportFixture } from "./report-priority.fixture";

function fixture() {
  return {
    appendix: {
      gdprTransparency: { scopeNote: "Persisted disclosure evidence.", rows: Array.from({ length: 11 }, (_, index) => ({
        id: `check-${index}`, label: `Disclosure ${index + 1}`, status: index < 7 ? "Observed" : "Not confirmed", rationale: `Reason for disclosure ${index + 1}`,
      })) },
      evidenceDossier: { checklistDetails: Array.from({ length: 11 }, (_, index) => ({
        id: `check-${index}`, topic: "policy", facts: [
          { label: "selectedPolicySectionUrl", value: "https://example.test/privacy" },
          { label: "evidenceText", value: `CLAUSE_${index} ${"Retained policy text. ".repeat(100)}FINAL_CLAUSE_${index}` },
          { label: "Policy provenance / documentOwnerEntity", value: "Example controller" },
          { label: "Policy provenance / retrievalTimestamp", value: "2026-10-20T23:18:34.000Z" },
        ],
      })) },
    },
  } as unknown as CanonicalReportExport;
}

test("policy appendix keeps every disclosure status, shares provenance and explicitly shortens visible excerpts", () => {
  const report = fixture();
  const before = structuredClone(report);
  const lines = pdfPolicyEvidenceLines(report, { text: text => [{ text: String(text) }], heading: text => ({ text }) });
  const text = lines.map(line => line.text).join("\n");
  assert.equal(text.split("https://example.test/privacy").length - 1, 1);
  assert.equal(text.split("Example controller").length - 1, 1);
  assert.match(text, /Excerpts below are shortened/);
  assert.match(text, /full passages, detailed checks and provenance remain in the JSON workpaper/);
  const rows = lines.filter(line => line.kind === "tableRow");
  assert.equal(rows.length, 11);
  rows.forEach((line, index) => {
    const cells = line.cells!.map(cell => cell.join(" "));
    assert.equal(cells[0], `Disclosure ${index + 1}`);
    assert.equal(cells[1], index < 7 ? "Observed" : "Not confirmed");
    assert.match(cells[2]!, /^S1\./);
    if (index < 7) {
      assert.match(cells[2]!, new RegExp(`Excerpt: CLAUSE_${index}`));
      assert.ok(cells[2]!.length < 200);
      assert.match(cells[2]!, /\.\.\.$/);
    } else {
      assert.match(cells[2]!, /does not establish absence/);
      assert.equal(line.flowGroup, "policy-coverage-limitations");
    }
  });
  assert.doesNotMatch(text, /FINAL_CLAUSE_/);
  assert.deepEqual(report, before);
});

test("policy source references do not attribute a second document's excerpt to the first source", () => {
  const report = fixture();
  const second = report.appendix.evidenceDossier!.checklistDetails.find(detail => detail.id === "check-1");
  const secondSource = second?.facts.find(fact => fact.label === "selectedPolicySectionUrl");
  assert.ok(secondSource);
  secondSource.value = "https://example.test/second-policy";
  const lines = pdfPolicyEvidenceLines(report, { text: text => [{ text: String(text) }], heading: text => ({ text }) });
  const sources = ["https://example.test/privacy", secondSource.value];
  const references = sources.map((source, index) => {
    const citation = lines.find(line => line.href === source)?.text.match(/^(S\d+): /)?.[1];
    assert.ok(citation, `Expected a source reference for ${source}`);
    const disclosure = `Disclosure ${index + 1}`;
    const row = lines.find(line => line.kind === "tableRow" && line.cells?.some(cell => cell.join(" ") === disclosure));
    assert.ok(row?.cells?.some(cell => cell.join(" ").startsWith(`${citation}.`)), `${disclosure} cites its source`);
    return citation;
  });
  assert.equal(new Set(references).size, 2);
});

test("the PDF links the cited verified notice inside the privacy rights evidence cell", () => {
  const report = priorityReportFixture();
  const source = "https://example.test/retained-privacy?section=rights";
  const contact = "https://example.test/general-contact";
  report.appendix.retainedPolicy = {
    id: "policy",
    counts: { checks: 2 },
    rows: [{
      id: "privacy_notice_availability", title: "Privacy policy", displayStatus: "Observed",
      evidenceRefs: [`${source} · Verified text artifact`],
    }, {
      id: "data_subject_rights_disclosure", title: "Privacy rights", displayStatus: "Limited",
      evidenceRefs: [`Supporting excerpt (access). ${source} · policy-text · UTF-16 offsets 0–70: Your information rights. Contact details: ${contact}`],
    }],
  } as NonNullable<CanonicalReportExport["appendix"]["retainedPolicy"]>;

  const pdf = renderCanonicalReportPdf(report).toString("latin1");
  assert.ok(pdf.includes(`(${source}) Tj`), "the printed notice URL is intact");
  assert.ok(pdf.split("\n").some(line => line.includes("/Rect [280 ") && line.includes(`/URI (${source})`)),
    "the rights evidence column contains an annotation for the exact source");
  assert.ok(!pdf.includes(`/URI (${contact})`));

  report.appendix.retainedPolicy.rows[0]!.evidenceRefs = [`${source} · Artifact unavailable`];
  assert.ok(!renderCanonicalReportPdf(report).toString("latin1").includes(`/URI (${source})`));
});

test("the document policy table preserves separate supporting activity citations", () => {
  const report = fixture();
  const source = "https://example.test/privacy · policy-text";
  const passages = [
    `Supporting excerpt (Newsletter). Purpose · ${source} · UTF-16 offsets 0–41: We use email addresses to send newsletters.`,
    `Supporting excerpt (Newsletter). Legal basis · ${source} · UTF-16 offsets 42–61: We rely on consent.`,
    `Supporting excerpt (Newsletter). Retention · ${source} · UTF-16 offsets 62–108: We retain the data until you unsubscribe.`,
    `Supporting excerpt (Newsletter). Consent withdrawal · ${source} · UTF-16 offsets 181–240: Use the unsubscribe link to withdraw consent.`,
    `Related wording (Other activity). Retention · ${source} · UTF-16 offsets 109–180: This passage does not establish retention.`,
  ];
  report.appendix.retainedPolicy = {
    id: "policy", rows: [{
      id: "historical_notice_detected_forms", title: "Detected forms in the notice", displayStatus: "Observed", evidenceRefs: passages,
    }],
  } as NonNullable<CanonicalReportExport["appendix"]["retainedPolicy"]>;
  const lines = pdfPolicyEvidenceLines(report, { text: text => [{ text: String(text) }], heading: text => ({ text }) });
  const sourceCells = lines.find(line => line.kind === "tableRow")?.sourceCells?.[2];
  assert.ok(sourceCells);
  for (const passage of passages.slice(0, 4)) assert.ok(sourceCells.includes(passage));
  assert.ok(!sourceCells.includes(passages[4]!));
});

test("the document policy table keeps transfer qualifications at the end of a retained citation", () => {
  const report = fixture();
  const quote = `Supporting excerpt (International transfer wording). https://example.test/privacy · policy-text · UTF-16 offsets 0–620: ${"Retained transfer context. ".repeat(20)} Standard Contractual Clauses apply where required.`;
  const other = "Supporting excerpt (International transfer wording). https://example.test/privacy · policy-text · UTF-16 offsets 702–780: We may use another region for hosting.";
  report.appendix.retainedPolicy = {
    id: "policy", rows: [{
      id: "international_transfers_disclosure", title: "International transfer disclosure", displayStatus: "Observed",
      summary: "The governing privacy notice describes international transfers.", evidenceRefs: [quote, other],
    }],
  } as NonNullable<CanonicalReportExport["appendix"]["retainedPolicy"]>;
  const lines = pdfPolicyEvidenceLines(report, { text: text => [{ text: String(text) }], heading: text => ({ text }) });
  const cell = lines.find(line => line.kind === "tableRow")?.sourceCells?.[2];
  assert.ok(cell?.includes(quote) && cell.includes(other));
});

test("the document policy table preserves named, category and general recipient citations", () => {
  const report = fixture();
  const source = "https://example.test/privacy · policy-text";
  const citations = [
    `Supporting excerpt (Newsletter subscriptions). Named recipient: Mailchimp · ${source} · UTF-16 offsets 4–54: Your data is processed by Mailchimp on our behalf.`,
    `Supporting excerpt (Product delivery). Recipient category: delivery partners · ${source} · UTF-16 offsets 55–116: We share only the data our delivery partners need for delivery.`,
    `Supporting excerpt (Activity not specified). General recipient disclosure: service providers · ${source} · UTF-16 offsets 117–179: We may share customer data with service providers where needed.`,
  ];
  report.appendix.retainedPolicy = {
    id: "policy", rows: [{
      id: "recipients_vendor_categories_disclosure", title: "Recipients and vendor categories",
      displayStatus: "Limited", evidenceRefs: citations,
    }],
  } as NonNullable<CanonicalReportExport["appendix"]["retainedPolicy"]>;
  const lines = pdfPolicyEvidenceLines(report, { text: text => [{ text: String(text) }], heading: text => ({ text }) });
  const cell = lines.find(line => line.kind === "tableRow")?.sourceCells?.[2];
  assert.ok(cell && citations.every(citation => cell.includes(citation)));
});
