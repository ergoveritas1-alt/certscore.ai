import { createFormConsentFixture } from "./local-form-consent-fixture.mjs";
import { createFormTransmissionFixture } from "./local-form-transmission-fixture.mjs";

import { createPrivacyNoticeFixture } from "./local-privacy-notice-fixture.mjs";

const htmlType = "text/html; charset=utf-8";
const maxFormBytes = 2048;

export function createEvidenceFixtures(base, renderPage, csp) {
  const cleanAction = base + "local-form-clean";
  const dirtyAction = base + "local-form-dirty";
  const noticePath = base + "local-form-privacy.html";
  const markerPath = base + "local-csp-marker.svg";
  const runtimePath = base + "runtime-transport.html";
  const reportOnlyPath = base + "runtime-transport-report-only.html";
  const runtimePolicy = csp.replace("img-src 'self' data:", "img-src 'none'");
  const addonScript = base + "local-evidence-interactions.js";
  const embedPath = base + "local-media-preview.html";
  const uploadRoot = base + "local-upload-";
  const consentFixture = process.argv.includes("--form-consent-fixtures") ? createFormConsentFixture(base, reply) : null;
  const transmissionFixture = process.argv.includes("--form-transmission-fixtures") ? createFormTransmissionFixture(base, reply) : null;

  const privacyNoticeFixture = process.argv.includes("--privacy-notice-fixtures") ? createPrivacyNoticeFixture(base, reply) : null;

  function embedOriginFor(host, port) {
    return new RegExp(`^forms-[a-f0-9]{8}\\.fixture\\.test:${port}$`).test(host ?? "")
      ? "https://" + host.replace(/^forms-/, "embed-") : null;
  }

  function addForm(page, html, embedOrigin, trustedLocalFixture) {
    const clean = page === "clean";
    const form = clean ? `
      <section aria-labelledby="local-form-title">
        <h2 id="local-form-title">Synthetic contact form</h2>
        <p>Use <code>visitor@example.test</code> and dummy text. The fixture discards submissions.</p>
        <form name="synthetic-contact-clean" method="post" action="${cleanAction}" aria-label="Synthetic contact form, clean control">
          <p id="local-required-legend">Fields marked * are required.</p>
          <p><label for="local-email">Email address *</label>
            <input id="local-email" name="email" type="email" required aria-describedby="local-required-legend"></p>
          <p><label for="local-note">Demo request (optional)</label>
            <textarea id="local-note" name="note" maxlength="120" aria-describedby="local-note-help"></textarea>
            <small id="local-note-help">Briefly describe the pretend request in up to 120 characters. Use only dummy text.</small></p>
          <fieldset><legend>Optional updates</legend>
            <label><input type="checkbox" name="product-updates" value="yes"> Product demo emails</label>
            <label><input type="checkbox" name="event-updates" value="yes"> Synthetic event emails</label>
          </fieldset>
          <p>The ErgoVeritas fixture uses these test inputs to demonstrate contact handling.
            <a href="${noticePath}">Synthetic contact privacy notice</a></p>
          <button type="submit">Send synthetic request</button>
        </form>
      </section>` : `
      <section aria-labelledby="local-form-title">
        <h2 id="local-form-title">Synthetic contact form</h2>
        <p>Use dummy inputs only. The fixture discards submissions.</p>
        <form name="synthetic-contact-dirty" method="post" action="${dirtyAction}" novalidate aria-label="Synthetic contact form, dirty case">
          <p id="local-required-legend">Fields marked * are required.</p>
          <p><label for="local-email">Email address *</label>
            <input id="local-email" name="email" type="email" required aria-describedby="local-required-legend"></p>
          <p><label for="local-note">Other information *</label>
            <textarea id="local-note" name="note"></textarea></p>
          <p><label><input type="checkbox" name="product-updates" value="yes" checked> Product demo emails</label></p>
          <button type="submit">Send synthetic request</button>
        </form>
      </section>`;
    const document = html.replace("form-action 'none'", embedOrigin
      ? `form-action 'self'; frame-src ${embedOrigin}` : "form-action 'self'");
    const extra = embedOrigin ? `
      <section aria-label="Synthetic media" data-local-embed="${embedOrigin + embedPath}" data-early="${!clean}">
        <button type="button" id="local-embed-options">Show media options</button>
        <div id="local-embed-details" hidden>
          ${clean ? '<p id="local-embed-notice">The preview comes from ErgoVeritas Synthetic Media on a separate origin. Loading it sends a request to that origin, which receives ordinary connection information such as the browser IP address.</p>' : '<p id="local-embed-notice">Ready to view the preview.</p>'}
          <button type="button" id="local-embed-load">Load media preview</button>
        </div>
        <div id="local-embed-slot"></div>
      </section>
      <section aria-label="Synthetic upload">
        <h2>${clean ? "Synthetic application attachment" : "Synthetic upload comparison"}</h2>
        <form name="synthetic-upload-${page}" aria-label="Synthetic upload, ${page}"${clean ? ' aria-describedby="local-sensitive-upload"' : ""} method="post"
          action="${uploadRoot + page}" enctype="multipart/form-data">
          ${clean ? '<p>This synthetic application upload uses a dummy attachment to verify file format and size checks. Do not include real or sensitive documents.</p>' : '<p>Upload a dummy file.</p>'}
          <label for="local-attachment">Dummy attachment</label>
          <input id="local-attachment" name="attachment" type="file"${clean ? ' accept=".txt,text/plain" aria-describedby="local-upload-limits"' : ""} required>
          ${clean ? '<p id="local-upload-limits">Upload TXT files up to 1 KB.</p><p id="local-sensitive-upload"><strong>Sensitive documents.</strong> Use dummy files only. Do not attach identity, medical, or financial documents. The fixture rejects a dummy file marked as sensitive and discards its contents.</p><p><strong>Privacy notice for synthetic applicants.</strong> The fixture uses the file to validate format and size, discards it when the request ends, and keeps no copy.</p>' : ""}
          <button type="submit">Send dummy attachment</button>
          <output id="local-upload-result" aria-live="polite"></output>
        </form>
      </section>
      <script defer src="${addonScript}"></script>` : "";
    const consent = trustedLocalFixture && consentFixture ? consentFixture.markup(page) : "";
    const transmission = trustedLocalFixture && transmissionFixture ? transmissionFixture.markup(page) : "";
    const notice = trustedLocalFixture && privacyNoticeFixture ? privacyNoticeFixture.markup(page) : "";
    return document.replace("</main>", form + extra + consent + transmission + notice + "</main>");
  }

  function reply(request, response, status, contentType, body, headers = {}) {
    response.writeHead(status, { "Content-Type": contentType, "Cache-Control": "no-store", ...headers });
    response.end(request.method === "HEAD" ? undefined : body);
    return true;
  }

  async function handle(request, response, url, configureStorage) {
    if (url.search) return false;
    const host = request.headers.host ?? "";
    const port = Number(host.split(":").at(-1));
    if (request.socket.encrypted && consentFixture && embedOriginFor(host, port) &&
        await consentFixture.handle(request, response, url)) return true;
    if (request.socket.encrypted && transmissionFixture && embedOriginFor(host, port) &&
        await transmissionFixture.handle(request, response, url)) return true;
    if (request.socket.encrypted && privacyNoticeFixture && embedOriginFor(host, port) &&
        privacyNoticeFixture.handle(request, response, url)) return true;
    const extras = request.socket.encrypted && process.argv.includes("--embed-upload-fixtures");
    const embedOrigin = extras && embedOriginFor(host, port);
    if (extras && url.pathname === embedPath && /^embed-[a-f0-9]{8}\.fixture\.test:\d+$/.test(host) && request.method === "GET") {
      const parentOrigin = "https://" + host.replace(/^embed-/, "forms-");
      return reply(request, response, 200, htmlType,
        '<!doctype html><html lang="en"><title>Synthetic media preview</title><meta name="fixture-provider" content="ErgoVeritas Synthetic Media"><p>Inert media preview</p></html>',
        { "Content-Security-Policy": `default-src 'none'; frame-ancestors ${parentOrigin}` });
    }
    if (embedOrigin && url.pathname === addonScript && request.method === "GET") {
      return reply(request, response, 200, "text/javascript; charset=utf-8", `
        const embed = document.querySelector("[data-local-embed]");
        function loadPreview() {
          const slot = document.querySelector("#local-embed-slot");
          if (slot.firstElementChild) return;
          const frame = document.createElement("iframe");
          frame.title = "Synthetic media preview";
          frame.src = embed.dataset.localEmbed;
          slot.append(frame);
        }
        document.querySelector("#local-embed-options").addEventListener("click", () => {
          document.querySelector("#local-embed-details").hidden = false;
        });
        document.querySelector("#local-embed-load").addEventListener("click", loadPreview);
        if (embed.dataset.early === "true") loadPreview();
        const upload = document.querySelector("[name^=synthetic-upload-]");
        upload.addEventListener("submit", async event => {
          event.preventDefault();
          const result = document.querySelector("#local-upload-result");
          result.textContent = "Sending";
          const response = await fetch(upload.action, {
            method: "POST", body: new FormData(upload), redirect: "error",
          });
          result.textContent = await response.text();
        });`);
    }
    if (embedOrigin && [uploadRoot + "clean", uploadRoot + "dirty"].includes(url.pathname) && request.method === "POST") {
      const contentType = request.headers["content-type"] ?? "";
      if (!contentType.startsWith("multipart/form-data; boundary=")) return reply(request, response, 415, "text/plain", "Fixture expects a multipart attachment.");
      const chunks = [];
      let bytes = 0;
      try {
        for await (const chunk of request.iterator({ destroyOnReturn: false })) {
          bytes += chunk.length;
          if (bytes > 4096) {
            request.resume();
            return reply(request, response, 413, "text/plain", "Fixture request too large.", { Connection: "close" });
          }
          chunks.push(chunk);
        }
        const parts = await new Response(Buffer.concat(chunks), { headers: { "Content-Type": contentType } }).formData();
        const attachments = parts.getAll("attachment");
        const [file] = attachments;
        if (attachments.length !== 1 || !file || typeof file === "string" || !file.size) {
          return reply(request, response, 400, "text/plain", "Expected one dummy attachment.");
        }
        if (url.pathname === uploadRoot + "clean") {
          if (file.type !== "text/plain" || !/\.txt$/i.test(file.name)) {
            return reply(request, response, 415, "text/plain", "Choose a TXT file.");
          }
          if (file.size > 1024) return reply(request, response, 413, "text/plain", "Choose a file up to 1 KB.");
          const marker = "CERTSCORE_DUMMY_SENSITIVE_DOCUMENT\n";
          if (await file.slice(0, marker.length).text() === marker) {
            return reply(request, response, 422, "text/plain", "Sensitive dummy attachment rejected and discarded.");
          }
        }
        return reply(request, response, 200, "text/plain", "Dummy attachment received and discarded.");
      } catch {
        return reply(request, response, 400, "text/plain", "Invalid fixture attachment.");
      }
    }
    if (url.pathname === cleanAction || url.pathname === dirtyAction) {
      if (request.method !== "POST") {
        return reply(request, response, 405, "text/plain", "Submit using POST.", { Allow: "POST" });
      }
      let bytes = 0;
      try {
        for await (const chunk of request.iterator({ destroyOnReturn: false })) {
          bytes += chunk.length;
          if (bytes > maxFormBytes) {
            request.resume();
            return reply(request, response, 413, "text/plain", "Fixture request too large.", { Connection: "close" });
          }
        }
      } catch {
        return true;
      }
      return reply(request, response, 200, htmlType,
        '<!doctype html><html lang="en"><title>Synthetic request received</title><main><h1>Synthetic request received</h1><p>Submitted values were discarded.</p></main></html>',
        { "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" });
    }

    if (request.method !== "GET" && request.method !== "HEAD") return false;
    if (url.pathname === noticePath) {
      return reply(request, response, 200, htmlType, `<!doctype html><html lang="en"><title>Synthetic contact privacy notice</title>
        <main><h1>Synthetic contact privacy notice</h1>
        <section>
          <h2>Synthetic contact form, clean control</h2>
          <p>ErgoVeritas operates this local fixture. The Email address and optional Demo request fields demonstrate how a contact request is handled.</p>
          <p>Product demo emails and Synthetic event emails are independent optional selections that demonstrate how subscription choices are submitted.</p>
          <p>Use fictional test values. The fixture discards the POST body, sends no email, and has no downstream processors.</p>
        </section></main></html>`,
        { "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" });
    }
    if (url.pathname === markerPath) {
      return reply(request, response, 200, "image/svg+xml",
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="teal"/></svg>');
    }
    if (url.pathname !== runtimePath && url.pathname !== reportOnlyPath) return false;

    const enforced = url.pathname === runtimePath;
    const html = configureStorage(renderPage("runtime-transport"))
      .replace(/^\s*<meta http-equiv="Content-Security-Policy"[^\n]*\n/m, "")
      .replace("</main>", `<p>Local security case: ${enforced ? "enforced policy" : "report-only policy"}.
        <img id="local-csp-marker" alt="Inert CSP marker" src="${markerPath}"></p></main>`);
    const headers = enforced ? {
      "Content-Security-Policy": runtimePolicy,
      "Strict-Transport-Security": "max-age=31536000",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Set-Cookie": `ergo_fixture_session=synthetic; Path=${runtimePath}; Secure; HttpOnly; SameSite=Lax`,
    } : {
      "Content-Security-Policy-Report-Only": runtimePolicy,
      "Strict-Transport-Security": "max-age=300",
      "Server": "ErgoVeritas-Fixture/1.0",
      "Set-Cookie": `ergo_fixture_session_relaxed=synthetic; Path=${reportOnlyPath}`,
    };
    return reply(request, response, 200, htmlType, html, headers);
  }

  return {
    embedOriginFor,
    isFormPage: path => path === base + "clean.html" || path === base + "dirty.html",
    addForm,
    handle,
  };
}
