import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";

const base = "/.well-known/certscore-canary/cross-page-reject-klaro-v1/";
const pages = {
  homepage: ["ErgoVeritas homepage", "Local homepage fixture linking to the five consent test pages."],
  dirty: ["A Dirty", "The simulated analytics request and storage remain active after Reject."],
  clean: ["A Clean", "Simulated analytics starts before a choice and stops when Klaro reports Reject."],
  reject: ["Page B", "Use the same Klaro Reject control here to test the return visit to page A."],
  "runtime-transport": ["Runtime transport", "First-party resources exercise the fixture’s request capture."],
  "multilingual-rtl": ["Multilingual RTL", "تختبر هذه الصفحة عرض المحتوى من اليمين إلى اليسار."]
};
const template = await readFile(new URL("./page.html", import.meta.url), "utf8");
const klaroRoot = new URL("../../../../ergoveritas-navigation/consent/", import.meta.url);
const assets = {
  "journey.js": ["text/javascript; charset=utf-8", await readFile(new URL("./journey.js", import.meta.url))],
  "klaro-0.7.21.js": ["text/javascript; charset=utf-8", await readFile(new URL("klaro-0.7.21.js", klaroRoot))],
  "analytics.json": ["application/json", '{"fixture":true,"event":"page_view"}'],
  "LICENSE.txt": ["text/plain; charset=utf-8", await readFile(new URL("LICENSE.txt", klaroRoot))]
};
const csp = "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const dirtyScript = "dirty-fixture-v2.js";
const withdrawalScript = "withdrawal-fixture-v1.js";
const retainedWithdrawalBundle = "dirty-retained-withdrawal-v1.js";
const dirtyAssets = {
  [dirtyScript]: ["application/javascript", await readFile(new URL("./dirty-fixture.js", import.meta.url))],
  "dirty-replay.json": ["application/json", '{"fixture":true,"events":[{"type":"view","id":"synthetic-checkout"}]}\n'],
};

function renderPage(page, stress = false) {
  const [title, description] = pages[page];
  const rtl = page === "multilingual-rtl";
  return template.replace(/{{(\w+)}}/g, (_, key) =>
    ({ title, description, page, language: rtl ? "ar" : "en", direction: rtl ? "rtl" : "ltr",
      stress: stress && page === "dirty" ? "true" : "false",
      stressContent: stress && page === "dirty" ? '<p style="color:#bbb;background:white">Synthetic checkout preview</p><p><label>Account reference <select tabindex="-1"><option>Example account</option></select></label></p><p><button type="button"></button></p>' : "",
    })[key]);
}

function renderDirtyLive() {
  return renderPage("dirty", true)
    .replace('data-fixture-stress="true"', 'data-fixture-dirty-live="true"')
    .replace('content="width=device-width, initial-scale=1"', 'content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"')
    .replace('<script defer src="journey.js"></script>',
      `<meta name="robots" content="noindex,nofollow">\n  <script defer src="journey.js"></script>\n  <script defer src="${dirtyScript}"></script>`)
    .replace("The simulated analytics request and storage remain active after Reject.",
      "Synthetic test page. This page keeps its canned replay and fixture cookies after Reject and with GPC enabled. Its synthetic California privacy signal receives GPC and leaves sale and sharing opt-outs off.")
    .replace('<nav aria-label="Canary pages">', `<section aria-label="Synthetic checkout controls">
      <img width="80" height="28" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 28'%3E%3Crect width='80' height='28' fill='%23475569'/%3E%3C/svg%3E">
      <div style="display:flex;gap:1px">
        <button type="button" aria-label="Previous sample" style="width:12px;height:12px;padding:0;font-size:8px">&#8592;</button>
        <button type="button" aria-label="Next sample" style="width:12px;height:12px;padding:0;font-size:8px">&#8594;</button>
      </div>
    </section>
    <nav aria-label="Canary pages">`);
}

