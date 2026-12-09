import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import test from "node:test";
import {
  CROSS_PAGE_REJECT_PILOT_VERSION,
  ERGOVERITAS_CROSS_PAGE_REJECT_ROOT,
  crossPageRejectEvidenceForScan,
  crossPageRejectEvidenceSchema,
  type CrossPageRejectEvidence,
} from "@certscore/contracts";
import { handler } from "./handler.js";

const cases = ["quiet", "forgotten", "activity", "ignored", "no-link", "no-control", "control-unknown",
  "existing-b", "unverified", "redirect", "return-http", "return-change", "return-timeout"] as const;
const lateAnalyticsDelayMs = 3_500;
const delayedConfirmationMs = 1_800;

function fixtureDocument(input: {
  scenario: string; page: string; decision: "denied" | "undecided" | "accepted" | "unknown";
  returned: boolean; resourceOrigin: string;
}) {
  const { scenario, page, decision, returned, resourceOrigin } = input;
  const isA = page === "a";
  const noControl = !isA && (scenario === "no-control" || scenario === "control-unknown");
  const target = scenario === "no-link" ? '<a href="#content">Same document</a>' : '<p><a href="b">Read the next page</a></p>';
  const cookiePath = scenario === "forgotten" ? "/" + scenario + "/b" : "/" + scenario + "/";
  return `<!doctype html><html lang="en"><title>Cross-page Reject fixture</title><main>
    <h1>Page ${page.toUpperCase()}</h1>
    <p data-certscore-fixture-decision="${decision}">Current choice: ${decision}</p>
    <section id="certscore-fixture-consent-banner" aria-label="Cookie choices"
      ${scenario === "no-control" ? 'data-certscore-fixture-control-inventory="complete"' : ""}
      ${decision === "denied" || decision === "accepted" ? "hidden" : ""}>
      <p>Choose optional cookies</p>
      ${noControl ? "" : '<button type="button" data-certscore-consent-action="reject">Reject all</button>'}
      <button type="button">Accept all</button>
    </section>
    ${isA ? target : ""}
  </main><script>
    ${!isA && !noControl ? `document.querySelector('[data-certscore-consent-action]').addEventListener('click', () => {
      navigator.sendBeacon('late', 'reject-click');
      ${scenario !== "unverified" ? `setTimeout(() => {
        localStorage.setItem('certscore_fixture_consent', 'rejected');
        document.cookie = 'certscore_fixture_choice=denied; Path=${cookiePath}; SameSite=Lax';
        document.querySelector('[data-certscore-fixture-decision]').dataset.certscoreFixtureDecision = 'denied';
        document.querySelector('#certscore-fixture-consent-banner').hidden = true;
      }, ${scenario === "activity" ? delayedConfirmationMs : 0});` : ""}
    });` : ""}
    ${isA && !returned ? "fetch('baseline').catch(() => {}); localStorage.setItem('before-only', 'initial');" : ""}
    ${isA && scenario === "quiet" ? "setTimeout(() => history.replaceState({}, '', location.href), 300);" : ""}
    ${isA && returned && scenario === "activity" ? `setTimeout(() => {
      fetch('analytics').then(response => response.json()).catch(() => {});
      localStorage.setItem('optional-analytics', 'fixture');
    }, ${lateAnalyticsDelayMs});` : ""}
    ${isA && returned && scenario === "activity" ? `
      setTimeout(() => { document.querySelector('#certscore-fixture-consent-banner').hidden = false; }, 300);
      setTimeout(() => {
        document.querySelector('#certscore-fixture-consent-banner').hidden = true;
        document.querySelector('[data-certscore-fixture-decision]').dataset.certscoreFixtureDecision = 'accepted';
      }, 600);
      const key = 'before-only';
      localStorage.removeItem(key);
      const db = indexedDB.open('pilot-fixture', 1);
      db.onupgradeneeded = () => { db.result.createObjectStore('pilot-store'); };
      db.onsuccess = () => {
        const txn = db.result.transaction('pilot-store', 'readwrite');
        txn.objectStore('pilot-store').put('synthetic', 'sample');
      };
      caches.open('pilot-cache').then(cache => cache.put('/fixture-resources/cache-key', new Response('synthetic')));
      fetch(${JSON.stringify(resourceOrigin + "/fixture-resources/signal")}).then(r => r.json()).catch(() => {});
      const frame = document.createElement('iframe');
      frame.src = '/fixture-resources/frame';
      document.body.append(frame);
      new Worker('/fixture-resources/worker.js');
    ` : ""}
    ${isA && returned && scenario === "return-change" ? `
      fetch('baseline').then(response => response.json()).catch(() => {});
      setTimeout(() => history.replaceState({}, '', 'changed'), 300);
    ` : ""}
  </script></html>`;
}

