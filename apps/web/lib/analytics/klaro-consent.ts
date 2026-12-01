import { applyAnalyticsConsent, isAnalyticsBlockedInBrowser, parseKlaroAnalyticsChoice } from "./consent";
import { checkCaliforniaMeasurement, isCaliforniaMeasurementPage } from "./california-measurement";
import { createGoogleAnalytics } from "./consent-bootstrap";
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  CALIFORNIA_ANALYTICS_ID,
  GOOGLE_ANALYTICS_ID,
  GOOGLE_ANALYTICS_SERVICE,
  KLARO_CONSENT_STORAGE_KEY,
  PILOT_REDDIT_CONSENT_KEY
} from "./consent-shared";

const syncProductionGoogle = createGoogleAnalytics(
  process.env.NODE_ENV === "production" ? GOOGLE_ANALYTICS_ID : "", CALIFORNIA_ANALYTICS_ID
);

function createConfig(storageName: string, privacyPolicyUrl: string) {
  const analyticsCookies = ["_ga", ...[GOOGLE_ANALYTICS_ID, CALIFORNIA_ANALYTICS_ID].map(id => `_ga_${id.slice(2)}`)];
  return {
    elementID: "certscore-klaro",
    storageMethod: "localStorage",
    storageName,
    default: false,
    mustConsent: false,
    acceptAll: true,
    hideDeclineAll: false,
    groupByPurpose: false,
    showNoticeTitle: true,
    styling: { theme: ["light"], dark1: "#ffffff", light1: "#243346", light2: "#475569", green1: "#147459", blue1: "#235f85" },
    translations: {
      en: {
        privacyPolicyUrl,
        privacyPolicy: { name: "Privacy policy" },
        consentNotice: {
          title: "Cookie preferences",
          description: "In the regions listed in our privacy policy, Google Analytics may count public page visits before you choose, even with GPC on. Elsewhere it waits for permission. Reject all turns it off. {privacyPolicy}",
          learnMore: "Cookie settings"
        },
        consentModal: { title: "Cookie preferences" },
        decline: "Reject all",
        ok: "Accept all",
        purposes: { analytics: { title: "Analytics" } }
      }
    },
    services: [{
      name: GOOGLE_ANALYTICS_SERVICE,
      title: "Google Analytics",
      purposes: ["analytics"],
      translations: { en: { description: "Allow CertScore.ai to measure visits and interactions. Saving this setting as off also stops automatic page-view measurement." } },
      get cookies() {
        return parseKlaroAnalyticsChoice(window.localStorage.getItem(storageName)) === "denied"
          ? analyticsCookies.flatMap((name) => [[name, "/"], [name, "/", ".certscore.ai"]])
          : [];
      }
    }]
  };
}

type KlaroConfig = ReturnType<typeof createConfig>;
type KlaroWatcher = { update(manager: unknown, name: string): void };

export type Klaro = {
  getManager(config: KlaroConfig): {
    watch(watcher: KlaroWatcher): void;
    unwatch(watcher: KlaroWatcher): void;
    loadConsents(): void;
    applyConsents(): void;
    resetConsents(): void;
  };
  render(config: KlaroConfig, options?: { show?: boolean }): void;
  show(config: KlaroConfig, modal?: boolean): void;
};

declare global {
  interface Window {
    klaro?: Klaro;
  }
}

export function mountKlaroConsent(klaro: Klaro, options?: { storageName: string; privacyPolicyUrl: string }) {
  const storageName = options?.storageName ?? KLARO_CONSENT_STORAGE_KEY;
  const storage = window.localStorage;
  function readPreference() {
    const raw = storage.getItem(storageName);
    if (raw === null || parseKlaroAnalyticsChoice(raw) !== null) return raw;
    // Keep a damaged preference closed until the visitor chooses again.
    const denied = encodeURIComponent(JSON.stringify({ [GOOGLE_ANALYTICS_SERVICE]: false }));
    storage.setItem(storageName, denied);
    return denied;
  }
  if (readPreference() === null && !options) {
    const legacy = storage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
    if (legacy === "denied") {
      storage.setItem(storageName, encodeURIComponent(JSON.stringify({ [GOOGLE_ANALYTICS_SERVICE]: false })));
    }
    if (legacy === "granted") storage.removeItem(ANALYTICS_CONSENT_STORAGE_KEY);
    storage.removeItem(PILOT_REDDIT_CONSENT_KEY);
  }

  let wasGranted = false;
  let geoPath: string | undefined;
  let california = false;
  let lookup: AbortController | undefined;

  function clearLocation() {
    lookup?.abort();
    lookup = undefined;
    geoPath = undefined;
    california = false;
  }

  function sync(explicit = false) {
    const raw = readPreference();
    const recordedChoice = parseKlaroAnalyticsChoice(raw);
    const granted = recordedChoice === "granted" && !isAnalyticsBlockedInBrowser();
    if (!options) {
      const { hostname, pathname } = window.location;
      const checkLocation = process.env.NODE_ENV === "production" &&
        (hostname === "certscore.ai" || hostname === "www.certscore.ai") &&
        raw === null && isCaliforniaMeasurementPage(pathname);
      if (!checkLocation) clearLocation();
      else if (geoPath !== pathname) {
        clearLocation();
        geoPath = pathname;
        const pending = new AbortController();
        lookup = pending;
        void checkCaliforniaMeasurement(pending.signal).then((eligible) => {
          if (pending.signal.aborted || window.location.pathname !== pathname) return;
          california = eligible;
          sync(); // Re-read the preference even if its storage event is still queued.
        });
      }
      syncProductionGoogle(granted, checkLocation && california);
    }
    applyAnalyticsConsent(granted ? "granted" : "denied", {
      cleanup: recordedChoice === "denied" || (wasGranted && recordedChoice === null),
      explicit: explicit && (granted || recordedChoice === "denied")
    });
    wasGranted = recordedChoice === "granted";
  }

  const config = createConfig(storageName, options?.privacyPolicyUrl ?? "/privacy#cookies-analytics");
  const manager = klaro.getManager(config);
  const render = () => klaro.render(config);
  const watcher = {
    update(_manager: unknown, name: string) {
      if (name === "saveConsents") sync(true);
    }
  };
  manager.watch(watcher);
  sync();
  render();

  function onStorage(event: StorageEvent) {
    if (event.storageArea !== storage || (event.key !== storageName && event.key !== null)) return;
    sync();
    if (storage.getItem(storageName) === null) {
      manager.resetConsents();
    } else {
      manager.loadConsents();
      manager.applyConsents();
    }
    render();
  }

  function suspend() {
    clearLocation();
    if (!options) syncProductionGoogle(false);
  }
  function onPageHide(event: PageTransitionEvent) {
    if (event.persisted) suspend();
  }
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) sync();
  }
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("storage", onStorage);
  return {
    sync,
    openPreferences: () => klaro.show(config, true),
    reset: () => {
      storage.removeItem(storageName);
      sync();
      manager.resetConsents();
      render();
    },
    dispose: () => {
      suspend();
      manager.unwatch(watcher);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("storage", onStorage);
    }
  };
}
