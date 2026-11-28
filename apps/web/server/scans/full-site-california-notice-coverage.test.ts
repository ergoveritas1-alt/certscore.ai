import assert from "node:assert/strict";
import test from "node:test";
import { collectionSurfaceInventorySchema } from "@certscore/contracts";
import { crawlObservationSchema, FULL_SITE_CONDITION, FULL_SITE_CONTRACT, type CrawlPage } from "@website-signal-risk-scanner/shared";
import { summarizeAdditionalPageNoticeCoverage } from "./full-site-california-notice-coverage";

const scanId = "56eea880-5f62-4135-b83b-33dcffab56dd";
const pageId = "17f7f319-1e12-4f3a-b4ad-3f3830bc7c6a";
const url = "https://example.test/contact";
const configurationHash = "a".repeat(64);

function pageFixture(): CrawlPage {
  const inventory = collectionSurfaceInventorySchema.parse({
    contractVersion: "certscore.collection-surface-inventory.v1", inventoryId: "inventory", sourceLane: "runtime_evidence",
    sourceScanner: "pre_consent_runtime", scenario: "fresh_pre_consent", observedAtMs: 100,
    consentStateAtTime: "pre_consent", pageUrl: url,
    coverage: {
      status: "complete", documentScope: "main_document", interactionMode: "none", candidateFormCount: 1,
      retainedFormCount: 1, candidateFieldCount: 1, retainedFieldCount: 1, inspectedFormCandidateCount: 1,
      inspectedFieldCandidateCount: 1, candidateScanTruncated: false, retentionTruncated: false, reasonCodes: [],
    },
    forms: [{
      formRef: "form", structure: "native_form", surfaceType: "contact", pageUrl: url, method: "post",
      actionRelationship: "self", candidateFieldCount: 1, retainedFieldCount: 1, fieldsTruncated: false,
      fields: [{
        fieldRef: "email", elementType: "input", inputType: "email", semanticCategory: "email",
        required: false, disabled: false, readOnly: false, confidence: 1, directVsInferred: "direct",
      }],
      evidenceRefs: [{ refId: "form" }], confidence: 1, directVsInferred: "direct",
      privacyDisclosure: { version: 2, truncated: false, excerpts: [] },
    }],
    evidenceRefs: [], confidence: 1, directVsInferred: "direct",
  });
  const observation = crawlObservationSchema.parse({
    contractVersion: FULL_SITE_CONTRACT, condition: FULL_SITE_CONDITION, parentScanId: scanId,
    pageJobId: pageId, attemptId: "bc18a2cd-0aec-4fc4-bc16-a8ae31a20b65", executionProfile: "inventory_only",
    requestedUrl: url, finalUrl: url, startedAt: "2026-11-28T01:00:00Z", completedAt: "2026-11-28T01:00:01Z",
    status: "completed", httpStatus: 200, failureKind: null, retryAfterSeconds: null, configurationHash,
    sourceHash: "b".repeat(64), limitations: [], occurrences: [], links: [], redirects: [],
    collectionSurfaces: { inventory, snapshots: [] },
  });
  return { id: pageId, url, finalUrl: url, source: "link", selectionReason: "linked", status: "completed",
    limitation: null, attemptCount: 1, observation };
}

test("distinguishes bounded empty inspections, positive disclosures, and limited coverage", () => {
  const page = pageFixture();
  const inventory = page.observation!.collectionSurfaces!.inventory;
  const form = inventory.forms[0]!;
  const coverage = () => summarizeAdditionalPageNoticeCoverage([page], scanId, configurationHash);
  assert.deepEqual(coverage(), { formsWithPersonalFields: 1, disclosureRetained: 0, noDisclosureNearForm: 1, limitedForms: 0, pagesWithoutCompleteInventory: 0 });
  form.privacyDisclosure!.version = 1;
  assert.equal(coverage().limitedForms, 1);
  form.privacyDisclosure!.version = 2;
  form.fieldsTruncated = true;
  assert.equal(coverage().limitedForms, 1);
  inventory.coverage.status = "limited";
  assert.equal(coverage().pagesWithoutCompleteInventory, 1);
  form.privacyDisclosure!.excerpts.push({ text: "We use your email to answer your request.", association: "inside_form", links: [] });
  assert.equal(coverage().disclosureRetained, 1);
});

test("requires evidence tied to the same crawl, visit, document and form", () => {
  for (const mutate of [
    (page: CrawlPage) => { page.observation!.parentScanId = pageId; },
    (page: CrawlPage) => { page.observation!.configurationHash = "c".repeat(64); },
    (page: CrawlPage) => { page.observation!.collectionSurfaces!.inventory.pageUrl = "https://example.test/other"; },
    (page: CrawlPage) => { page.observation!.httpStatus = 404; },
  ]) {
    const page = pageFixture();
    mutate(page);
    const coverage = summarizeAdditionalPageNoticeCoverage([page], scanId, configurationHash);
    assert.equal(coverage.formsWithPersonalFields, 0);
    assert.equal(coverage.pagesWithoutCompleteInventory, 1);
  }
  const page = pageFixture();
  page.observation!.collectionSurfaces!.inventory.forms[0]!.fields[0]!.semanticCategory = "search";
  assert.equal(summarizeAdditionalPageNoticeCoverage([page], scanId, configurationHash).formsWithPersonalFields, 0);
});
