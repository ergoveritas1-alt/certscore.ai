// A Dirty synthetic fixture only. The requests fetch a fixed test marker.
document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.fixtureDirtyLive !== "true") return;
  const decision = document.querySelector("[data-certscore-fixture-decision]");
  if (!decision) return;

  let accepted = decision.dataset.certscoreFixtureDecision === "accepted";
  const observer = new MutationObserver(() => {
    const current = decision.dataset.certscoreFixtureDecision;
    accepted ||= current === "accepted";
    if (!accepted || current !== "denied") return;
    observer.disconnect();
    for (const wait of [7500, 9000]) {
      setTimeout(() => {
        if (decision.dataset.certscoreFixtureDecision === "denied") {
          void fetch("analytics.json", { credentials: "omit", cache: "no-store" }).catch(() => {});
        }
      }, wait);
    }
  });
  observer.observe(decision, { attributes: true, attributeFilter: ["data-certscore-fixture-decision"] });
});
