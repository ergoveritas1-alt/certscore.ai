import { applyAnalyticsConsent, isAnalyticsBlockedInBrowser, parseKlaroAnalyticsChoice } from "./consent";
import { createGoogleAnalytics } from "./consent-bootstrap";
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  GOOGLE_ANALYTICS_ID,
  GOOGLE_ANALYTICS_SERVICE,
  KLARO_CONSENT_STORAGE_KEY,
  PILOT_REDDIT_CONSENT_KEY
} from "./consent-shared";

const syncProductionGoogle = createGoogleAnalytics(process.env.NODE_ENV === "production" ? GOOGLE_ANALYTICS_ID : "");

function createConfig(storageName: string, privacyPolicyUrl: string) {
  const analyticsCookies = ["_ga", `_ga_${GOOGLE_ANALYTICS_ID.slice(2)}`];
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
          description: "Optional Google Analytics cookies help us measure site usage. {privacyPolicy}",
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
      translations: { en: { description: "Measures page visits and selected actions to help improve CertScore.ai." } },
      cookies: analyticsCookies.flatMap((name) => [[name, "/"], [name, "/", ".certscore.ai"]])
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
  const rawChoice = storage.getItem(storageName);
  if (rawChoice !== null && parseKlaroAnalyticsChoice(rawChoice) === null) storage.removeItem(storageName);
  if (!options && parseKlaroAnalyticsChoice(rawChoice) === null) {
    const legacy = storage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
    if (legacy === "denied") {
      storage.setItem(storageName, encodeURIComponent(JSON.stringify({ [GOOGLE_ANALYTICS_SERVICE]: false })));
    }
    if (legacy === "granted") storage.removeItem(ANALYTICS_CONSENT_STORAGE_KEY);
    storage.removeItem(PILOT_REDDIT_CONSENT_KEY);
  }

  let wasGranted = false;

  function sync(explicit = false) {
    const recordedChoice = parseKlaroAnalyticsChoice(storage.getItem(storageName));
    const granted = recordedChoice === "granted" && !isAnalyticsBlockedInBrowser();
    if (!options) syncProductionGoogle(granted);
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
    if (parseKlaroAnalyticsChoice(storage.getItem(storageName)) === null) {
      manager.resetConsents();
    } else {
      manager.loadConsents();
      manager.applyConsents();
    }
    render();
  }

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
      manager.unwatch(watcher);
      window.removeEventListener("storage", onStorage);
    }
  };
}