test("local Reject handler reopens A with B's confirmed choice and keeps document evidence separate", { concurrency: 2 }, async group => {
  const traffic: Array<{ path: string; cookie: string; at: number; lifecycle: "start" | "end" }> = [];
  const aVisits = new Map<string, number>();
  const lingering = new Map<string, ServerResponse>();
  const crossOrigin = createServer((req, res) => {
    if (req.url !== "/fixture-resources/signal") { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }).end("{}");
  });
  await new Promise<void>((resolve, reject) => crossOrigin.once("error", reject).listen(0, "127.0.0.1", resolve));
  const resources = crossOrigin.address();
  assert.ok(resources && typeof resources !== "string");
  const resourceOrigin = "http://127.0.0.1:" + resources.port;
  const server = createServer((req, res) => {
    const path = req.url ?? "";
    const [, scenario, route] = path.split("/");
    if (!scenario) { res.writeHead(404).end(); return; }
    const cookie = req.headers.cookie ?? "";
    traffic.push({ path, cookie, at: performance.now(), lifecycle: "start" });
    res.once("finish", () => traffic.push({ path, cookie, at: performance.now(), lifecycle: "end" }));
    const headers = { "cache-control": "no-store", "referrer-policy": "same-origin" };
    if (path === "/fixture-resources/frame") {
      res.writeHead(200, { ...headers, "content-type": "text/html" })
        .end("<script>fetch('/fixture-resources/child').then(r=>r.json());</script>");
      return;
    }
    if (path === "/fixture-resources/worker.js") {
      res.writeHead(200, { ...headers, "content-type": "application/javascript" })
        .end("fetch('/fixture-resources/child').then(r=>r.json());");
      return;
    }
    if (path === "/fixture-resources/child") {
      res.writeHead(200, { ...headers, "content-type": "application/json" }).end("{}");
      return;
    }
    if (route === "late") {
      lingering.set(scenario, res);
      res.once("close", () => lingering.delete(scenario));
      return;
    }
    if (route === "analytics" || route === "baseline") {
      res.writeHead(200, { ...headers, "content-type": "application/json" }).end('{}');
      return;
    }
    if (scenario === "redirect" && route === "b") {
      res.writeHead(302, { ...headers, location: "/redirect/unapproved" }).end();
      return;
    }
    if (route !== "a" && route !== "b") { res.writeHead(404, headers).end(); return; }

    if (route === "a") aVisits.set(scenario, (aVisits.get(scenario) ?? 0) + 1);
    const returned = route === "a" && aVisits.get(scenario) === 2;
    if (returned && scenario === "return-timeout") return;
    if (returned && scenario === "return-http") { res.writeHead(503, headers).end(); return; }
    if (returned) {
      res.once("finish", () => {
        const pending = lingering.get(scenario);
        if (pending) setTimeout(() => pending.writeHead(204, headers).end(), 100);
      });
    }
    const decision = route === "b" && scenario === "existing-b" ? "accepted" :
      route === "b" && scenario === "control-unknown" ? "unknown" :
      cookie.split(/;\s*/).includes("certscore_fixture_choice=denied") && scenario !== "ignored" ? "denied" : "undecided";
    res.writeHead(200, { ...headers, "content-type": "text/html; charset=utf-8" });
    res.end(fixtureDocument({ scenario, page: route, decision, returned, resourceOrigin }));
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject).listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = "http://127.0.0.1:" + address.port;
    const receipts = new Map<string, CrossPageRejectEvidence>();
    await Promise.all(cases.map(scenario => group.test(scenario, async () => {
      const plan = {
        contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION,
        scanId: "cross-page-" + scenario,
        auditedUrl: origin + "/" + scenario + "/a",
        rejectUrl: origin + "/" + scenario + "/b",
        ...(scenario === "activity" ? { fixtureResourceOrigin: resourceOrigin } : {}),
      };
      const receipt = crossPageRejectEvidenceSchema.parse(await handler(plan));
      receipts.set(scenario, receipt);
      assert.deepEqual(crossPageRejectEvidenceForScan(receipt, plan.scanId, plan.auditedUrl), receipt);
      assert.equal(crossPageRejectEvidenceForScan(receipt, "unrelated", plan.auditedUrl), undefined);
      assert.equal(crossPageRejectEvidenceForScan(receipt, plan.scanId, plan.rejectUrl), undefined);
      const events = traffic.filter(event => event.path.startsWith("/" + scenario + "/"));
      if (scenario === "no-link") {
        assert.equal(receipt.outcome, "link_unavailable");
        assert.equal(receipt.termination?.reason, "no_eligible_second_page");
        assert.equal(receipt.before, undefined);
        assert.ok(receipt.elapsedMs < 5_000);
        assert.ok(!events.some(row => row.path.endsWith("/b")));
        return;
      }
      assert.deepEqual(receipt.before?.requests.map(row => row.path), ["/" + scenario + "/baseline"],
        JSON.stringify({ receipt, traffic }));
      assert.deepEqual(receipt.before?.storageWrites, [{ type: "local_storage", name: "before-only" }]);
      if (scenario === "no-control" || scenario === "control-unknown" || scenario === "existing-b" ||
          scenario === "unverified" || scenario === "redirect") {
        const reasons = { "no-control": "no_reject_control", "control-unknown": "reject_control_unverified",
          "existing-b": "existing_decision", unverified: "reject_confirmation_unverified", redirect: "navigation_redirected" };
        assert.equal(receipt.outcome, "reject_unverified", JSON.stringify(receipt));
        assert.equal(receipt.termination?.reason, reasons[scenario], JSON.stringify(receipt));
        assert.equal(receipt.returned, undefined);
        assert.equal(events.filter(row => row.path.endsWith("/a") && row.lifecycle === "start").length, 1);
        assert.equal(events.filter(row => row.path.endsWith("/b") && row.lifecycle === "start").length, 1);
        assert.ok(!events.some(row => row.path.endsWith("/unapproved")));
        assert.equal(receipt.rejectAttempt?.status, scenario === "unverified" ? "completed" : undefined);
        if (scenario === "existing-b") assert.equal(receipt.termination?.existingDecision, "accepted");
        return;
      }
      if (scenario === "return-http" || scenario === "return-change" || scenario === "return-timeout") {
        const reasons = { "return-http": "navigation_http_error", "return-change": "document_changed",
          "return-timeout": "navigation_timeout" };
        assert.equal(receipt.outcome, "return_incomplete", JSON.stringify(receipt));
        assert.equal(receipt.termination?.stage, "return_a");
        assert.equal(receipt.termination?.reason, reasons[scenario]);
        assert.ok(receipt.reject);
        if (scenario === "return-http") assert.equal(receipt.termination?.httpStatus, 503);
        if (scenario === "return-change") {
          assert.equal(receipt.returned?.networkCapture, "limited");
          assert.equal(receipt.returned?.decisionReadback, "unknown");
          assert.equal(receipt.returned?.decisionCookie, "sent");
          assert.deepEqual(receipt.returned?.requests.map(row => row.path), ["/return-change/baseline"]);
          assert.ok(receipt.returned && receipt.returned.observedWindowMs < receipt.returned.requestedWindowMs);
        }
        return;
      }
      assert.equal(receipt.outcome, "completed", JSON.stringify(receipt));
      const returned = receipt.returned;
      assert.ok(receipt.before && receipt.reject && returned);
      assert.equal(new Set([receipt.before.documentId, receipt.reject.documentId, returned.documentId]).size, 3);
      assert.equal(returned.decisionReadback, scenario === "forgotten" || scenario === "ignored" ? "undecided" :
        scenario === "activity" ? "accepted" : "denied");
      assert.deepEqual(returned.prompt, scenario === "forgotten" || scenario === "ignored"
        ? { start: "visible", end: "visible" } : { start: "hidden", end: "hidden" });
      assert.equal(returned.decisionCookie, scenario === "forgotten" ? "not_sent" : "sent");
      assert.deepEqual(returned.requests.map(row => row.path).filter(path => path.endsWith("/analytics")),
        scenario === "activity" ? ["/activity/analytics"] : []);
      assert.deepEqual(returned.storageWrites, scenario === "activity" ? [{ type: "local_storage", name: "optional-analytics" }] : []);
      assert.equal(returned.earlierDocumentRequestsExcluded, 1);
      assert.equal(receipt.before.requestedWindowMs, 5_000);
      assert.equal(returned.requestedWindowMs, receipt.before.requestedWindowMs);
      assert.ok(receipt.before.observedWindowMs >= receipt.before.requestedWindowMs);
      assert.ok(returned.observedWindowMs >= returned.requestedWindowMs);
      assert.ok(receipt.reject.observedWindowMs >= 2_000);
      const secondA = events.filter(row => row.path.endsWith("/a") && row.lifecycle === "start")[1];
      const lateStarts = events.filter(row => row.path.endsWith("/late") && row.lifecycle === "start");
      const lateEnd = events.find(row => row.path.endsWith("/late") && row.lifecycle === "end");
      assert.equal(lateStarts.length, 1, "Only B's Reject control was clicked");
      assert.ok(secondA && lateEnd && lateStarts[0]!.at < secondA.at && secondA.at < lateEnd.at);
      assert.equal(secondA.cookie.includes("certscore_fixture_choice=denied"), scenario !== "forgotten");
      if (scenario === "activity") {
        const lateAnalytics = returned.requests.find(row => row.path.endsWith("/analytics"))!;
        const responseStarted = events.find(row => row.path.endsWith("/analytics") && row.lifecycle === "start");
        assert.ok(responseStarted && responseStarted.at - secondA.at >= lateAnalyticsDelayMs - 100);
        assert.ok(lateAnalytics.startedAtMs - returned.navigationStartedAtMs >= lateAnalyticsDelayMs - 100);
        assert.equal(lateAnalytics.completion, "finished");
        assert.equal(returned.fixtureAnalyticsStorage, "present");
        assert.equal(returned.deliveryAssessment, "cookie_sent_accepted");
        assert.ok(returned.consentTimeline?.transitions.some(row => row.prompt === "visible"));
        for (const scope of ["cross_origin", "iframe", "worker"] as const) {
          assert.ok(returned.extendedCoverage?.network.some(row => row.scope === scope), JSON.stringify(returned.extendedCoverage));
        }
        assert.ok(returned.extendedCoverage?.network.some(row => row.scope === "worker" &&
          row.evidence === "unattributed_response"), JSON.stringify(returned.extendedCoverage));
        for (const type of ["local_storage", "indexed_db", "cache_storage"] as const) {
          assert.ok(returned.extendedCoverage?.storage.changes.some(row => row.type === type), JSON.stringify(returned.extendedCoverage));
        }
      }
      if (scenario === "ignored") assert.equal(returned.deliveryAssessment, "cookie_sent_undecided");
    })));
    const output = process.env.CERTSCORE_CROSS_PAGE_REJECT_EXCEPTION_RECEIPT;
    if (output) {
      const highlights = ["no-link", "no-control", "unverified", "ignored", "activity", "return-http", "return-change"];
      await writeFile(output, JSON.stringify(highlights.flatMap(scenario => {
        const receipt = receipts.get(scenario);
        return receipt ? [receipt] : [];
      }), null, 2) + "\n");
    }
  } finally {
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
    await new Promise<void>(resolve => { crossOrigin.close(() => resolve()); crossOrigin.closeAllConnections(); });
  }
});

