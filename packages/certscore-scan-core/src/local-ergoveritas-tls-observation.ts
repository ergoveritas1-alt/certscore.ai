import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { connect as connectTcp } from "node:net";
import { connect, createSecureContext, type SecureVersion } from "node:tls";
import type { BrowserContext } from "playwright";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import { observeLocalTlsSafetySignals } from "./local-ergoveritas-tls-safety-signals.js";
import { probeStrictTls } from "./scanners/pre-consent-runtime-scanner.js";

const handshakeProfiles = [
  { protocol: "TLSv1", suite: "AES128-SHA", allowLegacy: true },
  { protocol: "TLSv1.1", suite: "AES128-SHA", allowLegacy: true },
  { protocol: "TLSv1.2", suite: "ECDHE-RSA-AES128-GCM-SHA256", allowLegacy: false },
  { protocol: "TLSv1.2", suite: "AES128-SHA", allowLegacy: true },
  { protocol: "TLSv1.3", suite: "TLS_AES_128_GCM_SHA256", allowLegacy: false },
] satisfies { protocol: SecureVersion; suite: string; allowLegacy: boolean }[];

type HandshakeProfile = { protocol: SecureVersion; suite: string; allowLegacy: boolean };
type HandshakeOutcome =
  { outcome: "negotiated" | "inconclusive"; protocol: string | null; cipher: string; standardName: string; certificateAuthorized: boolean } |
  { outcome: "server_rejected" | "client_unavailable" | "inconclusive"; errorCode: string };
type HandshakeResult = { offered: Pick<HandshakeProfile, "protocol" | "suite"> } & HandshakeOutcome;

const serverRejections = new Set([
  "ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION",
  "ERR_SSL_SSLV3_ALERT_HANDSHAKE_FAILURE",
  "ERR_SSL_SSL/TLS_ALERT_HANDSHAKE_FAILURE",
]);

function observeHandshake(target: URL, ca: string, profile: HandshakeProfile, signal: AbortSignal) {
  signal.throwIfAborted();
  const offered = { protocol: profile.protocol, suite: profile.suite };
  // Node requires a nonempty legacy cipher list when applying a security
  // level rule. For TLS 1.3 the exact version pin rules out that legacy list.
  const cipherRule = profile.protocol === "TLSv1.3" ? ":DEFAULT:@SECLEVEL=0" : ":@SECLEVEL=0";
  const options = {
    ca, minVersion: profile.protocol, maxVersion: profile.protocol,
    ciphers: profile.suite + (profile.allowLegacy ? cipherRule : ""),
  };
  let secureContext;
  try {
    secureContext = createSecureContext(options);
  } catch (error) {
    const errorCode = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
    if (errorCode !== "ERR_SSL_NO_CIPHER_MATCH") throw error;
    return Promise.resolve<HandshakeResult>({ offered, outcome: "client_unavailable", errorCode });
  }
  return new Promise<HandshakeResult>(resolve => {
    const socket = connect({
      host: "127.0.0.1", port: Number(target.port), servername: target.hostname,
      secureContext, rejectUnauthorized: true,
    });
    const finish = (result: HandshakeOutcome) => {
      signal.removeEventListener("abort", abort);
      resolve({ offered, ...result });
      socket.destroy();
    };
    const abort = () => finish({ outcome: "inconclusive", errorCode: "ABORTED" });
    signal.addEventListener("abort", abort, { once: true });
    socket.setTimeout(1_500, () => finish({ outcome: "inconclusive", errorCode: "TIMEOUT" }));
    socket.once("error", (error: NodeJS.ErrnoException) => {
      const errorCode = error.code ?? "UNKNOWN";
      const outcome = errorCode === "ERR_SSL_NO_CIPHERS_AVAILABLE" ? "client_unavailable"
        : serverRejections.has(errorCode) ? "server_rejected" : "inconclusive";
      finish({ outcome, errorCode });
    });
    socket.once("secureConnect", () => {
      const protocol = socket.getProtocol();
      const cipher = socket.getCipher();
      finish({
        outcome: protocol === profile.protocol && cipher.name === profile.suite && socket.authorized
          ? "negotiated" : "inconclusive",
        protocol, cipher: cipher.name, standardName: cipher.standardName, certificateAuthorized: socket.authorized,
      });
    });
  });
}

