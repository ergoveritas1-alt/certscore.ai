import { createServer } from "node:http";

const fixtures = {
  clean: { label: "A_clean", joomla: "6.2.2", php: "8.5.13", vue: "3.5.47" },
  dirty: { label: "A_dirty", joomla: "3.10.11", php: "7.4.29", vue: "2.7.16" },
};

export async function startLocalSoftwareVersionFixture(variant) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    throw new Error("The software version fixture is local only.");
  }
  if (!Object.hasOwn(fixtures, variant)) throw new Error("Choose clean or dirty.");
  const { label, joomla, php, vue } = fixtures[variant];
  const cmsAsset = "/media/system/js/core.min.js";
  const libraryAsset = `/assets/vue@${vue}/dist/${variant === "clean" ? "vue.global.js" : "vue.js"}`;
  const server = createServer((request, response) => {
    if (request.method === "GET" && request.url === "/") {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'",
        "X-Content-Type-Options": "nosniff",
        "X-Powered-By": `PHP/${php}`,
      });
      response.end(`<!doctype html><html lang="en"><head><meta charset="utf-8">
        <title>${label} software inventory</title>
        <meta name="generator" content="Joomla! ${joomla}">
        <meta name="generator" content="Vue ${vue}">
        <script src="${cmsAsset}" defer></script>
        <script src="${libraryAsset}" defer></script>
        </head><body><main><h1>${label} software inventory</h1>
        <p>Synthetic version declarations for a local scanner check. The scripts are inert markers.
        Joomla, PHP and Vue are not installed or running on this fixture.</p></main></body></html>`);
    } else if (request.method === "GET" && [cmsAsset, libraryAsset].includes(request.url)) {
      response.writeHead(200, { "Content-Type": "text/javascript", "X-Content-Type-Options": "nosniff" });
      response.end("/* Synthetic scanner marker. Contains no vendor code. */");
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => {
      server.closeAllConnections();
      return new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    },
  };
}
