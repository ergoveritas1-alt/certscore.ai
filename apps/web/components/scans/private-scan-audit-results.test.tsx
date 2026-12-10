import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PrivateScanAuditResults } from "./private-scan-audit-results";
import { SHADOW_REPORT } from "./report-lab/shadow-report-data";

test("a completed scan renders retained results without a separate audit artifact", () => {
  const html = renderToStaticMarkup(<PrivateScanAuditResults report={{
    ...SHADOW_REPORT,
    cmpAudit: undefined,
    gdprTransparencyRows: [{
      id: "privacy_notice_availability",
      title: "Privacy notice available",
      status: "Observed",
      summary: "A privacy notice was observed during this visit.",
      evidenceJson: {},
      correctionSteps: [],
    }],
    formsSummary: {
      contractVersion: "certscore.forms-summary.v1",
      scope: "starting_page_reportable_observations",
      totalObserved: 0,
      preConsentObserved: null,
      afterAcceptObserved: null,
      preConsentCapture: "unavailable",
      afterAcceptCapture: "unavailable",
    },
  }} />);
  assert.match(html, /id="audit-spider-graphs"/);
  assert.match(html, /Starting-page checks from this scan/);
  assert.match(html, /Privacy notice available.*Observed/);
  assert.match(html, /A privacy notice was observed during this visit/);
  assert.match(html, /Forms.*Unassessed/);
  assert.doesNotMatch(html, /0 form observations retained/);
});

test("a scan without a ready report shows its state inside the private section", () => {
  assert.match(renderToStaticMarkup(<PrivateScanAuditResults pending />), /Audit results and evidence.*Pending/);
  assert.match(renderToStaticMarkup(<PrivateScanAuditResults />), /Audit results and evidence.*Unavailable/);
});
