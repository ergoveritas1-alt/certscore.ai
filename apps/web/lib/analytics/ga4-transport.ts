// gtag can flush an already-buffered event on pagehide after ga-disable is set.
// Install before loading the tag so its captured fetch/beacon also honors withdrawal.
export function guardGa4Delivery(ids: readonly string[], activeDestination: () => string | undefined) {
  const collector = /^https:\/\/(?:[a-z0-9-]+\.)*(?:google-analytics\.com|analytics\.google\.com)\/(?:g|j)\/collect(?:[?#]|$)/i;
  function disabled(input: string | URL | Request) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!collector.test(url)) return false;
    const destination = new URL(url).searchParams.get("tid");
    return destination !== null && ids.includes(destination) && destination !== activeDestination();
  }

  if (window.fetch) {
    const fetch = window.fetch.bind(window);
    window.fetch = (input, init) => disabled(input)
      ? Promise.resolve(new Response(null, { status: 204 }))
      : fetch(input, init);
  }
  if (window.navigator?.sendBeacon) {
    const sendBeacon = window.navigator.sendBeacon.bind(window.navigator);
    window.navigator.sendBeacon = (url, data) => disabled(url) || sendBeacon(url, data);
  }
}
