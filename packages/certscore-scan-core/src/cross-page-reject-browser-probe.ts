import type { Page } from "playwright";

export async function installCrossPageRejectProbe(page: Page, bannerSelector: string) {
  await page.addInitScript({ content: `(selector => {
    if (window !== window.top) return;
    const maxRows = 32;
    const transitions = [];
    const changes = [];
    let timelineTruncated = false;
    let storageTruncated = false;

    function consent() {
      const banner = document.querySelector(selector);
      const marker = document.querySelector("[data-certscore-fixture-decision]");
      const state = marker?.getAttribute("data-certscore-fixture-decision");
      const decision = state === "denied" || state === "accepted" || state === "undecided" ? state : "unknown";
      const prompt = banner ? (banner.checkVisibility({ visibilityProperty: true }) ? "visible" : "hidden") : "unknown";
      const previous = transitions.at(-1);
      if ((!marker && !banner) || previous?.decision === decision && previous.prompt === prompt) return;
      if (transitions.length >= maxRows) {
        timelineTruncated = true;
        return;
      }
      transitions.push({ offsetMs: Math.round(performance.now()), decision, prompt });
    }
    const observer = new MutationObserver(consent);
    observer.observe(document, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["class", "style", "hidden", "aria-hidden", "data-certscore-fixture-decision"],
    });
    const clock = setInterval(consent, 100);
    setTimeout(() => {
      observer.disconnect();
      clearInterval(clock);
    }, 28_000);

    function record(type, operation, name) {
      if (changes.some(change => change.type === type && change.operation === operation && change.name === name)) return;
      if (changes.length >= maxRows) {
        storageTruncated = true;
        return;
      }
      changes.push({ type, operation, name });
    }

    function hook(target, method, after) {
      const descriptor = target && Object.getOwnPropertyDescriptor(target, method);
      if (!target || !descriptor?.configurable || typeof descriptor.value !== "function") return () => false;
      const original = descriptor.value;
      const wrapped = function (...args) {
        const result = Reflect.apply(original, this, args);
        try { after(this, args, result); } catch { /* The browser operation owns its original result. */ }
        return result;
      };
      Object.defineProperty(target, method, { ...descriptor, value: wrapped });
      return () => Object.getOwnPropertyDescriptor(target, method)?.value === wrapped;
    }

    const hooks = [];
    for (const [method, operation] of [["removeItem", "delete"], ["clear", "clear"]]) {
      hooks.push(hook(Storage.prototype, method, (self, args) => {
        const type = self === window.sessionStorage ? "session_storage" : "local_storage";
        record(type, operation, typeof args[0] === "string" ? args[0] : undefined);
      }));
    }
    for (const [method, operation] of [["add", "write"], ["put", "write"], ["delete", "delete"], ["clear", "clear"]]) {
      hooks.push(hook(globalThis.IDBObjectStore?.prototype, method, self => {
        const store = self;
        store.transaction.addEventListener("complete", () => record("indexed_db", operation, store.name), { once: true });
      }));
    }
    for (const [method, operation] of [["put", "write"], ["add", "write"], ["addAll", "write"], ["delete", "delete"]]) {
      hooks.push(hook(globalThis.Cache?.prototype, method, (_self, _args, result) => {
        void result.then(changed => {
          if (changed !== false) record("cache_storage", operation);
        }, () => undefined);
      }));
    }
    hooks.push(hook(globalThis.CacheStorage?.prototype, "delete", (_self, args, result) => {
      void result.then(removed => {
        if (removed) record("cache_storage", "delete", typeof args[0] === "string" ? args[0] : undefined);
      }, () => undefined);
    }));

    Object.defineProperty(window, "__certscoreCrossPageRejectProbe", {
      value: () => {
        consent();
        return {
          transitions: transitions.map(row => ({ ...row })), timelineTruncated,
          changes: changes.map(row => ({ ...row })),
          storageLimited: storageTruncated || hooks.some(hookHealthy => !hookHealthy()),
        };
      },
    });
  })(${JSON.stringify(bannerSelector)});` });
}
