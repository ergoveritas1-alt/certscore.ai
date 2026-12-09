import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ERGOVERITAS_HOMEPAGE, ERGOVERITAS_HOMEPAGE_REJECT_PAGE, ERGOVERITAS_KLARO_CANARY_ROOT, KLARO_LOOPBACK_CANARY_PATH,
  SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY, fullSiteCrossPageRejectSchema } from "@certscore/contracts";
import { CrossPageRejectEvidenceCard, FullSiteCrossPageRejectCard, RejectJourneyDetails } from "./cross-page-reject-evidence";
import { ConsentTrackingSummary } from "./consent-tracking-summary";
import { WithdrawalSummary } from "./withdrawal-evidence";
import { summarizeWithdrawalPages } from "../../lib/scans/withdrawal-report";
import { projectCrossPageRejectInventory } from "../../lib/scans/cross-page-reject-inventory";
import { summarizeRejectJourneys } from "../../lib/scans/cross-page-reject-summary";

const auditedUrl = "http://127.0.0.1:3000/a";
const loopbackCanaryRoot = "http://127.0.0.1:3486" + KLARO_LOOPBACK_CANARY_PATH;
const journey = {
  contractVersion: "certscore.cross-page-reject-evidence.v1",
  scanId: "pilot",
  auditedUrl,
  rejectUrl: "http://127.0.0.1:3000/b",
  synthetic: true,
  elapsedMs: 18_000,
};
const before = {
  documentId: "a".repeat(32),
  navigationStartedAtMs: 0,
  observedUntilMs: 5_000,
  requestedWindowMs: 5_000,
  observedWindowMs: 5_000,
  networkCapture: "complete",
  requests: [],
  fixtureAnalyticsStorage: "present",
  storageWrites: [],
  storageCapture: "sampled_setter_calls",
};
const reject = {
  documentId: "b".repeat(32), confirmedAtMs: 6_000, observedUntilMs: 8_000,
  observedWindowMs: 2_000, label: "Reject all",
};
const returned = {
  ...before, documentId: "c".repeat(32), navigationStartedAtMs: 9_000,
  observedUntilMs: 14_000, decisionCookie: "sent", decisionReadback: "accepted",
  prompt: { start: "hidden", end: "hidden" }, earlierDocumentRequestsExcluded: 1,
};
const html = (value: unknown) =>
  renderToStaticMarkup(<CrossPageRejectEvidenceCard value={value} scanId="pilot" auditedUrl={auditedUrl} />);

test("report explains an early exit without inventing a baseline or a Reject click", () => {
  const rendered = html({ ...journey, outcome: "link_unavailable",
    termination: { stage: "select_b", reason: "no_eligible_second_page", atMs: 150 } });
  assert.match(rendered, /No eligible second page found/);
  assert.match(rendered, /Planned Reject page/);
  assert.doesNotMatch(rendered, /Reject confirmed|Simulated analytics responses/);
});

test("a verified homepage return shows completion without inventing a tracking count", () => {
  const pair = { auditedUrl: ERGOVERITAS_HOMEPAGE, rejectUrl: ERGOVERITAS_HOMEPAGE_REJECT_PAGE };
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const evidence = { ...journey, ...pair, scanId, before, reject, outcome: "completed", returned: {
    ...returned, fixtureAnalyticsStorage: "unknown", decisionReadback: "denied",
  } };
  const report = { results: [fullSiteCrossPageRejectSchema.parse({
    scanId, auditedUrl: pair.auditedUrl, result: { status: "observed", evidence },
  })], missing: 0 };
  assert.deepEqual(summarizeRejectJourneys(report), {
    count: null, lowerBound: false, measured: 0, incomplete: 0, completedWithoutCount: 1,
  });
  const markup = renderToStaticMarkup(<RejectJourneyDetails report={report} headingId="homepage-journey" />);
  assert.match(markup, /Verified click.*Reject read back on return/);
  assert.doesNotMatch(markup, /Simulated analytics responses/);
});