const renderCmpDisclosure = (policyPath, storageName) => `<template id="fixture-cmp-details" data-policy="${policyPath}">
  <section data-fixture-cmp-disclosure aria-label="Cookie disclosures">
    <a href="${policyPath}">Privacy policy</a>
    <table style="font-size:.85rem;text-align:left">
      <caption>Cookie disclosures</caption>
      <thead><tr><th>Cookie name</th><th>Provider</th><th>Purpose</th><th>Duration</th></tr></thead>
      <tbody>
        <tr><td>ergo_fixture_locale</td><td>ErgoVeritas locale</td><td>Remembers the fixture language</td><td>1 day</td></tr>
        <tr><td>${storageName}</td><td>Klaro</td><td>Stores the selected services</td><td>30 days</td></tr>
        <tr><td>ergo_fixture_visit</td><td>Simulated analytics</td><td>Records a synthetic visit</td><td>1 day</td></tr>
      </tbody>
    </table>
  </section>
</template>`;
const renderCmpPolicy = (serviceDetail) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="robots" content="noindex,nofollow"><title>ErgoVeritas fixture privacy policy</title></head>
  <body><main><h1>Privacy policy</h1>
  <p>This synthetic fixture stores language and diagnostic cookies for one day and saves cookie choices for 30 days.
  ${serviceDetail}</p></main></body></html>`;

if (process.argv[2] === "--render-cmp-details-live") {
  const destination = process.argv[3];
  if (!destination) throw new Error("Provide a static output directory");
  await mkdir(destination, { recursive: true });
  const policyPath = base + "cmp-details-policy-v1.html";
  const html = renderPage("homepage")
    .replaceAll("ErgoVeritas homepage", "ErgoVeritas CMP Details starter")
    .replace("Local homepage fixture linking to the five consent test pages.", "Synthetic starting page for the ErgoVeritas consent test.")
    .replace('<meta name="viewport"', '<meta name="robots" content="noindex,nofollow"><meta name="viewport"')
    .replace('src="journey.js"', 'src="cmp-details-v1.js"')
    .replace("</body>", renderCmpDisclosure(policyPath, "certscore_klaro_cmp_details") + "</body>");
  await Promise.all([
    writeFile(join(destination, "cmp-details-v1.html"), html, { flag: "wx" }),
    writeFile(join(destination, "cmp-details-v1.js"), assets["journey.js"][1], { flag: "wx" }),
    writeFile(join(destination, "cmp-details-policy-v1.html"),
      renderCmpPolicy("Accept stores a synthetic visit cookie for one day. This fixture does not send data to analytics services."),
      { flag: "wx" }),
  ]);
} else if (process.argv[2] === "--render-dirty-retained-withdrawal-live") {
  const destination = process.argv[3];
  if (!destination) throw new Error("Provide a static output directory");
  await mkdir(destination, { recursive: true });
  const html = renderDirtyLive()
    .replace('data-fixture-dirty-live="true"', 'data-fixture-dirty-live="true" data-fixture-live-storage-return="true"')
    .replace('<script defer src="journey.js"></script>', `<script defer src="${retainedWithdrawalBundle}"></script>`)
    .replace(`<script defer src="${dirtyScript}"></script>`, `<script defer src="${withdrawalScript}"></script>`);
  await Promise.all([
    writeFile(join(destination, "dirty.html"), html, { flag: "wx" }),
    writeFile(join(destination, retainedWithdrawalBundle), assets["journey.js"][1] + "\n" + dirtyAssets[dirtyScript][1], { flag: "wx" }),
  ]);
} else if (process.argv[2] === "--render-dirty-withdrawal-live") {
  const destination = process.argv[3];
  if (!destination) throw new Error("Provide a static output directory");
  await mkdir(destination, { recursive: true });
  const html = renderDirtyLive().replace(`<script defer src="${dirtyScript}"></script>`,
    `<script defer src="${dirtyScript}"></script>\n  <script defer src="${withdrawalScript}"></script>`);
  await Promise.all([
    writeFile(join(destination, "dirty.html"), html, { flag: "wx" }),
    writeFile(join(destination, withdrawalScript), await readFile(new URL(withdrawalScript, import.meta.url)), { flag: "wx" }),
  ]);
} else if (process.argv[2] === "--render-dirty-live") {
  const destination = process.argv[3];
  if (!destination) throw new Error("Provide a static output directory");
  await mkdir(destination, { recursive: true });
  await Promise.all([
    writeFile(join(destination, "dirty.html"), renderDirtyLive(), { flag: "wx" }),
    ...Object.entries(dirtyAssets).map(([name, [, content]]) => writeFile(join(destination, name), content, { flag: "wx" })),
  ]);
} else if (process.argv[2] === "--render") {
  const destination = process.argv[3];
  if (!destination) throw new Error("Provide a static output directory");
  await mkdir(destination, { recursive: true });
  const html = Object.keys(pages).filter(page => page !== "homepage").map(page => [page + ".html", renderPage(page)]);
  const resources = Object.entries(assets).map(([name, [, content]]) => [name, content]);
  await Promise.all([...html, ...resources].map(([name, content]) =>
    writeFile(join(destination, name), content, { flag: "wx" })));
} else await serve(Number(process.argv[2] ?? 3417), process.argv.includes("--stress"), process.argv.includes("--dirty-live"), process.argv.includes("--reject-override"), process.argv.includes("--withdrawal"), process.argv.includes("--local-storage"), process.argv.includes("--cookie-expiry"),
  process.argv.find(arg => arg.startsWith("--cross-origin-collector="))?.split("=")[1],
  process.argv.includes("--iframe-analytics"), process.argv.includes("--worker-analytics"), process.argv.includes("--cross-origin-iframe"),
  process.argv.includes("--mixed-return-analytics"), process.argv.includes("--return-storage-evidence"),
  process.argv.includes("--retained-cookie-withdrawal-storage"), process.argv.includes("--mixed-nested-iframe"), process.argv.includes("--individual-selection"), process.argv.includes("--selection-quiet"));

async function serve(port, stress, dirtyLive, rejectOverride, withdrawal, localStorage, cookieExpiry, collectorPort, iframeAnalytics, workerAnalytics, crossOriginIframe, mixedReturnAnalytics, returnStorageEvidence, retainedCookieWithdrawalStorage, nestedIframe, individualSelection, selectionQuiet) {
const cmpDetails = process.argv.includes("--cmp-details");
const homepageNavigation = cmpDetails && process.argv.includes("--homepage-mirror")
  ? await readFile(new URL("../../../../ergoveritas-navigation/homepage.html", import.meta.url), "utf8") : null;
const policyPath = base + "privacy-policy.html";
const origin = `http://127.0.0.1:${port}`;
const frameHost = `localhost:${port}`;
const frameOrigin = crossOriginIframe || nestedIframe ? `http://${frameHost}` : undefined;
const collectorOrigin = collectorPort === undefined ? undefined : `http://127.0.0.1:${Number(collectorPort)}`;
if (collectorOrigin) {
  const collectorNumber = Number(collectorPort);
  if (!Number.isInteger(collectorNumber) || collectorNumber <= 0 || collectorNumber > 65535 || collectorNumber === port) {
    throw new Error("Collector needs a distinct loopback port");
  }
  const pending = new Set();
  createServer((request, response) => {
    const senderOrigin = request.headers.origin;
    if (request.method !== "GET" || !senderOrigin || (senderOrigin !== origin && senderOrigin !== frameOrigin) ||
        (!["/fixture-resources/analytics.json", "/fixture-resources/earlier-analytics.json"].includes(request.url) &&
          !(mixedReturnAnalytics && senderOrigin === frameOrigin && request.url === "/fixture-resources/replay.json"))) {
      response.writeHead(404).end();
      return;
    }
    const startedAtMs = Date.now();
    const finish = () => {
      pending.delete(finish);
      clearTimeout(timeout);
      response.once("finish", () => console.log(JSON.stringify({
        path: request.url, startedAtMs, finishedAtMs: Date.now(), status: 200, origin: senderOrigin,
      })));
      response.writeHead(200, { "Access-Control-Allow-Origin": senderOrigin, "Cache-Control": "no-store", "Content-Type": "application/json" });
      response.end('{"synthetic":true}');
    };
    const timeout = setTimeout(finish, 22_000);
    response.once("close", () => {
      clearTimeout(timeout);
      pending.delete(finish);
      if (workerAnalytics && !response.writableFinished) {
        console.log(JSON.stringify({ path: request.url, startedAtMs, closedAtMs: Date.now(), origin }));
      }
    });
    if (request.url.endsWith("/earlier-analytics.json")) pending.add(finish);
    else {
      finish();
      if (!frameOrigin || senderOrigin === frameOrigin && request.url === "/fixture-resources/analytics.json") {
        for (const earlier of pending) earlier();
      }
    }
  }).listen(collectorNumber, "127.0.0.1");
}
const includeDirtySignals = dirtyLive || individualSelection;
const configureStorage = html => localStorage ? html.replace("<body ", '<body data-fixture-local-storage="true" ')
  : cookieExpiry ? html.replace("<body ", '<body data-fixture-cookie-expiry="true" ') : html;
