(() => {
  const { variant, shortChoice, collector } = document.body.dataset;
  const dirty = variant === "dirty";
  const lifetimeMs = 4_000;
  const markerCookie = "fixture_analytics_marker";
  const aggregateKey = "fixture_analytics_aggregate";
  const visitorKey = "fixture_advertising_visitor";
  const serviceIds = ["analytics_pageviews", "analytics_performance", "advertising"];
  const titles = ["Pageview Analytics", "Performance Analytics", "Demo Advertising"];
  const pending = [];
  const cookiePath = location.pathname.slice(0, location.pathname.lastIndexOf("/") + 1);
  let expiryTimer;
  let phase = "startup";

  function removeAggregate() {
    clearTimeout(expiryTimer);
    localStorage.removeItem(aggregateKey);
    document.cookie = `${markerCookie}=; Max-Age=0; Path=${cookiePath}; SameSite=Lax`;
  }

  function checkAggregateExpiry() {
    const expiry = Number(localStorage.getItem(aggregateKey));
    if (expiry > Date.now()) expiryTimer = setTimeout(checkAggregateExpiry, expiry - Date.now());
    else if (expiry) localStorage.removeItem(aggregateKey);
  }

  function collect(service) {
    if (service === "analytics_pageviews") {
      document.cookie = `${markerCookie}=synthetic; Max-Age=${dirty ? 86400 : 4}; Path=${cookiePath}; SameSite=Lax`;
      if (!dirty) {
        clearTimeout(expiryTimer);
        localStorage.setItem(aggregateKey, String(Date.now() + lifetimeMs));
        checkAggregateExpiry();
      }
    }
    if (dirty && service === "advertising") {
      localStorage.setItem(visitorKey, localStorage.getItem(visitorKey) || `fixture-${crypto.randomUUID()}`);
    }
    pending.push(fetch(`${collector}/${variant}/${service}?phase=${phase}`, { credentials: "omit" })
      .then(response => {
        if (!response.ok) throw new Error("Synthetic collector did not acknowledge the request");
      }));
  }

  if (!dirty) checkAggregateExpiry();
  const config = {
    elementID: "klaro",
    lang: "en",
    storageMethod: "cookie",
    storageName: "fixture_service_choice",
    cookiePath,
    cookieExpiresAfterDays: shortChoice === "true" ? 5 / 86_400 : dirty ? 240 : 30,
    groupByPurpose: false,
    acceptAll: true,
    hideDeclineAll: false,
    default: false,
    translations: {
      en: {
        ok: "Accept all", decline: "Reject all", acceptSelected: "Accept selected", save: "Save choices",
        purposes: { analytics: "Analytics", advertising: "Advertising" },
        consentNotice: { title: "Cookie preferences", description: "Choose which synthetic services can run.", learnMore: "Cookie settings" },
      },
    },
    services: serviceIds.map((name, index) => ({
      name,
      title: titles[index],
      purposes: [name === "advertising" ? "advertising" : "analytics"],
      callback(allowed) {
        if (allowed) collect(name);
        else if (name === "analytics_pageviews" && !dirty) removeAggregate();
      },
    })),
  };

  document.getElementById("settings").addEventListener("click", () => klaro.show(config, true));
  document.addEventListener("click", event => {
    if (event.target.closest("#klaro button")) phase = "choice";
  }, true);
  const manager = klaro.getManager(config);
  if (!manager.confirmed) klaro.show(config);
  if (dirty) collect("advertising");
  window.fixtureIdle = () => Promise.all(pending);
  document.body.dataset.fixtureReady = "true";
})();
