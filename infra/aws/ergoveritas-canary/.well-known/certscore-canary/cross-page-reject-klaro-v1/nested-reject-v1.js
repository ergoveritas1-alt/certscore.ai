document.addEventListener("DOMContentLoaded", () => {
  if (location.origin !== "https://www.ergoveritas.com" || window.__certscoreErgoNestedCanary !== true ||
      typeof window.__certscoreCrossPageRejectProbe !== "function") return;
  const variant = document.body.dataset.fixturePage;
  if (variant !== "dirty" && variant !== "clean") return;

  const storageName = "certscore_klaro_fixture";
  const service = "fixture-analytics";
  const cookie = document.cookie.split(/;\s*/).find(entry => entry.startsWith(storageName + "="));
  const saved = cookie && JSON.parse(decodeURIComponent(cookie.slice(storageName.length + 1)))?.[service];
  const rejected = saved === false && window.klaro.getManager(window.klaroConfig).getConsent(service) === false;
  const resource = variant === "clean" ? "quiet-analytics" : rejected ? "analytics" : "earlier-analytics";
  const prefix = "/.well-known/certscore-canary/cross-page-reject-klaro-v1/nested-v1/";
  const frame = document.createElement("iframe");
  frame.title = "Synthetic analytics parent frame";
  frame.src = prefix + resource + "-parent.html";
  document.body.append(frame);

  if (variant === "dirty" && rejected) {
    const endpoint = "https://d3o6ltn0513iqg.cloudfront.net" + prefix + "analytics.json";
    fetch(endpoint, { credentials: "omit", redirect: "error" }).then(result => result.json()).catch(() => {});
  }
});
