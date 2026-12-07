(() => {
  const page = document.documentElement.dataset.journeyPage;
  const button = document.querySelector('[data-certscore-consent-action="reject"]');
  const acceptButton = document.querySelector('[data-certscore-consent-action="accept"]');
  const banner = document.querySelector("#certscore-fixture-consent-banner");
  const state = document.querySelector("[data-certscore-fixture-decision]");
  const analyticsKey = "optional-analytics";
  const cookieName = "certscore_fixture_choice";
  const stateKey = "certscore_fixture_consent";
  const cookiePath = new URL(".", location.href).pathname;

  function readChoice() {
    const decision = document.cookie.split(/;\s*/).find(part => part.startsWith(cookieName + "="))?.split("=")[1];
    return decision === "denied" || decision === "accepted" ? decision : "undecided";
  }

  function renderChoice() {
    const decision = readChoice();
    state.dataset.certscoreFixtureDecision = decision;
    state.textContent = "Recorded choice: " + decision;
    banner.hidden = decision !== "undecided";
    return decision;
  }

  function saveChoice(decision) {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = cookieName + "=" + decision + "; Path=" + cookiePath + "; SameSite=Lax" + secure;
    localStorage.setItem(stateKey, decision === "denied" ? "rejected" : "accepted");
    renderChoice();
  }

  const decision = renderChoice();
  if (page === "reject") {
    button.addEventListener("click", () => saveChoice("denied"));
    acceptButton.addEventListener("click", () => saveChoice("accepted"));
  } else if (page === "clean" && decision === "denied") {
    localStorage.removeItem(analyticsKey);
  } else {
    localStorage.setItem(analyticsKey, "synthetic");
    fetch("analytics.json", { cache: "no-store", credentials: "omit" }).then(response => response.json()).catch(() => {});
  }
})();
