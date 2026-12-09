import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const output = process.argv[2];
if (!output || process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API) {
  throw new Error("Supply an evidence output path and run locally.");
}

const requireScanner = createRequire(new URL("../packages/certscore-scan-core/package.json", import.meta.url));
const { chromium } = requireScanner("playwright");
const fields = ["fixture_reference", "topic"];
const dummyForm = "fixture_reference=DEMO-01&topic=placeholder";
const service = { name: "Demo Status Delivery", role: "load the status widget and receive page request metadata" };
const processor = { name: "Demo Support Processor", role: "receive support requests", modeledCountry: "United States" };
const controller = "ErgoVeritas Demo Services";
const formName = "Demo support request";
const cleanNotice = `
  <section id="support"><h2>${formName}</h2>
  <p>${controller} is the controller. We use the fixture reference and topic to answer support requests.
  The stated legal basis for answering support requests is performance of a contract under Article 6(1)(b) GDPR.</p>
  <p>We send the fixture reference and topic to ${processor.name} to ${processor.role}.
  Its modeled location is the ${processor.modeledCountry}, outside the EEA.</p></section>
  <section><h2>${service.name}</h2><p>We use this service to ${service.role}.</p></section>`;
const dirtyNotice = `
  <section><h2>Operating the demo</h2><p>We use information to operate the demo.
  Partners may process information where they operate.</p></section>
  <section><h2>Legacy Chat</h2><p>Legacy Chat receives messages for live chat.</p></section>`;

const servers = [];
const directory = await mkdtemp(join(tmpdir(), "certscore-notice-inventory-"));
let browser;

async function listen(tls, handler) {
  const server = createServer(tls, handler);
  servers.push(server);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return `https://127.0.0.1:${server.address().port}`;
}

function reply(response, status, type, body) {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" }).end(body);
}

function html(title, body) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title><main><h1>${title}</h1>${body}</main></html>`;
}

async function networkEvidence(response) {
  assert.ok(response);
  assert.equal(response.status(), 200);
  const peerAddress = (await response.serverAddr())?.ipAddress;
  assert.equal(peerAddress, "127.0.0.1");
  return { url: response.url(), method: response.request().method(), status: response.status(), peerAddress };
}

async function observe({ pageOrigin, serviceUrl, processorOrigin, variant, receipts }) {
  const clean = variant === "clean";
  const pageUrl = `${pageOrigin}/${variant}/`;
  const noticeUrl = `${pageUrl}privacy`;
  const submitUrl = `${processorOrigin}/${variant}/submit`;
  const allowedGets = new Set([pageUrl, noticeUrl, serviceUrl]);
  const context = await browser.newContext({ ignoreHTTPSErrors: false, serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5_000);
    await context.route("**/*", route => {
      const request = route.request();
      const isApprovedGet = request.method() === "GET" && allowedGets.has(request.url());
      const isDummySubmit = request.method() === "POST" && request.url() === submitUrl &&
        request.isNavigationRequest() && request.frame() === page.mainFrame() && request.postData() === dummyForm;
      return !request.redirectedFrom() && (isApprovedGet || isDummySubmit) ? route.continue() : route.abort();
    });

    const [serviceResponse, documentResponse] = await Promise.all([
      page.waitForResponse(row => row.url() === serviceUrl),
      page.goto(pageUrl),
    ]);
    const document = await networkEvidence(documentResponse);
    const serviceRequest = await networkEvidence(serviceResponse);
    assert.equal(serviceResponse.request().resourceType(), "script");
    const activatedService = await page.getByRole("status").innerText();
    assert.equal(activatedService, service.name);

    const form = page.getByRole("form", { name: formName });
    assert.equal(await page.locator("form").count(), 1);
    const observedForm = await form.evaluate(element => ({
      action: element.action,
      method: element.method.toUpperCase(),
      fields: [...element.querySelectorAll("input")].map(input => input.name),
    }));
    assert.deepEqual(observedForm, { action: submitUrl, method: "POST", fields });
    const boundLinks = await form.getByRole("link", { name: "Privacy notice" }).count();
    assert.equal(boundLinks, clean ? 1 : 0);
    const noticeLink = (clean ? form : page.getByRole("contentinfo")).getByRole("link", { name: "Privacy notice" });
    const boundUrl = new URL(await noticeLink.getAttribute("href"), pageUrl);
    assert.equal(boundUrl.href, clean ? `${noticeUrl}#support` : noticeUrl);
    const [noticeResponse] = await Promise.all([
      page.waitForResponse(row => row.url() === noticeUrl),
      noticeLink.click(),
    ]);
    const noticeRequest = await networkEvidence(noticeResponse);
    const noticeText = await page.locator("main").innerText();
    const supportSection = page.locator("#support");
    assert.equal(await supportSection.count(), clean ? 1 : 0);
    const formText = clean ? await supportSection.innerText() : noticeText;
    const matches = {
      serviceAndProcessing: noticeText.includes(service.name) && noticeText.includes(service.role),
      formAndProcessing: formText.includes(formName) && formText.includes("fixture reference and topic to answer support requests"),
      purposeAndStatedBasis: formText.includes("legal basis for answering support requests is performance of a contract"),
      controllerIdentified: formText.includes(`${controller} is the controller`),
      recipientAndRole: formText.includes(`to ${processor.name} to ${processor.role}`),
      modeledThirdCountryNamed: formText.includes(`the ${processor.modeledCountry}, outside the EEA`),
    };
    assert.ok(Object.values(matches).every(value => value === clean));
    assert.equal(noticeText.includes("Legacy Chat"), !clean);

    assert.equal((await page.goto(pageUrl))?.status(), 200);
    await form.getByLabel("Fixture reference").fill("DEMO-01");
    await form.getByLabel("Dummy topic").fill("placeholder");
    const [submission] = await Promise.all([
      page.waitForResponse(row => row.url() === submitUrl && row.request().method() === "POST"),
      form.getByRole("button", { name: "Send dummy request" }).click(),
    ]);
    const submissionRequest = await networkEvidence(submission);
    assert.equal(page.url(), submitUrl);
    const processorReceipt = await submission.json();
    assert.deepEqual(processorReceipt, { ...processor, receivedFields: fields });
    assert.deepEqual(receipts.get(variant), [processorReceipt]);
    return {
      variant: clean ? "A_clean" : "A_dirty",
      document,
      form: { name: formName, ...observedForm },
      service: { ...service, request: serviceRequest, activated: true },
      recipient: { ...processorReceipt, request: submissionRequest },
      notice: { ...noticeRequest, linkedFromForm: boundLinks === 1, link: boundUrl.href, text: noticeText },
      matches,
    };
  } finally {
    await context.close();
  }
}

