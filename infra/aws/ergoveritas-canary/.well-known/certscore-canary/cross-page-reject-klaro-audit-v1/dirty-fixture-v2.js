// Static A_dirty canary. Cookie values and the replay marker are fixed literals.
(() => {
  "use strict";

  const decision = document.querySelector("[data-certscore-fixture-decision]");
  if (!decision || document.body.dataset.fixturePage !== "dirty" ||
      document.body.dataset.fixtureDirtyLive !== "true") return;

  // The same-origin static endpoint receives only fixed fixture parameters.
  function sendMatomoEvent(event) {
    const query = new URLSearchParams({ idsite: "1", rec: "1", e_c: "fixture", e_a: event });
    void fetch("matomo.php?" + query, {
      credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer",
    }).catch(() => {});
  }
  sendMatomoEvent("page_view");

  // Synthetic GPP readback for this exact page. GPC is received, while the
  // California sale and sharing opt-out fields deliberately remain off.
  const ping = () => ({
    gppVersion: "1.1", cmpStatus: "loaded", signalStatus: "ready",
    applicableSections: [8], sectionList: [8],
    parsedSections: {
      usca: [
        { Version: 1, SaleOptOutNotice: 1, SharingOptOutNotice: 1, SaleOptOut: 2, SharingOptOut: 2 },
        { GpcSegmentType: 1, Gpc: navigator.globalPrivacyControl === true },
      ],
    },
  });
  window.__gpp = (command, callback) => {
    if (typeof callback !== "function") return;
    if (command === "ping") callback(ping(), true);
    else if (command === "addEventListener") callback({
      eventName: "listenerRegistered", listenerId: 1, data: true, pingData: ping(),
    }, true);
    else callback(null, false);
  };

  let previous;
  let acceptedInDocument = false;
  let withdrawalEventScheduled = false;
  const retainAdvertisingCookie = document.body.dataset.fixtureLiveStorageReturn === "true";
  const loopbackFixture = location.protocol === "https:" &&
  ["www.ergoveritas.com", "ergoveritas.com"].includes(location.hostname) &&
  /^\/\.well-known\/certscore-canary\/cross-page-reject-klaro-audit-v1\/(starter|clean|dirty|reject)\.html$/.test(location.pathname);
  if (!loopbackFixture) return;
  const testSettings = loopbackFixture && document.body.dataset.fixtureCompleteness === "true";
  const gatedCookies = { fs_uid: "fullstory-replay", _pin_unauth: "pinterest-advertising" };
  const writeCookie = (name, value) => {
    document.cookie = name + "=" + value + "; Path=" + location.pathname + "; SameSite=Lax";
  };
  if (testSettings) {
    document.addEventListener("DOMContentLoaded", () => {
      window.klaro.getManager().watch({ update(_manager, event, payload) {
        if (event !== "saveConsents") return;
        for (const [name, service] of Object.entries(gatedCookies)) {
          if (payload?.consents?.[service] === true) writeCookie(name, "synthetic-fixture");
          if (payload?.consents?.[service] === false) writeCookie(name, "; Max-Age=0");
        }
      } });
    }, { once: true });
  }
  function sendFixtureSignals() {
    const current = decision.dataset.certscoreFixtureDecision;
    if (current === previous || current === "unknown") return;
    previous = current;
    if (current === "accepted") acceptedInDocument = true;
    if (current === "denied" && acceptedInDocument && !withdrawalEventScheduled) {
      withdrawalEventScheduled = true;
      // Allow time for the scanner to read the saved denial before the event.
      setTimeout(() => {
        if (decision.dataset.certscoreFixtureDecision === "denied") sendMatomoEvent("post_withdrawal");
      }, 1_000);
    }
    for (const name of ["_clck", "fs_uid", "_ttp", "_pin_unauth"]) {
      if (testSettings && current !== "undecided" && Object.hasOwn(gatedCookies, name)) continue;
      if (retainAdvertisingCookie && name === "_ttp" && (current !== "undecided" ||
          document.cookie.split(/;\s*/).some(value => value.startsWith("_ttp=")))) continue;
      writeCookie(name, "synthetic-fixture");
    }
    // The public canary is on static hosting. This GET fetches a canned marker and sends no cookies or event payload.
    void fetch("dirty-replay.json", { credentials: "omit", cache: "no-store" })
      .then(response => response.json())
      .catch(() => {});
  }

  new MutationObserver(sendFixtureSignals).observe(decision, {
    attributes: true, attributeFilter: ["data-certscore-fixture-decision"]
  });
  sendFixtureSignals();
})();
