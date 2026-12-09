import assert from "node:assert/strict";
import test from "node:test";
import { getChunkLoadRecoveryKey, isChunkLoadError, isLocalDevNetworkError } from "./chunk-load-recovery";

test("recognizes stale deployment chunk failures", () => {
  assert.equal(
    isChunkLoadError({
      message:
        "Loading chunk 9072 failed. (error: https://certscore.ai/_next/static/chunks/app/page-old.js?dpl=old)",
      name: "ChunkLoadError"
    }),
    true
  );
  assert.equal(
    isChunkLoadError({ message: "Failed to fetch dynamically imported module", name: "TypeError" }),
    true
  );
});

test("does not classify ordinary application errors as chunk failures", () => {
  assert.equal(isChunkLoadError({ message: "Database request failed", name: "Error" }), false);
});

test("only recovers from generic fetch failures on the local development server", () => {
  const error = { name: "TypeError", message: "network error" };
  assert.equal(isLocalDevNetworkError(error, "localhost", "development"), true);
  assert.equal(isLocalDevNetworkError({ ...error, message: "Failed to fetch" }, "127.0.0.1", "development"), true);
  assert.equal(isLocalDevNetworkError(error, "certscore.ai", "development"), false);
  assert.equal(isLocalDevNetworkError({ ...error, name: "Error" }, "localhost", "development"), false);
  assert.equal(isLocalDevNetworkError({ ...error, message: "User data unavailable" }, "localhost", "development"), false);
  assert.equal(isLocalDevNetworkError(error, "localhost", "production"), false);
});

test("scopes a recovery attempt to the route and failed deployment asset", () => {
  const first = getChunkLoadRecoveryKey(
    {
      message:
        "Loading chunk 9072 failed. (error: https://certscore.ai/_next/static/chunks/app/page-old.js?dpl=old)",
      name: "ChunkLoadError"
    },
    "/app/scans/scan-1"
  );
  const second = getChunkLoadRecoveryKey(
    {
      message:
        "Loading chunk 9072 failed. (error: https://certscore.ai/_next/static/chunks/app/page-new.js?dpl=new)",
      name: "ChunkLoadError"
    },
    "/app/scans/scan-1"
  );

  assert.notEqual(first, second);
  assert.match(first, /^certscore:chunk-load-recovery:\/app\/scans\/scan-1:/);
});
