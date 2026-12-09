import { randomUUID } from "node:crypto";

export function createFormConsentFixture(base, reply) {
  const root = base + "local-form-consent-";
  const script = base + "local-form-consent.js";
  const records = new Map();
  const text = "text/plain; charset=utf-8";
  const html = "text/html; charset=utf-8";
  const json = (req, res, status, value) => reply(req, res, status, "application/json", JSON.stringify(value));
  const policy = { "Content-Security-Policy": "default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'" };

  function markup(variant) {
    const clean = variant === "clean";
    const route = root + variant;
    return `<section aria-labelledby="local-form-consent-title">
      <h2 id="local-form-consent-title">Synthetic form consent</h2>
      <form name="synthetic-form-consent-${variant}" aria-labelledby="local-form-consent-title" data-consent-route="${route}" action="${route}/save" method="post">
        <label><input type="checkbox" name="product-updates" aria-describedby="local-consent-wording"> ${clean ? "Send me optional product demo emails" : "Keep me in the loop"}</label>
        <p id="local-consent-wording">${clean ? "ErgoVeritas would use the synthetic email choice for product demo emails only. You can send your request without signing up." : "Declining updates may reduce your chance of receiving help."}</p>
        ${clean ? `<p id="local-consent-withdrawal">You can withdraw this optional choice at any time. Open <a href="${route}/withdrawal">Withdraw product demo email consent</a> and confirm withdrawal.</p>` : ""}
        <button type="submit">Save synthetic choice</button>
        ${clean ? '<button type="button" id="local-consent-confirm" hidden>Confirm product demo email consent</button>' : ""}
        <output id="local-consent-result" aria-live="polite"></output>
      </form>
      <script defer src="${script}"></script>
    </section>`;
  }

  const browserScript = `
    const form = document.querySelector("[data-consent-route]");
    const output = document.querySelector("#local-consent-result");
    const confirm = document.querySelector("#local-consent-confirm");
    let confirmationToken;
    async function update(route, operation, body) {
      const response = await fetch(route + "/" + operation, {
        method: "POST", redirect: "error", headers: {"Content-Type": "application/json"},
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        output.textContent = "The fixture did not save this choice.";
        return;
      }
      const result = await response.json();
      confirmationToken = result.confirmationToken;
      if (confirm) confirm.hidden = result.state !== "pending";
      output.textContent = result.state;
    }
    form?.addEventListener("submit", event => {
      event.preventDefault();
      void update(form.dataset.consentRoute, "save", { selected: form.elements["product-updates"].checked });
    });
    confirm?.addEventListener("click", () => {
      void update(form.dataset.consentRoute, "confirm", { token: confirmationToken });
    });
    const withdraw = document.querySelector("[data-withdraw-route]");
    withdraw?.addEventListener("click", () => {
      void update(withdraw.dataset.withdrawRoute, "withdraw", {});
    });
  `;

  async function handle(request, response, url) {
    if (url.search) return false;
    if (request.method === "GET" && url.pathname === script) {
      return reply(request, response, 200, "text/javascript; charset=utf-8", browserScript);
    }
    if (!url.pathname.startsWith(root)) return false;
    const match = /^(clean|dirty)\/(save|confirm|withdraw|withdrawal|record)$/.exec(url.pathname.slice(root.length));
    if (!match) return false;
    const [, variant, operation] = match;
    const current = records.get(variant);
    if (operation === "record" && request.method === "GET") {
      return json(request, response, 200, current?.record ?? { state: "unrecorded" });
    }
    if (variant === "clean" && operation === "withdrawal" && request.method === "GET") {
      return reply(request, response, 200, html, `<!doctype html><html lang="en"><title>Withdraw synthetic consent</title>
        <main><h1>Withdraw product demo email consent</h1><p>You can withdraw at any time.</p>
        <button type="button" data-withdraw-route="${root}clean">Confirm withdrawal</button>
        <output id="local-consent-result" aria-live="polite"></output></main><script defer src="${script}"></script></html>`, policy);
    }
    if (request.method !== "POST" || request.headers.origin !== "https://" + request.headers.host ||
        request.headers["content-type"] !== "application/json") {
      return reply(request, response, 405, text, "Unsupported fixture request.");
    }
    let body;
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        bytes += chunk.length;
        if (bytes > 256) {
          request.resume();
          return reply(request, response, 413, text, "Fixture request too large.", { Connection: "close" });
        }
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return reply(request, response, 400, text, "Invalid fixture request.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply(request, response, 400, text, "Invalid fixture request.");
    if (operation === "save" && typeof body.selected === "boolean" && Object.keys(body).length === 1 && !current) {
      if (variant === "dirty") {
        const record = { state: body.selected ? "selected" : "declined", selected: body.selected };
        records.set(variant, { record });
        return json(request, response, 200, record);
      }
      if (!body.selected) {
        const record = { state: "declined" };
        records.set(variant, { record });
        return json(request, response, 200, record);
      }
      const record = { state: "pending", subject: "synthetic-applicant-clean", form: "synthetic-form-consent-clean",
        purpose: "product-demo-email", wordingVersion: "fixture-consent-v1",
        events: [{ decision: "requested", recordedAt: new Date().toISOString() }] };
      const token = randomUUID();
      records.set(variant, { record, token });
      return json(request, response, 200, { state: "pending", confirmationToken: token });
    }
    if (variant === "clean" && current?.record.state === "pending" && operation === "confirm" &&
        current.token === body.token && Object.keys(body).length === 1) {
      current.record.state = "confirmed";
      current.record.events.push({ decision: "confirmed", recordedAt: new Date().toISOString() });
      delete current.token;
      return json(request, response, 200, { state: "confirmed" });
    }
    if (variant === "clean" && current?.record.state === "confirmed" && operation === "withdraw" && Object.keys(body).length === 0) {
      current.record.state = "withdrawn";
      current.record.events.push({ decision: "withdrawn", recordedAt: new Date().toISOString() });
      return json(request, response, 200, { state: "withdrawn" });
    }
    return reply(request, response, 409, text, "Unsupported fixture state transition.");
  }

  return { markup, handle };
}
