import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server as HttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { getCACertificates, setDefaultCACertificates } from "node:tls";
import { chromium, type BrowserContext } from "playwright";
import { boundRuntimeDocumentStatus, canonicalEvidenceBundleSchema } from "@certscore/contracts";
import { parseCanonicalEvidenceArtifact } from "@certscore/contracts/dist/canonical-evidence-artifact.js";
import { runScan } from "@certscore/scan-core";

const fixtureHost = "site.wsec-hsts.test";
const maxAgeSeconds = 180 * 24 * 60 * 60;
const sha256 = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");

async function fixtureCertificates(directory: string) {
  const openssl = (...args: string[]) => execFileSync("openssl", args, { cwd: directory, stdio: "ignore" });
  openssl("req", "-new", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", "ca.key", "-out", "ca.pem", "-days", "1",
    "-subj", "/CN=WC01 HSTS fixture root", "-addext", "basicConstraints=critical,CA:true,pathlen:0",
    "-addext", "keyUsage=critical,keyCertSign,cRLSign", "-addext", "nameConstraints=critical,permitted;DNS:.wsec-hsts.test");
  openssl("req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", "site.key", "-out", "site.csr", "-subj", `/CN=${fixtureHost}`,
    "-addext", `subjectAltName=DNS:${fixtureHost}`, "-addext", "extendedKeyUsage=serverAuth", "-addext", "basicConstraints=critical,CA:false");
  openssl("x509", "-req", "-in", "site.csr", "-CA", "ca.pem", "-CAkey", "ca.key", "-CAcreateserial", "-days", "1",
    "-out", "site.pem", "-copy_extensions", "copy");
  return {
    root: await readFile(path.join(directory, "ca.pem"), "utf8"),
    key: await readFile(path.join(directory, "site.key")),
    cert: await readFile(path.join(directory, "site.pem")),
  };
}

function trustRootInTemporaryChromiumProfile(profile: string, pem: string) {
  const der = new X509Certificate(pem).raw;
  const database = new DatabaseSync(path.join(profile, "Default", "ServerCertificate"), { readOnly: false });
  try {
    // Chromium CertificateMetadata.trust.trust_type = CERTIFICATE_TRUST_TYPE_TRUSTED.
    const trustedCertificateMetadata = Buffer.from([0x0a, 0x02, 0x08, 0x03]);
    database.prepare("INSERT INTO certificates (sha256hash_hex, der_cert, trust_settings) VALUES (?, ?, ?)")
      .run(sha256(der), der, trustedCertificateMetadata);
  } finally {
    database.close();
  }
  return sha256(der);
}

async function listenOnLoopback(server: HttpServer) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return address.port;
}

