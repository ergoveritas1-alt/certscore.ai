import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { chromium, type Page } from "playwright";
import { classifyConsentControlLabel, OSANO_STORAGE_PREFERENCES_OBSERVATION_RECIPE } from "@certscore/contracts";
import { captureConsentControlGeometry, type ConsentControlGeometryArtifact } from "./consent-control-geometry.js";

test("Osano Storage Preferences is observation-only and requires the bound recipe", () => {
  const input = { label: "Storage Preferences", hasConsentContext: true, linkDestination: "same_document" as const };
  assert.equal(classifyConsentControlLabel(input).intent, "unknown");
  const bound = { ...input, observationRecipe: OSANO_STORAGE_PREFERENCES_OBSERVATION_RECIPE };
  assert.equal(classifyConsentControlLabel(bound).intent, "options");
  assert.equal(classifyConsentControlLabel({ ...bound, usage: "action" }).intent, "unknown");
  assert.equal(classifyConsentControlLabel({ ...bound, label: "Storage Preferences for this account" }).intent, "unknown");
});

test("passive Osano banner capture recognizes the link without opening its drawer", async () => {
  const browser = await chromium.launch({ headless: true });
  const url = "https://osano-options.test/";
  try {
    const page = await browser.newPage();
    await page.route("**/*", (route) => route.request().url() === url ? route.fulfill({
      contentType: "text/html",
      body: `<script type="application/json" src="https://cmp.osano.com/offline-fixture/osano.js"></script>
        <script>
          window.drawerCalls = 0;
          window.Osano = {cm:{showDrawer(){window.drawerCalls++;}}};
        </script>
        <div class="osano-cm-window">
          <div class="osano-cm-dialog" role="dialog" aria-label="Cookie Consent Banner">
            <div class="osano-cm-dialog__content">
              <p>We use cookies for analytics. Choose your preferences.</p>
              <p class="osano-cm-content__drawer-links"><a class="osano-cm-link--type_manage" href="${url}" onclick="Osano.cm.showDrawer()">Storage Preferences</a></p>
            </div>
            <button class="osano-cm-accept-all">Accept All</button><button class="osano-cm-deny-all">Reject All</button>
          </div>
        </div>`
    }) : route.abort());
    await page.goto(url);
    const documentIdentity = { source: "cdp_loader_id", token: "osano-fixture-loader" } as const;
    const read = () => captureConsentControlGeometry(page, { documentIdentity });
    const geometry = await read();
    const options = geometry.candidates.find((candidate) => candidate.label === "Storage Preferences");
    assert.equal(options?.actionType, "manage_preferences");
    assert.equal(options.decisionStatus, "confirmed_visible");
    assert.equal(options.placementType, "first_layer_body");
    assert.ok(options.classifierReasonCodes.includes("observation_only_label"));
    assert.equal(geometry.summary.firstLayerOptions, true);
    assert.equal((await captureConsentControlGeometry(page)).summary.firstLayerOptions, false);

    const link = page.locator("a");
    await link.evaluate((node) => node.setAttribute("href", "/privacy"));
    assert.equal((await read()).summary.firstLayerOptions, false);
    await link.evaluate((node) => {
      node.setAttribute("href", "#");
      (node as HTMLElement).style.visibility = "hidden";
    });
    assert.equal((await read()).summary.firstLayerOptions, false);
    await link.evaluate((node) => {
      (node as HTMLElement).style.visibility = "visible";
      node.parentElement!.className = "unbound-links";
    });
    assert.equal((await read()).summary.firstLayerOptions, false);
    assert.equal(await page.evaluate(() => Reflect.get(window, "drawerCalls")), 0);
  } finally {
    await browser.close();
  }
});