test("a verified same-origin return is shown independently from its limited request count", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const auditedUrl = "https://example.test/a";
  const evidence = { ...journey, scanId, auditedUrl, rejectUrl: "https://example.test/b",
    routePolicy: SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY, before, reject, outcome: "completed",
    returned: { ...returned, decisionReadback: "denied", sameOriginActivity: [] },
  };
  const result = fullSiteCrossPageRejectSchema.parse({ scanId, auditedUrl, result: { status: "observed", evidence } });
  const report = { results: [result], missing: 0 };
  assert.equal(summarizeRejectJourneys(report).count, null);
  assert.equal(summarizeRejectJourneys(report).completedWithoutCount, 1);
  const tile = renderToStaticMarkup(<ConsentTrackingSummary rejectJourneys={report} tiles={[
    { id: "reject", label: "After Reject click", count: 0, unit: "flagged items", state: "recorded" },
  ]} />);
  assert.match(tile, /title="No verified count">NA<\/span>.*>Cross-page<\/span>/);
  assert.doesNotMatch(tile, /Completed|Cross-page check/);
  const markup = renderToStaticMarkup(<RejectJourneyDetails siteOverview report={report} headingId="same-origin-journey" />);
  assert.match(markup, /Reject was still saved on 1 verified return/);
  assert.match(markup, /1 verified return has limited tracking coverage/);
  assert.doesNotMatch(markup, /0 items after Reject/);
  const storageReturn = { ...evidence.returned, decisionCookie: "not_sent", deliveryAssessment: "not_applicable",
    localStorageDecision: { key: "consent:settings", onReject: "denied", onReturn: { start: "unknown", end: "denied" } },
    sameOriginActivityScope: "main_document_same_origin_get" };
  const withReturn = (returned: typeof storageReturn) => ({
    scanId, auditedUrl, result: { status: "observed", evidence: { ...evidence, returned } },
  });
  const completed = { results: [fullSiteCrossPageRejectSchema.parse(withReturn(storageReturn))], missing: 0 };
  assert.deepEqual(summarizeRejectJourneys(completed), {
    count: 0, measured: 1, incomplete: 0, completedWithoutCount: 0, lowerBound: false,
  });
  const completedMarkup = renderToStaticMarkup(<RejectJourneyDetails siteOverview report={completed} headingId="same-origin-zero" />);
  assert.match(completedMarkup, /0 items after Reject/);
  assert.match(completedMarkup, /non-essential GET requests completed by the main page on the same origin/);
  assert.equal(fullSiteCrossPageRejectSchema.safeParse(withReturn({ ...storageReturn, observedWindowMs: 1 })).success, false);
  assert.equal(fullSiteCrossPageRejectSchema.safeParse(withReturn({ ...storageReturn, decisionReadback: "unknown" })).success, false);
  const changedOrigin = { ...result, result: { status: "observed", evidence: { ...evidence, rejectUrl: "https://different.test/b" } } };
  assert.equal(fullSiteCrossPageRejectSchema.safeParse(changedOrigin).success, false);

  const collected = fullSiteCrossPageRejectSchema.parse({
    scanId, auditedUrl, result: { status: "observed", evidence: { ...evidence, returned: {
      ...evidence.returned, sameOriginActivity: [
        { path: "/counts/a", fixturePurpose: "analytics", method: "GET", status: 200, startedAtMs: 9150, completion: "finished" },
        { path: "/counts/b", fixturePurpose: "session_replay", method: "GET", status: 200, startedAtMs: 9160, completion: "finished" },
      ],
    } } },
  });
  const counted = { results: [collected], missing: 0 };
  assert.equal(summarizeRejectJourneys(counted).count, 2);
  const countedMarkup = renderToStaticMarkup(<RejectJourneyDetails siteOverview report={counted} headingId="same-origin-collected" />);
  assert.match(countedMarkup, /2 items after Reject/);
  assert.match(countedMarkup, /Simulated analytics/);
  assert.match(countedMarkup, /Simulated session replay/);
});

