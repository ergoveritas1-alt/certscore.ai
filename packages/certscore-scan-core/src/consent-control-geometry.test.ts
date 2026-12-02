import assert from "node:assert/strict";
import test from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { CONSENT_CONTROL_LABEL_REGISTRY_VERSION, verifiedMainFrameVisualCapture } from "@certscore/contracts";
import { captureConsentControlGeometry } from "./consent-control-geometry.js";
import { retainOriginalInitialOptOutSwitches } from "./original-initial-opt-out-switches.js";
import { comparisonPair, measureConsentControlVisualComparison } from "./consent-control-visual-comparison.js";

let browser: Browser | undefined;

test.before(async () => {
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
});

test("a fixed same-document sale-sharing anchor needs its own rendered label, handler and pointer hits", async () => {
  const page = await browser!.newPage({viewport:{width:1000,height:700}});
  try {
    const url = "https://standalone-choice.test/";
    await page.route("**/*", route => route.request().url() === url ? route.fulfill({contentType:"text/html",body:`
      <style>body{margin:0}#launcher{position:fixed;inset:auto 0 0;height:25px;text-align:center}
      #blocker{position:fixed;inset:auto 0 0;height:30px;background:white;z-index:2}</style>
      <div>Related searches</div><div><a id="launcher" href="#" onclick="window.activated=true">Do Not Sell or Share My Personal Information</a></div>`}) : route.abort());
    await page.goto(url);
    const read = () => captureConsentControlGeometry(page,{documentIdentity:{source:"cdp_loader_id",token:"standalone-loader"},timeoutMs:1200});
    const row = (await read()).candidates.find(candidate => candidate.standaloneSaleSharingAnchor);
    assert.equal(row?.actionType,"do_not_sell_share");
    assert.equal(row.layer,"first_layer");
    assert.equal(row.decisionStatus,"confirmed_visible");
    assert.equal(row.consentContextConfirmed,true);
    assert.equal(row.occlusion.center,true);
    await page.evaluate(() => { const shield = document.createElement("div"); shield.id="blocker"; document.body.append(shield); });
    assert.ok((await read()).candidates.every(candidate => !candidate.standaloneSaleSharingAnchor));
    await page.evaluate(() => {
      document.getElementById("blocker")!.remove();
      document.getElementById("launcher")!.removeAttribute("onclick");
    });
    assert.ok((await read()).candidates.every(candidate => !candidate.standaloneSaleSharingAnchor));
    assert.equal(await page.evaluate(() => Reflect.get(window,"activated")),undefined);
  } finally {await page.close();}
});

test("late CookieYes controls get fresh same-image geometry without repeated snapshot reads or clicks", async () => {
  const page = await browser!.newPage({viewport: {width: 1366, height: 900}});
  try {
    await page.route("https://late-consent.test/**", route => route.fulfill({contentType: "text/html", body: `
      <style>body{margin:0;font:16px Arial}#promo-banner{padding:20px;background:#eee}
      #cookieyes-banner{position:fixed;bottom:0;left:0;right:0;background:white;padding:24px;z-index:100}
      #cookieyes-banner button{padding:12px 24px;background:#155de9;color:white;border:0;margin:4px}</style>
      <div id="promo-banner">Cookie consent products <a href="/shopify">Install on Shopify</a><button>Dismiss banner</button></div>
      <main>${'<p>Website platform information <span>Product details</span></p>'.repeat(300)}</main>
      <script>window.fixtureClicks=0;document.addEventListener('click',()=>window.fixtureClicks++)</script>`}));
    await page.goto("https://late-consent.test/");
    const identity = {source: "cdp_loader_id" as const, token: "late-fixture-loader"};
    const early = await captureConsentControlGeometry(page, {documentIdentity: identity, screenshotArtifactRef: "early.png", timeoutMs: 900});
    assert.equal(comparisonPair(early), undefined);
    await page.evaluate(() => {
      const banner = document.createElement("section"); banner.id = "cookieyes-banner";
      banner.innerHTML = `<p>We value your privacy. We use cookies to analyse our traffic.</p>
        <div class="cky-actions"><button id="customise">Customise</button><button id="reject">Reject All</button><button id="accept">Accept All</button></div>`;
      document.body.append(banner);
      const styles = new WeakMap<Element, number>(), rects = new WeakMap<Element, number>(), walks = new WeakMap<Node, number>();
      const stats = {styleMax: 0, rectMax: 0, walkMax: 0}; (window as any).snapshotReads = stats;
      const style = window.getComputedStyle.bind(window), rect = Element.prototype.getBoundingClientRect;
      const walker = document.createTreeWalker.bind(document);
      window.getComputedStyle = ((element: Element, pseudo?: string | null) => {
        const count = (styles.get(element) ?? 0) + 1; styles.set(element, count); stats.styleMax = Math.max(stats.styleMax, count);
        return style(element, pseudo);
      }) as typeof window.getComputedStyle;
      Element.prototype.getBoundingClientRect = function () {
        const count = (rects.get(this) ?? 0) + 1; rects.set(this, count); stats.rectMax = Math.max(stats.rectMax, count);
        return rect.call(this);
      };
      document.createTreeWalker = ((root: Node, ...args: any[]) => {
        const count = (walks.get(root) ?? 0) + 1; walks.set(root, count); stats.walkMax = Math.max(stats.walkMax, count);
        return (walker as any)(root, ...args);
      }) as typeof document.createTreeWalker;
    });
    const screenshotBytes = await page.screenshot(), screenshotCapturedAtMs = Date.now();
    const geometry = await captureConsentControlGeometry(page, {documentIdentity: identity, screenshotArtifactRef: "late.png", timeoutMs: 900});
    const reads = await page.evaluate(() => (window as any).snapshotReads);
    assert.equal(reads.styleMax, 1, "One style read per element in this synchronous snapshot");
    assert.equal(reads.rectMax, 1, "One bounds read per element in this synchronous snapshot");
    assert.equal(reads.walkMax, 1, "Shared consent prose is walked once, with per-control exclusions preserved");
    assert.equal(geometry.summary.firstLayerAccept, true);
    assert.equal(geometry.summary.firstLayerReject, true);
    assert.equal(geometry.summary.firstLayerOptions, true);
    assert.equal(geometry.controlInspection?.structuralCoverage, "complete");
    assert.ok(comparisonPair(geometry));
    assert.ok(await measureConsentControlVisualComparison({geometry, screenshotBytes, screenshotCapturedAtMs}));
    assert.equal(await measureConsentControlVisualComparison({geometry: early, screenshotBytes, screenshotCapturedAtMs}), undefined,
      "Later pixels never repair the earlier missing pair");
    assert.equal(await page.evaluate(() => (window as any).fixtureClicks), 0);
    await page.evaluate(() => { document.getElementById("reject")!.style.display = "none"; });
    const changed = await captureConsentControlGeometry(page, {documentIdentity: identity, timeoutMs: 900});
    assert.equal(changed.summary.firstLayerReject, false, "Snapshot caches never cross captures");
  } finally {await page.close();}
});

test("main-frame visual witness freezes before a later child navigation without completing global inspection", async () => {
  const page = await browser!.newPage();
  try {
    await page.route("https://visual-capture.test/**", route => route.fulfill({contentType: "text/html", body: route.request().url().endsWith('/root')
      ? `<div id="didomi-host"><section class="didomi-notice-banner" data-testid="notice" style="position:fixed;left:20px;top:20px;background:white;padding:20px"><div class="didomi-popup-notice-text">We use cookies with <a href="#">our 26 partners</a></div><button id="didomi-notice-agree-button">I agree</button><button id="didomi-notice-disagree-button">I disagree</button><button id="didomi-notice-learn-more-button">Configure</button></section></div><iframe src="/child"></iframe>` : '<p>Unrelated child frame</p>'}));
    await page.goto("https://visual-capture.test/root");
    const child = page.frames().find(frame => frame !== page.mainFrame())!;
    const originalEvaluate = child.evaluate.bind(child);
    child.evaluate = (async (...args: any[]) => {
      await new Promise(resolve => setTimeout(resolve, 100));
      await child.goto("https://visual-capture.test/child-later");
      return (originalEvaluate as any)(...args);
    }) as typeof child.evaluate;
    let revision = 0; page.on("framenavigated", () => revision++);
    const geometry = await captureConsentControlGeometry(page, {documentIdentity: {source: "cdp_loader_id", token: "fixture-loader"},
      screenshotArtifactRef: "proof.png", visualFrameRevisionBeforeImage: 0, readFrameRevision: () => revision, timeoutMs: 2000});
    assert.ok(revision > 0);
    assert.equal(geometry.controlInspection?.structuralCoverage, "limited");
    assert.equal(geometry.mainFrameVisualCapture?.frameRevisionAtMainRead, 0);
    assert.ok(verifiedMainFrameVisualCapture(geometry));
  } finally {await page.close();}
});

test("captures IKEA-style OneTrust first-layer accept, reject, and options controls", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.cookielaw.org/scripttemplates/otSDKStub.js"></script>
    <style>
      #onetrust-banner-sdk { position: fixed; left: 20px; bottom: 20px; width: 420px; padding: 20px; background: #fbf8f3; }
      #onetrust-button-group button { display: block; width: 100%; margin-top: 8px; }
    </style>
    <div id="onetrust-consent-sdk">
      <section id="onetrust-banner-sdk" role="dialog" aria-label="Hej! You are in control of your cookies.">
        <h2>Hej! You are in control of your cookies.</h2>
        <p>We use cookies. Change your settings or withdraw consent in cookie settings.</p>
        <div id="onetrust-button-group-parent" class="has-reject-all-button">
          <div id="onetrust-button-group">
            <button id="onetrust-accept-btn-handler">Accept</button>
            <button id="onetrust-reject-all-handler">Reject</button>
            <button id="onetrust-pc-btn-handler" aria-label="Cookie settings, Opens the preference center dialog">Cookie settings</button>
          </div>
        </div>
      </section>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "OneTrust");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(
    artifact.candidates.find((candidate) => candidate.ariaLabel?.startsWith("Cookie settings"))?.decisionStatus,
    "confirmed_visible",
  );
  assert.equal(
    artifact.candidates.find((candidate) => candidate.ariaLabel?.startsWith("Cookie settings"))?.presentationType,
    "dedicated_button",
  );
});

test("captures inline Cookie Consent Tool anchors with reduced prominence", async () => {
  const artifact = await captureFixture(`
    <section id="cookie-banner" role="dialog" aria-label="Cookie consent" style="position: fixed; left: 0; top: 0; width: 1000px; padding: 24px; background: black; color: white;">
      <p>
        We use cookies and other technologies. To make choices regarding specific cookies,
        access our <a href="#cookie-consent-tool" style="color: #20bff3;">Cookie Consent Tool</a>.
      </p>
      <button type="button">Reject all non-essential cookies</button>
      <button type="button">Accept all cookies</button>
    </section>
  `);

  const options = findCandidate(artifact, "Cookie Consent Tool");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.decisionStatus, "confirmed_visible");
  assert.equal(options?.presentationType, "inline_link");
  assert.equal(options?.placementType, "first_layer_body");
  assert.equal(options?.layer, "first_layer");
  assert.equal(artifact.summary.firstLayerOptions, true);
});

test("retains a stable ancestor-scoped selector when utility classes are duplicated outside consent", async () => {
  const artifact = await captureFixture(`
    <section id="cookie-banner" role="dialog" aria-label="Cookie consent">
      <p>Choose whether to accept or reject optional cookies.</p>
      <button class="flex items-center accept">Accept All</button>
      <button class="flex items-center decline">Decline All</button>
    </section>
    <section id="account-actions">
      <button class="flex items-center decline" title="Decline All">Account action</button>
    </section>
  `);

  const reject = findCandidate(artifact, "Decline All");
  assert.equal(reject?.selectorHint, "#cookie-banner button");
});

test("retains a unique class-only ancestor scope for a generic consent control", async () => {
  const artifact = await captureFixture(`
    <section class="fixed bottom-16 cookie-surface" role="dialog">
      <p>Choose whether to accept or reject optional cookies.</p>
      <button class="flex items-center">Accept All</button>
      <button class="flex items-center">Decline All</button>
    </section>
    <section class="account-actions">
      <button class="flex items-center" title="Decline All">Account action</button>
    </section>
  `);

  const reject = findCandidate(artifact, "Decline All");
  assert.equal(reject?.selectorHint, "section.fixed button");
});

