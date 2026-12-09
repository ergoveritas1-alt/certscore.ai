import type { BrowserContext, Response } from "playwright";
import { KLARO_LOOPBACK_CANARY_PATH } from "@certscore/contracts";
import { requireWithinActionBoundary } from "./action-operation-boundary.js";
import {
  extractCandidates,
  extractPolicyFacts,
  extractPolicySections,
  retainedArticle13SectionEvidenceFromSections,
  retainedPolicySectionsForObservation,
} from "./scanners/policy-surface-scanner.js";

async function requireLocalResponse(
  response: Response | null, url: string, issuer: string, contentType: string, allowedStatuses: number[] = [200],
) {
  if (!response || response.url() !== url || !allowedStatuses.includes(response.status()) || response.request().redirectedFrom() ||
      !response.headers()["content-type"]?.startsWith(contentType)) {
    throw new Error("The expected local privacy notice evidence did not load directly");
  }
  const [tls, peer] = await Promise.all([response.securityDetails(), response.serverAddr()]);
  if (!tls?.protocol || tls.issuer !== issuer || peer?.ipAddress !== "127.0.0.1") {
    throw new Error("Expected a loopback response from the fixture certificate issuer");
  }
  return { status: response.status(), protocol: tls.protocol, issuer: tls.issuer, peerAddress: peer.ipAddress };
}

