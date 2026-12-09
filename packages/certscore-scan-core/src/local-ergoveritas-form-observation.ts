import type { BrowserContext, Request, Response } from "playwright";
import { setTimeout as delay } from "node:timers/promises";
import { KLARO_LOOPBACK_CANARY_PATH } from "@certscore/contracts";
import { capturePostAcceptFormInventory } from "./post-accept-form-inventory.js";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { localKlaroFixtureOrigin } from "./public-network-guard.js";

const fixtureEmail = "visitor@example.test";
const assets = ["journey.js", "klaro-0.7.21.js", "analytics.json"];
const marketingFields = ["product-updates", "event-updates"];

type Variant = "clean" | "dirty";

function retainedSubmission(request: Request, variant: Variant) {
  const body = request.postData();
  if (request.headers()["content-type"] !== "application/x-www-form-urlencoded" || !body || body.length > 512) return;
  const fields = new URLSearchParams(body);
  const keys = [...fields.keys()];
  if (new Set(keys).size !== keys.length || keys.some(key => !["email", "note", ...marketingFields].includes(key))) return;
  if (fields.get("email") !== (variant === "clean" ? fixtureEmail : "") || fields.get("note") !== "") return;
  const selectedMarketing = marketingFields.filter(name => fields.has(name));
  if (variant === "clean" ? selectedMarketing.length !== 0
    : selectedMarketing.length !== 1 || fields.get("product-updates") !== "yes") return;
  return { submittedFieldNames: keys, selectedMarketing };
}

async function requireTrustedFixture(response: Response, expected: string, issuer: string, allowedStatuses: number[] = [200]) {
  const tls = await response.securityDetails();
  const peer = await response.serverAddr();
  if (response.url() !== expected || !allowedStatuses.includes(response.status()) || !tls?.protocol ||
      tls.issuer !== issuer || !peer || (peer.ipAddress !== "127.0.0.1" && peer.ipAddress !== "::1")) {
    throw new Error("The fixture response was not confirmed on the expected local TLS endpoint");
  }
  return { protocol: tls.protocol, issuer: tls.issuer, peerAddress: peer.ipAddress };
}

