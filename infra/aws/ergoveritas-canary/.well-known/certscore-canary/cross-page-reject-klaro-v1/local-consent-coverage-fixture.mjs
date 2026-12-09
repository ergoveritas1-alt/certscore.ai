import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const prefix = "/fixture/consent-coverage/";
const assets = ["klaro.js", "fixture.js"];
const optional = ["analytics.json", "advertising.json", "unlisted.json"];

function renderPage(dirty) {
  return `<!doctype html><html lang="en"><meta charset="utf-8">
    <title>Synthetic consent coverage</title>
    <body data-variant="${dirty ? "dirty" : "clean"}">
      <main><h1>Synthetic consent coverage</h1><button id="settings" type="button">Manage consent</button></main>
      <template id="disclosures"><section aria-label="Synthetic service disclosures">
        <p><a href="${prefix}privacy.html">Privacy notice</a></p>
        <table aria-label="Cookie and service disclosures">
          <thead><tr><th>Cookie</th><th>Service</th><th>Provider</th><th>Purpose</th><th>Duration</th></tr></thead>
          <tbody>
            <tr><td>fixture_demo_analytics</td><td>Demo analytics</td><td>Fixture Analytics</td><td>Counts dummy page visits</td><td>1 day</td></tr>
            <tr><td>fixture_demo_advertising</td><td>Demo advertising</td><td>${dirty ? "" : "Fixture Advertising"}</td><td>Receives a dummy ad event</td><td>1 day</td></tr>
          </tbody>
        </table>
      </section></template>
      <script defer src="${prefix}klaro.js"></script><script defer src="${prefix}fixture.js"></script>
    </body></html>`;
}

export async function startLocalConsentCoverageFixture(variant) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API || !["clean", "dirty"].includes(variant)) {
    throw new Error("Expected a local consent fixture variant");
  }
  const dirty = variant === "dirty";
  const [klaro, fixture] = await Promise.all([
    readFile(new URL("../../../../ergoveritas-navigation/consent/klaro-0.7.21.js", import.meta.url)),
    readFile(new URL("./local-consent-coverage-client.js", import.meta.url)),
  ]);
  const pages = new Map([
    ["", ["text/html", renderPage(dirty)]],
    ["return.html", ["text/html", renderPage(dirty)]],
    ["privacy.html", ["text/html", "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Privacy notice</title><h1>Privacy notice</h1><p>Synthetic cookie and service information.</p></html>"]],
    [assets[0], ["text/javascript", klaro]],
    [assets[1], ["text/javascript", fixture]],
    ...optional.map(service => [service, ["application/json", JSON.stringify({ synthetic: true })]]),
  ]);
  const server = createServer((request, response) => {
    const page = request.method === "GET" && request.url?.startsWith(prefix) ? pages.get(request.url.slice(prefix.length)) : null;
    if (!page) return response.writeHead(404).end("Unknown fixture route");
    response.writeHead(200, {
      "Content-Type": page[0],
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
    }).end(page[1]);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}${prefix}`,
    close: () => {
      server.closeAllConnections();
      return new Promise(resolve => server.close(resolve));
    },
  };
}
