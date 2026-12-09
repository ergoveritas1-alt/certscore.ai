import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer as createHttpServer, type Server as HttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { connect as connectTcp } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Duplex } from "node:stream";
import test from "node:test";
import { createArtifactWriter } from "./artifact-writer.js";
import {
  preConsentRuntimeScanner,
  probeStrictTls,
  extractMixedContentHttpUrl,
  consolidateMixedContentSubresources,
} from "./scanners/pre-consent-runtime-scanner.js";

test("mixed-content console evidence identifies the HTTP resource instead of the HTTPS document", () => {
  const message = "Mixed Content: The page at 'https://www.rvbeypublications.com/' was loaded over HTTPS, but requested an insecure script 'http://svcs.myregisteredsite.com/svcs/timestamp.js'. This request has been blocked; the content must be served over HTTPS.";
  assert.equal(extractMixedContentHttpUrl(message), "http://svcs.myregisteredsite.com/svcs/timestamp.js");
  assert.equal(extractMixedContentHttpUrl("Mixed Content: The page at 'https://example.test/?next=http://unrelated.test/' requested 'http://assets.example.test/script.js'."), "http://assets.example.test/script.js");
  assert.equal(extractMixedContentHttpUrl("Mixed Content: The page at 'https://example.test/' was loaded over HTTPS."), undefined);
  assert.equal(extractMixedContentHttpUrl("Mixed Content: blocked insecure resource without a retained URL"), undefined);
});

test("mixed-content count represents distinct retained resources across repeated sources", () => {
  const resource = { disposition: "blocked" as const, evidenceSource: "request_failed" as const, pageUrl: "https://example.test/", url: "http://cdn.example.test/script.js" };
  const mixedContent = consolidateMixedContentSubresources(
    [],
    [resource, { ...resource, evidenceSource: "console" }, { ...resource, url: "http://cdn.example.test/style.css" }],
  );
  assert.equal(mixedContent.blockedHttpSubresources.length, 2);
  assert.equal(mixedContent.blockedHttpSubresources[0]?.evidenceSource, "request_failed");
  assert.equal(mixedContent.observedCount, 2);
  const retried = consolidateMixedContentSubresources(
    [{ ...resource, disposition: "loaded", evidenceSource: "network_request" }],
    [resource],
  );
  assert.equal(retried.observedCount, 1);
  assert.equal(retried.loadedHttpSubresources.length, 1);
  assert.equal(retried.blockedHttpSubresources.length, 1);
});

test("strict TLS probe keeps timeouts and network failures unknown instead of invalid", async () => {
  const result = await probeStrictTls("https://192.0.2.1/", undefined, Date.now() + 10);

  assert.equal(result.attempted, true);
  assert.notEqual(result.errorCategory, "tls_or_certificate_failure");
  assert.equal(result.validCertificate, undefined);
});

