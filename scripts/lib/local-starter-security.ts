import assert from "node:assert/strict";
import { createServer as createHttpServer, request as requestHttp } from "node:http";
import { request as requestHttps } from "node:https";
import { createConnection, createServer, type Socket } from "node:net";
import { connect as connectTls, type SecureVersion } from "node:tls";
import type { Browser } from "playwright";

const loopback = "127.0.0.1";

export async function startLocalStarterTransport(host: string, upstream: number) {
  assert.match(host, /^forms-[a-f0-9]{8}\.fixture\.test$/);
  let origin = "";
  let plainRequests = 0;
  let controlMode = false;
  const downstreams = new Set<Socket>();
  const upstreams = new Set<Socket>();
  const plain = createHttpServer((request, response) => {
    if (request.method !== "GET" || request.url !== "/" || request.headers.host !== new URL(origin).host) {
      return response.writeHead(404).end();
    }
    plainRequests++;
    if (controlMode) return response.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" }).end("Local HTTP control.");
    return response.writeHead(308, { Location: origin + "/", "Cache-Control": "no-store" }).end();
  });
  const listen = (server: ReturnType<typeof createServer> | ReturnType<typeof createHttpServer>) =>
    new Promise<number>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, loopback, () => {
        const address = server.address();
        assert.ok(address && typeof address !== "string");
        resolve(address.port);
      });
    });
  const plainPort = await listen(plain);
  const front = createServer(client => {
    downstreams.add(client);
    client.on("error", () => client.destroy());
    client.once("close", () => downstreams.delete(client));
    client.once("data", chunk => {
      const remote = createConnection({host: loopback, port: chunk[0] === 22 ? upstream : plainPort});
      upstreams.add(remote);
      remote.on("error", () => client.destroy());
      remote.once("close", () => {
        upstreams.delete(remote);
        client.destroy();
      });
      client.once("close", () => remote.destroy());
      remote.write(chunk);
      client.pipe(remote).pipe(client);
    });
  });
  const close = async () => {
    for (const socket of downstreams) socket.destroy();
    for (const socket of upstreams) socket.destroy();
    await Promise.all([front, plain].filter(server => server.listening)
      .map(server => new Promise<void>(resolve => server.close(() => resolve()))));
  };
  try {
    const port = await listen(front);
    origin = `https://${host}:${port}`;
    return { origin, port, close, getPlainRequests: () => plainRequests, useHttpControl: (enabled: boolean) => { controlMode = enabled; } };
  } catch (error) {
    await close();
    throw error;
  }
}

type Transport = Awaited<ReturnType<typeof startLocalStarterTransport>>;
const approvedPaths = ["/", "/fixture/starter-security/configuration-example", "/fixture/starter-security/error-example"] as const;
type ProbePath = typeof approvedPaths[number];

