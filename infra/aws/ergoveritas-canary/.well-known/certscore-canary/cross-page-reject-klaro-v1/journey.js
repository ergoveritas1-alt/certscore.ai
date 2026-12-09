const loopbackFixture = location.hostname === "127.0.0.1" ||
  location.hostname === "localhost" && location.protocol === "https:" &&
  document.body.dataset.fixtureTrustedLoopback === "true";
const service = "fixture-analytics";
const analyticsResource = "analytics.json";
const discloseAnalyticsEndpoint = loopbackFixture && document.body.dataset.fixtureSettingsEndpoints === "true";
const liveCmpDetails = location.protocol === "https:" &&
  ["www.ergoveritas.com", "ergoveritas.com"].includes(location.hostname) &&
  location.pathname === "/.well-known/certscore-canary/cross-page-reject-klaro-v1/cmp-details-v1.html";
const storageName = liveCmpDetails ? "certscore_klaro_cmp_details" : "certscore_klaro_fixture";
const useLocalStorage = loopbackFixture && document.body.dataset.fixtureLocalStorage === "true";

const cookieExpiryFixture = loopbackFixture && document.body.dataset.fixtureCookieExpiry === "true";
const loopbackHomepage = loopbackFixture && location.pathname === "/";
const renewalLifetimeSeconds = loopbackHomepage
  ? Number(document.body.dataset.fixtureCmpExpiryRenewal) : 0;
const lifetimeMonths = loopbackHomepage ? Number(document.body.dataset.fixtureCmpCookieLifetimeMonths) : 0;
let cmpCookieLifetimeDays = renewalLifetimeSeconds > 0 ? renewalLifetimeSeconds / 86_400 : 30;
if (lifetimeMonths === 5 || lifetimeMonths === 7) {
  const now = new Date();
  const expiry = new Date(now);
  expiry.setUTCDate(1);
  expiry.setUTCMonth(expiry.getUTCMonth() + lifetimeMonths);
  const lastDay = new Date(Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth() + 1, 0)).getUTCDate();
  expiry.setUTCDate(Math.min(now.getUTCDate(), lastDay));
  cmpCookieLifetimeDays = (expiry.getTime() - now.getTime()) / 86_400_000;
}
const retainedCookieWithdrawalStorage = loopbackFixture && document.body.dataset.fixturePage === "dirty" &&
  document.body.dataset.fixtureRetainedCookieWithdrawalStorage === "true";
const liveStorageReturn = location.protocol === "https:" && document.body.dataset.fixturePage === "dirty" &&
  document.body.dataset.fixtureLiveStorageReturn === "true";
const advertising = "fixture-advertising";
const performanceService = "fixture-performance";
const selectionVendorEvents = {
  "selection-analytics-pageview.json": "analytics-pageview",
  "selection-analytics-engagement.json": "analytics-engagement",
  "selection-advertising-impression.json": "meta-selection",
};
const journeyScriptUrl = document.currentScript?.src;
const selection = loopbackFixture && document.body.dataset.fixtureIndividualSelection;
const localFormsHost = location.protocol === "https:" && /^forms-[a-f0-9]{8}\.fixture\.test$/.test(location.hostname);
const localFormsHomepage = localFormsHost && location.pathname === "/";
const starterGranularity = (localFormsHomepage || selection && location.pathname === "/") &&
  document.body.dataset.fixtureStarterCmpGranularity === "true";
const sharedRejectRoster = loopbackFixture &&
  document.body.dataset.fixtureSharedRejectRoster === "true";
const hasIndependentServices = starterGranularity || sharedRejectRoster;
const localServiceIds = [service, performanceService, advertising];
const dirtySettings = loopbackFixture &&
  document.body.dataset.fixturePage === "dirty" && document.body.dataset.fixtureCompleteness === "true";
const describeCookieControl = name => discloseAnalyticsEndpoint ? { description: `Cookie control ${name}` } : {};
const cmpDetails = (liveCmpDetails || loopbackFixture || localFormsHomepage) &&
  document.getElementById("fixture-cmp-details");
const fixtureCookieAttributes = `Path=${liveCmpDetails ? location.pathname : "/"}; Max-Age=86400; SameSite=Lax${liveCmpDetails ? "; Secure" : ""}`;
let acceptedInThisDocument = false;