test("a completed homepage request capture reports a measured zero without fixture storage", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const auditedUrl = ERGOVERITAS_HOMEPAGE;
  const evidence = { ...journey, scanId, auditedUrl, rejectUrl: ERGOVERITAS_HOMEPAGE_REJECT_PAGE,
    before, reject, outcome: "completed", returned: {
      ...returned, networkCapture: "limited", fixtureAnalyticsStorage: "unknown", decisionReadback: "denied",
      observedWindowMs: 5_012, observedUntilMs: 14_012,
      homepageActivity: { scope: "permitted_same_origin_requests", requests: [] },
    },
  };
  const report = { results: [fullSiteCrossPageRejectSchema.parse({
    scanId, auditedUrl, result: { status: "observed", evidence },
  })], missing: 0 };
  assert.deepEqual(summarizeRejectJourneys(report), {
    count: 0, lowerBound: false, measured: 1, incomplete: 0, completedWithoutCount: 0,
  });
  const markup = renderToStaticMarkup(<RejectJourneyDetails report={report} headingId="homepage-journey" />);
  assert.match(markup, /0 items after Reject.*permitted same-origin capture/);
  assert.match(markup, /Return observation<\/dt><dd[^>]*>5\.012 s after the initial page readback/);

  const unrouted = fullSiteCrossPageRejectSchema.parse({
    scanId, auditedUrl: ERGOVERITAS_HOMEPAGE_REJECT_PAGE,
    result: { status: "unavailable", reason: "no_approved_route" },
  });
  const site = { results: [...report.results, unrouted], missing: 0 };
  assert.equal(summarizeRejectJourneys(site).count, null);
  assert.match(renderToStaticMarkup(<RejectJourneyDetails report={site} headingId="mixed-coverage" />),
    /No eligible second page was available/);

});

test("report shows a transient prompt and cookie mismatch on a completed return", () => {
  const rendered = html({ ...journey, before, reject, outcome: "completed", returned: {
    ...returned, deliveryAssessment: "cookie_sent_accepted", consentTimeline: {
      transitions: [
        { offsetMs: 10, prompt: "hidden", decision: "denied" },
        { offsetMs: 300, prompt: "visible", decision: "denied" },
        { offsetMs: 500, prompt: "hidden", decision: "accepted" },
      ], truncated: false,
    },
  } });
  assert.match(rendered, /The return request carried the Reject cookie, and the consent manager reported Accept/);
  assert.match(rendered, /Prompt visible/);
  assert.match(rendered, /Reject confirmed/);
});

test("a Klaro loopback return shows the saved local storage decision separately from the cookie", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const root = loopbackCanaryRoot;
  const auditedUrl = root + "clean.html";
  const report = { results: [fullSiteCrossPageRejectSchema.parse({
    scanId, auditedUrl, result: { status: "observed", evidence: {
      ...journey, scanId, auditedUrl, rejectUrl: root + "reject.html", before, reject, outcome: "completed",
      returned: { ...returned, decisionCookie: "not_sent", decisionReadback: "denied", fixtureAnalyticsStorage: "absent",
        localStorageDecision: { key: "certscore_klaro_fixture", onReject: "denied", onReturn: { start: "denied", end: "denied" } },
      },
    } },
  })], missing: 0 };
  const markup = renderToStaticMarkup(<RejectJourneyDetails report={report} headingId="storage-return" />);
  assert.match(markup, /0 items after Reject/);
  assert.match(markup, /Reject in local storage.*Reject read back on return/);
  assert.match(markup, /Decision cookie<\/dt><dd[^>]*>Absent from the return request/);
  assert.match(markup, /Local storage at start \/ end<\/dt><dd[^>]*>Reject \/ Reject/);
});

