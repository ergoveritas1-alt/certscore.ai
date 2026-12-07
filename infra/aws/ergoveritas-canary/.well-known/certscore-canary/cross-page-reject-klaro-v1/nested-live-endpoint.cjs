const { timingSafeEqual } = require("node:crypto");
const { setTimeout: sleep } = require("node:timers/promises");

const pageOrigin = "https://www.ergoveritas.com";
const childOrigin = "https://d3o6ltn0513iqg.cloudfront.net";
const prefix = "/.well-known/certscore-canary/cross-page-reject-klaro-v1/nested-v1/";
const variants = ["analytics", "earlier-analytics", "quiet-analytics"];
const earlierDelayMs = 10_000;

function response(statusCode, contentType, body, headers = {}) {
  return { statusCode, body, headers: {
    "content-type": contentType,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex, nofollow",
    ...headers,
  } };
}

exports.handler = async event => {
  const method = event.requestContext?.http?.method;
  const path = event.rawPath;
  const supplied = Buffer.from(event.headers?.["x-ergo-nested-proof"] ?? "");
  const expected = Buffer.from(process.env.FIXTURE_PROOF ?? "");
  if (method !== "GET" || !path?.startsWith(prefix) || event.rawQueryString ||
      expected.length !== 64 || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return response(404, "text/plain", "Unknown fixture");
  }
  const resource = path.slice(prefix.length);
  for (const variant of variants) {
    if (resource === variant + "-parent.html") {
      return response(200, "text/html; charset=utf-8",
        `<!doctype html><html lang="en"><title>Synthetic parent frame</title><iframe title="Synthetic cross-origin child" src="${childOrigin}${prefix}${variant}-frame.html"></iframe></html>`,
        { "content-security-policy": `default-src 'none'; frame-src ${childOrigin}; frame-ancestors ${pageOrigin}` });
    }
    if (resource === variant + "-frame.html") {
      return response(200, "text/html; charset=utf-8",
        `<!doctype html><html lang="en"><title>Synthetic child frame</title><body data-fixture-resource="${variant}"><script defer src="${prefix}analytics-frame.js"></script></body></html>`,
        { "content-security-policy": `default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors ${pageOrigin}` });
    }
  }
  if (resource === "analytics-frame.js") {
    return response(200, "application/javascript", `
      const variant = document.body.dataset.fixtureResource;
      if (variant !== "quiet-analytics") setTimeout(() => {
        fetch(${JSON.stringify(prefix)} + variant + ".json", {
          credentials: "omit", redirect: "error", keepalive: variant === "earlier-analytics",
        }).then(result => result.json()).catch(() => {});
      }, 450);`);
  }
  if (!["analytics.json", "earlier-analytics.json"].includes(resource)) {
    return response(404, "text/plain", "Unknown fixture");
  }
  const startedAtMs = Date.now();
  const requestId = event.requestContext.requestId;
  if (resource === "earlier-analytics.json") await sleep(earlierDelayMs);
  const respondedAtMs = Date.now();
  console.log(JSON.stringify({ requestId, resource, startedAtMs, respondedAtMs }));
  return response(200, "application/json", JSON.stringify({ synthetic: true }), {
    "access-control-allow-origin": pageOrigin,
    "x-ergo-nested-request": requestId,
    "x-ergo-nested-start-ms": String(startedAtMs),
    "x-ergo-nested-response-ms": String(respondedAtMs),
    "access-control-expose-headers": "x-ergo-nested-request, x-ergo-nested-start-ms, x-ergo-nested-response-ms",
  });
};
