import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { startLocalPublicExposureFixture } from "../infra/aws/ergoveritas-canary/.well-known/certscore-canary/cross-page-reject-klaro-v1/local-public-exposure-fixture.mjs";

const requireScanner = createRequire(new URL("../packages/certscore-scan-core/package.json", import.meta.url));
const { chromium } = requireScanner("playwright");
const { runLocalErgoVeritasPublicExposureObservation } = requireScanner("./src/local-ergoveritas-public-exposure-observation.ts");

const output = process.argv[2];
if (!output) throw new Error("Supply an output path for the local evidence JSON");

const browser = await chromium.launch({ headless: true });
const cases = [];
try {
  for (const variant of ["clean", "dirty"]) {
    const context = await browser.newContext({ serviceWorkers: "block" });
    try {
      const fixture = await startLocalPublicExposureFixture(variant);
      try {
        const observations = await runLocalErgoVeritasPublicExposureObservation({
          request: context.request,
          fixtureUrl: fixture.url,
        });
        const expected = variant === "dirty" ? Array(7).fill("observed")
          : ["restricted", "restricted", "restricted", "restricted", "restricted", "absent_in_fixture", "absent_in_fixture"];
        assert.deepEqual(observations.map(row => row.outcome), expected);
        assert.ok(observations.every(row => row.responses.every(response => response.sha256)));
        const [listing, config, backup, repository, diagnostics, error, source] = observations;
        const exposed = variant === "dirty";
        assert.equal(Boolean(listing.signals.listedEntryVerified), exposed);
        assert.equal(Boolean(config.signals.configurationVerified), exposed);
        assert.equal(Boolean(backup.signals.archiveDecoded), exposed);
        assert.equal(Boolean(backup.signals.fixtureRecordVerified), exposed);
        assert.equal(repository.signals.gitHeadVerified, exposed);
        assert.equal(repository.signals.gitConfigVerified, exposed);
        assert.equal(Boolean(diagnostics.signals.readOnlyDiagnosticsVerified), exposed);
        assert.equal(error.signals.genericError, !exposed);
        assert.equal(source.signals.scriptMarkerPresent, exposed);
        cases.push({ variant: variant === "clean" ? "A_clean" : "A_dirty", observations });
      } finally {
        await fixture.close();
      }
    } finally {
      await context.close();
    }
  }
  await writeFile(output, JSON.stringify({
    verificationId: "localhost-public-exposure-scanner",
    capturedAt: new Date().toISOString(),
    chromium: browser.version(),
    scope: "Fixed loopback canary routes and read-only GETs. Structured configuration, a compressed synthetic backup, disposable Git metadata and read-only diagnostics are checked directly. The source credential check uses a non-authenticating marker.",
    cases,
  }, null, 2) + "\n");
} finally {
  await browser.close();
}