test("report retains verified B and the positive response from a changed A document", () => {
  const rendered = html({ ...journey, before, reject, outcome: "return_incomplete", returned: {
    ...returned, decisionReadback: "unknown", networkCapture: "limited", observedWindowMs: 3_000,
    requests: [{ path: "/analytics.json", method: "GET", status: 200, startedAtMs: 10_000, completion: "finished" }],
    extendedCoverage: {
      network: [{ scope: "iframe", evidence: "blocked_attempt", observations: 1 }],
      serviceWorkers: "blocked",
      storage: { coverage: "limited", changes: [] },
    },
  }, termination: { stage: "return_a", reason: "document_changed", atMs: 14_000 } });
  assert.match(rendered, /The expected document changed/);
  assert.match(rendered, /Reject confirmed/);
  assert.match(rendered, /1 observed · limited/);
  assert.match(rendered, /GET \/analytics\.json · HTTP 200/);
  assert.match(rendered, /Iframe · 1 blocked attempt/);
});

test("full-site report displays a bound pilot result and ignores another page's receipt", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const url = loopbackCanaryRoot + "clean.html";
  const render = (value: unknown, auditedUrl = url) => renderToStaticMarkup(
    <FullSiteCrossPageRejectCard value={value} scanId={scanId} auditedUrl={auditedUrl} />,
  );
  const unavailable = { scanId, auditedUrl: url, result: { status: "unavailable", reason: "crawl_policy" } };
  assert.match(render(unavailable), /could not confirm that both pages were eligible/);
  assert.equal(render(unavailable, "http://127.0.0.1:3000/other"), "");
  const evidence = { ...journey, scanId, auditedUrl: url, rejectUrl: loopbackCanaryRoot + "reject.html",
    outcome: "completed", before, reject, returned };
  assert.match(render({ scanId, auditedUrl: url, result: { status: "observed", evidence } }), /Reject confirmed/);
});

test("the Reject tile labels both paths and can expand with zero items on each", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const url = loopbackCanaryRoot + "clean.html";
  const evidence = { ...journey, scanId, auditedUrl: url, rejectUrl: loopbackCanaryRoot + "reject.html",
    outcome: "completed", before, reject, returned: { ...returned, fixtureAnalyticsStorage: "absent" } };
  const receipt = fullSiteCrossPageRejectSchema.parse({ scanId, auditedUrl: url, result: { status: "observed", evidence } });
  const report = { results: [receipt], missing: 0 };
  assert.deepEqual(summarizeRejectJourneys(report), { count: 0, lowerBound: false, measured: 1, incomplete: 0, completedWithoutCount: 0 });
  assert.equal(summarizeRejectJourneys({ ...report, missing: 1 }).count, null);
  const markup = renderToStaticMarkup(<ConsentTrackingSummary rejectJourneys={report} tiles={[
    { id: "reject", label: "After Reject click", count: 0, unit: "flagged items", state: "recorded" },
  ]} />);
  assert.match(markup, /<button[^>]*aria-expanded="false"/);
  assert.match(markup, />0<.*Same page.*>0<.*Cross-page/);
  assert.doesNotMatch(markup, /P[12]:/);
});

