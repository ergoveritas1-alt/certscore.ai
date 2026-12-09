import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";

const prefix = "/fixture/external-resources/";
const assets = new Map([
  ["client.js", ["text/javascript", 'document.body.dataset.fixtureScript = "loaded";']],
  ["style.css", ["text/css", "#external-proof { color: rgb(12, 90, 40); }"]],
  ["frame.html", ["text/html", "<!doctype html><title>Synthetic external frame</title><p>Frame loaded.</p>"]],
]);

async function bind(server) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return server.address().port;
}

function close(server) {
  if (!server.listening) return Promise.resolve();
  server.closeAllConnections();
  return new Promise(resolve => server.close(resolve));
}

export async function startLocalExternalResourceFixture({ variant, pageHost, assetHost, key, cert }) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      process.env.AWS_LAMBDA_FUNCTION_NAME || !["clean", "dirty"].includes(variant) ||
      !/^page-[a-f0-9]{8}\.fixture\.test$/.test(pageHost) || assetHost !== pageHost.replace("page-", "assets-")) {
    throw new Error("Expected the isolated external resource fixture");
  }
  const clean = variant === "clean";
  function assetHandler(request, response) {
    const asset = request.method === "GET" && request.url?.startsWith(prefix) && assets.get(request.url.slice(prefix.length));
    if (!asset) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": asset[0], "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }).end(asset[1]);
  }
  const secureAssets = createHttpsServer({ key, cert }, assetHandler);
  const insecureAssets = createHttpServer(assetHandler);
  let pageServer;
  try {
    const secureOrigin = `https://${assetHost}:${await bind(secureAssets)}`;
    const insecureOrigin = clean ? null : `http://${assetHost}:${await bind(insecureAssets)}`;
    const scriptOrigin = insecureOrigin ?? secureOrigin;
    const pageHandler = (request, response) => {
      if (request.method !== "GET" || request.url !== prefix) return response.writeHead(404).end();
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy": `default-src 'none'; script-src ${scriptOrigin}; style-src ${secureOrigin}; frame-src ${scriptOrigin}; base-uri 'none'`,
      }).end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>External resource fixture</title>
        <link rel="stylesheet" href="${secureOrigin}${prefix}style.css">
        <body><h1 id="external-proof">External resource fixture</h1>
        <iframe title="Synthetic external frame" src="${scriptOrigin}${prefix}frame.html"></iframe>
        <script defer src="${scriptOrigin}${prefix}client.js"></script></body></html>`);
    };
    pageServer = clean ? createHttpsServer({ key, cert }, pageHandler) : createHttpServer(pageHandler);
    return {
      url: `${clean ? "https" : "http"}://${pageHost}:${await bind(pageServer)}${prefix}`,
      assets: {
        script: scriptOrigin + prefix + "client.js",
        stylesheet: secureOrigin + prefix + "style.css",
        iframe: scriptOrigin + prefix + "frame.html",
      },
      close: () => Promise.all([close(pageServer), close(secureAssets), close(insecureAssets)]),
    };
  } catch (error) {
    await Promise.all([pageServer && close(pageServer), close(secureAssets), close(insecureAssets)]);
    throw error;
  }
}