/** Explicitly invoked fixture-only journey. The caller owns the browser context. */
export async function runLocalErgoVeritasFormObservation(input: {
  context: BrowserContext;
  origin: string;
  issuer?: string;
  loopbackHttp?: true;
  variant: Variant;
  signal: AbortSignal;
}) {
  const { context, origin, issuer, variant } = input;
  const httpFixture = input.loopbackHttp === true && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin);
  const tlsFixture = !input.loopbackHttp && typeof issuer === "string" &&
    (/^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(origin) ||
      origin.startsWith("https:") && origin === localKlaroFixtureOrigin());
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !(httpFixture || tlsFixture) ||
      new URL(origin).origin !== origin || !["clean", "dirty"].includes(variant)) {
    throw new Error("The Forms journey requires an exact local ErgoVeritas fixture origin");
  }
  const verifyResponse = async (response: Response, expected: string) => {
    if (!httpFixture) return requireTrustedFixture(response, expected, issuer!);
    const peer = await response.serverAddr();
    if (response.url() !== expected || response.status() !== 200 || peer?.ipAddress !== "127.0.0.1" ||
        response.request().redirectedFrom() || response.request().redirectedTo()) {
      throw new Error("The fixture response did not match its exact loopback HTTP route");
    }
    return { protocol: "HTTP", issuer: null, peerAddress: peer.ipAddress };
  };
  const startedAt = Date.now();
  const deadline = startedAt + 20_000;
  const signal = AbortSignal.any([input.signal, AbortSignal.timeout(deadline - startedAt)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  const documentUrl = root + variant + ".html";
  const actionUrl = root + "local-form-" + variant;
  const noticeUrl = root + "local-form-privacy.html";
  const allowedAssets = new Set(assets.map(asset => root + asset));
  const page = await bounded(() => context.newPage(), late => late.close());
  let allowedPost: Request | undefined;
  let submitted: ReturnType<typeof retainedSubmission>;
  let postArmed = false;
  let unexpectedPost = false;
  let formVisits = 0;
  let noticeArmed = false;
  let noticeRequest: Request | undefined;
  try {
    await bounded(() => page.route("**/*", route => {
      const request = route.request();
      if (signal.aborted || request.redirectedFrom()) return route.abort();
      if (request.method() === "GET" && allowedAssets.has(request.url())) return route.continue();
      if (request.frame() === page.mainFrame() && request.isNavigationRequest()) {
        if (request.method() === "GET" && request.url() === documentUrl && formVisits < (noticeRequest ? 2 : 1)) {
          formVisits += 1;
          return route.continue();
        }
        if (request.method() === "GET" && request.url() === noticeUrl && noticeArmed && !noticeRequest) {
          noticeRequest = request;
          return route.continue();
        }
        if (request.method() === "POST" && request.url() === actionUrl && postArmed && !allowedPost) {
          submitted = retainedSubmission(request, variant);
          if (submitted) {
            allowedPost = request;
            return route.continue();
          }
        }
      }
      if (request.method() === "POST") unexpectedPost = true;
      return route.abort();
    }));
    const openForm = async () => {
      const document = await bounded(() => page.goto(documentUrl, { waitUntil: "domcontentloaded", timeout: timeout() }));
      if (!document) throw new Error("Missing fixture document response");
      await bounded(() => verifyResponse(document, documentUrl));
      const decision = page.locator("[data-certscore-fixture-decision]");
      if (await bounded(() => decision.getAttribute("data-certscore-fixture-decision")) !== "denied") {
        await bounded(() => page.getByRole("button", { name: "Reject all", exact: true }).click({ timeout: timeout() }));
      }
    };
    await openForm();
    const inventory = await bounded(() => capturePostAcceptFormInventory(page, startedAt, ["#klaro"], deadline));
    const form = page.locator(`form[name="synthetic-contact-${variant}"]`);
    const observedForm = inventory.forms.find(entry => entry.title === `Synthetic contact form, ${variant === "clean" ? "clean control" : "dirty case"}`);
    if (!observedForm?.title || inventory.coverage.status !== "complete") throw new Error("The fixture form inventory is incomplete");
    const formTitle = observedForm.title;
    const disclosures = observedForm.privacyDisclosure?.excerpts ?? [];
    const noticeLink = form.getByRole("link", { name: /privacy|data protection/i });
    let notice:
      | { status: "not_observed"; formRef: string; formTitle: string; formNoticeLinks: 0 }
      | { status: "verified"; formRef: string; formTitle: string; url: string; httpStatus: number;
          linkLabel: string; noticeHeading: string; matchedFieldLabels: string[]; scope: "exact_synthetic_form";
          passage: string; protocol: string; redirects: 0 };
    if (variant === "clean") {
      const retained = disclosures.find(row => row.association === "inside_form")?.links.find(link => link.url === noticeUrl);
      if (!retained || await bounded(() => noticeLink.count()) !== 1) throw new Error("The exact in-form notice link was not retained");
      const href = await bounded(() => noticeLink.evaluate(node => (node as HTMLAnchorElement).href));
      if (href !== noticeUrl) throw new Error("The in-form notice link changed");
      noticeArmed = true;
      const [response] = await bounded(() => Promise.all([
        page.waitForResponse(candidate => candidate.request() === noticeRequest, { timeout: timeout() }),
        noticeLink.click({ timeout: timeout() }),
      ]));
      const tls = await bounded(() => verifyResponse(response, noticeUrl));
      await bounded(() => page.waitForURL(noticeUrl, { timeout: timeout() }));
      const heading = page.getByRole("heading", { name: formTitle, exact: true });
      const section = page.locator("main section").filter({ has: heading });
      const passage = (await bounded(() => section.innerText({ timeout: timeout() }))).replace(/\s+/g, " ").trim();
      const matchedFieldLabels = observedForm.fields.flatMap(field => {
        const label = field.label?.replace(/\s*(?:\*|\(optional\))$/, "").trim();
        return label && passage.toLowerCase().includes(label.toLowerCase()) ? [label] : [];
      });
      if (matchedFieldLabels.length !== observedForm.fields.length || !matchedFieldLabels.length || passage.length > 1200 ||
          !await bounded(() => heading.isVisible()) || response.request().redirectedTo()) {
        throw new Error("The notice did not identify the captured form and all sampled fields");
      }
      notice = { status: "verified", formRef: observedForm.formRef, formTitle, url: response.url(), httpStatus: response.status(),
        linkLabel: retained.label, noticeHeading: formTitle, matchedFieldLabels, scope: "exact_synthetic_form",
        passage, protocol: tls.protocol, redirects: 0 };
      await openForm();
    } else {
      if (disclosures.length || await bounded(() => noticeLink.count())) throw new Error("The dirty form unexpectedly contained a notice");
      notice = { status: "not_observed", formRef: observedForm.formRef, formTitle, formNoticeLinks: 0 };
    }
    const action = await bounded(() => form.evaluate((node: HTMLFormElement) => ({ url: node.action, method: node.method })));
    if (action.url !== actionUrl || action.method !== "post" || page.url() !== documentUrl) {
      throw new Error("Fixture form action changed");
    }
    const placement = await bounded(() => form.evaluate((node: HTMLFormElement) => {
      const submit = node.querySelector('button[type="submit"]');
      const notice = node.querySelector('a[href$="/local-form-privacy.html"]');
      return {
        noticeVisible: Boolean(notice?.getClientRects().length),
        noticeImmediatelyBeforeSubmit: Boolean(notice && submit?.previousElementSibling?.contains(notice)),
      };
    }));
    const email = form.locator('input[name="email"]');
    const primary = form.locator('input[name="product-updates"]');
    const secondary = form.locator('input[name="event-updates"]');
    const secondaryPresent = await bounded(() => secondary.count()) === 1;
    const readMarketing = async () => ({
      product: await bounded(() => primary.isChecked({ timeout: timeout() })),
      event: secondaryPresent ? await bounded(() => secondary.isChecked({ timeout: timeout() })) : null,
    });
    const initial = await readMarketing();
    await bounded(() => primary.setChecked(!initial.product, { timeout: timeout() }));
    const toggled = await readMarketing();
    await bounded(() => primary.setChecked(initial.product, { timeout: timeout() }));
    let secondaryToggled: Awaited<ReturnType<typeof readMarketing>> | null = null;
    if (initial.event !== null) {
      const original = initial.event;
      await bounded(() => secondary.setChecked(!original, { timeout: timeout() }));
      secondaryToggled = await readMarketing();
      await bounded(() => secondary.setChecked(original, { timeout: timeout() }));
    }
    const restored = await readMarketing();
    const before = await bounded(() => form.evaluate((node: HTMLFormElement) => {
      const field = node.querySelector<HTMLInputElement>('input[name="email"]')!;
      node.addEventListener("invalid", () => { node.dataset.fixtureValidationObserved = "true"; }, { capture: true });
      return { validationEnabled: !node.noValidate, emailMissing: field.validity.valueMissing, emailValid: field.validity.valid };
    }));
    if (!before.emailMissing || before.emailValid) throw new Error("Expected an empty required email in the fixture");
    const button = form.getByRole("button", { name: "Send synthetic request", exact: true });
    let rejectedByBrowser = false;
    let validationMessage: string | null = null;
    if (variant === "clean") {
      await bounded(() => button.click({ timeout: timeout() }));
      rejectedByBrowser = await bounded(() => form.getAttribute("data-fixture-validation-observed")) === "true";
      validationMessage = await bounded(() => email.evaluate((node: HTMLInputElement) => node.validationMessage.slice(0, 160)));
      if (!rejectedByBrowser || !validationMessage || unexpectedPost) throw new Error("Clean fixture did not block invalid submission");
      await bounded(() => email.fill(fixtureEmail, { timeout: timeout() }));
    }
    const browserValidityAtSubmit = await bounded(() => email.evaluate((node: HTMLInputElement) => node.validity.valid));
    postArmed = true;
    const [response] = await bounded(() => Promise.all([
      page.waitForResponse(candidate => candidate.request() === allowedPost, { timeout: timeout() }),
      button.click({ timeout: timeout() }),
    ]));
    if (!allowedPost || !submitted || unexpectedPost || response.request().redirectedFrom() || response.request().redirectedTo()) {
      throw new Error("Unexpected form submission request");
    }
    const tls = await bounded(() => verifyResponse(response, actionUrl));
    await bounded(() => page.waitForURL(actionUrl, { timeout: timeout() }));
    const secureContext = await bounded(() => page.evaluate(() => window.isSecureContext));
    if (!httpFixture && !secureContext) throw new Error("The fixture sink did not stay in a secure browser context");
    return {
      version: "local_ergoveritas_form_observation.v1" as const,
      documentUrl, variant, inventory, notice, placement,
      validation: { ...before, rejectedByBrowser, validationMessage, browserValidityAtSubmit },
      marketing: { initial, toggled, secondaryToggled, restored },
      submission: { ...submitted, url: response.url(), method: "POST", status: response.status(),
        redirects: 0, secureContext, ...tls },
    };
  } finally {
    await page.close().catch(() => {});
  }
}

/** Observe the named localhost fixtures with generated in-memory files only. */
export async function runLocalErgoVeritasEmbedUploadObservation(input: {
  context: BrowserContext;
  origin: string;
  issuer: string;
  variant: Variant;
  signal: AbortSignal;
  embedOnly?: boolean;
}) {
  const { context, origin, issuer, variant } = input;
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(origin) ||
      new URL(origin).origin !== origin || !["clean", "dirty"].includes(variant)) {
    throw new Error("The embed and upload journey requires the exact local fixture origin");
  }
  const startedAt = Date.now();
  const deadline = startedAt + 20_000;
  const signal = AbortSignal.any([input.signal, AbortSignal.timeout(deadline - startedAt)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  const documentUrl = root + variant + ".html";
  const uploadUrl = root + "local-upload-" + variant;
  const embedUrl = origin.replace("https://forms-", "https://embed-") + KLARO_LOOPBACK_CANARY_PATH + "local-media-preview.html";
  const allowedAssets = new Set([...assets, "local-evidence-interactions.js"].map(asset => root + asset));
  const page = await bounded(() => context.newPage(), late => late.close());
  type EmbedStage = "before_options" | "after_options" | "after_load";
  let embedStage: EmbedStage = "before_options";
  const embedRequests: { request: Request; stage: EmbedStage }[] = [];
  const quietWindowMs = 500;
  let uploadArmed = false;
  let submitted: Request | undefined;
  let documentRequested = false;
  try {
    await bounded(() => page.route("**/*", route => {
      const request = route.request();
      if (signal.aborted || request.redirectedFrom()) return route.abort();
      if (request.method() === "GET") {
        if (allowedAssets.has(request.url()) || request.url() === embedUrl) return route.continue();
        if (!documentRequested && request.url() === documentUrl && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
          documentRequested = true;
          return route.continue();
        }
      }
      if (uploadArmed && !submitted && request.url() === uploadUrl && request.method() === "POST" &&
          request.frame() === page.mainFrame() && request.headers()["content-type"]?.startsWith("multipart/form-data; boundary=") &&
          (request.postDataBuffer()?.length ?? 0) > 0 && (request.postDataBuffer()?.length ?? 0) <= 4096) {
        submitted = request;
        return route.continue();
      }
      return route.abort();
    }));
    page.on("request", request => {
      if (request.url() === embedUrl && request.method() === "GET") embedRequests.push({ request, stage: embedStage });
    });
    const document = await bounded(() => page.goto(documentUrl, { waitUntil: "load", timeout: timeout() }));
    if (!document) throw new Error("The fixture document did not load");
    await bounded(() => requireTrustedFixture(document, documentUrl, issuer));
    const decision = page.locator("[data-certscore-fixture-decision]");
    if (await bounded(() => decision.getAttribute("data-certscore-fixture-decision")) !== "denied") {
      await bounded(() => page.getByRole("button", { name: "Reject all", exact: true }).click({ timeout: timeout() }));
    }
    const inventory = input.embedOnly ? undefined
      : await bounded(() => capturePostAcceptFormInventory(page, startedAt, ["#klaro"], deadline));
    const uploadForm = inventory?.forms.find(entry => entry.title === `Synthetic upload, ${variant}`);
    if (inventory && (!uploadForm || inventory.coverage.status !== "complete")) {
      throw new Error("Missing complete upload form inventory");
    }
    await bounded(() => delay(quietWindowMs, undefined, { signal }));
    const early = embedRequests.length;
    embedStage = "after_options";
    await bounded(() => page.getByRole("button", { name: "Show media options", exact: true }).click({ timeout: timeout() }));
    const notice = page.locator("#local-embed-notice");
    const noticeText = (await bounded(() => notice.innerText({ timeout: timeout() }))).trim().slice(0, 400);
    const noticeVisible = await bounded(() => notice.isVisible());
    await bounded(() => delay(quietWindowMs, undefined, { signal }));
    const beforeLoad = embedRequests.length;
    embedStage = "after_load";
    const load = page.getByRole("button", { name: "Load media preview", exact: true });
    await bounded(() => load.click({ timeout: timeout() }));
    const frameSelector = 'iframe[title="Synthetic media preview"]';
    const frame = page.frameLocator(frameSelector);
    await bounded(() => frame.getByText("Inert media preview").waitFor({ timeout: timeout() }));
    const frameSrc = await bounded(() => page.locator(frameSelector).getAttribute("src"));
    const frameTitle = await bounded(() => frame.locator("title").textContent({ timeout: timeout() }));
    const provider = await bounded(() => frame.locator('meta[name="fixture-provider"]').getAttribute("content", { timeout: timeout() }));
    if (frameSrc !== embedUrl || frameTitle !== "Synthetic media preview" || provider !== "ErgoVeritas Synthetic Media") {
      throw new Error("Expected the exact synthetic media frame and service title");
    }
    const embedResponses = await bounded(() => Promise.all(embedRequests.map(async ({ request, stage }) => {
      const response = await request.response();
      if (!response) throw new Error("Missing embed response");
      const transport = await requireTrustedFixture(response, embedUrl, issuer);
      return { stage, url: response.url(), httpStatus: response.status(), ...transport };
    })));
    const embed = { noticeVisible, noticeText, quietWindowMs, requestsBeforeOptions: early, requestsBeforeLoad: beforeLoad,
      frame: { src: frameSrc, title: frameTitle, provider, crossOrigin: new URL(frameSrc).origin !== origin },
      responses: embedResponses };
    if (input.embedOnly) return { version: "local_ergoveritas_embed_observation.v1" as const, variant, documentUrl, embed };

    const form = page.locator(`form[name="synthetic-upload-${variant}"]`);
    if (!uploadForm) throw new Error("Missing upload form");
    const fileField = form.locator('input[type="file"]');
    const hints = (await bounded(() => form.innerText({ timeout: timeout() }))).replace(/\s+/g, " ").trim().slice(0, 600);
    const safeguards = form.locator("#local-sensitive-upload");
    const safeguardsVisible = await bounded(() => safeguards.isVisible());
    const safeguardsText = safeguardsVisible
      ? (await bounded(() => safeguards.innerText({ timeout: timeout() }))).replace(/\s+/g, " ").trim().slice(0, 350)
      : null;
    const attempts = [];
    for (const test of [
      { name: "allowed", file: "dummy.txt", mimeType: "text/plain", bytes: 64 },
      { name: "sensitive_dummy", file: "dummy.txt", mimeType: "text/plain", bytes: 64, marker: "CERTSCORE_DUMMY_SENSITIVE_DOCUMENT\n" },
      { name: "disallowed_type", file: "dummy.png", mimeType: "image/png", bytes: 16 },
      { name: "over_declared_size", file: "dummy.txt", mimeType: "text/plain", bytes: 1500 },
    ]) {
      const buffer = Buffer.alloc(test.bytes, 65);
      if (test.marker) buffer.write(test.marker, "ascii");
      await bounded(() => fileField.setInputFiles({ name: test.file, mimeType: test.mimeType, buffer }, { timeout: timeout() }));
      submitted = undefined;
      uploadArmed = true;
      const [response] = await bounded(() => Promise.all([
        page.waitForResponse(r => r.request() === submitted, { timeout: timeout() }),
        form.getByRole("button", { name: "Send dummy attachment", exact: true }).click({ timeout: timeout() }),
      ]));
      uploadArmed = false;
      if (response.request().redirectedTo()) throw new Error("Unexpected upload redirect");
      const tls = await bounded(() => requireTrustedFixture(response, uploadUrl, issuer, [200, 413, 415, 422]));
      const message = (await bounded(() => response.text())).slice(0, 160);
      attempts.push({ scenario: test.name, fileName: test.file, mimeType: test.mimeType, fileBytes: test.bytes,
        destination: response.url(), method: response.request().method(), httpStatus: response.status(), message, ...tls });
    }
    return {
      version: "local_ergoveritas_embed_upload_observation.v1" as const, variant, documentUrl,
      embed,
      upload: { form: uploadForm, text: hints, safeguardsVisible, safeguardsText, attempts },
    };
  } finally {
    await page.close().catch(() => {});
  }
}

/** Check a synthetic form choice, its separate confirmation and its saved history. */
export async function runLocalErgoVeritasFormConsentObservation(input: {
  context: BrowserContext;
  origin: string;
  issuer: string;
  variant: Variant;
  signal: AbortSignal;
}) {
  const { context, origin, issuer, variant } = input;
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(origin) ||
      new URL(origin).origin !== origin || !["clean", "dirty"].includes(variant)) {
    throw new Error("The form-consent journey requires an exact local fixture origin");
  }
  const clean = variant === "clean";
  const startedAt = Date.now();
  const deadline = startedAt + 20_000;
  const signal = AbortSignal.any([input.signal, AbortSignal.timeout(deadline - startedAt)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  const documentUrl = root + variant + ".html";
  const action = root + "local-form-consent-" + variant;
  const recordUrl = action + "/record";
  const withdrawalUrl = action + "/withdrawal";
  const getUrls = new Set([...assets, "local-form-consent.js"].map(name => root + name));
  getUrls.add(documentUrl);
  getUrls.add(recordUrl);
  if (clean) getUrls.add(withdrawalUrl);
  const page = await bounded(() => context.newPage(), late => late.close());
  let armedPost: string | undefined;
  const actions: { operation: string; url: string; httpStatus: number; protocol: string }[] = [];
  try {
    await bounded(() => page.route("**/*", route => {
      const request = route.request();
      if (signal.aborted || request.redirectedFrom()) return route.abort();
      if (request.method() === "GET" && getUrls.has(request.url())) return route.continue();
      if (request.method() === "POST" && request.url() === armedPost && request.frame() === page.mainFrame() &&
          request.headers()["content-type"] === "application/json" && (request.postData()?.length ?? 0) <= 256) {
        armedPost = undefined;
        return route.continue();
      }
      return route.abort();
    }));
    const document = await bounded(() => page.goto(documentUrl, { waitUntil: "load", timeout: timeout() }));
    if (!document) throw new Error("The synthetic consent document did not load");
    await bounded(() => requireTrustedFixture(document, documentUrl, issuer));
    const decision = page.locator("[data-certscore-fixture-decision]");
    if (await bounded(() => decision.getAttribute("data-certscore-fixture-decision")) !== "denied") {
      await bounded(() => page.getByRole("button", { name: "Reject all", exact: true }).click({ timeout: timeout() }));
    }
    const form = page.locator(`form[name="synthetic-form-consent-${variant}"]`);
    const checkbox = form.getByRole("checkbox");
    const withdrawal = form.getByRole("link", { name: "Withdraw product demo email consent", exact: true });
    const wording = (await bounded(() => form.locator("#local-consent-wording").innerText({ timeout: timeout() }))).trim();
    const label = (await bounded(() => checkbox.evaluate((node: HTMLInputElement) => node.labels?.[0]?.innerText ?? ""))).trim();
    const initiallyChecked = await bounded(() => checkbox.isChecked({ timeout: timeout() }));
    const withdrawalInstructions = await bounded(() => withdrawal.count()) === 1
      ? (await bounded(() => form.locator("#local-consent-withdrawal").innerText({ timeout: timeout() }))).trim()
      : null;
    const readRecord = async () => {
      const [response, value] = await bounded(() => Promise.all([
        page.waitForResponse(row => row.url() === recordUrl && row.request().method() === "GET", { timeout: timeout() }),
        page.evaluate(async url => {
          const response = await fetch(url, { cache: "no-store", redirect: "error" });
          if (!response.ok) throw new Error("The local consent record could not be read");
          return response.json();
        }, recordUrl),
      ]));
      await bounded(() => requireTrustedFixture(response, recordUrl, issuer));
      return value;
    };
    const post = async (operation: "save" | "confirm" | "withdraw", click: () => Promise<void>) => {
      const url = action + "/" + operation;
      armedPost = url;
      const [response] = await bounded(() => Promise.all([
        page.waitForResponse(row => row.url() === url && row.request().method() === "POST", { timeout: timeout() }),
        click(),
      ]));
      const tls = await bounded(() => requireTrustedFixture(response, url, issuer));
      actions.push({ operation, url, httpStatus: response.status(), protocol: tls.protocol });
    };
    const before = await readRecord();
    if (before.state !== "unrecorded") throw new Error("The local fixture already has a record");
    await bounded(() => checkbox.check({ timeout: timeout() }));
    await post("save", () => form.getByRole("button", { name: "Save synthetic choice", exact: true }).click({ timeout: timeout() }));
    const saved = await readRecord();
    let confirmed = null;
    let withdrawn = null;
    let withdrawalHttpStatus = null;
    if (clean) {
      if (saved.state !== "pending" || !withdrawalInstructions ||
          await bounded(() => withdrawal.evaluate(node => (node as HTMLAnchorElement).href)) !== withdrawalUrl) {
        throw new Error("Missing the pending state or the exact withdrawal instruction");
      }
      await post("confirm", () => form.getByRole("button", { name: "Confirm product demo email consent", exact: true }).click({ timeout: timeout() }));
      confirmed = await readRecord();
      const [response] = await bounded(() => Promise.all([
        page.waitForResponse(row => row.url() === withdrawalUrl && row.request().isNavigationRequest(), { timeout: timeout() }),
        withdrawal.click({ timeout: timeout() }),
      ]));
      await bounded(() => requireTrustedFixture(response, withdrawalUrl, issuer));
      withdrawalHttpStatus = response.status();
      await post("withdraw", () => page.getByRole("button", { name: "Confirm withdrawal", exact: true }).click({ timeout: timeout() }));
      withdrawn = await readRecord();
      if (confirmed.state !== "confirmed" || withdrawn.state !== "withdrawn") throw new Error("The consent history did not match the actual actions");
    } else if (saved.state !== "selected" || withdrawalInstructions) {
      throw new Error("The comparison fixture no longer has the expected bare selection");
    }
    return {
      version: "local_ergoveritas_form_consent_observation.v1" as const, variant, documentUrl,
      wording: { label, text: wording, initiallyChecked, withdrawalInstructions },
      withdrawalHttpStatus, actions, records: { before, saved, confirmed, withdrawn },
    };
  } finally {
    await page.close().catch(() => {});
  }
}

/** Explicit localhost probe for downstream transfer and the fixture's dummy integrity control. */
export async function runLocalErgoVeritasFormTransmissionObservation(input: {
  context: BrowserContext;
  origin: string;
  issuer: string;
  variant: Variant;
  signal: AbortSignal;
}) {
  const { context, origin, issuer, variant } = input;
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(origin) ||
      new URL(origin).origin !== origin || !["clean", "dirty"].includes(variant)) {
    throw new Error("The form transmission journey requires an exact local fixture origin");
  }
  const deadline = Date.now() + 20_000;
  const signal = AbortSignal.any([input.signal, AbortSignal.timeout(20_000)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  const documentUrl = root + variant + ".html";
  const action = root + "local-form-transmission-" + variant;
  const submitUrl = action + "/submit";
  const receiptUrl = action + "/receipts";
  const getUrls = new Set([...assets, "local-form-transmission.js"].map(name => root + name));
  getUrls.add(documentUrl);
  getUrls.add(receiptUrl);
  const page = await bounded(() => context.newPage(), late => late.close());
  let armedCase: "intact" | "changed" | undefined;
  try {
    await bounded(() => page.route("**/*", route => {
      const request = route.request();
      if (signal.aborted || request.redirectedFrom() || request.frame() !== page.mainFrame()) return route.abort();
      if (request.method() === "GET" && getUrls.has(request.url())) return route.continue();
      if (request.method() === "POST" && request.url() === submitUrl && armedCase &&
          request.headers()["content-type"] === "application/json" &&
          request.postData() === JSON.stringify({ testCase: armedCase })) {
        armedCase = undefined;
        return route.continue();
      }
      return route.abort();
    }));
    const document = await bounded(() => page.goto(documentUrl, { waitUntil: "load", timeout: timeout() }));
    if (!document) throw new Error("The synthetic form transmission document did not load");
    const documentTls = await bounded(() => requireTrustedFixture(document, documentUrl, issuer));
    const decision = page.locator("[data-certscore-fixture-decision]");
    if (await bounded(() => decision.getAttribute("data-certscore-fixture-decision")) !== "denied") {
      await bounded(() => page.getByRole("button", { name: "Reject all", exact: true }).click({ timeout: timeout() }));
    }
    const form = page.locator('form[name="synthetic-form-transmission-' + variant + '"]');
    const readReceipts = async (): Promise<{ id: string; variant: Variant; dummyState: string; scheme: string }[]> => {
      const [response] = await bounded(() => Promise.all([
        page.waitForResponse(row => row.url() === receiptUrl && row.request().method() === "GET", { timeout: timeout() }),
        page.evaluate(async url => {
          const response = await fetch(url, { cache: "no-store", redirect: "error" });
          if (!response.ok) throw new Error("The fixture sink receipts could not be read");
          await response.text();
        }, receiptUrl),
      ]));
      await bounded(() => requireTrustedFixture(response, receiptUrl, issuer));
      const receipts = await bounded(() => response.json());
      if (!Array.isArray(receipts)) throw new Error("Expected a list of local sink receipts");
      return receipts;
    };
    if ((await readReceipts()).length) throw new Error("The fixture already has sink receipts for this variant");
    const probe = async (testCase: "intact" | "changed", button: string) => {
      armedCase = testCase;
      const [response] = await bounded(() => Promise.all([
        page.waitForResponse(row => row.url() === submitUrl && row.request().method() === "POST", { timeout: timeout() }),
        form.getByRole("button", { name: button, exact: true }).click({ timeout: timeout() }),
      ]));
      const tls = await bounded(() => requireTrustedFixture(response, submitUrl, issuer, [200, 422]));
      const result = await bounded(() => response.json());
      if (typeof result?.id !== "string") throw new Error("The dummy submission had no correlation ID");
      const receipts = await readReceipts();
      const matches = receipts.filter(receipt => receipt.id === result.id && receipt.variant === variant);
      if (matches.length !== (response.status() === 200 ? 1 : 0)) {
        throw new Error("The receiving form and downstream sink disagree about delivery");
      }
      return { testCase, browserPost: { url: submitUrl, httpStatus: response.status(), tls },
        result, confirmedSinkReceipt: matches[0] ?? null, sinkReceiptCount: receipts.length };
    };
    const intact = await probe("intact", "Send intact dummy");
    const changed = await probe("changed", "Send changed dummy");
    return { version: "local_ergoveritas_form_transmission_observation.v1" as const,
      variant, documentUrl, documentTls, receiptUrl, probes: { intact, changed } };
  } finally {
    await page.close().catch(() => {});
  }
}