test("classifies an inline preferences link beside accept and reject as part of the action cluster", async () => {
  const artifact = await captureFixture(`
    <section id="cookie-banner" role="dialog" aria-label="Cookies und Werbeoptionen" style="position: fixed; left: 0; top: 0; width: 1000px; padding: 24px; background: white;">
      <p>Wir verwenden Cookies, um Dienste bereitzustellen und Werbung zu personalisieren.</p>
      <div style="display: flex; align-items: center; gap: 12px;">
        <button type="button">Akzeptieren</button>
        <button type="button">Ablehnen</button>
        <a href="#personalisieren">Personalisieren</a>
      </div>
    </section>
  `);

  const options = findCandidate(artifact, "Personalisieren");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.presentationType, "inline_link");
  assert.equal(options?.placementType, "action_cluster");
  assert.ok(options?.reasons.includes("inline_options_link_grouped_with_first_layer_accept_and_reject"));
});

test("retains localized consent controls when banner locale differs from document locale", async () => {
  const artifact = await captureFixture(`
    <script>document.documentElement.lang = "en";</script>
    <section id="cookie-banner" role="dialog" aria-label="Cookie- und Datenschutzeinstellungen" style="position: fixed; left: 0; top: 0; width: 1000px; padding: 24px; background: white;">
      <p>Wir verwenden Cookies und ähnliche Technologien.</p>
      <button type="button">Ablehnen</button>
      <button type="button">Einstellungen</button>
      <button type="button">Akzeptieren</button>
    </section>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  for (const label of ["Ablehnen", "Einstellungen", "Akzeptieren"]) {
    const candidate = findCandidate(artifact, label);
    assert.equal(candidate?.decisionStatus, "confirmed_visible");
    assert.ok(candidate?.classifierReasonCodes.includes("document_locale_mismatch_recovered"));
  }
});

test("retains German Bearbeiten as a first-layer options button in consent context", async () => {
  const artifact = await captureFixture(`
    <script>document.documentElement.lang = "de";</script>
    <section role="dialog" aria-label="Wir verwenden Cookies" style="position: fixed; left: 80px; bottom: 40px; width: 720px; padding: 24px; background: white;">
      <h2>Wir verwenden Cookies</h2>
      <p>Einige Cookies sind technisch notwendig, andere dienen der Analyse oder Werbung.</p>
      <div style="display: flex; gap: 12px;">
        <button type="button">Alle akzeptieren</button>
        <button type="button">Ablehnen</button>
        <button type="button">Bearbeiten</button>
      </div>
    </section>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);

  const options = findCandidate(artifact, "Bearbeiten");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.decisionStatus, "confirmed_visible");
  assert.equal(options?.layer, "first_layer");
  assert.equal(options?.presentationType, "dedicated_button");
  assert.equal(options?.matchedLocale, "de");
  assert.equal(options?.matchStrength, "contextual");
});

test("retains BST DSGVO Cookie identity and contextual VERSTANDEN accept evidence", async () => {
  const artifact = await captureFixture(`
    <script src="https://www.example.test/wp-content/plugins/bst-dsgvo-cookie/includes/js/bst-message.js?ver=1.0"></script>
    <style>
      #bst-cookie-notice { position: fixed; left: 0; bottom: 0; width: 1000px; padding: 20px; background: #333; color: white; }
    </style>
    <section id="bst-cookie-notice">
      <p>Diese Seite verwendet Cookies, um die Nutzerfreundlichkeit zu verbessern. Mit der weiteren Verwendung stimmst du dem zu.</p>
      <button type="button">VERSTANDEN</button>
      <div style="display:none">
        <a
          class="bst-popup-link"
          title="Cookies blockieren, deaktivieren und löschen"
          href="https://www.bst-systemtechnik.de/cookies-blockieren-deaktivieren-und-loeschen-browser-einstellungen/"
          target="_blank"
        >hier.</a>
      </div>
    </section>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "BST DSGVO Cookie notice plugin, non-TCF");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, false);
  const accept = findCandidate(artifact, "VERSTANDEN");
  assert.equal(accept?.actionType, "accept_all");
  assert.equal(accept?.decisionStatus, "confirmed_visible");
  assert.equal(accept?.matchStrength, "contextual");
  assert.ok(accept?.classifierReasonCodes.includes("variant_approval_acknowledgment"));
  const externalInstructions = findCandidate(artifact, "hier.");
  assert.equal(externalInstructions?.actionType, "reject_all");
  assert.equal(externalInstructions?.decisionStatus, "hidden");
  assert.equal(artifact.summary.limitations.some((limitation) =>
    limitation.startsWith("reject_all:hier.:hidden")
  ), true);
});

test("classifies sibling-wrapped inline preferences as one retained consent action cluster", async () => {
  const artifact = await captureFixture(`
    <section id="cookie-banner" role="dialog" aria-label="Cookies and advertising choices" style="position: fixed; left: 0; top: 0; width: 1000px; padding: 24px; background: white;">
      <p>We use cookies to provide services and personalize advertising.</p>
      <div style="display: flex; align-items: center; gap: 12px;">
        <div id="accept-cookie-action"><button type="button">Accept</button></div>
        <div id="decline-cookie-action"><button type="button">Decline</button></div>
        <div id="customise-cookie-action"><a href="#customise">Customise</a></div>
      </div>
    </section>
  `);

  const accept = findCandidate(artifact, "Accept");
  const reject = findCandidate(artifact, "Decline");
  const options = findCandidate(artifact, "Customise");
  assert.notEqual(options?.containerId, accept?.containerId);
  assert.notEqual(options?.containerId, reject?.containerId);
  assert.equal(options?.placementType, "action_cluster");
  assert.ok(options?.reasons.includes("inline_options_link_grouped_with_first_layer_accept_and_reject"));
});

test("reconciles Amazon-style visual labels with transparent actionable inputs before clustering", async () => {
  const artifact = await captureFixture(`
    <style>
      #cookie-banner { position: fixed; left: 0; bottom: 0; width: 1000px; padding: 24px; background: white; }
      .action-row { display: flex; align-items: center; gap: 8px; }
      .a-button { position: relative; display: inline-block; }
      .a-button input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .01; z-index: 20; }
      .a-button-text { display: block; padding: 8px 12px; }
    </style>
    <section id="cookie-banner" role="dialog" aria-label="Cookies and Advertising Choices">
      <p>We use cookies to provide services and personalize advertising.</p>
      <div class="action-row">
        <span class="a-button">
          <input id="accept-control" type="submit" value="Accept" aria-label="Accept">
          <span id="accept-label" class="a-button-text">Accept</span>
        </span>
        <span class="a-button">
          <input id="decline-control" type="submit" value="Decline" aria-label="Decline">
          <span id="decline-label" class="a-button-text">Decline</span>
        </span>
        <a id="customise-control" href="#customise">Customise</a>
      </div>
    </section>
  `);

  const acceptLabel = artifact.candidates.find((candidate) => candidate.selectorHint === "#accept-label");
  const declineLabel = artifact.candidates.find((candidate) => candidate.selectorHint === "#decline-label");
  const options = artifact.candidates.find((candidate) => candidate.selectorHint === "#customise-control");
  assert.equal(acceptLabel?.decisionStatus, "confirmed_visible");
  assert.equal(acceptLabel?.effectiveVisibility, "visible_via_actionable_proxy");
  assert.equal(declineLabel?.decisionStatus, "confirmed_visible");
  assert.equal(declineLabel?.effectiveVisibility, "visible_via_actionable_proxy");
  assert.equal(options?.placementType, "action_cluster");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(
    artifact.summary.limitations.some((limitation) =>
      limitation === "accept_all:Accept:hidden" || limitation === "reject_all:Decline:hidden"
    ),
    false,
  );
});

test("does not promote non-actionable inline preference text into control evidence", async () => {
  const artifact = await captureFixture(`
    <section id="cookie-banner" role="dialog" aria-label="Cookie consent" style="position: fixed; left: 0; top: 0; width: 1000px; padding: 24px; background: white;">
      <p>Cookie Consent Tool</p>
      <button type="button">Reject all cookies</button>
      <button type="button">Accept all cookies</button>
    </section>
  `);

  assert.equal(findCandidate(artifact, "Cookie Consent Tool"), undefined);
  assert.equal(artifact.summary.firstLayerOptions, false);
});

test("retains footer cookie settings anchors as persistent links, not first-layer controls", async () => {
  const artifact = await captureFixture(`
    <main style="height: 900px;"><h1>Example</h1></main>
    <footer style="padding: 24px;">
      <a href="#cookie-settings">Cookie Settings</a>
    </footer>
  `);

  const options = findCandidate(artifact, "Cookie Settings");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.presentationType, "persistent_link");
  assert.equal(options?.placementType, "persistent_surface");
  assert.equal(options?.layer, "footer");
  assert.equal(artifact.summary.firstLayerOptions, false);
});

test("uses the rendered label when aria-label is a localization token", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-modal="true" aria-label="Cookie settings" style="position: fixed; left: 80px; top: 80px; width: 560px; padding: 24px; background: white;">
      <p>We use cookies and similar technologies.</p>
      <button id="reject" aria-label="BUTTONS.REJECT">Decline optional cookies</button>
    </section>
  `);

  const reject = findCandidate(artifact, "Decline optional cookies");
  assert.equal(reject?.ariaLabel, "BUTTONS.REJECT");
  assert.equal(reject?.actionType, "reject_all");
  assert.equal(reject?.decisionStatus, "confirmed_visible");
});

test("resolves aria-labelledby names when a control has no rendered text", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-modal="true" aria-label="Cookie settings" style="position: fixed; left: 80px; top: 80px; width: 560px; padding: 24px; background: white;">
      <p>We use cookies and similar technologies.</p>
      <span id="reject-label">Reject optional cookies</span>
      <button id="reject" aria-labelledby="reject-label"></button>
    </section>
  `);

  const reject = findCandidate(artifact, "Reject optional cookies");
  assert.equal(reject?.actionType, "reject_all");
  assert.equal(reject?.decisionStatus, "confirmed_visible");
});

test("omits composite consent wrappers while retaining their actionable descendants", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-modal="true" aria-label="Cookie settings" style="position: fixed; left: 80px; top: 80px; width: 560px; padding: 24px; background: white;">
      <p>We use cookies and similar technologies.</p>
      <div class="button-row">
        <button type="button">Accept all cookies</button>
        <button type="button">Decline optional cookies</button>
      </div>
    </section>
  `);

  assert.equal(artifact.candidates.some((candidate) => candidate.label === "Accept all cookies Decline optional cookies"), false);
  assert.equal(findCandidate(artifact, "Accept all cookies")?.actionType, "accept_all");
  assert.equal(findCandidate(artifact, "Decline optional cookies")?.actionType, "reject_all");
});

test("captures Air France-style DOM-present options as clipped rather than first-layer visible", async () => {
  const artifact = await captureFixture(`
    <style>
      #bw-cookie-banner { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.4); }
      #bw-cookie-banner-container { width: 560px; max-height: 360px; overflow: hidden; background: white; }
      .bw-cookie-banner__content { height: 190px; overflow-y: auto; padding: 16px; }
      .spacer { height: 210px; }
      .bw-cookie-banner__button-wrapper { padding: 12px; text-align: right; position: relative; z-index: 2; background: white; }
    </style>
    <div id="bw-cookie-banner" class="bw-cookie-banner-af">
      <div id="bw-cookie-banner-container" role="dialog" aria-label="Air France utilise des cookies">
        <h2>AIR FRANCE UTILISE DES COOKIES</h2>
        <div class="bw-cookie-banner__content">
          <p>Air France utilise des cookies fonctionnels et analytiques. En cliquant sur Accepter, vous consentez. Si vous cliquez sur Refuser, nous n'utiliserons aucun cookie marketing.</p>
          <div class="spacer"></div>
          <button id="change_cookie_settings_btn-link" type="button">Modifier les paramètres des cookies</button>
        </div>
        <div class="bw-cookie-banner__button-wrapper">
          <button id="decline_cookies_btn" type="button">Refuser</button>
          <button id="accept_cookies_btn" type="button">Accepter</button>
        </div>
      </div>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, false);
  const options = findCandidate(artifact, "Modifier les paramètres des cookies");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.decisionStatus, "clipped");
  assert.equal(options?.clippedByScrollableAncestor, true);
});

test("captures Numa-style consentmanager settings and accept without reject", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.consentmanager.net/delivery/js/semiautomatic.min.js"></script>
    <div id="cmpbox" class="cmpbox cmpboxWelcomeGDPR" role="dialog" aria-modal="true" style="position: fixed; left: 100px; top: 100px; width: 520px; padding: 24px; background: white;">
      <h1>Datenschutzeinstellungen</h1>
      <p>Wir nutzen Dienste von Drittanbietern und Cookies. Durch Klicken auf Akzeptieren stimmen Sie zu.</p>
      <a class="cmpboxbtn cmpboxbtncustom" role="button" href="#"><span>Einstellungen</span></a>
      <a class="cmpboxbtn cmpboxbtnyes" role="button" href="#"><span>Akzeptieren</span></a>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "Consentmanager");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, true);
});

test("captures RKI-style German select-all and save-selection controls", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-modal="true" aria-label="Hinweis zur Verwendung von Cookies" style="position: fixed; inset: 40px; padding: 24px; background: white;">
      <h1>Hinweis zur Verwendung von Cookies</h1>
      <p>Sie können entscheiden, ob Sie neben technisch notwendigen Cookies statistische Cookies erlauben.</p>
      <label><input type="checkbox"> Statistik-Tracker einschalten</label>
      <button type="button">Auswahl bestätigen</button>
      <button type="button">Alle auswählen</button>
    </section>
  `);

  const accept = findCandidate(artifact, "Alle auswählen");
  assert.equal(accept?.actionType, "accept_all");
  assert.equal(accept?.matchedLocale, "de");
  assert.equal(accept?.decisionStatus, "confirmed_visible");
  assert.equal(findCandidate(artifact, "Auswahl bestätigen")?.actionType, "save_preferences");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, false);
});

