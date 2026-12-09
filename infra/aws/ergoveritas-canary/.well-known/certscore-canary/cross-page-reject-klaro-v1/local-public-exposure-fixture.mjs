import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const root = "/fixture/exposure/";
const harmlessScript = "window.fixtureReady = true;";
const syntheticScript = harmlessScript + '\nwindow.fixtureCredentialExample = "SYNTHETIC-NONAUTHENTICATING-FIXTURE";';

// These fixed service settings drive the fixture's own diagnostics response.
const configuration = { fixture: "local-exposure", mode: "demo", readiness: "ready" };
const backup = gzipSync(JSON.stringify({ fixture: "local-exposure", records: [{ id: "fixture-record-01", value: "demo" }] }));
const documents = {
  "documents/": ["text/html", '<h1>Index of fixture documents</h1><a href="readme.txt">readme.txt</a>'],
  "documents/readme.txt": ["text/plain", "Synthetic directory entry."],
};

async function readFixtureRepositoryMetadata() {
  const directory = await mkdtemp(join(tmpdir(), "exposure-canary-git-"));
  try {
    execFileSync("git", ["init", "--quiet", "--bare", "--template=", "--initial-branch=fixture-example", directory], {
      env: { PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" },
      timeout: 5_000,
    });
    return await Promise.all([readFile(join(directory, "HEAD")), readFile(join(directory, "config"))]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function startLocalPublicExposureFixture(variant) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.AWS_LAMBDA_RUNTIME_API) {
    throw new Error("The public exposure fixture is local only.");
  }
  if (!["clean", "dirty"].includes(variant)) throw new Error("Choose clean or dirty.");
  const dirty = variant === "dirty";
  const [head, gitConfig] = await readFixtureRepositoryMetadata();
  const samples = {
    ...documents,
    "configuration.example.json": ["application/json", JSON.stringify(configuration)],
    "backup.example.json.gz": ["application/gzip", backup],
    "repository/HEAD": ["text/plain", head],
    "repository/config": ["text/plain", gitConfig],
    "diagnostics/": ["application/json", JSON.stringify({
      fixture: configuration.fixture, mode: configuration.mode, readiness: configuration.readiness, readOnly: true,
    })],
  };
  const server = createServer((request, response) => {
    const send = (status, contentType, body) => {
      response.writeHead(status, {
        "Content-Type": contentType === "application/gzip" ? contentType : `${contentType}; charset=utf-8`,
        "Content-Length": Buffer.byteLength(body),
        "Content-Security-Policy": "default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      });
      response.end(body);
    };
    if (request.method !== "GET" || !request.url?.startsWith(root)) {
      return send(404, "text/plain", "Fixture route unavailable.");
    }
    const route = request.url.slice(root.length);
    if (route === "") {
      return send(200, "text/html", `<!doctype html><html lang="en"><title>Exposure fixture</title>
        <h1>Local exposure fixture</h1><script src="${root}client.js" defer></script></html>`);
    }
    if (route === "client.js") return send(200, "text/javascript", dirty ? syntheticScript : harmlessScript);
    if (route === "error/") {
      return send(500, "text/plain", dirty
        ? "Synthetic database error\nSynthetic stack trace\n  at fixtureStep (/synthetic/fixture/example.js:1:1)"
        : "The fixture could not complete the request.");
    }
    if (dirty && Object.hasOwn(samples, route)) return send(200, ...samples[route]);
    if (route === "documents/") return send(403, "text/plain", "Directory listing disabled.");
    return send(404, "text/plain", "Fixture route unavailable.");
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}${root}`,
    close: () => {
      server.closeAllConnections();
      return new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    },
  };
}