test("strict TLS probe completes through the configured HTTP CONNECT proxy", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-proxied-tls-"));
  const tls = await createSelfSignedCertificate(tempRoot);
  const httpsServer = await startHttpsFixtureServer({
    certPath: tls.certPath,
    keyPath: tls.keyPath,
    body: "<!doctype html><title>proxied tls fixture</title>",
  });
  const proxy = createHttpServer();
  const proxySockets = new Set<Duplex>();
  let connectCount = 0;
  proxy.on("connect", (request, clientSocket, head) => {
    connectCount += 1;
    proxySockets.add(clientSocket);
    clientSocket.once("close", () => proxySockets.delete(clientSocket));
    const [hostname, portText] = (request.url ?? "").split(":");
    const upstream = connectTcp(Number(portText), hostname, () => {
      clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length > 0) upstream.write(head);
      clientSocket.pipe(upstream);
      upstream.pipe(clientSocket);
    });
    proxySockets.add(upstream);
    upstream.once("close", () => proxySockets.delete(upstream));
    upstream.once("error", (error) => clientSocket.destroy(error));
  });
  await listen(proxy);
  const proxyUrl = serverUrl(proxy, "http");

  try {
    const result = await probeStrictTls(httpsServer.url, undefined, Date.now() + 2_000, {
      CERTSCORE_PUBLIC_NETWORK_GUARD_DISABLED: "true",
      SCAN_PROXY_ENABLED: "true",
      SCAN_PROXY_SERVER: proxyUrl,
    });

    assert.equal(connectCount, 1);
    assert.equal(result.attempted, true);
    assert.equal(result.errorCategory, "tls_or_certificate_failure");
    assert.equal(result.validCertificate, false);
    assert.equal(typeof result.certificateValidTo, "string");
    assert.notEqual(result.errorMessage, "strict TLS probe timed out");
  } finally {
    for (const socket of proxySockets) socket.destroy();
    await closeServer(proxy);
    await closeServer(httpsServer.server);
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("strict TLS probe bounds a stalled proxy CONNECT as an unknown timeout", async () => {
  const proxy = createHttpServer();
  const proxySockets = new Set<Duplex>();
  proxy.on("connect", (_request, socket) => {
    proxySockets.add(socket);
    socket.once("close", () => proxySockets.delete(socket));
  });
  await listen(proxy);
  const startedAt = Date.now();

  try {
    const result = await probeStrictTls("https://example.test/", undefined, Date.now() + 25, {
      CERTSCORE_PUBLIC_NETWORK_GUARD_DISABLED: "true",
      SCAN_PROXY_ENABLED: "true",
      SCAN_PROXY_SERVER: serverUrl(proxy, "http"),
    });

    assert.equal(result.attempted, true);
    assert.equal(result.errorCategory, "timeout");
    assert.equal(result.validCertificate, undefined);
    assert.ok(Date.now() - startedAt < 1_000);
  } finally {
    for (const socket of proxySockets) socket.destroy();
    await closeServer(proxy);
  }
});

test("pre-consent scanner uses strict TLS probe and records transport-security evidence", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-transport-security-"));
  const assetServer = await startAssetServer();
  const tls = await createSelfSignedCertificate(tempRoot);
  const httpsServer = await startHttpsFixtureServer({
    certPath: tls.certPath,
    keyPath: tls.keyPath,
    body: `
      <!doctype html>
      <html>
        <body>
          <script src="${assetServer.url}active.js"></script>
          <script>const repeated = document.createElement("script"); repeated.src = "${assetServer.url}active.js"; document.head.append(repeated);</script>
          <script src="${assetServer.url}blocked.js" integrity="sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="></script>
          <link rel="stylesheet" href="${assetServer.url}form.css">
          <iframe srcdoc='<script src="${assetServer.url}child.js"></script>'></iframe>
          <img src="${assetServer.url}/pixel.png?cache_buster=secret" alt="">
          <form method="post" action="${assetServer.url}/submit?email=person@example.test">
            <label>Email <input type="email" name="email"></label>
            <label>Password <input type="password" name="password"></label>
            <label>Address <input name="contact-address" autocomplete="street-address"></label>
            <input type="tel" name="phone" disabled>
            <input type="email" aria-label="Unnamed email input">
          </form>
          <form method="post" action="${assetServer.url}/submit?email=person@example.test">
            <input type="email" name="email">
            <input type="password" name="password">
            <input name="birth-date" autocomplete="bday">
            <input type="tel" name="phone" disabled>
          </form>
        </body>
      </html>
    `,
  });

  try {
    const artifactWriter = await createArtifactWriter(path.join(tempRoot, "out"));
    const result = await preConsentRuntimeScanner({
      url: httpsServer.url,
      normalizedUrl: httpsServer.url,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 10_000,
      artifactWriter,
      screenshotMode: "never",
      waitMode: "fast",
    });

    assert.equal(result.moduleRun.status, "completed", result.moduleRun.errors.join("; "));
    const observation = result.transportSecurityObservations[0];
    assert.ok(observation, "transport-security observation should be retained");
    assert.equal(observation.pageHttpsObserved, true);
    assert.equal(observation.summary.scannedPagesUseHttps, true);
    assert.equal(observation.tlsProbe.attempted, true);
    assert.equal(observation.tlsProbe.validCertificate, false);
    assert.match(observation.tlsProbe.negotiatedProtocol ?? "", /^TLSv1\.[23]$/);
    assert.equal(observation.tlsProbe.errorCategory, "tls_or_certificate_failure");
    assert.equal(typeof observation.tlsProbe.certificateValidTo, "string");
    assert.equal(observation.tlsCertificateObservations.length, 1);
    assert.equal(observation.tlsCertificateObservations[0]?.validTo, observation.tlsProbe.certificateValidTo);
    assert.equal(observation.tlsCertificateObservations[0]?.negotiatedProtocol, observation.tlsProbe.negotiatedProtocol);
    assert.equal(observation.tlsCertificateObservations[0]?.validationError, "DEPTH_ZERO_SELF_SIGNED_CERT");
    assert.equal(observation.summary.validTlsCertificate, false);
    assert.equal(observation.summary.mixedContentObserved, true);
    assert.ok(observation.mixedContent.observedCount > 0);
    assert.deepEqual(observation.mixedContent.activeFormResources?.map(row => new URL(row.resourceUrl).pathname).sort(),
      ["/active.js", "/form.css"]);
    assert.equal(observation.summary.formInventoryState, "complete");
    assert.equal(observation.summary.insecureFormTransportObserved, true);

    const insecureForm = observation.formTransports.find((form) => form.insecureTransportObserved);
    assert.ok(insecureForm, "insecure form transport should be retained");
    assert.equal(insecureForm.actionScheme, "http");
    assert.equal(insecureForm.hasEmailField, true);
    assert.equal(insecureForm.hasSensitiveFieldHint, true);
    assert.deepEqual([...insecureForm.personalDataFieldCategories ?? []].sort(), ["address", "date_of_birth", "email", "password"]);
    assert.equal(insecureForm.actionUrl?.includes("person@example.test"), false);
    assert.equal(insecureForm.actionUrl?.includes("email=%5Bredacted%5D"), true);

    const artifact = JSON.parse(
      await readFile(path.join(tempRoot, "out", "TransportSecurityObservation.json"), "utf8"),
    ) as typeof observation;
    assert.equal(artifact.tlsProbe.validCertificate, false);
    assert.equal(artifact.tlsProbe.negotiatedProtocol, observation.tlsProbe.negotiatedProtocol);
    assert.equal(artifact.summary.insecureFormTransportObserved, true);
    assert.deepEqual(artifact.formTransports.find(form => form.formId === insecureForm.formId)?.personalDataFieldCategories,
      insecureForm.personalDataFieldCategories);
  } finally {
    await closeServer(httpsServer.server);
    await closeServer(assetServer.server);
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("pre-consent scanner retains early transport evidence when later runtime work exhausts the module budget", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-transport-budget-"));
  const server = createHttpServer((request, response) => {
    if (request.url === "/slow") {
      setTimeout(() => {
        response.writeHead(204);
        response.end();
      }, 5_000);
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><html><body><script>fetch('/slow')</script><p>Loaded page</p></body></html>");
  });
  await listen(server);

  try {
    const artifactWriter = await createArtifactWriter(path.join(tempRoot, "out"));
    const url = serverUrl(server, "http");
    const result = await preConsentRuntimeScanner({
      url,
      normalizedUrl: url,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 1_800,
      softDeadlineSignal: AbortSignal.timeout(1_800),
      artifactWriter,
      screenshotMode: "never",
      waitMode: "fast",
    });

    assert.equal(result.moduleRun.status, "partial");
    const observation = result.transportSecurityObservations[0];
    assert.ok(observation, "early transport observation should survive the soft deadline");
    assert.equal(observation.finalScheme, "http");
    assert.equal(observation.pageHttpsObserved, false);
    assert.equal(observation.httpProbe.attempted, true);
    assert.equal(observation.httpProbe.outcome, "plaintext_response_served");
    assert.equal(observation.summary.httpProbeOutcome, "plaintext_response_served");
    assert.equal(observation.tlsProbe.attempted, true);
  } finally {
    server.closeAllConnections();
    await closeServer(server);
    // The intentional soft-deadline path may still be finishing bounded artifact
    // cleanup. Retry only removal of this test-owned directory; evidence and
    // deadline assertions above remain unchanged.
    await rm(tempRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  }
});

async function createSelfSignedCertificate(tempRoot: string): Promise<{ certPath: string; keyPath: string }> {
  const certPath = path.join(tempRoot, "cert.pem");
  const keyPath = path.join(tempRoot, "key.pem");
  execFileSync("openssl", [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    keyPath,
    "-out",
    certPath,
    "-subj",
    "/CN=127.0.0.1",
    "-days",
    "1",
  ], { stdio: "ignore" });
  return { certPath, keyPath };
}

async function startAssetServer(): Promise<{ server: HttpServer; url: string }> {
  const server = createHttpServer((request, response) => {
    if (request.url?.endsWith(".js") || request.url === "/form.css") {
      const css = request.url === "/form.css";
      response.writeHead(200, { "cache-control": "no-store", "content-type": css ? "text/css" : "text/javascript" });
      response.end(css ? "form { display: block }" : "void 0");
      return;
    }
    if (request.url?.startsWith("/pixel.png")) {
      response.writeHead(200, { "content-type": "image/png" });
      response.end(Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
        "base64",
      ));
      return;
    }
    response.writeHead(204);
    response.end();
  });
  await listen(server);
  return { server, url: serverUrl(server, "http") };
}

async function startHttpsFixtureServer(input: {
  body: string;
  certPath: string;
  keyPath: string;
}): Promise<{ server: HttpServer; url: string }> {
  const server = createHttpsServer({
    cert: readFileSync(input.certPath),
    key: readFileSync(input.keyPath),
  }, (_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(input.body);
  });
  await listen(server);
  return { server, url: serverUrl(server, "https") };
}

async function listen(server: HttpServer): Promise<void> {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
}

function serverUrl(server: HttpServer, scheme: "http" | "https"): string {
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return `${scheme}://127.0.0.1:${address.port}/`;
}

async function closeServer(server: HttpServer): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}