test("captures OneTrust optional-cookie noun-phrase controls as first-layer accept and reject", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.cookielaw.org/scripttemplates/otSDKStub.js"></script>
    <div id="onetrust-consent-sdk">
      <section id="onetrust-banner-sdk" role="dialog" aria-label="Cookie settings" style="position: fixed; left: 80px; top: 80px; width: 560px; padding: 24px; background: white;">
        <p>We use cookies to provide necessary site functions and optional cookies for analytics and personalization.</p>
        <div id="onetrust-button-group">
          <button id="onetrust-pc-btn-handler">Manage Cookies</button>
          <button id="onetrust-reject-all-handler">Decline optional cookies</button>
          <button id="onetrust-accept-btn-handler">Accept Optional Cookies</button>
        </div>
      </section>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "OneTrust");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);

  const accept = findCandidate(artifact, "Accept Optional Cookies");
  assert.equal(accept?.actionType, "accept_all");
  assert.equal(accept?.matchedTerm, "accept optional cookies");
  assert.equal(accept?.decisionStatus, "confirmed_visible");

  const reject = findCandidate(artifact, "Decline optional cookies");
  assert.equal(reject?.actionType, "reject_all");
  assert.equal(reject?.matchedTerm, "decline optional cookies");
  assert.equal(reject?.decisionStatus, "confirmed_visible");
});

test("retains Polish consent controls as production geometry evidence", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.consentmanager.net/delivery/js/semiautomatic.min.js"></script>
    <div id="cmpbox" class="cmpbox cmpboxWelcomeGDPR" role="dialog" aria-modal="true" style="position: fixed; left: 100px; top: 100px; width: 560px; padding: 24px; background: white;">
      <h1>Dbamy o Twoją prywatność</h1>
      <p>Używamy plików cookie i prosimy o zgodę na personalizację reklam oraz pomiar statystyk.</p>
      <button type="button">USTAWIENIA ZAAWANSOWANE</button>
      <button type="button">Przejdź do serwisu</button>
      <button type="button">AKCEPTUJĘ</button>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, true);

  const accept = findCandidate(artifact, "AKCEPTUJĘ");
  assert.equal(accept?.actionType, "accept_all");
  assert.equal(accept?.matchedLocale, "pl");
  assert.equal(accept?.decisionStatus, "confirmed_visible");

  const options = findCandidate(artifact, "USTAWIENIA ZAAWANSOWANE");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.matchedLocale, "pl");

  const continueToService = findCandidate(artifact, "Przejdź do serwisu");
  assert.equal(continueToService?.actionType, "accept_all");
  assert.equal(continueToService?.matchedLocale, "pl");
  assert.equal(continueToService?.matchStrength, "contextual");
});

test("does not treat generic Dutch settings page chrome as diagnostic consent evidence", async () => {
  const artifact = await captureFixture(`
    <header style="height: 56px; display: flex; gap: 16px; align-items: center;">
      <span>Cookiebeleid en privacy informatie</span>
      <button type="button" aria-label="Zoeken Instellingen Teletekst NPO Start">Instellingen</button>
    </header>
    <main>
      <h1>NOS Nieuws</h1>
      <p>Laatste nieuws, sport en evenementen.</p>
    </main>
    <footer style="margin-top: 1200px;">
      <a href="/privacy">Privacy</a>
      <a href="/cookiebeleid">Cookiebeleid</a>
    </footer>
  `);

  const settingsCandidates = artifact.candidates.filter((candidate) =>
    candidate.label.includes("Instellingen")
  );
  assert.equal(settingsCandidates.some((candidate) => (candidate.diagnosticClassifications?.length ?? 0) > 0), false);
});

test("captures contextual Dutch self-configuration as a first-layer options control", async () => {
  const artifact = await captureFixture(`
    <form id="cookie-banner" role="dialog" style="position: fixed; left: 330px; top: 150px; width: 660px; padding: 24px; background: white;">
      <h1>Cookies</h1>
      <p>Wij gebruiken cookies. Hieronder kun je aangeven of je alles accepteert, weigert of je cookies zelf instelt.</p>
      <button type="submit">Alles accepteren</button>
      <button type="submit">Zelf instellen</button>
    </form>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  const options = findCandidate(artifact, "Zelf instellen");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.matchedLocale, "nl");
  assert.equal(options?.decisionStatus, "confirmed_visible");
});

test("retains Polish long-form consent buttons as production geometry evidence", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.consentmanager.net/delivery/js/semiautomatic.min.js"></script>
    <div id="rasp_cmp" role="dialog" aria-label="Plansza RODO" style="position: fixed; left: 208px; top: 175px; width: 950px; height: 550px; display: flex; flex-direction: column; padding: 24px; background: white;">
      <div class="cmp-intro_description" style="overflow: auto; height: 350px;">
        <p>Szanowna Użytkowniczko, Szanowny Użytkowniku, zanim klikniesz którykolwiek przycisk prosimy o przeczytanie do końca tej informacji - dotyczy ona Twoich danych osobowych.</p>
        <p>Klikając "Przejdź do serwisu" udzielasz zgody na przetwarzanie Twoich danych osobowych dotyczących Twojej aktywności w Internecie, identyfikatorów urządzenia oraz plików cookie.</p>
        <p>Zgoda jest dobrowolna. Możesz jej odmówić lub ograniczyć jej zakres klikając w "Ustawienia zaawansowane".</p>
        <p>Informacje o celach przetwarzania danych znajdziesz w ustawieniach zaawansowanych, a szczegółową informację o przetwarzaniu danych znajdziesz w polityce prywatności.</p>
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 18px;">
        <button type="button" aria-label="Ustawienia zaawansowane">USTAWIENIA ZAAWANSOWANE</button>
        <button type="button" aria-label="Przejdź do serwisu">PRZEJDŹ DO SERWISU</button>
      </div>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, true);

  const options = findCandidate(artifact, "Ustawienia zaawansowane");
  assert.equal(options?.actionType, "manage_preferences");
  assert.equal(options?.matchedLocale, "pl");

  const continueToService = findCandidate(artifact, "Przejdź do serwisu");
  assert.equal(continueToService?.actionType, "accept_all");
  assert.equal(continueToService?.matchedLocale, "pl");
});

test("keeps NBC-style hidden OneTrust preference center from counting as first-layer controls", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.cookielaw.org/consent/bf1dbc48/otSDKStub.js"></script>
    <style>.ot-hide { display: none !important; }</style>
    <main><h1>NBC News</h1><a href="/privacy">YOUR PRIVACY CHOICES</a></main>
    <div id="onetrust-consent-sdk">
      <div id="onetrust-pc-sdk" class="otPcCenter ot-hide" role="region" aria-label="Preference center">
        <h2>Your Privacy Choices: Opt-out of sale or sharing of personal information and opt out of targeted ads</h2>
        <section>
          <h3>Manage Preferences:</h3>
          <button class="save-preference-btn-handler">Confirm My Choice</button>
        </section>
      </div>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "OneTrust");
  assert.equal(artifact.summary.firstLayerAccept, false);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, false);
  assert.ok(artifact.summary.limitations.includes("cmp_detected_without_visible_first_layer_controls"));
  assert.ok(artifact.candidates.some((candidate) => candidate.decisionStatus === "hidden" || candidate.decisionStatus === "deeper_layer"));
});

test("classifies NBC-style visible Continue button as first-layer accept when consent-by-use text is present", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.cookielaw.org/scripttemplates/otSDKStub.js"></script>
    <div id="onetrust-consent-sdk">
      <div id="onetrust-banner-sdk" role="dialog" aria-label="Privacy" style="position: fixed; left: 0; right: 0; bottom: 0; padding: 20px; background: white;">
        <p id="onetrust-policy-text">We and our partners use cookies on this site. By using the site, you consent to these cookies. For more information visit our Cookie Policy.</p>
        <div id="onetrust-button-group">
          <button id="onetrust-accept-btn-handler">Continue</button>
        </div>
      </div>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, false);
  const continueButton = findCandidate(artifact, "Continue");
  assert.equal(continueButton?.actionType, "accept_all");
  assert.equal(continueButton?.decisionStatus, "confirmed_visible");
});

test("OneTrust Terms/privacy acknowledgment and structural banner region do not become unresolved cookie decisions",async()=>{
  const artifact=await captureFixture(`<script src="https://cdn.cookielaw.org/scripttemplates/otSDKStub.js"></script>
    <div id="onetrust-consent-sdk"><div id="onetrust-banner-sdk" role="region" aria-label="Cookie banner" style="position:fixed;bottom:0;background:white;padding:20px">
    <div role="dialog" aria-label="Privacy"><div id="onetrust-policy-text"><p>This site is now part of Versant. By continuing, you agree to our <a href="/terms">Terms</a>. You also acknowledge that our updated <a href="/privacy">Privacy Policy</a> applies, including your existing data. For info on your data rights, click Your Privacy Choices. We use tools for analytics and advertising.</p></div>
    <div id="onetrust-button-group"><button id="onetrust-pc-btn-handler">Your Privacy Choices</button><button id="onetrust-accept-btn-handler">Continue</button></div></div></div></div>`);
  const acknowledgment=findCandidate(artifact,"Continue")!;
  assert.equal(acknowledgment.actionType,"other");
  assert.ok(acknowledgment.classifierReasonCodes?.includes("notice_acknowledgment_only"));
  assert.equal(artifact.controlInspection?.candidates.find(c=>c.candidateId===acknowledgment.candidateId)?.role,"information");
  assert.equal(artifact.summary.firstLayerAccept,false);assert.equal(artifact.summary.firstLayerReject,false);
  assert.equal(artifact.summary.limitations.includes("unresolved_visible_consent_decision"),false);
});

test("captures Ci Media Cloud-style OneTrust accept, reject, and manage controls", async () => {
  const artifact = await captureFixture(`
    <script src="https://cdn.cookielaw.org/scripttemplates/otSDKStub.js"></script>
    <div id="onetrust-consent-sdk">
      <div
        id="onetrust-banner-sdk"
        role="dialog"
        aria-label="Cookie banner"
        style="position: fixed; left: 16px; bottom: 20px; width: 360px; padding: 24px; background: white;"
      >
        <p>By clicking "Accept All," you consent to the use of cookies, tags, pixels, social media plug-ins, and similar technologies. You may block some Cookies by clicking "Decline Non-Essential Cookies" or change your preferences by clicking "Manage Cookies".</p>
        <button id="onetrust-accept-btn-handler">Accept All</button>
        <button id="onetrust-reject-all-handler">Decline Non-Essential Cookies</button>
        <button id="onetrust-pc-btn-handler" aria-label="Manage Cookies, Opens the preference center dialog">Manage Cookies</button>
      </div>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "OneTrust");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
});

test("captures Dailymotion-style Personalise as a first-layer options control", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" aria-label="Data privacy at Dailymotion" style="position: fixed; left: 440px; top: 200px; width: 480px; padding: 32px; background: white;">
      <h1>Data privacy at Dailymotion</h1>
      <p>We and our Partners may use cookies and process personal data for personalised advertising and content measurement.</p>
      <button>Accept</button>
      <button>Personalise</button>
      <button>Continue without accepting</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Personalise")?.actionType, "manage_preferences");
  assert.equal(findCandidate(artifact, "Personalise")?.decisionStatus, "confirmed_visible");
});

