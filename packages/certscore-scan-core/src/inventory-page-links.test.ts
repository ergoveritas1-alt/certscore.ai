import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import { inventoryPageLinks } from "./inventory-page-links.js";

test("the return journey chooses a visible linked privacy page or an explicit choice link", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: "<main></main>" }));
    const origin = "https://example.org";
    await page.goto(origin);
    const discover = async (html: string) => {
      await page.setContent(html);
      return (await inventoryPageLinks(page, true)).consentChoiceLink;
    };
    const topic = '<a href="/guide">News about privacy choices</a>';
    const privacy = '<footer><a href="/notice">Privacy</a></footer>';
    const choices = '<nav><a href="/controls">Cookie settings</a></nav>';
    assert.equal(await discover(topic), undefined);
    for (const html of [topic + privacy, privacy + topic]) assert.equal(await discover(html), origin + "/notice");
    assert.equal(await discover(privacy + topic + choices), origin + "/controls");
    assert.equal(await discover(privacy + choices + '<a href="/more">Consent settings</a>'), undefined);
    assert.equal(await discover(privacy + '<a hidden href="/hidden">Cookie settings</a><a href="https://elsewhere.example/settings">Privacy choices</a>'), origin + "/notice");
    const banner = '<div class="klaro"><div id="klaro-cookie-notice"><button class="cn-decline">Reject all</button></div></div>';
    const nav = '<nav><a href="/notice#cookies">Privacy policy</a><a hidden href="/hidden">Hidden</a><a href="/guide">Public guide</a></nav>';
    assert.equal(await discover(nav), undefined);
    assert.equal(await discover(banner + nav), origin + "/guide");
    assert.equal(await discover(banner + nav + choices), origin + "/controls");
  } finally {
    await browser.close();
  }
});
