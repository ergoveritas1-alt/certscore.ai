// Real Klaro and application code. All browser requests terminate in the fixture.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";

const site = "https://certscore.ai";
const california = "G-MPWCKS9H9V";
const primary = "G-B6TQVX35ZB";
const preference = "certscore:cookie-preferences:v1";
const dir = fileURLToPath(new URL(".", import.meta.url));
const klaro = await readFile(new URL("../../public/vendor/klaro/0.7.22/klaro-no-css.js", import.meta.url));
const edgeRule = JSON.parse(await readFile(new URL("../../../../config/cloudflare/california-measurement-rule.json", import.meta.url), "utf8"));

test("the regional edge rule excludes Ireland from pre-choice measurement", () => {
  const geography = edgeRule.expression.match(/ and \(ip\.src\.country eq "([A-Z]{2})" or \(ip\.src\.country eq "([A-Z]{2})" and ip\.src\.region_code in \{[^}]+\}\)\)\)$/);
  assert.ok(geography, "Expected a closed allowlist of eligible countries");
  assert.deepEqual(geography.slice(1), ["AU", "US"]);
});
const bundle = await build({
  stdin: { contents: 'import {mountKlaroConsent} from "./klaro-consent"; window.controller = mountKlaroConsent(window.klaro);', resolveDir: dir },
  bundle: true, write: false, define: { "process.env.NODE_ENV": '"production"' }
});