test("P2 counts the distinct optional endpoint and storage key and preserves incomplete coverage", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const url = loopbackCanaryRoot + "clean.html";
  const request = { path: new URL("analytics.json", url).pathname, method: "GET", status: 200, startedAtMs: 10_000, completion: "finished" };
  const cmp = { ...request, path: new URL("journey.js", url).pathname };
  const observe = (sample: object) => {
    const evidence = { ...journey, scanId, auditedUrl: url, rejectUrl: loopbackCanaryRoot + "reject.html",
      outcome: "completed", before, reject, returned: { ...returned, ...sample } };
    const receipt = fullSiteCrossPageRejectSchema.parse({ scanId, auditedUrl: url, result: { status: "observed", evidence } });
    return summarizeRejectJourneys({ results: [receipt], missing: 0 });
  };
  assert.deepEqual(observe({ requests: [request, { ...request, startedAtMs: 10_010 }, cmp],
    storageWrites: [{ type: "local_storage", name: "certscore_fixture_consent" }] }),
  { count: 2, lowerBound: false, measured: 1, incomplete: 0, completedWithoutCount: 0 });
  assert.deepEqual(observe({ requests: [cmp] }), { count: 1, lowerBound: false, measured: 1, incomplete: 0, completedWithoutCount: 0 });
  assert.deepEqual(observe({ requests: [{ ...request, completion: "response_only" }], fixtureAnalyticsStorage: "absent" }),
    { count: null, lowerBound: false, measured: 0, incomplete: 1, completedWithoutCount: 0 });
  assert.deepEqual(observe({ requests: [request], fixtureAnalyticsStorage: "unknown" }),
    { count: 1, lowerBound: true, measured: 0, incomplete: 1, completedWithoutCount: 0 });
});

test("saved ErgoVeritas canary replay evidence counts once in the overview and timeline", () => {
  const scanId = "1127a800-4ec2-4a1b-924d-352a7d8ffbd3";
  const auditedUrl = ERGOVERITAS_KLARO_CANARY_ROOT + "dirty.html";
  const request = (name: string, startedAtMs: number) => ({
    path: new URL(name, auditedUrl).pathname, method: "GET", status: 200, startedAtMs, completion: "finished",
  });
  const replay = request("dirty-replay.json", 10_100);
  const evidence = {
    ...journey, scanId, auditedUrl, rejectUrl: ERGOVERITAS_KLARO_CANARY_ROOT + "reject.html", outcome: "completed",
    before: { ...before, requests: [request("dirty-replay.json", 100)] }, reject,
    returned: { ...returned, requests: [request("analytics.json", 10_010), replay, { ...replay, startedAtMs: 10_200 }] },
  };
  const receipt = fullSiteCrossPageRejectSchema.parse({ scanId, auditedUrl, result: { status: "observed", evidence } });
  const report = { results: [receipt], missing: 0 };
  const inventory = projectCrossPageRejectInventory(receipt);
  assert.deepEqual(inventory?.resources.map(row => row.name).sort(), [
    "Simulated analytics request", "Simulated analytics storage key", "Synthetic session replay request",
  ]);
  assert.deepEqual(summarizeRejectJourneys(report), { count: 3, lowerBound: false, measured: 1, incomplete: 0, completedWithoutCount: 0 });
  const tile = renderToStaticMarkup(<ConsentTrackingSummary rejectJourneys={{ ...report, missing: 1 }} tiles={[
    { id: "reject", label: "After Reject click", count: 10, unit: "flagged items", state: "recorded" },
  ]} />);
  assert.match(tile, /title="Incomplete capture">3<.*Cross-page/);
  assert.doesNotMatch(tile, /≥/);
  const partial = fullSiteCrossPageRejectSchema.parse({ scanId, auditedUrl, result: {
    status: "observed", evidence: { ...evidence, returned: { ...evidence.returned, networkCapture: "limited", decisionReadback: "denied" } },
  } });
  const homepage = fullSiteCrossPageRejectSchema.parse({ scanId, auditedUrl: ERGOVERITAS_HOMEPAGE,
    result: { status: "unavailable", reason: "no_approved_route" },
  });
  const expanded = renderToStaticMarkup(<RejectJourneyDetails
    report={{ results: [partial, homepage], missing: 0 }} headingId="partial-journey" />);
  assert.equal((expanded.match(/3 items after Reject/g) ?? []).length, 3);
  assert.doesNotMatch(expanded, /At least|≥/);
  assert.match(expanded, /1 observation was incomplete/);
  const overview = renderToStaticMarkup(<ConsentTrackingSummary crawl siteOverview initialTile="reject"
    rejectJourneys={{ results: [partial, homepage], missing: 0, servicesByScan: { [scanId]: ["LinkedIn Insight Tag"] } }} tiles={[
      { id: "reject", label: "After Reject click", count: 10, unit: "flagged items", state: "recorded", services: ["Microsoft Clarity"] },
    ]} />);
  assert.match(overview, /Reject on the same page.*Identified services.*Microsoft Clarity.*After rejecting on another page/);
  assert.match(overview, /Reject was still saved on 1 verified return/);
  assert.match(overview, /After rejecting on another page.*Identified services.*LinkedIn Insight Tag.*Items observed after Reject.*Simulated analytics request.*analytics\.json/);
  assert.doesNotMatch(overview, /Pages tested after rejecting on another page|dirty\.html|Starting page/);
  for (const showTimeline of [false, true]) {
    const rendered = renderToStaticMarkup(<RejectJourneyDetails report={report} headingId="journey" showTimeline={showTimeline} />);
    assert.match(rendered, /Identified services.*None identified in the saved return evidence/);
    const itemList = rendered.match(/<ul[^>]+aria-label="Items observed after Reject"[^>]*>.*?<\/ul>/)?.[0];
    assert(itemList);
    assert.equal([...itemList.matchAll(/<li /g)].length, 3);
    assert.match(itemList, /Simulated analytics request/);
    assert.match(itemList, /Synthetic session replay request/);
    assert.match(itemList, /Simulated analytics storage key.*optional-analytics/);
    assert.match(rendered, /Verified click.*3 items after Reject.*3 non-essential.*Observed duration.*On return/);
    assert.doesNotMatch(rendered, /Distinct requests|Cookies &amp; storage/);
  }
});

