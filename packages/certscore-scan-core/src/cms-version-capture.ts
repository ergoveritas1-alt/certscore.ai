import { createHash } from "node:crypto";
import type { Page } from "playwright";
import { CMS_ASSET_PATTERNS, TECHNOLOGY_ASSET_PATTERNS, embedActivationInventorySchema, technologyCaptureSchema, siteMetadataSchema, WORDPRESS_RELEASE, wordpressFeedGeneratorVersion, type SiteMetadata, type CmsVersionEvidence, type TechnologyObservation } from "@certscore/contracts";
import { proxyFetch } from "./proxy-fetch";
import { retainGoogleTagContext } from "./google-tag-context";

/** One existing document read. No requests, clicks or renderer waits. */
export async function readDocumentSiteMetadata(page: Page, documentIdentity: () => { token?: string } | undefined = () => undefined,
  captureTechnology = false, captureEmbedActivation = false): Promise<SiteMetadata | null> {
  const url = page.url();
  const identity = documentIdentity();
  const metadata = await page.evaluate(({ assetPatterns, technologyAssetPatterns, captureTechnology, captureEmbedActivation }) => {
    // Match the existing browser-capture serialization helper; no site SDK call.
    const globalWithNameHelper = globalThis as typeof globalThis & { __name?: <T>(target: T) => T };
    globalWithNameHelper.__name ??= function(target) { return target; };
    // A passive inventory of the sampled DOM. No layout reads, embed activation or additional browser commands.
    const embedActivationInventory = captureEmbedActivation ? (() => {
      try {
        const deadline = performance.now() + 8;
        const limitations = new Set<string>();
        const candidates: Array<{ tag: string; signal: string }> = [];
        const roots: Array<Document | DocumentFragment> = [document];
        const marker = /(?:^|[\s_-])(?:two[-_ ]click|click[-_ ]to[-_ ](?:load|activate|play)|content[-_ ]block(?:ed|er)|(?:blocked[-_ ]embed|embed[-_ ]placeholder)|external[-_ ]content[-_ ]placeholder)(?:$|[\s_-])/i;
        const activation = /\b(?:load|play|view|show|display|activate|enable|allow|consent to)\b.{0,55}\b(?:video|map|embed|external|third.party|media|content)\b/i;
        let elementsInspected = 0;
        if (document.readyState !== "complete") limitations.add("document_loading");
        if (!/^en(?:-|$)/i.test(document.documentElement.lang)) limitations.add("language_unsupported");
        for (const root of roots) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (performance.now() >= deadline) { limitations.add("work_limit"); break; }
            if (elementsInspected === 1_200) { limitations.add("element_limit"); break; }
            elementsInspected++;
            const element = node as Element;
            const tag = element.localName;
            const shadow = element.shadowRoot;
            if (shadow) roots.push(shadow);
            else if (tag.includes("-") && element.namespaceURI === "http://www.w3.org/1999/xhtml") limitations.add("isolated_content");
            if (element instanceof HTMLTemplateElement) roots.push(element.content);
            const embedding = /^(?:iframe|frame|embed|object)$/.test(tag);
            if (embedding) limitations.add("isolated_content");
            const attributes = [element.id.slice(0, 120), (element.getAttribute("class") ?? "").slice(0, 240)];
            let signal: string | undefined;
            if (element.hasAttribute("data-embed-src") || element.hasAttribute("data-iframe-src") ||
                (embedding && (element.hasAttribute("data-src") || element.hasAttribute("data-url")))) signal = "deferred_embed_source";
            else if (attributes.some(value => marker.test(value)) || element.hasAttribute("data-click-to-load") ||
                element.hasAttribute("data-embed-placeholder")) signal = "activation_marker";
            // Focusable containers such as dialogs are not themselves controls. Their child controls are inspected separately.
            else if (/^(?:button|a|summary|input)$/.test(tag) || /^(?:button|link)$/.test(element.getAttribute("role") ?? "") ||
                element.hasAttribute("onclick") || element.hasAttribute("onkeydown")) {
              const labelNodes = document.createTreeWalker(element, NodeFilter.SHOW_ALL);
              const value = element instanceof HTMLInputElement && /^(?:button|submit|reset)$/.test(element.type)
                ? element.value.slice(0, 120) : "";
              let label = `${(element.getAttribute("aria-label") ?? "").slice(0, 120)} ${(element.getAttribute("title") ?? "").slice(0, 120)} ${value}`;
              let current = labelNodes.nextNode();
              for (let count = 0; current && count < 16 && performance.now() < deadline; count++, current = labelNodes.nextNode()) {
                if (current.nodeType === Node.TEXT_NODE) label += ` ${current.nodeValue?.slice(0, 120) ?? ""}`;
                if (current instanceof HTMLImageElement) label += ` ${current.alt.slice(0, 120)}`;
              }
              if (current) limitations.add("control_text_limit");
              if (activation.test(label)) signal = "activation_label";
            }
            if (!signal) continue;
            if (candidates.length === 12) { limitations.add("candidate_limit"); break; }
            candidates.push({ tag: /^[a-z][a-z0-9-]{0,39}$/.test(tag) ? tag : "other", signal });
          }
          if (limitations.has("work_limit") || limitations.has("element_limit") || limitations.has("candidate_limit")) break;
        }
        return { version: "certscore.embed-activation-inventory.v1", status: limitations.size ? "limited" : "complete",
          elementsInspected, candidates, limitations: [...limitations] };
      } catch {
        return undefined;
      }
    })() : undefined;
    const elements = Array.from(document.querySelectorAll('script[src],link[href]')).slice(0, 500);
    const tagQueues = ["dataLayer"];
    const assets = elements.flatMap(el => {
      try {
        const asset = new URL(el.getAttribute("src") || el.getAttribute("href") || "", document.baseURI);
        const queue = asset.searchParams.getAll("l");
        if (asset.origin === "https://www.googletagmanager.com" && /^\/(?:gtm\.js|gtag\/(?:js|destination))$/.test(asset.pathname) &&
          queue.length === 1 && /^[A-Za-z_$][\w$]{0,63}$/.test(queue[0]!) && !tagQueues.includes(queue[0]!) && tagQueues.length < 3) tagQueues.push(queue[0]!);
        return asset.origin === location.origin && !asset.username && !asset.password ? [asset] : [];
      } catch { return []; }
    });
    // Reuse this evaluate call. Snapshot own data properties only: no gtag/get
    // call, push wrapping, consent update, source fetch or SDK execution.
    const rawGoogleTagContext = (() => {
      const limitations = new Set<string>();
      let queuesObserved = 0, inspectedEntries = 0;
      const rows: Array<{ queue: string; queueIndex: number; command: string; eventKind?: string; destinations: string[]; settings: Record<string, boolean> }> = [];
      const stopAt = performance.now() + 2;
      const own = (object: unknown, key: string): unknown => {
        if (!object || !["object", "function"].includes(typeof object)) return;
        const descriptor = Object.getOwnPropertyDescriptor(object, key);
        if (descriptor && !("value" in descriptor)) limitations.add("accessor_omitted");
        return descriptor && "value" in descriptor ? descriptor.value : undefined;
      };
      const destinations = (value: unknown) => {
        const values = typeof value === "string" && value.length <= 640 ? value.split(",") : Array.isArray(value) && value.length <= 4
          ? Array.from({ length: value.length }, (_, i) => own(value, String(i))) : [];
        if (values.length > 4) { limitations.add("unsupported_entry"); return []; }
        const result: string[] = [];
        for (const value of values) {
          if (typeof value !== "string" || !/^(?:G-[A-Z0-9]{1,60}|AW-[0-9]{1,30}|DC-[0-9]{1,30}|GT-[A-Z0-9]{1,60})(?:\/[A-Za-z0-9_.-]{1,80})?$/.test(value)) {
            limitations.add("unsupported_entry"); continue;
          }
          if (!result.includes(value)) result.push(value);
        }
        return result;
      };
      try {
        for (const queue of tagQueues) {
          if (performance.now() >= stopAt) { limitations.add("time_limit"); break; }
          const layer = own(globalThis, queue);
          if (!Array.isArray(layer)) continue;
          const length = own(layer, "length");
          if (typeof length !== "number" || !Number.isInteger(length) || length < 0 || length > 1_000_000_000) continue;
          queuesObserved++;
          const allowance = Math.floor(64 / tagQueues.length);
          const take = Math.min(length, allowance), head = Math.floor(take / 2);
          if (length > take) limitations.add("entry_limit");
          const indices = length <= allowance ? Array.from({ length }, (_, i) => i)
            : [...Array.from({ length: head }, (_, i) => i), ...Array.from({ length: take - head }, (_, i) => length - (take - head) + i)];
          for (const queueIndex of indices) {
            if (performance.now() >= stopAt) { limitations.add("time_limit"); break; }
            inspectedEntries++;
            const entry = own(layer, String(queueIndex));
            const command = own(entry, "0");
            if (!["config", "event", "set"].includes(command as string)) continue;
            const second = own(entry, "1"), third = own(entry, "2");
            const object = command === "set" ? second : third;
            const settings: Record<string, boolean> = {};
            for (const key of ["allow_google_signals", "allow_ad_personalization_signals", "ads_data_redaction"]) {
              const value = command === "set" && second === key ? third : own(object, key);
              if (typeof value === "boolean") settings[key] = value;
            }
            const targets = command === "config" ? destinations(second) : command === "event" ? destinations(own(object, "send_to")) : [];
            if (command === "config" && targets.length !== 1 || command === "event" && !targets.length || command === "set" && !Object.keys(settings).length) continue;
            rows.push({ queue, queueIndex, command: command as string,
              ...(command === "event" ? { eventKind: second === "conversion" || second === "page_view" ? second : "other" } : {}), destinations: targets, settings });
          }
        }
      } catch { limitations.add("queue_read_failed"); }
      if (!queuesObserved) limitations.add("queue_unavailable");
      // Prefer distinct recent declarations within the same eight-row cap.
      const seen = new Set<string>();
      const selected = rows.reverse().filter(row => {
        const key = JSON.stringify([row.queue, row.command, row.eventKind, row.destinations, row.settings]);
        if (seen.has(key)) return false; seen.add(key); return true;
      });
      if (selected.length > 8) limitations.add("row_limit");
      return { queuesObserved, inspectedEntries, limitations: [...limitations], rows: selected.slice(0, 8).reverse() };
    })();
    const release = /^(?:0|[1-9]\d{0,5})\.(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5}))?$/;
    const sourceUrl = new URL(location.href || document.baseURI); sourceUrl.search = ""; sourceUrl.hash = "";
    const versionEvidence: CmsVersionEvidence[] = [];
    // Bound traversal as well as retained output; inspect comments, not arbitrary body text.
    if (typeof document.createTreeWalker === "function") {
      const walker = document.createTreeWalker(document, 128 /* SHOW_COMMENT */);
      for (let count = 0; count < 500; count++) {
        const node = walker.nextNode(); if (!node) break;
        const value = (node.nodeValue || "").trim();
        const match = /^generator\s*=\s*["']WordPress\/([\d.]+)["']$/i.exec(value);
        if (match && release.test(match[1]!) && value.length <= 160 && sourceUrl.href.length <= 512 && versionEvidence.length < 4)
          versionEvidence.push({ kind: "html_generator_comment", version: match[1]!, value, sourceUrl: sourceUrl.href });
      }
    }
    for (const asset of assets) {
      if (!/^\/wp-includes\/js\/(?:wp-emoji-release|wp-embed)\.min\.js$/.test(asset.pathname)) continue;
      const versions = asset.searchParams.getAll("ver");
      if (versions.length !== 1 || !release.test(versions[0]!)) continue;
      const safeUrl = new URL(asset.href); safeUrl.search = ""; safeUrl.hash = "";
      if (safeUrl.href.length > 512 || versionEvidence.length >= 7) continue;
      versionEvidence.push({ kind: "core_asset_version", version: versions[0]!, value: versions[0]!, sourceUrl: safeUrl.href });
    }
    const feedLinks = Array.from(document.querySelectorAll('link[rel~="alternate"][href]')).slice(0, 50).flatMap(el => {
      if (!/^application\/(?:rss|atom)\+xml$/i.test(el.getAttribute("type") || "")) return [];
      try {
        const feed = new URL(el.getAttribute("href") || "", document.baseURI);
        if (feed.origin !== location.origin || !/^https?:$/.test(feed.protocol) || feed.username || feed.password || feed.search || feed.hash || feed.href.length > 512) return [];
        return [feed.href];
      } catch { return []; }
    }).slice(0, 1);
    // Reuse the existing DOM read and element list. Yield after 2 ms; no SDK/global reads.
    const technology = captureTechnology ? (() => {
      try {
        const observations: TechnologyObservation[] = [];
        const stopAt = performance.now() + 2;
        let truncated = false;
        const add = (row: TechnologyObservation) => {
          if (observations.some(item => item.kind === row.kind && item.value === row.value && item.sourceUrl === row.sourceUrl)) return;
          if (observations.length >= 6 || row.value.length > 256 || new TextEncoder().encode(JSON.stringify([...observations, row])).length > 600) { truncated = true; return; }
          observations.push(row);
        };
        for (const selector of ['script#__NEXT_DATA__[type="application/json"]', 'script#__NUXT_DATA__[type="application/json"]', 'html[data-wf-site][data-wf-page]']) {
          if (performance.now() >= stopAt) { truncated = true; break; }
          if (document.querySelector(selector)) add({ kind: "marker", value: selector });
        }
        const patterns = technologyAssetPatterns.map(pattern => new RegExp(pattern, "i"));
        for (const element of elements) {
          if (performance.now() >= stopAt) { truncated = true; break; }
          try {
            const url = new URL(element.getAttribute("src") || element.getAttribute("href") || "", document.baseURI);
            if (!/^https?:$/.test(url.protocol) || url.username || url.password || !patterns.some(pattern => pattern.test(url.pathname))) continue;
            url.search = ""; url.hash = "";
            if (url.href.length <= 256) add({ kind: "asset", value: url.pathname, sourceUrl: url.href });
          } catch { /* Unsupported asset URLs supply no observation. */ }
        }
        return { version: "certscore.technology-capture.v1" as const, observations, truncated };
      } catch { return { version: "certscore.technology-capture.v1" as const, observations: [], truncated: true }; }
    })() : undefined;
    return {
      contractVersion: "certscore.site-metadata.v1" as const,
      title: document.title.slice(0, 240),
      language: (document.documentElement.lang.trim() || document.querySelector('meta[http-equiv="content-language" i]')?.getAttribute("content")?.split(",")[0]?.trim() || document.querySelector('meta[property="og:locale" i]')?.getAttribute("content")?.replaceAll("_", "-") || "").slice(0, 35),
      generators: Array.from(document.querySelectorAll('meta[name="generator" i]')).slice(0, 8).map(el => (el.getAttribute("content") || "").trim().slice(0, 160)).filter(Boolean),
      cmsAssets: assets.filter(asset => assetPatterns.some(pattern => new RegExp(pattern, "i").test(asset.pathname))).flatMap(asset => {
        const safeUrl = new URL(asset.href); safeUrl.search = ""; safeUrl.hash = "";
        return safeUrl.href.length <= 512 ? [safeUrl.href] : [];
      }).filter((value, index, all) => all.indexOf(value) === index).slice(0, 6),
      wordpressAssetObserved: assets.some(asset => /^\/(?:wp-content|wp-includes)\//.test(asset.pathname)),
      versionEvidence, feedLinks,
      rawGoogleTagContext,
      embedActivationInventory,
      ...(technology ? { technology } : {}),
    };
  }, { assetPatterns: Object.values(CMS_ASSET_PATTERNS), technologyAssetPatterns: TECHNOLOGY_ASSET_PATTERNS, captureTechnology,
    captureEmbedActivation: captureEmbedActivation && Boolean(identity?.token) }).catch(() => null);
  if (page.url() !== url || identity?.token !== documentIdentity()?.token) return null;
  const googleTagContext = retainGoogleTagContext(metadata?.rawGoogleTagContext, {
    documentToken: identity?.token, documentUrl: url, capturedAtEpochMs: Date.now(),
  });
  const technology = technologyCaptureSchema.safeParse(metadata?.technology);
  const embedActivation = embedActivationInventorySchema.safeParse(metadata?.embedActivationInventory);
  const parsed = siteMetadataSchema.safeParse(metadata && { ...metadata, technology: technology.success ? technology.data : undefined,
    embedActivationInventory: embedActivation.success ? embedActivation.data : undefined, ...(googleTagContext ? { googleTagContext } : {}) });
  return parsed.success ? parsed.data : null;
}