window.klaroConfig = {
  elementID: "klaro",
  version: 1,
  lang: "en",
  storageMethod: useLocalStorage ? "localStorage" : "cookie",
  storageName,
  ...(cookieExpiryFixture ? { cookieExpiresAfterDays: (document.body.dataset.fixturePage === "clean" ? 12 : 300) / 86_400 } : {}),
  ...(cmpDetails ? { cookieExpiresAfterDays: cmpCookieLifetimeDays,
    privacyPolicy: cmpDetails.dataset.policy,
    ...(liveCmpDetails ? { cookiePath: location.pathname } : {}) } : {}),
  acceptAll: true,
  hideDeclineAll: false,
  default: false,
  showNoticeTitle: true,
  translations: {
    en: {
      ok: "Accept all",
      decline: "Reject all",
      ...(starterGranularity ? { acceptSelected: "Accept selected", save: "Save choices" } : {}),
      consentNotice: {
        title: "Cookie preferences",
        description: "Choose whether to allow simulated analytics on this test site.",
        learnMore: "Cookie settings"
      },
      purposes: { analytics: "Analytics", ...(selection || hasIndependentServices ? { advertising: "Advertising" } : {}),
        ...(dirtySettings ? { tracking: "Optional tracking" } : {}) }
    }
  },
  services: [
    { name: service, title: starterGranularity ? "Pageview analytics" : "Simulated analytics", purposes: ["analytics"],
      ...(discloseAnalyticsEndpoint ? { description: `Request endpoint ${analyticsResource}` } : {}) },
    ...(hasIndependentServices ? [{ name: performanceService, title: "Performance analytics", purposes: ["analytics"] }] : []),
    ...(selection || hasIndependentServices ? [{ name: advertising, title: "Simulated advertising", purposes: ["advertising"] }] : []),
    ...(dirtySettings ? [
      { name: "clarity-replay", title: "Clarity replay (_clck)", purposes: ["tracking"], ...describeCookieControl("_clck") },
      { name: "fullstory-replay", title: "FullStory replay (fs_uid)", purposes: ["tracking"], ...describeCookieControl("fs_uid") },
      { name: "tiktok-advertising", title: "TikTok advertising (_ttp)", purposes: ["tracking"], ...describeCookieControl("_ttp") },
      { name: "pinterest-advertising", title: "Pinterest advertising (_pin_unauth)", purposes: ["tracking"], ...describeCookieControl("_pin_unauth") },
    ] : []),
  ],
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
  if (cmpDetails) {
    document.cookie = "ergo_fixture_locale=en; " + fixtureCookieAttributes;
    document.cookie = "ergo_fixture_probe=synthetic; " + fixtureCookieAttributes;
    const showDetails = () => {
      const notice = klaroRoot.querySelector(".cookie-notice");
      if (notice && !notice.querySelector("[data-fixture-cmp-disclosure]")) {
        notice.prepend(cmpDetails.content.cloneNode(true));
      }
    };
    new MutationObserver(showDetails).observe(klaroRoot, { childList: true, subtree: true });
    showDetails();
  }
  const manager = window.klaro.getManager(window.klaroConfig);
  if ((localFormsHomepage || starterGranularity) && document.body.dataset.fixtureStarterCmpEvidence === "true") {
    manager.watch({ update(_manager, event, payload) {
      if (event === "saveConsents" && typeof payload?.consents?.[service] === "boolean") {
        const serviceChoices = starterGranularity
          ? Object.fromEntries(localServiceIds.map(name => [name, payload.consents[name]])) : undefined;
        localStorage.setItem("ergo_fixture_cmp_decision", JSON.stringify({
          analytics: payload.consents[service], savedAt: new Date().toISOString(), serviceChoices,
        }));
        if (starterGranularity) {
          const active = [
            ...(serviceChoices[service] ? ["selection-analytics-pageview.json"] : []),
            ...(serviceChoices[performanceService] ? ["selection-analytics-engagement.json"] : []),
          ];
          // This canary intentionally leaks an ad impression for any partial
          // analytics opt-in, even when Advertising was explicitly left off.
          if (serviceChoices[advertising] || active.length && selection !== "quiet") active.push("selection-advertising-impression.json");
          setTimeout(() => {
            for (const resource of active) {
              window.__certscoreReplayVendor?.(selectionVendorEvents[resource]);
              void fetch(new URL(resource, journeyScriptUrl), { cache: "no-store", redirect: "error" })
                .then(response => response.json()).catch(() => {});
            }
          }, selection ? 400 : 180);
        }
      }
    } });
  }
  if (loopbackFixture && document.body.dataset.fixtureRejectOverride === "true") {
    manager.updateConsent(service, true);
    manager.saveAndApplyConsents();
  }
  const variant = document.body.dataset.fixturePage;
  const undoWithdrawal = variant === "dirty" && loopbackFixture &&
    document.body.dataset.fixtureDirtyWithdrawalFailure === "true";
  const consentGated = (useLocalStorage || cookieExpiryFixture) && variant === "runtime-transport";
  const stress = variant === "dirty" && document.body.dataset.fixtureStress === "true" &&
    loopbackFixture;
  const collectorOrigin = loopbackFixture ? document.body.dataset.fixtureCollectorOrigin : undefined;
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
  let acceptedBeforeWithdrawal = false;

  function sync() {
    const cookie = document.cookie.split(/;\s*/).find(entry => entry.startsWith(storageName + "="));
    const raw = useLocalStorage ? localStorage.getItem(storageName) : cookie?.slice(storageName.length + 1);
    const saved = raw ? JSON.parse(decodeURIComponent(raw)) : undefined;
    const savedChoice = saved?.[service];
    const consent = manager.getConsent(service);
    let decision = typeof savedChoice !== "boolean" ? "undecided"
      : consent === savedChoice ? consent ? "accepted" : "denied" : "unknown";
    if (hasIndependentServices && saved) {
      const choices = localServiceIds.map(name => saved[name]);
      const verified = localServiceIds.every(name => typeof saved[name] === "boolean" && manager.getConsent(name) === saved[name]);
      decision = !verified ? "unknown" : choices.every(Boolean) ? "accepted" : choices.some(Boolean) ? "mixed" : "denied";
    }
    if (decision !== previousDecision) {
      if (undoWithdrawal) {
        if (decision === "accepted") acceptedBeforeWithdrawal = true;
        if (decision === "denied" && acceptedBeforeWithdrawal) {
          acceptedBeforeWithdrawal = false;
          // Simulate a replay request while the saved withdrawal is still in effect.
          setTimeout(() => {
            if (readback.dataset.certscoreFixtureDecision !== "denied" || manager.getConsent(service) !== false) return;
            window.__certscoreReplayVendor?.("clarity-after-withdrawal");
            window.__certscoreReplayVendor?.("fullstory-after-withdrawal");
            void fetch("replay.json", { credentials: "omit", cache: "no-store", redirect: "error" })
              .then(response => response.json()).catch(() => {});
          }, 1_000);
          // Let the saved withdrawal read back before the dirty fixture restores Analytics.
          setTimeout(() => {
            if (readback.dataset.certscoreFixtureDecision !== "denied" || manager.getConsent(service) !== false) return;
            manager.updateConsent(service, true);
            manager.saveAndApplyConsents();
            sync();
          }, 5_000);
        }
      }
      if (cmpDetails && decision === "accepted") {
        document.cookie = "ergo_fixture_visit=synthetic; " + fixtureCookieAttributes;
      }
      readback.dataset.certscoreFixtureDecision = decision;
      if (!useLocalStorage && !liveCmpDetails) {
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
        window.__certscoreReplayVendor?.("analytics-pageview");
        void fetch(analyticsResource, { cache: "no-store" }).then(response => response.json()).catch(() => {});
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
      if (selection && !starterGranularity && decision === "accepted" && saved?.[advertising] === false && manager.getConsent(advertising) === false) {
        const endpoints = ["selection-analytics-pageview.json", "selection-analytics-engagement.json"];
        if (selection === "observe-advertising") endpoints.push("selection-advertising-impression.json");
        setTimeout(() => {
          for (const endpoint of endpoints) {
            window.__certscoreReplayVendor?.(selectionVendorEvents[endpoint]);
            void fetch(new URL(endpoint, journeyScriptUrl), { cache: "no-store", redirect: "error" }).then(response => response.json()).catch(() => {});
          }
        }, 400);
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