test("withdrawal shows only services identified after confirmation at either report scope", () => {
  const request = { label: "Session replay", resource: "https://rs.fullstory.com/rec/page?fixture=withdrawal",
    purpose: "session_replay" as const, method: "GET", httpStatus: 204, awaitingResponseAtEnd: false };
  const page = { auditedUrl: "https://example.test/", pageId: "996ac2ec-178c-4596-a80b-03168478c437", status: "completed" as const,
    readbackLabel: "Denied", confirmedAtMs: 500, windowMs: 2_000, extended: false, itemCount: 1,
    requests: [{ ...request, phase: "confirmed_withdrawal" as const }] };
  const second = { ...page, pageId: "998273dc-d936-42b2-954a-9db786249629", itemCount: 0,
    requests: [{ ...request, phase: "save_transition" as const }] };
  for (const pages of [[page], [page, second]]) {
    const markup = renderToStaticMarkup(<WithdrawalSummary report={summarizeWithdrawalPages(pages)} />);
    assert.match(markup, /Identified services.*FullStory/);
  }
  const markup = renderToStaticMarkup(<WithdrawalSummary report={summarizeWithdrawalPages([second])} />);
  assert.match(markup, /Identified services.*No service details were captured after withdrawal/);
  assert.doesNotMatch(markup, /FullStory/);

  const analytics = { ...request, resource: "https://example.test/analytics.json", label: "Analytics", purpose: "analytics" as const, httpStatus: 200,
    phase: "confirmed_withdrawal" as const };
  const replay = { ...analytics, resource: "https://example.test/dirty-replay.json", label: "Session replay", purpose: "session_replay" as const };
  const unattributed = { ...page, itemCount: 4, requests: [analytics, analytics, analytics, replay] };
  const site = renderToStaticMarkup(<WithdrawalSummary report={summarizeWithdrawalPages([unattributed, second])} />);
  assert.match(site, /4 non-essential requests on 1 page/);
  assert.match(site, /The requests below went to the site itself.*provider behind them is unknown/);
  assert.match(site, /analytics\.json · HTTP 200 · 3 requests/);
  assert.match(site, /dirty-replay\.json · HTTP 200 · 1 request/);
});
