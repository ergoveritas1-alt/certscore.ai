import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { ERGOVERITAS_KLARO_CANARY_ROOT, KLARO_LOOPBACK_CANARY_PAGES, KLARO_LOOPBACK_CANARY_PATH, ONETRUST_LOOPBACK_RETURN_ASSET, ONETRUST_LOOPBACK_RETURN_PATH } from "@certscore/contracts";
import { entryNavigationGuardObserver, navigationFailureCode } from "./transport-fallback.js";
import { withCrawlRejectRoute, localCrossPageRejectTarget, assertPublicNetworkUrl, guardedPublicFetch, installPublicNetworkGuardRoute, isScopedLiveKlaroChoiceVisit, isScopedLocalOneTrustRejectReturn, localKlaroFixtureOrigin, localLiveKlaroEnabled, PublicNetworkGuardError } from "./public-network-guard.js";
import localVendorReplay from "./local-klaro-vendor-replay.json";

test("local vendor replay fulfills exact fixture requests without opening a network route", async (t) => {
  const origin = "https://localhost:3418";
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  const dirty = root + "dirty.html";
  const outOfScope = root + "reject.html";
  const scanId = "a31d8c5e-1407-401f-a4f2-726efa08d3d0";
  const config = {
    CERTSCORE_FULL_SITE_KLARO_FIXTURE_ORIGIN: origin,
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: scanId,
    CERTSCORE_LOCAL_INDIVIDUAL_SELECTION_SCAN_ID: scanId,
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES: "0",
    CERTSCORE_LOCAL_KLARO_TRUSTED_HTTPS: "1",
    CERTSCORE_LOCAL_KLARO_VENDOR_REPLAY: "1",
  };
  for (const [key, value] of Object.entries(config)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ args: [
    "--no-proxy-server", "--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND",
  ] });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const escaped: string[] = [];
    await context.route("**/*", async route => {
      const url = route.request().url();
      if (url === dirty || url === outOfScope) {
        await route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Vendor replay fixture</title>" });
        return;
      }
      escaped.push(url);
      await route.abort();
    });
    await installPublicNetworkGuardRoute(context, {
      env: { CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" },
      resolver: () => assert.fail("Replay should never need DNS"),
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(dirty);
    assert.equal(await page.evaluate(() => Object.hasOwn(window, "__certscoreReplayVendor")), true, pageErrors.join(", "));
    const impression = page.waitForResponse(localVendorReplay["meta-impression"]);
    await page.evaluate(() => Reflect.get(window, "__certscoreReplayVendor")("meta-impression"));
    assert.equal((await impression).headers()["x-certscore-fixture"], "synthetic-vendor-replay");
    const replayUrls = Object.values(localVendorReplay);
    assert.deepEqual(await page.evaluate(urls => Promise.all(urls.map(async url => {
      const response = await fetch(url, { credentials: "omit" });
      return response.status;
    })), replayUrls), replayUrls.map(() => 204));
    const rejected = await page.evaluate(async pixel => {
      const altered = await fetch(pixel + "&unexpected=1").then(() => false, () => true);
      const wrongMethod = await fetch(pixel, {method: "POST"}).then(() => false, () => true);
      return altered && wrongMethod;
    }, localVendorReplay["meta-impression"]);
    assert.equal(rejected, true);
    await page.goto(outOfScope);
    assert.equal(await page.evaluate(() => Object.hasOwn(window, "__certscoreReplayVendor")), false);
    assert.equal(await page.evaluate(pixel => fetch(pixel).then(() => false, () => true), localVendorReplay["meta-impression"]), true);
    assert.deepEqual(escaped, []);
  } finally {
    await browser.close();
  }
});

test("runtime guard accepts only all-public DNS answers", async () => {
  await assert.doesNotReject(() => assertPublicNetworkUrl("https://example.com/path", {
    resolver: async () => [{ address: "93.184.216.34", family: 4 }],
  }));
  for (const answers of [
    [{ address: "127.0.0.1", family: 4 }],
    [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.7", family: 4 }],
    [{ address: "169.254.169.254", family: 4 }],
  ]) {
    await assert.rejects(
      () => assertPublicNetworkUrl("https://example.com", { resolver: async () => answers }),
      PublicNetworkGuardError,
    );
  }
});

test("runtime guard rejects direct private literals and local aliases", async () => {
  for (const url of ["http://127.0.0.1", "http://[::1]", "http://localhost", "http://service.internal"]) {
    await assert.rejects(() => assertPublicNetworkUrl(url), PublicNetworkGuardError);
  }
});

test("the simulated Klaro crawl admits only its exact fixture surface", async () => {
  const origin = "http://127.0.0.1:3418";
  const configured = {
    CERTSCORE_FULL_SITE_KLARO_FIXTURE_ORIGIN: origin,
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: "a31d8c5e-1407-401f-a4f2-726efa08d3d0",
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_FULL_SITE_KLARO_SECURITY_FIXTURE: "0",
  };
  const previous = Object.fromEntries(Object.keys(configured).map(key => [key, process.env[key]]));
  Object.assign(process.env, configured);
  try {
    const root = origin + "/.well-known/certscore-canary/cross-page-reject-klaro-v1/";
    assert.equal(localKlaroFixtureOrigin(), origin);
    assert.equal(localKlaroFixtureOrigin({ ...configured, NODE_ENV: "production" }), undefined);
    assert.equal(localKlaroFixtureOrigin({ ...configured, AWS_LAMBDA_RUNTIME_API: "fixture" }), undefined);
    assert.equal(localKlaroFixtureOrigin({ ...configured, CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "0" }), undefined);
    await assert.doesNotReject(() => assertPublicNetworkUrl(root + "clean.html"));
    await assert.doesNotReject(() => assertPublicNetworkUrl(root + "analytics.json"));
    await assert.doesNotReject(() => assertPublicNetworkUrl(root + "dirty-fixture-v2.js"));
    await assert.doesNotReject(() => assertPublicNetworkUrl(root + "dirty-replay.json"));
    const securityFixtures = ["runtime-transport-report-only.html", "local-csp-marker.svg"];
    for (const file of securityFixtures) {
      await assert.rejects(() => assertPublicNetworkUrl(root + file), PublicNetworkGuardError);
    }
    process.env.CERTSCORE_FULL_SITE_KLARO_SECURITY_FIXTURE = "1";
    for (const file of securityFixtures) {
      await assert.doesNotReject(() => assertPublicNetworkUrl(root + file));
      await assert.rejects(() => assertPublicNetworkUrl(root + file + "?extra"), PublicNetworkGuardError);
    }
    for (const url of [root + "other.html", root + "clean.html?other=true", root + "dirty-fixture-v2.js?x=1",
      origin + "/admin", "http://127.0.0.1:3417/robots.txt", "https://example.com/"]) {
      await assert.rejects(() => assertPublicNetworkUrl(url, { resolver: async () => assert.fail("Do not resolve a hostname in fixture mode") }), PublicNetworkGuardError);
    }
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("the trusted HTTPS fixture can use localhost without admitting other origins", async (t) => {
  const origin = "https://localhost:3418";
  const configured = {
    CERTSCORE_FULL_SITE_KLARO_FIXTURE_ORIGIN: origin,
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: "a31d8c5e-1407-401f-a4f2-726efa08d3d0",
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
    CERTSCORE_LOCAL_KLARO_TRUSTED_HTTPS: "1",
    CERTSCORE_FULL_SITE_KLARO_LOOPBACK_HOMEPAGE: "1",
  };
  const previous = Object.fromEntries(Object.keys(configured).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, configured);

  assert.equal(localKlaroFixtureOrigin(), origin);
  assert.equal(localKlaroFixtureOrigin({ ...process.env, CERTSCORE_LOCAL_KLARO_TRUSTED_HTTPS: "0" }), undefined);
  assert.equal(localKlaroFixtureOrigin({ ...process.env, NODE_ENV: "production" }), undefined);
  await assertPublicNetworkUrl(origin + "/");
  await assertPublicNetworkUrl(origin.replace("https:", "http:") + "/");
  await assertPublicNetworkUrl(origin + "/.well-known/certscore-canary/cross-page-reject-klaro-v1/clean.html");
  for (const url of [origin + "/other.html", origin.replace("localhost", "127.0.0.1") + "/",
    "https://localhost:3419/", "https://localhost.example.com:3418/"]) {
    await assert.rejects(() => assertPublicNetworkUrl(url), PublicNetworkGuardError);
  }
});

test("the OneTrust return grant admits only the two loopback documents and their fixture collector", async (t) => {
  const scanId = "a31d8c5e-1407-401f-a4f2-726efa08d3d0";
  const origin = "http://127.0.0.1:3418";
  const env = {
    CERTSCORE_LOCAL_ONETRUST_FIXTURE_ORIGIN: origin,
    CERTSCORE_LOCAL_REJECT_RETURN_SCAN_ID: scanId,
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: scanId,
    CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true",
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
  };
  const previous = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, env);
  const root = origin + ONETRUST_LOOPBACK_RETURN_PATH;
  const quiet = root + "quiet.html";
  const tracked = root + "tracked.html";
  const collector = root + ONETRUST_LOOPBACK_RETURN_ASSET;
  for (const url of [quiet, tracked, collector]) assert.equal((await assertPublicNetworkUrl(url)).href, url);
  for (const url of [quiet + "?extra=1", root + "elsewhere.html", quiet.replace(":3418", ":3419"), "https://example.com/"]) {
    await assert.rejects(() => assertPublicNetworkUrl(url), PublicNetworkGuardError);
  }
  assert(isScopedLocalOneTrustRejectReturn(quiet, scanId, env));
  assert(!isScopedLocalOneTrustRejectReturn(collector, scanId, env));
  assert(!isScopedLocalOneTrustRejectReturn(quiet, "different-scan", env));
  assert(!isScopedLocalOneTrustRejectReturn(quiet, scanId, { ...env, NODE_ENV: "production" }));
  assert(!isScopedLocalOneTrustRejectReturn(quiet, scanId, { ...env, AWS_LAMBDA_RUNTIME_API: "runtime" }));
});

test("live Klaro simulator validates public DNS and rejects URLs outside the owned fixture surface", async (t) => {
  const config = {
    CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES: "1",
    CERTSCORE_FULL_SITE_KLARO_HOMEPAGE: "0",
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: "a31d8c5e-1407-401f-a4f2-726efa08d3d0",
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
  };
  const original = Object.fromEntries(Object.keys(config).map(key => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, config);
  assert.equal(localLiveKlaroEnabled(), true);
  assert.equal(localLiveKlaroEnabled({ ...config, NODE_ENV: "production" }), false);
  assert.equal(localLiveKlaroEnabled({ ...config, AWS_LAMBDA_RUNTIME_API: "runtime" }), false);
  const root = ERGOVERITAS_KLARO_CANARY_ROOT;
  const resolve = async (hostname: string) => {
    assert.equal(hostname, "www.ergoveritas.com");
    return [{ address: "93.184.216.34", family: 4 }];
  };
  for (const path of [...KLARO_LOOPBACK_CANARY_PAGES, "analytics.json", "dirty-fixture.js", "dirty-fixture-v2.js", "dirty-replay.json", "withdrawal-fixture-v1.js"]) {
    await assert.doesNotReject(() => assertPublicNetworkUrl(root + path, { resolver: resolve }));
  }
  await assert.rejects(() => assertPublicNetworkUrl(root + "dirty.html", {
    resolver: async () => [{ address: "127.0.0.1", family: 4 }],
  }), PublicNetworkGuardError);
  for (const url of [root + "unlisted.html", root + "dirty.html?x=1", root + "dirty-replay.json?x=1",
    "https://www.ergoveritas.com/", "https://example.com/"]) {
    await assert.rejects(() => assertPublicNetworkUrl(url, { resolver: () => assert.fail("URL is out of scope") }), PublicNetworkGuardError);
  }
  process.env.CERTSCORE_FULL_SITE_KLARO_HOMEPAGE = "1";
  for (const path of ["/", "/privacy/", "/assets/ergo-consent/klaro-0.7.21.js"]) {
    await assert.doesNotReject(() => assertPublicNetworkUrl("https://www.ergoveritas.com" + path, { resolver: resolve }));
  }
  await assert.rejects(() => assertPublicNetworkUrl("https://www.ergoveritas.com/other.html", {
    resolver: () => assert.fail("Additional pages must be in the explicit roster"),
  }), PublicNetworkGuardError);
});

test("live withdrawal and later return require the approved scan ID and an exact owned page", () => {
  const scanId = "a31d8c5e-1407-401f-a4f2-726efa08d3d0";
  const config = {
    CERTSCORE_FULL_SITE_KLARO_LIVE_FIXTURES: "1",
    CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID: scanId,
    CERTSCORE_LOCAL_LIVE_KLARO_CHOICE_SCAN_ID: scanId,
    CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1",
  };
  const dirty = ERGOVERITAS_KLARO_CANARY_ROOT + "dirty.html";
  assert.equal(isScopedLiveKlaroChoiceVisit(dirty, scanId, config), true);
  assert.equal(isScopedLiveKlaroChoiceVisit(ERGOVERITAS_KLARO_CANARY_ROOT + "clean.html", scanId, config), true);
  for (const url of [dirty + "?retry=1", dirty.replace("www.", ""), ERGOVERITAS_KLARO_CANARY_ROOT + "reject.html"]) {
    assert.equal(isScopedLiveKlaroChoiceVisit(url, scanId, config), false);
  }
  assert.equal(isScopedLiveKlaroChoiceVisit(dirty, "another-scan", config), false);
  assert.equal(isScopedLiveKlaroChoiceVisit(dirty, scanId, { ...config, CERTSCORE_LOCAL_LIVE_KLARO_CHOICE_SCAN_ID: "" }), false);
  assert.equal(isScopedLiveKlaroChoiceVisit(dirty, scanId, { ...config, CERTSCORE_PUBLIC_NETWORK_GUARD_DISABLED: "true" }), false);
  assert.equal(isScopedLiveKlaroChoiceVisit(dirty, scanId, { ...config, AWS_LAMBDA_RUNTIME_API: "runtime" }), false);
});

test("runtime guard re-resolves and blocks simulated DNS rebinding", async () => {
  let lookupCount = 0;
  const resolver = async () => {
    lookupCount += 1;
    return [{ address: lookupCount === 1 ? "93.184.216.34" : "10.0.0.9", family: 4 }];
  };
  await assert.doesNotReject(() => assertPublicNetworkUrl("https://rebind.example", { resolver }));
  await assert.rejects(
    () => assertPublicNetworkUrl("https://rebind.example", { resolver }),
    PublicNetworkGuardError,
  );
});

test("runtime guard blocks redirect destinations in unsafe network classes", async () => {
  for (const redirectUrl of [
    "http://127.0.0.1/admin",
    "http://10.1.2.3/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::ffff:127.0.0.1]/",
  ]) {
    await assert.rejects(() => assertPublicNetworkUrl(redirectUrl), PublicNetworkGuardError);
  }
});

test("runtime guard permits intentional public IPv4 and IPv6 controls", async () => {
  await assert.doesNotReject(() => assertPublicNetworkUrl("https://93.184.216.34/"));
  await assert.doesNotReject(() => assertPublicNetworkUrl("https://[2606:4700:4700::1111]/"));
});

test("guarded fetch validates a redirect before opening the destination", async () => {
  const opened: string[] = [];
  const fetchImpl = async (input: RequestInfo | URL) => {
    const url = String(input);
    opened.push(url);
    return new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data/" } });
  };
  await assert.rejects(() => guardedPublicFetch("https://example.com/", {}, {
    env: { CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" },
    fetchImpl: fetchImpl as typeof fetch,
    resolver: async () => [{ address: "93.184.216.34", family: 4 }],
  }), PublicNetworkGuardError);
  assert.deepEqual(opened, ["https://example.com/"]);
});

test("explicit redirect responses validate the source and never open the destination", async () => {
  const opened: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    opened.push(String(input));
    return new Response(null, { status: 301, headers: { location: "http://169.254.169.254/" } });
  }) as typeof fetch;
  const options = {
    env: { CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" }, fetchImpl,
    resolver: async () => [{ address: "93.184.216.34", family: 4 }],
    maxRedirects: 0, returnRedirectResponse: true,
  };
  assert.equal((await guardedPublicFetch("https://example.com/sitemap.xml", {}, options)).status, 301);
  assert.deepEqual(opened, ["https://example.com/sitemap.xml"]);
  await assert.rejects(() => guardedPublicFetch("http://127.0.0.1/", {}, options), PublicNetworkGuardError);
  assert.equal(opened.length, 1);
  await assert.rejects(() => guardedPublicFetch("https://example.com/", {}, { ...options, returnRedirectResponse: false }), PublicNetworkGuardError);
});

test("DNS failures retain bounded internal reasons without changing fail-closed behavior", async () => {
  const cases = [
    { resolver: async () => { throw Object.assign(new Error('private resolver detail'), {code:'EAI_AGAIN'}); }, reason:'dns_resolution_failed', resolverCode:'EAI_AGAIN' },
    { resolver: async () => { throw Object.assign(new Error('private resolver detail'), {code:'private raw code'}); }, reason:'dns_resolution_failed', resolverCode:'other' },
    { resolver: async () => [], reason:'dns_no_answers' },
    { resolver: async () => [{address:'93.184.216.34',family:4},{address:'10.0.0.7',family:4}], reason:'non_public_dns_answer' },
  ];
  for (const {resolver,reason,resolverCode} of cases) {
    let calls=0;
    await assert.rejects(() => assertPublicNetworkUrl('https://example.com/', {resolver:async hostname => {calls++;return resolver();}}), error => {
      assert.ok(error instanceof PublicNetworkGuardError);
      assert.equal(error.code,'unsafe_target_blocked');
      assert.equal(error.message,'This target is not eligible for public website scanning.');
      assert.deepEqual(error.diagnostic,{version:'public_network_guard_failure.v1',reason,...(resolverCode?{resolverCode}:{})});
      assert.ok(Object.isFrozen(error.diagnostic));
      assert.doesNotMatch(JSON.stringify(error.diagnostic),/private|10\.0\.0|example\.com/);
      return true;
    });
    assert.equal(calls,1,'diagnostics must not retry DNS');
  }
});


test("route phase diagnostics distinguish pending validation without weakening or repeating the guard", async () => {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  try {
    for (const denied of [false, true]) {
      const context = await browser.newContext();
      const phases: string[] = [];
      let release!: () => void, lookups = 0, opened = 0;
      const pending = new Promise<void>(resolve => { release = resolve; });
      await context.route("https://guard-fixture.test/**", async route => { opened++; await route.fulfill({ body: "fixture" }); });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      const blocked = denied ? once(cdp, "Network.loadingFailed", { signal: AbortSignal.timeout(4000) }) : undefined;
      const observer = entryNavigationGuardObserver(page);
      observer.begin("https://guard-fixture.test/");
      await installPublicNetworkGuardRoute(context, { env: { CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true" },
        resolver: async () => { lookups++; await pending; return [{ address: denied ? "127.0.0.1" : "93.184.216.34", family: 4 }]; },
        onRequestPhase: (request, phase, diagnostic) => {
          phases.push(phase);
          if (phase === "validation_pending") observer.bind(request);
          if (diagnostic) observer.deny(request, { reason: diagnostic.reason });
          if (phase !== "validation_pending") throw new Error("Observer failure");
        },
      });
      const navigation = page.goto("https://guard-fixture.test/", { timeout: 3000 }).catch(error => navigationFailureCode(error));
      for (let count = 0; !phases.length && count < 100; count++) await new Promise(resolve => setTimeout(resolve, 5));
      assert.deepEqual(phases, ["validation_pending"]);
      assert.equal(opened, 0, "No network before public validation");
      release(); const result = await navigation;
      assert.deepEqual(observer.decision(), denied ? { reason: "non_public_dns_answer" } : undefined);
      if (blocked) {
        assert.equal(result, "ERR_BLOCKED_BY_CLIENT");
        const [event] = await blocked;
        assert.equal(event.type, "Document");
        assert.equal(event.blockedReason, "inspector");
      }
      assert.deepEqual(phases, ["validation_pending", denied ? "denied" : "validated"]);
      assert.equal(lookups, 1); assert.equal(opened, denied ? 0 : 1);
      await context.close();
    }
  } finally { await browser.close(); }
});

test("cancelled DNS validation cannot open a request after a late public answer", async () => {
  const controller = new AbortController();
  let release!: (value: {address:string;family:number}[]) => void;
  let opened = 0;
  const work = guardedPublicFetch("https://example.com/", {signal:controller.signal}, {
    env:{CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE:"true"},
    resolver:()=>new Promise(resolve=>{release=resolve;}),
    fetchImpl:(async()=>{opened++;return new Response("unexpected");}) as typeof fetch,
  });
  controller.abort();
  await assert.rejects(work, {name:"AbortError"});
  release([{address:"93.184.216.34",family:4}]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(opened,0);
});

test("concurrent lanes share pending DNS only and revalidate later answers", async () => {
  const {createInFlightPublicNetworkResolver}=await import("./public-network-guard.js");
  let calls=0, release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  const resolver=createInFlightPublicNetworkResolver(async()=>{
    const index=++calls; await pending;
    return [{address:index === 1?"93.184.216.34":"10.0.0.1",family:4}];
  });
  const lanes=Array.from({length:6},()=>assertPublicNetworkUrl("https://example.com/",{resolver}));
  assert.equal(calls,1);
  release(); await Promise.all(lanes);
  await assert.rejects(()=>assertPublicNetworkUrl("https://example.com/",{resolver}),PublicNetworkGuardError);
  assert.equal(calls,2,"A completed public answer is not cached across visits");
});

test("discovered return routes are isolated per running local scan and audited page", async () => {
  const env = {
    CERTSCORE_FULL_SITE_LOCAL_EXECUTION: "1", CERTSCORE_V2_DAG_LAMBDA_SIMULATED: "true",
    CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE: "true",
  };
  const page = "https://example.org/articles";
  const target = "https://example.org/privacy/choices";
  assert.equal(localCrossPageRejectTarget("a", page, env), undefined);
  await Promise.all(["a", "b"].map(scanId => withCrawlRejectRoute(scanId, page, target, async () => {
    await Promise.resolve();
    assert.equal(localCrossPageRejectTarget(scanId, page, env), target);
    assert.equal(localCrossPageRejectTarget(scanId === "a" ? "b" : "a", page, env), undefined);
    assert.equal(localCrossPageRejectTarget(scanId, target, env), undefined);
    assert.equal(localCrossPageRejectTarget(scanId, page, { ...env, NODE_ENV: "production" }), undefined);
  })));
  assert.equal(localCrossPageRejectTarget("a", page, env), undefined);
  assert.throws(() => withCrawlRejectRoute("a", page, "https://another.example/choices", async () => {}));
});