test("regional collection, explicit choices and cross-tab withdrawal through the real Klaro controls", async () => {
  const browser = await chromium.launch();
  try {
    async function visit(options = {}) {
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      if (options.gpc) await ctx.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", {value:true}));
      if (options.corrupt) await ctx.addInitScript(() => localStorage.setItem("certscore:cookie-preferences:v1", "{bad"));
      if (options.legacy) await ctx.addInitScript(() => localStorage.setItem("certscore:analytics-consent:v1", "denied"));
      const tags = [];
      const collections = [];
      let lookups = 0;
      await ctx.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.hostname === "www.googletagmanager.com") {
          tags.push(url.searchParams.get("id"));
          const id = url.searchParams.get("id");
          const collector = "https://region1.google-analytics.com/g/collect?tid=" + encodeURIComponent(id);
          return route.fulfill({ contentType: "application/javascript", body: options.simulateCollection
            ? `fetch(${JSON.stringify(collector)}, {mode:"no-cors"});`
            : "" });
        }
        if (url.hostname === "google-analytics.com" || url.hostname.endsWith(".google-analytics.com") || url.hostname === "analytics.google.com") {
          collections.push(url.searchParams.get("tid"));
          return route.fulfill({status:204});
        }
        assert.equal(url.origin, site);
        if (url.pathname === "/api/public/measurement-policy") {
          lookups++;
          if (options.pending) await options.pending;
          return route.fulfill({ status: 204, headers: options.region ? {"X-CertScore-Measurement": options.region} : {} });
        }
        if (url.pathname === "/klaro.js") return route.fulfill({ contentType:"application/javascript; charset=utf-8", body:klaro });
        if (url.pathname === "/app.js") return route.fulfill({ contentType:"application/javascript; charset=utf-8", body:bundle.outputFiles[0].text });
        return route.fulfill({ contentType: "text/html; charset=utf-8", body: '<div id="certscore-klaro"></div><script src="/klaro.js" data-no-auto-load="true"></script><script src="/app.js"></script>' });
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(site + (options.path ?? "/pricing"));
      assert.deepEqual(errors, []);
      await page.waitForFunction(() => Boolean(window.controller));
      return {ctx, page, tags, collections, lookups: () => lookups};
    }

    for (const gpc of [false, true]) {
      const {ctx, page, tags, collections} = await visit({region:"public-page-measurement", gpc});
      await page.waitForFunction(id => window["ga-disable-" + id] === false, california);
      assert.deepEqual(tags, [california]);
      assert.equal(await page.evaluate(() => window.certscoreAnalyticsConsent), "denied");
      assert.equal(await page.evaluate(key => localStorage.getItem(key), preference), null);
      const tab = await ctx.newPage();
      await tab.goto(site + "/");
      await tab.waitForFunction(id => window["ga-disable-" + id] === false, california);
      await page.evaluate(() => { document.cookie = "_ga=fake; Path=/"; document.cookie = "_ga_MPWCKS9H9V=fake; Path=/"; });
      await page.getByRole("button", {name:"Reject all", exact:true}).click();
      await tab.waitForFunction(id => window["ga-disable-" + id] === true, california);
      assert.equal(await page.evaluate(() => document.cookie.includes("_ga")), false);
      // Simulate gtag flushing an event queued before the click.
      await page.evaluate(async id => {
        const url = new URL("https://region1.google-analytics.com/g/collect?tid=" + id);
        await window.fetch(new Request(url));
        navigator.sendBeacon(url, "");
      }, california);
      assert.deepEqual(collections, []);
      await page.reload();
      await page.waitForFunction(() => Boolean(window.controller));
      assert.deepEqual(tags, [california, california]);
      await ctx.close();
    }

    for (const region of [undefined, "DE", "US-NY", "CA"]) {
      const {ctx, page, tags, collections} = await visit({region, gpc:true});
      await page.waitForFunction(() => performance.getEntriesByType("resource").some(r => r.name.endsWith("/measurement-policy")));
      assert.deepEqual(tags, []);
      assert.deepEqual(collections, []);
      await page.getByRole("button", {name:"Accept all", exact:true}).click();
      await page.waitForFunction(id => window["ga-disable-" + id] === false, primary);
      assert.deepEqual(tags, [primary]);
      await ctx.close();
    }

    // Ireland receives an unmarked 204 from the edge. Exercise the homepage and
    // verify the collector can be observed after an explicit choice.
    for (const gpc of [false, true]) {
      const ireland = await visit({path: "/", gpc, simulateCollection: true});
      await ireland.page.waitForFunction(() => performance.getEntriesByType("resource")
        .some(entry => entry.name.endsWith("/measurement-policy")));
      await ireland.page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(ireland.lookups(), 1);
      assert.deepEqual(ireland.tags, [], "Ireland must not load a Google tag before consent");
      assert.deepEqual(ireland.collections, [], "Ireland must not send a Google Analytics event before consent");
      if (!gpc) {
        const collection = ireland.page.waitForResponse(response => response.url().includes("/g/collect?tid=" + primary));
        await ireland.page.getByRole("button", {name:"Accept all", exact:true}).click();
        await collection;
        assert.deepEqual(ireland.tags, [primary]);
        assert.deepEqual(ireland.collections, [primary]);
      }
      await ireland.ctx.close();
    }

    const settings = await visit({path: "/"});
    await settings.page.getByRole("link", {name: "Cookie settings", exact: true}).press("Enter");
    await settings.page.getByText("Google Analytics", {exact: true}).waitFor({state: "visible"});
    assert.equal(await settings.page.evaluate(key => localStorage.getItem(key), preference), null);
    assert.deepEqual(settings.tags, []);
    assert.deepEqual(settings.collections, []);
    await settings.ctx.close();

    let resolveLookup;
    const pending = new Promise(resolve => { resolveLookup = resolve; });
    const race = await visit({region:"public-page-measurement", pending});
    await race.page.getByRole("button", {name:"Reject all", exact:true}).click();
    resolveLookup();
    await race.page.reload();
    await race.page.waitForFunction(() => Boolean(window.controller));
    assert.deepEqual(race.tags, []);
    await race.ctx.close();

    for (const options of [{corrupt:true}, {legacy:true}, {path:"/app"}, {path:"/pilot30"}, {path:"/scan/private-reference"}]) {
      const {ctx, tags, lookups} = await visit({region:"public-page-measurement", ...options});
      assert.deepEqual(tags, []);
      assert.equal(lookups(), 0);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
});