test("does not count contextual options words in static banner text as first-layer options", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 260px; top: 160px; width: 620px; padding: 24px; background: white;">
      <h1>Your privacy choices</h1>
      <p tabindex="0">We use cookies and similar technologies to personalise your experience and measure advertising.</p>
      <button>Accept all</button>
      <button>Reject all</button>
    </div>
  `);

  const staticTextCandidate = artifact.candidates.find((candidate) =>
    candidate.tagName === "p" && candidate.label.includes("personalise your experience")
  );
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, false);
  assert.equal(staticTextCandidate, undefined);
});

test("focusable descriptive notice wrappers do not become Settings controls", async () => {
  const artifact = await captureFixture(`
    <div id="onetrust-banner-sdk" role="region" aria-label="Cookie banner" tabindex="0" style="position:fixed;bottom:0;left:0;right:0;padding:24px;background:white">
      <div role="dialog" aria-label="Privacy">
        <p>We use cookies to personalise content and ads and analyse our traffic. This notice explains advertising and analytics technologies and describes how information may be shared with service partners.</p>
        <button id="sale-choice" aria-label="Do Not Sell or Share My Personal Information, Opens the preference center dialog">Do Not Sell or Share My Personal Information</button>
        <button aria-label="Close">X</button>
      </div>
    </div>`);
  assert.equal(artifact.summary.firstLayerOptions, false);
  assert.ok(!artifact.candidates.some(c => c.selectorHint === "#onetrust-banner-sdk"));
  assert.equal(findCandidate(artifact, "Do Not Sell or Share My Personal Information")?.actionType, "do_not_sell_share");
  assert.equal(findCandidate(artifact, "Do Not Sell or Share My Personal Information")?.decisionStatus, "confirmed_visible");
});

test("wrapper filtering preserves explicit custom actions and standalone focusable controls", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position:fixed;bottom:0;padding:24px;background:white">
      <p>We use cookies for advertising and analytics.</p>
      <div id="role-action" role="button" tabindex="0">Personalise <span tabindex="-1">cookies</span></div>
      <div id="handler-action" tabindex="0" onclick="void 0">Manage preferences <span tabindex="0">details</span></div>
      <div id="keyboard-action" tabindex="0">Cookie settings</div>
      <button>Accept all</button><button>Reject all</button>
    </div>`);
  for (const id of ["role-action", "handler-action", "keyboard-action"]) {
    const candidate = artifact.candidates.find(c => c.selectorHint === `#${id}`);
    assert.equal(candidate?.actionType, "manage_preferences", id);
    assert.equal(candidate?.decisionStatus, "confirmed_visible", id);
  }
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
});

test("localized iframe controls survive missing dialog roles and prose mentioning the footer", async () => {
  const page = await newPage(browser!);
  try {
    for (const mode of ["notice", "footer", "account"] as const) {
      const prose = mode === "account" ? "Kontoeinstellungen für Ihr Profil." : "Wir verwenden Cookies für Werbung. Sie können Ihre Präferenzen über die Privatsphäre-Einstellungen im Footer anpassen.";
      const content = `<div id="notice"><div class="${mode === "account" ? "account-content" : "consent-content"}"><p>${prose}</p></div><div class="actions"><button>Annehmen</button><button>Einstellungen</button></div></div>`;
      await page.route(`https://frame-scope.test/${mode}`, route => route.fulfill({contentType: "text/html", body: `<!doctype html><iframe src="https://frame-scope.test/${mode}/child" style="position:fixed;top:150px;left:400px;width:520px;height:500px;border:0"></iframe>`}));
      await page.route(`https://frame-scope.test/${mode}/child`, route => route.fulfill({contentType: "text/html", body: `<!doctype html><html lang="de"><body>${mode === "footer" ? `<footer>${content}</footer>` : content}</body></html>`}));
      await page.goto(`https://frame-scope.test/${mode}`);
      const artifact = await captureConsentControlGeometry(page, {timeoutMs: 1500});
      if (mode === "notice") {
        for (const label of ["Annehmen", "Einstellungen"]) {
          const candidate = findCandidate(artifact, label);
          assert.equal(candidate?.frameContext.frameKind, "child_frame", label);
          assert.equal(candidate?.layer, "first_layer", label);
          assert.equal(candidate?.decisionStatus, "confirmed_visible", label);
        }
        assert.equal(artifact.summary.firstLayerAccept, true);
        assert.equal(artifact.summary.firstLayerOptions, true);
      } else {
        assert.equal(artifact.summary.firstLayerAccept, false, mode);
        assert.equal(artifact.summary.firstLayerOptions, false, mode);
      }
    }
  } finally { await page.close(); }
});

test("captures a Portuguese Preferências button only inside a first-layer cookie surface", async () => {
  const artifact = await captureFixture(`
    <main><button>Preferências</button></main>
    <section id="ketch-banner" role="dialog" aria-label="Preferências de cookies" style="position: fixed; inset: auto 0 0; padding: 20px; background: white;">
      <p>Nós coletamos cookies para oferecer um serviço personalizado.</p>
      <span aria-label="Cookies- Privacy Tools" title="Preferências" tabindex="0" onclick="void 0">Preferências</span>
      <span aria-label="deny cookies" tabindex="0" onclick="void 0"><div class="dp-bar-button" title="Rejeitar">Rejeitar todos</div></span>
      <span aria-label="dismiss cookie message" tabindex="0" onclick="void 0"><div class="dp-bar-button" title="Aceitar">Aceitar todos</div></span>
    </section>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "Ketch");
  assert.equal(artifact.summary.firstLayerAccept, true, JSON.stringify(artifact.candidates, null, 2));
  assert.equal(artifact.summary.firstLayerReject, true, JSON.stringify(artifact.candidates, null, 2));
  assert.equal(
    artifact.summary.firstLayerOptions,
    true,
    JSON.stringify(artifact.candidates.filter((candidate) => candidate.label === "Preferências"), null, 2),
  );
  const optionsCandidates = artifact.candidates.filter((candidate) =>
    candidate.actionType === "manage_preferences"
  );
  assert.equal(optionsCandidates.length, 1);
  assert.equal(optionsCandidates[0]?.decisionStatus, "confirmed_visible");
});

test("captures Microsoft-style Manage cookies as a first-layer options control", async () => {
  const artifact = await captureFixture(`
    <div style="position: fixed; left: 0; top: 0; right: 0; padding: 20px; background: white;">
      <p>We use optional cookies to improve your experience and display personalized advertising. You may change your selection by clicking Manage Cookies.</p>
      <button>Accept</button>
      <button>Reject</button>
      <button>Manage cookies</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Manage cookies")?.actionType, "manage_preferences");
  assert.equal(findCandidate(artifact, "Manage cookies")?.decisionStatus, "confirmed_visible");
});

test("captures contextual Parameters and Accept required controls", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-label="Cookie consent" style="position: fixed; left: 120px; bottom: 40px; width: 760px; padding: 20px; background: white;">
      <p>We use cookies and similar technologies for analytics and advertising. Choose your cookie consent preferences.</p>
      <button style="margin: 4px; padding: 8px 16px;">Parameters</button>
      <button style="margin: 4px; padding: 8px 16px;">Accept required</button>
      <button style="margin: 4px; padding: 8px 16px;">Accept all</button>
    </section>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Parameters")?.actionType, "manage_preferences");
  assert.equal(findCandidate(artifact, "Accept required")?.actionType, "reject_all");
});

test("keeps conflicting visible privacy opt-out and accessible reject labels unknown", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-label="Cookie choices" style="position: fixed; inset: auto 0 0; padding: 20px; background: white;">
      <p>We use cookies and optional data processing for advertising and analytics.</p>
      <button>Manage Preferences</button>
      <button>Accept</button>
      <button aria-label="Reject all optional data processing and close this banner">Do Not Sell or Share My Personal Information</button>
    </section>
  `);

  const conflict = findCandidate(artifact, "Do Not Sell or Share My Personal Information");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(conflict?.actionType, "other");
  assert.equal(conflict?.decisionStatus, "ambiguous");
  assert.equal(
    conflict?.ariaLabel,
    "Reject all optional data processing and close this banner",
    "both conflicting labels must remain retained evidence",
  );
  assert.equal(
    conflict?.classifierReasonCodes.includes("visible_accessible_intent_conflict"),
    true,
  );
  assert.equal(
    artifact.summary.limitations.includes("visible_accessible_intent_conflict"),
    true,
  );
});

test("captures BMW-style Customise as a first-layer options control", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 200px; bottom: 24px; width: 620px; padding: 20px; background: white;">
      <p>We use cookies, including third-party cookies, for analytical purposes and to show you personalised advertising based on your browsing habits.</p>
      <button>Customise</button>
      <button>Reject</button>
      <button>Accept all</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Customise")?.actionType, "manage_preferences");
  assert.equal(findCandidate(artifact, "Customise")?.decisionStatus, "confirmed_visible");
});

test("captures Italian first-layer accept, reject, and options controls", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 120px; top: 120px; width: 620px; padding: 20px; background: white;">
      <p>Usiamo cookie e tecnologie simili per finalita pubblicitarie e per il tracciamento. Puoi gestire le preferenze.</p>
      <button>Accetta</button>
      <button>Rifiuta</button>
      <button>Gestisci preferenze</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Accetta")?.actionType, "accept_all");
  assert.equal(findCandidate(artifact, "Rifiuta")?.actionType, "reject_all");
  assert.equal(findCandidate(artifact, "Gestisci preferenze")?.actionType, "manage_preferences");
});

test("does not treat an Italian paid reject-and-subscribe alternative as free reject", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-modal="true" aria-label="Scelte cookie" style="position: fixed; inset: 60px; padding: 24px; background: white;">
      <p>Puoi acconsentire, gestire le preferenze oppure rifiutare sottoscrivendo un abbonamento.</p>
      <button>Accetta e continua</button>
      <button>Preferenze</button>
      <a href="/abbonati">Rifiuta e abbonati</a>
    </section>
  `);

  assert.equal(findCandidate(artifact, "Accetta e continua")?.actionType, "accept_all");
  assert.equal(findCandidate(artifact, "Preferenze")?.actionType, "manage_preferences");
  assert.equal(findCandidate(artifact, "Rifiuta e abbonati")?.actionType, "other");
  assert.equal(artifact.summary.firstLayerReject, false);
});

test("retains Reject and Pay as a payment-conditioned decline rather than free reject", async () => {
  const artifact = await captureFixture(`
    <section role="dialog" aria-modal="true" aria-label="Privacy choices" style="position: fixed; inset: 60px; padding: 24px; background: white;">
      <p>We use cookies and personal data for personalised advertising. You may accept, manage your choices, or reject and pay for access.</p>
      <button>I Accept</button>
      <button>More Options</button>
      <button>Reject and Pay</button>
    </section>
  `);

  const paidDecline = findCandidate(artifact, "Reject and Pay");
  assert.equal(paidDecline?.actionType, "other");
  assert.ok(paidDecline?.classifierReasonCodes.includes("variant_reject_with_payment"));
  assert.equal(paidDecline?.decisionStatus, "confirmed_visible");
  assert.equal(artifact.summary.firstLayerReject, false);
});

test("captures Spanish Didomi pay-or-consent controls rendered as styled elements", async () => {
  const artifact = await captureFixture(`
    <script src="https://sdk.privacy-center.org/loader.js"></script>
    <div id="didomi-host">
      <section
        role="dialog"
        aria-label="Panel de consentimiento de Didomi"
        style="position: fixed; left: 120px; top: 90px; width: 720px; padding: 24px; background: white;"
      >
        <p>Usamos cookies y datos personales para publicidad personalizada, medición y contenido. Puedes configurar cookies o continuar con publicidad.</p>
        <div class="didomi-components-button didomi-button-highlight didomi-accept" tabindex="0">Aceptar y continuar</div>
        <div class="didomi-components-button didomi-button-standard didomi-reject" tabindex="0">Rechazar y pagar</div>
        <div class="didomi-components-button didomi-button-standard didomi-preferences" tabindex="0">Configurar cookies</div>
      </section>
    </div>
  `);

  assert.equal(artifact.summary.cmpDetected, true);
  assert.equal(artifact.summary.cmpName, "Didomi");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Aceptar y continuar")?.actionType, "accept_all");
  assert.equal(findCandidate(artifact, "Aceptar y continuar")?.decisionStatus, "confirmed_visible");
  assert.equal(findCandidate(artifact, "Rechazar y pagar")?.actionType, "reject_all");
  assert.equal(findCandidate(artifact, "Configurar cookies")?.actionType, "manage_preferences");
});

