const ergoAnalyticsEnabled = document.currentScript?.dataset.ergoAnalytics === "true";
let ergoAnalyticsStarted = false;

function applyErgoAnalytics(allowed) {
  if (!ergoAnalyticsEnabled) return;
  if (allowed !== true) {
    // Klaro saves the new choice before running service callbacks. Reloading
    // clears the running container and starts with that persisted choice.
    if (ergoAnalyticsStarted) window.location.reload();
    return;
  }
  if (ergoAnalyticsStarted) return;
  ergoAnalyticsStarted = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-KKJCG9NV";
  document.head.appendChild(script);
}

window.klaroConfig = {
  version: 1,
  lang: "en",
  privacyPolicy: "/privacy/",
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
        description: "Choose whether to allow optional features on the ErgoVeritas test site.",
        learnMore: "Cookie settings"
      },
      purposes: { functionality: "Optional site features", analytics: "Analytics and session replay" }
    }
  },
  services: [{
    name: "optional-feedback",
    title: "Optional page feedback",
    purposes: ["functionality"],
    callback: function (enabled) {
      const feedback = document.getElementById("ergo-optional-feedback");
      if (!feedback) return;
      if (!enabled) {
        feedback.replaceChildren();
      } else if (!feedback.firstElementChild) {
        const template = document.getElementById("ergo-feedback-template");
        feedback.append(template.content.cloneNode(true));
        feedback.querySelector("form").addEventListener("submit", event => event.preventDefault());
      }
    }
  }, {
    name: "ergo-analytics",
    title: "Google Analytics and Microsoft Clarity",
    purposes: ["analytics"],
    callback: applyErgoAnalytics
  }]
};
document.getElementById("ergo-cookie-settings")?.addEventListener("click", () => {
  window.klaro.show(window.klaroConfig, true);
});