try {
  const key = join(directory, "fixture.key");
  const cert = join(directory, "fixture.pem");
  execFileSync("openssl", ["req", "-new", "-x509", "-nodes", "-newkey", "rsa:2048", "-days", "1",
    "-subj", "/CN=ErgoVeritas loopback notice fixture", "-addext", "subjectAltName=IP:127.0.0.1",
    "-keyout", key, "-out", cert], { stdio: "pipe" });
  execFileSync("openssl", ["verify", "-verify_ip", "127.0.0.1", "-CAfile", cert, cert], { stdio: "pipe" });
  const tls = { key: await readFile(key), cert: await readFile(cert) };
  const publicKey = new X509Certificate(tls.cert).publicKey.export({ type: "spki", format: "der" });
  const pin = createHash("sha256").update(publicKey).digest("base64");

  const serviceOrigin = await listen(tls, (request, response) => {
    if (request.method !== "GET" || request.url !== "/status.js") return response.writeHead(404).end();
    reply(response, 200, "text/javascript", `document.querySelector('[role=status]').textContent = ${JSON.stringify(service.name)};`);
  });
  const serviceUrl = `${serviceOrigin}/status.js`;
  const receipts = new Map([["clean", []], ["dirty", []]]);
  const processorOrigin = await listen(tls, async (request, response) => {
    const variant = /^\/(clean|dirty)\/submit$/.exec(request.url)?.[1];
    if (request.method !== "POST" || !variant || request.headers.origin !== pageOrigin ||
      request.headers["content-type"] !== "application/x-www-form-urlencoded" ||
      Number(request.headers["content-length"]) !== Buffer.byteLength(dummyForm)) {
      return response.writeHead(400).end();
    }
    let body = "";
    for await (const chunk of request) body += chunk.toString();
    if (body !== dummyForm) return response.writeHead(400).end();
    const receipt = { ...processor, receivedFields: [...new URLSearchParams(body).keys()] };
    receipts.get(variant).push(receipt);
    reply(response, 200, "application/json", JSON.stringify(receipt));
  });
  const pageOrigin = await listen(tls, (request, response) => {
    const match = /^\/(clean|dirty)\/(privacy)?$/.exec(request.url);
    if (request.method !== "GET" || !match) return response.writeHead(404).end();
    const [, variant, isNotice] = match;
    const clean = variant === "clean";
    const link = '<a href="privacy">Privacy notice</a>';
    const document = isNotice ? html("Privacy notice", clean ? cleanNotice : dirtyNotice) :
      html(formName, `<form aria-label="${formName}" method="post" action="${processorOrigin}/${variant}/submit">
        <label>Fixture reference <input name="fixture_reference" required></label>
        <label>Dummy topic <input name="topic" required></label>
        ${clean ? '<a href="privacy#support">Privacy notice</a>' : ""}
        <button>Send dummy request</button>
      </form><p role="status"></p><script src="${serviceUrl}"></script><footer role="contentinfo">${link}</footer>`);
    reply(response, 200, "text/html; charset=utf-8", document);
  });

  browser = await chromium.launch({ args: ["--no-proxy-server", "--disable-background-networking",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", `--ignore-certificate-errors-spki-list=${pin}`] });
  const cases = [];
  for (const variant of ["clean", "dirty"]) {
    cases.push(await observe({ variant, receipts, pageOrigin, serviceUrl, processorOrigin }));
  }
  await writeFile(output, JSON.stringify({
    verificationId: "localhost-notice-form-inventory-direct-evidence",
    capturedAt: new Date().toISOString(),
    chromium: browser.version(),
    scope: "Paired synthetic localhost forms, notices and observed recipients. All HTTPS traffic stayed on loopback. The processor country is modeled, and no actual international transfer or legal adequacy assessment was performed. Submitted values are excluded.",
    cases,
  }, null, 2) + "\n");
} finally {
  await browser?.close();
  await Promise.all(servers.map(server => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  })));
  await rm(directory, { recursive: true, force: true });
}
