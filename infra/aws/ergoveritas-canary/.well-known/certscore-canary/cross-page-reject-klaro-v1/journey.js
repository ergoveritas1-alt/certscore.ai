const service = "fixture-analytics";
const storageName = "certscore_klaro_fixture";
const useLocalStorage = location.hostname === "127.0.0.1" && document.body.dataset.fixtureLocalStorage === "true";

const cookieExpiryFixture = location.hostname === "127.0.0.1" && document.body.dataset.fixtureCookieExpiry === "true";
const retainedCookieWithdrawalStorage = location.hostname === "127.0.0.1" && document.body.dataset.fixturePage === "dirty" &&
  document.body.dataset.fixtureRetainedCookieWithdrawalStorage === "true";
const liveStorageReturn = location.protocol === "https:" && document.body.dataset.fixturePage === "dirty" &&
  document.body.dataset.fixtureLiveStorageReturn === "true";
let acceptedInThisDocument = false;

window.klaroConfig = {
  elementID: "klaro",
  version: 1,
  lang: "en",
  storageMethod: useLocalStorage ? "localStorage" : "cookie",
  storageName,
  ...(cookieExpiryFixture ? { cookieExpiresAfterDays: (document.body.dataset.fixturePage === "clean" ? 12 : 300) / 86_400 } : {}),
  acceptAll: true,
  hideDeclineAll: false,
  default: false,
  showNoticeTitle: true,
  translations: {
    en: {
      ok: "Accept all",
      decline: "Reject all",
      consentNotice: {
        title: "Cookie preferences",
        description: "Choose whether to allow simulated analytics on this test site.",
        learnMore: "Cookie settings"
      },
      purposes: { analytics: "Analytics" }
    }
  },
  services: [{ name: service, title: "Simulated analytics", purposes: ["analytics"] }],
  ...(retainedCookieWithdrawalStorage || liveStorageReturn ? { callback: (allowed, configuredService) => {
    if (configuredService.name !== service) return;
    if (allowed) {
      acceptedInThisDocument = true;
      localStorage.setItem("optional-analytics", "active");
    } else if (acceptedInThisDocument) {
      localStorage.removeItem("optional-analytics");
    }
  } } : {})
};