test("ErgoVeritas Dirty and Clean fixtures both signal before Reject and diverge on return", async () => {
  const fixture = new URL("../../../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-v1/", import.meta.url);
  const contentTypes = {
    "dirty.html": "text/html", "clean.html": "text/html", "reject.html": "text/html",
    "journey.js": "application/javascript", "analytics.json": "application/json",
  };
  const files = new Map(await Promise.all(Object.entries(contentTypes).map(async ([name, mime]) =>
    ["/" + name, { mime, content: await readFile(new URL(name, fixture)) }] as const)));
  const server = createServer((request, response) => {
    const resource = files.get(request.url ?? "");
    if (!resource) { response.writeHead(404).end(); return; }
    response.writeHead(200, { "content-type": resource.mime, "cache-control": "no-store" }).end(resource.content);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject).listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const origin = "http://127.0.0.1:" + address.port;
    const receipts: CrossPageRejectEvidence[] = [];
    for (const variant of ["dirty", "clean"] as const) {
      const receipt = crossPageRejectEvidenceSchema.parse(await handler({
        contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION,
        scanId: "ergoveritas-" + variant + "-loopback",
        auditedUrl: origin + "/" + variant + ".html",
        rejectUrl: origin + "/reject.html",
      }));
      assert.equal(receipt.outcome, "completed", JSON.stringify(receipt));
      const { before, returned } = receipt;
      assert.ok(before && returned);
      const analytics = (sample: typeof before) => sample.requests.filter(row => row.path === "/analytics.json");
      assert.equal(analytics(before).length, 1, JSON.stringify(receipt));
      assert.equal(analytics(before)[0]!.status, 200);
      assert.equal(before.fixtureAnalyticsStorage, "present");
      assert.equal(returned.decisionCookie, "sent");
      assert.equal(returned.decisionReadback, "denied");
      assert.deepEqual(returned.prompt, { start: "hidden", end: "hidden" });
      assert.equal(analytics(returned).length, variant === "dirty" ? 1 : 0);
      assert.equal(returned.fixtureAnalyticsStorage, variant === "dirty" ? "present" : "absent");
      assert.equal(returned.networkCapture, "complete");
      receipts.push(receipt);
    }
    const output = process.env.CERTSCORE_CROSS_PAGE_REJECT_PILOT_RECEIPT;
    if (output) await writeFile(output, JSON.stringify(receipts, null, 2) + "\n");
  } finally {
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
  }
});

test("Reject pilot dispatch refuses public scopes and queued jobs", async () => {
  const plan = {
    contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION,
    scanId: "scope",
    auditedUrl: "http://127.0.0.1:8000/a",
    rejectUrl: "https://example.test/b",
  };
  await assert.rejects(handler(plan));
  await assert.rejects(handler({
    ...plan, auditedUrl: ERGOVERITAS_CROSS_PAGE_REJECT_ROOT + "dirty.html",
    rejectUrl: ERGOVERITAS_CROSS_PAGE_REJECT_ROOT + "reject.html",
  }), /canary_disabled/);
  await assert.rejects(handler({ Records: [{ eventSource: "aws:sqs", body: JSON.stringify({ ...plan, rejectUrl: "http://127.0.0.1:8000/b" }) }] }),
    /direct_dispatch/);
});