export async function observeLocalStarterConnections(browser: Browser, starter: Transport, ca: Buffer) {
  const started = performance.now();
  const url = new URL(starter.origin);
  const port = Number(url.port);
  assert.match(url.hostname, /^forms-[a-f0-9]{8}\.fixture\.test$/);
  const tlsOptions = { host: loopback, port, servername: url.hostname, ca, rejectUnauthorized: true };
  const httpUrl = `http://${url.host}/`;
  const tlsVersion = (version: SecureVersion) => new Promise<{ offered: string; negotiated: string | null; cipher?: string; error?: string }>(resolve => {
    const socket = connectTls({ ...tlsOptions, minVersion: version, maxVersion: version });
    const finish = (result: Parameters<typeof resolve>[0]) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(1_200, () => finish({offered: version, negotiated: null, error: "timeout"}));
    socket.once("error", error => finish({offered: version, negotiated: null, error: (error as NodeJS.ErrnoException).code ?? "tls_error"}));
    socket.once("secureConnect", () => finish({offered: version, negotiated: socket.getProtocol(), cipher: socket.getCipher().standardName}));
  });
  const hit = (path: ProbePath, secure: boolean) => new Promise<{
    status: number; location: string | null; peer: string | null; authorized: boolean; body: string;
  }>((resolve, reject) => {
    assert.ok(approvedPaths.includes(path));
    const request = (secure ? requestHttps : requestHttp)({
      ...(secure ? tlsOptions : { host: loopback, port }),
      path, headers: { Host: url.host }, method: "GET", agent: false,
    }, response => {
      let body = "";
      const peer = response.socket.remoteAddress ?? null;
      const authorized = "authorized" in response.socket && response.socket.authorized === true;
      response.setEncoding("utf8");
      response.on("data", chunk => {
        body += chunk;
        if (body.length > 32_000) request.destroy(new Error("Starter response exceeded the fixture limit"));
      });
      response.on("end", () => resolve({status: response.statusCode!, location: response.headers.location ?? null, peer, authorized, body}));
      response.on("error", reject);
    });
    request.setTimeout(1_200, () => request.destroy(new Error("Starter connection timed out")));
    request.once("error", reject);
    request.end();
  });

  // Separate browser context with no prior HSTS state. The control listener serves
  // plain HTTP during this check so it cannot imitate a Chromium upgrade.
  starter.useHttpControl(true);
  let hsts;
  const context = await browser.newContext({ serviceWorkers: "block", ignoreHTTPSErrors: false });
  try {
    const page = await context.newPage();
    await page.route("**/*", route => {
      const target = route.request().url();
      return route.request().isNavigationRequest() && [httpUrl, starter.origin + "/"].includes(target)
        ? route.continue() : route.abort();
    });
    const countBefore = starter.getPlainRequests();
    const before = await page.goto(httpUrl, {waitUntil: "domcontentloaded", timeout: 2_000});
    const initialHttpHits = starter.getPlainRequests() - countBefore;
    const controlVerified = before?.url() === httpUrl && initialHttpHits === 1;
    const seed = await page.goto(starter.origin + "/", {waitUntil: "domcontentloaded", timeout: 2_000});
    const header = await seed?.headerValue("strict-transport-security");
    const countAfter = starter.getPlainRequests();
    const repeated = await page.goto(httpUrl, {waitUntil: "domcontentloaded", timeout: 2_000});
    const repeatHttpHits = starter.getPlainRequests() - countAfter;
    hsts = { controlVerified, initialHttpHits, repeatHttpHits, header: header ?? null,
      upgraded: controlVerified && Boolean(header) && repeated?.url() === starter.origin + "/" && repeatHttpHits === 0 };
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    hsts = { upgraded: false, limitation: error.message.split("\n")[0] };
  } finally {
    starter.useHttpControl(false);
    await context.close();
  }

  const [http, https, config, error, protocols] = await Promise.all([
    hit("/", false), hit("/", true), hit("/fixture/starter-security/configuration-example", true),
    hit("/fixture/starter-security/error-example", true),
    Promise.all((["TLSv1", "TLSv1.1", "TLSv1.2", "TLSv1.3"] as const).map(tlsVersion)),
  ]);
  assert.equal(http.status, 308);
  assert.equal(http.location, starter.origin + "/");
  assert.equal(https.status, 200);
  assert.equal(https.location, null);
  assert.ok([https,config,error].every(response => response.authorized && response.peer === loopback));
  assert.equal(config.status, 404);
  assert.equal(error.status, 500);
  assert.equal(error.body, "The synthetic request could not complete.");
  assert.ok(protocols.find(probe => probe.offered === "TLSv1.2")?.negotiated);
  assert.ok(protocols.find(probe => probe.offered === "TLSv1.3")?.negotiated);
  return {
    elapsedMs: Math.round(performance.now() - started),
    redirect: { from: httpUrl, httpStatus: http.status, location: http.location, finalStatus: https.status, redirects: 1 },
    nativeTrust: { authorized: https.authorized, tlsPeer: https.peer, hostname: url.hostname, trustScope: "disposable fixture CA" },
    protocols, hsts,
    exposure: { configurationExampleStatus: config.status, genericErrorStatus: error.status, genericErrorBodyVerified: true,
      scope: "Two fixed synthetic starter routes" },
  };
}
