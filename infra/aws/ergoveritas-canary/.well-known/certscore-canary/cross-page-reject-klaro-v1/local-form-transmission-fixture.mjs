import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import * as http from "node:http";
import * as https from "node:https";

async function readJson(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 512) {
      request.resume();
      throw new Error("Fixture request too large");
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

export function createFormTransmissionFixture(base, reply) {
  const root = base + "local-form-transmission-";
  const script = base + "local-form-transmission.js";
  const records = [];
  const integrityKey = randomBytes(32);
  let sinks;
  const json = (request, response, status, value) =>
    reply(request, response, status, "application/json", JSON.stringify(value));
  const sign = (body) => createHmac("sha256", integrityKey).update(body).digest();

  async function openSinks() {
    const host = process.env.ERGOVERITAS_FIXTURE_SINK_HOST;
    if (!/^sink-[a-f0-9]{8}\.fixture\.test$/.test(host ?? "")) throw new Error("Missing exact local fixture sink hostname");
    const [key, cert, ca] = await Promise.all([
      readFile(process.env.ERGOVERITAS_FIXTURE_TLS_KEY),
      readFile(process.env.ERGOVERITAS_FIXTURE_TLS_CERT),
      readFile(process.env.ERGOVERITAS_FIXTURE_TLS_CA),
    ]);
    const receive = async (request, response) => {
      if (request.method !== "POST" || request.url !== "/dummy-intake") {
        response.writeHead(404).end();
        return;
      }
      try {
        const { id, variant, dummyValue } = await readJson(request);
        const secure = Boolean(request.socket.encrypted);
        if (!/^[a-f0-9-]{36}$/.test(id) || variant !== (secure ? "clean" : "dirty") ||
            !["synthetic-original", "synthetic-changed"].includes(dummyValue)) {
          response.writeHead(400).end();
          return;
        }
        const record = { id, variant, method: "POST", path: "/dummy-intake",
          scheme: secure ? "https" : "http", dummyState: dummyValue === "synthetic-original" ? "original" : "changed" };
        records.push(record);
        response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(record));
      } catch {
        response.writeHead(400).end();
      }
    };
    const httpsPort = await listen(https.createServer({ key, cert }, receive));
    const httpPort = await listen(http.createServer(receive));
    return { host, ca, httpsPort, httpPort };
  }

  async function forward(envelope) {
    const { host, ca, httpsPort, httpPort } = await (sinks ??= openSinks());
    const secure = envelope.variant === "clean";
    const destination = secure ? `https://${host}:${httpsPort}/dummy-intake` : `http://127.0.0.1:${httpPort}/dummy-intake`;
    const body = JSON.stringify(envelope);
    return new Promise((resolve, reject) => {
      const request = (secure ? https : http).request({
        hostname: "127.0.0.1", port: secure ? httpsPort : httpPort,
        ...(secure ? { servername: host, ca, rejectUnauthorized: true } : {}),
        method: "POST", path: "/dummy-intake", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) },
      }, (response) => {
        const tls = secure ? { authorized: response.socket.authorized === true, protocol: response.socket.getProtocol() } : null;
        const chunks = [];
        response.on("data", chunk => chunks.push(chunk));
        response.on("error", reject);
        response.on("end", () => {
          if (response.statusCode !== 200 || (secure && !tls?.authorized)) {
            reject(new Error("The synthetic sink did not acknowledge the transfer"));
            return;
          }
          try {
            resolve({ destination, status: response.statusCode, tls, receipt: JSON.parse(Buffer.concat(chunks).toString("utf8")) });
          } catch (error) {
            reject(error);
          }
        });
      });
      request.setTimeout(3000, () => request.destroy(new Error("Synthetic transfer timed out")));
      request.on("error", reject);
      request.end(body);
    });
  }

  function markup(variant) {
    return `<section aria-label="Synthetic form transmission">
      <h2>Synthetic form transmission</h2>
      <form name="synthetic-form-transmission-${variant}" action="${root + variant}/submit" method="post">
        <button type="submit" name="case" value="intact">Send intact dummy</button>
        <button type="submit" name="case" value="changed">Send changed dummy</button>
        <output id="local-transmission-result" aria-live="polite"></output>
      </form>
      <script defer src="${script}"></script>
    </section>`;
  }

  async function handle(request, response, url) {
    if (url.search) return false;
    if (request.method === "GET" && url.pathname === script) {
      return reply(request, response, 200, "text/javascript; charset=utf-8", `
        const form = document.querySelector("[name^=synthetic-form-transmission-]");
        form.addEventListener("submit", async event => {
          event.preventDefault();
          const result = await fetch(form.action, {
            method: "POST", redirect: "error", headers: {"Content-Type": "application/json"},
            body: JSON.stringify({testCase: event.submitter.value}),
          });
          document.querySelector("#local-transmission-result").textContent = (await result.json()).state;
        });`);
    }
    if (!url.pathname.startsWith(root)) return false;
    const match = /^(clean|dirty)\/(submit|receipts)$/.exec(url.pathname.slice(root.length));
    if (!match) return false;
    const [, variant, operation] = match;
    if (operation === "receipts" && request.method === "GET") return json(request, response, 200, records.filter(record => record.variant === variant));
    if (operation !== "submit" || request.method !== "POST" || request.headers.origin !== "https://" + request.headers.host ||
        request.headers["content-type"] !== "application/json") return json(request, response, 405, { state: "unsupported" });
    let body;
    try {
      body = await readJson(request);
    } catch {
      return json(request, response, 400, { state: "invalid_fixture_request" });
    }
    if (!body || Object.keys(body).length !== 1 || !["intact", "changed"].includes(body.testCase)) {
      return json(request, response, 400, { state: "invalid_fixture_request" });
    }
    const id = randomUUID();
    const original = { id, variant, dummyValue: "synthetic-original" };
    // The negative control is generated inside the fixture. The browser cannot supply an envelope.
    const received = { ...original, dummyValue: body.testCase === "changed" ? "synthetic-changed" : original.dummyValue };
    if (variant === "clean" && !timingSafeEqual(sign(JSON.stringify(original)), sign(JSON.stringify(received)))) {
      return json(request, response, 422, { id, state: "integrity_rejected", integrity: "rejected", transfer: null });
    }
    try {
      const transfer = await forward(received);
      return json(request, response, 200, { id, state: "forwarded", integrity: variant === "clean" ? "verified" : "unchecked", transfer });
    } catch {
      return json(request, response, 502, { id, state: "sink_unavailable", transfer: null });
    }
  }

  return { markup, handle };
}
