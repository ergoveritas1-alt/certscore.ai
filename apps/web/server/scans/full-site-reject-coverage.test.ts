import assert from "node:assert/strict";
import test from "node:test";
import { afterRejectClickProjection, afterRejectProjection } from "../../lib/scans/test-fixtures/after-reject-scoring";
import { projectSiteRejectPage, summarizeSiteRejectPages } from "./full-site-reject-coverage";

const page = (id: string) => ({ id, url: `https://example.test/${id}?private=discard` });

test("full-site Reject counts independent evidence once per scanned page, including a verified zero", () => {
  const empty = afterRejectClickProjection();
  empty.afterActionCapture!.requestIds = [];
  empty.afterActionCapture!.requestAncestry = [];
  empty.afterActionRequests = [];
  const clickOnly = afterRejectClickProjection();
  clickOnly.afterActionCapture = undefined;
  clickOnly.afterActionRequests = undefined;
  clickOnly.afterActionStorage = undefined;
  const rows = [
    projectSiteRejectPage(page("confirmed"), afterRejectProjection()),
    projectSiteRejectPage(page("unconfirmed"), afterRejectClickProjection()),
    projectSiteRejectPage(page("zero"), empty),
    projectSiteRejectPage(page("click-only"), clickOnly),
    projectSiteRejectPage(page("unavailable"), undefined),
  ];
  const summary = summarizeSiteRejectPages([...rows, rows[0]!]);
  assert.deepEqual(summary, {
    pagesScanned: 5, clickCompletedPages: 4, cmpConfirmedPages: 1, activityMeasuredPages: 3,
    pages: rows,
  });
  assert.equal(rows[0]?.cmpConfirmed, true);
  assert.equal(rows[1]?.cmpConfirmed, false);
  assert.deepEqual(rows[1]?.activity, { windowMs: 510, requestCount: 1, coverage: "complete" });
  assert.deepEqual(rows[2]?.activity, { windowMs: 510, requestCount: 0, coverage: "complete" });
  assert.equal(rows[2]?.url, "https://example.test/zero?private=%5Bredacted%5D");
  assert.equal(rows[3]?.clickCompleted, true);
  assert.equal(rows[3]?.activity, null);
  assert.equal(rows[4]?.activity, null);
});

test("a limited window preserves observed requests and cannot establish zero", () => {
  const limited = afterRejectClickProjection();
  limited.afterActionCapture!.requestsDropped = 1;
  limited.captureCoverage!.requestsDroppedAfterAction = 1;
  assert.deepEqual(projectSiteRejectPage(page("limited"), limited).activity, {
    windowMs: 510, requestCount: 1, coverage: "limited",
  });
  limited.afterActionCapture!.requestIds = [];
  limited.afterActionCapture!.requestAncestry = [];
  limited.afterActionRequests = [];
  assert.equal(projectSiteRejectPage(page("limited-empty"), limited).activity, null);
});
