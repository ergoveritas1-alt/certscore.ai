import { createServer } from "node:http";

const route = "/fixture/form-minimization/";
const noteLimit = 120;
const records = new Map([["DEMO-01", "fixture-available"], ["DEMO-02", "fixture-unavailable"]]);

function renderForm(clean) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Dummy availability lookup</title>
    <main><h1>Check dummy item availability</h1><p>Use the fictional catalog references DEMO-01 or DEMO-02. Use dummy text only.</p>
      <form aria-label="Dummy availability lookup" method="post" action="${route}lookup">
        <label>Demo item reference <input name="reference" required></label>
        ${clean ? "" : '<label>Contact alias <input name="alias" required></label>'}
        <label for="note">${clean ? "Optional availability question" : "Other information"}</label>
        <textarea name="note" id="note"${clean ? ` maxlength="${noteLimit}" aria-describedby="note-help"` : ""}></textarea>
        ${clean ? `<p id="note-help">Use up to ${noteLimit} characters for a dummy question about this item's availability. Leave it blank for a lookup only.</p>` : ""}
        <button type="submit">Look up dummy item</button>
      </form>
    </main></html>`;
}

export async function startLocalFormMinimizationFixture(variant) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      process.env.AWS_LAMBDA_FUNCTION_NAME || !["clean", "dirty"].includes(variant)) {
    throw new Error("Expected the local form minimization fixture");
  }
  const clean = variant === "clean";
  const server = createServer(async (request, response) => {
    const send = (status, contentType, body) => response.writeHead(status, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    }).end(body);
    const json = (status, body) => send(status, "application/json", JSON.stringify(body));
    if (request.method === "GET" && request.url === route) return send(200, "text/html; charset=utf-8", renderForm(clean));
    if (request.method !== "POST" || request.url !== route + "lookup" ||
        !request.headers["content-type"]?.startsWith("application/x-www-form-urlencoded")) return json(404, { status: "unknown_route" });

    let body = "";
    try {
      for await (const chunk of request) {
        if (body.length + chunk.length > 512) return json(413, { status: "fixture_body_limit" });
        body += chunk.toString("utf8");
      }
    } catch {
      response.destroy();
      return;
    }
    const fields = new URLSearchParams(body);
    const result = records.get(fields.get("reference"));
    const note = fields.get("note") ?? "";
    if (!result) return json(422, { status: "unknown_fixture_reference" });
    if (clean && note.length > noteLimit) return json(422, { status: "fixture_note_limit" });
    // The dummy lookup uses only the reference. Keep lengths and names, never submitted values.
    return json(200, { result, noteLength: note.length, receivedFields: [...fields.keys()].sort() });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}${route}`,
    close: () => {
      server.closeAllConnections();
      return new Promise(resolve => server.close(resolve));
    },
  };
}
