import assert from "node:assert/strict";
import { test } from "node:test";
import { siteRejectActivityLabel, siteRejectChoiceLabel, siteRejectClickLabel, siteRejectCoverageSummary } from "./site-assessment.js";

test("full-site Reject wording uses scanned pages for clicks and completed clicks for measurement and confirmation", () => {
  const primary = { pagesScanned: 10, clickCompletedPages: 8, activityMeasuredPages: 8, cmpConfirmedPages: 0 };
  assert.equal(siteRejectCoverageSummary(primary), "Reject clicks completed on 8 of 10 scanned pages. Activity was measured after all 8 clicks. CertScore.ai could not verify whether the consent manager saved the choice on those 8 pages. Each page was tested independently.");
  assert.equal(siteRejectCoverageSummary({ ...primary, cmpConfirmedPages: 8 }),
    "Reject clicks completed on 8 of 10 scanned pages. Activity was measured after all 8 clicks. CertScore.ai verified that the consent manager saved the choice on 8 of 8 pages with a completed click. Each page was tested independently.");
  assert.equal(siteRejectCoverageSummary({ pagesScanned: 5, clickCompletedPages: 4, activityMeasuredPages: 3, cmpConfirmedPages: 2 }),
    "Reject clicks completed on 4 of 5 scanned pages. Activity was measured after 3 of 4 completed clicks. CertScore.ai verified that the consent manager saved the choice on 2 of 4 pages with a completed click. Each page was tested independently.");
  assert.equal(siteRejectCoverageSummary({ pagesScanned: 2, clickCompletedPages: 0, activityMeasuredPages: 0, cmpConfirmedPages: 0 }),
    "Reject clicks completed on 0 of 2 scanned pages. Post-click measurement and choice confirmation were unavailable. Each page was tested independently.");
});

test("page labels distinguish unverified choices, missing clicks and measured zero", () => {
  assert.equal(siteRejectChoiceLabel({ clickCompleted: true, cmpConfirmed: false }), "Choice unverified");
  assert.equal(siteRejectChoiceLabel({ clickCompleted: true, cmpConfirmed: true }), "Choice verified");
  assert.equal(siteRejectChoiceLabel({ clickCompleted: false, cmpConfirmed: false }), "—");
  assert.equal(siteRejectClickLabel(false), "No completed click recorded");
  assert.equal(siteRejectActivityLabel({ requestCount: 0, windowMs: 510, coverage: "complete" }), "0 requests observed in 0.51 s");
  assert.equal(siteRejectActivityLabel(null), "Measurement unavailable");
});
