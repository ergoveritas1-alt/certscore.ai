// Static A_dirty canary. Cookie values and the replay marker are fixed literals.
(() => {
  "use strict";

  const decision = document.querySelector("[data-certscore-fixture-decision]");
  if (!decision || document.body.dataset.fixturePage !== "dirty" ||
      document.body.dataset.fixtureDirtyLive !== "true") return;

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
  const retainAdvertisingCookie = document.body.dataset.fixtureLiveStorageReturn === "true";
  function sendFixtureSignals() {
    const current = decision.dataset.certscoreFixtureDecision;
    if (current === previous || current === "unknown") return;
    previous = current;
    for (const name of ["_clck", "fs_uid", "_ttp", "_pin_unauth"]) {
      if (retainAdvertisingCookie && name === "_ttp" && (current !== "undecided" ||
          document.cookie.split(/;\s*/).some(value => value.startsWith("_ttp=")))) continue;
      document.cookie = name + "=synthetic-fixture; Path=" + location.pathname + "; Secure; SameSite=Lax";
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
