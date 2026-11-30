import assert from "node:assert/strict";
import test from "node:test";
import { aggregateFullSite } from "@website-signal-risk-scanner/shared";
import { buildScanCompletionEmail } from "./completion-email-content";
import { page, state, occurrence } from "../../../../packages/shared/src/full-site-crawl.test";

const reportUrl = "https://certscore.ai/app/scans/fixture";

test("executive summary uses distinct inventory and the report's first two priorities in both formats", () => {
  const aggregate = aggregateFullSite({ ...state, status: "completed" }, [
    page("homepage", [occurrence("service", "same"), occurrence("cookie", "cookie")]),
    page("interior", [occurrence("service", "same"), occurrence("service", "other")], "partial"),
  ]);
  const mail = buildScanCompletionEmail({
    summary: { ...aggregate, resources: undefined }, domain: "example.test", reportUrl,
    priorities: [
      { title: "Privacy & consent", status: "Review" },
      { title: "Form <label>", status: "Observed" },
      { title: "Third item", status: "Potential gap" },
    ],
  });
  assert.equal(mail.subject, "Your CertScore.ai report for example.test is ready");
  for (const body of [mail.text, mail.html]) {
    assert.match(body, /Across 2 page visits, CertScore.ai recorded 2 distinct services and 1 distinct cookie/);
    assert.match(body, /1 appeared only on pages beyond the homepage/);
    assert.match(body, /Where to focus/);
    assert.doesNotMatch(body, /Third item|limited coverage/i);
    assert.ok(body.includes(reportUrl));
  }
  assert.match(mail.text, /Privacy & consent \(Review\)/);
  assert.match(mail.html, /Form &lt;label&gt; \(Observed\)/);
});

test("report with exclusions leads with the actual activity captured", () => {
  const skipped = page("language-section", []);
  skipped.status = "excluded";
  skipped.limitation = "section_trap_limit";
  skipped.observation = null;
  const aggregate = aggregateFullSite({ ...state, status: "completed", stopReason: "sitemap_discovery_limited" }, [
    page("homepage", [{ ...occurrence("request", "request"), eventCount: 96 }]), skipped,
  ]);
  const mail = buildScanCompletionEmail({ summary: { ...aggregate, resources: undefined }, domain: "example.test", reportUrl });
  assert.match(mail.text, /Across 1 page visit, CertScore.ai recorded 96 network requests/);
  assert.match(mail.text, /No cookies or named services appeared in the scan inventory for those visits/);
  assert.doesNotMatch([mail.subject, mail.text, mail.html].join(" "), /limited coverage|sitemap|safety limit|Where to focus/i);
});

test("a stopped scan with no visits reports the reason without inventing findings", () => {
  const aggregate = aggregateFullSite({
    ...state, status: "stopped", stopReason: "robots_disallowed_all",
    robotsRestriction: "robots.txt prohibits crawling this site.",
  }, []);
  const mail = buildScanCompletionEmail({ summary: { ...aggregate, resources: undefined }, domain: "example.test", reportUrl });
  for (const body of [mail.text, mail.html]) {
    assert.match(body, /before it could record page activity/);
    assert.match(body, /robots.txt prohibits/);
    assert.doesNotMatch(body, /limited coverage|No cookies|Where to focus/i);
  }
});
