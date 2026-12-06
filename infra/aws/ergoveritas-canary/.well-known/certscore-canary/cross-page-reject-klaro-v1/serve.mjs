import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";

const base = "/.well-known/certscore-canary/cross-page-reject-klaro-v1/";
const pages = {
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

if (process.argv[2] === "--render-dirty-live") {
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
  const html = Object.keys(pages).map(page => [page + ".html", renderPage(page)]);
  const resources = Object.entries(assets).map(([name, [, content]]) => [name, content]);
  await Promise.all([...html, ...resources].map(([name, content]) =>
    writeFile(join(destination, name), content, { flag: "wx" })));
} else serve(Number(process.argv[2] ?? 3417), process.argv.includes("--stress"), process.argv.includes("--dirty-live"));

function serve(port, stress, dirtyLive) {
createServer((request, response) => {
  const send = (status, contentType, body) => {
    response.writeHead(status, { "Content-Type": contentType, "Content-Security-Policy": csp, "Cache-Control": "no-store" });
    response.end(request.method === "HEAD" ? undefined : body);
  };
  const url = new URL(request.url, "http://127.0.0.1");
  if (stress && request.method === "POST" && url.pathname === base + "replay.json" && !url.search) {
    request.resume();
    return send(200, "application/json", JSON.stringify({ fixture: true, gpcReceived: request.headers["sec-gpc"] === "1" }));
  }
  if (!["GET", "HEAD"].includes(request.method) || url.search) return send(404, "text/plain", "Unknown fixture");
  if (url.pathname === "/robots.txt") return send(200, "text/plain", "User-agent: *\nAllow: /\n");
  const file = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : "";
  if (dirtyLive && Object.hasOwn(dirtyAssets, file)) return send(200, ...dirtyAssets[file]);
  if (Object.hasOwn(assets, file)) return send(200, ...assets[file]);
  const page = file.endsWith(".html") ? file.slice(0, -5) : "";
  if (!Object.hasOwn(pages, page)) return send(404, "text/plain", "Unknown fixture");
  if (dirtyLive && page === "dirty") return send(200, "text/html; charset=utf-8", renderDirtyLive());
  send(200, "text/html; charset=utf-8", renderPage(page, stress));
}).listen(port, "127.0.0.1", () => console.log(`Klaro canary http://127.0.0.1:${port}${base}dirty.html`));
}
