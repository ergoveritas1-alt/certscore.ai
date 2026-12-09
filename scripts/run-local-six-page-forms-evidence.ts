import assert from "node:assert/strict";
import { once } from "node:events";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type BrowserContext, type Page, type Response } from "playwright";
import { individualSelectionResources, KLARO_LOOPBACK_CANARY_PATH } from "@certscore/contracts";
import { observeLocalStarterConnections, startLocalStarterTransport } from "./lib/local-starter-security";
import { captureStarterCmpInventory, observeLocalStarterChoice, observeLocalStarterGranularity, readLocalCmpChoice } from "./lib/local-starter-consent";
import {
  runLocalErgoVeritasEmbedUploadObservation,
  runLocalErgoVeritasFormConsentObservation,
  runLocalErgoVeritasFormObservation,
} from "../packages/certscore-scan-core/src/local-ergoveritas-form-observation";

const output = process.argv[2];
if (!output || process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API) {
  throw new Error("Supply an output file and run this synthetic scan on localhost.");
}

const roster = ["homepage", "clean", "dirty", "reject", "runtime-transport", "multilingual-rtl"] as const;
type FixturePage = typeof roster[number];
const scanId = randomUUID();
const suffix = scanId.slice(0, 8);
const host = `forms-${suffix}.fixture.test`;
const embedHost = `embed-${suffix}.fixture.test`;
const issuer = "ErgoVeritas disposable six-page Forms CA";
const windowMs = 1_200;
const base = KLARO_LOOPBACK_CANARY_PATH;
const choiceMarker = "[data-certscore-fixture-decision]";
const optionalResources = ["analytics.json", "dirty-replay.json"];
const documentHeaders = ["content-security-policy", "content-security-policy-report-only", "strict-transport-security",
  "referrer-policy", "x-content-type-options", "x-frame-options", "server", "x-powered-by"];

async function reservePort() {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return address.port;
}

async function transport(response: Response | null, url: string) {
  assert.ok(response);
  assert.equal(response.url(), url);
  assert.equal(response.status(), 200);
  assert.equal(response.request().redirectedFrom(), null);
  const tls = await response.securityDetails();
  const peerAddress = (await response.serverAddr())?.ipAddress;
  assert.ok(tls?.protocol);
  assert.equal(tls?.issuer, issuer);
  assert.equal(peerAddress, "127.0.0.1");
  return { status: response.status(), tls, peerAddress };
}

