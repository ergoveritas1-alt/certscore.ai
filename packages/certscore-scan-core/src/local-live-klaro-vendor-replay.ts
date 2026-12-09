import { createHash } from "node:crypto";
import type { BrowserContext, Page, Route } from "playwright";
import { ERGOVERITAS_KLARO_AUDIT_ROOT } from "@certscore/contracts";
import localVendorReplay from "./local-klaro-vendor-replay.json";

const origin = "https://www.ergoveritas.com";
const root = ERGOVERITAS_KLARO_AUDIT_ROOT;
const documents = new Map([
  [root + "starter.html", "2a38054ab303f11b7917d5fb3c727ca6cbb2288b8304a77932eca15fd2e4f342"],
  [root + "clean.html", "950279eb131891b1efeb2500ca76995950d4e80c6308a17c1c22a25a05803e33"],
  [root + "dirty.html", "13737cc3e778681e37234f55430dac60ebada034ffb3f4de754857afe4bd1823"],
]);
const urls = new Set<string>(Object.values(localVendorReplay));
const hosts = [...new Set([...urls].map(url => new URL(url).hostname))];
const connectSources = [...new Set([...urls].map(url => {
  const target = new URL(url);
  return target.origin + target.pathname;
}))].join(" ");
const markers = {
  "analytics.json": ["analytics-pageview"],
  "selection-analytics-pageview.json": ["analytics-pageview"],
  "selection-analytics-engagement.json": ["analytics-engagement"],
  "selection-advertising-impression.json": ["meta-selection"],
  "dirty-replay.json": ["meta-impression", "clarity-replay", "fullstory-replay", "tiktok-advertising", "pinterest-advertising"],
} satisfies Record<string, Array<keyof typeof localVendorReplay>>;

export function localLiveVendorReplayEnabled(url: string, env = process.env) {
  const scanId = env.CERTSCORE_LOCAL_LIVE_VENDOR_REPLAY_SCAN_ID;
  return env.NODE_ENV !== "production" && !env.AWS_LAMBDA_RUNTIME_API &&
    env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION === "1" && env.CERTSCORE_V2_DAG_LAMBDA_SIMULATED === "true" &&
    Boolean(scanId && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(scanId) &&
      scanId === env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID) &&
    documents.has(url);
}

export function localLiveVendorReplayChromiumArgs(url: string) {
  return localLiveVendorReplayEnabled(url)
    ? ["--no-proxy-server", "--host-resolver-rules=" + hosts.map(host => "MAP " + host + " ~NOTFOUND").join(", ")]
    : [];
}

/** Installs after the public guard. Only the pinned live document is overlaid. */
export async function installLocalLiveVendorReplay(
  context: BrowserContext, page: Page, url: string, validateDocument: (url: string) => Promise<void>, signal?: AbortSignal,
) {
  const hash = documents.get(url);
  if (!hash || !localLiveVendorReplayEnabled(url)) return;
  await page.addInitScript(`(({ documentUrl, markerRoot, endpoints, signals }) => {
    if (window !== window.top || location.href !== documentUrl) return;
    new PerformanceObserver(list => {
      if (document.documentElement?.dataset.certscoreLiveVendorReplay !== 'true') return;
      for (const entry of list.getEntries()) {
        if (entry.initiatorType !== 'fetch' || entry.responseStatus !== 200 || !entry.name.startsWith(markerRoot)) continue;
        const file = entry.name.slice(markerRoot.length);
        if (!Object.hasOwn(signals, file) || (file === 'dirty-replay.json' && !documentUrl.endsWith('/dirty.html'))) continue;
        for (const event of signals[file]) {
          void fetch(endpoints[event], {
            credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
          }).catch(() => {});
        }
      }
    }).observe({ type: 'resource', buffered: true });
  })(${JSON.stringify({ documentUrl: url, markerRoot: root, endpoints: localVendorReplay, signals: markers })});`);

  await context.route("**/*", async (route: Route) => {
    const request = route.request();
    const target = new URL(request.url());
    if (hosts.includes(target.hostname)) {
      const frame = request.serviceWorker() ? null : request.frame();
      if (signal?.aborted || !urls.has(target.href) || request.redirectedFrom() || request.method() !== "GET" ||
          request.resourceType() !== "fetch" || !frame || frame !== page.mainFrame() || frame.url() !== url) {
        await route.abort("blockedbyclient");
        return;
      }
      await route.fulfill({ status: 204, headers: {
        "access-control-allow-origin": origin,
        "cache-control": "no-store",
        "x-certscore-fixture": "synthetic-vendor-replay",
      } });
      return;
    }
    if (target.href !== url || request.method() !== "GET" || !request.isNavigationRequest() ||
        request.redirectedFrom() || request.frame() !== page.mainFrame()) {
      await route.fallback();
      return;
    }
    try {
      await validateDocument(url);
      signal?.throwIfAborted();
      const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 4_000 });
      const headers = response.headers();
      const length = Number(headers["content-length"]);
      if (response.status() !== 200 || response.url() !== url || !headers["content-type"]?.startsWith("text/html") ||
          headers["content-security-policy"] || !(length > 0 && length <= 16_384)) {
        await route.fulfill({ response });
        return;
      }
      const bytes = await response.body();
      signal?.throwIfAborted();
      if (bytes.length !== length || createHash("sha256").update(bytes).digest("hex") !== hash) {
        await route.fulfill({ response });
        return;
      }
      // Keep every other production directive, including script and form restrictions.
      const html = bytes.toString("utf8")
        .replace("<html ", '<html data-certscore-live-vendor-replay="true" ')
        .replace("connect-src 'self';", `connect-src 'self' ${connectSources};`);
      await route.fulfill({ response, body: html });
    } catch {
      await route.abort("blockedbyclient").catch(() => undefined);
    }
  });
}
