import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, X509Certificate } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startLocalExternalResourceFixture } from "../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-klaro-v1/local-external-resource-fixture.mjs";

const requireScanner = createRequire(new URL("../packages/certscore-scan-core/package.json", import.meta.url));
const { chromium } = requireScanner("playwright");
const output = process.argv[2];
if (!output) throw new Error("Supply an output path for the local evidence JSON");

const id = randomBytes(4).toString("hex");
const pageHost = `page-${id}.fixture.test`;
const assetHost = `assets-${id}.fixture.test`;
const directory = await mkdtemp(join(tmpdir(), "certscore-external-resources-"));
const [ca, caKey, leaf, key, csr, extension] = ["ca.pem", "ca.key", "leaf.pem", "leaf.key", "leaf.csr", "leaf.ext"]
  .map(name => join(directory, name));
const issuer = "ErgoVeritas disposable external resource fixture CA";
const openssl = (...args) => execFileSync("openssl", args, { stdio: "pipe" });
let browser;

async function observe(fixture, variant) {
  const context = await browser.newContext({ ignoreHTTPSErrors: false, serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(4_000);
    const allowed = new Set([fixture.url, ...Object.values(fixture.assets)]);
    await context.route("**/*", route => {
      const request = route.request();
      return request.method() === "GET" && !request.redirectedFrom() && allowed.has(request.url()) ? route.continue() : route.abort();
    });
    const observed = new Map();
    page.on("response", response => {
      if (allowed.has(response.url())) observed.set(response.url(), response);
    });
    assert.equal((await page.goto(fixture.url, { waitUntil: "load" }))?.status(), 200);
    assert.equal(await page.locator("body").getAttribute("data-fixture-script"), "loaded");
    assert.equal(await page.locator("#external-proof").evaluate(element => getComputedStyle(element).color), "rgb(12, 90, 40)");
    await page.frameLocator('iframe[title="Synthetic external frame"]').getByText("Frame loaded.").waitFor();

    const expectedType = { script: "script", stylesheet: "stylesheet", iframe: "document" };
    const resources = [];
    for (const [kind, url] of Object.entries(fixture.assets)) {
      const response = observed.get(url);
      assert.ok(response);
      assert.equal(response.status(), 200);
      assert.equal(response.request().resourceType(), expectedType[kind]);
      const address = new URL(url);
      assert.notEqual(address.origin, new URL(fixture.url).origin);
      const [peer, tls] = await Promise.all([response.serverAddr(), response.securityDetails()]);
      assert.equal(peer?.ipAddress, "127.0.0.1");
      if (address.protocol === "https:") {
        assert.equal(tls?.issuer, issuer);
        assert.equal(tls?.protocol, "TLS 1.3");
      } else {
        assert.equal(tls?.protocol, undefined);
      }
      resources.push({ kind, url, scheme: address.protocol.slice(0, -1), status: response.status(),
        peerAddress: peer.ipAddress, tlsProtocol: tls?.protocol ?? null, appliedOrRendered: true });
    }
    const httpsOnly = resources.every(resource => resource.scheme === "https");
    assert.equal(httpsOnly, variant === "clean");
    assert.deepEqual(resources.map(resource => resource.scheme), variant === "clean" ? ["https", "https", "https"] : ["http", "https", "http"]);
    return { variant: variant === "clean" ? "A_clean" : "A_dirty", documentUrl: fixture.url, httpsOnly, resources };
  } finally {
    await context.close();
  }
}

try {
  openssl("req", "-new", "-x509", "-nodes", "-newkey", "rsa:2048", "-days", "1", "-subj", `/CN=${issuer}`,
    "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0", "-addext", "keyUsage=critical,keyCertSign,cRLSign",
    "-addext", `nameConstraints=critical,permitted;DNS:${pageHost},permitted;DNS:${assetHost}`, "-keyout", caKey, "-out", ca);
  openssl("req", "-new", "-nodes", "-newkey", "rsa:2048", "-subj", `/CN=${pageHost}`, "-keyout", key, "-out", csr);
  await writeFile(extension, `basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:${pageHost},DNS:${assetHost}\n`);
  openssl("x509", "-req", "-in", csr, "-CA", ca, "-CAkey", caKey, "-CAcreateserial", "-days", "1", "-extfile", extension, "-out", leaf);
  for (const host of [pageHost, assetHost]) openssl("verify", "-verify_hostname", host, "-CAfile", ca, leaf);
  const material = { key: await readFile(key), cert: await readFile(leaf) };
  const leafKeyPin = createHash("sha256").update(new X509Certificate(material.cert).publicKey.export({ type: "spki", format: "der" })).digest("base64");
  browser = await chromium.launch({ headless: true, args: [
    "--no-proxy-server", "--disable-background-networking",
    `--host-resolver-rules=MAP ${pageHost} 127.0.0.1, MAP ${assetHost} 127.0.0.1, MAP * ~NOTFOUND`,
    `--ignore-certificate-errors-spki-list=${leafKeyPin}`,
  ] });
  const cases = [];
  for (const variant of ["clean", "dirty"]) {
    const fixture = await startLocalExternalResourceFixture({ ...material, variant, pageHost, assetHost });
    try {
      cases.push(await observe(fixture, variant));
    } finally {
      await fixture.close();
    }
  }
  await writeFile(output, JSON.stringify({
    verificationId: "localhost-external-resources-direct-evidence",
    capturedAt: new Date().toISOString(),
    browser: { chromium: browser.version(), leafKeyPin, ignoreHTTPSErrors: false },
    scope: "Exact loopback resource origins and routes. A_clean uses an HTTPS document. A_dirty uses an HTTP document to observe HTTP assets without an HTTPS mixed-content block.",
    cases,
  }, null, 2) + "\n");
} finally {
  await browser?.close();
  await rm(directory, { recursive: true, force: true });
}