async function run() {
  assert.ok(output);
  const startedAt = new Date().toISOString();
  const directory = await mkdtemp(join(tmpdir(), "certscore-six-page-forms-"));
  const caKey = join(directory, "ca.key");
  const ca = join(directory, "ca.pem");
  const csr = join(directory, "leaf.csr");
  const leafKey = join(directory, "leaf.key");
  const leaf = join(directory, "leaf.pem");
  const ext = join(directory, "leaf.ext");
  let fixture: ReturnType<typeof spawn> | undefined;
  let browser: Browser | undefined;
  let starterTransport: Awaited<ReturnType<typeof startLocalStarterTransport>> | undefined;
  try {
    const ssl = (...args: string[]) => execFileSync("openssl", args, { stdio: "pipe" });
    ssl("req", "-new", "-x509", "-nodes", "-newkey", "rsa:2048", "-days", "1", "-subj", `/CN=${issuer}`,
      "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0", "-addext", "keyUsage=critical,keyCertSign,cRLSign",
      "-addext", `nameConstraints=critical,permitted;DNS:${host},permitted;DNS:${embedHost}`, "-keyout", caKey, "-out", ca);
    ssl("req", "-new", "-nodes", "-newkey", "rsa:2048", "-subj", `/CN=${host}`, "-keyout", leafKey, "-out", csr);
    await writeFile(ext, `basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:${host},DNS:${embedHost}\n`);
    ssl("x509", "-req", "-in", csr, "-CA", ca, "-CAkey", caKey, "-CAcreateserial", "-days", "1", "-extfile", ext, "-out", leaf);
    for (const fixtureHost of [host, embedHost]) ssl("verify", "-verify_hostname", fixtureHost, "-CAfile", ca, leaf);
    const certificate = new X509Certificate(await readFile(leaf));
    const pin = createHash("sha256").update(certificate.publicKey.export({type: "spki", format: "der"})).digest("base64");
    const upstreamPort = await reservePort();
    starterTransport = await startLocalStarterTransport(host, upstreamPort);
    const { origin, port } = starterTransport;
    const embedOrigin = `https://${embedHost}:${port}`;
    const fixturePath = fileURLToPath(new URL("../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-klaro-v1/serve.mjs", import.meta.url));
    fixture = spawn(process.execPath, [fixturePath, String(port), "--evidence-fixtures", "--embed-upload-fixtures",
      "--form-consent-fixtures", "--cmp-details", "--dirty-live", "--site-privacy-notice", "--starter-security", "--starter-cmp-evidence", "--starter-cmp-granularity"], {
      env: { ...process.env, ERGOVERITAS_FIXTURE_TLS_KEY: leafKey, ERGOVERITAS_FIXTURE_TLS_CERT: leaf,
        ERGOVERITAS_STARTER_UPSTREAM_PORT: String(upstreamPort) },
      stdio: ["ignore", "pipe", "inherit", "ipc"],
    });
    const startupSignal = AbortSignal.timeout(5_000);
    const [[chunk], [runtime]] = await Promise.all([
      once(fixture.stdout!, "data", { signal: startupSignal }),
      once(fixture, "message", { signal: startupSignal }),
    ]);
    assert.match(String(chunk), /Klaro canary/);
    assert.equal(runtime.type, "starter-runtime");
    assert.match(runtime.node, /^\d+\.\d+\.\d+$/);
    assert.match(runtime.openssl, /^\d+\.\d+\.\d+[a-z+.-]*$/);

    browser = await chromium.launch({ args: ["--no-proxy-server", "--disable-background-networking",
      `--host-resolver-rules=MAP ${host} 127.0.0.1, MAP ${embedHost} 127.0.0.1, MAP * ~NOTFOUND`,
      `--ignore-certificate-errors-spki-list=${pin}`] });
    const selectedBrowser = browser;
    const urlFor = (name: FixturePage) => name === "homepage" ? `${origin}/` : `${origin}${base}${name}.html`;
    const approvedDocuments = new Set(roster.map(urlFor));
    const policyUrl = origin + base + "privacy-policy.html";
    const communityUrl = embedOrigin + base + "local-community.html";
    const starterAssets = ["client.js", "style.css", "frame.html"].map(
      resource => embedOrigin + "/fixture/starter-security/" + resource);
    const selectionAssets = new Set(Object.keys(individualSelectionResources).map(resource => origin + base + resource));
    const allowedGets = new Set([...approvedDocuments, policyUrl, communityUrl, ...[
      "journey.js", "klaro-0.7.21.js", "analytics.json", "dirty-fixture-v2.js", "dirty-replay.json",
      "local-csp-marker.svg", "local-form-consent.js", "local-evidence-interactions.js",
    ].map(path => origin + base + path), embedOrigin + base + "local-media-preview.html"]);

    async function inContext<T>(observe: (context: BrowserContext) => Promise<T>) {
      const context = await selectedBrowser.newContext({ ignoreHTTPSErrors: false, serviceWorkers: "block" });
      try { return await observe(context); }
      finally { await context.close(); }
    }

    async function fixturePage(context: BrowserContext, name: FixturePage) {
      const page = await context.newPage();
      page.setDefaultTimeout(5_000);
      await page.route("**/*", route => {
        const request = route.request();
        const target = request.url();
        const allowed = allowedGets.has(target) || (name === "homepage" && (starterAssets.includes(target) || selectionAssets.has(target)));
        return !request.redirectedFrom() && request.method() === "GET" && allowed
          ? route.continue() : route.abort();
      });
      return page;
    }

    async function starterChoice(action: "accept" | "reject") {
      return inContext(async context => {
        const page = await fixturePage(context,"homepage");
        const url = urlFor("homepage");
        await transport(await page.goto(url),url);
        await page.locator(`${choiceMarker}[data-certscore-fixture-decision="undecided"]`).waitFor({ state: "attached" });
        return observeLocalStarterChoice(page,action);
      });
    }

    async function starterGranularity() {
      return inContext(async context => {
        const page = await fixturePage(context,"homepage");
        const url = urlFor("homepage");
        await transport(await page.goto(url),url);
        await page.locator(`${choiceMarker}[data-certscore-fixture-decision="undecided"]`).waitFor({ state: "attached" });
        return observeLocalStarterGranularity(page);
      });
    }

    async function pageEvidence(context: BrowserContext, name: FixturePage) {
      const page = await fixturePage(context,name);
      const responses: { resource: string; path: string; status: number }[] = [];
      const resourceResponses = new Map<string, Response>();
      page.on("response", response => {
        const path = new URL(response.url()).pathname;
        responses.push({ resource: path.split("/").at(-1)!, path, status: response.status() });
        if (name === "homepage" && starterAssets.includes(response.url())) resourceResponses.set(response.url(), response);
      });
      const visit = async (url: string) => {
        const response = await page.goto(url);
        const document = await transport(response, url);
        return { response: response!, document: { url, status: document.status, peerAddress: document.peerAddress }, tls: document.tls };
      };
      const readback = (target: Page) => target.locator(choiceMarker).getAttribute("data-certscore-fixture-decision");
      const url = urlFor(name);
      const { document: pageDocument, response: mainResponse, tls } = await visit(url);
      const footer = page.getByRole("contentinfo", { name: "Site information" });
      const siteNoticeLink = footer.getByRole("link", { name: "Site privacy policy", exact: true });
      const communityLink = footer.getByRole("link", { name: "ErgoVeritas Community profile", exact: true });
      assert.equal(new URL((await siteNoticeLink.getAttribute("href"))!, url).href, policyUrl);
      assert.equal(await communityLink.getAttribute("href"), communityUrl);
      const reject = page.getByRole("button", { name: "Reject all", exact: true });
      await reject.waitFor();
      assert.equal(await readback(page), "undecided");
      await delay(windowMs);
      const preChoice = {
        decision: await readback(page),
        rejectVisible: await reject.isVisible(),
        acceptVisible: await page.locator("#klaro .cm-btn-success").first().isVisible(),
        cookies: (await context.cookies(url)).map(({name, secure, httpOnly, sameSite, expires}) =>
          ({ name, secure, httpOnly, sameSite, expires })),
        requests: responses.slice(),
        analyticsStorage: await page.evaluate(() => localStorage.getItem("optional-analytics") !== null),
      };
      assert.equal(preChoice.decision, "undecided");
      let policy = null;
      let starterSecurity;
      const cmpInventory = name === "homepage" ? await captureStarterCmpInventory(page) : undefined;
      if (name === "homepage") {
        const captureStarted = performance.now();
        const headers = await mainResponse.allHeaders();
        const retained = Object.fromEntries(documentHeaders.map(header => [header, headers[header] ?? null]));
        assert.equal(retained["strict-transport-security"],"max-age=31536000");
        assert.equal(await page.locator("body").getAttribute("data-starter-external-script"),"loaded");
        assert.equal(await page.locator("#starter-resource-proof").evaluate(element => getComputedStyle(element).color),"rgb(12, 90, 40)");
        await page.frameLocator('iframe[title="Synthetic starter resource"]').getByText("Starter frame loaded.").waitFor();
        const externalResources = await Promise.all(starterAssets.map(async resource => {
          const response = resourceResponses.get(resource);
          const proof = await transport(response ?? null, resource);
          return { url: resource, kind: response!.request().resourceType(), ...proof };
        }));
        assert.deepEqual(externalResources.map(resource => resource.kind),["script","stylesheet","document"]);
        const blockedImage = !responses.some(row => row.resource==="local-csp-marker.svg") &&
          await page.getByRole("img",{name:"Blocked CSP control"}).evaluate((element: HTMLImageElement) => element.naturalWidth === 0);
        assert.ok(blockedImage);
        const anonymousCookie = preChoice.cookies.find(cookie => cookie.name === "ergo_starter_session");
        assert.ok(anonymousCookie?.secure && anonymousCookie?.httpOnly && anonymousCookie.sameSite === "Lax");
        const visibleToScript = await page.evaluate(() => document.cookie.includes("ergo_starter_session="));
        assert.equal(visibleToScript,false);
        starterSecurity = {
          checkedUrl: url, tls, headers: retained, externalResources, blockedImage,
          anonymousSession: { ...anonymousCookie, visibleToScript }, browserCaptureMs: Math.round(performance.now() - captureStarted),
        };
        const link = page.locator("[data-fixture-cmp-disclosure]").getByRole("link", { name: "Privacy policy", exact: true });
        assert.equal(new URL((await link.getAttribute("href"))!, url).href, policyUrl);
        const [response] = await Promise.all([
          page.waitForResponse(candidate => candidate.url() === policyUrl && candidate.request().isNavigationRequest()),
          link.click(),
        ]);
        const policyTransport = await transport(response, policyUrl);
        const content = page.locator("main");
        const text = (await content.innerText()).trim();
        assert.match(text, /synthetic test site/);
        const headings = await content.getByRole("heading", { level: 2 }).allTextContents();
        assert.deepEqual(headings, [
          "Controller and privacy contact", "What we use and why", "Who receives information",
          "Community profile", "Required and optional information", "Your rights and choices",
        ]);
        for (const phrase of ["ErgoVeritas Demo Services", "10115 Berlin", "30 days", "Article 6(1)(b)",
          "Article 6(1)(a)", "Article 6(1)(f)", "ErgoVeritas Synthetic Media", "portable copy",
          "withdraw consent at any time", "supervisory authority", "Without an address we cannot send a reply"]) {
          assert.ok(text.includes(phrase), phrase);
        }
        for (const expectedGap of [/FullStory|Clarity|session replay/i, /data protection officer/i,
          /standard contractual clauses/i, /automated decision.making|profiling/i]) {
          assert.doesNotMatch(text, expectedGap);
        }
        assert.equal((await context.cookies(url)).some(cookie => cookie.name === "certscore_klaro_fixture"), false);
        const profileLink = content.getByRole("link", { name: "ErgoVeritas Community profile", exact: true });
        assert.equal(await profileLink.getAttribute("href"), communityUrl);
        const [profile] = await Promise.all([
          page.waitForResponse(candidate => candidate.url() === communityUrl && candidate.request().isNavigationRequest()),
          profileLink.click(),
        ]);
        const profileTransport = await transport(profile, communityUrl);
        assert.equal(await page.getByRole("heading", { level: 1 }).innerText(), "ErgoVeritas Community profile");
        policy = { url: policyUrl, text, headings, ...policyTransport, reachedBeforeChoice: true,
          community: { url: communityUrl, ...profileTransport } };
        await visit(url);
      }
      const rejectPage = name === "reject" ? "clean" : "reject";
      const rejectUrl = urlFor(rejectPage);
      const source = page.locator('nav[aria-label="Canary pages"] a').filter({hasText: rejectPage === "clean" ? "A Clean" : "Page B"});
      assert.equal(new URL((await source.getAttribute("href"))!, url).href, rejectUrl);
      const [rejectDocument] = await Promise.all([
        page.waitForResponse(response => response.url() === rejectUrl && response.request().isNavigationRequest()),
        source.click(),
      ]);
      await transport(rejectDocument, rejectUrl);
      const rejectActionStartedAt = new Date().toISOString();
      await reject.click();
      await page.locator(`${choiceMarker}[data-certscore-fixture-decision="denied"]`).waitFor({state:"attached"});
      const choiceOnRejectPage = await readLocalCmpChoice(page);
      assert.equal(choiceOnRejectPage.cookie?.analytics,false);
      const rejectVerifiedAt = new Date().toISOString();
      const index = responses.length;
      await visit(url);
      await page.locator(`${choiceMarker}[data-certscore-fixture-decision="denied"]`).waitFor({state:"attached"});
      await delay(windowMs);
      const choiceOnReturn = await readLocalCmpChoice(page);
      assert.equal(choiceOnReturn.cookie?.analytics,false);
      const crossPageReject = {
        rejectUrl, verified: choiceOnReturn.decision === "denied",
        choiceEvidence: { actionStartedAt: rejectActionStartedAt, verifiedAt: rejectVerifiedAt,
          onRejectPage: choiceOnRejectPage, onReturn: choiceOnReturn },
        promptVisible: await reject.isVisible(), windowMs,
        requests: responses.slice(index).filter(response => optionalResources.includes(response.resource)),
        analyticsStorage: await page.evaluate(() => localStorage.getItem("optional-analytics") !== null),
      };
      assert.equal(crossPageReject.promptVisible, false);
      return { document: pageDocument, preChoice, crossPageReject, policy, siteNoticeUrl: policyUrl,
        communityUrl, starterSecurity, cmpInventory };
    }

    async function capturePage(name: FixturePage) {
      const id = randomUUID();
      const url = urlFor(name);
      const passive = await inContext(context => pageEvidence(context, name));
      if (name !== "clean" && name !== "dirty") return { id, url, name, ...passive };
      const variant = name;
      const observe = <T>(journey: (input: {
        context: BrowserContext; origin: string; issuer: string; variant: "clean" | "dirty"; signal: AbortSignal;
      }) => Promise<T>) => inContext(context => journey({ context, origin, issuer, variant, signal: AbortSignal.timeout(21_000) }));
      const contact = await observe(runLocalErgoVeritasFormObservation);
      const mediaAndUpload = await observe(runLocalErgoVeritasEmbedUploadObservation);
      const formConsent = await observe(runLocalErgoVeritasFormConsentObservation);
      assert.ok([contact, mediaAndUpload, formConsent].every(result => result.documentUrl === url));
      assert.ok("upload" in mediaAndUpload);
      const uploadStatuses = mediaAndUpload.upload!.attempts.map(result => result.httpStatus);
      assert.deepEqual(uploadStatuses, variant === "clean" ? [200, 422, 415, 413] : [200, 200, 200, 200]);
      assert.equal(contact.validation.rejectedByBrowser, variant === "clean");
      assert.equal(contact.notice.status, variant === "clean" ? "verified" : "not_observed");
      assert.equal(contact.submission.status, 200);
      assert.equal(formConsent.records.saved.state, variant === "clean" ? "pending" : "selected");
      assert.equal(formConsent.records.withdrawn?.state ?? null, variant === "clean" ? "withdrawn" : null);
      return { id, url, name, ...passive, forms: { contact, mediaAndUpload, formConsent } };
    }
    async function captureRoster() {
      const pages = [];
      for (let index = 0; index < roster.length; index += 2) {
        pages.push(...await Promise.all(roster.slice(index,index + 2).map(capturePage)));
        console.log(`Captured ${pages.length}/${roster.length} pages in ${scanId}`);
      }
      return pages;
    }
    const rootCertificate = await readFile(ca);
    const runStarted = performance.now();
    const captureTimes = { rosterMs: 0, starterConnectionMs: 0 };
    const [pages, connections, starterChoices, individualSelection] = await Promise.all([
      captureRoster().then(pages => { captureTimes.rosterMs = Math.round(performance.now() - runStarted); return pages; }),
      observeLocalStarterConnections(selectedBrowser, starterTransport, rootCertificate).then(value => {
        captureTimes.starterConnectionMs = Math.round(performance.now() - runStarted);
        return value;
      }),
      Promise.all((["accept","reject"] as const).map(starterChoice)),
      starterGranularity(),
    ]);
    assert.equal(pages.length, 6);
    assert.deepEqual(pages.filter(page => page.cmpInventory).map(page => page.name), ["homepage"]);
    const inventory = pages.find(page => page.name === "homepage")?.cmpInventory;
    assert.ok(inventory);
    const declaredCookieNames = new Set(inventory.cookies.map(row => row.name));
    const declaredServices = new Set(inventory.services.flatMap(row => row.endpoints));
    const inventoryComparison = pages.map(page => {
      const beforeChoiceCookies = page.preChoice.cookies.map(row => row.name).sort();
      const crossPageReturnCookies = page.crossPageReject.choiceEvidence.onReturn.cookieNames;
      const starterChoiceCookies = page.name === "homepage"
        ? starterChoices.map(choice => ({ action: choice.action, names: choice.readback.cookieNames }))
        : [];
      const observedCookies = [...new Set([...beforeChoiceCookies, ...crossPageReturnCookies,
        ...starterChoiceCookies.flatMap(choice => choice.names)])].sort();
      const selectionRequests = page.name === "homepage" ? individualSelection.steps.flatMap(step => step.requests) : [];
      const observedServices = [...new Set([
        ...[...page.preChoice.requests, ...page.crossPageReject.requests]
          .filter(row => optionalResources.includes(row.resource)).map(row => row.resource),
        ...selectionRequests.map(row => row.resource),
      ])].sort();
      return {
        page: page.name, url: page.url, observedCookies, observedServices,
        cookieSnapshots: { beforeChoice: beforeChoiceCookies, crossPageReturn: crossPageReturnCookies, starterChoices: starterChoiceCookies },
        unmatchedCookies: observedCookies.filter(name => !declaredCookieNames.has(name)),
        unmatchedServices: observedServices.filter(name => !declaredServices.has(name)),
      };
    });
    const dirty = inventoryComparison.find(page => page.page === "dirty");
    assert.deepEqual(dirty?.unmatchedCookies, ["_clck","_pin_unauth","_ttp","fs_uid"]);
    assert.deepEqual(dirty?.unmatchedServices, ["dirty-replay.json"]);
    assert.deepEqual(pages.filter(page => page.starterSecurity).map(page => page.name),["homepage"]);
    assert.equal(pages.filter(page => "forms" in page).length, 2);
    assert.ok(pages.every(page => page.crossPageReject.verified));
    await writeFile(output, JSON.stringify({
      scanId, startedAt, completedAt: new Date().toISOString(), origin, browser: selectedBrowser.version(),
      scope: "One standalone Chromium fixture scan. Exact HTTPS loopback roster. Forms use generated dummy data and report-only evidence. The disposable certificate was verified for the two fixture hostnames before Chromium used its leaf key pin.",
      windowMs, pages,
      cmpScope: { inventoryPage: urlFor("homepage"), starterChoices, individualSelection, inventoryComparison },
      securityScope: { pagesChecked: 1, url: urlFor("homepage"), addedLambdaLanes: 0, runtime, connections,
        timing: { ...captureTimes, connectionWorkOverhangMs: Math.max(0,captureTimes.starterConnectionMs-captureTimes.rosterMs) } },
    }, null, 2) + "\n");
  } finally {
    await browser?.close();
    await starterTransport?.close();
    if (fixture && fixture.exitCode === null) {
      const exited = once(fixture, "exit");
      fixture.kill();
      await exited;
    }
    await rm(directory, { recursive: true, force: true });
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
