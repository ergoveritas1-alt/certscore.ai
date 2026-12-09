const loopbackFixture = location.protocol === "https:" &&
  ["www.ergoveritas.com", "ergoveritas.com"].includes(location.hostname) &&
  /^\/\.well-known\/certscore-canary\/cross-page-reject-klaro-audit-v1\/(starter|clean|dirty|reject)\.html$/.test(location.pathname);
if (!loopbackFixture) throw new Error("Unexpected canary URL");
const service = "fixture-analytics";
const analyticsResource = "analytics.json";
const discloseAnalyticsEndpoint = loopbackFixture && document.body.dataset.fixtureSettingsEndpoints === "true";
const liveCmpDetails = false;
const storageName = "certscore_klaro_fixture";
const useLocalStorage = loopbackFixture && document.body.dataset.fixtureLocalStorage === "true";

const cookieExpiryFixture = loopbackFixture && document.body.dataset.fixtureCookieExpiry === "true";
const loopbackHomepage = loopbackFixture && location.pathname.endsWith("/starter.html");
const rejectSource = location.pathname.endsWith("/reject.html")
  ? /^\?from=(starter|clean|dirty)$/.exec(location.search)?.[1] : undefined;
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
const journeyScriptUrl = document.currentScript?.src;
const selection = loopbackFixture && document.body.dataset.fixtureIndividualSelection;
const localFormsHost = location.protocol === "https:" && /^forms-[a-f0-9]{8}\.fixture\.test$/.test(location.hostname);
const localFormsHomepage = localFormsHost && location.pathname.endsWith("/starter.html");
const starterGranularity = (localFormsHomepage || selection && location.pathname.endsWith("/starter.html")) &&
  document.body.dataset.fixtureStarterCmpGranularity === "true";
const sharedRejectRoster = loopbackFixture &&
  document.body.dataset.fixtureSharedRejectRoster === "true";
const hasIndependentServices = starterGranularity || (sharedRejectRoster && (!rejectSource || rejectSource === "starter"));
const localServiceIds = [service, performanceService, advertising];
const dirtySettings = rejectSource === "dirty" || loopbackFixture &&
  document.body.dataset.fixturePage === "dirty" && document.body.dataset.fixtureCompleteness === "true";
const describeCookieControl = name => discloseAnalyticsEndpoint ? { description: `Cookie control ${name}` } : {};
const cmpDetails = (liveCmpDetails || loopbackFixture || localFormsHomepage) &&
  document.getElementById("fixture-cmp-details");
const fixtureCookieAttributes = `Path=/.well-known/certscore-canary/cross-page-reject-klaro-audit-v1/; Max-Age=86400; SameSite=Lax; Secure`;
let acceptedInThisDocument = false;

window.klaroConfig = {
  elementID: "klaro",
  version: 1,
  lang: "en",
  storageMethod: useLocalStorage ? "localStorage" : "cookie",
  storageName,
  cookiePath: "/.well-known/certscore-canary/cross-page-reject-klaro-audit-v1/",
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
      localStorage.setItem("ergo_audit_v1_analytics", "active");
    } else if (acceptedInThisDocument) {
      localStorage.removeItem("ergo_audit_v1_analytics");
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
        localStorage.setItem("ergo_audit_v1_cmp_decision", JSON.stringify({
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
              void fetch(new URL(resource, journeyScriptUrl), { cache: "no-store", redirect: "error", credentials: "omit" })
                .then(response => response.json()).catch(() => {});
            }
          }, selection ? 400 : 180);
        }
      }
    } });
  }
  const variant = document.body.dataset.fixturePage;
  const undoWithdrawal = variant === "dirty" && document.body.dataset.fixtureDirtyWithdrawalFailure === "true";
  const consentGated = false;
  const collectorOrigin = undefined;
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
        if (decision === "denied") localStorage.setItem("ergo_audit_v1_consent", "rejected");
        else localStorage.removeItem("ergo_audit_v1_consent");
      }

      if (retainedCookieWithdrawalStorage && decision === "denied" && previousDecision === undefined && window.__localKlaroReturn) {
        localStorage.setItem("ergo_audit_v1_analytics", "active");
      } else if (!collectorOrigin && (variant === "dirty" || variant === "clean" && decision !== "denied" ||
          consentGated && decision === "accepted")) {
        if (!liveStorageReturn || decision === "accepted" || !acceptedInThisDocument) {
          localStorage.setItem("ergo_audit_v1_analytics", "active");
        } else {
          localStorage.removeItem("ergo_audit_v1_analytics");
        }
        void fetch(analyticsResource, { cache: "no-store", credentials: "omit" }).then(response => response.json()).catch(() => {});
      } else if (variant === "clean" && decision === "denied" || consentGated) {
        localStorage.removeItem("ergo_audit_v1_analytics");
      }
      if (selection && !starterGranularity && decision === "accepted" && saved?.[advertising] === false && manager.getConsent(advertising) === false) {
        const endpoints = ["selection-analytics-pageview.json", "selection-analytics-engagement.json"];
        if (selection === "observe-advertising") endpoints.push("selection-advertising-impression.json");
        setTimeout(() => {
          for (const endpoint of endpoints) {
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

      document.addEventListener("DOMContentLoaded", () => {
        if (document.body.dataset.fixturePage !== "dirty") return;
        const state = document.querySelector("[data-certscore-fixture-decision]");
        let accepted = state.dataset.certscoreFixtureDecision === "accepted";
        const probe = new MutationObserver(() => {
          accepted ||= state.dataset.certscoreFixtureDecision === "accepted";
          if (!accepted || state.dataset.certscoreFixtureDecision !== "denied") return;
          probe.disconnect();
          for (const wait of [7500, 9000]) {
            setTimeout(() => { void fetch("analytics.json", { cache: "no-store" }); }, wait);
          }
        });
        probe.observe(state, { attributes: true, attributeFilter: ["data-certscore-fixture-decision"] });
      });
