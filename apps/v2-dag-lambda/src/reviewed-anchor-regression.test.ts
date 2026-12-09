import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import { exactNativeConsentButtonSelector } from "../../../packages/certscore-scan-core/src/exact-native-consent-button-selector.js";

const adikteev = "https://www.adikteev.com/";
const navigraph = "https://navigraph.com/";
const starfield = "https://starfieldtech.com/";
const toom = "https://toom.de/";
const mist = "https://www.mist.com/";
const iobit = "https://www.iobit.com/en/index.php?s";
const hubSpot = `<div id="hs-eu-cookie-confirmation" role="dialog" aria-label="Cookie preferences">
  <p>Choose whether to allow optional cookies for analytics and marketing.</p>
  <div id="hs-eu-cookie-confirmation-button-group">
    <a role="button" id="hs-eu-confirmation-button" data-choice="accept" href="javascript:void(0);">Accept all</a>
    <a role="button" id="hs-eu-decline-button" data-choice="reject" href="javascript:void(0);">Decline all</a>
  </div></div>`;
const consent = `<section id="consent" role="dialog" aria-label="Cookie preferences"><p>Choose whether to allow optional cookies.</p>
  <div class="inner"><div class="buttons">
    <a class="btn cta" data-testid="acceptAllCookies" data-choice="accept" style="text-transform: uppercase">Accept all cookies</a>
  </div></div></section>`;

// The retained snapshot identifies these two anchors and the final route
// but omits the Accept link destination. This fixture supplies the safe shape
// that a future capture must independently verify.
const iobitNotice = `<div class="float-bar" role="dialog" aria-label="Cookie consent">
  <div>We use optional cookies. Read our <a href="/privacy">privacy policy</a>.
    <a data-choice="accept">I Accept</a>
  </div></div>`;

const mistNotice = `<div id="truste-consent-track" role="dialog" aria-label="Cookie consent">
  <p>Choose whether to allow optional cookies.</p>
  <div id="truste-consent-buttons"><a id="truste-consent-button" data-choice="accept">Accept All</a></div>
</div>`;

const toomNotice = `<div id="usercentrics-root"></div><script>
  const toomFixtureRoot = document.querySelector("#usercentrics-root").attachShadow({ mode: "open" });
  toomFixtureRoot.innerHTML = '<div id="uc-center-container" role="dialog" aria-label="Cookie preferences"><p>Wir verwenden Cookies.</p><div data-testid="uc-footer"><button type="button" data-choice="accept" data-testid="uc-accept-all-button">Alle erlauben</button></div></div>';
  </script>`;

const starfieldId = "28171fad-c63e-45f9-b528-cdc4dc2813bf";
const starfieldNotice = `<section class="widget-cookie-banner" id="${starfieldId}-banner" role="dialog" aria-label="Cookie consent">
  <p>We use cookies and optional analytics. Choose whether to accept.</p>
  <a href="" id="${starfieldId}-accept" data-choice="accept" style="text-transform:uppercase">Accept</a>
  <a href="" id="${starfieldId}-decline" data-choice="reject" style="text-transform:uppercase">Decline</a>
</section>`;
for (const [url, action] of [[adikteev, "accept"], [adikteev, "reject"], [navigraph, "accept"], [iobit, "accept"], [mist, "accept"], [toom, "accept"], [starfield, "accept"], [starfield, "reject"]] as const) {
  test(`the retired ${new URL(url).hostname} ${action} rule does not supply an exact selector`, async t => {
    const browser = await chromium.launch({args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND"]});
    t.after(() => browser.close());
    const context = await browser.newContext({serviceWorkers: "block"});
    const markup = url === adikteev ? hubSpot : url === iobit ? iobitNotice
      : url === mist ? mistNotice : url === toom ? toomNotice : url === starfield ? starfieldNotice : consent;
    await context.route("**/*", route => route.request().url() === url
      ? route.fulfill({contentType: "text/html", body: markup})
      : route.abort("blockedbyclient"));
    const page = await context.newPage();
    await page.goto(url);
    const candidate = page.locator(`[data-choice="${action}"]`);
    assert.equal(await candidate.count(), 1);
    assert.equal(await candidate.evaluate(exactNativeConsentButtonSelector), undefined);
    if (await candidate.evaluate(element => element instanceof HTMLAnchorElement)) {
      await candidate.evaluate(element => element.setAttribute("href", "/changed-destination"));
      assert.equal(await candidate.evaluate(exactNativeConsentButtonSelector), undefined);
    }
  });
}