test("captures production consent controls across CJK, RTL, Nordic, Cyrillic, and Indic scripts", async () => {
  const fixtures = [
    { locale: "ja", context: "クッキーと個人情報の利用について同意を選択してください。", accept: "すべて同意する", reject: "すべて拒否する", options: "クッキー設定" },
    { locale: "ar", context: "نستخدم ملفات تعريف الارتباط ونطلب الموافقة لحماية الخصوصية.", accept: "قبول الكل", reject: "رفض الكل", options: "إعدادات ملفات تعريف الارتباط" },
    { locale: "fi", context: "Käytämme evästeitä ja pyydämme suostumusta tietosuojaa varten.", accept: "Hyväksy kaikki", reject: "Hylkää kaikki", options: "Evästeasetukset" },
    { locale: "ru", context: "Мы используем файлы cookie и запрашиваем согласие на обработку персональных данных.", accept: "Принять все", reject: "Отклонить все", options: "Настройки файлов cookie" },
    { locale: "hi", context: "हम गोपनीयता और सहमति के लिए कुकी का उपयोग करते हैं।", accept: "सभी स्वीकार करें", reject: "सभी अस्वीकार करें", options: "कुकी सेटिंग्स" },
  ] as const;

  for (const fixture of fixtures) {
    const artifact = await captureFixture(`
      <div role="dialog" aria-label="cookie consent" style="position: fixed; left: 100px; top: 100px; width: 620px; padding: 24px; background: white;">
        <p>${fixture.context}</p>
        <button type="button">${fixture.options}</button>
        <button type="button">${fixture.reject}</button>
        <button type="button">${fixture.accept}</button>
      </div>
    `);
    assert.equal(artifact.summary.firstLayerAccept, true, `${fixture.locale} accept`);
    assert.equal(artifact.summary.firstLayerReject, true, `${fixture.locale} reject`);
    assert.equal(artifact.summary.firstLayerOptions, true, `${fixture.locale} options`);
    assert.equal(findCandidate(artifact, fixture.accept)?.matchedLocale, fixture.locale);
    assert.equal(findCandidate(artifact, fixture.reject)?.matchedLocale, fixture.locale);
    assert.equal(findCandidate(artifact, fixture.options)?.matchedLocale, fixture.locale);
  }
});

test("does not count Utiq-scoped refusal as first-layer cookie reject", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 120px; top: 80px; width: 760px; padding: 20px; background: white;">
      <h1>Datenschutz und Nutzungserlebnis</h1>
      <p>Mit Tracking und Cookies nutzen. Utiq wird für Werbe- und Analysezwecke eingesetzt.</p>
      <button>ALLE AKZEPTIEREN</button>
      <button>EINSTELLUNGEN</button>
      <a href="/utiq-opt-out">für Utiq jetzt ablehnen</a>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(findCandidate(artifact, "für Utiq jetzt ablehnen")?.actionType, "do_not_sell_share");
});

test("captures duplicated accessible names on first-layer consent buttons", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 120px; top: 120px; width: 620px; padding: 20px; background: white;">
      <p>Your personal data, your options, our responsibility. We and our partners use cookies to store information and personalize advertising.</p>
      <button aria-label="Accept">Accept</button>
      <button aria-label="Deny">Deny</button>
      <button aria-label="Customize">Customize</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Accept")?.actionType, "accept_all");
  assert.equal(findCandidate(artifact, "Deny")?.actionType, "reject_all");
  assert.equal(findCandidate(artifact, "Customize")?.actionType, "manage_preferences");
});

test("captures visible first-layer controls inside a bounded iframe", async () => {
  const artifact = await captureFixture(`
    <iframe
      style="position: fixed; inset: 0; width: 100%; height: 100%; border: 0;"
      srcdoc='
        <!doctype html>
        <html>
          <body>
            <div id="guardian-consent" role="dialog" style="position: fixed; left: 200px; top: 80px; width: 560px; padding: 20px; background: white;">
              <h1>Personalised advertising - it&apos;s your choice</h1>
              <p>We use cookies and similar technologies. Please choose an option.</p>
              <button>Accept all</button>
              <button>Reject all</button>
            </div>
          </body>
        </html>
      '
    ></iframe>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, false);
  assert.equal(artifact.pageUrl, "https://consent-fixture.test/");
  assert.equal(findCandidate(artifact, "Accept all")?.frameContext.frameKind, "child_frame");
});

test("keeps geometry bound to the top-level document when only a child CMP frame responds", async () => {
  assert.ok(browser, "browser not initialized");
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  try {
    await page.setContent(`<!doctype html><html><body>
      <iframe srcdoc='<!doctype html><html><body>
        <div role="dialog" style="position:fixed;inset:0;background:white">
          <p>We use cookies and similar technologies.</p>
          <button>Accept all</button><button>Reject all</button>
        </div>
      </body></html>'></iframe>
    </body></html>`);
    await page.waitForTimeout(50);
    Object.defineProperty(page.mainFrame(), "evaluate", {
      configurable: true,
      value: async () => {
        throw new Error("simulated main-frame renderer timeout");
      },
    });

    const artifact = await captureConsentControlGeometry(page);

    assert.equal(artifact.pageUrl, "about:blank");
    assert.deepEqual(artifact.viewport, { width: 0, height: 0 });
    assert.equal(findCandidate(artifact, "Accept all")?.frameContext.frameKind, "child_frame");
    assert.equal(artifact.summary.confidence, 0);
    assert.equal(
      artifact.summary.limitations.includes(
        "Main-frame consent geometry was unavailable; child-frame or blank-document geometry cannot establish control absence.",
      ),
      true,
    );
  } finally {
    await page.close();
  }
});

test("prioritizes known CMP frames when the page contains many unrelated iframes", async () => {
  assert.ok(browser, "browser not initialized");
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await page.route("**/*", async (route) => {
    if (route.request().url() === "https://cdn.cookielaw.org/cmp-frame.html") {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `<!doctype html><html><body>
          <div id="onetrust-consent-sdk"><section id="onetrust-banner-sdk" role="dialog" style="position:fixed;inset:0;background:white">
            <p>We use cookies and similar technologies.</p>
            <button>Accept all</button><button>Reject all</button><button>Cookie settings</button>
          </section></div>
        </body></html>`,
      });
      return;
    }
    await route.fulfill({ status: 204, body: "" });
  });
  try {
    const unrelatedFrames = Array.from({ length: 14 }, (_, index) =>
      `<iframe src="https://unrelated.example.test/frame-${index}.html"></iframe>`,
    ).join("");
    await page.setContent(`<!doctype html><html><body>${unrelatedFrames}<iframe src="https://cdn.cookielaw.org/cmp-frame.html"></iframe></body></html>`);
    await page.waitForTimeout(100);
    const artifact = await captureConsentControlGeometry(page);
    assert.equal(artifact.summary.cmpName, "OneTrust");
    assert.equal(artifact.summary.firstLayerAccept, true);
    assert.equal(artifact.summary.firstLayerReject, true);
    assert.equal(artifact.summary.firstLayerOptions, true);
  } finally {
    await page.close();
  }
});

test("does not divide the bounded geometry deadline across concurrent frames", async () => {
  assert.ok(browser, "browser not initialized");
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  try {
    await page.setContent(`<!doctype html><html><body>
      <section role="dialog" aria-label="Cookie consent" style="position:fixed;inset:80px;background:white">
        <p>We use cookies and similar technologies.</p>
        <button>Accept all</button><button>Cookie settings</button>
      </section>
      <iframe srcdoc="<p>one</p>"></iframe>
      <iframe srcdoc="<p>two</p>"></iframe>
      <iframe srcdoc="<p>three</p>"></iframe>
    </body></html>`);
    await page.waitForTimeout(50);

    const mainFrame = page.mainFrame();
    const originalEvaluate = mainFrame.evaluate;
    Object.defineProperty(mainFrame, "evaluate", {
      configurable: true,
      value: async (...args: unknown[]) => {
        await new Promise((resolve) => setTimeout(resolve, 400));
        return Reflect.apply(originalEvaluate, mainFrame, args);
      },
    });

    const artifact = await captureConsentControlGeometry(page, { timeoutMs: 900 });

    assert.equal(artifact.viewport.width, 1366);
    assert.equal(artifact.summary.firstLayerAccept, true);
    assert.equal(artifact.summary.firstLayerOptions, true);
  } finally {
    await page.close();
  }
});

test("does not count French privacy-policy links as first-layer options", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 100px; top: 100px; width: 520px; padding: 20px; background: white;">
      <p>Nous utilisons des cookies pour améliorer votre expérience.</p>
      <a href="/privacy">Politique de confidentialité et de gestion des cookies</a>
      <button>Tout refuser</button>
      <button>Tout accepter</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, false);
  assert.equal(
    findCandidate(artifact, "Politique de confidentialité et de gestion des cookies")?.actionType,
    "policy_link",
  );
});

test("counts footer-nested fixed consent banners as first-layer controls", async () => {
  const artifact = await captureFixture(`
    <main><h1>News page</h1></main>
    <footer>
      <section
        id="fides-banner-container"
        style="position: fixed; left: 0; right: 0; bottom: 0; padding: 20px; background: white;"
      >
        <h2>Manage privacy preferences</h2>
        <p>We and our vendors use cookies and similar methods to personalize advertising and analyze traffic.</p>
        <button>Accept all</button>
        <button>Reject all</button>
        <button>Manage preferences</button>
      </section>
    </footer>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
});

test("does not count footer-only Cookie settings as first-layer options", async () => {
  const artifact = await captureFixture(`
    <main><h1>Ordinary page</h1></main>
    <footer>
      <button>Cookie settings</button>
      <a href="/privacy">Privacy policy</a>
    </footer>
  `);

  assert.equal(artifact.summary.firstLayerOptions, false);
  const footerCandidate = findCandidate(artifact, "Cookie settings");
  assert.equal(footerCandidate?.decisionStatus, "footer_or_policy_link");
});

test("captures a canonical first-layer settings label on a custom cursor control", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 100px; top: 100px; width: 620px; padding: 20px; background: white;">
      <h2>Information and consent for cookies</h2>
      <p>We use cookies and similar technologies. Choose how your data is used.</p>
      <div class="cookie-settings-toggle"><span class="cursor-pointer">Cookie settings</span></div>
      <button>Accept All</button>
      <button>Accept only essential</button>
    </div>
  `);

  const settings = findCandidate(artifact, "Cookie settings");
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(settings?.actionType, "manage_preferences");
  assert.equal(settings?.decisionStatus, "confirmed_visible");
  assert.equal(settings?.layer, "first_layer");
});

test("retains hidden DOM buttons as candidates without counting them as visible", async () => {
  const artifact = await captureFixture(`
    <div id="onetrust-banner-sdk" role="dialog" aria-label="Cookie banner" style="position: fixed; bottom: 20px; left: 20px; padding: 20px; background: white;">
      <p>We use cookies.</p>
      <button style="display:none">Reject All</button>
      <button>Accept All</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  const reject = findCandidate(artifact, "Reject All");
  assert.equal(reject?.actionType, "reject_all");
  assert.equal(reject?.decisionStatus, "hidden");
});

