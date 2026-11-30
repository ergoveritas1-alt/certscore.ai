import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const tag = readFileSync(new URL("../../../../docs/campaigns/guided-pilot-reddit-tag.html", import.meta.url), "utf8")
  .replace("{{Pilot Reddit Pixel ID}}", "test_pixel")
  .replace(/<\/?script>/g, "");

function dryRun(allowed: boolean) {
  const scripts: HTMLScriptElement[] = [];
  const calls: unknown[][] = [];
  const window = {
    certscoreCanRunPilotRedditTag: () => allowed,
    rdt: undefined as undefined | { sendEvent: (...args: unknown[]) => void }
  };
  const document = {
    createElement: () => ({}),
    head: { appendChild: (script: HTMLScriptElement) => scripts.push(script) }
  };
  return {
    scripts, calls,
    run: () => runInNewContext(tag, { window, document }),
    revoke: () => { allowed = false; },
    simulateSdkLoad: () => {
      assert.ok(window.rdt);
      window.rdt.sendEvent = (...args) => calls.push(args);
      assert.ok(scripts[0]?.onload);
      Reflect.apply(scripts[0].onload, scripts[0], []);
    }
  };
}

test("pilot GTM tag loads the SDK once and sends a standard Lead without metadata", () => {
  const run = dryRun(true);
  run.run();
  run.run();
  assert.equal(run.scripts.length, 1);
  assert.equal(run.scripts[0]?.src, "https://www.redditstatic.com/ads/pixel.js?pixel_id=test_pixel");
  assert.equal(run.scripts[0]?.referrerPolicy, "no-referrer");
  run.simulateSdkLoad();
  assert.deepEqual(run.calls, [["init", "test_pixel"], ["track", "Lead"]]);
});

test("pilot GTM tag makes no Reddit SDK request when consent is denied", () => {
  const run = dryRun(false);
  run.run();
  assert.equal(run.scripts.length, 0);
});

test("revocation during the SDK request suppresses pixel initialization and Lead", () => {
  const run = dryRun(true);
  run.run();
  run.revoke();
  run.simulateSdkLoad();
  assert.deepEqual(run.calls, []);
});