/** Run the existing policy discovery and retention logic against an explicitly enabled local fixture. */
export async function runLocalErgoVeritasPrivacyNoticeObservation(input: {
  context: BrowserContext;
  origin: string;
  issuer: string;
  variant: "clean" | "dirty";
  signal: AbortSignal;
  observeCoverage?: boolean;
  transferFixtureUrl?: string;
}) {
  const { context, origin, issuer, variant, transferFixtureUrl } = input;
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^https:\/\/forms-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(origin) ||
      new URL(origin).origin !== origin || !["clean", "dirty"].includes(variant)) {
    throw new Error("The privacy notice observation requires an exact localhost fixture origin");
  }
  if (transferFixtureUrl) {
    const address = new URL(transferFixtureUrl);
    if (!input.observeCoverage || address.hostname !== new URL(origin).hostname || address.origin === origin ||
      address.protocol !== "https:" || !address.port || transferFixtureUrl !== address.origin + "/fixture/support-handoff") {
      throw new Error("Expected the exact, separate loopback processor fixture");
    }
  }

  const deadline = Date.now() + 15_000;
  const signal = AbortSignal.any([input.signal, AbortSignal.timeout(15_000)]);
  const bounded = <T>(run: () => Promise<T>, onLate?: (value: T) => Promise<void>) =>
    requireWithinActionBoundary(run, deadline, signal, onLate);
  const timeout = () => Math.max(1, deadline - Date.now());
  const root = origin + KLARO_LOOPBACK_CANARY_PATH;
  const pageUrl = root + variant + ".html";
  const noticeUrl = root + "local-privacy-notice-" + variant + ".html";
  const coverage = input.observeCoverage ? {
    support: root + "local-privacy-notice-support.html",
    legacy: root + "local-privacy-notice-legacy-chat.html",
    social: root + "local-privacy-notice-community.html",
    diagnostics: root + "local-privacy-notice-page-diagnostics.svg",
  } : undefined;
  const serviceUrls = coverage ? [coverage.support, coverage.legacy] : [];
  const documents = new Set([pageUrl, noticeUrl, ...serviceUrls]);
  const page = await bounded(() => context.newPage(), late => late.close());

  try {
    await bounded(() => page.route("**/*", route => {
      const request = route.request();
      if (transferFixtureUrl && !signal.aborted && !request.redirectedFrom() && request.method() === "POST" &&
        request.isNavigationRequest() && request.frame() === page.mainFrame() && page.url() === noticeUrl &&
        request.url() === transferFixtureUrl && request.postData() === "fixture_ticket=demo-support-ticket-01") {
        return route.continue();
      }
      if (signal.aborted || request.redirectedFrom() || request.method() !== "GET" ||
          request.frame() !== page.mainFrame()) return route.abort();
      if (request.isNavigationRequest() && documents.has(request.url())) return route.continue();
      if (coverage && request.url() === coverage.diagnostics && request.resourceType() === "image" &&
          page.url() === pageUrl) return route.continue();
      return route.abort();
    }));
    const [response, diagnosticResponse] = await bounded(() => Promise.all([
      page.goto(pageUrl, { waitUntil: "domcontentloaded", timeout: timeout() }),
      coverage ? page.waitForResponse(row => row.url() === coverage.diagnostics &&
        row.request().resourceType() === "image", { timeout: timeout() }) : null,
    ]));
    await bounded(() => requireLocalResponse(response, pageUrl, issuer, "text/html"));
    const readLinks = async () => (await bounded(() => page.locator("a[href]").evaluateAll(links =>
      links.filter((link): link is HTMLAnchorElement => link instanceof HTMLAnchorElement && link.getClientRects().length > 0)
        .map(link => ({ url: link.href, label: link.innerText.trim() }))
    )));
    const siteLinks = coverage ? (await readLinks()).filter(link =>
      serviceUrls.includes(link.url) || link.url === coverage.social) : [];
    const contactEmail = coverage ? await bounded(() => page.locator("#local-email").evaluate((input: HTMLInputElement) => ({
      required: input.required,
      nativeValidationEnabled: input.form ? !input.form.noValidate : null,
      label: input.labels?.[0]?.innerText.trim() ?? null,
    }))) : null;
    const readDocument = () => page.evaluate(() => ({
      html: document.documentElement.outerHTML,
      text: document.body.innerText,
    }));
    const startingPage = await bounded(readDocument);
    const candidate = extractCandidates(pageUrl, startingPage.html, startingPage.text)
      .find(row => row.normalizedUrl === noticeUrl && row.sameOrigin);
    if (!candidate || candidate.deterministicSurfaceType !== "privacy_policy") {
      throw new Error("The fixture link was not recognized as a privacy policy");
    }

    const [noticeResponse] = await bounded(() => Promise.all([
      page.waitForResponse(row => row.url() === noticeUrl && row.request().isNavigationRequest(), { timeout: timeout() }),
      page.getByRole("link", { name: candidate.linkText, exact: true }).click({ timeout: timeout() }),
    ]));
    const transport = await bounded(() => requireLocalResponse(noticeResponse, noticeUrl, issuer, "text/html"));
    await bounded(() => page.waitForLoadState("domcontentloaded", { timeout: timeout() }));
    if (page.url() !== noticeUrl) throw new Error("The notice page changed during capture");
    const notice = await bounded(readDocument);
    const sections = retainedPolicySectionsForObservation(extractPolicySections({
      html: notice.html, sourceUrl: noticeUrl, visibleText: notice.text,
    }));
    const facts = extractPolicyFacts(notice.text);
    let coverageEvidence;
    if (coverage && diagnosticResponse) {
      const controllerContact = await bounded(() => page.locator("main address[data-fixture-controller]:visible").evaluateAll(addresses =>
        addresses.map(address => ({
          text: (address as HTMLElement).innerText.trim(),
          mailto: address.querySelector('a[href^="mailto:"]')?.getAttribute("href") ?? null,
        }))
      ));
      const diagnostics = {
        url: coverage.diagnostics,
        resourceType: diagnosticResponse.request().resourceType(),
        ...await bounded(() => requireLocalResponse(diagnosticResponse, coverage.diagnostics, issuer, "image/svg+xml")),
      };
      const declaredServices = (await readLinks()).filter(link => serviceUrls.includes(link.url));
      const directChecks = [];
      for (const link of [...new Map([...siteLinks, ...declaredServices]
        .filter(row => serviceUrls.includes(row.url)).map(row => [row.url, row])).values()]) {
        const resource = await bounded(() => page.goto(link.url, { waitUntil: "domcontentloaded", timeout: timeout() }));
        const result = await bounded(() => requireLocalResponse(resource, link.url, issuer, "text/html", [200, 404]));
        const pageTitle = await bounded(() => page.title());
        directChecks.push({ ...link, ...result, pageTitle });
      }
      coverageEvidence = { siteLinks, declaredServices, diagnostics, contactEmail, controllerContact, directChecks };
    }
    let transferEvidence;
    if (transferFixtureUrl) {
      const refetchedNotice = await bounded(() => page.goto(noticeUrl, { waitUntil: "domcontentloaded", timeout: timeout() }));
      await bounded(() => requireLocalResponse(refetchedNotice, noticeUrl, issuer, "text/html"));
      const form = page.getByRole("form", { name: "Synthetic support handoff", exact: true });
      if (await bounded(() => form.getAttribute("action")) !== transferFixtureUrl) {
        throw new Error("Unexpected synthetic processor form action");
      }
      const [handoffResponse] = await bounded(() => Promise.all([
        page.waitForResponse(response => response.url() === transferFixtureUrl &&
          response.request().method() === "POST", { timeout: timeout() }),
        form.getByRole("button", { name: "Send synthetic ticket", exact: true }).click({ timeout: timeout() }),
      ]));
      const transport = await bounded(() => requireLocalResponse(handoffResponse, transferFixtureUrl, issuer, "application/json"));
      const receipt = await bounded(() => handoffResponse.json()) as { accepted?: boolean; processor?: string; modeledCountry?: string };
      if (receipt?.accepted !== true || receipt.processor !== "Demo US Support Processor" || receipt.modeledCountry !== "US") {
        throw new Error("Synthetic processor did not confirm the expected handoff");
      }
      transferEvidence = {
        url: transferFixtureUrl, method: "POST" as const, ...transport,
        processor: receipt.processor, modeledCountry: receipt.modeledCountry, syntheticTicketReceived: true,
      };
    }
    return {
      version: "local_ergoveritas_privacy_notice_observation.v1" as const,
      variant, pageUrl, noticeUrl, transport, candidate, visibleText: notice.text, retainedSections: sections,
      observedTopics: facts.observedTopics,
      ...(coverageEvidence ? { coverageEvidence } : {}),
      ...(transferEvidence ? { transferEvidence } : {}),
      article13Evidence: retainedArticle13SectionEvidenceFromSections(sections, noticeUrl),
    };
  } finally {
    await page.close().catch(() => {});
  }
}