test("captures visible consent controls inside open shadow roots", async () => {
  const artifact = await captureFixture(`
    <usercentrics-banner></usercentrics-banner>
    <script>
      const host = document.querySelector("usercentrics-banner");
      const root = host.attachShadow({ mode: "open" });
      root.innerHTML = \`
        <style>
          #banner { position: fixed; left: 24px; bottom: 24px; width: 720px; padding: 24px; background: white; }
          button { width: 180px; margin-right: 12px; }
        </style>
        <section id="banner" role="dialog" aria-label="We value your privacy">
          <p>We use cookies for analytics and advertising. You can change options under Settings.</p>
          <button>Only technically required</button>
          <button>Settings</button>
          <button>Accept All</button>
        </section>
      \`;
    </script>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Only technically required")?.decisionStatus, "confirmed_visible");
  assert.equal(findCandidate(artifact, "Settings")?.decisionStatus, "confirmed_visible");
});

test("classifies observed Ryanair-style agreement labels as accept", async () => {
  const artifact = await captureFixture(`
    <div role="dialog" style="position: fixed; left: 300px; top: 180px; width: 620px; padding: 24px; background: white;">
      <p>We use cookies to improve your experience and personalize advertising.</p>
      <button>View cookie settings</button>
      <button>No, thanks</button>
      <button>Yes, I agree</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Yes, I agree")?.actionType, "accept_all");
});

test("captures Le Monde-style clickable div consent controls", async () => {
  const artifact = await captureFixture(`
    <style>
      .gdpr-lmd-wall { position: fixed; left: 260px; top: 80px; width: 760px; padding: 24px; background: white; }
      .gdpr-lmd-button { display: block; width: 240px; margin: 12px auto; padding: 12px; text-align: center; background: #026bff; color: white; cursor: pointer; }
      .gdpr-lmd-wall__refuse-link { display: block; text-align: center; margin-bottom: 16px; }
      .gdpr-lmd-settings { background: transparent; color: #333; }
    </style>
    <div class="gdpr-lmd-wall" role="dialog" aria-label="Cookie consent">
      <a class="gdpr-lmd-wall__refuse-link js-gdpr-deny-subscribe" href="#">Reject all cookies</a>
      <p>We use cookies and partners for personalized advertising and audience measurement.</p>
      <div class="gdpr-lmd-button js-gdpr-accept" tabindex="0">Accept</div>
      <span class="gdpr-lmd-button gdpr-lmd-settings js-gdpr-settings" tabindex="0">Cookie settings</span>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Accept")?.actionType, "accept_all");
});

test("classifies deeply nested Borlabs modal controls as first-layer", async () => {
  const wrappers = Array.from({ length: 12 }, () => "<div class=\"brlbs-wrapper\">").join("");
  const closers = "</div>".repeat(12);
  const artifact = await captureFixture(`
    <div id="BorlabsCookieBox" data-borlabs-cookie-consent-required="true">
      ${wrappers}
        <div style="position: fixed; inset: 0; z-index: 99999; background: rgba(0,0,0,.5)">
          <section role="alertdialog" aria-modal="true" aria-label="Data protection preference"
            style="position:absolute;left:360px;top:180px;width:620px;padding:24px;background:white">
            <p>We need your consent to use cookies for analytics and advertising.</p>
            <button>Accept all</button>
            <button>Accept essential cookies</button>
            <button>Individual preferences</button>
          </section>
        </div>
      ${closers}
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Accept all")?.layer, "first_layer");
  assert.equal(findCandidate(artifact, "Accept essential cookies")?.layer, "first_layer");
  assert.equal(findCandidate(artifact, "Individual preferences")?.layer, "first_layer");
});

test("reconciles a confirmed Borlabs control cluster when its outer container is mislayered", async () => {
  const artifact = await captureFixture(`
    <style>
      #BorlabsCookieBox { position: absolute; top: 862px; left: 20px; width: 1200px; height: 34px; }
      #BorlabsCookieBox button { height: 28px; margin-right: 12px; }
    </style>
    <div id="BorlabsCookieBox" data-borlabs-cookie-consent-required="true">
      <span>Cookie consent and privacy preferences</span>
      <button>Accept all</button>
      <button>Accept essential cookies</button>
      <button>Individual preferences</button>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(
    findCandidate(artifact, "Accept all")?.reasons.includes(
      "first_layer_reconciled_from_confirmed_modal_control_cluster",
    ),
    true,
  );
});

test("retains visible label-only accept buttons without recognized containers", async () => {
  const artifact = await captureFixture(`
    <style>
      .gdpr-lmd-wall { position: fixed; left: 260px; top: 80px; width: 760px; padding: 24px; background: white; }
      .gdpr-lmd-button--main { display: block; width: 240px; margin: 12px auto; padding: 12px; background: #026bff; color: white; }
      .gdpr-lmd-wall__refuse-link { display: block; text-align: center; margin-bottom: 16px; }
    </style>
    <footer>
      <div class="gdpr-lmd-wall">
        <a class="gdpr-lmd-wall__refuse-link js-gdpr-deny-subscribe" href="#">Reject all cookies</a>
        <p>We use cookies and similar technologies to gather information and personalize advertising.</p>
        <button class="gdpr-lmd-button gdpr-lmd-button--big gdpr-lmd-button--main">Accept</button>
        <a class="c-explanation__lmi-settings" href="#">Cookie settings</a>
      </div>
    </footer>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Accept")?.decisionStatus, "confirmed_visible");
});

test("prioritizes visible consent buttons over hidden navigation controls before capping candidates", async () => {
  const hiddenLinks = Array.from({ length: 80 }, (_, index) =>
    `<a class="ds-link ds-burger-popin__link" href="#">Management ${index}</a>`
  ).join("");
  const artifact = await captureFixture(`
    <style>
      .ds-burger-popin { display: none; }
      .gdpr-lmd-wall { position: fixed; left: 260px; top: 80px; width: 760px; padding: 24px; background: white; }
      .gdpr-lmd-button--main { display: block; width: 240px; margin: 12px auto; padding: 12px; background: #026bff; color: white; }
      .gdpr-lmd-wall__refuse-link { display: block; text-align: center; margin-bottom: 16px; }
    </style>
    <div class="ds-popin ds-burger-popin" role="dialog" aria-modal="true" aria-label="Main menu">
      ${hiddenLinks}
      <a class="ds-link ds-services-popin__link" role="button" href="#">Cookie preferences</a>
    </div>
    <div class="gdpr-lmd-wall">
      <a class="gdpr-lmd-wall__refuse-link js-gdpr-deny-subscribe" href="#">Reject all cookies</a>
      <p>We use cookies and similar technologies to gather information and personalize advertising.</p>
      <button class="gdpr-lmd-button gdpr-lmd-button--big gdpr-lmd-button--main">Accept</button>
      <a class="c-explanation__lmi-settings" href="#">Cookie settings</a>
    </div>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Accept")?.decisionStatus, "confirmed_visible");
});

test("retains consent controls when an unrelated modal is visible at the same time", async () => {
  const artifact = await captureFixture(`
    <style>
      .account-modal {
        position: fixed;
        left: 420px;
        top: 80px;
        width: 520px;
        padding: 24px;
        background: white;
        z-index: 20;
      }
      .cookie-banner {
        position: fixed;
        left: 24px;
        right: 24px;
        bottom: 24px;
        padding: 20px;
        background: #f8f8f8;
        z-index: 30;
      }
      .cookie-banner button { margin-right: 12px; }
    </style>
    <section class="account-modal" role="dialog" aria-label="Sign in">
      <h2>Member sign in</h2>
      <button>Continue with email</button>
    </section>
    <section class="cookie-banner" role="dialog" aria-label="Cookie consent">
      <p>We use cookies for analytics and advertising. Choose your cookie preferences.</p>
      <button>Manage preferences</button>
      <button>Reject all non-required</button>
      <button>Accept all</button>
    </section>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Continue with email")?.actionType, "other");
});

test("captures Show Purposes as contextual first-layer options", async () => {
  const artifact = await captureFixture(`
    <section
      role="dialog"
      aria-label="Cookie consent"
      style="position: fixed; left: 180px; top: 120px; width: 720px; padding: 24px; background: white;"
    >
      <p>We and our partners use cookies and personal data for advertising purposes.</p>
      <button>Agree</button>
      <button>Show Purposes</button>
    </section>
  `);

  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, true);
  assert.equal(findCandidate(artifact, "Show Purposes")?.actionType, "manage_preferences");
});

async function captureFixture(html: string) {
  assert.ok(browser, "browser not initialized");
  const page = await newPage(browser);
  try {
    await page.route("https://consent-fixture.test/", route => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><html><body></body></html>" }));
    await page.goto("https://consent-fixture.test/");
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>`, {
      waitUntil: "domcontentloaded",
    });
    return await captureConsentControlGeometry(page, {
      screenshotArtifactRef: "fixture-screenshot.png",
    });
  } finally {
    await page.close();
  }
}

async function newPage(browserInstance: Browser): Promise<Page> {
  const page = await browserInstance.newPage({ viewport: { width: 1366, height: 900 } });
  await page.route("**/*", async (route) => {
    if (route.request().url().startsWith("http://localhost") || route.request().url().startsWith("about:")) {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 204,
      body: "",
    });
  });
  return page;
}

function findCandidate(
  artifact: Awaited<ReturnType<typeof captureConsentControlGeometry>>,
  label: string,
) {
  return artifact.candidates.find((candidate) => candidate.label === label || candidate.ariaLabel === label);
}

test("capture policy recognizes reviewed observation labels in a local consent surface", async () => {
  for (const [label, field] of [
    ["Accept additional cookies", "firstLayerAccept"], ["Agree to all", "firstLayerAccept"],
    ["Allow", "firstLayerAccept"], ["Aceitar cookies", "firstLayerAccept"],
    ["Reject Non-Necessary Cookies", "firstLayerReject"], ["Reject unnecessary cookies", "firstLayerReject"],
    ["Gerenciar cookies", "firstLayerOptions"],
  ] as const) {
    const artifact = await captureFixture(`<section id="cookie-banner" role="dialog" aria-label="Cookie consent" style="position:fixed;bottom:0;padding:20px;background:white"><p>We use optional cookies for analytics. Choose your cookie preferences.</p><button>${label}</button></section>`);
    assert.equal(artifact.summary[field], true, label);
    assert.equal(findCandidate(artifact, label)?.classifierRegistryVersion, CONSENT_CONTROL_LABEL_REGISTRY_VERSION);
  }
});

test("capture policy scopes Show details to the canonical Cookiebot recipe", async () => {
  for (const registered of [true, false]) {
    const artifact = await captureFixture(`<section id="${registered ? "CybotCookiebotDialog" : "cookie-banner"}" role="dialog" aria-label="Cookie consent" style="position:fixed;bottom:0;padding:20px;background:white"><p>We use cookies. Choose your preferences.</p><a id="${registered ? "CybotCookiebotDialogBodyEdgeMoreDetailsLink" : "other-details"}" href="#preferences">Show details</a><button>Accept all</button></section>`);
    assert.equal(artifact.summary.firstLayerOptions, registered);
    assert.equal(artifact.summary.firstLayerAccept, true);
  }
});

test("capture policy excludes padded settings labels despite page privacy text", async () => {
  const artifact = await captureFixture(`<main><p>Our privacy products block cookie popups and protect your privacy.</p><button>AI Settings</button><button>Settings and quick links</button><a href="/products">Keep videos secure with privacy settings</a></main>`);
  assert.equal(artifact.summary.firstLayerOptions, false);
});

test("capture policy does not borrow consent context from navigation or the page root", async () => {
  for (const html of [
    '<nav aria-label="Privacy navigation"><p>Privacy tools, analytics and tracking protection.</p><button>Settings</button></nav>',
    '<p>We use cookies for analytics.</p><button>Settings</button>',
  ]) {
    const artifact = await captureFixture(html);
    assert.equal(artifact.summary.firstLayerOptions, false);
  }
});


test("geometry does not borrow navigation privacy links as consent context for product settings", async () => {
  const artifact = await captureFixture(`<main><h1>Private search</h1><div><button>AI Settings</button><a href="/privacy">Privacy policy and cookie settings</a></div><article>We block cookie popups and advertising trackers.</article></main>`);
  assert.equal(artifact.candidates.find(candidate => candidate.label === "AI Settings")?.consentContextConfirmed, false);
  assert.equal(artifact.summary.limitations.includes("unresolved_visible_consent_decision"), false);
});


test("geometry keeps cross-document preference links unverified while preserving same-page controls", async () => {
  const artifact = await captureFixture(`<section role="dialog" id="cookie-banner" style="position:fixed;bottom:0"><p>We use cookies and let you choose your preferences.</p><a href="https://example.org/privacy">Privacy Center</a><button>Accept all</button><a href="#choices">Cookie Settings</a></section>`);
  const navigation = findCandidate(artifact, "Privacy Center");
  assert.equal(navigation?.linkDestination, "other_document");
  assert.equal(navigation?.actionType, "other");
  assert.ok(navigation?.classifierReasonCodes.includes("unverified_preferences_navigation"));
  assert.ok(artifact.summary.limitations.includes("unresolved_visible_consent_decision"));
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerOptions, true);
});

test("geometry counts AbeBooks Customise as first-layer Options without opening it", async () => {
  const page = await browser!.newPage({ viewport: { width: 1366, height: 900 } });
  const url = "https://www.abebooks.co.uk/";
  const requests: string[] = [];
  try {
    await page.route("**/*", route => {
      const requestUrl = route.request().url();
      requests.push(requestUrl);
      return requestUrl === url ? route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <section role="dialog" id="cookie-banner" style="position:fixed;bottom:0">
            <p>Select your cookie preferences. We use cookies for advertising.</p>
            <button>Accept</button>
            <button>Decline</button>
            <a role="link" href="https://www.abebooks.co.uk/cookie-preferences/">Customise</a>
          </section>`,
      }) : route.abort();
    });
    await page.goto(url);
    const artifact = await captureConsentControlGeometry(page);
    const customise = findCandidate(artifact, "Customise");
    assert.equal(artifact.summary.firstLayerOptions, true);
    assert.equal(customise?.actionType, "manage_preferences");
    assert.equal(customise?.linkDestination, "same_origin_cookie_preferences");
    assert.equal(customise?.decisionStatus, "confirmed_visible");
    assert.equal(customise?.layer, "first_layer");
    assert.equal(page.url(), url);
    assert.deepEqual(requests, [url]);
  } finally {
    await page.close();
  }
});