const armorAllDir = process.env.CERTSCORE_ARMOR_ALL_RETAINED_DIR;
for (const fixture of [
  {
    site: "Energizer", stable: true, file: process.env.CERTSCORE_ENERGIZER_RETAINED_GEOMETRY,
    sha256: "894c17ce1e98602fbb9655f9409aafd7b451d2c1bd81e548238da9625f3289e1",
  },
  {
    site: "Armor All", stable: false, file: armorAllDir ? path.join(armorAllDir, "geometry.json") : undefined,
    sha256: "0833f7e110256e44e2fda08a642d31485c15254c39c2164cc4208bf67673e3a4",
  },
]) {
  test(`retained ${fixture.site} Osano capture replays Options without a browser or live visit`, { skip: !fixture.file }, async () => {
    const bytes = await readFile(fixture.file!);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), fixture.sha256);
    const retained = JSON.parse(bytes.toString("utf8")) as ConsentControlGeometryArtifact;
    assert.equal(retained.summary.firstLayerOptions, false);
    const storage = retained.candidates.find((candidate) => candidate.label === "Storage Preferences");
    assert.ok(storage);
    assert.equal(storage.decisionStatus, "ambiguous");
    const container = retained.containers.find((entry) => entry.containerId === storage.containerId);
    const linkHref = container?.htmlExcerpt.match(/href="([^"]+)" class="[^"\n]*osano-cm-link--type_manage\b[^"\n]*"[^>]*>(?:<!--[^]*?-->)?Storage Preferences<\/a>/u)?.[1];
    assert.equal(linkHref, retained.pageUrl);
    assert.equal(storage.selectorHint, "p.osano-cm-content__drawer-links a");
    assert.equal(container?.selectorHint, 'div[aria-label="Cookie Consent Banner"] div.osano-cm-dialog__content');
    assert.ok(retained.containers.some((entry) => entry.role === "dialog" &&
      entry.ariaLabel === "Cookie Consent Banner" && entry.classes?.split(/\s+/).includes("osano-cm-dialog")));
    assert.ok(retained.candidates.every((candidate) => candidate.frameContext.frameKind === "main_frame"));
    const coverage = retained.controlInspection?.captureCoverage;
    assert.ok(coverage?.mainFrameAvailable);
    assert.equal(coverage.documentAndFramesStable, fixture.stable);

    // Restore the input shape from the checksum-verified geometry. The evaluator
    // returns data only, so the replay cannot open a browser or contact the site.
    const raw = {
      inventoryLimited: coverage.inventoryTruncated,
      documentReadyState: coverage.documentReadyState,
      pageUrl: retained.pageUrl,
      viewport: retained.viewport,
      scripts: retained.cmp.matchedSignals.filter((signal) => signal.source === "url").map((signal) => signal.value),
      globals: retained.cmp.matchedSignals.filter((signal) => signal.source === "global").map((signal) => signal.value),
      domSelectors: retained.cmp.matchedSignals.filter((signal) => signal.source === "dom").map((signal) => signal.value),
      cookieNames: [],
      textSnippets: [],
      containers: retained.containers,
      candidates: retained.candidates.map((candidate) => {
        const containerIndex = retained.containers.findIndex((entry) => entry.containerId === candidate.containerId);
        return {
          ...candidate,
          frameUrl: candidate.frameContext.frameUrl,
          ...(containerIndex >= 0 ? { containerIndex } : {}),
          contextText: retained.containers[containerIndex]?.textExcerpt ?? "",
          ...(candidate === storage ? { linkHref, osanoStoragePreferencesLink: true } : {})
        };
      }),
    };
    async function replayGeometry(navigating?: "main" | "child") {
      let onNavigation: ((frame: unknown) => void) | undefined;
      const mainFrame = {
        url: () => retained.pageUrl,
        evaluate: async () => {
          if (navigating === "main") onNavigation?.(mainFrame);
          return raw;
        },
      };
      const childFrames = Array.from({ length: coverage.frameCount - 1 }, (_, index) => {
        const frame = {
          url: () => `https://fixture.invalid/frame-${index}`,
          evaluate: async () => {
            if (index === 0 && navigating === "child") onNavigation?.(frame);
            return { ...raw, pageUrl: frame.url(), containers: [], candidates: [],
              scripts: [], globals: [], domSelectors: [] };
          },
        };
        return frame;
      });
      const page = {
        url: () => retained.pageUrl,
        mainFrame: () => mainFrame,
        frames: () => [mainFrame, ...childFrames],
        context: () => ({ cookies: async () => [] }),
        on: (event: string, callback: (frame: unknown) => void) => {
          if (event === "framenavigated") onNavigation = callback;
        },
        off: () => undefined,
      } as unknown as Page;
      return captureConsentControlGeometry(page, { documentIdentity: retained.documentIdentity });
    }
    // The Armor All packet records instability without naming the frame.
    const replay = await replayGeometry(fixture.stable ? undefined : "child");
    assert.equal(replay.summary.firstLayerAccept, retained.summary.firstLayerAccept);
    assert.equal(replay.summary.firstLayerReject, retained.summary.firstLayerReject);
    assert.equal(replay.summary.firstLayerOptions, true);
    assert.equal(replay.controlInspection?.structuralCoverage, retained.controlInspection?.structuralCoverage);
    const resolved = replay.candidates.find((candidate) => candidate.label === storage.label);
    assert.equal(resolved?.actionType, "manage_preferences");
    assert.equal(resolved.decisionStatus, "confirmed_visible");
    assert.equal(resolved.layer, "first_layer");
    assert.deepEqual(resolved.boundingBox, storage.boundingBox);
    assert.equal(replay.candidates.find((candidate) => candidate.label === "Cookie Preferences")?.decisionStatus, "hidden");
    if (!fixture.stable) {
      assert.equal((await replayGeometry("main")).summary.firstLayerOptions, false);
    }
  });
}