test("trusted local HTTPS scan retains HSTS and Chromium upgrades HTTP until max-age=0", { timeout: 60_000 }, async t => {
  const parent = path.resolve("artifacts/local-v2-dag-scans");
  await mkdir(parent, { recursive: true });
  const outDir = await mkdtemp(path.join(parent, "wsec-hsts-https-"));
  const temporary = await mkdtemp(path.join(tmpdir(), "wsec-hsts-tls-"));
  t.after(async () => {
    await rm(temporary, { recursive: true, force: true });
    if (process.env.CERTSCORE_KEEP_WSEC_FIXTURE !== "1") await rm(outDir, { recursive: true, force: true });
  });
  const rootStore = getCACertificates("default");
  const certificates = await fixtureCertificates(temporary);
  const profile = path.join(temporary, "profile");
  const httpRequests: string[] = [];
  const httpsRequests: string[] = [];
  const plainServer = createServer((request, response) => {
    const url = new URL(request.url!, `http://${fixtureHost}`);
    if (url.hostname !== fixtureHost || request.headers.host !== fixtureHost) { response.writeHead(403).end(); return; }
    httpRequests.push(url.pathname);
    response.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "no-store" }).end("<title>Local HTTP control</title>");
  });
  const tlsServer = createHttpsServer(certificates, (request, response) => {
    if (request.headers.host !== fixtureHost) { response.writeHead(403).end(); return; }
    const pathname = new URL(request.url!, `https://${fixtureHost}`).pathname;
    httpsRequests.push(pathname);
    if (pathname === "/scan") response.setHeader("Strict-Transport-Security", `max-age=${maxAgeSeconds}`);
    if (pathname === "/clear") response.setHeader("Strict-Transport-Security", "max-age=0");
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    response.end(`<!doctype html><html lang="en"><title>CertScore.ai local HSTS fixture</title><main>
      <h1>Local website information</h1><p>This local test document provides representative public-site content about services and contact information. The fixture uses a private certificate authority and ordinary HTTPS navigation.</p></main></html>`);
  });
  const scanProxyEnv = ["SCAN_PROXY_ENABLED", "CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER", "CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE"] as const;
  const previousEnv = new Map(scanProxyEnv.map(key => [key, process.env[key]]));
  let browserContext: BrowserContext | undefined;
  let closeBrowserContext: (() => Promise<void>) | undefined;
  try {
    const [plainPort, tlsPort] = await Promise.all([listenOnLoopback(plainServer), listenOnLoopback(tlsServer)]);
    // The scanner's existing Node transport probes also stay on loopback.
    plainServer.on("connect", (request, client) => {
      if (request.url !== `${fixtureHost}:443`) { client.end("HTTP/1.1 403 Forbidden\r\n\r\n"); return; }
      const upstream = connect(tlsPort, "127.0.0.1", () => {
        client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        client.pipe(upstream).pipe(client);
      });
      upstream.on("error", () => client.destroy());
      client.on("error", () => upstream.destroy());
    });
    const options = {
      channel: "chromium", headless: true, ignoreHTTPSErrors: false, serviceWorkers: "block" as const,
      args: ["--no-proxy-server", "--enable-features=EnableCertManagementUIV2Write",
        "--disable-features=HttpsFirstBalancedModeAutoEnable,HttpsFirstModeV2,HttpsFirstModeIncognito,HttpsUpgrades",
        `--host-resolver-rules=MAP ${fixtureHost}:80 127.0.0.1:${plainPort}, MAP ${fixtureHost}:443 127.0.0.1:${tlsPort}, MAP * ~NOTFOUND`],
    };
    const beforeTrust = await chromium.launchPersistentContext(profile, options);
    try {
      const page = await beforeTrust.newPage();
      await assert.rejects(page.goto(`https://${fixtureHost}/untrusted`, { timeout: 5000 }), /ERR_CERT_AUTHORITY_INVALID/);
    } finally {
      await beforeTrust.close();
    }
    const rootSha256 = trustRootInTemporaryChromiumProfile(profile, certificates.root);
    setDefaultCACertificates([...rootStore, certificates.root]);
    browserContext = await chromium.launchPersistentContext(profile, options);
    closeBrowserContext = browserContext.close.bind(browserContext);
    const browser = browserContext.browser();
    assert.ok(browser);
    const browserVersion = browser.version();

    const witness = await browserContext.newPage();
    const cdp = await browserContext.newCDPSession(witness);
    await cdp.send("Network.enable");
    const redirects: Array<{ from: string; to: string; status: number; reason: unknown }> = [];
    cdp.on("Network.requestWillBeSent", event => {
      if (event.type !== "Document" || !event.redirectResponse) return;
      const { url, status, headers } = event.redirectResponse;
      redirects.push({ from: url, to: event.request.url, status, reason: headers["Non-Authoritative-Reason"] });
    });
    const navigate = async (scheme: "http" | "https", pathname: string) => {
      const response = await witness.goto(`${scheme}://${fixtureHost}${pathname}`, { timeout: 5000 });
      assert.equal(response?.status(), 200);
      return response.url();
    };
    const beforeUrl = await navigate("http", "/before");
    assert.equal(beforeUrl, `http://${fixtureHost}/before`);
    assert.ok(httpRequests.includes("/before"));

    process.env.SCAN_PROXY_ENABLED = "true";
    process.env.CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER = `http://127.0.0.1:${plainPort}`;
    delete process.env.CERTSCORE_PUBLIC_NETWORK_GUARD_FORCE;
    // The scanner uses the verified profile's native TLS. Keep the same context
    // alive after artifact write so the witness observes the scan's HSTS state.
    t.mock.method(chromium, "launch", async () => browser);
    t.mock.method(browser, "newContext", async () => browserContext);
    t.mock.method(browser, "close", async () => undefined);
    t.mock.method(browserContext, "close", async () => undefined);
    const scanUrl = `https://${fixtureHost}/scan`;
    await runScan({ url: scanUrl, outDir, evidenceLane: "runtime_evidence", browserReuseMode: "single", profile: "tiny",
      scenarioResourceMode: "lean", preConsentScreenshotMode: "never" });
    const artifactPath = path.join(outDir, "CanonicalEvidenceBundle.json");
    const artifactBytes = await readFile(artifactPath);
    const bundle = canonicalEvidenceBundleSchema.parse(parseCanonicalEvidenceArtifact(artifactBytes));
    const snapshot = bundle.domSnapshots.find(row => row.artifactId === "dom_text_pre_consent");
    assert.ok(snapshot);
    assert.equal(snapshot.url, scanUrl);
    assert.equal(boundRuntimeDocumentStatus(snapshot), 200);
    const bound = snapshot.runtimeDocumentCapture?.response;
    assert.equal(bound?.requestUrlSha256, sha256(scanUrl));
    const securityHeaders = bound?.securityHeaders;
    assert.equal(securityHeaders?.status, "captured");
    assert.deepEqual(securityHeaders.strictTransportSecurity, {
      state: "parsed", fieldCount: 1, facts: { maxAgeSeconds, transport: "https_secure" },
    });
    assert.ok(bundle.transportSecurityObservations.some(observation => observation.tlsProbe.validCertificate === true));

    const upgradedUrl = await navigate("http", "/upgrade-probe");
    assert.equal(upgradedUrl, `https://${fixtureHost}/upgrade-probe`);
    assert.equal(httpRequests.includes("/upgrade-probe"), false);
    assert.ok(httpsRequests.includes("/upgrade-probe"));
    assert.deepEqual(redirects, [{ from: `http://${fixtureHost}/upgrade-probe`, to: upgradedUrl, status: 307, reason: "HSTS" }]);
    await navigate("https", "/clear");
    const afterClearUrl = await navigate("http", "/after-clear");
    assert.equal(afterClearUrl, `http://${fixtureHost}/after-clear`);
    assert.ok(httpRequests.includes("/after-clear"));
    assert.equal(redirects.length, 1);

    const receipt = {
      criterion: "WSEC-HDR-004", scanId: bundle.scanId, browserVersion, scanUrl, rootSha256,
      trustStore: "disposable_chromium_profile", ignoreHttpsErrors: false,
      initialCertificateError: "ERR_CERT_AUTHORITY_INVALID", tlsCertificateVerification: "valid",
      artifactPath, artifactSha256: sha256(artifactBytes), artifactSizeBytes: artifactBytes.length,
      evidencePath: "domSnapshots[artifactId=dom_text_pre_consent].runtimeDocumentCapture.response.securityHeaders.strictTransportSecurity",
      retainedHsts: securityHeaders.strictTransportSecurity, beforeUrl, internalHstsRedirect: redirects[0],
      upgradedPlaintextRequests: 0, afterClearUrl, clearingMaxAgeSeconds: 0,
    };
    const receiptPath = path.join(outDir, "HstsBehaviorReceipt.json");
    await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`);
    console.info("WSEC_HSTS_FIXTURE " + JSON.stringify({ artifactPath, receiptPath, sha256: receipt.artifactSha256 }));
  } finally {
    t.mock.restoreAll();
    await closeBrowserContext?.();
    setDefaultCACertificates(rootStore);
    for (const [name, value] of previousEnv) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    for (const server of [plainServer, tlsServer]) {
      server.closeAllConnections();
      if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
    }
  }
});