test("nested consent containers retain distinct exact selectors", async () => {
  const page = await browser!.newPage();
  try {
    await page.setContent('<section class="cookie-banner" role="dialog"><p>Choose optional cookies.</p><div><div><button>Accept All</button><button>Reject All</button></div></div></section>');
    const geometry = await captureConsentControlGeometry(page, { candidateLimit: 48, containerLimit: 16 });
    const control = geometry.candidates.find(c => c.label === "Accept All");
    assert.ok(control?.containerSelectorHint);
    assert.equal(await page.locator(control.containerSelectorHint).count(), 1);
    const containers = geometry.containers.filter(c => c.selectorHint.includes("div"));
    assert.equal(new Set(containers.map(c => c.selectorHint)).size, containers.length);
    for (const container of containers) assert.equal(await page.locator(container.selectorHint).count(), 1);
  } finally { await page.close(); }
});

test("refusal observations recover retained English/German labels and compatible accessibility descriptions", async () => {
  for (const [label, aria] of [["Accept only essential", ""], ["NUR ESSENTIELLE COOKIES AKZEPTIEREN", ""], ["Nein Danke.", "dismiss cookie message"], ["Alles afwijzen", ""], ["Отказаться", ""]]) {
    const artifact = await captureFixture(`<section role="dialog" id="cookie-banner" style="position:fixed;bottom:0"><p>We use cookies for analytics. Choose your preferences.</p><button aria-label="${aria}">${label}</button></section>`);
    assert.equal(artifact.summary.firstLayerReject, true, label);
  }
});

test("initial Drupal necessary-only selection is retained and positive only with complete optional-off categories", async () => {
  for (const selected of [false, true]) {
    const artifact = await captureFixture(`<div id="sliding-popup"><section class="eu-cookie-compliance-banner" role="dialog" style="position:fixed;bottom:0"><p>We use cookies for analytics. Choose your preferences.</p>
      <div id="eu-cookie-compliance-categories"><input type="checkbox" id="cookie-category-mandatory" checked disabled><input type="checkbox" id="cookie-category-statistics" ${selected ? "checked" : ""}></div>
      <div class="eu-cookie-compliance-categories-buttons"><button class="eu-cookie-compliance-save-preferences-button">ACCETTA SOLO I SELEZIONATI</button></div><button>Accept all</button>
    </section></div>`);
    const submit = artifact.candidates.find(c => c.label === "ACCETTA SOLO I SELEZIONATI");
    assert.equal(submit?.initialSelection?.categories.length, 2);
    assert.equal(submit?.actionType === "reject_all", !selected);
    assert.equal(submit?.classifierReasonCodes.includes("observation_only_label"), !selected);
  }
});

test("initial selected-only observation rejects hidden categories and misleading submit labels", async () => {
  for (const [label, categoryStyle, aria] of [["Accept all", "", ""], ["Save preferences", "display:none", ""], ["Save preferences", "", "Reject all and accept all"]]) {
    const artifact = await captureFixture(`<div id="sliding-popup"><section class="eu-cookie-compliance-banner" role="dialog" style="position:fixed;bottom:0"><p>We use cookies for analytics. Choose your preferences.</p>
      <div id="eu-cookie-compliance-categories"><input type="checkbox" id="cookie-category-mandatory" checked disabled><input type="checkbox" id="cookie-category-statistics" style="${categoryStyle}"></div>
      <div class="eu-cookie-compliance-categories-buttons"><button class="eu-cookie-compliance-save-preferences-button" aria-label="${aria}">${label}</button></div>
    </section></div>`);
    assert.equal(artifact.summary.firstLayerReject, false, label);
    assert.equal(artifact.candidates.some(c => c.classifierReasonCodes.includes("initial_necessary_only_selection_observed")), false);
  }
});

test("an inaccessible child frame limits structural absence without discarding observed main controls", async () => {
  assert.ok(browser);
  const page = await browser.newPage();
  try {
    await page.route("https://consent-fixture.test/", route => route.fulfill({ contentType: "text/html", body: '<section id="cookie-banner" role="dialog"><p>We use cookies for analytics.</p><button>Accept all</button></section><iframe srcdoc="<p>Unavailable choice frame</p>"></iframe>' }));
    await page.goto("https://consent-fixture.test/");
    const child = page.frames().find(frame => frame !== page.mainFrame())!;
    Object.defineProperty(child, "evaluate", { configurable: true, value: async () => { throw new Error("frame inaccessible"); } });
    const artifact = await captureConsentControlGeometry(page);
    assert.equal(artifact.summary.firstLayerAccept, true);
    assert.equal(artifact.controlInspection?.structuralCoverage, "limited");
  } finally { await page.close(); }
});

test("same-URL navigation during geometry capture cannot prove a complete inventory", async () => {
  assert.ok(browser);
  const page = await browser.newPage();
  try {
    await page.route("https://consent-fixture.test/", route => route.fulfill({ contentType: "text/html", body: '<section id="cookie-banner" role="dialog"><p>We use cookies for analytics.</p><button>Accept all</button></section>' }));
    await page.goto("https://consent-fixture.test/");
    const frame = page.mainFrame(), evaluate = frame.evaluate;
    Object.defineProperty(frame, "evaluate", { configurable: true, value: async (...args: unknown[]) => {
      const captured = await Reflect.apply(evaluate, frame, args);
      await page.reload();
      return captured;
    } });
    const artifact = await captureConsentControlGeometry(page);
    assert.equal(artifact.controlInspection?.structuralCoverage, "limited");
  } finally { await page.close(); }
});

test("OneTrust first-layer inspection excludes covered news and hidden preference overflow", async () => {
  const artifact = await captureFixture(`
    <a style="position:fixed;top:20px" href="/news">Court rejects new plan</a>
    <div style="position:fixed;inset:0;background:#0008;z-index:9"></div>
    <div id="onetrust-consent-sdk">
      <div id="onetrust-banner-sdk" tabindex="-1" style="position:fixed;bottom:0;left:0;width:900px;background:white;z-index:10">
        <div id="onetrust-policy"><p>We use cookies and personal data for analytics and advertising.</p><p class="ot-dpd-desc"><a href="#vendors">List of Partners (vendors)</a></p></div>
        <div id="onetrust-button-group"><button id="onetrust-accept-btn-handler">Accept All</button><button id="onetrust-pc-btn-handler" aria-label="Show Purposes, Opens the preference center dialog">Show Purposes</button></div>
      </div>
      <div id="onetrust-pc-sdk" style="display:none">${Array.from({ length: 120 }, (_, i) => `<button>Cookie vendor preferences ${i}</button>`).join('')}</div>
    </div>`);
  assert.equal(artifact.controlInspection?.structuralCoverage, "complete", JSON.stringify(artifact.controlInspection));
  assert.equal(artifact.summary.limitations.includes("unresolved_visible_consent_decision"), false, JSON.stringify({proof: artifact.controlInspection, candidates: artifact.candidates.slice(0, 8)}));
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.controlInspection?.candidates.some(c => c.unresolvedIntents.includes("reject")), false, JSON.stringify({proof: artifact.controlInspection, candidates: artifact.candidates.slice(0, 8)}));
});

// Observation vocabulary must survive the actual DOM/geometry gates. It does not
// expand the separately authorized action vocabulary.
for (const [label, actionType] of [
  ["Kabul Et", "accept_all"], ["Reddet", "reject_all"],
  ["Acceptă", "accept_all"], ["Refuză", "reject_all"],
  ["Souhlasím se všemi", "accept_all"], ["Odmítnout všechny", "reject_all"],
  ["Accepteer alles", "accept_all"], ["Принять", "accept_all"], ["Отклонить", "reject_all"],
  ["Accept necessary cookies only", "reject_all"], ["Accept only necessary", "reject_all"],
  ["Accept essential cookies only", "reject_all"], ["DECLINE NON-NECESSARY", "reject_all"],
  ["Reject Non-Essentials", "reject_all"], ["Declinar consentimiento", "reject_all"],
  ["Nur notwendige Cookies akzeptieren", "reject_all"],
] as const) {
  test(`reviewed observation phrase has a visible canonical role: ${label}`, async () => {
    const artifact = await captureFixture(`<section id="cookie-banner" role="dialog" aria-label="Cookie consent">
      <p>We use optional cookies. Choose your cookie consent preferences.</p><button>${label}</button></section>`);
    const candidate = findCandidate(artifact, label);
    assert.equal(candidate?.actionType, actionType);
    assert.equal(candidate?.decisionStatus, "confirmed_visible");
    assert.equal(artifact.summary[actionType === "accept_all" ? "firstLayerAccept" : "firstLayerReject"], true);
  });
}

test("reviewed multilingual vocabulary retains unrelated, disabled and hidden control guards", async () => {
  const artifact = await captureFixture(`<section id="cookie-banner" role="dialog" aria-label="Cookie consent">
    <p>We use optional cookies. Choose your cookie consent preferences.</p>
    <button disabled>Acceptă</button><button style="display:none">Reddet</button>
    <button>Accept necessary cookies only and buy now</button></section>
    <section><h2>Account invitation</h2><button>Принять</button></section>`);
  assert.equal(artifact.summary.firstLayerAccept, false);
  assert.equal(artifact.summary.firstLayerReject, false);
});

test("quoted TrustArc privacy control resolves without creating a first-layer Reject or Options", async () => {
  const artifact = await captureFixture(`<section id="truste-consent-track" role="dialog" aria-label="Cookie choices" style="position:fixed;bottom:0;background:white;padding:20px">
    <div id="truste-consent-text"><p>We use cookies and similar technologies. Choose your preferences.</p>
    <button id="truste-consent-button">Accept all</button>
    <button id="truste-show-consent">&quot;Do Not Sell My Personal Information&quot;</button></div></section>`);
  const privacy = findCandidate(artifact, '"Do Not Sell My Personal Information"');
  assert.equal(privacy?.actionType, "do_not_sell_share");
  assert.equal(privacy?.classifierRegistryVersion, CONSENT_CONTROL_LABEL_REGISTRY_VERSION);
  assert.equal(privacy?.decisionStatus, "confirmed_visible");
  assert.equal(artifact.summary.firstLayerAccept, true);
  assert.equal(artifact.summary.firstLayerReject, false);
  assert.equal(artifact.summary.firstLayerOptions, false);
  assert.equal(artifact.summary.limitations.includes("unresolved_visible_consent_decision"), false);
  assert.equal(artifact.controlInspection?.candidates.some(c => c.unresolvedIntents.length > 0), false);
});

test("retains reviewed necessary-only and role-button settings controls from the same passive capture", async () => {
  const artifact = await captureFixture(`
    <section id="cookie-banner" role="dialog" aria-label="Cookie consent">
      <p>We use optional cookies. Choose your cookie preferences.</p>
      <button>Accept all cookies</button>
      <button>Allow necessary cookies</button>
      <a role="button" tabindex="0">Cookie Settings</a>
    </section>
  `);
  assert.equal(findCandidate(artifact, "Allow necessary cookies")?.actionType, "reject_all");
  assert.equal(findCandidate(artifact, "Cookie Settings")?.actionType, "manage_preferences");
  assert.equal(findCandidate(artifact, "Cookie Settings")?.linkDestination, "unverified");
  assert.equal(findCandidate(artifact, "Cookie Settings")?.decisionStatus, "confirmed_visible");
});

test("nested Borlabs wrappers do not imply lost inventory; separate omitted surfaces still do", async () => {
  const controls = '<button>Accept all</button><button>Reject all</button><button>Cookie settings</button>';
  const nested = '<div class="brlbs-wrapper">We use cookies'.repeat(20) + controls + '</div>'.repeat(20);
  const covered = await captureFixture(nested);
  assert.equal(covered.controlInspection?.captureCoverage.inventoryTruncated, false);
  const separate = await captureFixture(Array.from({ length: 20 }, () => `<div class="brlbs-wrapper">We use cookies${controls}</div>`).join(""));
  assert.equal(separate.controlInspection?.captureCoverage.inventoryTruncated, true);
});

