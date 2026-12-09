(() => {
  const dirty = document.body.dataset.variant === "dirty";
  const storageName = "fixture_consent_coverage";
  const recordKey = "fixture_consent_decision";
  const root = document.createElement("div");
  root.id = "klaro";
  document.body.append(root);

  const disclose = () => {
    for (const panel of root.querySelectorAll(".cookie-notice, .cookie-modal")) {
      if (!panel.querySelector('[aria-label="Synthetic service disclosures"]')) {
        panel.append(document.getElementById("disclosures").content.cloneNode(true));
      }
    }
  };
  new MutationObserver(disclose).observe(root, { childList: true, subtree: true });

  function collect(name) {
    document.cookie = `fixture_demo_${name}=synthetic; Max-Age=86400; Path=/fixture/consent-coverage/; SameSite=Lax`;
    void fetch(`${name}.json`).catch(() => {});
  }
  const config = {
    elementID: "klaro",
    lang: "en",
    storageMethod: "cookie",
    storageName,
    cookiePath: "/fixture/consent-coverage/",
    cookieExpiresAfterDays: 30,
    acceptAll: true,
    hideDeclineAll: false,
    default: false,
    translations: {
      en: {
        ok: "Accept all", decline: "Reject all", acceptSelected: "Accept selected", save: "Save choices",
        purposes: { analytics: "Analytics", advertising: "Advertising" },
        consentNotice: { title: "Cookie preferences", description: "Control the synthetic services.", learnMore: "Cookie settings" },
      },
    },
    services: [
      { name: "analytics", title: "Demo analytics", purposes: ["analytics"], callback: allowed => { if (allowed) collect("analytics"); } },
      { name: "advertising", title: "Demo advertising", purposes: ["advertising"], default: dirty,
        callback: allowed => { if (allowed) collect("advertising"); } },
    ],
  };
  const manager = klaro.getManager(config);
  if (!dirty) {
    manager.watch({ update(_manager, event, payload) {
      if (event === "saveConsents") {
        localStorage.setItem(recordKey, JSON.stringify({
          savedAt: new Date().toISOString(),
          choice: { analytics: payload.consents.analytics, advertising: payload.consents.advertising },
        }));
      }
    }});
  } else {
    collect("unlisted");
  }
  document.getElementById("settings").addEventListener("click", () => klaro.show(config, true));
  klaro.show(config);
  document.body.dataset.fixtureReady = "true";
})();