function clientCipherInventory(): HandshakeProfile[] {
  const protocols = [
    ["TLSv1", "-tls1"],
    ["TLSv1.1", "-tls1_1"],
    ["TLSv1.2", "-tls1_2"],
  ] as const;
  const tls13Candidates = [
    "TLS_AES_128_GCM_SHA256", "TLS_AES_256_GCM_SHA384", "TLS_CHACHA20_POLY1305_SHA256",
    "TLS_AES_128_CCM_SHA256", "TLS_AES_128_CCM_8_SHA256", "TLS_SHA256_SHA256", "TLS_SHA384_SHA384",
  ];
  const inventory = (options: string[]) => [...new Set(execFileSync(
    "openssl", ["ciphers", "-s", ...options, "ALL:@SECLEVEL=0"],
    { encoding: "utf8", timeout: 1_000, maxBuffer: 8_192 },
  ).trim().split(":").filter(Boolean))];
  const preTls13 = protocols.flatMap(([protocol, flag]) => inventory([flag])
    .map(suite => ({ protocol, suite, allowLegacy: true })));
  const tls13 = inventory(["-tls1_3", "-ciphersuites", tls13Candidates.join(":")])
    .map(suite => ({ protocol: "TLSv1.3" as const, suite, allowLegacy: true }));
  return [...preTls13, ...tls13];
}

type LegacyProtocol = "SSLv2" | "SSLv3";

function legacyClientHello(protocol: LegacyProtocol) {
  if (protocol === "SSLv2") {
    // Standard SSLv2 hello offering the historical RSA cipher identifiers.
    const cipherSpecs = Buffer.from([1, 0, 128, 2, 0, 128, 7, 0, 192]);
    const header = Buffer.from([1, 0, 2, 0, cipherSpecs.length, 0, 0, 0, 16]);
    const body = Buffer.concat([header, cipherSpecs, randomBytes(16)]);
    return Buffer.concat([Buffer.from([0x80, body.length]), body]);
  }
  // SSLv3 ClientHello using the original record version, no extensions, and
  // ordinary RSA cipher identifiers. No application data follows the hello.
  const cipherSuites = Buffer.from([0, 4, 0, 5, 0, 9, 0, 10]);
  const body = Buffer.concat([
    Buffer.from([3, 0]), randomBytes(32), Buffer.from([0, 0, cipherSuites.length]),
    cipherSuites, Buffer.from([1, 0]),
  ]);
  const handshake = Buffer.concat([Buffer.from([1, 0, 0, body.length]), body]);
  return Buffer.concat([Buffer.from([22, 3, 0, 0, handshake.length]), handshake]);
}

function observeLegacyOffer(
  port: number,
  protocol: LegacyProtocol,
  signal: AbortSignal,
  readServerRejection: (clientPort: number) => string | undefined,
) {
  signal.throwIfAborted();
  return new Promise<{
    protocol: LegacyProtocol;
    serverRejection?: string;
    alert?: number;
    outcome: "server_rejected" | "inconclusive";
  }>(resolve => {
    const socket = connectTcp({ host: "127.0.0.1", port });
    let clientPort: number | undefined;
    const finish = (alert?: number) => {
      signal.removeEventListener("abort", abort);
      const serverRejection = clientPort ? readServerRejection(clientPort) : undefined;
      resolve({
        protocol, serverRejection, alert,
        outcome: alert === 70 || serverRejection === "ERR_SSL_UNSUPPORTED_PROTOCOL" ||
          serverRejection === "ERR_SSL_VERSION_TOO_LOW" ? "server_rejected" : "inconclusive",
      });
      socket.destroy();
    };
    const abort = () => finish();
    signal.addEventListener("abort", abort, { once: true });
    socket.once("connect", () => {
      clientPort = socket.localPort;
      socket.write(legacyClientHello(protocol));
    });
    let firstRecord = Buffer.alloc(0);
    socket.on("data", chunk => {
      firstRecord = Buffer.concat([firstRecord, chunk.subarray(0, 7)]);
      if (firstRecord.length >= 7) {
        const alert = firstRecord[0] === 21 && firstRecord[3] === 0 && firstRecord[4] === 2 && firstRecord[5] === 2
          ? firstRecord[6] : undefined;
        finish(alert);
      }
    });
    socket.once("end", () => finish());
    socket.once("error", () => finish());
    socket.setTimeout(1_500, () => finish());
  });
}