test("main-frame geometry keeps its actual read time when an unrelated child frame finishes later", async () => {
  const page=await browser!.newPage();
  await page.route('https://geometry.test/**',route=>route.fulfill({status:200,contentType:'text/html',body:route.request().url().endsWith('/frame')?'<p>Unrelated frame</p>':'<section id="cookie-banner" role="dialog" aria-label="Cookie consent"><p>We use cookies</p><button>Accept all</button><button>Reject all</button></section><iframe src="/frame"></iframe>'}));
  try{
    await page.goto('https://geometry.test/');
    const child=page.frames().find(frame=>frame!==page.mainFrame())!;
    const original=child.evaluate.bind(child);
    child.evaluate=(async(...args:any[])=>{const value=await (original as any)(...args);await new Promise(resolve=>setTimeout(resolve,700));return value;}) as typeof child.evaluate;
    const artifact=await captureConsentControlGeometry(page,{timeoutMs:1500});
    assert.equal(artifact.controlInspection?.structuralCoverage,"complete");
    assert.equal(artifact.controlInspection?.captureCoverage.capturedFrameCount,2);
    assert.equal(artifact.capturedAt,artifact.captureTiming?.mainFrameCompletedAt);
    assert.ok(Date.parse(artifact.captureTiming!.completedAt)-Date.parse(artifact.capturedAt)>=500);
    assert.equal(artifact.summary.firstLayerAccept,true);assert.equal(artifact.summary.firstLayerReject,true);
  }finally{await page.close();}
});

test("named Reject routing retains exact live root/control proof without authorizing a click", async () => {
  for (const mode of ["valid", "outside", "duplicate", "duplicate-root", "form", "disabled", "wrong-label", "wrong-selector"]) {
    const button = `<button type="button" id="${mode === "wrong-selector" ? "other" : "onetrust-reject-all-handler"}" ${mode === "disabled" ? "disabled" : ""}>${mode === "wrong-label" ? "Accept necessary maybe" : "Accept only necessary"}</button>`;
    const artifact = await captureFixture(`<section id="onetrust-banner-sdk" role="dialog" aria-label="Cookie choices">
      <p>We use cookies. You can reject all non-essential processing by choosing to accept only necessary cookies.</p>
      ${mode === "outside" ? "" : mode === "form" ? `<form>${button}</form>` : button}
      ${mode === "duplicate" ? button : ""}</section>${mode === "outside" ? button : ""}
      ${mode === "duplicate-root" ? '<section id="onetrust-banner-sdk">Cookies</section>' : ""}`);
    const proofs = artifact.candidates.filter(candidate => candidate.namedRejectRouting);
    assert.equal(proofs.length, mode === "valid" ? 1 : 0, mode);
    if (mode === "valid") assert.deepEqual(proofs[0]!.namedRejectRouting, {
      version: "named_reject_routing.v1", provider: "OneTrust", policyVersion: "label_bound_necessary_only_reject.v2",
      bannerSelector: "#onetrust-banner-sdk", controlSelector: "#onetrust-reject-all-handler",
    });
  }
});

test("the named opt-out button binds only a visible instruction in its own described OneTrust banner", async () => {
  const page = await browser!.newPage({viewport: {width: 1366, height: 900}});
  const label = "Do Not Sell or Share My Personal Information";
  const sentence = `Click on “X” or “Accept All” to confirm that you agree to these practices, “${label}” to customize your preferences, or “Reject Non-Necessary” to decline the use of certain cookies.`;
  const identity = {source: "cdp_loader_id" as const, token: "fixture-loader"};
  try {
    await page.route("https://scoped-notice.test/**", route => route.fulfill({contentType: "text/html; charset=utf-8", body:
      `<div id="onetrust-banner-sdk" style="position:fixed;bottom:0;background:white"><div role="alertdialog" aria-describedby="onetrust-policy-text">
       <p id="onetrust-policy-text">We use cookies. ${sentence}</p><div id="onetrust-button-group"><button id="onetrust-pc-btn-handler">${label}</button>
       <button>Reject Non-Necessary</button><button>Accept Cookies</button></div></div></div>`}));
    await page.goto("https://scoped-notice.test/");
    const capture = async () => {
      const geometry = await captureConsentControlGeometry(page, {documentIdentity: identity, timeoutMs: 1500});
      return geometry.candidates.find(c => c.selectorHint === "#onetrust-pc-btn-handler");
    };
    const original = await capture();
    assert.equal(original?.decisionStatus, "confirmed_visible");
    assert.deepEqual(original.settingsEntranceNotice, {version: "onetrust.same_banner_notice.v1",
      bannerSelector: "#onetrust-banner-sdk", noticeSelector: "#onetrust-policy-text", sentence});
    for (const mutation of ["hidden", "other_dialog", "outside_banner", "different_label", "duplicate_button", "undescribed"]) {
      await page.reload();
      await page.evaluate(kind => {
        const notice = document.querySelector<HTMLParagraphElement>("#onetrust-policy-text")!;
        const dialog = notice.closest('[role="alertdialog"]')!;
        if (kind === "hidden") notice.hidden = true;
        if (kind === "other_dialog") {const other = document.createElement("div"); other.role = "dialog"; dialog.append(other); other.append(notice);}
        if (kind === "outside_banner") document.body.prepend(notice);
        if (kind === "different_label") notice.textContent = notice.textContent!.replace("Share My Personal Information", "Share My Data");
        if (kind === "duplicate_button") document.body.append(document.getElementById("onetrust-pc-btn-handler")!.cloneNode(true));
        if (kind === "undescribed") dialog.removeAttribute("aria-describedby");
      }, mutation);
      assert.equal((await capture())?.settingsEntranceNotice, undefined, mutation);
    }
  } finally {await page.close();}
});

test("duplicate switch description IDs in an initially open consent dialog bind to the visible label in each physical row",async()=>{
  const page=await browser!.newPage({viewport:{width:1366,height:900}});
  const url="https://initial-switch.test/", label=(type:string)=>`I want to opt-out of the ${type} of my Personal Data.`;
  const row=(type:string)=>`<div style="display:flex;justify-content:space-between;width:550px;align-items:center;margin:10px"><label class="qc-usp-action-description" id="toggleDescription" style="width:420px"><p>${label(type)}</p></label>
    <div class="qc-cmp2-toggle-switch"><button type="button" role="switch" aria-checked="false" class="qc-cmp2-toggle" aria-labelledby="toggleDescription" style="width:56px;height:28px;overflow:hidden">DESACTIVADOACTIVADO</button></div></div>`;
  try {
    await page.route("**/*",r=>r.request().url()===url ? r.fulfill({contentType:"text/html; charset=utf-8",body:
      `<div id="qc-cmp2-main"><div id="qc-cmp2-usp" role="dialog" aria-modal="true" style="position:fixed;inset:10% 20%;background:white">
      <header>Do Not Process My Personal Information</header><p>Manage how we use cookies and your privacy preferences.</p>
      <ul class="qc-cmp2-consent-list"><li class="qc-cmp2-list-item qc-cmp2-expanded">
      <button class="qc-cmp2-list-item-header" role="listitem" aria-label="Opt-Outs">Personal Data Processing Opt Outs</button>
      ${row("Sharing")}${row("Sale")}${row("Collection, Use, Retention, Sale, and/or Sharing")}
      </li></ul><button>Confirm</button></div></div><script>window.clicks=0;document.addEventListener('click',()=>window.clicks++)</script>`}) : r.abort());
    await page.goto(url);
    const measure=()=>captureConsentControlGeometry(page,{documentIdentity:{source:"cdp_loader_id",token:"switch-loader"},timeoutMs:1300});
    const geometry=await measure();
    const identity = {source:"cdp_loader_id" as const, token:"switch-loader"};
    const scanStartedAtMs = Date.now();
    const text = {url, documentIdentity: identity, capturedAtMs:0, value:await page.locator("body").innerText()};
    const packet = await retainOriginalInitialOptOutSwitches({page, text, scanStartedAtMs, budgetMs:450,
      readBinding: () => ({url, documentIdentity:identity})});
    assert.deepEqual(packet?.rows.map(row => row.scope).sort(), ["sale", "sharing"]);
    assert.equal(await retainOriginalInitialOptOutSwitches({page, text, scanStartedAtMs, budgetMs:450,
      readBinding: () => ({url, documentIdentity:{...identity, token:"different"}})}), undefined);
    const switches=geometry.candidates.filter(c=>c.initialOptOutSwitch);
    assert.deepEqual(switches.map(c=>c.initialOptOutSwitch!.scope).sort(),["sale","sharing"]);
    for (const control of switches) {
      const proof=control.initialOptOutSwitch!;
      assert.equal(geometry.candidates.find(c=>c.candidateId===proof.labelCandidateId)?.label,proof.label);
      assert.equal(control.actionType,"other");assert.equal(control.decisionStatus,"ambiguous");
      assert.equal(proof.binding,"same_visible_row");assert.equal(proof.frameSlot,0);
      assert.doesNotMatch(JSON.stringify(proof),/checked|registered|opted_in/i);
    }
    for (const mode of ["different_row","additional_label","sensitive","covered","contradictory_aria"]) {
      await page.reload(); await page.evaluate(kind=>{
        const first=document.querySelector<HTMLLabelElement>("label.qc-usp-action-description")!;
        const button=first.parentElement!.querySelector("button")!;
        if(kind==="different_row") first.parentElement!.after(first);
        if(kind==="additional_label") first.after(first.cloneNode(true));
        if(kind==="sensitive") first.textContent="I want to opt-out of the sharing of sensitive information.";
        if(kind==="contradictory_aria") button.setAttribute("aria-label","Accept all");
        if(kind==="covered"){const b=button.getBoundingClientRect();const overlay=document.createElement("div");
          overlay.style.cssText=`position:fixed;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;z-index:1000;background:white`;document.body.append(overlay);}
      },mode);
      assert.deepEqual((await measure()).candidates.flatMap(c=>c.initialOptOutSwitch?.scope??[]),["sale"],mode);
    }
    assert.equal(await page.evaluate(()=> (window as unknown as {clicks:number}).clicks),0);
  } finally{await page.close();}
});

test("Jagex notice and shadow banner wording separate scope from action classification", async () => {
  const page = await browser!.newPage({viewport:{width:1366,height:900}});
  const url = "https://notice-and-shadow.test/";
  const instruction = "By clicking the button on the right, you can exercise your privacy rights (such as a right to opt-out of the use of certain cookies or to opt-out of the sharing of your personal information for the purposes of cross-contextual behavioral advertising).";
  try {
    await page.route("**/*", route => route.request().url() === url ? route.fulfill({
      contentType:"text/html", body:`<div id="onetrust-banner-sdk"><div role="dialog" aria-label="Your Privacy"
        style="position:fixed;top:300px;left:20px;width:440px;background:white">
        <div id="onetrust-policy"><div id="onetrust-policy-text">${instruction}</div></div>
        <div id="onetrust-button-group"><button id="onetrust-pc-btn-handler" class="cookie-setting-link"
          aria-label="Your Privacy Rights, Opens the preference center dialog">Your Privacy Rights</button></div>
      </div></div><div id="shadow"></div><script>document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML=
      '<div role="region" aria-label="Consent preferences" style="position:fixed;top:0;left:0;width:100%;background:white">We and our vendors use cookies for targeted ads. <button>Continue with all</button><button>Do not sell/share personal info</button><button>Customize my choices</button></div>';</script>`,
    }) : route.abort());
    await page.goto(url);
    const measure = () => captureConsentControlGeometry(page,{timeoutMs:1200});
    const initial = await measure();
    const settings = initial.candidates.find(row => row.label === "Your Privacy Rights");
    assert.equal(settings?.actionType, "manage_preferences");
    assert.equal(settings?.settingsEntranceNotice?.sentence, instruction);
    assert.equal(initial.candidates.find(row => row.label === "Do not sell/share personal info")?.actionType, "do_not_sell_share");
    await page.evaluate(() => {
      document.querySelector("#onetrust-policy-text")!.textContent = "Use the button to customize your cookie settings.";
      const row = document.querySelector("#shadow")!.shadowRoot!.querySelectorAll("button")[1]!;
      row.textContent = "Learn about do not sell/share personal info";
    });
    const unrelated = await measure();
    assert.ok(!unrelated.candidates.some(row => row.settingsEntranceNotice));
    assert.ok(!unrelated.candidates.some(row => row.actionType === "do_not_sell_share"));
  } finally { await page.close(); }
});

test("a nested native modal button binds only the dialog's visible cookie notice", async () => {
  const page = await browser!.newPage();
  try {
    await page.setContent('<p>We use cookies outside the dialog.</p><dialog><p id="notice">We use cookies for analytics.</p>' +
      '<div>'.repeat(9) + '<button>Accept all</button>' + '</div>'.repeat(9) + '</dialog>');
    await page.locator("dialog").evaluate(dialog => (dialog as HTMLDialogElement).showModal());
    const inspect = async () => (await captureConsentControlGeometry(page)).candidates.find(c => c.label === "Accept all");
    const shown = await inspect();
    assert.equal(shown?.consentContextConfirmed, true);
    assert.equal(shown?.layer, "first_layer");
    await page.locator("#notice").evaluate(notice => { (notice as HTMLElement).hidden = true; });
    assert.equal((await inspect())?.consentContextConfirmed, false);
  } finally { await page.close(); }
});