/** Restrict interpretation to the feed header, excluding items, comments and doctypes. */
export function readWordpressFeedGenerator(body: string): { value: string; version: string } | null {
  if (/<!DOCTYPE|<!ENTITY/i.test(body)) return null;
  const xml = body.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/^\s*<\?xml[^?]*\?>/, "").trim();
  if (/<!\[CDATA\[/i.test(xml)) return null;
  const rss = /^<rss(?:\s[^<>]*)?>\s*<channel(?:\s[^<>]*)?>([\s\S]*)<\/channel>\s*<\/rss>$/.exec(xml);
  const atom = /^<feed\s[^<>]*xmlns=["']http:\/\/www\.w3\.org\/2005\/Atom["'][^<>]*>([\s\S]*)<\/feed>$/.exec(xml);
  const header = (rss?.[1] ?? atom?.[1])?.split(rss ? /<item(?:\s|\/?>)/ : /<entry(?:\s|\/?>)/)[0];
  if (!header) return null;
  // Nested or escaped generator-like content is not a root/channel declaration.
  const candidates = [...header.matchAll(/<generator(?:\s[^<>]*)?>[^<>]*<\/generator>/g)];
  if (candidates.length !== 1) return null;
  const value = candidates[0]![0];
  if (!body.includes(value)) return null;
  const prefix = header.slice(0, candidates[0]!.index);
  const opens = [...prefix.matchAll(/<(?!\/|!|\?)([\w:-]+)\b[^<>]*>/g)].filter(row => !row[0].endsWith("/>"));
  const closes = [...prefix.matchAll(/<\/([\w:-]+)\s*>/g)];
  if (opens.length !== closes.length) return null;
  const version = wordpressFeedGeneratorVersion(value);
  return version ? { value, version } : null;
}

export function needsWordpressFeed(metadata: SiteMetadata): boolean {
  if (!metadata.wordpressAssetObserved && !metadata.generators.some(value => /^WordPress(?=$|[\s/])/i.test(value))) return false;
  const declaredVersion = metadata.generators.some(value => /^WordPress(?: CMS)?[\s/]+(?:v(?:ersion)?\s*)?[0-9]/i.test(value));
  // Any declaration (including a conflicting/partial one) must not be repaired by a feed.
  return !declaredVersion && !(metadata.versionEvidence ?? []).some(row => row.kind === "html_generator_comment");
}

/** One cookie-free, same-origin, page-linked request. No redirects/retries or deadline extension. */
export async function captureWordpressFeedVersion(input: {
  metadata: SiteMetadata; documentUrl: string; deadlineAtMs: number; signal?: AbortSignal;
  headers?: Record<string, string>; fetchImpl?: typeof proxyFetch;
}): Promise<CmsVersionEvidence | null> {
  const { metadata } = input;
  if (!needsWordpressFeed(metadata) || input.signal?.aborted) return null;
  const feed = metadata.feedLinks?.[0];
  const documentUrl = new URL(input.documentUrl);
  if (input.documentUrl.length > 512 || !feed || new URL(feed).origin !== documentUrl.origin || documentUrl.username || documentUrl.password) return null;
  const target = new URL(feed);
  if (!/^https?:$/.test(target.protocol) || target.search || target.hash || target.username || target.password) return null;
  const budget = Math.min(1_000, input.deadlineAtMs - Date.now());
  if (budget < 50) return null;
  const controller = new AbortController();
  const signal = input.signal ? AbortSignal.any([controller.signal, input.signal]) : controller.signal;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const aborted = new Promise<null>(resolve => {
    signal.addEventListener("abort", () => resolve(null), { once: true });
    timer = setTimeout(() => controller.abort(), budget);
  });
  const attempt = (async (): Promise<CmsVersionEvidence | null> => {
    const response = await (input.fetchImpl ?? proxyFetch)(feed, {
      method: "GET", redirect: "manual", credentials: "omit", signal,
      headers: { ...Object.fromEntries(Object.entries(input.headers ?? {}).filter(([name]) => /^(?:user-agent|accept-language)$/i.test(name))), Accept: "application/rss+xml, application/atom+xml" },
    });
    if (response.status !== 200 || (response.url && response.url !== feed) || !/^(?:application\/(?:rss\+xml|atom\+xml|xml)|text\/xml)(?:\s*;|$)/i.test(response.headers.get("content-type") ?? "") || Number(response.headers.get("content-length") ?? 0) > 262_144) {
      void response.body?.cancel().catch(() => {}); return null;
    }
    const reader = response.body?.getReader(); if (!reader) return null;
    const cancel = () => { void reader.cancel().catch(() => {}); };
    signal.addEventListener("abort", cancel, { once: true });
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (!signal.aborted) {
        const chunk = await reader.read(); if (chunk.done) break;
        size += chunk.value.length; if (size > 262_144) return null;
        chunks.push(chunk.value);
      }
      if (signal.aborted) return null;
      const bytes = Buffer.concat(chunks);
      const generator = readWordpressFeedGenerator(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      if (!generator || !WORDPRESS_RELEASE.test(generator.version)) return null;
      documentUrl.search = ""; documentUrl.hash = "";
      return { kind: "feed_generator", ...generator, sourceUrl: feed, linkedFrom: documentUrl.href, bodySha256: createHash("sha256").update(bytes).digest("hex") };
    } finally { signal.removeEventListener("abort", cancel); cancel(); }
  })().catch(() => null);
  try { return await Promise.race([attempt, aborted]); }
  finally { if (timer) clearTimeout(timer); controller.abort(); }
}