createServer((request, response) => {
  const crossOriginFrameHost = !!frameOrigin && request.headers.host === frameHost;
  const send = (status, contentType, body, policyOverride) => {
    const connect = collectorOrigin ? "connect-src 'self' " + collectorOrigin : "connect-src 'self'";
    const frameSources = [iframeAnalytics || nestedIframe ? "'self'" : "", frameOrigin].filter(Boolean).join(" ");
    const sources = connect + (frameSources ? "; frame-src " + frameSources : "") + (workerAnalytics ? "; worker-src 'self'" : "");
    const policy = csp.replace("connect-src 'self'", sources)
      .replace("frame-ancestors 'none'", iframeAnalytics && request.url?.startsWith("/fixture-resources/") ? "frame-ancestors 'self'" : "frame-ancestors 'none'");
    if (collectorOrigin && contentType.startsWith("text/html")) {
      body = body.replace("connect-src 'self'", sources)
        .replace("<body ", `<body data-fixture-collector-origin="${collectorOrigin}" data-fixture-iframe-analytics="${iframeAnalytics}" data-fixture-worker-analytics="${workerAnalytics}" data-fixture-mixed-return-analytics="${mixedReturnAnalytics}"${returnStorageEvidence ? ' data-fixture-return-storage-evidence="true"' : ""}${frameOrigin ? ` data-fixture-cross-origin-frame="${frameOrigin}"` : ""} `);
      if (retainedCookieWithdrawalStorage) {
        body = body.replace("<body ", '<body data-fixture-retained-cookie-withdrawal-storage="true" ');
      }
      if (nestedIframe) body = body.replace("<body ", '<body data-fixture-nested-iframe="true" ');
    }
    response.writeHead(status, { "Content-Type": contentType, "Content-Security-Policy": policyOverride ?? policy, "Cache-Control": "no-store" });
    response.end(request.method === "HEAD" ? undefined : body);
  };
  const url = new URL(request.url, "http://127.0.0.1");
  if (stress && request.method === "POST" && url.pathname === base + "replay.json" && !url.search) {
    request.resume();
    return send(200, "application/json", JSON.stringify({ fixture: true, gpcReceived: request.headers["sec-gpc"] === "1" }));
  }
  if (!["GET", "HEAD"].includes(request.method) || url.search) return send(404, "text/plain", "Unknown fixture");
  if (nestedIframe && !crossOriginFrameHost && collectorOrigin && request.headers["sec-fetch-dest"] === "iframe") {
    const parent = /^\/fixture-resources\/(analytics|earlier-analytics|quiet-analytics)-parent\.html$/.exec(url.pathname);
    if (parent) return send(200, "text/html; charset=utf-8",
      `<!doctype html><html lang="en"><title>Synthetic parent iframe</title><iframe title="Synthetic cross-origin child" src="${frameOrigin}/fixture-resources/${parent[1]}-frame.html"></iframe></html>`,
      `default-src 'none'; frame-src ${frameOrigin}; frame-ancestors 'self'`);
  }
  if (crossOriginFrameHost && collectorOrigin) {
    const frame = /^\/fixture-resources\/(analytics|earlier-analytics|quiet-analytics)-frame\.html$/.exec(url.pathname);
    const policy = `default-src 'none'; script-src 'self'; connect-src ${collectorOrigin}; frame-ancestors ${origin}`;
    if (frame && request.headers["sec-fetch-dest"] === "iframe") return send(200, "text/html; charset=utf-8",
      `<!doctype html><html lang="en"><title>Synthetic cross-origin iframe</title><body data-analytics="${frame[1]}"><script defer src="/fixture-resources/analytics-frame.js"></script></body></html>`, policy);
    if (url.pathname === "/fixture-resources/analytics-frame.js") return send(200, "text/javascript", `
      const resource = document.body.dataset.analytics;
      if (resource !== "quiet-analytics") {
        const resources = ${mixedReturnAnalytics} && resource === "analytics" ? [resource, "replay"] : [resource];
        setTimeout(() => {
          for (const name of resources) {
            fetch(new URL("/fixture-resources/" + name + ".json", ${JSON.stringify(collectorOrigin)}), {
              credentials: "omit", redirect: "error", keepalive: name === "earlier-analytics",
            }).then(response => response.json()).catch(() => {});
          }
        }, 350);
      }`, policy);
    return send(404, "text/plain", "Unknown fixture");
  }
  if (url.pathname === "/robots.txt") return send(200, "text/plain", "User-agent: *\nAllow: /\n");
  if (cmpDetails && url.pathname === policyPath) {
    return send(200, "text/html; charset=utf-8", renderCmpPolicy("The optional services use simulated analytics and advertising requests."));
  }
  if ((withdrawal || rejectOverride || localStorage || cookieExpiry || collectorOrigin || individualSelection || cmpDetails) && url.pathname === "/") {
    let html = renderPage("homepage").replace(/\b(src|href)="([^"/]+)"/g, (_, attribute, file) => `${attribute}="${base}${file}"`);
    if (individualSelection) {
      html = html.replace("<body ", `<body data-fixture-individual-selection="${selectionQuiet ? "quiet" : "observe-advertising"}" `);
    }
    if (cmpDetails) html = html.replace("</body>", renderCmpDisclosure(policyPath, "certscore_klaro_fixture") + "</body>");
    if (homepageNavigation) html = html.replace("</main>", homepageNavigation + "</main>");
    return send(200, "text/html; charset=utf-8", configureStorage(html));
  }
  const worker = /^\/fixture-resources\/(analytics|earlier-analytics|quiet-analytics)-worker\.js$/.exec(url.pathname);
  if (workerAnalytics && collectorOrigin && worker && request.headers["sec-fetch-dest"] === "worker") {
    const url = new URL("/fixture-resources/" + worker[1] + ".json", collectorOrigin).href;
    return send(200, "text/javascript; charset=utf-8", worker[1] === "quiet-analytics" ? "" : `
      // Give the scanner time to arm the worker's separate CDP network session.
      setTimeout(() => {
        fetch(${JSON.stringify(url)}, { credentials: "omit", redirect: "error", keepalive: ${worker[1] === "earlier-analytics"} })
          .then(response => response.json()).catch(() => {});
      }, 200);`, `default-src 'none'; connect-src ${collectorOrigin}`);
  }
  if (iframeAnalytics && collectorOrigin) {
    const frame = /^\/fixture-resources\/(analytics|earlier-analytics|quiet-analytics)-frame\.html$/.exec(url.pathname);
    if (frame) return send(200, "text/html; charset=utf-8",
      `<!doctype html><html lang="en"><title>Synthetic analytics iframe</title><body data-analytics="${frame[1]}"><script defer src="/fixture-resources/analytics-frame.js"></script></body></html>`);
    if (url.pathname === "/fixture-resources/analytics-frame.js") return send(200, "text/javascript", `
      const resource = document.body.dataset.analytics;
      if (resource !== "quiet-analytics") {
        fetch(new URL("/fixture-resources/" + resource + ".json", document.body.dataset.fixtureCollectorOrigin), {
          credentials: "omit", keepalive: resource === "earlier-analytics",
        }).then(response => response.json()).catch(() => {});
      }`);
  }
  const file = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : "";
  if (individualSelection && ["selection-analytics-pageview.json", "selection-analytics-engagement.json",
    "selection-advertising-impression.json"].includes(file)) {
    return send(200, "application/json", JSON.stringify({ fixture: true }));
  }
  if ((withdrawal || individualSelection) && file === "journey.js") {
    return send(200, assets[file][0], assets[file][1] + `
      document.addEventListener("DOMContentLoaded", () => {
        if (document.body.dataset.fixturePage !== "dirty") return;
        const state = document.querySelector("[data-certscore-fixture-decision]");
        let accepted = state.dataset.certscoreFixtureDecision === "accepted";
        const probe = new MutationObserver(() => {
          accepted ||= state.dataset.certscoreFixtureDecision === "accepted";
          if (!accepted || state.dataset.certscoreFixtureDecision !== "denied") return;
          probe.disconnect();
          for (const wait of [7500, 9000]) {
            setTimeout(() => { void fetch("analytics.json", { cache: "no-store" }); }, wait);
          }
        });
        probe.observe(state, { attributes: true, attributeFilter: ["data-certscore-fixture-decision"] });
      });
    `);
  }
  if (individualSelection && file === dirtyScript) {
    const [type, script] = dirtyAssets[file];
    // This fixture is served over loopback HTTP. Keep Secure on the HTTPS canary.
    return send(200, type, script.toString().replace("; Secure; SameSite=Lax", "; SameSite=Lax"));
  }
  if (includeDirtySignals && Object.hasOwn(dirtyAssets, file)) return send(200, ...dirtyAssets[file]);
  if (Object.hasOwn(assets, file)) return send(200, ...assets[file]);
  const page = file.endsWith(".html") ? file.slice(0, -5) : "";
  if (page === "homepage" || !Object.hasOwn(pages, page)) return send(404, "text/plain", "Unknown fixture");
  if (includeDirtySignals && page === "dirty") {
    const html = renderDirtyLive();
    const values = (request.headers.cookie ?? "").split(/;\s*/).filter(entry => entry.startsWith("certscore_klaro_fixture="));
    let refused = false;
    if (rejectOverride && values.length === 1) {
      try { refused = JSON.parse(decodeURIComponent(values[0].slice("certscore_klaro_fixture=".length)))?.["fixture-analytics"] === false; }
      catch { /* A malformed choice does not trigger the local override. */ }
    }
    return send(200, "text/html; charset=utf-8", refused
      ? html.replace('data-fixture-page="dirty"', 'data-fixture-page="dirty" data-fixture-reject-override="true"')
      : html);
  }
  send(200, "text/html; charset=utf-8", configureStorage(renderPage(page, stress)));
}).listen(port, "127.0.0.1", () => console.log(`Klaro canary http://127.0.0.1:${port}${base}dirty.html`));
}
