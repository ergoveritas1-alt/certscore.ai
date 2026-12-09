import { setTimeout as delay } from "node:timers/promises";
import { chromium, type Request } from "playwright";
import {
  independentAnalyticsSelectionSchema, individualSelectionResources, initialIndividualPreferencesSchema,
  KLARO_LOOPBACK_CANARY_PATH, localConsentControlCoverageSchema, type LocalIndividualSelection,
} from "@certscore/contracts";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { observeLocalConsentControlCoverage } from "./local-klaro-consent-control-coverage.js";
import { chromiumLaunchOptions } from "./playwright-runtime.js";
import { isLocalKlaroFixtureHomepage } from "./public-network-guard.js";

type Resource = keyof typeof individualSelectionResources;
type SelectionWindow = Window & {
  klaro?: { getManager: () => { getConsent: (service: string) => boolean } };
  selectionSavedAt?: number;
};

export async function runLocalKlaroIndividualSelection(url: string, callerSignal: AbortSignal): Promise<LocalIndividualSelection> {
  const base = { version: "local_individual_selection.v1" as const, url };
  let initialPreferences: LocalIndividualSelection["initialPreferences"];
  const receiptBase = () => ({ ...base, ...(initialPreferences ? { initialPreferences } : {}) });
  const unavailable = (reason: string) => ({ ...receiptBase(), status: "unavailable" as const, reason });
  if (!isLocalKlaroFixtureHomepage(url)) return unavailable("fixture_out_of_scope");

  const budgetMs = 14_000;
  const observationMs = 3_000;
  const coverageMustOverlap = url.startsWith("https:");
  const deadline = Date.now() + budgetMs;
  const signal = AbortSignal.any([callerSignal, AbortSignal.timeout(budgetMs)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const assetRoot = new URL(KLARO_LOOPBACK_CANARY_PATH, url);
  const resources = new Map(Object.keys(individualSelectionResources).map(resource =>
    [new URL(resource, assetRoot).href, resource as Resource]));
  const assets = new Set([...resources.keys(), ...["klaro-0.7.21.js", "journey.js", "analytics.json"].map(file => new URL(file, assetRoot).href)]);
  let reason = "fixture_unavailable";
  try {
    const launch = chromiumLaunchOptions({ headless: true });
    const browser = await bounded(() => chromium.launch({ ...launch, args: [...(launch.args ?? []), "--no-proxy-server"] }), late => late.close());
    try {
      const context = await bounded(() => browser.newContext({ serviceWorkers: "block" }));
      const page = await bounded(() => context.newPage());
      let navigations = 0;
      let changedDocument = false;
      let blocked = false;
      await bounded(() => context.route("**/*", route => {
        const request = route.request();
        if (!request.redirectedFrom() && request.method() === "GET" && request.frame() === page.mainFrame() &&
            (request.isNavigationRequest() ? request.url() === url && ++navigations === 1 : assets.has(request.url()))) {
          return route.continue();
        }
        blocked = true;
        return route.abort();
      }));
      page.on("framenavigated", frame => {
        if (frame === page.mainFrame() && frame.url() !== url) changedDocument = true;
      });
      const completed: { request: Request; resource: Resource; httpStatus: number }[] = [];
      const pending = new Set<Promise<void>>();
      page.on("requestfinished", request => {
        const resource = resources.get(request.url());
        if (!resource || request.resourceType() !== "fetch" || request.frame() !== page.mainFrame() || pending.size + completed.length >= 24) return;
        const read = request.response().then(response => {
          if (response && !response.fromServiceWorker()) completed.push({ request, resource, httpStatus: response.status() });
        }).catch(() => {});
        pending.add(read);
        void read.finally(() => pending.delete(read));
      });

      const response = await bounded(() => page.goto(url, { waitUntil: "domcontentloaded", timeout: timeout() }));
      if (!response?.ok() || page.url() !== url) return unavailable(reason);
      let controlCoverage: ReturnType<typeof observeLocalConsentControlCoverage> | undefined;
      let overlappingCoverage: Awaited<typeof controlCoverage>;
      if (await bounded(() => page.locator('body[data-fixture-completeness="true"]').count())) {
        const coverageDeadline = coverageMustOverlap ? Math.min(deadline, Date.now() + observationMs) : deadline;
        const coverageSignal = coverageMustOverlap
          ? AbortSignal.any([signal, AbortSignal.timeout(Math.max(1, coverageDeadline - Date.now()))]) : signal;
        controlCoverage = observeLocalConsentControlCoverage(browser, url, assets, coverageDeadline, coverageSignal);
        if (coverageMustOverlap) {
          // Keep HTTPS supplemental checks inside the existing observation without waiting at the end.
          void controlCoverage.then(coverage => { overlappingCoverage = coverage; }, () => {});
        }
      }
      const notice = page.locator("#klaro .cookie-notice");
      await bounded(() => notice.getByText("Cookie settings", { exact: true }).click({ timeout: timeout() }));

      reason = "mixed_choice_unavailable";
      const dialog = page.locator("#klaro .cookie-modal");
      const analytics = dialog.getByRole("checkbox", { name: "Analytics", exact: true });
      const advertising = dialog.getByRole("checkbox", { name: "Advertising", exact: true });
      await bounded(() => advertising.waitFor({ state: "attached", timeout: timeout() }));
      const initial = await bounded(() => dialog.evaluate((panel, expectedUrl) => {
        if (location.href !== expectedUrl) return null;
        const [analytics, advertising, pageview, performance, advertisingService] = [
          "purpose-item-analytics", "purpose-item-advertising", "service-item-fixture-analytics",
          "service-item-fixture-performance", "service-item-fixture-advertising",
        ].map(id => {
          const [input, ...duplicates] = panel.querySelectorAll(`#${id}`);
          return input instanceof HTMLInputElement && input.type === "checkbox" && !duplicates.length ? input.checked : null;
        });
        return {
          capturedAt: new Date().toISOString(),
          categories: { analytics, advertising },
          ...(document.body.dataset.fixtureStarterCmpGranularity === "true" ? { services: {
            pageview, performance, advertising: advertisingService,
          } } : {}),
        };
      }, url));
      const parsedInitial = initialIndividualPreferencesSchema.safeParse(initial);
      if (blocked || changedDocument || !parsedInitial.success) return unavailable(reason);
      initialPreferences = parsedInitial.data;
      if (initialPreferences.categories.analytics || initialPreferences.categories.advertising) return unavailable(reason);
      await bounded(() => dialog.locator('label[for="purpose-item-analytics"]').click({ timeout: timeout() }));
      if (!(await bounded(() => analytics.isChecked())) || await bounded(() => advertising.isChecked())) return unavailable(reason);

      reason = "save_unverified";
      const save = dialog.getByRole("button", { name: "Accept selected", exact: true });
      await bounded(() => save.evaluate(button => {
        const controller = new AbortController();
        window.addEventListener("click", event => {
          if (!event.isTrusted || !event.composedPath().includes(button)) return;
          (window as SelectionWindow).selectionSavedAt = performance.timeOrigin + performance.now();
          controller.abort();
        }, { capture: true, signal: controller.signal });
      }, undefined, { timeout: timeout() }));
      await bounded(() => save.click({ timeout: timeout() }));
      const readback = () => {
        const fixture = window as SelectionWindow;
        const cookie = document.cookie.split(/;\s*/).filter(entry => entry.startsWith("certscore_klaro_fixture="));
        if (!fixture.selectionSavedAt || cookie.length !== 1) return false;
        const saved = JSON.parse(decodeURIComponent(cookie[0]!.slice("certscore_klaro_fixture=".length)));
        const manager = fixture.klaro?.getManager();
        return saved["fixture-analytics"] === true && saved["fixture-advertising"] === false &&
          manager?.getConsent("fixture-analytics") === true && manager.getConsent("fixture-advertising") === false
          ? performance.timeOrigin + performance.now() : false;
      };
      const verifiedAt = await bounded(() => page.evaluate(readback));
      if (!verifiedAt) return unavailable(reason);

      reason = "observation_incomplete";
      await delay(observationMs, undefined, { signal });
      await bounded(() => Promise.all(pending));
      if (blocked || changedDocument || page.url() !== url || !(await bounded(() => page.evaluate(readback)))) return unavailable(reason);
      const requests = completed.flatMap(({ request, resource, httpStatus }) => {
        const offset = request.timing().startTime - verifiedAt;
        return offset >= 0 && offset <= observationMs
          ? [{ resource, httpStatus, afterVerificationMs: Math.round(offset) }] : [];
      }).sort((a, b) => a.afterVerificationMs - b.afterVerificationMs);
      const result = { ...receiptBase(), status: "completed" as const, saved: { analytics: true as const, advertising: false as const }, observationMs, requests };
      if (!await bounded(() => page.locator('body[data-fixture-starter-cmp-granularity="true"]').count())) return result;

      reason = "independent_service_saves_unverified";
      const serviceIds = { pageview: "fixture-analytics", performance: "fixture-performance" };
      const analyticsGroup = dialog.locator("li.cm-purpose").filter({ has: page.locator("#purpose-item-analytics") });
      const serviceLabel = (id: string) => analyticsGroup.locator(`label[for="service-item-${id}"]`);
      const observedSaves = [];
      for (const pageviewEnabled of [true, false]) {
        await bounded(() => page.getByRole("button", { name: "Cookie settings", exact: true }).click({ timeout: timeout() }));
        if (!await bounded(() => serviceLabel(serviceIds.pageview).isVisible())) {
          await bounded(() => analyticsGroup.locator(".cm-caret a").click({ timeout: timeout() }));
        }
        for (const [id, wanted] of [[serviceIds.pageview, pageviewEnabled], [serviceIds.performance, !pageviewEnabled]] as const) {
          const control = analyticsGroup.locator(`#service-item-${id}`);
          if (await bounded(() => control.isChecked({ timeout: timeout() })) !== wanted) {
            await bounded(() => serviceLabel(id).click({ timeout: timeout() }));
          }
        }
        const saveStartedAt = await bounded(() => page.evaluate(() => Date.now()));
        await bounded(() => dialog.getByRole("button", { name: /^(Accept selected|Save choices)$/ }).click({ timeout: timeout() }));
        await bounded(() => dialog.waitFor({ state: "hidden", timeout: timeout() }));
        const observed = await bounded(() => page.evaluate(({ ids, saveStartedAt }) => {
          const entries = document.cookie.split(/;\s*/).filter(entry => entry.startsWith("certscore_klaro_fixture="));
          const rawRecord = localStorage.getItem("ergo_fixture_cmp_decision");
          const manager = (window as SelectionWindow).klaro?.getManager();
          if (entries.length !== 1 || !rawRecord || !manager) return null;
          const cookie = JSON.parse(decodeURIComponent(entries[0]!.slice("certscore_klaro_fixture=".length)));
          const record = JSON.parse(rawRecord);
          const recordedTime = Date.parse(record.savedAt);
          if (!(recordedTime >= saveStartedAt && recordedTime <= Date.now()) || !record.serviceChoices) return null;
          return {
            cookie: {
              pageview: cookie[ids.pageview],
              performance: cookie[ids.performance],
              advertising: cookie["fixture-advertising"],
            },
            manager: {
              pageview: manager.getConsent(ids.pageview),
              performance: manager.getConsent(ids.performance),
              advertising: manager.getConsent("fixture-advertising"),
            },
            cmpRecord: {
              pageview: record.serviceChoices[ids.pageview],
              performance: record.serviceChoices[ids.performance],
              advertising: record.serviceChoices["fixture-advertising"],
            },
            savedAt: record.savedAt,
          };
        }, { ids: serviceIds, saveStartedAt }));
        observedSaves.push(observed);
      }
      const proof = independentAnalyticsSelectionSchema.safeParse(observedSaves);
      if (!proof.success || blocked || changedDocument || page.url() !== url) return unavailable(reason);
      const waitStartedAt = performance.now();
      const coverageResult = coverageMustOverlap ? overlappingCoverage : await controlCoverage;
      const coverage = coverageResult && localConsentControlCoverageSchema.safeParse({
        ...coverageResult, addedWaitMs: coverageMustOverlap ? 0 : Math.round(performance.now() - waitStartedAt),
      });
      return {
        ...result, independentAnalyticsSaves: proof.data,
        ...(coverage?.success && { consentControlCoverage: coverage.data }),
      };
    } finally {
      await browser.close();
    }
  } catch (error) {
    console.warn("[full-site] Individual selection unavailable", { reason, error: error instanceof Error ? error.message.split("\n")[0] : "unknown" });
    return unavailable(reason);
  }
}