document.addEventListener("DOMContentLoaded", () => {
  const banner = document.getElementById("certscore-fixture-consent-banner");
  const klaroRoot = document.getElementById("klaro");
  const settings = document.getElementById("cookie-settings");
  const readback = document.querySelector("[data-certscore-fixture-decision]");
  const manager = window.klaro.getManager(window.klaroConfig);
  if (location.hostname === "127.0.0.1" && document.body.dataset.fixtureRejectOverride === "true") {
    manager.updateConsent(service, true);
    manager.saveAndApplyConsents();
  }
  const variant = document.body.dataset.fixturePage;
  const consentGated = (useLocalStorage || cookieExpiryFixture) && variant === "runtime-transport";
  const stress = variant === "dirty" && document.body.dataset.fixtureStress === "true" &&
    location.hostname === "127.0.0.1";
  const collectorOrigin = location.hostname === "127.0.0.1" ? document.body.dataset.fixtureCollectorOrigin : undefined;
  if (collectorOrigin && ["dirty", "clean"].includes(variant) && typeof window.__certscoreCrossPageRejectProbe === "function") {
    const denial = document.cookie.split(/;\s*/).find(entry => entry.startsWith(storageName + "="));
    const saved = denial && JSON.parse(decodeURIComponent(denial.slice(storageName.length + 1)))?.[service];
    const resource = saved === false && manager.getConsent(service) === false ? "analytics.json" : "earlier-analytics.json";
    const worker = document.body.dataset.fixtureWorkerAnalytics === "true";
    const frameOrigin = document.body.dataset.fixtureCrossOriginFrame;
    const nestedIframe = document.body.dataset.fixtureNestedIframe === "true";
    const mixedReturn = document.body.dataset.fixtureMixedReturnAnalytics === "true" &&
      variant === "dirty" && resource === "analytics.json";
    const returnStorageEvidence = mixedReturn && document.body.dataset.fixtureReturnStorageEvidence === "true";
    if (retainedCookieWithdrawalStorage && resource === "earlier-analytics.json") {
      document.cookie = "_ttp=synthetic-fixture; Path=/; SameSite=Lax";
    }
    if (returnStorageEvidence) {
      // Use a recognized name with a fixed synthetic value to exercise cookie classification.
      document.cookie = "_clck=synthetic-fixture; Path=/; SameSite=Lax";
      localStorage.setItem("optional-analytics", "synthetic-fixture");
    }
    if (frameOrigin) {
      const frame = document.createElement("iframe");
      frame.title = "Synthetic cross-origin analytics iframe";
      const frameName = variant === "clean" ? "quiet-analytics" : resource.slice(0, -5);
      frame.src = nestedIframe ? "/fixture-resources/" + frameName + "-parent.html"
        : frameOrigin + "/fixture-resources/" + frameName + "-frame.html";
      document.body.append(frame);
    }
    if (worker) {
      const name = mixedReturn || !frameOrigin && variant === "dirty" ? resource.slice(0, -5) : "quiet-analytics";
      window.fixtureAnalyticsWorker = new Worker("/fixture-resources/" + name + "-worker.js");
    }
    if (document.body.dataset.fixtureIframeAnalytics === "true") {
      const frame = document.createElement("iframe");
      frame.title = "Synthetic analytics iframe";
      const frameName = returnStorageEvidence ? "analytics"
        : frameOrigin || worker || variant === "clean" ? "quiet-analytics" : resource.slice(0, -5);
      frame.src = "/fixture-resources/" + frameName + "-frame.html";
      document.body.append(frame);
    }
    if (mixedReturn || nestedIframe && variant === "dirty" && resource === "analytics.json" ||
        (document.body.dataset.fixtureIframeAnalytics !== "true" && !worker && !frameOrigin && variant === "dirty")) {
      void fetch(new URL("/fixture-resources/" + resource, collectorOrigin), {
        credentials: "omit", keepalive: resource === "earlier-analytics.json",
      }).then(response => response.json()).catch(() => {});
    }
  }
  let previousDecision;

  function sync() {
    const cookie = document.cookie.split(/;\s*/).find(entry => entry.startsWith(storageName + "="));
    const raw = useLocalStorage ? localStorage.getItem(storageName) : cookie?.slice(storageName.length + 1);
    const savedChoice = raw ? JSON.parse(decodeURIComponent(raw))?.[service] : undefined;
    const consent = manager.getConsent(service);
    const decision = typeof savedChoice !== "boolean" ? "undecided"
      : consent === savedChoice ? consent ? "accepted" : "denied" : "unknown";
    if (decision !== previousDecision) {
      readback.dataset.certscoreFixtureDecision = decision;
      if (!useLocalStorage) {
        if (decision === "denied") localStorage.setItem("certscore_fixture_consent", "rejected");
        else localStorage.removeItem("certscore_fixture_consent");
      }

      if (retainedCookieWithdrawalStorage && decision === "denied" && previousDecision === undefined && window.__localKlaroReturn) {
        localStorage.setItem("optional-analytics", "active");
      } else if (!collectorOrigin && (variant === "dirty" || variant === "clean" && decision !== "denied" ||
          consentGated && decision === "accepted")) {
        if (!liveStorageReturn || decision === "accepted" || !acceptedInThisDocument) {
          localStorage.setItem("optional-analytics", "active");
        } else {
          localStorage.removeItem("optional-analytics");
        }
        void fetch("analytics.json", { cache: "no-store" }).then(response => response.json()).catch(() => {});
      } else if (variant === "clean" && decision === "denied" || consentGated) {
        localStorage.removeItem("optional-analytics");
      }
      if (stress) {
        // Exercise the classifier using documented names with fixed fixture values only.
        for (const name of ["_clck", "fs_uid", "_ttp", "_pin_unauth"]) {
          document.cookie = name + "=synthetic-fixture; Path=/; SameSite=Lax";
        }
        // This batch is canned. No DOM, keystrokes, or user data are recorded.
        void fetch("replay.json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fixture: true, events: [{ type: "view", id: "synthetic-checkout" }] })
        }).catch(() => {});
      }
      previousDecision = decision;
    }
    for (const button of klaroRoot.querySelectorAll("button")) {
      if (button.textContent.trim() === "Reject all") button.dataset.certscoreConsentAction = "reject";
    }
    const visibleControl = klaroRoot.querySelector(".cookie-notice, .cookie-modal, .cm-modal");
    banner.hidden = !visibleControl;
    settings.hidden = Boolean(visibleControl || decision === "undecided");
  }

  settings.addEventListener("click", () => {
    banner.hidden = false;
    window.klaro.show(window.klaroConfig, true);
  });
  new MutationObserver(sync).observe(klaroRoot, { childList: true, subtree: true, characterData: true });
  klaroRoot.addEventListener("click", () => queueMicrotask(sync), true);
  sync();
});
