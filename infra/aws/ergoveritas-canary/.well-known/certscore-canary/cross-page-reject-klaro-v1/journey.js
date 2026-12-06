const service = "fixture-analytics";
const storageName = "certscore_klaro_fixture";

window.klaroConfig = {
  elementID: "klaro",
  version: 1,
  lang: "en",
  storageMethod: "cookie",
  storageName,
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
  services: [{ name: service, title: "Simulated analytics", purposes: ["analytics"] }]
};

document.addEventListener("DOMContentLoaded", () => {
  const banner = document.getElementById("certscore-fixture-consent-banner");
  const klaroRoot = document.getElementById("klaro");
  const settings = document.getElementById("cookie-settings");
  const readback = document.querySelector("[data-certscore-fixture-decision]");
  const manager = window.klaro.getManager(window.klaroConfig);
  const variant = document.body.dataset.fixturePage;
  const stress = variant === "dirty" && document.body.dataset.fixtureStress === "true" &&
    location.hostname === "127.0.0.1";
  let previousDecision;

  function sync() {
    const cookie = document.cookie.split(/;\s*/).find(entry => entry.startsWith(storageName + "="));
    const savedChoice = cookie ? JSON.parse(decodeURIComponent(cookie.slice(storageName.length + 1)))?.[service] : undefined;
    const consent = manager.getConsent(service);
    const decision = typeof savedChoice !== "boolean" ? "undecided"
      : consent === savedChoice ? consent ? "accepted" : "denied" : "unknown";
    if (decision !== previousDecision) {
      readback.dataset.certscoreFixtureDecision = decision;
      if (decision === "denied") localStorage.setItem("certscore_fixture_consent", "rejected");
      else localStorage.removeItem("certscore_fixture_consent");

      if (variant === "dirty" || variant === "clean" && decision !== "denied") {
        localStorage.setItem("optional-analytics", "active");
        void fetch("analytics.json", { cache: "no-store" }).then(response => response.json()).catch(() => {});
      } else if (variant === "clean" && decision === "denied") {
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
