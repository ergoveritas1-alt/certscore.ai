const publicPages = new Set([
  "/", "/pricing", "/sample-report", "/how-it-works", "/methodology", "/what-is-certscore",
  "/faq", "/contact", "/contact-sales", "/book-demo", "/monitor-site", "/about",
  "/privacy", "/privacy-request", "/terms", "/security", "/ccpa", "/gdpr", "/regulatory",
  "/browser-extension", "/guides", "/insights", "/releases", "/solutions", "/benchmarks",
  "/compare", "/developers", "/press", "/editorial-policy", "/findings", "/api-pulse"
]);

export function isCaliforniaMeasurementPage(path: string) {
  return publicPages.has(path) ||
    /^\/(?:guides|insights|releases|solutions|benchmarks|compare|developers)\/[a-z][a-z0-9-]{0,100}$/.test(path);
}

export async function checkCaliforniaMeasurement(signal: AbortSignal) {
  try {
    const response = await fetch("/api/public/measurement-policy", {
      cache: "no-store", credentials: "omit", mode: "same-origin", redirect: "error",
      referrerPolicy: "no-referrer", signal
    });
    return response.status === 204 && response.headers.get("X-CertScore-Measurement") === "public-page-measurement";
  } catch {
    return false;
  }
}