type BrowserTlsResponse = {
  type: string;
  response: {
    url: string;
    status: number;
    remoteIPAddress?: string;
    securityDetails?: { protocol: string; cipher: string; keyExchange: string; keyExchangeGroup?: string; mac?: string; issuer: string };
  };
};

/** Opt-in fixture observer. Its pinned handshake profiles never run in the public scanner. */
export async function runLocalErgoVeritasTlsObservation(input: {
  context: BrowserContext;
  origin: string;
  issuer: string;
  ca: string;
  signal: AbortSignal;
  observeSafetySignals?: boolean;
  requireDeflateOffer?: boolean;
  expandedInventory?: { readServerRejection: (clientPort: number) => string | undefined };
}) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^https:\/\/transport-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(input.origin) ||
      new URL(input.origin).origin !== input.origin) {
    throw new Error("The TLS configuration check requires an exact local fixture origin");
  }
  const url = new URL(input.origin);
  const budgetMs = input.expandedInventory ? 20_000 : 10_000;
  const deadline = Date.now() + budgetMs;
  const signal = AbortSignal.any([input.signal, AbortSignal.timeout(budgetMs)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const page = await bounded(() => input.context.newPage(), late => late.close());

  try {
    await bounded(() => page.route("**/*", route => {
      const request = route.request();
      return !signal.aborted && request.url() === url.href && request.method() === "GET" &&
        request.isNavigationRequest() && !request.redirectedFrom() && request.frame() === page.mainFrame()
        ? route.continue() : route.abort();
    }));
    const session = await bounded(() => input.context.newCDPSession(page), late => late.detach());
    let browser: BrowserTlsResponse["response"] | undefined;
    session.on("Network.responseReceived", (event: BrowserTlsResponse) => {
      if (event.type === "Document" && event.response.url === url.href) browser = event.response;
    });
    await bounded(() => session.send("Network.enable"));
    const response = await bounded(() => page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 4_000 }));
    if (response?.status() !== 200 || browser?.status !== 200 || browser.remoteIPAddress !== "127.0.0.1" ||
        browser.securityDetails?.issuer !== input.issuer || !browser.securityDetails.cipher) {
      throw new Error("Chromium did not retain a verified loopback TLS response");
    }
    const { protocol, cipher, keyExchange, keyExchangeGroup, mac } = browser.securityDetails;
    // Record how the ordinary public-scan probe handles loopback. Leave its
    // network guard in place and use only the scoped observer for the matrix.
    const strictTlsProbe = await bounded(() => probeStrictTls(
      "https://127.0.0.1:" + url.port, signal, deadline, {},
    ));
    const profiles = input.expandedInventory ? clientCipherInventory() : handshakeProfiles;
    const handshakes = [];
    for (const profile of profiles) {
      handshakes.push(await bounded(() => observeHandshake(url, input.ca, profile, signal)));
    }
    const legacyOffers = [];
    const readServerRejection = input.expandedInventory?.readServerRejection;
    if (readServerRejection) {
      for (const protocol of ["SSLv2", "SSLv3"] as const) {
        legacyOffers.push(await bounded(() => observeLegacyOffer(Number(url.port), protocol, signal, readServerRejection)));
      }
    }
    const safetySignals = input.observeSafetySignals || input.requireDeflateOffer
      ? await bounded(() => observeLocalTlsSafetySignals(url, input.ca, signal, input.requireDeflateOffer))
      : undefined;
    return {
      version: "local_ergoveritas_tls_observation.v1" as const,
      url: url.href,
      browser: { status: browser.status, peerAddress: browser.remoteIPAddress, protocol, cipher, keyExchange, keyExchangeGroup, mac },
      strictTlsProbe,
      handshakes,
      ...(input.expandedInventory ? { legacyOffers } : {}),
      ...(safetySignals ? { safetySignals } : {}),
    };
  } finally {
    await page.close().catch(() => {});
  }
}
