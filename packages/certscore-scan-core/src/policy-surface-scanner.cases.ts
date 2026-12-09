import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import nodeTest from "node:test";
import { gzipSync } from "node:zlib";
import { chromium, type Browser } from "playwright";
import {
  classifyPrivacySurface,
  policySurfaceObservationSchema,
  GDPR_TRANSPARENCY_TOPIC_PHRASE_REGISTRY,
  PRIVACY_EVIDENCE_LOCALE_REGISTRY,
  privacySurfacePathsForLocale,
  SUPPORTED_GDPR_TRANSPARENCY_LOCALES,
} from "@certscore/contracts";
import { createArtifactWriter } from "./artifact-writer.js";
import {
  applyGoverningPolicySelection,
  assessGoverningPolicyBodyEvidence,
  assessPolicyDocumentRoleForChildSelection,
  assessPolicyDocumentSubstance,
  assessPolicyTextQuality,
  boundedPrefetchedPolicyAnalysisText,
  buildGdprTransparencyTopicCoverageDiagnostics,
  capPolicyCandidatesWithSurfaceDiversity,
  canonicalWwwPolicyUrlVariant,
  classifyPolicyDocumentOwnership,
  commonPathCandidatesFor,
  commonPathLocaleHintsForUnavailableHomepage,
  countRecoveredPolicySurfaceObservations,
  dedupeCandidates,
  deterministicFetchFallback,
  extractCandidates,
  extractPolicyCookieDisclosures,
  extractPolicySections,
  fetchRenderedPolicyDocumentText,
  gdprTransparencyTopicCandidatesFromRetainedPolicySections,
  isFetchablePolicyCandidateForPolicySurface,
  isFetchablePolicyHrefForPolicySurface,
  isFetchablePolicyUrlForPolicySurface,
  isGdprNoticeSupplementLink,
  isPolicySessionPrimerCompatible,
  mergeGdprTransparencyTopicCandidates,
  mergePolicySurfaceObservations,
  normalizePolicySurfaceUrl,
  POLICY_HOMEPAGE_FETCH_TIMEOUT_MS,
  policyDocumentRoleForChildSelection,
  privacyDocumentCandidateFromRetainedBody,
  retainedPolicyExplicitlyExcludesWebsiteVisitors,
  policySurfaceObservationsFromRetainedRenderedLinks,
  prioritizePolicyCandidateEvaluation,
  retainedArticle13SectionEvidenceFromSections,
  recoverPolicyDocumentsFromRetainedRenderedLinks,
  resolvePrefetchedPolicyVisibleText,
  resolvePolicyVisibleText,
  resolveRenderedPolicyVisibleText,
  settlePolicyCandidateProcessingBeforeDeadline,
  shouldRetryCanonicalPolicyHost,
  shouldTreatGuessedPrivacyDocumentAsInsufficient,
  shouldUseDirectPolicyDocumentText,
  shouldUseRenderedLowQualityFallbackSlot,
  stripConsentSurfacePreambleFromPolicyText,
  type PolicyNanoAssistProvider,
  policySurfaceScanner,
  wwwFallbackUrlForPolicyFetch,
} from "./scanners/policy-surface-scanner.js";
import { preConsentRuntimeScanner } from "./scanners/pre-consent-runtime-scanner.js";
import { createTextPdf, startStaticFixtureServer, type StaticFixturePage } from "./test-fixtures/static-server.js";

import { publisherPolicyHtml, publisherPolicyText, vendorPolicyHtml } from "./test-fixtures/policy-source-association.js";

import { redirectedPolicyText, startRedirectedPolicyRecoveryFixture } from "./test-fixtures/redirected-policy-recovery.js";

const policyTestShard = parsePolicyTestShard(process.env.CERTSCORE_POLICY_TEST_SHARD);
let policyTestIndex = 0;
const test = new Proxy(nodeTest, {
  apply(target, thisArgument, argumentsList) {
    const currentTestIndex = policyTestIndex;
    policyTestIndex += 1;
    if (policyTestShard && currentTestIndex % policyTestShard.total !== policyTestShard.index) {
      return undefined;
    }
    return Reflect.apply(target, thisArgument, argumentsList);
  },
}) as typeof nodeTest;

function parsePolicyTestShard(value: string | undefined): { index: number; total: number } | undefined {
  if (!value) return undefined;
  const match = /^(\d+)\/(\d+)$/.exec(value);
  if (!match) throw new Error(`Invalid CERTSCORE_POLICY_TEST_SHARD value: ${value}`);
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (!Number.isInteger(index) || !Number.isInteger(total) || total < 1 || index < 0 || index >= total) {
    throw new Error(`Invalid CERTSCORE_POLICY_TEST_SHARD value: ${value}`);
  }
  return { index, total };
}

test("short governing policy keeps its own source instead of a longer linked provider policy", async () => {
  let providerRequests = 0;
  const server = createServer((_request, response) => {
    providerRequests++;
    response.writeHead(200, { "content-type": "text/html" }); response.end(vendorPolicyHtml);
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address === "object");
  const providerUrl = `http://127.0.0.1:${address.port}/legal/privacy`;
  try {
    let substituted = false;
    const resolved = await resolvePolicyVisibleText({html:publisherPolicyHtml(providerUrl),
      baseUrl:"https://sketchgarden.example/privacy", surfaceType:"privacy_policy",timeoutMs:1000,
      onResolvedPolicyDocument:()=>{substituted=true;}});
    assert.ok(publisherPolicyText.length < 2500, "Reproduce the former generic recovery trigger");
    assert.match(resolved,/Sketchgarden is an open source drawing project/);
    assert.doesNotMatch(resolved,/Metricpond is the data controller/);
    assert.match(resolved,/Metricpond Privacy Policy/, "Provider link remains distinct evidence in the governing document");
    assert.equal(providerRequests,0); assert.equal(substituted,false);
    const sections=extractPolicySections({html:publisherPolicyHtml(providerUrl),sourceUrl:"https://sketchgarden.example/privacy",visibleText:resolved});
    assert.ok(sections.every(section=>section.sourceUrl==="https://sketchgarden.example/privacy"));
    assert.ok(sections.every(section=>!section.textExcerpt.includes("Metricpond is the data controller")));
  } finally {server.close();await once(server,"close");}
});

for (const collapsedCalifornia of [false,true]) test(`policySurfaceScanner retains short governing HTML, text, identity and provider link coherently${collapsedCalifornia ? " with collapsed California disclosure" : ""}`, async () => {
  const requests:string[]=[];
  const server=createServer((request,response)=>{
    requests.push(request.url??"");response.setHeader("content-type","text/html");
    const address=server.address();assert.ok(address&&typeof address==="object");
    if(request.url==="/")response.end(`<main>Sketchgarden public drawing project.</main><footer><a href="/privacy">Privacy Policy</a></footer>`);
    else if(request.url==="/privacy")response.end(publisherPolicyHtml(`http://localhost:${address.port}/vendor/privacy`).replace("</main>", collapsedCalifornia ?
      `<button aria-expanded="false" aria-controls="ca" onclick="this.setAttribute('aria-expanded','true');document.getElementById('ca').hidden=false">California Consumer Privacy Act (CCPA) Notice</button><div id="ca" hidden>California residents can contact our privacy team about the rights described above.</div></main>` : "</main>"));
    else if(request.url==="/vendor/privacy")response.end(vendorPolicyHtml);
    else {response.statusCode=404;response.end("Not found");}
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const address=server.address();assert.ok(address&&typeof address==="object");
  const url=`http://127.0.0.1:${address.port}/`;
  const dir=await mkdtemp(path.join(tmpdir(),"policy-source-association-"));
  try {
    const result=await policySurfaceScanner({url,normalizedUrl:url,scanStartedAtMs:Date.now(),internalBudgetMs:6000,
      artifactWriter:await createArtifactWriter(dir),nanoAssistProvider:createDefaultMockNanoPolicyAssistProvider()});
    const policy=result.policySurfaceObservations.find(row=>row.normalizedUrl===`${url}privacy`);
    assert.equal(policy?.status,"fetched");assert.equal(policy.finalUrl,`${url}privacy`);
    assert.equal(policy.title,"Sketchgarden Privacy Policy");assert.equal(policy.targetRelationship,"target_controller");
    const ref=policy.artifactRefs.find(row=>row.artifactId.startsWith("policy_surface_text_"));assert.ok(ref);
    const retained=await readFile(ref.path,"utf8");
    assert.match(retained,/Sketchgarden is an open source drawing project/);
    assert.match(retained,/Metricpond Privacy Policy/);assert.doesNotMatch(retained,/Metricpond is the data controller/);
    assert.ok(policy.retainedPolicySections.every(section=>section.sourceUrl===policy.normalizedUrl));
    assert.ok(policy.retainedPolicySections.every(section=>!section.textExcerpt.includes("Metricpond is the data controller")));
    assert.ok(!requests.includes("/vendor/privacy"));
    assert.equal(result.moduleRun.timingBreakdown?.some(row=>row.label.startsWith("policy rendered low-quality")),collapsedCalifornia,
      "Preserving short source adds no generic browser recovery and preserves existing collapsed California recovery");
  } finally {server.close();await once(server,"close");await rm(dir,{recursive:true,force:true});}
});

test("generic shell recovery returns source metadata with text and requires a source-aware consumer", async () => {
  const server = createServer((request,response)=>{
    if(request.url==="/redirect") {response.writeHead(302,{location:"/legal/privacy"});response.end();return;}
    response.writeHead(200,{"content-type":"text/html"});response.end(vendorPolicyHtml);
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const address=server.address();assert.ok(address&&typeof address==="object");
  const base=`http://127.0.0.1:${address.port}`;
  const html=`<title>Privacy Center</title><p>Loading privacy policy</p><a href="${base}/redirect">Privacy Policy</a>`;
  try {
    let document:Parameters<NonNullable<Parameters<typeof resolvePolicyVisibleText>[0]["onResolvedPolicyDocument"]>>[0]|undefined;
    const text=await resolvePolicyVisibleText({html,baseUrl:`${base}/shell`,surfaceType:"privacy_policy",timeoutMs:1000,
      onResolvedPolicyDocument:resolved=>{document=resolved;}});
    assert.match(text,/Metricpond is the data controller/);assert.ok(document);
    assert.equal(document.url,`${base}/legal/privacy`);assert.equal(document.text,text);
    assert.match(document.fetched.text,/<title>Metricpond Privacy Policy/);
    const textOnly=await resolvePolicyVisibleText({html,baseUrl:`${base}/shell`,surfaceType:"privacy_policy",timeoutMs:1000});
    assert.doesNotMatch(textOnly,/Metricpond is the data controller/,"Text-only API cannot detach a recovered source from its identity");
  } finally {server.close();await once(server,"close");}
});

test("does not render a guessed privacy path when an observed privacy link owns recovery", () => {
  assert.equal(shouldUseRenderedLowQualityFallbackSlot({
    candidateIsCommonPath: true,
    candidateIndex: 1,
    hasObservedPrivacyPolicyCandidate: true,
  }), false);
  assert.equal(shouldUseRenderedLowQualityFallbackSlot({
    candidateIsCommonPath: false,
    candidateIndex: 0,
    hasObservedPrivacyPolicyCandidate: true,
  }), true);
  assert.equal(shouldUseRenderedLowQualityFallbackSlot({
    candidateIsCommonPath: true,
    candidateIndex: 0,
    hasObservedPrivacyPolicyCandidate: false,
  }), true);
});

test("builds a bounded canonical www retry for policy notices", () => {
  assert.equal(canonicalWwwPolicyUrlVariant("https://publisher.example/legal/privacy-policy"), "https://www.publisher.example/legal/privacy-policy");
  assert.equal(canonicalWwwPolicyUrlVariant("https://edition.cnn.com/privacy"), "https://www.cnn.com/privacy");
  assert.equal(canonicalWwwPolicyUrlVariant("https://www.publisher.example/legal/privacy-policy"), null);
  assert.equal(canonicalWwwPolicyUrlVariant("http://publisher.example/legal/privacy-policy"), null);
});

test("template expressions are never fetchable policy candidates", () => {
  for (const href of [
    "{{link}}",
    "{{profileLink}}",
    "%7B%7Blink%7D%7D",
    "${policyUrl}",
    "[[privacyLink]]",
  ]) {
    assert.equal(isFetchablePolicyCandidateForPolicySurface({
      baseUrl: "https://example.test/privacy/",
      href,
      normalizedUrl: new URL(href, "https://example.test/privacy/").toString(),
      surfaceType: "privacy_policy",
      matchStrength: "direct",
      linkText: "Privacy Notice",
    }), false, href);
  }
});

test("does not repeat a canonical host retry already attempted by the bounded fetch", () => {
  const candidateUrl = "https://publisher.example/legal/privacy-policy";
  assert.equal(shouldRetryCanonicalPolicyHost(candidateUrl, [{ requestedUrl: candidateUrl }]), true);
  assert.equal(shouldRetryCanonicalPolicyHost(candidateUrl, [
    { requestedUrl: candidateUrl },
    { requestedUrl: "https://www.publisher.example/legal/privacy-policy" },
  ]), false);
});

test("policy URL normalization decodes HTML entities before parsing query parameters", () => {
  assert.equal(
    normalizePolicySurfaceUrl(
      "/help/privacy?nodeId=201909010&amp;ref_=footer_privacy",
      "https://www.amazon.de/-/en/",
    ),
    "https://www.amazon.de/help/privacy?nodeId=201909010&ref_=footer_privacy",
  );
  assert.equal(
    normalizePolicySurfaceUrl(
      "/help/cookies?nodeId=201890250&#38;ref_=footer_cookies_notice",
      "https://www.amazon.de/-/en/",
    ),
    "https://www.amazon.de/help/cookies?nodeId=201890250&ref_=footer_cookies_notice",
  );
});

test("homepage failure still derives common-path locale hints from the target TLD", () => {
  assert.deepEqual(
    commonPathLocaleHintsForUnavailableHomepage("https://uni-lj.si/"),
    ["sl"],
  );
  assert.equal(
    privacySurfacePathsForLocale("sl").includes("/politika-varstva-zasebnosti-in-piskotkov"),
    true,
  );
});

test("homepage-failed fallback schedules the primary TLD locale policy before generic guesses", () => {
  const candidates = commonPathCandidatesFor(
    "https://uni-lj.si/",
    0,
    commonPathLocaleHintsForUnavailableHomepage("https://uni-lj.si/"),
  );
  const ordered = prioritizePolicyCandidateEvaluation(candidates);

  assert.equal(
    ordered[0]?.normalizedUrl,
    "https://www.uni-lj.si/politika-varstva-zasebnosti-in-piskotkov",
  );
  assert.equal(
    ordered[1]?.normalizedUrl,
    "https://uni-lj.si/politika-varstva-zasebnosti-in-piskotkov",
  );
});

test("removes consent-banner preambles before policy topic extraction", () => {
  const text = stripConsentSurfacePreambleFromPolicyText(
    "We value your privacy. We and our partners store and access information on a device using cookies. MORE OPTIONS AGREE Privacy Policy This Privacy Policy explains how we collect, use, retain, and share personal data."
  );
  assert.equal(text.startsWith("Privacy Policy This Privacy Policy explains"), true);
  assert.doesNotMatch(text, /MORE OPTIONS|AGREE/);
  assert.equal(
    stripConsentSurfacePreambleFromPolicyText("Our Privacy Policy explains how we process personal data and your rights."),
    "Our Privacy Policy explains how we process personal data and your rights."
  );
});

test("late prefetched policy resolution preserves the full visible policy without script noise", () => {
  const repeatedNoise = "window.__policyChunk = '<div>not retained script noise</div>';".repeat(6_000);
  const visibleNoise = "Navigation item ".repeat(8_000);
  const html = `<!doctype html><html><head><script>${repeatedNoise}</script></head><body>
    <nav>${visibleNoise}</nav>
    <main>
      <h1>Privacy Policy</h1>
      <p>Example Company is the data controller. Contact privacy@example.test.</p>
      <p>We process personal data to provide our services based on contract and legitimate interests.</p>
      <p>Our service providers receive information where necessary.</p>
      <p>We retain account records for seven years and then delete them.</p>
      <p>You have the right to access, rectify, erase, restrict, object, and port your personal data.</p>
      <p>International transfers outside the EEA use standard contractual clauses.</p>
      <p>You may lodge a complaint with your supervisory authority.</p>
      <p data-marker="late-policy-marker">This final policy paragraph must remain available to retained evidence.</p>
    </main>
  </body></html>`;

  const resolved = resolvePrefetchedPolicyVisibleText(html);
  const analysisText = boundedPrefetchedPolicyAnalysisText(resolved);

  assert.match(resolved, /Example Company is the data controller/);
  assert.match(resolved, /retain account records for seven years/);
  assert.match(resolved, /International transfers outside the EEA/);
  assert.match(resolved, /final policy paragraph must remain available/);
  assert.doesNotMatch(resolved, /not retained script noise/);
  assert.ok(resolved.length > visibleNoise.length, "the late path must not truncate retained visible text");
  assert.ok(analysisText.length < resolved.length, "late deterministic analysis should use a bounded projection");
  assert.match(analysisText, /Example Company is the data controller/);
  assert.match(analysisText, /retain account records for seven years/);
  assert.match(analysisText, /right to access, rectify, erase, restrict, object, and port/);
  assert.match(analysisText, /International transfers outside the EEA/);
  assert.match(analysisText, /lodge a complaint with your supervisory authority/);
});

test("bounded late-policy analysis preserves every canonical topic when early sections are long", () => {
  const filler = " Additional retained policy context.".repeat(180);
  const visibleText = [
    `Privacy Policy Example Company is the data controller.${filler}`,
    `Contact our data protection officer at privacy@example.test.${filler}`,
    `We process personal data to provide our services.${filler}`,
    `Our legal basis is contract and legitimate interests.${filler}`,
    `Service providers and other recipients receive information.${filler}`,
    `We retain account records for seven years and then delete them.${filler}`,
    `You have the right to access, rectify, erase, restrict, object, and port your personal data.${filler}`,
    `International transfers outside the EEA use standard contractual clauses.${filler}`,
    `You may complain to your data protection authority.${filler}`,
    `We use profiling to personalize advertising.${filler}`,
  ].join(" ");

  const analysisText = boundedPrefetchedPolicyAnalysisText(visibleText);

  assert.ok(analysisText.length <= 40_000);
  assert.match(analysisText, /Example Company is the data controller/);
  assert.match(analysisText, /retain account records for seven years/);
  assert.match(analysisText, /International transfers outside the EEA/);
  assert.match(analysisText, /complain to your data protection authority/);
  assert.match(analysisText, /profiling to personalize advertising/);
});

test("localized consent settings shells are not accepted as substantive privacy notices", async () => {
  const html = `<!doctype html>
    <html lang="sl">
      <head><title>Varstvo zasebnosti in piškotkov</title></head>
      <body>
        <section class="_iCD-banner js-CD-banner hidden" aria-label="Pasica za nastavitev piškotkov" data-controller="cookie-banner">
          Spletna stran uporablja piškotke v skladu z našo politiko varovanja zasebnosti.
          <button>Nastavitve</button><button>Naloži samo nujne</button><button>Naloži vse</button>
        </section>
        <main><h1>Varstvo zasebnosti in piškotkov</h1><button>Spremeni nastavitve</button></main>
      </body>
    </html>`;
  const resolved = await resolvePolicyVisibleText({
    html,
    baseUrl: "https://university.example/politika-varstva-zasebnosti-in-piskotkov",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });
  const assessment = assessPolicyDocumentSubstance({
    surfaceType: "privacy_policy",
    title: "Varstvo zasebnosti in piškotkov",
    text: resolved,
  });

  assert.doesNotMatch(resolved, /Naloži vse|Naloži samo nujne/);
  assert.equal(assessment.matchesExpectedSurface, false);
  assert.equal(assessment.reasonCode, "consent_settings_shell");
});

test("canonical Slovenian policy paths include the combined privacy and cookie notice", () => {
  assert.equal(
    privacySurfacePathsForLocale("sl").includes("/politika-varstva-zasebnosti-in-piskotkov"),
    true,
  );
});

test("policySurfaceScanner warms an observed privacy link before guessed policy paths", async () => {
  await assertObservedPolicyWarmup(false);
  await assertObservedPolicyWarmup(true);
});

async function assertObservedPolicyWarmup(needsFallback: boolean) {
  const requestedPaths: string[] = [];
  const observedPath = "/about/governance/privacy/";
  const fallbackPath = "/privacy-notice";
  const policyText = Array.from({ length: 12 }, () =>
    "Curtin University is the data controller and processes personal information for stated purposes. " +
    "Contact the Privacy Officer. We retain records under defined criteria and provide access, correction, deletion, objection, and complaint rights."
  ).join(" ");
  const server = createServer((request, response) => {
    requestedPaths.push(request.url ?? "");
    if (request.url === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><html><body><footer><a href='/about/governance/privacy/'>Privacy</a></footer></body></html>");
      return;
    }
    if (request.url === observedPath && needsFallback) {
      response.writeHead(404).end("Observed policy unavailable");
      return;
    }
    if (request.url === (needsFallback ? fallbackPath : observedPath)) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><body><main><h1>Privacy</h1><p>${policyText}</p></main></body></html>`);
      return;
    }
    if (needsFallback) {
      response.writeHead(404).end("Not found");
      return;
    }
    setTimeout(() => {
      if (!response.headersSent) {
        response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      }
      response.end("Not found");
    }, 3_000);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-observed-priority-"));
  try {
    const startedAt = Date.now();
    const result = await policySurfaceScanner({
      url: `${baseUrl}/`,
      normalizedUrl: `${baseUrl}/`,
      scanStartedAtMs: startedAt,
      internalBudgetMs: 6_000,
      absoluteDeadlineAtMs: startedAt + 6_000,
      discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      policySurfaceSeeds: [
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/privacy-notice` },
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/privacy-policy` },
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/legal/privacy` },
      ],
    });
    const retained = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}${needsFallback ? fallbackPath : observedPath}` &&
      observation.status === "fetched"
    );

    assert.ok(retained, JSON.stringify({ requestedPaths, observations: result.policySurfaceObservations }, null, 2));
    assert.equal(retained.documentEvaluationState, "usable");
    assert.equal(result.moduleRun.siteFacingNavigation?.firstHttpStatus, 200);
    assert.ok(result.moduleRun.siteFacingNavigation?.firstResponseAt);
    assert.equal(result.moduleRun.siteFacingNavigation?.navigationCount, 1);
    assert.equal(result.moduleRun.siteFacingNavigation?.challengeDetected, false);
    const observedIndex = requestedPaths.indexOf(observedPath);
    const fallbackIndex = requestedPaths.indexOf(fallbackPath);
    const requestOrder = JSON.stringify(requestedPaths);
    assert.ok(observedIndex >= 0, requestOrder);
    if (needsFallback) assert.ok(fallbackIndex >= 0, requestOrder);
    assert.ok(fallbackIndex === -1 || observedIndex < fallbackIndex, requestOrder);
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
}

test("policySurfaceScanner retains a prefetched observed policy when raw page HTML is noisy", async () => {
  const requestedPaths: string[] = [];
  const policyText = Array.from({ length: 14 }, () =>
    "SITS is the data controller and explains its purposes and legal bases for processing personal data. " +
    "The policy identifies recipients, retention criteria, international transfers, privacy rights, and the privacy contact channel."
  ).join(" ");
  const noisyScript = "window.__themeConfig={component:'navigation',variant:'desktop'};".repeat(4_000);
  const noisyPolicyHtml = `<!doctype html><html><head><script>${noisyScript}</script></head><body><main><h1>Privacy Policy</h1><p>${policyText}</p></main></body></html>`;
  assert.equal(assessPolicyTextQuality(noisyPolicyHtml).usable, false);
  assert.equal(assessPolicyTextQuality(resolvePrefetchedPolicyVisibleText(noisyPolicyHtml)).usable, true);
  const server = createServer((request, response) => {
    requestedPaths.push(request.url ?? "");
    if (request.url === "/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><html><body><footer><a href='/en/privacy-policy/'>Data privacy</a></footer></body></html>");
      return;
    }
    if (request.url === "/en/privacy-policy/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(noisyPolicyHtml);
      return;
    }
    setTimeout(() => {
      if (!response.headersSent) {
        response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      }
      response.end("Not found");
    }, 3_000);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-noisy-prefetch-"));
  try {
    const startedAt = Date.now();
    const result = await policySurfaceScanner({
      url: `${baseUrl}/`,
      normalizedUrl: `${baseUrl}/`,
      scanStartedAtMs: startedAt,
      internalBudgetMs: 6_000,
      absoluteDeadlineAtMs: startedAt + 6_000,
      discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      policySurfaceSeeds: [
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/privacy-notice` },
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/privacy-policy` },
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/legal/privacy` },
        { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: `${baseUrl}/privacy` },
      ],
    });
    const retained = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/en/privacy-policy/` &&
      observation.status === "fetched"
    );

    assert.ok(retained, JSON.stringify({ requestedPaths, observations: result.policySurfaceObservations }, null, 2));
    assert.equal(retained.documentEvaluationState, "usable");
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("substantive Slovenian policy text survives consent-shell exclusion", async () => {
  const substantiveText = Array.from({ length: 18 }, () => [
    "Upravljavec osebnih podatkov objavlja kontaktne podatke upravljavca in pooblaščene osebe za varstvo podatkov.",
    "Osebne podatke obdelujemo za naslednje namene in opisujemo pravno podlago za obdelavo osebnih podatkov.",
    "Navedeni so prejemniki osebnih podatkov, obdobje hrambe osebnih podatkov in pravice posameznika na katerega se nanašajo osebni podatki.",
    "Opisujemo mednarodne prenose osebnih podatkov in pravico do vložitve pritožbe pri nadzornem organu.",
  ].join(" ")).join(" ");
  const html = `<!doctype html><html lang="sl"><body>
    <section class="cookie-banner hidden"><button>Nastavitve</button><button>Naloži samo nujne</button><button>Naloži vse</button></section>
    <main><h1>Politika zasebnosti</h1><p>${substantiveText}</p></main>
  </body></html>`;
  const resolved = await resolvePolicyVisibleText({
    html,
    baseUrl: "https://university.example/politika-zasebnosti",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });
  const assessment = assessPolicyDocumentSubstance({
    surfaceType: "privacy_policy",
    title: "Politika zasebnosti",
    text: resolved,
  });

  assert.ok(resolved.length >= 2_500);
  assert.doesNotMatch(resolved, /Naloži vse|Naloži samo nujne/);
  assert.equal(assessment.matchesExpectedSurface, true);
  assert.equal(assessment.reasonCode, "substantive_topic_match");
});

test("substantive policy text survives a privacy-choices layout name collision", async () => {
  const policyText = Array.from({ length: 18 }, () => [
    "This Privacy Policy explains how we collect and use personal information for specified processing purposes and legal bases.",
    "We describe service providers and recipients, retention criteria, international transfers, and controller contact information.",
    "You may exercise rights of access, correction, deletion, portability, restriction, objection, and complain to a supervisory authority.",
  ].join(" ")).join(" ");
  const resolved = await resolvePolicyVisibleText({
    html: `<!doctype html><html><body>
      <div class="privacy-choices-layout">
        <main><div class="policy-copy"><h1>Privacy Policy</h1><p>${policyText}</p></div></main>
      </div>
    </body></html>`,
    baseUrl: "https://example.test/privacy/policy",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });

  assert.ok(resolved.length >= 2_500);
  assert.match(resolved, /specified processing purposes and legal bases/);
  assert.match(resolved, /international transfers/);
  assert.match(resolved, /supervisory authority/);
});

test("hidden multilingual policy accordions are not discarded as consent chrome", async () => {
  const accordionText = Array.from({ length: 12 }, () => [
    "Upravljavec osebnih podatkov je univerza, kontakt za varstvo podatkov pa je naveden v tem obvestilu.",
    "Opisujemo namene obdelave, pravno podlago, prejemnike, obdobje hrambe in pravice posameznika.",
    "Opisujemo tudi mednarodne prenose in pravico do pritožbe pri nadzornem organu.",
  ].join(" ")).join(" ");
  const resolved = await resolvePolicyVisibleText({
    html: `<!doctype html><html lang="sl"><body>
      <main><h1>Politika zasebnosti</h1></main>
      <section class="accordion-panel hidden" aria-hidden="true">
        <h2>Podrobnosti politike zasebnosti</h2><p>${accordionText}</p>
      </section>
    </body></html>`,
    baseUrl: "https://university.example/politika-zasebnosti",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });

  assert.match(resolved, /Upravljavec osebnih podatkov/);
  assert.ok(resolved.length >= 2_500);
});

test("scanner retains a localized settings shell as fetched but insufficient policy evidence", async () => {
  const server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (request.url === "/politika-varstva-zasebnosti-in-piskotkov") {
      response.end(`<!doctype html><html lang="sl">
        <head><title>Varstvo zasebnosti in piškotkov</title></head><body>
        <section class="_iCD-banner js-CD-banner hidden" aria-label="Pasica za nastavitev piškotkov" data-controller="cookie-banner">
          Spletna stran uporablja piškotke v skladu z našo politiko varovanja zasebnosti.
          <button>Nastavitve</button><button>Naloži samo nujne</button><button>Naloži vse</button>
        </section>
        <main><h1>Varstvo zasebnosti in piškotkov</h1><button>Spremeni nastavitve</button></main>
        </body></html>`);
      return;
    }
    response.end(`<!doctype html><html lang="sl"><body><footer>
      <a href="/politika-varstva-zasebnosti-in-piskotkov">Politika zasebnosti</a>
    </footer></body></html>`);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-slovenian-shell-"));
  try {
    const result = await policySurfaceScanner({
      url,
      normalizedUrl: url,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 6_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl?.includes("politika-varstva-zasebnosti-in-piskotkov")
    );

    assert.equal(privacy?.linkObservationState, "observed");
    assert.equal(privacy?.documentFetchState, "fetched");
    assert.equal(privacy?.documentEvaluationState, "insufficient");
    assert.equal(privacy?.status, "failed");
    assert.equal(privacy?.fetchFailureReason, "consent_settings_shell");
    assert.deepEqual(privacy?.gdprTransparencyTopicCandidates, []);
    assert.deepEqual(privacy?.article13DisclosureSignals, []);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner recognizes bounded GDPR notice links from EU/EEA context", () => {
  assert.equal(
    isGdprNoticeSupplementLink(
      "Click here",
      "https://caltech.example/gdpr-notice",
      "For European Economic Area residents, additional rights and protections are described; click here for the GDPR notice."
    ),
    true,
  );
  assert.equal(
    isGdprNoticeSupplementLink(
      "here",
      "https://caltech.example/general-data-protection-regulation-notice",
      "If you reside in the European Economic Area, click here for additional information regarding rights and protections.",
    ),
    true,
  );
  assert.equal(
    isGdprNoticeSupplementLink("About us", "https://example.test/about", "Learn more about our team."),
    false,
  );
});

test("policySurfaceScanner retains a material GDPR supplement linked from a substantive privacy notice", async () => {
  const mainBody = [
    "Privacy Notice. Example Institute collects and uses personal information for specified processing purposes.",
    "How We Use the Information We Collect. We may use information we collect from and about you for the following purposes: operating and improving the site, support, security, analytics, research, and legal compliance.",
    "International users may have additional rights and protections under the General Data Protection Regulation.",
    "Personal data will be transferred from your country of origin to the United States, which may have different data protection laws than your jurisdiction.",
    "We explain how information is collected, used, disclosed, secured, and transferred in connection with this website.",
  ].join(" ").repeat(14);
  const supplementBody = [
    "General Data Protection Regulation Notice.",
    "Legal Basis. Example Institute is required to have a legal basis for collecting personally identifiable information. The basis for our processing includes contract, legitimate interests, legal obligations, and consent.",
    "Data Retention. We will retain your PII for as long as necessary for the stated uses and legal document retention obligations.",
    "International Transfers. Data that you provide to us may be transferred to and stored at a destination outside the EU or the EEA.",
    "Your Rights include the right to request the deletion of your personal data and the right to restrict or limit the ways in which we process your personal data.",
    "You have the right to withhold consent to automated individual decision-making processes and the right to complain to a supervisory authority.",
    "To submit a request, please contact our Privacy Manager at privacy@example.test.",
  ].join(" ").repeat(3);
  const server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (request.url === "/privacy") {
      response.end(`<!doctype html><html><body><main>${mainBody}<p>If you reside in the European Economic Area, click <a href="/general-data-protection-regulation-notice">here</a> for additional information regarding rights and protections under the General Data Protection Regulation.</p></main></body></html>`);
      return;
    }
    if (request.url === "/general-data-protection-regulation-notice") {
      response.end(`<!doctype html><html><body><main>${supplementBody}</main></body></html>`);
      return;
    }
    response.end('<!doctype html><html><body><footer><a href="/privacy">Privacy Notice</a></footer></body></html>');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-gdpr-supplement-"));

  try {
    const result = await policySurfaceScanner({
      url,
      normalizedUrl: url,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 12_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const mainNotice = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${url}privacy`
    );
    const supplement = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${url}general-data-protection-regulation-notice`
    );

    assert.equal(mainNotice?.status, "fetched");
    assert.equal(mainNotice?.documentRole, "policy_document");
    assert.equal(
      mainNotice?.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "processing_purposes"),
      true,
    );
    assert.equal(
      mainNotice?.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "international_transfers"),
      true,
    );
    assert.equal(supplement?.status, "fetched");
    assert.equal(supplement?.documentRole, "policy_document");
    assert.equal(supplement?.traversalDepth, 1);
    assert.equal(supplement?.parentObservationId, mainNotice?.observationId);
    assert.equal(supplement?.selectionReasonCodes?.includes("material_gdpr_notice_supplement"), true);
    assert.equal(
      supplement?.selectionReasonCodes?.includes("deterministic_material_gdpr_supplement_selection"),
      true,
    );
    assert.equal(supplement?.selectionReasonCodes?.includes("bounded_same_origin_policy_supplement"), true);
    assert.equal(supplement?.selectionReasonCodes?.includes("single_supplement_fetch_limit"), true);
    assert.equal(supplement?.selectionReasonCodes?.includes("supplement_fetch_cap_2500ms"), true);
    assert.equal(supplement?.selectionReasonCodes?.includes("supplement_rendered_fallback_disabled"), true);
    const topics = new Set(supplement?.gdprTransparencyTopicCandidates.map((candidate) => candidate.topic));
    for (const topic of [
      "legal_basis",
      "data_retention",
      "data_subject_rights",
      "international_transfers",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ] as const) {
      assert.equal(
        topics.has(topic),
        true,
        `${topic}; retained topics: ${[...topics].join(", ")}`,
      );
    }
    assert.equal(topics.has("dpo_contact"), false, "a Privacy Manager must not be represented as a DPO");
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner caps a same-origin supplement fetch and does not render-retry it", async () => {
  const mainBody = [
    "Privacy Notice. Example Institute processes personal information to operate and secure this website.",
    "International users may have additional rights and protections under the General Data Protection Regulation.",
  ].join(" ").repeat(18);
  let supplementRequests = 0;
  const server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (request.url === "/privacy") {
      response.end(`<!doctype html><html><body><main>${mainBody}<p>If you reside in the European Economic Area, see the <a href="/gdpr-supplement">General Data Protection Regulation notice</a> for additional rights and protections.</p></main></body></html>`);
      return;
    }
    if (request.url === "/gdpr-supplement") {
      supplementRequests += 1;
      setTimeout(() => {
        if (!response.destroyed) {
          response.end("<!doctype html><html><body><main>Delayed GDPR supplement.</main></body></html>");
        }
      }, 4_000);
      return;
    }
    response.end('<!doctype html><html><body><footer><a href="/privacy">Privacy Notice</a></footer></body></html>');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-bounded-supplement-"));
  const startedAt = Date.now();

  try {
    const result = await policySurfaceScanner({
      url,
      normalizedUrl: url,
      scanStartedAtMs: startedAt,
      internalBudgetMs: 12_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const supplement = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${url}gdpr-supplement`
    );

    assert.equal(supplementRequests, 1, "the bounded supplement must not receive a rendered retry");
    assert.equal(supplement?.status, "failed");
    assert.equal(supplement?.documentFetchState, "failed");
    assert.equal(supplement?.traversalDepth, 1);
    assert.equal(supplement?.selectionReasonCodes?.includes("supplement_fetch_cap_2500ms"), true);
    assert.equal(supplement?.selectionReasonCodes?.includes("supplement_rendered_fallback_disabled"), true);
    const secondaryFetch = result.moduleRun.timingBreakdown?.find((timing) =>
      timing.label === "secondary policy fetch group"
    );
    assert.ok(secondaryFetch, "secondary policy fetch timing should be retained");
    assert.ok(
      secondaryFetch.durationMs < 3_500,
      `bounded supplement fetch took ${secondaryFetch.durationMs}ms and may have waited for the delayed response`,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("browser-recovered privacy links receive a bounded canonical document fetch", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-recovery-"));
  try {
    const homepageUrl = server.urlFor("generic-cdn-noise");
    const privacyUrl = server.urlFor("policy-article13-long");
    const artifactWriter = await createArtifactWriter(tempRoot);
    const links = [{
      domLocation: "footer" as const,
      href: `${privacyUrl}?nodeId=privacy-main&ref_=footer_privacy`,
      linkText: "Privacy Notice",
      pageUrl: homepageUrl,
    }];
    const existingObservations = policySurfaceObservationsFromRetainedRenderedLinks({ links });
    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: homepageUrl,
        normalizedUrl: homepageUrl,
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        artifactWriter,
        nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      },
      links,
      existingObservations,
    });
    const privacy = recovered.observations.find((observation) =>
      observation.surfaceType === "privacy_policy"
    );

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.equal(privacy?.normalizedUrl, `${server.baseUrl}/policies/article13-long`);
    const shell=recovered.observations.find(row=>row.normalizedUrl?.includes("nodeId=privacy-main"));
    assert.ok(shell);assert.doesNotMatch(shell.normalizedUrl??"",/ref_=/);
    assert.equal(privacy?.parentObservationId,shell.observationId);
    assert.equal(privacy?.linkSourcePageUrl,shell.normalizedUrl);
    assert.ok((privacy?.gdprTransparencyTopicCandidates.length ?? 0) > 0);
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("browser recovery fetches a same-site German legal hub and validates its substantive privacy content", async () => {
  const policyText = Array.from({ length: 14 }, () =>
    "This privacy notice explains how the controller processes personal data, the purposes and legal bases, recipients, retention criteria, international transfers, contact details, and access, deletion, correction, portability, restriction, and objection rights."
  ).join(" ");
  const server = createServer((request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    if (request.url === "/rechtliches.php") {
      response.end(`<!doctype html><html lang="de"><body><h1>Rechtliches und Datenschutz</h1><p>${policyText}</p></body></html>`);
      return;
    }
    response.end("<!doctype html><html lang=\"de\"><body><footer><a href=\"/rechtliches.php\">Rechtliches</a></footer></body></html>");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const homepageUrl = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-legal-hub-recovery-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const links = [{
      documentLanguage: "de",
      domLocation: "footer" as const,
      href: `${homepageUrl}rechtliches.php`,
      linkText: "Rechtliches",
      pageUrl: homepageUrl,
    }];
    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: homepageUrl,
        normalizedUrl: homepageUrl,
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        artifactWriter,
      },
      links,
      existingObservations: policySurfaceObservationsFromRetainedRenderedLinks({ links }),
    });
    const privacy = recovered.observations.find((observation) =>
      observation.surfaceType === "privacy_policy"
    );

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.equal(privacy?.targetRelationship, "target_controller");
    assert.equal(privacy?.classifierReasonCodes?.includes("policy_index_requires_content_validation"), true);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("browser policy recovery does not start after the parent scanner deadline reserve", async () => {
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-expired-recovery-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const links = [{
      domLocation: "footer" as const,
      href: "https://example.test/privacy",
      linkText: "Privacy Notice",
      pageUrl: "https://example.test/",
    }];
    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: "https://example.test/",
        normalizedUrl: "https://example.test/",
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        absoluteDeadlineAtMs: Date.now() + 1_000,
        artifactWriter,
      },
      links,
      existingObservations: policySurfaceObservationsFromRetainedRenderedLinks({ links }),
    });

    assert.deepEqual(recovered, { artifactRefs: [], observations: [], timingBreakdown: [] });
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("browser recovery is not suppressed by a retained service-provider privacy policy", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-provider-recovery-"));
  try {
    const homepageUrl = server.urlFor("generic-cdn-noise");
    const privacyUrl = server.urlFor("policy-article13-long");
    const artifactWriter = await createArtifactWriter(tempRoot);
    const links = [{
      domLocation: "footer" as const,
      href: privacyUrl,
      linkText: "Privacy Notice",
      pageUrl: homepageUrl,
    }];
    const retainedTargetLinks = policySurfaceObservationsFromRetainedRenderedLinks({ links });
    const serviceProviderPolicy = {
      ...retainedTargetLinks[0]!,
      observationId: "policy_surface_service_provider",
      url: "https://privacy.vendor.example/policy",
      normalizedUrl: "https://privacy.vendor.example/policy",
      status: "fetched" as const,
      documentFetchState: "fetched" as const,
      documentEvaluationState: "usable" as const,
      targetRelationship: "service_provider" as const,
    };
    const targetControllerPolicy = {
      ...serviceProviderPolicy,
      observationId: "policy_surface_target_controller",
      url: privacyUrl,
      normalizedUrl: privacyUrl,
      targetRelationship: "target_controller" as const,
    };

    const alreadyCovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: homepageUrl,
        normalizedUrl: homepageUrl,
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        artifactWriter,
        nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      },
      links,
      existingObservations: [targetControllerPolicy, ...retainedTargetLinks],
    });
    assert.deepEqual(alreadyCovered, { artifactRefs: [], observations: [], timingBreakdown: [] });

    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: homepageUrl,
        normalizedUrl: homepageUrl,
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        artifactWriter,
        nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      },
      links,
      existingObservations: [serviceProviderPolicy, ...retainedTargetLinks],
    });

    assert.equal(recovered.observations.some((observation) =>
      observation.status === "fetched" &&
      observation.documentEvaluationState === "usable" &&
      observation.normalizedUrl === `${server.baseUrl}/policies/article13-long`
    ), true);
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("browser recovery primes the observed same-origin session and prioritizes the general privacy notice", async () => {
  const policyText = Array.from({ length: 12 }, () =>
    "This Privacy Notice explains how we process personal data for specified purposes and legal bases. " +
    "We disclose recipients, retention criteria, international transfers, controller contact details, and access, deletion, correction, portability, restriction, and objection rights."
  ).join(" ");
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(request.url ?? "");
    if (request.url === "/") {
      response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "set-cookie": "policy_session=ready; Path=/; SameSite=Lax",
      });
      response.end("<!doctype html><html><body><a href='/privacy'>Privacy Notice</a></body></html>");
      return;
    }
    const hasSession = /(?:^|;\s*)policy_session=ready(?:;|$)/.test(request.headers.cookie ?? "");
    if (request.url === "/privacy" && hasSession) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><body><h1>Privacy Notice</h1><p>${policyText}</p></body></html>`);
      return;
    }
    response.writeHead(403, { "content-type": "text/html; charset=utf-8" });
    response.end("Access denied");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const homepageUrl = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-session-recovery-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const links = [
      {
        domLocation: "footer" as const,
        href: `${homepageUrl}consumer-health`,
        linkText: "Consumer Health Data Privacy Disclosure",
        pageUrl: homepageUrl,
      },
      {
        domLocation: "footer" as const,
        href: `${homepageUrl}privacy?ref_=footer_privacy`,
        linkText: "Privacy Notice",
        pageUrl: homepageUrl,
      },
    ];
    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: homepageUrl,
        normalizedUrl: homepageUrl,
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        artifactWriter,
        nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      },
      links,
      existingObservations: policySurfaceObservationsFromRetainedRenderedLinks({ links }),
    });
    const privacy = recovered.observations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      canonicalWwwPolicyUrlVariant(observation.normalizedUrl ?? observation.url) === null &&
      /\/privacy(?:\?|$)/.test(observation.normalizedUrl ?? observation.url)
    );

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.ok(requests.indexOf("/privacy") < requests.indexOf("/consumer-health"));
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("browser recovery reopens the retained session after the original policy page becomes unusable", async () => {
  const policyText = Array.from({ length: 12 }, () =>
    "This Privacy Policy explains the controller, contact details, processing purposes, legal bases, recipients, retention criteria, international transfers, and access, deletion, correction, portability, restriction, and objection rights."
  ).join(" ");
  const privacyRequests: Array<{ cookie: string; referer: string; secFetchUser: string }> = [];
  let homepageRequests = 0;
  const server = createServer((request, response) => {
    if (request.url === "/") {
      const browserNavigation = request.headers["sec-fetch-mode"] === "navigate";
      if (browserNavigation) homepageRequests += 1;
      const retainedSession = (request.headers.cookie ?? "").includes("certscore_session=retained");
      if (browserNavigation && homepageRequests > 1 && !retainedSession) {
        response.writeHead(403, { "content-type": "text/html; charset=utf-8" });
        response.end("Access denied");
        return;
      }
      response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        ...(browserNavigation ? { "set-cookie": "certscore_session=retained; Path=/; SameSite=Lax" } : {}),
      });
      response.end("<!doctype html><html><body><div id='cookie-banner' role='dialog' aria-label='Cookie consent'><p>We use cookies to personalize content.</p><button>Reject all</button><button>Accept all</button></div><footer><a id='privacy-link' href='/about/privacy-policy.cfm'>Privacy Policy</a></footer></body></html>");
      return;
    }
    if (request.url === "/about/privacy-policy.cfm") {
      const referer = request.headers.referer ?? "";
      const secFetchUser = typeof request.headers["sec-fetch-user"] === "string"
        ? request.headers["sec-fetch-user"]
        : "";
      const cookie = request.headers.cookie ?? "";
      privacyRequests.push({ cookie, referer, secFetchUser });
      if (referer.endsWith("/") && cookie.includes("certscore_session=retained")) {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end(`<!doctype html><html><body><main><h1>Privacy Policy</h1><p>${policyText}</p></main></body></html>`);
        return;
      }
      response.writeHead(403, { "content-type": "text/html; charset=utf-8" });
      response.end("Access denied");
      return;
    }
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const homepageUrl = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-click-recovery-"));
  let recoveryBrowser: Browser | undefined;
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const preConsent = await preConsentRuntimeScanner({
      url: homepageUrl,
      normalizedUrl: homepageUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 6_000,
      artifactWriter,
      screenshotMode: "never",
      waitMode: "fast",
      retainRenderedPolicyRecoverySession: true,
    });
    const links = preConsent.renderedPolicyLinks.map((link) => ({
      ...link,
      // Reproduce the runtime inventory shape that can combine textContent,
      // aria-label, and title into a label unlike the accessible name.
      linkText: `${link.linkText} Privacy Policy`,
    }));
    recoveryBrowser = preConsent.renderedPolicyRecoveryBrowser;
    assert.ok(
      recoveryBrowser?.isConnected(),
      JSON.stringify({
        errors: preConsent.moduleRun.errors,
        homepageRequests,
        links: preConsent.renderedPolicyLinks,
        status: preConsent.moduleRun.status,
      }, null, 2),
    );
    assert.equal(preConsent.renderedPolicyRecoveryPage?.isClosed(), false);
    // Reproduce a late visual renderer failure after the typed consent and
    // rendered-link inventories have already been retained. Recovery must
    // reopen inside this context, not create an unrelated browser session.
    await preConsent.renderedPolicyRecoveryPage?.close();
    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: {
        url: homepageUrl,
        normalizedUrl: homepageUrl,
        scanStartedAtMs: Date.now(),
        internalBudgetMs: 6_000,
        artifactWriter,
        browser: recoveryBrowser,
        renderedRecoveryPage: preConsent.renderedPolicyRecoveryPage,
        nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      },
      links,
      existingObservations: policySurfaceObservationsFromRetainedRenderedLinks({ links }),
    });
    const privacy = recovered.observations.find((observation) =>
      observation.surfaceType === "privacy_policy"
    );
    const diagnosticsRef = recovered.artifactRefs.find((artifact) =>
      artifact.artifactId === "policy_rendered_link_recovery_diagnostics"
    );
    assert.ok(diagnosticsRef?.path);
    const diagnostics = JSON.parse(await readFile(diagnosticsRef.path, "utf8")) as {
      successfulFetches: Array<{
        attempts: Array<{ navigationMethod?: string }>;
      }>;
    };

    assert.equal(
      privacy?.status,
      "fetched",
      JSON.stringify({ diagnostics, homepageRequests, privacyRequests }, null, 2),
    );
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.equal(privacyRequests.some((request) => request.referer === ""), true);
    assert.equal(privacyRequests.some((request) => request.referer === homepageUrl), true);
    assert.equal(homepageRequests, 2);
    assert.equal(
      diagnostics.successfulFetches.some((fetch) =>
        fetch.attempts.some((attempt) => attempt.navigationMethod === "observed_link_click")
      ),
      true,
    );
  } finally {
    await recoveryBrowser?.close();
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner follows a primary privacy link through a delayed index to its declared notice", async () => {
  const noticeText = Array.from({ length: 5 }, () =>
    "The publisher processes personal data for service delivery and analytics. Its controller can be contacted at privacy@example.test. Processing uses consent, contract, legal obligation, and legitimate interests. Personal data is shared with service providers, retained only as long as needed, and may be transferred internationally with standard contractual clauses. Visitors may request access, correction, deletion, restriction, portability, or object and may complain to a supervisory authority."
  ).join(" ");
  const privacyRequests: Array<{ cookie: string; referer: string }> = [];
  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://fixture.test").pathname;
    const host = request.headers.host ?? "127.0.0.1";
    if (pathname === "/") {
      response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "set-cookie": "policy_session=retained; Path=/; SameSite=Lax",
      });
      response.end("<!doctype html><html><body><footer><a href='/privacy'>Privacy Policy</a></footer></body></html>");
      return;
    }
    if (pathname === "/privacy") {
      privacyRequests.push({ cookie: request.headers.cookie ?? "", referer: request.headers.referer ?? "" });
      if (!(request.headers.cookie ?? "").includes("policy_session=retained") ||
          !(request.headers.referer ?? "").endsWith("/")) {
        response.writeHead(403, { "content-type": "text/html; charset=utf-8" });
        response.end("Access denied");
        return;
      }
      response.writeHead(302, { location: "/policycenter/b2c/" });
      response.end();
      return;
    }
    if (pathname === "/policycenter/b2c/") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><head><title>Privacy Center</title></head><body>
        <main><h1>Privacy Center</h1><p>Select the privacy policy for your region.</p></main>
        <footer><a href="/policycenter/b2c/en-us" title="Privacy Policy">Privacy Policy</a></footer>
        <a href="http://${host}/policycenter/b2c/en-ca">Privacy Policy</a>
        <a href="http://${host}/policycenter/b2c/en-apac">Privacy Policy</a>
        <script src="/policycenter/slow-script.js"></script></body></html>`);
      return;
    }
    if (pathname === "/policycenter/slow-script.js") {
      setTimeout(() => {
        if (!response.destroyed) {
          response.writeHead(200, { "content-type": "application/javascript" });
          response.end("// Deliberately delays DOMContentLoaded after the policy index has committed.");
        }
      }, 4_500);
      return;
    }
    if (pathname === "/policycenter/b2c/en-us") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><html><head><title>Privacy Policy</title><script>OneTrust.NoticeApi.LoadNotices([\"/policycenter/notice.json\"], true, \"en-us\", \"false\")</script></head><body><main>Processing Error. Privacy Center.</main></body></html>");
      return;
    }
    if (pathname === "/policycenter/notice.json") {
      response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ notices: [{ title: "Privacy Policy", content: `<h1>Privacy Policy</h1><p>${noticeText}</p>` }] }));
      return;
    }
    response.writeHead(404);
    response.end("Not found");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-primary-index-"));
  try {
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 14_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const primary = applyGoverningPolicySelection(result.policySurfaceObservations).find((observation) =>
      observation.normalizedUrl === `${targetUrl}policycenter/b2c/en-us` &&
      observation.surfaceType === "privacy_policy"
    );
    assert.equal(primary?.status, "fetched", JSON.stringify({
      errors: result.moduleRun.errors,
      observations: result.policySurfaceObservations.map((observation) => ({
        url: observation.normalizedUrl,
        status: observation.status,
        reason: observation.fetchFailureReason,
        role: observation.documentRole,
      })),
      diagnostics: await readPolicyCaptureDiagnostics(result),
    }));
    assert.equal(primary?.documentRole, "policy_document");
    assert.equal(primary?.documentEvaluationState, "usable");
    assert.equal(primary?.documentTextCoverage?.status, "complete");
    assert.equal(primary?.governingPolicySelection?.state, "primary");
    assert.equal(primary?.selectionReasonCodes?.includes("unique_primary_privacy_document_link"), true);
    const retainedText = primary?.artifactRefs?.find((artifact) =>
      artifact.artifactId.startsWith("policy_surface_text_")
    );
    assert.ok(retainedText?.path);
    assert.match(await readFile(retainedText.path, "utf8"), /controller can be contacted/i);
    assert.equal(privacyRequests.some((request) => request.referer === targetUrl &&
      request.cookie.includes("policy_session=retained")), true);
    assert.equal(result.policySurfaceObservations.some((observation) =>
      observation.normalizedUrl === `${targetUrl}policycenter/b2c/en-ca` && observation.status === "fetched"
    ), false);
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policy index starts its unique observed document fetch during index retention", async () => {
  const policyText = "The publisher processes personal information for service delivery. The data controller can be contacted at privacy@example.test. Visitors may request access, deletion, and objection. Data is retained for two years and transferred under standard contractual clauses. ".repeat(12);
  let childRequests = 0;
  let childRequestedAt = 0;
  let indexExcerptFinishedAt = 0;
  const childRequestDetails: Array<{ at: number; referer: string; userAgent: string }> = [];
  const server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    const host = request.headers.host ?? "127.0.0.1";
    if (request.url === "/") {
      response.end('<html><body><footer><a href="/policycenter/b2c/">Privacy Policy</a></footer></body></html>');
    } else if (request.url === "/policycenter/b2c/") {
      response.end(`<html><head><title>Privacy Center</title></head><body><main><h1>Privacy Center</h1><p>Select the privacy policy for your region.</p></main><footer><a href="/policycenter/b2c/en-us">Privacy Policy</a></footer><a href="http://${host}/policycenter/b2c/en-ca">Privacy Policy</a><a href="http://${host}/policycenter/b2c/en-apac">Privacy Policy</a></body></html>`);
    } else if (request.url === "/policycenter/b2c/en-us") {
      childRequests += 1;
      childRequestedAt = Date.now();
      childRequestDetails.push({ at: childRequestedAt, referer: request.headers.referer ?? "", userAgent: request.headers["user-agent"] ?? "" });
      setTimeout(() => {
        if (!response.destroyed) response.end(`<html><body><main><h1>Privacy Policy</h1><p>${policyText}</p></main></body></html>`);
      }, 3_200);
    } else {
      response.writeHead(404);
      response.end("Not found");
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address(); assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/`;
  const dir = await mkdtemp(path.join(tmpdir(), "certscore-policy-early-child-"));
  try {
    const artifactWriter = await createArtifactWriter(dir);
    const writeTextArtifact = artifactWriter.writeTextArtifact.bind(artifactWriter);
    let delayedIndexExcerpt = false;
    artifactWriter.writeTextArtifact = async (filename, content) => {
      if (!delayedIndexExcerpt && filename.startsWith("policy_excerpt_")) {
        delayedIndexExcerpt = true;
        await new Promise((resolve) => setTimeout(resolve, 1_500));
        indexExcerptFinishedAt = Date.now();
      }
      return writeTextArtifact(filename, content);
    };
    const result = await policySurfaceScanner({
      url,
      normalizedUrl: url,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 12_000,
      discoveryMode: "fast",
      artifactWriter,
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const policy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${url}policycenter/b2c/en-us`
    );
    assert.equal(childRequests, 1, JSON.stringify(childRequestDetails));
    assert.ok(childRequestedAt > 0 && childRequestedAt < indexExcerptFinishedAt);
    assert.equal(policy?.status, "fetched", JSON.stringify({ status: result.moduleRun.status, policy }));
    assert.equal(policy?.documentEvaluationState, "usable");
    assert.equal(policy?.governingPolicySelection?.state, "primary");
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});

test("browser recovery accepts a secure www redirect as the same policy session site", () => {
  assert.equal(
    isPolicySessionPrimerCompatible(
      "https://usccb.org/",
      "https://www.usccb.org/about/privacy-policy.cfm",
    ),
    true,
  );
  assert.equal(
    isPolicySessionPrimerCompatible(
      "https://usccb.org/",
      "https://privacy.example.org/policy",
    ),
    false,
  );
  assert.equal(
    isPolicySessionPrimerCompatible(
      "http://usccb.org/",
      "https://www.usccb.org/about/privacy-policy.cfm",
    ),
    false,
  );
});

test("policySurfaceScanner decodes compressed policy HTML before topic extraction", async () => {
  const policyText = Array.from({ length: 20 }, () =>
    "We process personal data for defined purposes under contract, consent, legal obligation, and legitimate interests. " +
    "Recipients include service providers. We retain data for defined periods. You may exercise access, deletion, correction, portability, restriction, and objection rights. " +
    "International transfers use standard contractual clauses. Contact the controller and data protection officer or complain to the supervisory authority."
  ).join(" ");
  const server = createServer((request, response) => {
    if (request.url === "/privacy") {
      const body = gzipSync(`<!doctype html><html><body><h1>Privacy Notice</h1><p>${policyText}</p></body></html>`);
      response.writeHead(200, {
        "content-encoding": "gzip",
        "content-type": "text/html; charset=utf-8",
      });
      response.end(body);
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end('<!doctype html><html><body><footer><a href="/privacy">Privacy Notice</a></footer></body></html>');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-gzip-"));
  try {
    const url = `http://127.0.0.1:${address.port}/`;
    const result = await policySurfaceScanner({
      url,
      normalizedUrl: url,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 6_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" && observation.status === "fetched"
    );

    assert.ok(privacy);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /\uFFFD/);
    assert.ok(privacy.gdprTransparencyTopicCandidates.length > 0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("substantive direct policy text avoids supplemental policy resolution", async () => {
  const server = await startStaticFixtureServer();
  const substantivePolicyText = Array.from({ length: 18 }, (_, index) => [
    `Privacy policy section ${index + 1}.`,
    "We collect and use personal data to provide services and protect users.",
    "Our legal basis includes consent, contract, legal obligation, and legitimate interests.",
    "Recipients include processors and service providers, and we retain data only as long as necessary.",
    "You may exercise access, deletion, portability, restriction, and objection rights by contacting our privacy team.",
  ].join(" ")).join(" ");

  try {
    const supplementalPath = "/onetrust/supplemental-should-not-be-fetched.json";
    const resolved = await resolvePolicyVisibleText({
      html: `<!doctype html><html><head><script>OneTrust.NoticeApi.LoadNotices(["${server.baseUrl}${supplementalPath}"])</script></head><body><main><h1>Privacy Policy</h1><p>${substantivePolicyText}</p></main></body></html>`,
      baseUrl: `${server.baseUrl}/privacy-policy`,
      surfaceType: "privacy_policy",
      timeoutMs: 500,
    });

    assert.equal(substantivePolicyText.length >= 2_500, true);
    assert.equal(shouldUseDirectPolicyDocumentText(substantivePolicyText), true);
    assert.match(resolved, /legal basis includes consent/i);
    assert.equal(server.requestCountFor(supplementalPath), 0);
    assert.equal(shouldUseDirectPolicyDocumentText("Processing Error. Privacy Policy Cookie Settings."), false);
  } finally {
    await server.close();
  }
});

test("OneTrust retains the selected substantive notice before linked audience supplements", async () => {
  const adultPolicyText = Array.from({ length: 14 }, () => [
    "Warner Example Discovery Privacy Policy.",
    "Our services include Example News, and different members of our family of companies control information depending on the service used.",
    "We collect and use personal information for service delivery, security, analytics, and advertising.",
    "We explain legal bases, recipients, retention, international transfers, and rights of access, erasure, restriction, portability, and objection.",
    '<a href="/children-policy">Children\'s Privacy Policy</a>',
  ].join(" ")).join(" ");
  const childrenPolicyText = Array.from({ length: 14 }, () =>
    "Children's Privacy Policy. This supplement applies only to child-directed services and explains information collected from children and parents."
  ).join(" ");
  const server = createServer((request, response) => {
    response.setHeader("content-type", request.url?.endsWith(".json")
      ? "application/json; charset=utf-8"
      : "text/html; charset=utf-8");
    if (request.url === "/notice-index.json") {
      response.end(JSON.stringify({ languages: { "en-us": { policyUrl: "/notice-en-us.json" } } }));
      return;
    }
    if (request.url === "/notice-en-us.json") {
      response.end(JSON.stringify({ notices: [{ content: adultPolicyText }] }));
      return;
    }
    if (request.url === "/children-policy") {
      response.end(`<main>${childrenPolicyText}</main>`);
      return;
    }
    response.end("not found");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const resolved = await resolvePolicyVisibleText({
      html: `<main>Processing Error</main><script>OneTrust.NoticeApi.LoadNotices(["${baseUrl}/notice-index.json"])</script>`,
      baseUrl: `${baseUrl}/privacy-policy`,
      surfaceType: "privacy_policy",
      timeoutMs: 2_000,
    });

    assert.match(resolved, /Our services include Example News/i);
    assert.match(resolved, /legal bases, recipients, retention/i);
    assert.doesNotMatch(resolved, /^Children's Privacy Policy/i);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
  }
});

test("cross-site corporate policy ownership recognizes a target brand in controller context", () => {
  const ownership = classifyPolicyDocumentOwnership({
    documentTitle: "en-us | Example Privacy Center",
    documentUrl: "https://privacy.example-parent.test/policycenter/consumer/en-us/",
    targetUrl: "https://examplenews.test/",
    text: [
      "Example Parent is a global family of companies whose services include ExampleNews.",
      "Different members of our family of companies control information depending on the services you use.",
      "Please consult the controller list to identify the relevant company.",
    ].join(" "),
  });

  assert.equal(ownership.targetRelationship, "first_party_brand");
  assert.equal(ownership.ownershipConfidence, 0.78);
  assert.deepEqual(ownership.ownershipReasonCodes, [
    "cross_site_document",
    "target_brand_named_in_controller_context",
  ]);
  assert.equal(ownership.documentOwnerEntity, "privacy.example-parent.test");
});

test("retained rendered links recover obvious policy surfaces when the separate policy browser is blocked", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [
      {
        domLocation: "footer",
        href: "https://www.sony.example/en/privacy-policy/",
        linkText: "Privacy Policy",
        pageUrl: "https://www.sony.example/en/",
      },
      {
        domLocation: "body",
        href: "https://www.sony.example/en/cookie-policy/",
        linkText: "Cookie Policy",
        pageUrl: "https://www.sony.example/en/",
      },
    ],
    evidenceRef: {
      refId: "dom_text_pre_consent",
      artifactId: "dom_text_pre_consent",
      path: "/tmp/dom-text-pre-consent.txt",
    },
  });

  const privacy = observations.find((observation) => observation.surfaceType === "privacy_policy");
  const cookie = observations.find((observation) => observation.surfaceType === "cookie_policy");
  assert.equal(privacy?.status, "observed");
  assert.equal(privacy?.discoveryMethod, "footer_link");
  assert.equal(privacy?.normalizedUrl, "https://www.sony.example/en/privacy-policy/");
  assert.equal(privacy?.evidenceRefs[0]?.artifactId, "dom_text_pre_consent");
  assert.equal(privacy?.linkObservationState, "observed");
  assert.equal(privacy?.documentFetchState, "not_attempted");
  assert.equal(privacy?.documentEvaluationState, "not_attempted");
  assert.equal(cookie?.status, "observed");
  assert.deepEqual(privacy?.observedTopics, []);
});

test("retained rendered links produce typed privacy and cookie surfaces across all 40 registered locales", () => {
  assert.equal(PRIVACY_EVIDENCE_LOCALE_REGISTRY.length, 40);

  for (const entry of PRIVACY_EVIDENCE_LOCALE_REGISTRY) {
    const privacyLabel = entry.privacyPolicyLabels[0];
    const cookieLabel = entry.cookiePolicyLabels[0];
    assert.ok(privacyLabel && cookieLabel, entry.locale);
    const observations = policySurfaceObservationsFromRetainedRenderedLinks({
      links: [
        {
          documentLanguage: entry.locale,
          domLocation: "footer",
          href: `https://example.test/${entry.locale}/privacy`,
          linkText: privacyLabel,
          pageUrl: "https://example.test/",
        },
        {
          documentLanguage: entry.locale,
          domLocation: "footer",
          href: `https://example.test/${entry.locale}/cookies`,
          linkText: cookieLabel,
          pageUrl: "https://example.test/",
        },
      ],
    });

    assert.equal(
      observations.some((observation) =>
        observation.surfaceType === "privacy_policy" && observation.matchedLocale === entry.locale
      ),
      true,
      `${entry.locale} privacy policy`,
    );
    assert.equal(
      observations.some((observation) =>
        observation.surfaceType === "cookie_policy" && observation.matchedLocale === entry.locale
      ),
      true,
      `${entry.locale} cookie policy`,
    );
  }
});

test("retained Slovenian combined privacy-cookie links project both typed surfaces", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://www.uni-lj.si/varstvo-zasebnosti",
      linkText: "Varstvo zasebnosti in piškotkov",
      pageUrl: "https://www.uni-lj.si/",
    }],
  });

  assert.deepEqual(
    observations.map((observation) => observation.surfaceType).sort(),
    ["cookie_policy", "privacy_policy"],
  );
  assert.equal(observations.every((observation) => observation.matchedLocale === "sl"), true);
  assert.equal(observations.every((observation) => observation.linkObservationState === "observed"), true);
});

test("retained consent-banner cookie notice links remain typed availability evidence", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "body",
      href: "https://example.com/legal/cookie-notice.pdf",
      linkText: "Cookie Notice",
      pageUrl: "https://example.com/",
    }],
  });

  const cookieNotice = observations.find((observation) => observation.surfaceType === "cookie_policy");
  assert.equal(cookieNotice?.status, "observed");
  assert.equal(cookieNotice?.linkObservationState, "observed");
  assert.equal(cookieNotice?.documentFetchState, "not_attempted");
  assert.equal(cookieNotice?.normalizedUrl, "https://example.com/legal/cookie-notice.pdf");
});

test("retained rendered links recover Russian personal-data fragment disclosures", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://life.example/legacy#persondata",
      linkText: "Обработка персональных данных",
      pageUrl: "https://life.example/",
    }],
  });

  const privacy = observations.find((observation) => observation.surfaceType === "privacy_policy");
  assert.ok(privacy);
  assert.equal(privacy.normalizedUrl, "https://life.example/legacy#persondata");
  assert.equal(privacy.matchedLocale, "ru");
  assert.equal(privacy.status, "observed");
});

test("retained combined privacy and cookie links produce both typed surfaces", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://www.wickes.example/privacy",
      linkText: "Privacy & Cookie Policy",
      pageUrl: "https://www.wickes.example/",
    }],
  });

  assert.deepEqual(
    observations.map((observation) => observation.surfaceType).sort(),
    ["cookie_policy", "privacy_policy"],
  );
  assert.equal(observations.every((observation) => observation.status === "observed"), true);
  assert.equal(observations.every((observation) => observation.linkObservationState === "observed"), true);
});

test("retained combined privacy and terms links preserve the privacy document anchor", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.test/policies.html#privacy",
      linkText: "Privacy & Terms",
      pageUrl: "https://example.test/",
    }],
  });

  const privacy = observations.find((observation) => observation.surfaceType === "privacy_policy");
  assert.equal(privacy?.normalizedUrl, "https://example.test/policies.html#privacy");
  assert.equal(privacy?.classifierReasonCodes?.includes("variant_combined_privacy_terms_surface"), true);
});

test("retained slash-separated privacy and terms links remain typed privacy evidence", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.test/rechtliches.php",
      linkText: "Privacy / Terms",
      pageUrl: "https://example.test/",
    }],
  });

  const privacy = observations.find((observation) => observation.surfaceType === "privacy_policy");
  assert.equal(privacy?.normalizedUrl, "https://example.test/rechtliches.php");
  assert.equal(privacy?.classifierReasonCodes?.includes("variant_combined_privacy_terms_surface"), true);
});

test("directly linked localized privacy PDFs remain fetchable typed candidates", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.ru/web_policy.pdf",
      linkText: "Политика обработки персональных данных",
      pageUrl: "https://example.ru/",
    }],
  });

  const privacy = observations.find((observation) => observation.surfaceType === "privacy_policy");
  assert.equal(privacy?.normalizedUrl, "https://example.ru/web_policy.pdf");
  assert.equal(privacy?.linkObservationState, "observed");
});

test("same-site generically named policy PDFs remain typed observations pending content validation", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.ru/example_policy.pdf",
      linkText: "example_policy.pdf",
      pageUrl: "https://example.ru/",
    }],
  });

  const privacy = observations.find((observation) => observation.surfaceType === "privacy_policy");
  assert.equal(privacy?.normalizedUrl, "https://example.ru/example_policy.pdf");
  assert.equal(privacy?.linkObservationState, "observed");
  assert.equal(privacy?.classifierReasonCodes?.includes("policy_pdf_requires_content_validation"), true);
});

test("fragment-scoped combined notices and current policies with only historical children remain policy documents", () => {
  const combinedRole = policyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: [
      "matched_privacy_policy",
      "variant_combined_privacy_terms_surface",
    ],
    normalizedUrl: "https://example.test/policies.html#privacy",
  } as never, {
    fetchCandidates: [{ deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy.pdf" }] as never,
    observedChildCandidates: [],
  });
  assert.equal(combinedRole, "policy_document");

  const currentWithHistoryRole = policyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    normalizedUrl: "https://example.test/privacy",
  } as never, {
    fetchCandidates: [],
    observedChildCandidates: [
      { deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy_old_2016.pdf" },
      { deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy/archive/2020" },
    ] as never,
  });
  assert.equal(currentWithHistoryRole, "policy_document");
});

test("evidence-bound substantive policies stay documents unless an authoritative governing child was selected", () => {
  const regionalChildAssessment = assessPolicyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    fetchable: true,
    linkText: "Datenschutzerklärung",
    normalizedUrl: "https://example.test/datenschutz",
    observationOnly: false,
  } as never, {
    fetchCandidates: [{
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/en/privacy",
      selectionReasonCodes: ["scan_region_policy_route_match"],
    }] as never,
    observedChildCandidates: [],
  }, {
    substantiveDisclosureSignalCount: 1,
    evidenceBoundObservedTopicCount: 3,
    contentCoverageStatus: "complete",
  });

  assert.equal(regionalChildAssessment.role, "policy_index");
  assert.deepEqual(regionalChildAssessment.reasonCodes, [
    "scan_region_privacy_document_child_selected",
  ]);

  const supplementalChildrenAssessment = assessPolicyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    fetchable: true,
    linkText: "Datenschutzerklärung",
    normalizedUrl: "https://example.test/datenschutz",
    observationOnly: false,
  } as never, {
    fetchCandidates: [{
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/datenschutz/bewerber",
    }, {
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/datenschutz/lieferanten",
    }] as never,
    observedChildCandidates: [],
  }, {
    substantiveDisclosureSignalCount: 1,
    evidenceBoundObservedTopicCount: 3,
    contentCoverageStatus: "complete",
  });

  assert.equal(supplementalChildrenAssessment.role, "policy_document");
  assert.deepEqual(supplementalChildrenAssessment.reasonCodes, [
    "evidence_bound_substantive_policy_document",
    "substantive_policy_retains_supplemental_privacy_links",
  ]);

  const insufficientAssessment = assessPolicyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    fetchable: true,
    linkText: "Datenschutzerklärung",
    normalizedUrl: "https://example.test/datenschutz",
    observationOnly: false,
  } as never, {
    fetchCandidates: [{
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/en/privacy",
      selectionReasonCodes: ["scan_region_policy_route_match"],
    }] as never,
    observedChildCandidates: [],
  }, {
    substantiveDisclosureSignalCount: 1,
    evidenceBoundObservedTopicCount: 1,
    contentCoverageStatus: "complete",
  });

  assert.equal(insufficientAssessment.role, "policy_index");
  assert.deepEqual(insufficientAssessment.reasonCodes, ["scan_region_privacy_document_child_selected"]);

  const editorialAssessment = assessPolicyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    fetchable: true,
    linkText: "Read more about the data protection committee meeting",
    normalizedUrl: "https://example.test/news/data-protection-committee-meeting",
    observationOnly: false,
  } as never, {
    fetchCandidates: [{
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/privacy",
      selectionReasonCodes: ["scan_region_policy_route_match"],
    }] as never,
    observedChildCandidates: [],
  }, {
    substantiveDisclosureSignalCount: 5,
    evidenceBoundObservedTopicCount: 5,
    contentCoverageStatus: "complete",
  });

  assert.equal(editorialAssessment.role, "policy_index");
  assert.deepEqual(editorialAssessment.reasonCodes, ["scan_region_privacy_document_child_selected"]);
});

test("complete substantive policy bodies outrank supplemental child counts without promoting navigation indexes", () => {
  const candidate = {
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    fetchable: true,
    linkText: "Privacy Policy",
    normalizedUrl: "https://example.test/privacy-policy",
    observationOnly: false,
  } as never;
  const substantiveText = Array.from({ length: 18 }, () =>
    "This Privacy Policy explains how we collect and use personal information, why we process it, how long we retain it, and how you may exercise your privacy rights."
  ).join(" ");
  const substantiveAssessment = assessGoverningPolicyBodyEvidence({
    candidate,
    documentSubstance: assessPolicyDocumentSubstance({
      surfaceType: "privacy_policy",
      text: substantiveText,
      title: "Privacy Policy",
    }),
    documentTextChars: substantiveText.length,
    documentTextCoverageStatus: "complete",
    evidenceBoundObservedTopicCount: 1,
    substantiveDisclosureSignalCount: 1,
    targetRelationship: "target_controller",
    text: substantiveText,
    title: "Privacy Policy",
  });
  assert.equal(substantiveAssessment.state, "substantive");

  const childSelection = {
    fetchCandidates: [{
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/privacy-policy/applicants",
    }, {
      deterministicSurfaceType: "privacy_policy",
      normalizedUrl: "https://example.test/privacy-policy/california",
    }] as never,
    observedChildCandidates: [],
  };
  const role = assessPolicyDocumentRoleForChildSelection(candidate, childSelection, {
    contentCoverageStatus: "truncated",
    evidenceBoundObservedTopicCount: 1,
    governingPolicyBodyAssessment: substantiveAssessment,
    substantiveDisclosureSignalCount: 1,
  });
  assert.equal(role.role, "policy_document");
  assert.deepEqual(role.reasonCodes, [
    "governing_policy_body_evidence_retained",
    "substantive_policy_retains_supplemental_privacy_links",
  ]);

  const navigationText = Array.from({ length: 30 }, () =>
    "Customers Solutions Platform Resources Partners Login Demo Customer Stories Blog Reports Search Legal documents Website Privacy Notice See all resources."
  ).join(" ");
  const navigationAssessment = assessGoverningPolicyBodyEvidence({
    candidate,
    documentSubstance: assessPolicyDocumentSubstance({
      surfaceType: "privacy_policy",
      text: navigationText,
      title: "Website Privacy Notice",
    }),
    documentTextChars: navigationText.length,
    documentTextCoverageStatus: "complete",
    evidenceBoundObservedTopicCount: 0,
    substantiveDisclosureSignalCount: 0,
    targetRelationship: "target_controller",
    text: navigationText,
    title: "Website Privacy Notice",
  });
  assert.equal(navigationAssessment.state, "index_like");
  assert.equal(
    assessPolicyDocumentRoleForChildSelection(candidate, childSelection, {
      governingPolicyBodyAssessment: navigationAssessment,
    }).role,
    "policy_index",
  );

  const explicitWebsiteNoticeCandidate = {
    ...candidate,
    normalizedUrl: "https://example.test/legal-and-compliance/website-privacy-notice/",
    linkText: "Website Privacy Notice",
  } as never;
  const explicitWebsiteNoticeAssessment = assessGoverningPolicyBodyEvidence({
    candidate: explicitWebsiteNoticeCandidate,
    documentSubstance: assessPolicyDocumentSubstance({
      surfaceType: "privacy_policy",
      text: navigationText,
      title: "Website Privacy Notice - Example",
    }),
    documentTextChars: navigationText.length,
    documentTextCoverageStatus: "complete",
    evidenceBoundObservedTopicCount: 0,
    substantiveDisclosureSignalCount: 0,
    targetRelationship: "target_controller",
    text: navigationText,
    title: "Website Privacy Notice - Example",
  });
  // An exact notice URL/title cannot upgrade the same retained navigation shell.
  assert.equal(explicitWebsiteNoticeAssessment.state, "insufficient");
  assert.equal(
    explicitWebsiteNoticeAssessment.reasonCodes.includes("explicit_website_privacy_notice_identity"),
    true,
  );
});

test("product and request pages stay ineligible even when assisted extraction reports disclosure signals", () => {
  for (const normalizedUrl of ["https://example.test/privacy-request", "https://example.test/solutions/privacy-policy-risk-scanner"]) {
    const result = assessPolicyDocumentRoleForChildSelection({
      normalizedUrl, linkText: "Privacy policy", deterministicSurfaceType: "privacy_policy",
      deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    } as never, { fetchCandidates: [], observedChildCandidates: [] }, { substantiveDisclosureSignalCount: 5, evidenceBoundObservedTopicCount: 5, contentCoverageStatus: "complete" });
    assert.equal(result.role, "unknown", normalizedUrl);
  }
});

test("English and German section evidence produce the same typed topic-coverage diagnostics", () => {
  const cases = [
    {
      sourceUrl: "https://example.test/en/privacy",
      html: `<main><h1>Privacy notice</h1><h2>Retention period for personal data</h2><p>We retain personal data for three years after the service relationship ends and then delete it unless a legal obligation requires a longer period.</p></main>`,
      visibleText: "Privacy notice. Retention period for personal data. We retain personal data for three years after the service relationship ends and then delete it unless a legal obligation requires a longer period.",
    },
    {
      sourceUrl: "https://example.test/de/datenschutz",
      html: `<main><h1>Datenschutzerklärung</h1><h2>Speicherdauer personenbezogener Daten</h2><p>Wir speichern personenbezogene Daten drei Jahre nach dem Ende der Dienstleistungsbeziehung und löschen sie anschließend, sofern keine gesetzliche Aufbewahrungspflicht eine längere Speicherung verlangt.</p></main>`,
      visibleText: "Datenschutzerklärung. Speicherdauer personenbezogener Daten. Wir speichern personenbezogene Daten drei Jahre nach dem Ende der Dienstleistungsbeziehung und löschen sie anschließend, sofern keine gesetzliche Aufbewahrungspflicht eine längere Speicherung verlangt.",
    },
  ];

  for (const entry of cases) {
    const sections = extractPolicySections(entry);
    const sectionEvidence = retainedArticle13SectionEvidenceFromSections(sections, entry.sourceUrl);
    const diagnostics = buildGdprTransparencyTopicCoverageDiagnostics({
      contentCoverage: {
        status: "complete",
        sourceTextChars: entry.visibleText.length,
        extractedSectionCount: sections.length,
        retainedSectionCount: sections.length,
        retainedTableRowCount: 0,
        limitationKeys: [],
      },
      documentRole: "policy_document",
      documentTextCoverage: {
        status: "complete",
        sourceTextChars: entry.visibleText.length,
        retainedTextChars: entry.visibleText.length,
        limitationKeys: [],
      },
      ownership: {
        targetRelationship: "target_controller",
        ownershipConfidence: 0.98,
        ownershipReasonCodes: ["same_registrable_domain_as_scan_target"],
      },
      sectionEvidence,
    });
    const retention = diagnostics?.find((diagnostic) => diagnostic.topic === "data_retention");

    assert.equal(diagnostics?.length, 10, entry.sourceUrl);
    assert.equal(retention?.evaluationState, "observed", entry.sourceUrl);
    assert.equal(retention?.coverageState, "complete", entry.sourceUrl);
    assert.match(retention?.evidenceSectionSha256 ?? "", /^[a-f0-9]{64}$/, entry.sourceUrl);
    assert.match(retention?.sourceDocumentSha256 ?? "", /^[a-f0-9]{64}$/, entry.sourceUrl);
    assert.equal(retention?.reasonCodes.includes("evidence_hash_binding_verified"), true, entry.sourceUrl);
  }
});

test("governing policy selection ranks complete target-owned evidence without discarding supporting documents", () => {
  const diagnostic = (topic: "data_retention" | "data_subject_rights") => ({
    contractVersion: "gdpr_transparency_topic_coverage_diagnostic.v1" as const,
    topic,
    evaluationState: "observed" as const,
    coverageState: "complete" as const,
    evidenceSectionSha256: "a".repeat(64),
    sourceDocumentSha256: "b".repeat(64),
    reasonCodes: ["row_specific_disclosure_observed"],
  });
  const base = {
    sourceScanner: "policy_surface",
    scenario: "policy_surface_review",
    consentStateAtTime: "not_applicable",
    surfaceType: "privacy_policy",
    status: "fetched",
    documentFetchState: "fetched",
    documentEvaluationState: "usable",
    documentRole: "policy_document",
    documentRoleReasonCodes: ["evidence_bound_substantive_policy_document"],
    targetRelationship: "target_controller",
    contentCoverage: {
      status: "complete",
      sourceTextChars: 4_000,
      extractedSectionCount: 8,
      retainedSectionCount: 8,
      retainedTableRowCount: 0,
      limitationKeys: [],
    },
    documentTextCoverage: {
      status: "complete",
      sourceTextChars: 4_000,
      retainedTextChars: 4_000,
      limitationKeys: [],
    },
    confidence: 0.9,
  };
  const selected = applyGoverningPolicySelection([
    {
      ...base,
      observationId: "complete_policy",
      url: "https://example.test/privacy",
      gdprTransparencyTopicCoverageDiagnostics: [diagnostic("data_retention"), diagnostic("data_subject_rights")],
    },
    {
      ...base,
      observationId: "supporting_policy",
      url: "https://example.test/privacy/supplement",
      contentCoverage: { ...base.contentCoverage, status: "partial" },
      gdprTransparencyTopicCoverageDiagnostics: [diagnostic("data_retention")],
    },
    {
      ...base,
      observationId: "provider_policy",
      url: "https://provider.test/privacy",
      targetRelationship: "service_provider",
      gdprTransparencyTopicCoverageDiagnostics: [diagnostic("data_retention")],
    },
  ] as never);

  assert.equal(selected.find((row) => row.observationId === "complete_policy")?.governingPolicySelection?.state, "primary");
  assert.equal(selected.find((row) => row.observationId === "supporting_policy")?.governingPolicySelection?.state, "supporting");
  assert.equal(selected.find((row) => row.observationId === "provider_policy")?.governingPolicySelection?.state, "ineligible");
  assert.equal(selected.length, 3);
});

test("self fragments and locale variants do not turn substantive privacy pages into policy indexes", () => {
  const role = policyDocumentRoleForChildSelection({
    deterministicSurfaceType: "privacy_policy",
    deterministicClassifierReasonCodes: ["matched_privacy_policy"],
    normalizedUrl: "https://example.test/privacy",
  } as never, {
    fetchCandidates: [],
    observedChildCandidates: [
      { deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy#content" },
      { deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy?l=en" },
      { deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy" },
      { deterministicSurfaceType: "privacy_policy", normalizedUrl: "https://example.test/privacy/job-applicants" },
    ] as never,
  });

  assert.equal(role, "policy_document");
});

test("guessed title stubs remain insufficient while observed short policy links remain availability evidence", () => {
  const titleStub = "hu lakossagi Adatvédelmi tájékoztató - Example Telecom";
  assert.equal(shouldTreatGuessedPrivacyDocumentAsInsufficient({
    surfaceType: "privacy_policy",
    discoveryMethod: "guessed_common_path",
    clickable: false,
    text: titleStub,
  }), true);
  assert.equal(shouldTreatGuessedPrivacyDocumentAsInsufficient({
    surfaceType: "privacy_policy",
    discoveryMethod: "footer_link",
    clickable: true,
    text: titleStub,
  }), false);
});

test("policy text resolution prefers a substantive scoped policy container over unrelated page listings", async () => {
  const policyParagraph = "Privaatsustingimused Andmekaitse. Teenusepakkuja töötleb kasutaja isikuandmeid teenuse osutamiseks ja säilitab andmeid ainult vajaliku aja. ".repeat(12);
  const unrelatedListing = "UNRELATED-CONTACT-LISTING public profile listing and telephone advertisement. ".repeat(18);
  const resolved = await resolvePolicyVisibleText({
    html: `<!doctype html><html><body><main>${unrelatedListing}<section class="privacy-policy-content"><h1>Privaatsustingimused</h1><p>${policyParagraph}</p></section><footer>${unrelatedListing}</footer></main></body></html>`,
    baseUrl: "https://example.ee/privacypolicy",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });

  assert.match(resolved, /Privaatsustingimused Andmekaitse/);
  assert.doesNotMatch(resolved, /UNRELATED-CONTACT-LISTING/);
});

test("policy text resolution scopes legacy center-panel policy pages before retaining text", async () => {
  const policyParagraph = "Privaatsustingimused Andmekaitse. Teenusepakkuja töötleb kasutaja isikuandmeid teenuse osutamiseks ja säilitab andmeid ainult vajaliku aja. ".repeat(12);
  const unrelatedListing = "UNRELATED-CONTACT-LISTING public profile listing and telephone advertisement. ".repeat(18);
  const resolved = await resolvePolicyVisibleText({
    html: `<!doctype html><html><body><div class="leftpanel">${unrelatedListing}</div><div class="centerpanel"><div><b>Privaatsustingimused</b></div><div><div></div><div><b>Andmekaitse</b><p>${policyParagraph}</p></div></div></div><div class="rightpanel">${unrelatedListing}</div></body></html>`,
    baseUrl: "https://example.ee/privacypolicy",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });

  assert.match(resolved, /Privaatsustingimused Andmekaitse/);
  assert.doesNotMatch(resolved, /UNRELATED-CONTACT-LISTING/);
});

test("rendered policy text resolution uses retained HTML for section scoping", async () => {
  const policyParagraph = "Privaatsustingimused Andmekaitse. Teenusepakkuja t&#246;&#246;tleb kasutaja isikuandmeid teenuse osutamiseks ja s&#228;ilitab andmeid ainult vajaliku aja. ".repeat(12);
  const unrelatedListing = "UNRELATED-CONTACT-LISTING public profile listing and telephone advertisement. ".repeat(18);
  const html = `<!doctype html><html><body><div class="leftpanel">${unrelatedListing}</div><div class="centerpanel"><div><b>Privaatsustingimused</b></div><div><div></div><div><b>Andmekaitse</b><p>${policyParagraph}</p></div></div></div><div class="rightpanel">${unrelatedListing}</div></body></html>`;
  const renderedBodyText = `Privaatsustingimused ${unrelatedListing} Andmekaitse ${policyParagraph} ${unrelatedListing}`;
  const resolved = await resolveRenderedPolicyVisibleText({
    html,
    text: renderedBodyText,
    baseUrl: "https://example.ee/privacypolicy",
    surfaceType: "privacy_policy",
    timeoutMs: 500,
  });

  assert.match(resolved, /Privaatsustingimused Andmekaitse/);
  assert.match(resolved, /töötleb kasutaja isikuandmeid/);
  assert.doesNotMatch(resolved, /&#(?:246|228);/);
  assert.doesNotMatch(resolved, /UNRELATED-CONTACT-LISTING/);
});

test("policy text quality accepts substantive Unicode-language sentences", () => {
  const assessment = assessPolicyTextQuality([
    "سیاست حفظ حریم خصوصی توضیح می‌دهد که چگونه اطلاعات شخصی کاربران جمع‌آوری و پردازش می‌شود.",
    "کاربران می‌توانند برای دسترسی حذف یا اصلاح داده‌های شخصی خود با مسئول مربوط تماس بگیرند.",
    "اطلاعات تنها برای اهداف مشخص نگهداری می‌شود و حقوق افراد مطابق قوانین قابل اعمال است.",
  ].join(" "));

  assert.equal(assessment.usable, true);
  assert.ok(assessment.naturalLanguageSentenceCount >= 2);
});

test("policy text quality recognizes canonical Hungarian policy language", () => {
  const assessment = assessPolicyTextQuality([
    "Adatvédelmi tájékoztató.",
    "A szolgáltató a személyes adatok kezeléséről, az adatvédelem biztosításáról és a hozzájárulás visszavonásáról ad tájékoztatást",
    "Az érintett kérelmezheti adatai hozzáférését, helyesbítését és törlését",
  ].join(" ").repeat(6));

  assert.equal(assessment.usable, true);
  assert.ok(assessment.policyTermCount >= 2);
});

test("policy text quality recognizes canonical Russian policy language", () => {
  const assessment = assessPolicyTextQuality([
    "Политика обработки персональных данных.",
    "Настоящий документ описывает обработку персональных данных, конфиденциальность и согласие пользователя",
    "Пользователь может запросить доступ, исправление или удаление своих данных",
  ].join(" ").repeat(6));

  assert.equal(assessment.usable, true);
  assert.ok(assessment.policyTermCount >= 2);
});

test("policy text quality does not grant canonical term credit to a policy heading after mixed-page content", () => {
  const unrelatedOpening = "Public profiles advertisements telephone listings navigation and unrelated community content ".repeat(12);
  const delayedPolicy = "Privaatsustingimused Andmekaitse. Isikuandmed, privaatsus ja nõusolek.";
  const assessment = assessPolicyTextQuality(`${unrelatedOpening} ${delayedPolicy}`);

  assert.equal(assessment.policyTermCount, 0);
});

test("retained German legal hubs are not promoted to privacy evidence before content validation", () => {
  const observations = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      documentLanguage: "de",
      domLocation: "footer",
      href: "https://learning.example/rechtliches.php",
      linkText: "Rechtliches",
      pageUrl: "https://learning.example/",
    }],
  });

  assert.deepEqual(observations, []);
});

test("fetched policy evidence outranks a supplemental rendered-link observation", () => {
  const observed = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.com/privacy-policy",
      linkText: "Privacy Policy",
      pageUrl: "https://example.com/",
    }],
  })[0];
  assert.ok(observed);
  const fetched = { ...observed, status: "fetched" as const, textExcerpt: "Substantive retained policy text." };
  const merged = mergePolicySurfaceObservations([fetched], [observed]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.status, "fetched");
  assert.equal(merged[0]?.textExcerpt, "Substantive retained policy text.");
  assert.equal(countRecoveredPolicySurfaceObservations([fetched], [observed]), 0);
});

test("fetched duplicate preserves the visible rendered control's label and classifier proof", () => {
  const visible = policySurfaceObservationsFromRetainedRenderedLinks({ links: [{
    domLocation: "footer", href: "https://example.com/do-not-sell", linkText: "Do Not Sell or Share",
    pageUrl: "https://example.com/", linkVisibility: "visible", accessibleNameSource: "image_alt",
  }] })[0];
  assert.ok(visible);
  const fetched = { ...visible, status: "fetched" as const, linkText: "Read more",
    linkVisibility: undefined, accessibleNameSource: undefined,
    directlyLinkedFromScannedPage: false, classifierProvenance: undefined,
    textExcerpt: "Substantive retained policy text." };
  const merged = mergePolicySurfaceObservations([fetched], [visible]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.status, "fetched");
  assert.equal(merged[0]?.textExcerpt, "Substantive retained policy text.");
  assert.equal(merged[0]?.linkVisibility, "visible");
  assert.equal(merged[0]?.accessibleNameSource, "image_alt");
  assert.equal(merged[0]?.linkText, "Do Not Sell or Share");
  assert.equal(merged[0]?.classifierProvenance, "privacy_surface_classifier.v1");
  assert.equal(merged[0]?.directlyLinkedFromScannedPage, true);
});

test("fetched policy evidence replaces the same observation after a canonical redirect", () => {
  const observed = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.com/privacy",
      linkText: "Privacy Policy",
      pageUrl: "https://example.com/",
    }],
  })[0];
  assert.ok(observed);
  const fetched = {
    ...observed,
    normalizedUrl: "https://www.example.com/privacy-policy",
    finalUrl: "https://www.example.com/privacy-policy",
    status: "fetched" as const,
    documentFetchState: "fetched" as const,
    documentEvaluationState: "usable" as const,
    textExcerpt: "Substantive retained redirected policy text.",
  };

  const merged = mergePolicySurfaceObservations([observed], [fetched]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.status, "fetched");
  assert.equal(merged[0]?.finalUrl, "https://www.example.com/privacy-policy");
});

test("rendered-link diagnostics count only surfaces absent from usable dedicated policy evidence", () => {
  const rendered = policySurfaceObservationsFromRetainedRenderedLinks({
    links: [{
      domLocation: "footer",
      href: "https://example.com/privacy-policy",
      linkText: "Privacy Policy",
      pageUrl: "https://example.com/",
    }],
  })[0];
  assert.ok(rendered);
  const failed = { ...rendered, status: "failed" as const };
  assert.equal(countRecoveredPolicySurfaceObservations([failed], [rendered]), 1);
  assert.equal(countRecoveredPolicySurfaceObservations([], [rendered]), 1);
});

test("policySurfaceScanner discovers footer privacy links and bounded policy facts", async () => {
  await withPolicyScan("policy-footer-privacy", async ({ result, baseUrl }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const retainedPolicySurfaceTextRef = privacy?.artifactRefs.find((ref) =>
      ref.artifactId.startsWith("policy_surface_text_")
    );

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.discoveryMethod, "footer_link");
    assert.equal(privacy?.assistMetadata.some(meta => meta.assistType === "link_classification" && meta.modelAssistProvider === "nano"), true,
      "Nano assistance remains separate from the observed footer provenance");
    assert.equal(privacy?.normalizedUrl, `${baseUrl}/policies/privacy`);
    assert.deepEqual(privacy?.mentionedVendors.sort(), ["Google Analytics", "Meta"]);
    assert.equal(privacy?.observedTopics.includes("analytics"), true);
    assert.equal(privacy?.observedTopics.includes("advertising"), true);
    assert.ok((privacy?.textExcerpt?.length ?? 0) <= 6_000);
    assert.equal(privacy?.sourceScanner, "policy_surface");
    assert.equal(privacy?.consentStateAtTime, "not_applicable");
    assert.ok(retainedPolicySurfaceTextRef?.path);
    const retainedPolicySurfaceText = await readFile(retainedPolicySurfaceTextRef.path, "utf8");
    assert.match(retainedPolicySurfaceText, /Last updated: May 1, 2026/i);
    assert.match(retainedPolicySurfaceText, /Google Analytics and Meta/i);
    assert.doesNotMatch(retainedPolicySurfaceText, /<main|<script|<footer/i);
    assert.ok(retainedPolicySurfaceText.length <= 256_000);
  });
});

test("policySurfaceScanner protects one strong observed privacy link after the soft budget", async () => {
  const defaultNanoProvider = createDefaultMockNanoPolicyAssistProvider();
  const delayedNanoProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      await new Promise((resolve) => setTimeout(resolve, 5_150));
      return defaultNanoProvider.classifyLinks!(input);
    },
  };

  await withPolicyScan("policy-footer-privacy", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/privacy`
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.documentFetchState, "fetched");
    assert.equal(diagnostics.funnel.protectedObservedFetchAttempts, 1);
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy protected fetch")),
      true,
    );
  }, {
    internalBudgetMs: 5_000,
    nanoAssistProvider: delayedNanoProvider,
  });
});

test("policy candidate publication preserves fetched evidence that completes inside the bounded grace window", async () => {
  let documentFetched = false;
  const processingPromise = new Promise<string>((resolve) => {
    setTimeout(() => {
      documentFetched = true;
    }, 10);
    setTimeout(() => resolve("retained-evidence-published"), 40);
  });

  const result = await settlePolicyCandidateProcessingBeforeDeadline({
    processingPromise,
    shouldAwaitPublication: () => documentFetched,
    processingTimeoutMs: 25,
    publicationGraceMs: 100,
  });

  assert.deepEqual(result, {
    status: "completed",
    value: "retained-evidence-published",
  });
});

test("policy candidate publication still fails closed when no document was fetched before timeout", async () => {
  const result = await settlePolicyCandidateProcessingBeforeDeadline({
    processingPromise: new Promise<string>((resolve) => setTimeout(() => resolve("late"), 100)),
    shouldAwaitPublication: () => false,
    processingTimeoutMs: 10,
    publicationGraceMs: 100,
  });

  assert.deepEqual(result, { status: "timed_out" });
});

test("policy candidate publication preserves retained evidence after parent cancellation", async () => {
  const controller = new AbortController();
  let retentionStarted = false;
  const processingPromise = new Promise<string>((resolve) => {
    setTimeout(() => {
      retentionStarted = true;
      controller.abort(new Error("Parent scan handoff deadline reached."));
      setTimeout(() => resolve("retained-evidence-published"), 10);
    }, 10);
  });

  const result = await settlePolicyCandidateProcessingBeforeDeadline({
    processingPromise,
    shouldAwaitPublication: () => retentionStarted,
    signal: controller.signal,
    processingTimeoutMs: 100,
    publicationGraceMs: 100,
  });

  assert.deepEqual(result, {
    status: "completed",
    value: "retained-evidence-published",
  });
});

test("policy candidate publication stops immediately on parent cancellation before retention", async () => {
  const controller = new AbortController();
  const processingPromise = new Promise<string>((resolve) => setTimeout(() => resolve("late"), 100));
  setTimeout(() => controller.abort(new Error("Parent scan handoff deadline reached.")), 10);

  const result = await settlePolicyCandidateProcessingBeforeDeadline({
    processingPromise,
    shouldAwaitPublication: () => false,
    signal: controller.signal,
    processingTimeoutMs: 100,
    publicationGraceMs: 100,
  });

  assert.deepEqual(result, { status: "aborted" });
});

test("policySurfaceScanner preserves an exact privacy notice when Nano ranks commerce URL noise", async () => {
  const requestCounts = new Map<string, number>();
  const policyText = Array.from({ length: 28 }, () =>
    "This Privacy Notice explains how Example Company processes personal data for service delivery, analytics, and fraud prevention. " +
    "We rely on contract, consent, legal obligations, and legitimate interests. We share information with named service providers and recipient categories. " +
    "We retain personal data only as long as necessary, use standard contractual clauses for international transfers, and provide rights of access, correction, deletion, restriction, portability, and objection."
  ).join(" ");
  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://fixture.test").pathname;
    requestCounts.set(pathname, (requestCounts.get(pathname) ?? 0) + 1);
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (pathname === "/policies/privacy-notice") {
      response.end(`<!doctype html><html><body><h1>Privacy Notice</h1><main>${policyText}</main></body></html>`);
      return;
    }
    if (pathname === "/gp/product/Ultra-Thin-Protect-Privacy/dp/B0TEST") {
      response.end("<!doctype html><html><body><h1>Privacy screen protector</h1></body></html>");
      return;
    }
    response.end(`<!doctype html><html><body><main>Products</main><footer>
      <a href="/gp/product/Ultra-Thin-Protect-Privacy/dp/B0TEST">Ultra-Thin Protect Privacy Filter</a>
      <a href="/policies/privacy-notice">Privacy Notice</a>
    </footer></body></html>`);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-commerce-noise-"));

  try {
    const result = await policySurfaceScanner({
      url: baseUrl,
      normalizedUrl: baseUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 5_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: {
        async classifyLinks(input) {
          const commerceNoise = input.candidates.find((candidate) =>
            candidate.normalizedUrl.includes("/gp/product/"),
          );
          assert.ok(commerceNoise);
          return {
            assistId: input.assistId,
            rankedCandidates: [{
              candidateId: commerceNoise.candidateId,
              likelySurfaceType: "privacy_policy",
              shouldFetch: true,
              priorityRank: 1,
              confidence: 0.91,
              reason: "Fixture intentionally ranks a product whose URL contains privacy.",
            }],
          };
        },
      },
    });
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/privacy-notice`,
    );

    assert.equal(result.moduleRun.status, "completed");
    assert.equal(result.moduleRun.siteFacingNavigation?.firstHttpStatus, 200);
    assert.equal(result.moduleRun.siteFacingNavigation?.navigationCount, 1);
    assert.doesNotMatch(result.moduleRun.siteFacingNavigation?.requestedUrl ?? "", /must-not-be-retained/);
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.equal(requestCounts.get("/gp/product/Ultra-Thin-Protect-Privacy/dp/B0TEST") ?? 0, 0);
    assert.ok(privacy?.artifactRefs.some((ref) => ref.artifactId.startsWith("policy_surface_text_")));
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("retains a California account barrier from the exact standalone choice response", async () => {
  const clause = "To opt out of the sale or sharing of your personal information, you must create an account.";
  let choiceResponse = `<h1>Do Not Sell or Share My Personal Information</h1><p>${clause}</p>`;
  const server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (request.url === "/") {
      response.end('<html lang="en"><body><main><h1>Example Shop</h1><p>Shop our products or review your privacy choices below.</p></main><footer><a href="/opt-out">Do Not Sell or Share My Personal Information</a></footer></body></html>');
    } else if (request.url === "/opt-out") {
      response.end(`<html lang="en"><body>${choiceResponse}</body></html>`);
    } else {
      response.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const pageUrl = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-choice-barrier-"));
  try {
    const run = async () => {
      const result = await policySurfaceScanner({
        url: pageUrl, normalizedUrl: pageUrl, scanStartedAtMs: Date.now(), internalBudgetMs: 7_500,
        artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      });
      const choice = result.policySurfaceObservations.find(row => row.surfaceType === "do_not_sell_or_share");
      return policySurfaceObservationSchema.parse(choice);
    };
    const observed = await run();
    assert.equal(observed.documentFetchState, "fetched");
    assert.notEqual(observed.documentRole, "policy_document");
    assert.equal(observed.californiaChoiceBarrier?.sourceDocumentUrl, pageUrl);
    assert.equal(observed.californiaChoiceBarrier?.destinationUrl, pageUrl + "opt-out");
    assert.match(observed.californiaChoiceBarrier?.excerpt ?? "", /must create an account/);
    choiceResponse += "<p>You may opt out without an account.</p>";
    assert.ok(!(await run()).californiaChoiceBarrier);
    choiceResponse = `<div hidden><p>${clause}</p></div><p>You may submit your request here.</p>`;
    assert.ok(!(await run()).californiaChoiceBarrier);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("a substantive governing policy remains a policy document when it links to privacy supplements", async () => {
  const substantivePolicyText = Array.from({ length: 20 }, () => [
    "Example University Privacy Notice.",
    "We collect and use personal data for education, research, service delivery, security, and legal compliance.",
    "The notice identifies the controller, processing purposes, legal bases, recipients, retention criteria, international transfers, and privacy rights.",
  ].join(" ")).join(" ");
  const server = createServer((request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    if (request.url === "/privacy") {
      response.end(`<main><h1>Privacy Notice</h1><p>${substantivePolicyText}</p>
        <a href="/gdpr-notice">GDPR Privacy Notice</a>
        <a href="/state-privacy-notice">State Privacy Notice</a>
      </main>`);
      return;
    }
    if (request.url === "/gdpr-notice" || request.url === "/state-privacy-notice") {
      response.end("<main><h1>Supplemental Privacy Notice</h1><p>Additional jurisdiction-specific privacy information.</p></main>");
      return;
    }
    response.end('<footer><a href="/privacy">Privacy Notice</a></footer>');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-substantive-parent-"));

  try {
    const result = await policySurfaceScanner({
      url: baseUrl,
      normalizedUrl: baseUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 5_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const policy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/privacy`
    );

    assert.equal(policy?.status, "fetched");
    assert.equal(policy?.documentRole, "policy_document");
    assert.equal(policy?.documentEvaluationState, "usable");
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => error ? reject(error) : resolve())
    );
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner strips script/config noise before retaining Article 13 policy evidence", async () => {
  await withPolicyScan("policy-google-script-noise", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const retainedPolicySurfaceTextRef = privacy?.artifactRefs.find((ref) =>
      ref.artifactId.startsWith("policy_surface_text_")
    );

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.article13DisclosureSignals.some((signal) => signal.disclosureType === "processing_purposes"), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) => signal.disclosureType === "data_subject_rights"), true);
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /this\.gbar_|Closure Library|Object\.defineProperties|CONFIG:\[\[\[/i);
    assert.ok(retainedPolicySurfaceTextRef?.path);
    const retainedPolicySurfaceText = await readFile(retainedPolicySurfaceTextRef.path, "utf8");
    assert.match(retainedPolicySurfaceText, /This policy explains how we collect, use, retain, share/i);
    assert.doesNotMatch(retainedPolicySurfaceText, /this\.gbar_|Closure Library|Object\.defineProperties|CONFIG:\[\[\[/i);
  });
});

test("policySurfaceScanner rejects script-only policy pages as unusable evidence", async () => {
  await withPolicyScan("policy-google-script-only", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/google-script-only`
    );

    assert.equal(privacy?.status, "failed");
    assert.deepEqual(privacy?.article13DisclosureSignals, []);
    assert.deepEqual(privacy?.observedTopics, []);
  });
});

test("policySurfaceScanner does not retain access challenge pages as fetched policy surfaces", async () => {
  await withPolicyScan("policy-client-challenge", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/client-challenge`
    );

    assert.equal(privacy?.status, "failed");
    assert.equal(privacy?.title, "Client Challenge");
    assert.match(privacy?.textExcerpt ?? "", /required part of this site couldn/i);
    assert.deepEqual(privacy?.article13DisclosureSignals, []);
    assert.deepEqual(privacy?.gdprTransparencyTopicCandidates, []);
  });
});

test("policySurfaceScanner treats localized CAPTCHA policy pages as access challenges", async () => {
  await withPolicyScan("policy-french-captcha-challenge", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/french-captcha-challenge`
    );

    assert.equal(privacy?.status, "failed");
    assert.match(privacy?.textExcerpt ?? "", /CAPTCHA audio/i);
    assert.deepEqual(privacy?.article13DisclosureSignals, []);
    assert.deepEqual(privacy?.gdprTransparencyTopicCandidates, []);
  });
});

test("policySurfaceScanner fast mode keeps rendered discovery when static links lack cookie settings controls", async () => {
  await withPolicyScan("policy-footer-privacy", async ({ result }) => {
    const labels = result.moduleRun.timingBreakdown?.map((timing) => timing.label) ?? [];
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.equal(labels.includes("rendered discovery"), true);
    assert.equal(labels.includes("rendered discovery skipped"), false);
    assert.equal(labels.includes("deterministic link ranking"), true);
    assert.equal(labels.includes("Nano link ranking"), false);
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run in fast static coverage mode.");
      },
    },
  });
});

test("policySurfaceScanner fast mode retains fetched static policy evidence without speculative analysis after the soft budget", async () => {
  await withPolicyScan("policy-footer-privacy", async ({ result }) => {
    const labels = result.moduleRun.timingBreakdown?.map((timing) => timing.label) ?? [];
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(labels.includes("static policy fetch warmup"), true);
    assert.equal(labels.includes("static policy analysis warmup"), false);
    assert.equal(labels.includes("rendered discovery"), true);
    assert.equal(labels.some((label) => label.startsWith("policy prefetched text resolution")), true);
    assert.equal(labels.some((label) => label.startsWith("policy text resolution")), false);
    assert.equal(labels.some((label) => label.startsWith("policy url-stub follow")), false);
    assert.equal(privacy?.status, "fetched");
    assert.ok((privacy?.article13DisclosureSignals?.length ?? 0) > 0,
      "selected-document analysis must preserve factual disclosures even when speculative preparation is discarded");
  }, {
    discoveryMode: "fast",
    enableNanoPolicyAssist: true,
    internalBudgetMs: 1,
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run in fast static coverage mode.");
      },
      async extractTopics() {
        throw new Error("Nano topic extraction should not start after the soft policy budget.");
      },
    },
  });
});

test("policySurfaceScanner fast mode stops stalled rendered discovery at the soft budget and retains warmed policy evidence", async () => {
  let finishNavigation: (() => void) | undefined;
  const stalledBrowser = {
    async newContext() {
      return {
        async newPage() {
          return {
            async goto() {
              await new Promise<void>(resolve => { finishNavigation = resolve; });
            },
          };
        },
        async close() {},
      };
    },
  } as unknown as Browser;

  const startedAtMs = Date.now();
  await withPolicyScan("policy-footer-privacy", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.ok(Date.now() - startedAtMs < 4_000);
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) =>
        timing.label === "policy fetch group" &&
        timing.detail.includes("sequentially until one fetched document is retained")
      ),
      true,
    );
    assert.ok(result.moduleRun.timingBreakdown?.some(timing =>
      timing.label === "rendered discovery: navigation" && timing.detail.includes("still pending")));
    const terminalTimings = structuredClone(result.moduleRun.timingBreakdown);
    finishNavigation?.();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.deepEqual(result.moduleRun.timingBreakdown, terminalTimings,
      "late browser completion must not mutate terminal timing or evidence");
  }, {
    browser: stalledBrowser,
    discoveryMode: "fast",
    internalBudgetMs: 1_800,
  });
});

test("policySurfaceScanner closes a late owned browser without starting a context after discovery expires", async (t) => {
  let contexts = 0;
  let closes = 0;
  const browser = {
    async newContext() {
      contexts++;
      return { async close() {} };
    },
    async close() { closes++; },
  } as unknown as Browser;
  let finishLaunch: ((browser: Browser) => void) | undefined;
  t.mock.method(chromium, "launch", () => new Promise<Browser>(resolve => { finishLaunch = resolve; }));
  try {
    await withPolicyScan("policy-footer-privacy", async ({ result }) => {
      assert.equal(observedSurface(result.policySurfaceObservations, "privacy_policy")?.status, "fetched");
      assert.ok(finishLaunch, "The owned browser launch was in flight at the soft deadline");
      finishLaunch(browser);
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(contexts, 0, "Expired discovery cannot create a context after a late launch");
      assert.ok(closes >= 1, "The runtime still closes its late-owned browser");
    }, { discoveryMode: "fast", internalBudgetMs: 1_800 });
  } finally {
    finishLaunch?.(browser);
  }
});

test("policySurfaceScanner warms the primary page-locale policy path before weak generic guesses", async () => {
  const stalledBrowser = {
    async newContext() {
      return {
        async newPage() {
          return {
            async goto() {
              await new Promise<never>(() => undefined);
            },
          };
        },
        async close() {},
      };
    },
  } as unknown as Browser;

  await withPolicyScan("policy-no-links-pt", async ({ result, baseUrl }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.normalizedUrl, `${baseUrl}/politica-de-privacidade`);
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.equal(
      privacy?.classifierReasonCodes.includes("common_path_primary_locale_privacy"),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label === "static policy fetch warmup"),
      true,
    );
  }, {
    browser: stalledBrowser,
    discoveryMode: "fast",
    internalBudgetMs: 1_800,
  });
});

test("policySurfaceScanner honors a parent absolute deadline and returns coverage-limited evidence", async () => {
  let contextClosed = false;
  let rejectNavigation: ((reason?: unknown) => void) | undefined;
  const stalledBrowser = {
    async newContext() {
      return {
        async newPage() {
          return {
            async goto() {
              return await new Promise<never>((_resolve, reject) => {
                rejectNavigation = reject;
              });
            },
          };
        },
        async close() {
          contextClosed = true;
          rejectNavigation?.(new Error("context closed after policy deadline"));
        },
      };
    },
  } as unknown as Browser;
  const startedAtMs = Date.now();
  await withPolicyScan("policy-no-links", async ({ result }) => {
    assert.ok(["partial", "skipped_budget"].includes(result.moduleRun.status));
    assert.match(result.moduleRun.errors.join(" "), /absolute .*deadline|coverage-limited/i);
    assert.equal(contextClosed, true);
    assert.ok(Date.now() - startedAtMs < 4_000);
  }, {
    absoluteDeadlineAtMs: Date.now() + 1_800,
    browser: stalledBrowser,
    internalBudgetMs: 60_000,
  }, { expectCompleted: false });
});

test("policySurfaceScanner fast mode skips rendered discovery when static core surfaces are present", async () => {
  await withPolicyScan("policy-static-core-surfaces", async ({ result, baseUrl }) => {
    const labels = result.moduleRun.timingBreakdown?.map((timing) => timing.label) ?? [];
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const cookie = observedSurface(result.policySurfaceObservations, "cookie_policy");
    const terms = observedSurface(result.policySurfaceObservations, "terms");
    const choices = observedSurface(result.policySurfaceObservations, "your_privacy_choices");

    assert.equal(privacy?.status, "fetched");
    assert.equal(cookie?.status, "fetched");
    assert.equal(terms?.status, "fetched");
    assert.equal(choices?.status, "fetched");
    assert.equal(terms?.normalizedUrl, `${baseUrl}/terms`);
    assert.equal(labels.includes("rendered discovery"), false);
    assert.equal(labels.includes("rendered discovery skipped"), true);
    assert.equal(labels.includes("deterministic link ranking"), true);
    assert.equal(labels.includes("Nano link ranking"), false);
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run when static core surfaces are complete.");
      },
    },
  });
});

test("policySurfaceScanner fast mode keeps rendered discovery for weak static policy shells", async () => {
  await withPolicyScan("policy-static-legacy-plus-rendered-canonical", async ({ result }) => {
    const labels = result.moduleRun.timingBreakdown?.map((timing) => timing.label) ?? [];

    assert.equal(labels.includes("rendered discovery"), true);
    assert.equal(labels.includes("rendered discovery skipped"), false);
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run in fast static coverage mode.");
      },
    },
  });
});

test("policySurfaceScanner follows URL-only policy stubs to retain canonical policy text", async () => {
  await withPolicyScan("policy-url-stub-canonical", async ({ result, baseUrl }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const retainedPolicySurfaceTextRef = privacy?.artifactRefs.find((ref) =>
      ref.artifactId.startsWith("policy_surface_text_")
    );
    const labels = result.moduleRun.timingBreakdown?.map((timing) => timing.label) ?? [];

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.normalizedUrl, `${baseUrl}/policies/canonical-privacy`);
    assert.ok(privacy?.textExcerpt?.includes("personal data"));
    assert.equal(privacy?.article13DisclosureSignals.some((signal) => signal.disclosureType === "processing_purposes"), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) => signal.disclosureType === "legal_basis"), true);
    assert.ok(retainedPolicySurfaceTextRef?.path);
    const retainedPolicySurfaceText = await readFile(retainedPolicySurfaceTextRef.path, "utf8");
    assert.match(retainedPolicySurfaceText, /standard contractual clauses/i);
    assert.doesNotMatch(retainedPolicySurfaceText.trim(), /^https?:\/\//i);
    assert.equal(labels.some((label) => label.startsWith("policy url-stub follow")), true);
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run when deterministic fast discovery can follow URL-only policy stubs.");
      },
    },
  });
});

test("policySurfaceScanner classifies expected policy and control surfaces", async () => {
  const cases = [
    ["policy-cookie-link", "cookie_policy", "cookies"],
    ["policy-privacy-choices-link", "your_privacy_choices", "global_privacy_control"],
    ["policy-state-privacy-rights-link", "california_notice", "california_privacy_rights"],
    ["policy-do-not-sell-link", "do_not_sell_or_share", "do_not_sell_or_share"],
    ["policy-notice-at-collection-link", "notice_at_collection", "notice_at_collection"],
    ["policy-gpc-disclosure", "privacy_policy", "global_privacy_control"],
    ["policy-session-replay-disclosure", "privacy_policy", "session_replay_or_behavioral_analytics"],
    ["policy-ai-disclosure", "ai_disclosure", "ai_features"],
  ] as const;

  for (const [page, surfaceType, topic] of cases) {
    await withPolicyScan(page, async ({ result }) => {
      const surface = result.policySurfaceObservations.find((observation) =>
        observation.surfaceType === surfaceType &&
        observation.status === "fetched" &&
        observation.observedTopics.includes(topic),
      );
      assert.ok(surface, `${page} should observe ${surfaceType} with ${topic}: ${JSON.stringify(result.policySurfaceObservations.map(s=>({type:s.surfaceType,url:s.normalizedUrl,status:s.status,fetch:s.documentFetchState,eval:s.documentEvaluationState,topics:s.observedTopics})))}`);
    });
  }
});

test("policy lane preserves rendered control proof when static discovery found the same link", async () => {
  for (const [page, sourcePath, surfaceType, path, visibility, nameSource, label] of [
    ["policy-do-not-sell-link", "/f/policy-do-not-sell", "do_not_sell_or_share", "/do-not-sell-or-share", "visible", "text", /Do Not Sell or Share My Personal Information/],
    ["policy-hidden-do-not-sell-link", "/f/policy-hidden-do-not-sell", "do_not_sell_or_share", "/do-not-sell-or-share", "hidden", "text", /Do Not Sell or Share My Personal Information/],
    ["policy-image-do-not-sell-link", "/f/policy-image-do-not-sell", "do_not_sell_or_share", "/do-not-sell-or-share", "visible", "image_alt", /Do Not Sell or Share My Personal Information/],
    ["policy-unavailable-choice-link", "/f/policy-unavailable-choice", "your_privacy_choices", "/privacy-control/missing", "visible", "text", /Your Privacy Choices/],
    ["policy-external-choice-platform", "/f/policy-external-choice", "your_privacy_choices", "/privacy-control/onetrust/choices", "visible", "text", /Your Privacy Choices/],
    ["policy-mixed-choice-labels", "/f/policy-mixed-choice-labels", "your_privacy_choices", "/privacy-control/onetrust/choices", "visible", "text", /Your Privacy Choices/],
  ] as const) {
    await withPolicyScan(page, ({ result, baseUrl }) => {
      const observation = result.policySurfaceObservations.find((surface) =>
        surface.surfaceType === surfaceType &&
        surface.directlyLinkedFromScannedPage === true &&
        surface.url.includes(path)
      );
      assert.ok(observation, `${page} should retain the direct link`);
      assert.equal(observation.linkVisibility, visibility, page);
      assert.equal(observation.accessibleNameSource, nameSource, page);
      assert.equal(observation.linkSourcePageUrl, `${baseUrl}${sourcePath}`, page);
      assert.match(observation.linkText ?? "", label, page);
      if (page === "policy-unavailable-choice-link") {
        assert.notEqual(observation.documentEvaluationState, "usable", page);
      }
      if (page === "policy-mixed-choice-labels") {
        assert.equal(observation.selector, "#visible-choices", page);
        assert.match(observation.surroundingTextExcerpt ?? "", /Your Privacy Choices/, page);
        assert.doesNotMatch(observation.surroundingTextExcerpt ?? "", /Do Not Sell or Share/, page);
        assert.equal(result.policySurfaceObservations.some((surface) =>
          surface.surfaceType === "do_not_sell_or_share" && surface.linkVisibility === "visible" &&
          surface.url.includes(path)
        ), false, page);
      }
      assert.equal(result.moduleRun.timingBreakdown?.some((timing) => timing.label === "rendered discovery"), true, page);
    }, { discoveryMode: "fast", internalBudgetMs: 12_000 });
  }
});

test("observation-only Cookie Settings keeps rendered proof ahead of its static duplicate", () => {
  const pageUrl = "https://example.test/";
  const staticCandidate = extractCandidates(pageUrl,
    '<nav><a href="/cookie-settings">Cookie Settings</a></nav>', "Cookie Settings")
    .find(candidate => candidate.deterministicSurfaceType === "cookie_settings");
  assert.ok(staticCandidate);
  const rendered = { ...staticCandidate, candidateId: "rendered-cookie-settings", selector: "#settings",
    linkVisibility: "visible" as const, accessibleNameSource: "text" as const,
    linkSourcePageUrl: pageUrl };
  const retained = dedupeCandidates([staticCandidate, rendered]);
  assert.equal(retained.length, 1);
  assert.equal(retained[0]?.linkVisibility, "visible");
  assert.equal(retained[0]?.accessibleNameSource, "text");
  assert.equal(retained[0]?.selector, "#settings");
  const hidden = dedupeCandidates([staticCandidate, { ...rendered, linkVisibility: "hidden" as const }]);
  assert.equal(hidden.length, 1);
  assert.equal(hidden[0]?.linkVisibility, "hidden");
  assert.equal(dedupeCandidates([staticCandidate, { ...rendered, linkText: "Other settings" }]).length, 2,
    "a different same-URL control must not borrow the visible anchor's proof");
});

test("policy lane keeps a visible privacy-choice link from the middle of an overflowing DOM", async () => {
  await withPolicyScan("policy-middle-choice-link", ({ result, baseUrl }) => {
    const choice = result.policySurfaceObservations.find((surface) =>
      surface.surfaceType === "your_privacy_choices" &&
      surface.url.includes("/privacy-control/onetrust/choices") &&
      surface.linkVisibility === "visible"
    );
    assert.ok(choice);
    assert.equal(choice.selector, "#middle-choices");
    assert.equal(choice.linkSourcePageUrl, `${baseUrl}/f/policy-middle-choice-link`);
  }, { discoveryMode: "fast", internalBudgetMs: 12_000 });
});

test("policySurfaceScanner uses canonical privacy-surface classifier across supported locales", async () => {
  await withPolicyScan("policy-multilingual-surfaces", async ({ result }) => {
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    const summaryByText = new Map(diagnostics.candidateSummary.map((candidate) => [candidate.linkText, candidate]));
    const expected = [
      ["Privacy Policy", "en", "privacy_policy", "direct"],
      ["Datenschutzerklärung", "de", "privacy_policy", "direct"],
      ["Politique de confidentialité", "fr", "privacy_policy", "direct"],
      ["Política de privacidad", "es", "privacy_policy", "direct"],
      ["Informativa sulla privacy", "it", "privacy_policy", "direct"],
      ["Privacybeleid", "nl", "privacy_policy", "direct"],
      ["Polityka prywatności", "pl", "privacy_policy", "direct"],
      ["Cookiebeleid", "nl", "cookie_policy", "direct"],
      ["Polityka plików cookie", "pl", "cookie_policy", "direct"],
    ] as const;

    for (const [linkText, matchedLocale, surfaceType, matchStrength] of expected) {
      const summary = summaryByText.get(linkText);
      assert.ok(summary, `${linkText} should be retained in policy candidate diagnostics`);
      assert.equal(summary.surfaceType, surfaceType, linkText);
      assert.equal(summary.matchedLocale, matchedLocale, linkText);
      assert.equal(summary.matchStrength, matchStrength, linkText);
      assert.equal(summary.classifierProvenance, "privacy_surface_classifier.v1", linkText);
      assert.equal(summary.classifierReasonCodes.some((code) => code === `matched_${surfaceType}`), true, linkText);
    }
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run for deterministic multilingual surface coverage.");
      },
    },
  });
});

test("policySurfaceScanner keeps footer policy links from oversized publisher homepages", async () => {
  await withPolicyScan("policy-large-homepage-legal-footer", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/legal/page/politique-de-confidentialite`
    );
    const cookies = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "cookie_policy" &&
      observation.normalizedUrl === `${baseUrl}/legal/le-figaro/info-cookies-lefigaro`
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.ok(privacy);
    assert.ok(cookies);
    assert.equal(
      diagnostics.candidateSummary.some((candidate) =>
        candidate.linkText === "Confidentialité" &&
        candidate.normalizedUrl === `${baseUrl}/legal/page/politique-de-confidentialite`
      ),
      true,
    );
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not be needed for oversized footer policy links.");
      },
    },
  });
});

test("policySurfaceScanner keeps middle footer policy links from oversized publisher homepages", async () => {
  await withPolicyScan("policy-large-homepage-middle-legal-footer", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/corporate-site/datenschutz/datenschutz/artikel-datenschutz-54485502.bild.html`
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.ok(privacy);
    assert.equal(privacy.title, "Datenschutz");
    assert.equal(diagnostics.corePolicySurfaceRetained, true);
    assert.equal(
      diagnostics.candidateSummary.some((candidate) =>
        candidate.linkText === "Datenschutz" &&
        candidate.normalizedUrl === `${baseUrl}/corporate-site/datenschutz/datenschutz/artikel-datenschutz-54485502.bild.html`
      ),
      true,
    );
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not be needed for middle oversized footer policy links.");
      },
    },
  });
});

test("policySurfaceScanner does not classify unrelated footer links from neighboring privacy text", async () => {
  await withPolicyScan("policy-neighboring-footer-privacy-noise", async ({ result, baseUrl }) => {
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    const summaryByText = new Map(diagnostics.candidateSummary.map((candidate) => [candidate.linkText, candidate]));
    const contact = summaryByText.get("Contacto");
    const accessibility = summaryByText.get("Accesibilidad");
    const account = summaryByText.get("Konto");
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/politica-de-privacidad`
    );
    const cookie = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "cookie_policy" &&
      observation.normalizedUrl === `${baseUrl}/politica-de-cookies`
    );

    assert.equal(contact?.surfaceType ?? "unknown", "unknown");
    assert.equal(account?.surfaceType ?? "unknown", "unknown");
    assert.equal(accessibility?.surfaceType ?? "accessibility_statement", "accessibility_statement");
    assert.equal(privacy?.status, "fetched");
    assert.equal(cookie?.status, "fetched");
    assert.equal(
      result.policySurfaceObservations.some((observation) =>
        observation.surfaceType === "privacy_policy" &&
        /contacto|accesibilidad|auth\/v1\/sso/i.test(observation.normalizedUrl)
      ),
      false,
    );
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run for deterministic neighboring-footer regression coverage.");
      },
    },
  });
});

test("policySurfaceScanner retains canonical GDPR Transparency topic candidates across supported locales without default production credit", async () => {
  await withPolicyScan("policy-multilingual-article13-topics", async ({ result, baseUrl }) => {
    const expectedTopics = [
      "controller_contact",
      "dpo_contact",
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "data_subject_rights",
      "international_transfers",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ] as const;
    const expectedPolicies = [
      ["en", "/policies/article13-en"],
      ["de", "/policies/article13-de"],
      ["fr", "/policies/article13-fr"],
      ["es", "/policies/article13-es"],
      ["it", "/policies/article13-it"],
      ["nl", "/policies/article13-nl"],
      ["pl", "/policies/article13-pl"],
      ["pt", "/policies/article13-pt"],
    ] as const;

    for (const [locale, path] of expectedPolicies) {
      const privacy = result.policySurfaceObservations.find((observation) =>
        observation.status === "fetched" &&
        observation.surfaceType === "privacy_policy" &&
        observation.normalizedUrl === `${baseUrl}${path}`
      );
      assert.ok(privacy, `${locale} policy should be fetched`);

      for (const topic of expectedTopics) {
        const candidate = privacy.gdprTransparencyTopicCandidates.find((item) => item.topic === topic);
        assert.ok(
          candidate,
          `${locale} should retain diagnostic ${topic}; got ${privacy.gdprTransparencyTopicCandidates.map((item) => item.topic).join(", ")}`,
        );
        assert.equal(candidate.status, "diagnostic_only", `${locale} ${topic}`);
        assert.equal(candidate.productionCredit, false, `${locale} ${topic}`);
        assert.equal(candidate.classifierProvenance, "gdpr_transparency_topic_classifier.v1", `${locale} ${topic}`);
        assert.equal(candidate.matchedLocale, locale, `${locale} ${topic}`);
        assert.ok(candidate.matchedTerm, `${locale} ${topic} should retain matched term`);
        assert.ok(candidate.matchStrength === "direct" || candidate.matchStrength === "equivalent", `${locale} ${topic}`);
        assert.equal(candidate.classifierReasonCodes?.includes(`matched_${topic}`), true, `${locale} ${topic}`);
        assert.ok(candidate.evidenceText.length <= 640, `${locale} ${topic} evidence should be bounded`);
      }

      assert.equal(
        privacy.article13DisclosureSignals.some((signal) => signal.classifierProvenance === "gdpr_transparency_topic_classifier.v1"),
        false,
        `${locale} classifier candidates must not be promoted to Article 13 signals by default`,
      );

      if (locale !== "en") {
        const productionArticle13Topics = expectedTopics.map((topic) =>
          topic === "automated_decision_making_or_profiling" ? "profiling_or_automated_decision_making" : topic
        );
        assert.deepEqual(privacy.article13DisclosureSignals, [], `${locale} classifier-only matches should not create Article 13 signals`);
        assert.equal(
          privacy.observedTopics.some((topic) => productionArticle13Topics.includes(topic)),
          false,
          `${locale} classifier-only matches should not create Article 13 observed topics`,
        );
      } else {
        assert.equal(
          privacy.article13DisclosureSignals.some((signal) => signal.disclosureType === "legal_basis"),
          true,
          "English legacy Article 13 extraction should still run",
        );
      }
    }
  }, { internalBudgetMs: 15_000 });
});

test("policySurfaceScanner derives diagnostic GDPR Transparency candidates from retained French policy sections", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "2. QUI EST LE RESPONSABLE DES TRAITEMENTS MENTIONNÉS DANS LE PRÉSENT DOCUMENT ?",
      textExcerpt: "Le responsable du traitement est la Société éditrice du Monde. La déléguée à la protection des données du Groupe Le Monde est indiquée dans cette politique de confidentialité."
    },
    {
      heading: "5. PENDANT COMBIEN DE TEMPS CONSERVONS-NOUS VOS DONNÉES ?",
      textExcerpt: "La durée de conservation des données personnelles est conforme aux dispositions légales et proportionnelle aux finalités pour lesquelles elles ont été enregistrées."
    },
    {
      heading: "7. VOS DONNÉES SONT-ELLES TRANSFÉRÉES EN DEHORS DE L’UNION EUROPÉENNE ?",
      textExcerpt: "Certains traitements impliquent des transferts internationaux de données personnelles vers des sous-traitants situés dans d’autres pays. En cas de transfert, le traitement est encadré par les clauses contractuelles types."
    }
  ]);

  assert.equal(
    candidates.some((candidate) => candidate.topic === "controller_contact"),
    true
  );
  assert.equal(
    candidates.some((candidate) => candidate.topic === "data_retention"),
    true
  );
  assert.equal(
    candidates.some((candidate) => candidate.topic === "international_transfers"),
    true
  );
  assert.equal(
    candidates.every((candidate) =>
      candidate.status === "diagnostic_only" &&
      candidate.productionCredit === false &&
      candidate.classifierProvenance === "gdpr_transparency_topic_classifier.v1"
    ),
    true
  );
});

test("policySurfaceScanner retains German clinic natural-clause candidates at the observation boundary", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Erhebung und Verarbeitung von Daten",
      textExcerpt: "Wir verarbeiten jene Daten, die Sie uns als Kunde zur Durchführung vorvertraglicher Maßnahmen und bei Abschluss des Vertrages zur Verfügung stellen. Die Datenverarbeitung erfolgt zu folgenden Zwecken: Die von Ihnen angegebenen Daten werden verarbeitet, um vorvertragliche Maßnahmen durchzuführen und Verträge abzuwickeln.",
    },
    {
      heading: "Plugins eines sozialen Netzwerks",
      textExcerpt: "Der Anbieter des sozialen Netzwerks hat seinen Sitz in Palo Alto, CA 94304, USA. Über das Plugin wird eine direkte Verbindung zwischen Ihrem Browser und dem Server des sozialen Netzwerks hergestellt. Das soziale Netzwerk erhält dadurch die Information, dass Sie mit Ihrer IP-Adresse unsere Seite besucht haben.",
    },
    {
      heading: "Speicherdauer und Ihre Rechte",
      textExcerpt: "Wir speichern Ihre personenbezogenen Daten solange dies erforderlich ist und gesetzliche Aufbewahrungsfristen bestehen. Sie können sich bei einer Datenschutzaufsichtsbehörde beschweren, wenn Sie die Verarbeitung für rechtswidrig halten.",
    },
    {
      heading: "Automatisierte Entscheidungen",
      textExcerpt: "Eine automatisierte Entscheidungsfindung einschließlich Profiling findet nicht statt.",
    },
  ]);
  const topics = new Set(candidates.map((candidate) => candidate.topic));

  assert.deepEqual(
    topics,
    new Set([
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "international_transfers",
      "data_retention",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
  );
  assert.equal(candidates.every((candidate) =>
    candidate.status === "diagnostic_only" &&
    candidate.productionCredit === false &&
    candidate.classifierReasonCodes.includes("variant_semantic_clause")
  ), true);
});

test("policySurfaceScanner retains calibrated Romanian natural clauses at the observation boundary", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Politică de confidențialitate",
      textExcerpt: "Datele cu caracter personal sunt utilizate pentru a gestiona contul. Prelucrarea se bazează pe consimțământ și pe o obligație legală. Datele personale sunt transmise unei persoane împuternicite.",
    },
    {
      heading: "Păstrare și drepturi",
      textExcerpt: "Păstrăm datele personale atât timp cât este necesar. Puteți depune o plângere la autoritatea de supraveghere. Nu folosim un proces decizional automatizat sau profilare.",
    },
  ]);
  const topics = new Set(candidates.map((candidate) => candidate.topic));

  assert.deepEqual(
    topics,
    new Set([
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
  );
  assert.equal(candidates.every((candidate) =>
    candidate.status === "diagnostic_only" &&
    candidate.productionCredit === false &&
    candidate.classifierReasonCodes.includes("variant_semantic_clause")
  ), true);
});

test("policySurfaceScanner retains calibrated Finnish natural clauses at the observation boundary", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Tietosuojakäytäntö",
      textExcerpt: "Henkilötietoja käytetään tilin hallintaan. Käsittely perustuu suostumukseen ja lakisääteiseen velvoitteeseen. Henkilötietoja luovutetaan palveluntarjoajille.",
    },
    {
      heading: "Säilytys ja valitusoikeus",
      textExcerpt: "Säilytämme henkilötietoja niin kauan kuin tarpeen. Voit tehdä valituksen tietosuojaviranomaiselle. Emme käytä automatisoitua päätöksentekoa tai profilointia.",
    },
  ]);
  const topics = new Set(candidates.map((candidate) => candidate.topic));

  assert.deepEqual(
    topics,
    new Set([
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "supervisory_authority",
      "automated_decision_making_or_profiling",
    ]),
  );
  assert.equal(candidates.every((candidate) =>
    candidate.status === "diagnostic_only" &&
    candidate.productionCredit === false &&
    candidate.classifierReasonCodes.includes("variant_semantic_clause")
  ), true);
});

test("GDPR Transparency candidate merge retains the strongest evidence for each topic", () => {
  const candidate = (
    matchStrength: "weak" | "contextual" | "equivalent" | "direct",
    confidence: number,
    evidenceText: string,
  ) => ({
    topic: "international_transfers" as const,
    status: "diagnostic_only" as const,
    evidenceText,
    confidence,
    classifierProvenance: "gdpr_transparency_topic_classifier.v1" as const,
    matchedLocale: "en" as const,
    matchedTerm: matchStrength === "direct" ? "international data transfers" : "transfers",
    matchStrength,
    classifierReasonCodes: [
      "matched_international_transfers",
      `match_strength_${matchStrength}`,
    ],
    productionCredit: false as const,
  });
  const weakFullTextCandidate = candidate(
    "weak",
    0.55,
    "The introductory policy text refers generally to transfers.",
  );
  const directRetainedSectionCandidate = candidate(
    "direct",
    0.9,
    "We transfer personal data outside the European Economic Area using the European Commission's standard contractual clauses as safeguards.",
  );

  const selected = mergeGdprTransparencyTopicCandidates(
    [weakFullTextCandidate],
    [directRetainedSectionCandidate],
  );

  assert.equal(selected.length, 1);
  assert.equal(selected[0], directRetainedSectionCandidate);
});

test("GDPR Transparency candidate merge does not replace usable evidence with a stronger label lacking row-specific evidence", () => {
  const usableCandidate = {
    topic: "international_transfers" as const,
    status: "diagnostic_only" as const,
    evidenceText:
      "We transfer personal data outside the European Economic Area using the European Commission's standard contractual clauses as safeguards.",
    confidence: 0.78,
    classifierProvenance: "gdpr_transparency_topic_classifier.v1" as const,
    matchedLocale: "en" as const,
    matchedTerm: "standard contractual clauses",
    matchStrength: "equivalent" as const,
    classifierReasonCodes: [
      "matched_international_transfers",
      "match_strength_equivalent",
    ],
    productionCredit: false as const,
  };
  const insufficientDirectCandidate = {
    ...usableCandidate,
    evidenceText: "International data transfers are described in this retained section.",
    confidence: 0.9,
    matchedTerm: "international data transfers",
    matchStrength: "direct" as const,
    classifierReasonCodes: [
      "matched_international_transfers",
      "match_strength_direct",
    ],
  };

  const selected = mergeGdprTransparencyTopicCandidates(
    [usableCandidate],
    [insufficientDirectCandidate],
  );

  assert.equal(selected.length, 1);
  assert.equal(selected[0], usableCandidate);
});

test("compact English policy sections retain purpose and service-provider GDPR Transparency candidates", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Hosting records",
      textExcerpt:
        "Our hosting and content-delivery providers may process ordinary request information such as IP address, requested URL, timestamp, browser information, and security diagnostics to deliver and protect the site."
    },
    {
      heading: "Analytics and session diagnostics",
      textExcerpt:
        "These services may collect information about page visits, device and browser characteristics, interactions, and approximate location. We use this information to understand site usage, verify changes, and diagnose usability issues."
    }
  ]);
  const topics = new Set(candidates.map((candidate) => candidate.topic));

  assert.equal(topics.has("processing_purposes"), true);
  assert.equal(topics.has("recipients_or_vendor_categories"), true);
  assert.equal(candidates.every((candidate) => candidate.productionCredit === false), true);
});

test("retained CertScore policy sections keep a generic privacy contact separate from DPO evidence", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Controller and contact",
      textExcerpt: "CertScore.ai is the controller for personal data described in this Privacy Policy. Contact privacy@certscore.ai with privacy questions."
    },
    {
      heading: "Purposes of processing personal data and legal bases",
      textExcerpt: "CertScore.ai processes personal data to administer accounts, authenticate users, deliver requested scans and reports, provide support, secure the service, and prevent fraud. The legal basis for processing personal data includes performance of a contract, legitimate interests, consent for optional analytics, and legal obligations."
    },
    {
      heading: "Recipients of personal data",
      textExcerpt: "Recipients of personal data may include cloud hosting, database, email delivery, payment processing, customer-support, security, and analytics service providers that receive or process information on our behalf."
    },
    {
      heading: "Data retention",
      textExcerpt: "We retain personal data only for as long as necessary for the purposes described in this policy. Retention criteria include account status, configured retention settings, service-delivery needs, and legal or security requirements."
    },
    {
      heading: "Your privacy rights",
      textExcerpt: "You may request access, correction, deletion, restriction, portability, or objection in relation to your personal data."
    },
    {
      heading: "International transfers of personal data",
      textExcerpt: "International transfers of personal data may occur when service providers process information in the United States or another country."
    },
    {
      heading: "Supervisory authority complaints",
      textExcerpt: "Where the GDPR applies, you have the right to lodge a complaint with a supervisory authority."
    },
    {
      heading: "Automated decision-making and profiling",
      textExcerpt: "CertScore.ai does not use personal data for profiling or make decisions based solely on automated processing that produce legal or similarly significant effects for individuals."
    },
    {
      heading: "Privacy contact point",
      textExcerpt: "Privacy contact point: contact privacy@certscore.ai for privacy questions and data-subject requests."
    }
  ]);
  const topics = new Set(candidates.map((candidate) => candidate.topic));

  assert.deepEqual(topics, new Set([
    "automated_decision_making_or_profiling",
    "controller_contact",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "legal_basis",
    "processing_purposes",
    "recipients_or_vendor_categories",
    "supervisory_authority",
  ]));
  assert.equal(topics.has("dpo_contact"), false);
  assert.equal(candidates.every((candidate) =>
    candidate.status === "diagnostic_only" && candidate.productionCredit === false
  ), true);
});

test("retained sections preserve explicit profiling and multilingual transfer disclosures", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Automated decision-making and profiling",
      textExcerpt: "This service does not use solely automated decision-making or profiling that produces legal effects or similarly significant effects for an individual.",
    },
    {
      heading: "Przekazywanie danych osobowych poza EOG",
      textExcerpt: "Przekazywanie danych osobowych poza EOG odbywa się przy zastosowaniu standardowych klauzul umownych wydanych przez Komisję Europejską.",
    },
  ]);
  const byTopic = new Map(candidates.map((candidate) => [candidate.topic, candidate]));

  assert.match(
    byTopic.get("automated_decision_making_or_profiling")?.evidenceText ?? "",
    /does not use solely automated decision-making/i,
  );
  assert.match(
    byTopic.get("international_transfers")?.evidenceText ?? "",
    /przekazywanie danych osobowych poza eog/i,
  );
  assert.equal(candidates.every((candidate) => candidate.productionCredit === false), true);
});

test("compact generic privacy contact sections do not create controller or DPO candidates", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "Privacy Policy",
      textExcerpt:
        "Contact. If you email us, we receive the information you choose to include and use it to respond to your message. You can contact us at ergoveritas1@gmail.com."
    }
  ]);
  const byTopic = new Map(candidates.map((candidate) => [candidate.topic, candidate]));

  assert.equal(byTopic.has("controller_contact"), false);
  assert.equal(byTopic.has("dpo_contact"), false);
});

test("section-aware candidates retain substantive body evidence without promoting generic headings", () => {
  const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([
    {
      heading: "How long we retain your data",
      textExcerpt: "Call recordings are kept for two months, while account records are retained until account closure for dispute resolution.",
    },
    {
      heading: "Sharing and recipients",
      textExcerpt: "Payment processors, hosting providers, analytics partners, and professional advisers support delivery of the service.",
    },
    {
      heading: "Sharing",
      textExcerpt: "Information may be shared with undefined third parties when circumstances require it.",
    },
  ]);
  const byTopic = new Map(candidates.map((candidate) => [candidate.topic, candidate]));

  assert.match(byTopic.get("data_retention")?.evidenceText ?? "", /Call recordings are kept for two months/i);
  assert.match(byTopic.get("recipients_or_vendor_categories")?.evidenceText ?? "", /Payment processors/i);
  assert.doesNotMatch(byTopic.get("recipients_or_vendor_categories")?.evidenceText ?? "", /undefined third parties/i);
});

test("policy section extraction preserves structured table rows for canonical multilingual Article 13 evidence", () => {
  const sourceUrl = "https://example.test/informativa-privacy-generale";
  const html = `
    <main>
      <h1>Privacy Policy Generale</h1>
      <table>
        <tr>
          <th>Finalità del trattamento</th>
          <th>Base giuridica</th>
          <th>Destinatari e responsabili del trattamento</th>
          <th>Periodo di conservazione</th>
          <th>Diritti degli interessati</th>
          <th>Trasferimenti extra UE</th>
        </tr>
        <tr>
          <td>Gestione del rapporto contrattuale e delle richieste degli utenti</td>
          <td>Articolo 6, paragrafo 1, lettere a, b e f del GDPR</td>
          <td>Dipendenti, società affiliate, fornitori informatici e responsabili ex articolo 28</td>
          <td>Due anni, sei mesi o dieci anni secondo la finalità</td>
          <td>Accesso, rettifica, cancellazione, limitazione, portabilità e opposizione</td>
          <td>Paesi extra UE con le garanzie degli articoli 44 e seguenti</td>
        </tr>
      </table>
    </main>`;
  const sections = extractPolicySections({ html, sourceUrl, visibleText: "Privacy Policy Generale" });
  const tableRow = sections.find((section) => /Base giuridica: Articolo 6/i.test(section.textExcerpt));
  assert.ok(tableRow);
  assert.match(tableRow.textExcerpt, /Periodo di conservazione: Due anni/i);
  assert.match(tableRow.textExcerpt, /Trasferimenti extra UE: Paesi extra UE/i);

  const evidence = gdprTransparencyTopicCandidatesFromRetainedPolicySections(sections);
  assert.deepEqual(
    new Set(evidence.map((row) => row.topic)),
    new Set([
      "processing_purposes",
      "legal_basis",
      "recipients_or_vendor_categories",
      "data_retention",
      "data_subject_rights",
      "international_transfers"
    ])
  );
  assert.equal(evidence.every((row) => row.status === "diagnostic_only" && row.productionCredit === false), true);
});

test("policy section graph binds nested English headings and retains source hashes", () => {
  const sourceUrl = "https://example.test/privacy";
  const visibleText = [
    "Privacy policy.",
    "Lawful basis for processing personal data. We process personal data under Article 6 where consent, a contract, a legal obligation, or legitimate interests apply.",
    "Examples. Contract is used to provide an account and consent is used for optional communications.",
    "Recipients of personal data. We share personal data with hosting and support service providers that process it for us.",
  ].join(" ");
  const html = `
    <main>
      <h1>Privacy policy</h1>
      <h2>Lawful basis for processing personal data</h2>
      <p>We process personal data under Article 6 where consent, a contract, a legal obligation, or legitimate interests apply.</p>
      <h3>Examples</h3>
      <p>Contract is used to provide an account and consent is used for optional communications.</p>
      <h2>Recipients of personal data</h2>
      <p>We share personal data with hosting and support service providers that process it for us.</p>
    </main>`;
  const sections = extractPolicySections({ html, sourceUrl, visibleText });
  const legalBasis = sections.find((section) =>
    section.heading === "Lawful basis for processing personal data"
  );

  assert.equal(legalBasis?.extractionMethod, "html_heading_hierarchy");
  assert.equal(legalBasis?.sourceOffsetBasis, "sanitized_html");
  assert.match(legalBasis?.textExcerpt ?? "", /Examples/);
  assert.doesNotMatch(legalBasis?.textExcerpt ?? "", /Recipients of personal data/);
  assert.match(legalBasis?.documentTextSha256 ?? "", /^[a-f0-9]{64}$/);
  assert.match(legalBasis?.evidenceTextSha256 ?? "", /^[a-f0-9]{64}$/);

  const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);
  const legalBasisEvidence = evidence.find((row) => row.coverageArea === "legal_basis");
  assert.equal(legalBasisEvidence?.signalObserved, "observed");
  assert.equal(legalBasisEvidence?.sectionExtractionMethod, "html_heading_hierarchy");
  assert.equal(legalBasisEvidence?.sourceOffsetBasis, "sanitized_html");
  assert.equal(legalBasisEvidence?.sourceDocumentTextSha256, legalBasis?.documentTextSha256);
  assert.match(legalBasisEvidence?.evidenceTextSha256 ?? "", /^[a-f0-9]{64}$/);
});

test("policy section extraction preserves heading bodies, lists, and topic tables while excluding navigation", () => {
  const sourceUrl = "https://example.test/privacy";
  const html = `
    <nav><a href="#basis">Legal basis</a><a href="#retention">Retention</a><a href="#recipients">Recipients</a></nav>
    <main>
      <h2 id="basis">Purposes and legal bases</h2>
      <p>We process personal data to provide accounts and prevent fraud.</p>
      <ul><li>Contract for account delivery</li><li>Legitimate interests for service security</li></ul>
      <h2 id="retention">Retention</h2>
      <p>Account data is retained for two years after account closure.</p>
      <table>
        <tr><th>Purpose</th><th>Legal basis</th><th>Recipient</th><th>Retention</th></tr>
        <tr><td>Payment processing</td><td>Performance of a contract</td><td>Stripe payment processor</td><td>Seven years</td></tr>
      </table>
    </main>`;
  const visibleText = "Legal basis Retention Recipients Purposes and legal bases We process personal data to provide accounts and prevent fraud. Contract for account delivery Legitimate interests for service security Retention Account data is retained for two years after account closure. Purpose Legal basis Recipient Retention Payment processing Performance of a contract Stripe payment processor Seven years";
  const sections = extractPolicySections({ html, sourceUrl, visibleText });

  const legalBasis = sections.find((section) => section.heading === "Purposes and legal bases");
  assert.match(legalBasis?.textExcerpt ?? "", /Contract for account delivery/);
  assert.match(legalBasis?.textExcerpt ?? "", /Legitimate interests for service security/);
  assert.doesNotMatch(legalBasis?.textExcerpt ?? "", /^Legal basis Retention Recipients/);
  const tableRow = sections.find((section) => section.extractionMethod === "html_table_row");
  assert.match(tableRow?.textExcerpt ?? "", /Purpose: Payment processing/);
  assert.match(tableRow?.textExcerpt ?? "", /Legal basis: Performance of a contract/);
  assert.match(tableRow?.textExcerpt ?? "", /Recipient: Stripe payment processor/);
  assert.match(tableRow?.textExcerpt ?? "", /Retention: Seven years/);
});

test("policy section graph uses the same typed extraction path for English and French definition and labeled sections", () => {
  const cases = [
    {
      locale: "en",
      sourceUrl: "https://example.test/en/privacy",
      html: `
        <main>
          <p><strong>Legal basis for processing personal data</strong> We process personal data under Article 6 on the basis of consent, contract, legal obligation, public task, or legitimate interests.</p>
          <dl>
            <dt>Right to lodge a complaint with a supervisory authority</dt>
            <dd>You may lodge a complaint about our processing of personal data with the competent data protection authority in your country.</dd>
          </dl>
        </main>`,
      visibleText: "Privacy policy. Legal basis for processing personal data. We process personal data under Article 6. Right to lodge a complaint with a supervisory authority. You may lodge a complaint with the competent data protection authority.",
    },
    {
      locale: "fr",
      sourceUrl: "https://example.test/fr/confidentialite",
      html: `
        <main>
          <p><strong>Base juridique du traitement des données personnelles</strong> Le traitement des données personnelles repose sur l'article 6 du RGPD, notamment le consentement, le contrat, une obligation légale ou une mission d'intérêt public.</p>
          <dl>
            <dt>Droit d'introduire une réclamation auprès d'une autorité de contrôle</dt>
            <dd>Vous pouvez introduire une réclamation concernant le traitement de vos données personnelles auprès de la Commission Nationale de l'Informatique et des Libertés.</dd>
          </dl>
        </main>`,
      visibleText: "Politique de confidentialité. Base juridique du traitement des données personnelles. Le traitement repose sur l'article 6 du RGPD. Droit d'introduire une réclamation auprès d'une autorité de contrôle. Vous pouvez introduire une réclamation auprès de la CNIL.",
    },
  ] as const;

  for (const entry of cases) {
    const sections = extractPolicySections(entry);
    assert.equal(
      sections.some((section) => section.extractionMethod === "html_labeled_block"),
      true,
      `${entry.locale}:labeled`,
    );
    assert.equal(
      sections.some((section) => section.extractionMethod === "html_definition_pair"),
      true,
      `${entry.locale}:definition`,
    );
    const evidence = retainedArticle13SectionEvidenceFromSections(sections, entry.sourceUrl);
    assert.equal(evidence.find((row) => row.coverageArea === "legal_basis")?.signalObserved, "observed", entry.locale);
    assert.equal(evidence.find((row) => row.coverageArea === "supervisory_authority")?.signalObserved, "observed", entry.locale);
  }
});

test("a named ICO complaint right survives section evidence extraction", () => {
  const sourceUrl = "https://example.test/privacy";
  const sentence = "You can also complain to the Information Commissioner’s Office about our handling of your personal data.";
  const sections = extractPolicySections({
    locale: "en", sourceUrl,
    html: `<main><h2>Your rights</h2><p>${sentence}</p></main>`,
    visibleText: `Privacy policy. Your rights. ${sentence}`,
  });
  const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);
  assert.equal(evidence.find((row) => row.coverageArea === "supervisory_authority")?.signalObserved, "observed");
});

test("policy section graph prefers a substantive repeated flat-text section over an earlier contents label", () => {
  const phrase = "Base juridique du traitement des données personnelles";
  const visibleText = [
    `Politique de confidentialité. Sommaire | ${phrase} | Destinataires | Conservation | Droits`,
    "Élément de navigation ".repeat(80),
    `${phrase}. Le traitement repose sur l'article 6 du RGPD, notamment le consentement, le contrat, une obligation légale et une mission d'intérêt public.`,
  ].join(" ");
  const sections = extractPolicySections({
    html: "",
    sourceUrl: "https://example.test/fr/confidentialite",
    visibleText,
  });
  const topicWindow = sections.find((section) =>
    section.extractionMethod === "canonical_topic_window" &&
    section.heading.toLocaleLowerCase().includes("base juridique")
  );

  assert.match(topicWindow?.textExcerpt ?? "", /article 6 du RGPD/);
});

test("policy section extraction retains canonical topic windows from a long headingless policy body", () => {
  const sourceUrl = "https://media.example/privacy";
  const visibleText = [
    "Privacy Policy. This policy describes how Media Example handles personal information when you use our services.",
    "Background information about our products and accounts. ".repeat(30),
    "How we use your personal information. We use your personal information to operate, provide, develop, and improve the products and services offered to customers.",
    "We share personal information with service providers, affiliates, analytics providers, and advertising partners that support the services.",
    "Personal information may be transferred to and processed in the United States or other countries using Standard Contractual Clauses and other appropriate safeguards.",
    "You may exercise rights to access, correct, delete, restrict, object to processing, and receive a portable copy of your personal information.",
  ].join(" ");
  const sections = extractPolicySections({
    html: `<main>${visibleText}</main>`,
    sourceUrl,
    visibleText,
  });
  const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);
  const row = (coverageArea: string) => evidence.find((candidate) =>
    candidate.coverageArea === coverageArea
  );

  assert.equal(row("processing_purposes")?.signalObserved, "observed");
  assert.equal(row("recipients_or_vendor_categories")?.signalObserved, "observed");
  assert.equal(row("international_transfers")?.signalObserved, "observed");
  assert.equal(row("data_subject_rights")?.signalObserved, "observed");
  assert.equal(
    sections.some((section) =>
      section.heading !== "Policy body" && section.extractionState === "complete"
    ),
    true,
  );
  assert.equal(
    sections.filter((section) => section.heading.startsWith("Policy body section ")).length >= 2,
    true,
  );
});

test("German retained policy prose becomes strong topic-specific Article 13 observations", () => {
  const sourceUrl = "https://www.pferdeklinik.example/datenschutz";
  const visibleText = [
    "Datenschutzerklärung. Verantwortlicher: Pferdeklinik Beispiel GmbH, Musterstraße 1, 12345 Musterstadt, E-Mail datenschutz@example.de.",
    "Datenschutzbeauftragter. Unser Datenschutzbeauftragter ist unter datenschutzbeauftragter@example.de erreichbar.",
    "Zwecke der Verarbeitung. Wir verarbeiten personenbezogene Daten zur Bereitstellung der Website, zur Bearbeitung von Anfragen und zur Erfüllung vertraglicher Pflichten.",
    "Maßgebliche Rechtsgrundlagen. Die Verarbeitung erfolgt auf Grundlage einer Einwilligung, zur Vertragserfüllung, zur Erfüllung rechtlicher Verpflichtungen oder aufgrund berechtigter Interessen.",
    "Offenlegung und Übermittlung von Daten. Daten können gegenüber Auftragsverarbeitern oder Dritten offengelegt oder an sie übermittelt werden.",
    "Löschung von Daten. Die von uns verarbeiteten und gespeicherten Daten werden gelöscht, sobald der Zweck ihrer Verarbeitung entfällt und keine gesetzlichen Aufbewahrungspflichten entgegenstehen.",
    "Rechte der betroffenen Personen. Betroffene Personen haben insbesondere das Recht auf Auskunft über diese Daten, Berichtigung, Löschung, Einschränkung der Verarbeitung, Widerspruch und Datenübertragbarkeit.",
    "Übermittlungen in Drittländer erfolgen nur unter den besonderen Voraussetzungen der Art. 44 ff. DSGVO und mit geeigneten Garantien.",
    "Betroffene Personen haben außerdem das Recht auf Beschwerde bei einer Aufsichtsbehörde.",
  ].join(" ");
  const sections = extractPolicySections({
    html: `<main>${visibleText}</main>`,
    sourceUrl,
    visibleText,
  });
  const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);

  assert.equal(sections.some((section) => section.quality === "strong"), true);
  for (const topic of [
    "controller_contact",
    "dpo_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "supervisory_authority",
  ] as const) {
    const row = evidence.find((candidate) => candidate.coverageArea === topic);
    assert.equal(row?.signalObserved, "observed", `${topic}: ${JSON.stringify(row)}`);
    assert.equal(row?.selectedEvidenceStrength, "strong", topic);
  }
});

test("natural German deletion, recipient, and complaint clauses become retained canonical observations", () => {
  const sourceUrl = "https://www.tierklinik.example/datenschutz";
  const visibleText = [
    "Datenschutzerklärung.",
    "Die Löschung Ihrer Daten erfolgt, wenn Ihre Daten zur Erfüllung des mit der Speicherung verfolgten Zweckes nicht mehr erforderlich sind.",
    "Eine Löschung der Daten kann nicht erfolgen, wenn uns rechtliche Bestimmungen zur Aufbewahrung oder Speicherung verpflichten.",
    "Die Tierklinik wird Ihre personenbezogenen Daten nur unter den beschriebenen Voraussetzungen an Dritte weitergeben.",
    "Sie können sich mit einer Beschwerde auch an die Aufsichtsbehörde wenden.",
  ].join(" ");
  const sections = extractPolicySections({
    html: `<main>${visibleText}</main>`,
    sourceUrl,
    visibleText,
  });
  const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);

  for (const topic of [
    "data_retention",
    "recipients_or_vendor_categories",
    "supervisory_authority",
  ] as const) {
    const row = evidence.find((candidate) => candidate.coverageArea === topic);
    assert.equal(row?.signalObserved, "observed", `${topic}: ${JSON.stringify(row)}`);
    assert.equal(row?.selectedEvidenceStrength, "strong", topic);
    assert.match(row?.evidenceTextSha256 ?? "", /^[a-f0-9]{64}$/, topic);
    assert.match(row?.sourceDocumentTextSha256 ?? "", /^[a-f0-9]{64}$/, topic);
  }
});

test("cookie disclosure extraction retains Oxfam-style named-cookie tables", () => {
  const sourceUrl = "https://www.oxfam.org/en/cookies";
  const html = `
    <main>
      <h1>Cookies</h1>
      <h2>Essential cookies</h2>
      <table>
        <tr><th>Cookie name</th><th>Provider</th><th>Expiry</th><th>Purpose</th></tr>
        <tr><td>__stripe_mid</td><td>Stripe</td><td>1 year</td><td>Necessary for credit card transactions.</td></tr>
        <tr><td>__stripe_sid</td><td>Stripe</td><td>1 year</td><td>Necessary for credit card transactions.</td></tr>
        <tr><td>_ga</td><td>google.com</td><td>2 years</td><td>Registers a unique analytics identifier.</td></tr>
        <tr><td>_gid</td><td>google.com</td><td>1 day</td><td>Registers a unique analytics identifier.</td></tr>
        <tr><td>_gat</td><td>google.com</td><td>1 day</td><td>Throttles the analytics request rate.</td></tr>
        <tr><td>fundraiseup_cid</td><td>Fundraise Up</td><td>10 years</td><td>Persistent anti-fraud and analytics identifier.</td></tr>
        <tr><td>fundraiseup_session</td><td>Fundraise Up</td><td>Session</td><td>Temporary session identifier.</td></tr>
        <tr><td>CookieConsent</td><td>Oxfam.org</td><td>1 year</td><td>Stores the user's consent state.</td></tr>
      </table>
      <h2>Non-essential cookies</h2>
      <table>
        <tr><th>Cookie name</th><th>Provider</th><th>Expiry</th><th>Purpose</th></tr>
        <tr><td>VISITOR_INFO1_LIVE</td><td>youtube.com</td><td>179 days</td><td>Estimates bandwidth for embedded videos.</td></tr>
      </table>
    </main>`;
  const retainedPolicySections = extractPolicySections({
    html,
    sourceUrl,
    visibleText: "Cookies Essential cookies Non-essential cookies",
  });
  const disclosures = extractPolicyCookieDisclosures({
    html,
    retainedPolicySections,
    sourceUrl,
  });

  assert.deepEqual(
    disclosures.map((row) => row.cookieName),
    [
      "__stripe_mid",
      "__stripe_sid",
      "_ga",
      "_gid",
      "_gat",
      "fundraiseup_cid",
      "fundraiseup_session",
      "CookieConsent",
      "VISITOR_INFO1_LIVE",
    ],
  );
  assert.equal(disclosures.find((row) => row.cookieName === "_ga")?.category, "essential");
  assert.equal(
    disclosures.find((row) => row.cookieName === "VISITOR_INFO1_LIVE")?.category,
    "non_essential",
  );
  assert.equal(
    disclosures.every((row) =>
      row.parserProvenance === "policy_cookie_table_dom.v1" &&
      row.sourceUrl === sourceUrl &&
      row.evidenceRef.startsWith("policy_cookie_")
    ),
    true,
  );
});

test("cookie disclosure extraction rejects generic non-cookie tables", () => {
  const html = `
    <table>
      <tr><th>Name</th><th>Provider</th><th>Description</th></tr>
      <tr><td>Donation service</td><td>Example</td><td>Processes donations.</td></tr>
    </table>`;
  assert.deepEqual(
    extractPolicyCookieDisclosures({
      html,
      retainedPolicySections: [],
      sourceUrl: "https://example.test/services",
    }),
    [],
  );
});

test("policySurfaceScanner derives typed GDPR Transparency observations for the calibrated non-English corpus", () => {
  const policies = [
    ["de", "Der Verantwortlicher für die Datenverarbeitung nennt den Kontakt zum Datenschutz und den Kontakt zum Datenschutzbeauftragten. Wir erklären die Zwecke der Verarbeitung personenbezogener Daten, die Rechtsgrundlage für die Verarbeitung personenbezogener Daten, Kategorien von Empfängern personenbezogener Daten, die Speicherdauer personenbezogener Daten, das Recht auf Auskunft über personenbezogene Daten, die Übermittlung personenbezogener Daten in ein Drittland, das Recht auf Beschwerde bei einer Aufsichtsbehörde und automatisierte Entscheidungsfindung mit personenbezogenen Daten."],
    ["fr", "Le responsable du traitement indique le contact protection des données et le délégué à la protection des données. Nous expliquons les finalités du traitement des données personnelles, la base juridique du traitement des données personnelles, les catégories de destinataires des données personnelles, la durée de conservation des données personnelles, le droit d'accès aux données personnelles, les transferts internationaux de données personnelles, le droit d'introduire une réclamation auprès d'une autorité de contrôle et la décision automatisée utilisant des données personnelles."],
    ["es", "El responsable del tratamiento indica el contacto de protección de datos y el delegado de protección de datos. Explicamos las finalidades del tratamiento de datos personales, la base jurídica del tratamiento de datos personales, las categorías de destinatarios de datos personales, el plazo de conservación de datos personales, el derecho de acceso a datos personales, las transferencias internacionales de datos personales, el derecho a presentar una reclamación ante una autoridad de control y decisiones automatizadas con datos personales."],
    ["it", "Il titolare del trattamento indica il contatto protezione dati e il responsabile della protezione dei dati. Spieghiamo le finalità del trattamento dei dati personali, la base giuridica del trattamento dei dati personali, le categorie di destinatari dei dati personali, il periodo di conservazione dei dati personali, il diritto di accesso ai dati personali, i trasferimenti internazionali di dati personali, il diritto di proporre reclamo all'autorità di controllo e decisioni automatizzate con dati personali."],
    ["nl", "De verwerkingsverantwoordelijke noemt het contact gegevensbescherming en de functionaris voor gegevensbescherming. Wij beschrijven de doeleinden van de verwerking van persoonsgegevens, de rechtsgrondslag voor de verwerking van persoonsgegevens, categorieën van ontvangers van persoonsgegevens, de bewaartermijn van persoonsgegevens, het recht op inzage in persoonsgegevens, internationale doorgiften van persoonsgegevens, het recht om klacht in te dienen bij een toezichthoudende autoriteit en geautomatiseerde besluitvorming met persoonsgegevens."],
    ["pl", "Administrator danych podaje kontakt w sprawie ochrony danych oraz inspektor ochrony danych. Opisujemy cele przetwarzania danych osobowych, podstawa prawna przetwarzania danych osobowych, kategorie odbiorców danych osobowych, okres przechowywania danych osobowych, prawo dostępu do danych osobowych, transfery międzynarodowe danych osobowych, prawo do wniesienia skargi do organu nadzorczego oraz zautomatyzowane podejmowanie decyzji z użyciem danych osobowych."],
    ["pt", "O responsável pelo tratamento de dados pessoais fornece o contato do controlador e o contato do encarregado de proteção de dados. Explicamos as finalidades do tratamento de dados pessoais, a base legal para o tratamento de dados pessoais, as categorias de destinatários dos dados pessoais, o prazo de conservação dos dados pessoais, o direito de acesso aos dados pessoais, as transferências internacionais de dados pessoais, o direito de apresentar reclamação à Autoridade Nacional de Proteção de Dados e as decisões automatizadas com dados pessoais."],
    ["ru", "Оператор персональных данных указывает контакт ответственного по защите данных. Мы описываем цели обработки персональных данных, правовые основания обработки персональных данных, категории получателей персональных данных, срок хранения персональных данных, права субъекта персональных данных, трансграничную передачу персональных данных, право подать жалобу в надзорный орган и автоматизированное принятие решений с использованием персональных данных."],
    ["ja", "個人データの管理者はデータ保護責任者への連絡先を示します。個人データを処理する目的、個人データ処理の法的根拠、個人データの受領者のカテゴリー、個人データの保存期間、データ主体の権利、個人データの国際移転、監督機関に苦情を申し立てる権利、個人データを用いた自動意思決定について説明します。"],
    ["zh", "个人数据控制者提供数据保护负责人的联系方式。我们说明处理个人数据的目的、处理个人数据的法律依据、个人数据接收方的类别、个人数据的保存期限、数据主体的权利、个人数据的跨境传输、向监管机构投诉的权利以及使用个人数据进行自动化决策。"],
    ["ar", "يقدم مراقب البيانات الشخصية بيانات الاتصال بمسؤول حماية البيانات. نشرح أغراض معالجة البيانات الشخصية والأساس القانوني لمعالجة البيانات الشخصية وفئات مستلمي البيانات الشخصية ومدة الاحتفاظ بالبيانات الشخصية وحقوق صاحب البيانات والنقل الدولي للبيانات الشخصية والحق في تقديم شكوى إلى سلطة رقابية واتخاذ القرارات الآلية باستخدام البيانات الشخصية."],
    ["sv", "Personuppgiftsansvarig anger kontaktuppgifter till dataskyddsombudet. Vi beskriver ändamålen med behandlingen av personuppgifter, rättslig grund för behandling av personuppgifter, kategorier av mottagare av personuppgifter, lagringstid för personuppgifter, den registrerades rättigheter, internationella överföringar av personuppgifter, rätt att lämna in klagomål till en tillsynsmyndighet och automatiserat beslutsfattande med personuppgifter."],
    ["ro", "Operatorul de date cu caracter personal furnizează datele de contact ale responsabilului cu protecția datelor. Explicăm scopurile prelucrării datelor cu caracter personal, temeiul juridic al prelucrării datelor cu caracter personal, categoriile de destinatari ai datelor cu caracter personal, perioada de păstrare a datelor cu caracter personal, drepturile persoanei vizate, transferurile internaționale de date cu caracter personal, dreptul de a depune o plângere la o autoritate de supraveghere și procesul decizional automatizat privind datele cu caracter personal."],
    ["cs", "Správce osobních údajů uvádí kontaktní údaje pověřence pro ochranu osobních údajů. Popisujeme účely zpracování osobních údajů, právní základ pro zpracování osobních údajů, kategorie příjemců osobních údajů, dobu uložení osobních údajů, práva subjektu údajů, mezinárodní předávání osobních údajů, právo podat stížnost u dozorového úřadu a automatizované rozhodování včetně profilování."],
    ["el", "Ο υπεύθυνος επεξεργασίας δεδομένων προσωπικού χαρακτήρα παρέχει τα στοιχεία επικοινωνίας του υπευθύνου προστασίας δεδομένων. Περιγράφουμε τους σκοπούς της επεξεργασίας δεδομένων προσωπικού χαρακτήρα, τη νομική βάση για την επεξεργασία δεδομένων προσωπικού χαρακτήρα, τις κατηγορίες αποδεκτών των δεδομένων προσωπικού χαρακτήρα, το διάστημα αποθήκευσης των δεδομένων προσωπικού χαρακτήρα, τα δικαιώματα του υποκειμένου των δεδομένων, τις διεθνείς διαβιβάσεις δεδομένων προσωπικού χαρακτήρα, το δικαίωμα υποβολής καταγγελίας σε εποπτική αρχή και την αυτοματοποιημένη λήψη αποφάσεων με δεδομένα προσωπικού χαρακτήρα."],
    ["hu", "A személyes adatok adatkezelője megadja az adatvédelmi tisztviselő elérhetőségeit. Ismertetjük a személyes adatok kezelésének célját, az adatkezelés jogalapját, a személyes adatok címzettjeinek kategóriáit, a személyes adatok tárolásának időtartamát, az érintett jogait, a személyes adatok nemzetközi továbbítását, a panasz benyújtásának jogát valamely felügyeleti hatósághoz és a személyes adatok felhasználásával történő automatizált döntéshozatalt."],
    ["da", "Den dataansvarlige angiver kontaktoplysninger for databeskyttelsesrådgiveren. Vi beskriver formålene med behandlingen af personoplysninger, retsgrundlaget for behandlingen af personoplysninger, kategorier af modtagere af personoplysninger, opbevaringsperioden for personoplysninger, den registreredes rettigheder, internationale overførsler af personoplysninger, retten til at indgive en klage til en tilsynsmyndighed og automatiserede afgørelser med personoplysninger."],
    ["fi", "Rekisterinpitäjän yhteystiedot ja tietosuojavastaavan yhteystiedot. Henkilötietojen käsittelyn tarkoitukset, henkilötietojen käsittelyn oikeusperuste, henkilötietojen vastaanottajaryhmät, henkilötietojen säilytysaika, rekisteröidyn oikeudet, henkilötietojen kansainväliset siirrot, oikeus tehdä valitus valvontaviranomaiselle ja automatisoitu päätöksenteko mukaan lukien profilointi."],
    ["sk", "Kontaktné údaje prevádzkovateľa a kontaktné údaje zodpovednej osoby. Účely spracúvania osobných údajov, právny základ spracúvania osobných údajov, kategórie príjemcov osobných údajov, doba uchovávania osobných údajov, práva dotknutej osoby, medzinárodné prenosy osobných údajov, právo podať sťažnosť dozornému orgánu a automatizované rozhodovanie vrátane profilovania."],
    ["bg", "Данни за контакт на администратора и данни за контакт на длъжностното лице по защита на данните. Целите на обработването на лични данни, правното основание за обработването на лични данни, категориите получатели на лични данни, срокът за съхранение на личните данни, правата на субекта на данните, международно предаване на лични данни, право на жалба до надзорен орган и автоматизирано вземане на решения включително профилиране."],
    ["hr", "Kontaktni podaci voditelja obrade i kontaktni podaci službenika za zaštitu podataka. Svrhe obrade osobnih podataka, pravna osnova za obradu osobnih podataka, kategorije primatelja osobnih podataka, razdoblje pohrane osobnih podataka, prava ispitanika, međunarodni prijenosi osobnih podataka, pravo na podnošenje pritužbe nadzornom tijelu i automatizirano donošenje odluka uključujući izradu profila."],
    ["nb", "Kontaktopplysninger til den behandlingsansvarlige og personvernombudets kontaktopplysninger. Formålene med behandlingen av personopplysninger, rettslig grunnlag for behandling av personopplysninger, kategorier av mottakere av personopplysninger, lagringsperiode for personopplysninger, den registrertes rettigheter, internasjonale overføringer av personopplysninger, rett til å klage til en tilsynsmyndighet og automatiserte avgjørelser herunder profilering."],
    ["sl", "Kontaktni podatki upravljavca in kontaktni podatki pooblaščene osebe za varstvo podatkov. Nameni obdelave osebnih podatkov, pravna podlaga za obdelavo osebnih podatkov, kategorije prejemnikov osebnih podatkov, obdobje hrambe osebnih podatkov, pravice posameznika na katerega se nanašajo osebni podatki, mednarodni prenosi osebnih podatkov, pravica do vložitve pritožbe pri nadzornem organu in avtomatizirano sprejemanje odločitev vključno z oblikovanjem profilov."],
    ["lt", "Duomenų valdytojo kontaktiniai duomenys ir duomenų apsaugos pareigūno kontaktiniai duomenys. Asmens duomenų tvarkymo tikslai, teisinis asmens duomenų tvarkymo pagrindas, asmens duomenų gavėjų kategorijos, asmens duomenų saugojimo laikotarpis, duomenų subjekto teisės, tarptautinis asmens duomenų perdavimas, teisė pateikti skundą priežiūros institucijai ir automatizuotas sprendimų priėmimas įskaitant profiliavimą."],
    ["lv", "Pārziņa kontaktinformācija un datu aizsardzības speciālista kontaktinformācija. Personas datu apstrādes nolūki, personas datu apstrādes juridiskais pamats, personas datu saņēmēju kategorijas, personas datu glabāšanas laikposms, datu subjekta tiesības, personas datu starptautiska nosūtīšana, tiesības iesniegt sūdzību uzraudzības iestādei un automatizēta lēmumu pieņemšana tostarp profilēšana."],
    ["et", "Vastutava töötleja kontaktandmed ja andmekaitsespetsialisti kontaktandmed. Isikuandmete töötlemise eesmärgid, isikuandmete töötlemise õiguslik alus, isikuandmete vastuvõtjate kategooriad, isikuandmete säilitamise ajavahemik, andmesubjekti õigused, isikuandmete rahvusvaheline edastamine, õigus esitada kaebus järelevalveasutusele ja automatiseeritud otsuste tegemine sealhulgas profiilianalüüs."],
    ["uk", "Контактні дані володільця персональних даних і контактні дані відповідальної особи із захисту даних. Цілі обробки персональних даних, правова підстава для обробки персональних даних, категорії одержувачів персональних даних, строк зберігання персональних даних, права суб'єкта персональних даних, міжнародна передача персональних даних, право подати скаргу до наглядового органу та автоматизоване прийняття рішень включаючи профілювання."],
    ["tr", "Veri sorumlusunun iletişim bilgileri ve veri koruma görevlisinin iletişim bilgileri. Kişisel verilerin işlenme amaçları, kişisel verilerin işlenmesinin hukuki dayanağı, kişisel veri alıcılarının kategorileri, kişisel verilerin saklama süresi, ilgili kişinin hakları, kişisel verilerin uluslararası aktarımı, denetim makamına şikayette bulunma hakkı ve otomatik karar verme ve profilleme."],
  ] as const;
  const expectedTopics = new Set([
    "controller_contact",
    "dpo_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "supervisory_authority",
    "automated_decision_making_or_profiling",
  ]);

  for (const [locale, textExcerpt] of policies) {
    const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections([{ heading: "Privacy", textExcerpt }]);
    assert.deepEqual(new Set(candidates.map((candidate) => candidate.topic)), expectedTopics, locale);
    assert.equal(candidates.every((candidate) =>
      candidate.matchedLocale === locale &&
      candidate.status === "diagnostic_only" &&
      candidate.productionCredit === false &&
      candidate.classifierProvenance === "gdpr_transparency_topic_classifier.v1"
    ), true, locale);
    const sourceUrl = `https://policy.example/${locale}/privacy`;
    const evidence = retainedArticle13SectionEvidenceFromSections([{
      sourceUrl,
      heading: "Privacy",
      textExcerpt,
      charStart: 0,
      charEnd: textExcerpt.length,
      quality: "strong",
    }], sourceUrl);
    assert.deepEqual(
      new Set(evidence
        .filter((row) => row.signalObserved === "observed")
        .map((row) => row.coverageArea)),
      expectedTopics,
      `${locale} typed observations`,
    );
  }
});

test("policySurfaceScanner closes typed GDPR Transparency coverage for the eleven primary-locale expansion languages", () => {
  const expectedTopics = new Set([
    "controller_contact",
    "dpo_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "supervisory_authority",
    "automated_decision_making_or_profiling",
  ] as const);

  const expansionLocales = ["fa", "vi", "id", "ko", "th", "he", "sr", "ca", "hi", "az", "gl"] as const;
  assert.equal(SUPPORTED_GDPR_TRANSPARENCY_LOCALES.length, PRIVACY_EVIDENCE_LOCALE_REGISTRY.length);
  for (const locale of expansionLocales) {
    const privacyLabel = PRIVACY_EVIDENCE_LOCALE_REGISTRY.find((entry) => entry.locale === locale)?.privacyPolicyLabels[0];
    assert.ok(privacyLabel, `${locale} privacy context`);
    const sourceUrl = `https://policy.example/${locale}/privacy`;
    const sections = [...expectedTopics].map((topic, index) => {
      const term = GDPR_TRANSPARENCY_TOPIC_PHRASE_REGISTRY.find((candidate) =>
        candidate.locale === locale &&
        candidate.topic === topic &&
        candidate.variant === undefined
      );
      assert.ok(term, `${locale}:${topic}`);
      const textExcerpt = [
        `${term.phrase}.`,
        `${privacyLabel}. Example Services ${index + 1} provides this disclosure for its personal-data practices.`,
        "privacy@example.test dpo@example.test. 24 months. Art. 6. Art. 44.",
      ].join(" ");
      return {
        sourceUrl,
        heading: term.phrase,
        textExcerpt,
        charStart: index * 1_000,
        charEnd: index * 1_000 + textExcerpt.length,
        quality: "strong" as const,
      };
    });
    const candidates = gdprTransparencyTopicCandidatesFromRetainedPolicySections(sections);
    assert.deepEqual(new Set(candidates.map((candidate) => candidate.topic)), expectedTopics, `${locale} candidates`);

    const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);
    assert.deepEqual(
      new Set(evidence
        .filter((row) => row.signalObserved === "observed")
        .map((row) => row.coverageArea)),
      expectedTopics,
      `${locale} typed observations`,
    );
  }
});

test("policySurfaceScanner keeps bare primary-locale topic inventories out of typed observations", () => {
  const expansionLocales = ["fa", "vi", "id", "ko", "th", "he", "sr", "ca", "hi", "az", "gl"] as const;
  const topics = [
    "controller_contact",
    "dpo_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "supervisory_authority",
    "automated_decision_making_or_profiling",
  ] as const;

  for (const locale of expansionLocales) {
    const sourceUrl = `https://policy.example/${locale}/privacy`;
    const sections = topics.map((topic, index) => {
      const phrase = GDPR_TRANSPARENCY_TOPIC_PHRASE_REGISTRY.find((candidate) =>
        candidate.locale === locale && candidate.topic === topic && candidate.variant === undefined
      )?.phrase;
      assert.ok(phrase, `${locale}:${topic}`);
      return {
        sourceUrl,
        heading: phrase,
        textExcerpt: phrase,
        charStart: index * 200,
        charEnd: index * 200 + phrase.length,
        quality: "strong" as const,
      };
    });
    const evidence = retainedArticle13SectionEvidenceFromSections(sections, sourceUrl);
    assert.equal(
      evidence.some((row) => row.signalObserved === "observed"),
      false,
      locale,
    );
  }
});

test("policySurfaceScanner prefers substantive localized evidence under an English section heading", () => {
  const sourceUrl = "https://policy.example/hi/privacy";
  const heading = "Retention period for personal data";
  const textExcerpt = [
    "व्यक्तिगत डेटा की अवधारण अवधि।",
    "यह नीति बताती है कि Example Services व्यक्तिगत जानकारी को सेवा समाप्त होने के बाद 24 महीने तक रखती है।",
  ].join(" ");
  const evidence = retainedArticle13SectionEvidenceFromSections([{
    sourceUrl,
    heading,
    textExcerpt,
    charStart: 0,
    charEnd: textExcerpt.length,
    quality: "strong",
  }], sourceUrl);
  const retention = evidence.find((row) => row.coverageArea === "data_retention");

  assert.equal(retention?.signalObserved, "observed");
  assert.equal(retention?.selectedEvidenceStrength, "strong");
  assert.match(retention?.selectedPolicySectionExcerpt ?? "", /व्यक्तिगत डेटा/);
});

test("policySurfaceScanner fetches long policies and captures all canonical GDPR Transparency topics for the twenty-two expansion locales", async () => {
  const expectedTopics = new Set([
    "controller_contact",
    "dpo_contact",
    "processing_purposes",
    "legal_basis",
    "recipients_or_vendor_categories",
    "data_retention",
    "data_subject_rights",
    "international_transfers",
    "supervisory_authority",
    "automated_decision_making_or_profiling",
  ]);
  const waves = [
    ["policy-gdpr-transparency-long-wave-one", ["pt", "ru", "ja", "zh", "ar", "sv"]],
    ["policy-gdpr-transparency-long-wave-two", ["cs", "el", "hu", "da", "fi"]],
    ["policy-gdpr-transparency-long-wave-three", ["sk", "bg", "hr", "nb", "sl"]],
    ["policy-gdpr-transparency-long-wave-four", ["lt", "lv", "et", "uk", "tr"]],
    ["policy-gdpr-transparency-long-wave-five", ["ro"]],
  ] as const;

  for (const [scenario, expectedPolicies] of waves) {
    await withPolicyScan(scenario, async ({ result, baseUrl }) => {
      for (const locale of expectedPolicies) {
        const normalizedUrl = `${baseUrl}/policies/article13-long-${locale}`;
        const privacy = result.policySurfaceObservations.find((observation) =>
          observation.status === "fetched" &&
          observation.surfaceType === "privacy_policy" &&
          observation.normalizedUrl === normalizedUrl
        );
        assert.ok(privacy, `${locale} long policy should be fetched`);
        assert.deepEqual(
          new Set(privacy.gdprTransparencyTopicCandidates.map((candidate) => candidate.topic)),
          expectedTopics,
          locale,
        );
        assert.equal(privacy.gdprTransparencyTopicCandidates.every((candidate) =>
          candidate.matchedLocale === locale &&
          candidate.status === "diagnostic_only" &&
          candidate.productionCredit === false &&
          candidate.evidenceText.length > 0 &&
          candidate.evidenceText.length <= 360
        ), true, locale);
        const lateTopic = privacy.gdprTransparencyTopicCandidates.find((candidate) =>
          candidate.topic === "automated_decision_making_or_profiling"
        );
        assert.ok(lateTopic, `${locale} should retain the topic placed after the former 40k cutoff`);
      }
    }, { internalBudgetMs: 60_000 });
  }
});

test("policySurfaceScanner retains diagnostic GDPR Transparency candidates from encoded fetched policy text", async () => {
  await withPolicyScan("policy-gdpr-transparency-encoded-it", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/article13-encoded-it`
    );
    assert.ok(privacy, "encoded Italian policy should be fetched");

    const expectedTopics = [
      "controller_contact",
      "processing_purposes",
      "recipients_or_vendor_categories",
    ] as const;
    for (const topic of expectedTopics) {
      const candidate = privacy.gdprTransparencyTopicCandidates.find((item) => item.topic === topic);
      assert.ok(
        candidate,
        `encoded Italian policy should retain diagnostic ${topic}; got ${privacy.gdprTransparencyTopicCandidates.map((item) => item.topic).join(", ")}`,
      );
      assert.equal(candidate.status, "diagnostic_only");
      assert.equal(candidate.productionCredit, false);
      assert.equal(candidate.classifierProvenance, "gdpr_transparency_topic_classifier.v1");
      assert.equal(candidate.matchedLocale, "it");
      assert.ok(candidate.evidenceText.length <= 640);
    }

    assert.deepEqual(
      privacy.article13DisclosureSignals.filter((signal) => signal.classifierProvenance === "gdpr_transparency_topic_classifier.v1"),
      [],
      "classifier-only encoded candidates must not become Article 13 signals by default",
    );
  });
});

test("policySurfaceScanner decodes declared non-UTF policy charsets before GDPR Transparency classification", async () => {
  await withPolicyScan("policy-gdpr-transparency-latin1-es", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/article13-latin1-es`
    );
    assert.ok(privacy, "Latin-encoded Spanish policy should be fetched");
    assert.match(privacy.textExcerpt ?? "", /Política de protección de datos personales/);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /\uFFFD/);

    for (const topic of ["controller_contact", "dpo_contact", "processing_purposes", "legal_basis", "supervisory_authority"] as const) {
      const candidate = privacy.gdprTransparencyTopicCandidates.find((item) => item.topic === topic);
      assert.ok(
        candidate,
        `Latin-encoded Spanish policy should retain diagnostic ${topic}; got ${privacy.gdprTransparencyTopicCandidates.map((item) => item.topic).join(", ")}`,
      );
      assert.equal(candidate.status, "diagnostic_only");
      assert.equal(candidate.productionCredit, false);
      assert.equal(candidate.matchedLocale, "es");
    }
  });
});

test("policySurfaceScanner treats compact Dutch privacy text as usable policy evidence", async () => {
  await withPolicyScan("policy-gdpr-transparency-compact-nl", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/privacy-compact-nl`
    );
    assert.ok(privacy, "compact Dutch privacy policy should be fetched");
    assert.match(privacy.textExcerpt ?? "", /omgaat met je persoonsgegevens/i);
    assert.match(privacy.textExcerpt ?? "", /\bAVG\b/);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /^Nieuws over de organisatie Journalistieke verantwoording/);
  });
});

test("policySurfaceScanner follows localized canonical policy links from thin privacy shells", async () => {
  await withPolicyScan("policy-localized-canonical-shell", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/static/datenschutzhinweis_fixture.html`
    );
    const retainedPolicySurfaceTextRef = privacy?.artifactRefs.find((ref) =>
      ref.artifactId.startsWith("policy_surface_text_")
    );

    assert.ok(privacy, "localized governing policy should be fetched with its own source identity");
    assert.equal(privacy.finalUrl,privacy.normalizedUrl);
    assert.equal(privacy.parentSurfaceUrl,`${baseUrl}/datenschutz-shell`);
    assert.ok(privacy.retainedPolicySections.every(section=>section.sourceUrl===privacy.normalizedUrl));
    assert.match(privacy.textExcerpt ?? "", /Verantwortlicher für die Datenverarbeitung/i);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /^Datenschutzhinweis FOCUS online Webseite/);
    assert.ok(retainedPolicySurfaceTextRef?.path);

    const retainedPolicySurfaceText = await readFile(retainedPolicySurfaceTextRef.path, "utf8");
    assert.match(retainedPolicySurfaceText, /Rechtsgrundlage für die Verarbeitung personenbezogener Daten/i);
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "controller_contact"),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.every((candidate) => candidate.productionCredit === false),
      true,
    );
  });
});

test("policySurfaceScanner uses rendered document text when direct fetch retains only a thin shell", async () => {
  await withPolicyScan("policy-browser-hydrated-document", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/browser-hydrated-policy/privacy`
    );

    assert.ok(privacy, "browser-hydrated privacy policy should be fetched");
    assert.match(privacy.textExcerpt ?? "", /Verantwortlicher für die Datenverarbeitung/i);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /^Datenschutzhinweis FOCUS online Webseite/);
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy rendered low-quality text fallback")),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.every((candidate) => candidate.productionCredit === false),
      true,
    );
  });
});

test("policySurfaceScanner renders a long loading shell and ignores template child links", async () => {
  await withPolicyScan("policy-loading-notice-template-shell", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/loading-notice-template-shell/privacy`
    );

    assert.ok(privacy, "rendered governing privacy notice should be retained");
    assert.equal(privacy.documentRole, "policy_document");
    assert.match(privacy.textExcerpt ?? "", /data controller is Example Test/i);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /Loading Privacy Notice/i);
    assert.equal(
      result.policySurfaceObservations.some((observation) =>
        /%7B%7B|\{\{|%24%7B|\$\{|%5B%5B|\[\[/i.test(observation.normalizedUrl ?? observation.url)
      ),
      false,
      "unresolved template expressions must not become retained child observations",
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy rendered low-quality text fallback")),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "controller_contact"),
      true,
    );
  });
});

test("policySurfaceScanner extracts policy body text from structured article metadata", async () => {
  await withPolicyScan("policy-jsonld-article-body", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/metadata-policy/privacy`
    );
    const retainedPolicySurfaceTextRef = privacy?.artifactRefs.find((ref) =>
      ref.artifactId.startsWith("policy_surface_text_")
    );

    assert.ok(privacy, "structured metadata privacy policy should be fetched");
    assert.match(privacy.textExcerpt ?? "", /Verantwortlicher für die Datenverarbeitung/i);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /News Politik Sport Kultur Abo Suche/);
    assert.ok(retainedPolicySurfaceTextRef?.path);
    const retainedPolicySurfaceText = await readFile(retainedPolicySurfaceTextRef.path, "utf8");
    assert.match(retainedPolicySurfaceText, /Rechtsgrundlage für die Verarbeitung personenbezogener Daten/i);
    assert.match(retainedPolicySurfaceText, /Beschwerde bei einer Aufsichtsbehörde/i);
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "legal_basis"),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.every((candidate) => candidate.productionCredit === false),
      true,
    );
  });
});

test("policySurfaceScanner adopts rendered text when it adds canonical GDPR Transparency topics", async () => {
  await withPolicyScan("policy-rendered-article13-better", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/rendered-article13-better/privacy`
    );

    assert.ok(privacy, "rendered French privacy policy should be fetched");
    assert.match(privacy.textExcerpt ?? "", /responsable du traitement/i);
    assert.doesNotMatch(privacy.textExcerpt ?? "", /Centre de confidentialité\. Cette page présente des liens d'aide/i);
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy rendered low-quality text fallback")),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "controller_contact"),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.every((candidate) => candidate.productionCredit === false),
      true,
    );
  });
});

test("policySurfaceScanner retries a substantive but incomplete privacy policy in the rendered lane", async () => {
  await withPolicyScan("policy-rendered-incomplete-substantive", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/rendered-incomplete-substantive/privacy`
    );

    assert.ok(privacy, "the incomplete static privacy policy should remain a fetched surface");
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy rendered low-quality text fallback")),
      true,
      "substantive text below the disclosure-review threshold should receive one bounded rendered retry",
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "dpo_contact"),
      true,
    );
    assert.equal(
      privacy.gdprTransparencyTopicCandidates.some((candidate) => candidate.topic === "supervisory_authority"),
      true,
    );
  });
});

test("policySurfaceScanner uses Medal's rendered policy body and retains all nine GDPR transparency topics", async () => {
  await withPolicyScan("policy-medal-rendered-privacy", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/medal/privacy`
    );
    const topics = new Set(privacy?.gdprTransparencyTopicCandidates.map((candidate) => candidate.topic));

    assert.ok(privacy);
    assert.match(privacy.textExcerpt ?? "", /Medal B\.V\./i);
    assert.deepEqual([...topics].sort(), [
      "controller_contact",
      "data_retention",
      "data_subject_rights",
      "dpo_contact",
      "international_transfers",
      "legal_basis",
      "processing_purposes",
      "recipients_or_vendor_categories",
      "supervisory_authority"
    ]);
  });
});

test("policySurfaceScanner samples late GDPR sections beyond the opening classifier window", async () => {
  await withPolicyScan("policy-late-gdpr-sections", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/late-gdpr-sections/privacy`
    );
    const topics = new Set(privacy?.gdprTransparencyTopicCandidates.map((candidate) => candidate.topic));

    assert.ok(privacy);
    assert.equal(topics.has("controller_contact"), true);
    assert.equal(topics.has("legal_basis"), true);
    assert.equal(topics.has("data_retention"), true);
    assert.equal(topics.has("data_subject_rights"), true);
    assert.equal(topics.has("international_transfers"), true);
    assert.equal(topics.has("dpo_contact"), true);
    assert.equal(topics.has("supervisory_authority"), true);
  });
});

test("a directly linked cookie PDF is evaluated on its own body rather than privacy-document vocabulary", async () => {
  const text = [
    "HOW THIS WEBSITE USES COOKIES",
    "Session cookies expire at the end of a visit and allow us to keep navigation working while you move between pages.",
    "Persistent cookies are stored on your device between visits so that your browser can remember language preferences.",
    ...Array.from({ length: 7 }, () => "Functional cookies are placed by this service to remember display settings and prevent loss of your selections when moving between pages."),
    "For further information, see the privacy policy.",
  ].join("\n");
  assert.equal(assessPolicyTextQuality(text).reason, "low_quality_non_policy_text");
  const pdf = createTextPdf(text);
  const server = createServer((request, response) => {
    if (request.url !== "/cookie-policy.pdf") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/pdf" }).end(pdf);
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/`;
  const dir = await mkdtemp(path.join(tmpdir(), "cookie-policy-pdf-"));
  try {
    const recovered = await recoverPolicyDocumentsFromRetainedRenderedLinks({
      scannerInput: { url, normalizedUrl: url, scanStartedAtMs: Date.now(), internalBudgetMs: 6_000, artifactWriter: await createArtifactWriter(dir) },
      links: [{ domLocation: "footer", href: `${url}cookie-policy.pdf`, linkText: "Cookie Policy", pageUrl: url }],
      existingObservations: [],
    });
    const cookie = recovered.observations.find(row => row.surfaceType === "cookie_policy");
    assert.equal(cookie?.documentFormat, "pdf", JSON.stringify(cookie));
    assert.equal(cookie?.documentRole, "policy_document", JSON.stringify(cookie));
    assert.equal(cookie?.documentEvaluationState, "usable");
    assert.ok(cookie?.artifactRefs.some(ref => ref.artifactId.startsWith("policy_surface_text_")));
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});

test("policySurfaceScanner follows a rendered dated privacy index and extracts the latest PDF", async () => {
  await withPolicyScan("policy-gdpr-transparency-pdf-nl", async ({ result, baseUrl }) => {
    assert.equal(result.moduleRun.status, "completed", JSON.stringify(result.moduleRun.errors));
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/privacy-reglement-nl.pdf`
    );
    const retainedPolicySurfaceTextRef = privacy?.artifactRefs.find((ref) =>
      ref.artifactId.startsWith("policy_surface_text_")
    );
    const privacyIndex = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/privacy-index-pdf-nl`
    );

    assert.ok(privacy, "Dutch privacy PDF should be fetched: " + JSON.stringify(result.policySurfaceObservations.map(o => ({ url: o.normalizedUrl, status: o.status, failure: o.fetchFailureReason, role: o.documentRole, reasons: o.selectionReasonCodes }))));
    assert.equal(privacyIndex?.documentRole, "policy_index");
    assert.equal(privacy.documentRole, "policy_document");
    assert.equal(privacy.documentFormat, "pdf");
    assert.match(privacy.contentType ?? "", /application\/pdf/i);
    assert.equal(privacy.documentTextCoverage?.status, "complete");
    assert.equal(
      privacy.documentTextCoverage?.retainedTextChars,
      privacy.documentTextCoverage?.sourceTextChars,
    );
    assert.match(privacy.textExcerpt ?? "", /Privacy Reglement/i);
    assert.match(privacy.textExcerpt ?? "", /persoonsgegevens/i);
    assert.ok(retainedPolicySurfaceTextRef?.path);
    const retainedPolicySurfaceText = await readFile(retainedPolicySurfaceTextRef.path, "utf8");
    assert.match(retainedPolicySurfaceText, /functionaris voor gegevensbescherming/i);
    assert.ok(retainedPolicySurfaceText.length <= 256_000);

    for (const topic of ["controller_contact", "dpo_contact", "processing_purposes", "supervisory_authority"] as const) {
      const candidate = privacy.gdprTransparencyTopicCandidates.find((item) => item.topic === topic);
      assert.ok(
        candidate,
        `Dutch privacy PDF should retain diagnostic ${topic}; got ${privacy.gdprTransparencyTopicCandidates.map((item) => item.topic).join(", ")}`,
      );
      assert.equal(candidate.status, "diagnostic_only");
      assert.equal(candidate.productionCredit, false);
      assert.equal(candidate.classifierProvenance, "gdpr_transparency_topic_classifier.v1");
      assert.equal(candidate.matchedLocale, "nl");
      assert.ok(candidate.evidenceText.length <= 640);
    }

    assert.deepEqual(privacy.article13DisclosureSignals, [], "PDF classifier evidence must not create default Article 13 signals");
    assert.deepEqual(privacy.observedTopics, [], "PDF classifier evidence must not create default observed topics");
    assert.ok(
      privacy.retainedArticle13SectionEvidence.length > 0,
      "PDF sections should retain typed Article 13 evidence for canonical downstream review",
    );
    assert.equal(
      privacy.retainedArticle13SectionEvidence.every((row) => row.evidenceSource === "deterministic"),
      true,
    );
    assert.equal(privacy.traversalDepth, 1);
    assert.equal(privacy.selectionReasonCodes?.includes("latest_dated_privacy_document_link"), true);
  });
});

test("policySurfaceScanner keeps classifier-only TOC navigation and non-policy snippets diagnostic-only", async () => {
  await withPolicyScan("policy-gdpr-transparency-diagnostic-negatives", async ({ result, baseUrl }) => {
    const expectedPolicies = [
      `${baseUrl}/policies/article13-toc-de`,
      `${baseUrl}/policies/article13-nav-fr`,
      `${baseUrl}/policies/article13-support-pl`,
    ];

    for (const url of expectedPolicies) {
      const privacy = result.policySurfaceObservations.find((observation) =>
        observation.status === "fetched" &&
        observation.surfaceType === "privacy_policy" &&
        observation.normalizedUrl === url
      );
      assert.ok(privacy, `${url} should be fetched`);
      assert.equal(privacy.gdprTransparencyTopicCandidates.length > 0, true, `${url} should retain diagnostic candidates`);
      assert.equal(
        privacy.gdprTransparencyTopicCandidates.every((candidate) =>
          candidate.status === "diagnostic_only" &&
          candidate.productionCredit === false &&
          candidate.classifierProvenance === "gdpr_transparency_topic_classifier.v1" &&
          candidate.evidenceText.length <= 640
        ),
        true,
        `${url} candidates should be bounded diagnostic-only classifier evidence`,
      );
      assert.deepEqual(privacy.article13DisclosureSignals, [], `${url} should not promote classifier-only candidates to Article 13 signals`);
      assert.deepEqual(privacy.observedTopics, [], `${url} should not promote classifier-only candidates to observed topics`);
    }
  });
});

test("policySurfaceScanner treats external terms links as fetchable policy surfaces", () => {
  const baseUrl = "https://www.nbcnews.com/";

  assert.equal(
    isFetchablePolicyUrlForPolicySurface(
      baseUrl,
      "https://www.nbcuniversal.com/terms-of-service",
      "terms",
    ),
    true,
  );
  assert.equal(
    isFetchablePolicyUrlForPolicySurface(
      baseUrl,
      "https://www.nbcuniversal.com/privacy",
      "privacy_policy",
    ),
    true,
  );
  assert.equal(
    isFetchablePolicyUrlForPolicySurface(
      baseUrl,
      "https://polityka-prywatnosci.onet.pl/index.html",
      "privacy_policy",
    ),
    true,
  );
  assert.equal(
    isFetchablePolicyUrlForPolicySurface(
      baseUrl,
      "https://static.lefigaro.fr/confidentialite",
      "privacy_policy",
    ),
    true,
  );
  assert.equal(
    isFetchablePolicyCandidateForPolicySurface({
      baseUrl: "https://www.antena3.com/",
      href: "https://statics.atresmedia.com/sites/assets/legal/proteccion.html",
      normalizedUrl: "https://statics.atresmedia.com/sites/assets/legal/proteccion.html",
      surfaceType: "privacy_policy",
      matchStrength: "direct",
      linkText: "Política de privacidad",
    }),
    true,
    "direct localized policy labels should keep static external legal assets fetchable",
  );
  assert.equal(
    isFetchablePolicyUrlForPolicySurface(
      baseUrl,
      "https://www.nbcuniversal.com/about",
      "terms",
    ),
    false,
  );
});

test("reviewed privacy-policy misses remain discoverable across retained URL and locale shapes", () => {
  const reviewedMisses = [
    ["https://meshy.ai/", "https://www.meshy.ai/privacy-policy", "Privacy Policy"],
    ["https://mobiauto.com.br/", "https://www.mobiauto.com.br/institucional/privacidade", "Política de Privacidade"],
    ["https://userpilot.io/", "https://userpilot.com/privacy-policy/", "Privacy Policy"],
    ["https://nordea.com/", "https://www.nordea.com/en/privacy-policy", "Privacy Policy"],
    ["https://usabilla.com/", "https://www.surveymonkey.com/mp/legal/privacy/", "Privacy Policy"],
    ["https://500px.com/", "https://500px.com/privacy-policy", "Privacy Policy"],
    ["https://supermicro.com/", "https://www.supermicro.com/en/about/policies/privacy", "Privacy Policy"],
    ["https://indiewire.com/", "https://www.pmc.com/privacy-policy", "Privacy Policy"],
    ["https://adp.com/", "https://www.adp.com/about-adp/data-privacy.aspx", "Privacy Policy"],
    ["https://mercadopago.com.br/", "https://www.mercadopago.com.br/privacidade/declaracao-privacidade", "Declaração de Privacidade"],
    ["https://ambafrance.org/", "https://www.diplomatie.gouv.fr/fr/donnees-personnelles-et-cookies", "Données personnelles et cookies"],
    ["https://medpagetoday.com/", "https://www.medpagetoday.com/about/privacy", "Privacy Policy"],
    ["https://dal.ca/", "https://www.dal.ca/privacy.html", "Privacy Statement"],
    ["https://monotaro.com/", "https://www.monotaro.com/main/prvplc/", "プライバシーポリシー"],
    ["https://siemens.de/", "https://www.siemens.com/en-us/privacy-notice/", "Privacy Notice"],
    ["https://dable.io/", "https://dable.io/privacy-policy", "Privacy Policy"],
    ["https://whatsapp.com/", "https://www.whatsapp.com/legal/", "Privacy Policy"],
  ] as const;

  for (const [baseUrl, policyUrl, linkText] of reviewedMisses) {
    const classification = classifyPrivacySurface({ linkText, url: policyUrl });
    assert.equal(
      classification.surfaceType,
      classification.variant === "combined_privacy_cookie_surface"
        ? "cookie_policy"
        : "privacy_policy",
      `${baseUrl} should classify ${linkText}`,
    );
    assert.equal(
      isFetchablePolicyCandidateForPolicySurface({
        baseUrl,
        href: policyUrl,
        normalizedUrl: policyUrl,
        surfaceType: classification.surfaceType,
        matchStrength: classification.matchStrength,
        linkText,
      }),
      true,
      `${baseUrl} should retain ${policyUrl} as a fetchable policy candidate`,
    );
  }
});

test("policySurfaceScanner treats external localized policy hash links as fetchable", () => {
  const baseUrl = "https://www.se.pl/";
  const href = "https://rodo.grupazpr.pl/#time-polityka-prywatnosci-cookies";
  const normalizedUrl = "https://rodo.grupazpr.pl/";

  assert.equal(
    isFetchablePolicyUrlForPolicySurface(baseUrl, normalizedUrl, "privacy_policy"),
    false,
    "normalized URL alone loses the privacy signal in the fragment",
  );
  assert.equal(
    isFetchablePolicyHrefForPolicySurface(baseUrl, href, normalizedUrl, "privacy_policy"),
    true,
    "original href fragment should preserve localized privacy/cookie evidence for fetchability",
  );
});

test("policySurfaceScanner treats encoded same-origin .htm privacy links as fetchable", () => {
  const baseUrl = "https://www.wordreference.com/";
  const href = "/english/Privacy%20Policy.htm";
  const normalizedUrl = "https://www.wordreference.com/english/Privacy%20Policy.htm";

  assert.equal(
    isFetchablePolicyCandidateForPolicySurface({
      baseUrl,
      href,
      normalizedUrl,
      surfaceType: "privacy_policy",
      matchStrength: "direct",
      linkText: "Privacy Policy",
    }),
    true,
  );
});

test("policySurfaceScanner treats direct localized policy labels as fetchable for opaque external URLs", () => {
  const baseUrl = "https://www.gazeta.pl/";
  const href = "https://pomoc.gazeta.pl/pomoc/7,192131,30837106,zgody-2.html#e=AFootLink#s=StLinks";
  const normalizedUrl = "https://pomoc.gazeta.pl/pomoc/7,192131,30837106,zgody-2.html";

  assert.equal(
    isFetchablePolicyCandidateForPolicySurface({
      baseUrl,
      href,
      normalizedUrl,
      surfaceType: "privacy_policy",
      matchStrength: "direct",
      linkText: "Polityka Prywatności",
    }),
    true,
  );
  assert.equal(
    isFetchablePolicyCandidateForPolicySurface({
      baseUrl,
      href,
      normalizedUrl,
      surfaceType: "privacy_policy",
      matchStrength: "equivalent",
      linkText: "Prywatność",
    }),
    false,
  );
  assert.equal(
    isFetchablePolicyCandidateForPolicySurface({
      baseUrl,
      href,
      normalizedUrl,
      surfaceType: "privacy_policy",
      matchStrength: "direct",
      linkText: "https://pomoc.gazeta.pl/pomoc/7,192131,30837106,zgody-2.html",
    }),
    false,
  );
});

test("policySurfaceScanner anchors bounded excerpts on high-value detected policy topics", async () => {
  await withPolicyScan("policy-gpc-disclosure-late", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.observedTopics.includes("global_privacy_control"), true);
    assert.match(privacy?.textExcerpt ?? "", /Global Privacy Control/);
    assert.ok((privacy?.textExcerpt?.length ?? 0) <= 6_000);
  });
});

test("policySurfaceScanner discovers delayed and accessible-attribute policy links", async () => {
  for (const page of ["policy-footer-privacy-delayed", "policy-link-aria-title"] as const) {
    await withPolicyScan(page, async ({ result, baseUrl }) => {
      const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

      assert.equal(privacy?.status, "fetched");
      assert.equal(privacy?.normalizedUrl, `${baseUrl}/policies/privacy`);
      assert.equal(privacy?.fetchable, true);
    });
  }
});

test("policySurfaceScanner discovers late-rendered localized privacy policy links", async () => {
  await withPolicyScan("policy-late-rendered-pl-privacy-links", async ({ result, baseUrl }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const cookie = observedSurface(result.policySurfaceObservations, "cookie_policy");
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    const privacySummary = diagnostics.candidateSummary.find((candidate) =>
      candidate.normalizedUrl === `${baseUrl}/policies/privacy`
    );
    const cookieSummary = diagnostics.candidateSummary.find((candidate) =>
      candidate.normalizedUrl === `${baseUrl}/policies/cookies`
    );

    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.normalizedUrl, `${baseUrl}/policies/privacy`);
    assert.equal(privacy?.discoveryMethod, "footer_link");
    assert.equal(privacy?.assistMetadata.some(meta => meta.assistType === "link_classification" && meta.modelAssistProvider === "nano"), true,
      "Nano assistance remains separate from the observed footer provenance");
    assert.equal(cookie?.status, "fetched");
    assert.equal(cookie?.normalizedUrl, `${baseUrl}/policies/cookies`);
    assert.equal(privacySummary?.linkText, "Polityka Prywatności Gazeta.pl");
    assert.equal(privacySummary?.matchedLocale, "pl");
    assert.equal(privacySummary?.surfaceType, "privacy_policy");
    assert.equal(privacySummary?.classifierProvenance, "privacy_surface_classifier.v1");
    assert.equal(cookieSummary?.linkText, "Cookie Policy");
    assert.equal(cookieSummary?.fetchable, true);
    assert.equal(cookieSummary?.surfaceType, "cookie_policy");
  }, {
    internalBudgetMs: 8_000,
  });
});

test("policySurfaceScanner sends delayed global footer links to Nano before common-path fallback", async () => {
  const classifiedBatches: string[][] = [];
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      classifiedBatches.push(input.candidates.map((candidate) =>
        `${candidate.discoveryMethod}:${candidate.normalizedUrl}`,
      ));
      const rankedCandidates = input.candidates
        .filter((candidate) =>
          candidate.discoveryMethod !== "guessed_common_path" &&
          candidate.deterministicSurfaceType !== "unknown",
        )
        .map((candidate, index) => ({
          candidateId: candidate.candidateId,
          likelySurfaceType: candidate.deterministicSurfaceType,
          shouldFetch: true,
          priorityRank: index + 1,
          confidence: 0.9,
          reason: "Mock Nano selected hydrated global footer link.",
        }));
      return { assistId: input.assistId, rankedCandidates };
    },
  };

  await withPolicyScan("policy-global-footer-delayed", async ({ result, baseUrl }) => {
    const firstBatch = classifiedBatches[0] ?? [];

    assert.equal(firstBatch.some((entry) => entry.includes(`${baseUrl}/policies/privacy`)), true);
    assert.equal(firstBatch.some((entry) => entry.includes(`${baseUrl}/policies/cookies`)), true);
    assert.equal(firstBatch.some((entry) => entry.includes(`${baseUrl}/privacy-center`)), true);
    assert.equal(firstBatch.some((entry) => entry.includes(`${baseUrl}/do-not-sell-or-share`)), true);
    assert.equal(firstBatch.some((entry) => entry.startsWith("guessed_common_path:")), false);
    assert.equal(observedSurface(result.policySurfaceObservations, "privacy_policy")?.status, "fetched");
    assert.equal(observedSurface(result.policySurfaceObservations, "cookie_policy")?.status, "fetched");
    assert.equal(observedSurface(result.policySurfaceObservations, "consent_preferences")?.status, "observed");
    assert.equal(observedSurface(result.policySurfaceObservations, "do_not_sell_or_share")?.status, "fetched");
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner prioritizes one secondary CCPA and GPC notice when Nano only ranks privacy policy", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      const privacy = input.candidates.find((candidate) =>
        candidate.normalizedUrl.endsWith("/policies/webmd-like-privacy"),
      );
      return {
        assistId: input.assistId,
        rankedCandidates: privacy
          ? [{
            candidateId: privacy.candidateId,
            likelySurfaceType: "privacy_policy",
            shouldFetch: true,
            priorityRank: 1,
            confidence: 0.94,
            reason: "Mock Nano under-selected the primary privacy policy only.",
          }]
          : [],
      };
    },
  };

  await withPolicyScan("policy-webmd-like-secondary-surfaces", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/webmd-like-privacy` &&
      observation.status === "fetched"
    );
    const cookie = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/webmd-like-cookie-policy` &&
      observation.surfaceType === "cookie_policy" &&
      observation.status === "fetched"
    );
    const statePrivacy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/webmd-like-state-privacy` &&
      observation.surfaceType === "california_notice" &&
      observation.status === "fetched"
    );

    assert.ok(privacy, JSON.stringify(result.policySurfaceObservations.map(row=>({url:row.normalizedUrl,status:row.status,role:row.documentRole,type:row.surfaceType,reason:row.documentRoleReasonCodes,excerpt:row.textExcerpt?.slice(0,180)}))));
    assert.equal(cookie, undefined, "The one-supplement ceiling prioritizes the California notice over the cookie supplement");
    assert.ok(statePrivacy);
    assert.ok(statePrivacy.selectionReasonCodes?.includes("single_supplement_fetch_limit"));
    assert.equal(statePrivacy.observedTopics.includes("notice_at_collection"), true);
    assert.equal(statePrivacy.observedTopics.includes("global_privacy_control"), true);
    assert.equal(statePrivacy.observedTopics.includes("do_not_sell_or_share"), true);
    assert.match(statePrivacy.textExcerpt ?? "", /Information we collect|opt-out preference signal/);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner retains footer terms as a secondary policy surface alongside privacy links", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      const privacy = input.candidates.find((candidate) =>
        candidate.normalizedUrl.endsWith("/privacy-policy"),
      );
      return {
        assistId: input.assistId,
        rankedCandidates: privacy
          ? [{
            candidateId: privacy.candidateId,
            likelySurfaceType: "privacy_policy",
            shouldFetch: true,
            priorityRank: 1,
            confidence: 0.94,
            reason: "Mock Nano under-selected the primary privacy policy only.",
          }]
          : [],
      };
    },
  };

  await withPolicyScan("policy-latimes-footer-surfaces", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/privacy-policy` &&
      observation.surfaceType === "privacy_policy" &&
      observation.status === "fetched"
    );
    const terms = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/terms` &&
      observation.surfaceType === "terms" &&
      observation.status === "fetched"
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.ok(privacy);
    assert.ok(terms);
    assert.deepEqual(terms.article13DisclosureSignals, []);
    assert.deepEqual(terms.gdprTransparencyTopicCandidates, []);
    assert.equal(diagnostics.candidateSummary.some((candidate) =>
      candidate.surfaceType === "terms" &&
      candidate.normalizedUrl === `${baseUrl}/terms`
    ), true);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner retains localized privacy policies as high-value supplements when Nano ranks secondary surfaces", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      const secondary = input.candidates.filter((candidate) =>
        candidate.normalizedUrl.endsWith("/politica-de-cookies") ||
        candidate.normalizedUrl.endsWith("/terms")
      );
      return {
        assistId: input.assistId,
        rankedCandidates: secondary.map((candidate, index) => ({
          candidateId: candidate.candidateId,
          likelySurfaceType: candidate.deterministicSurfaceType,
          shouldFetch: true,
          priorityRank: index + 1,
          confidence: 0.9,
          reason: "Mock Nano selected secondary localized policy links only.",
        })),
      };
    },
  };

  await withPolicyScan("policy-localized-privacy-supplement", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/politica-de-privacidad` &&
      observation.surfaceType === "privacy_policy" &&
      observation.status === "fetched"
    );
    const cookie = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/politica-de-cookies` &&
      observation.surfaceType === "cookie_policy" &&
      observation.status === "fetched"
    );
    const terms = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/terms` &&
      observation.surfaceType === "terms" &&
      observation.status === "fetched"
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.ok(privacy);
    assert.ok(cookie);
    assert.ok(terms);
    assert.equal(diagnostics.candidateSummary.some((candidate) =>
      candidate.normalizedUrl === `${baseUrl}/politica-de-privacidad` &&
      candidate.surfaceType === "privacy_policy" &&
      candidate.matchedLocale === "es" &&
      candidate.matchStrength === "direct"
    ), true);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner records preference center controls as observation-only", async () => {
  await withPolicyScan("policy-cmp-preference-control", async ({ result, baseUrl }) => {
    const settings = observedSurface(result.policySurfaceObservations, "cookie_settings");

    assert.equal(settings?.status, "observed");
    assert.equal(settings?.selector, "#ot-sdk-btn");
    assert.equal(settings?.normalizedUrl, `${baseUrl}/f/policy-cmp-preference-control`);
    assert.equal(settings?.fetchable, false);
    assert.equal(settings?.clickable, true);
    assert.equal(settings?.mayLeadToConsentControls, true);
    assert.equal(settings?.evidenceRefs.length, 0);
  });
});

test("policySurfaceScanner records footer Manage Cookies+ controls as cookie settings", async () => {
  await withPolicyScan("policy-manage-cookies-footer-control", async ({ result, baseUrl }) => {
    const settings = observedSurface(result.policySurfaceObservations, "cookie_settings");

    assert.equal(settings?.status, "observed");
    assert.match(settings?.linkText ?? "", /Manage Cookies\+/);
    assert.equal(settings?.normalizedUrl, `${baseUrl}/f/policy-manage-cookies-footer-control`);
    assert.equal(settings?.fetchable, false);
    assert.equal(settings?.clickable, true);
    assert.equal(settings?.mayLeadToConsentControls, true);
  });
});

test("policySurfaceScanner records placeholder footer Manage Cookies anchors as cookie settings", async () => {
  await withPolicyScan("policy-manage-cookies-footer-anchor", async ({ result, baseUrl }) => {
    const settings = observedSurface(result.policySurfaceObservations, "cookie_settings");
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.equal(settings?.status, "observed");
    assert.match(settings?.linkText ?? "", /Manage Cookies/);
    assert.equal(settings?.normalizedUrl, `${baseUrl}/f/policy-manage-cookies-footer-anchor`);
    assert.equal(settings?.fetchable, false);
    assert.equal(settings?.clickable, true);
    assert.equal(settings?.mayLeadToConsentControls, true);
    assert.equal(
      diagnostics.candidateSummary.some((candidate) =>
        candidate.surfaceType === "cookie_settings" &&
        /Manage Cookies/.test(candidate.linkText) &&
        candidate.observationOnly === true
      ),
      true,
    );
  });
});

test("policySurfaceScanner records embedded consent config Manage Cookies labels as cookie settings", async () => {
  await withPolicyScan("policy-manage-cookies-embedded-config", async ({ result, baseUrl }) => {
    const settings = observedSurface(result.policySurfaceObservations, "cookie_settings");
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.equal(settings?.status, "observed");
    assert.match(settings?.linkText ?? "", /Manage Cookies\+/);
    assert.equal(settings?.normalizedUrl, `${baseUrl}/f/policy-manage-cookies-embedded-config`);
    assert.equal(settings?.fetchable, false);
    assert.equal(settings?.clickable, false);
    assert.equal(settings?.mayLeadToConsentControls, true);
    assert.equal(
      diagnostics.candidateSummary.some((candidate) =>
        candidate.surfaceType === "cookie_settings" &&
        /Manage Cookies\+/.test(candidate.linkText) &&
        candidate.observationOnly === true
      ),
      true,
    );
  }, { discoveryMode: "fast" });
});

test("policySurfaceScanner records privacy center links without clicking preference flows", async () => {
  await withPolicyScan("policy-privacy-center-link", async ({ result, baseUrl }) => {
    const center = observedSurface(result.policySurfaceObservations, "consent_preferences");

    assert.equal(center?.status, "observed");
    assert.equal(center?.normalizedUrl, `${baseUrl}/privacy-center`);
    assert.equal(center?.fetchable, true);
    assert.equal(center?.clickable, true);
    assert.equal(center?.mayLeadToConsentControls, true);
  });
});

test("policySurfaceScanner uses common-path fallback when no homepage policy links exist", async () => {
  await withPolicyScan("policy-no-links", async ({ result, baseUrl }) => {
    const fallback = result.policySurfaceObservations.find((observation) =>
      observation.discoveryMethod === "guessed_common_path" &&
      observation.status === "fetched" &&
      observation.normalizedUrl === `${baseUrl}/privacy`,
    );

    assert.ok(fallback);
    assert.equal(fallback.surfaceType, "privacy_policy");
  });
});

test("policySurfaceScanner freshly validates a bounded prior policy seed when homepage discovery has no links", async () => {
  await withPolicyScan("policy-no-links", async ({ result, baseUrl }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    assert.equal(privacy?.normalizedUrl, `${baseUrl}/policies/privacy`);
    assert.equal(privacy?.status, "fetched");
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.equal(diagnostics.corePolicySurfaceRetained, true);
  }, {
    policySurfaceSeeds: [{
      confidence: 0.9,
      hintType: "privacy_policy",
      source: "prior_scan_hint",
      sourceCompletedAt: new Date().toISOString(),
      sourceScanId: "policy-no-links-prior",
      url: "/policies/privacy",
    }],
  });
});

test("policySurfaceScanner fetches an observed privacy link before unverified common-path seeds", async () => {
  await withPolicyScan("policy-footer-privacy", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/privacy`
    );

    assert.equal(privacy?.status, "fetched");
    assert.notEqual(privacy?.discoveryMethod, "guessed_common_path");
  }, {
    discoveryMode: "fast",
    policySurfaceSeeds: [
      { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: "/privacy-notice" },
      { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: "/privacy-policy" },
      { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: "/legal/privacy" },
      { confidence: 0.7, hintType: "privacy_policy", source: "canonical_legal_surface_hint", url: "/privacy" },
    ],
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not be needed when a direct observed privacy link is available.");
      },
    },
  });
});

test("policySurfaceScanner canonically retains a German Datenschutzhinweise footer policy", async () => {
  await withPolicyScan("policy-german-datenschutzhinweise", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/datenschutzhinweise`
    );
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.linkObservationState, "observed");
    assert.equal(privacy?.discoveryMethod, "footer_link");
    assert.equal(privacy?.matchedLocale, "de");

    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.equal(diagnostics.corePolicySurfaceRetained, true);
    assert.equal(diagnostics.commonPathFallbackUsed, false);
    assert.ok(diagnostics.funnel.observedLinkCount > 0);
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Canonical Datenschutzhinweise discovery must not require model ranking.");
      },
    },
  });
});

test("policySurfaceScanner discovers the observed relative footer policy after a denied redirect destination", async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-denied-redirect-"));
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 12_000, discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl);
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.discoveryMethod, "footer_link");
    assert.equal(privacy?.documentRole, "policy_document");
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.equal(privacy?.linkObservationState, "observed");
    assert.equal(fixture.requests.filter(route => route === "/alias").length, 1,
      "The observed redirect destination drives recovery without another alias navigation");
    assert.equal(result.policySurfaceObservations.some(row => row.normalizedUrl === `${fixture.baseUrl}/canonical/` && row.status === "fetched"), false);
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.equal(diagnostics.homepageFetch?.httpStatus, 403);
    assert.equal(diagnostics.corePolicySurfaceRetained, true);
  } finally { await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});

test("policySurfaceScanner retains committed observed-link policy response while unrelated resources keep loading", async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture({ directPolicyBlocked: true, stallPolicyLoad: true,
    policyText: Array(5).fill("Privacy Policy. Cloud Security Ltd is the controller of your personal information. We collect contact details to provide services under our contract and process technical information for our legitimate security interests. We retain information only as long as necessary and share it with contracted service providers. You may request access, correction, deletion and portability of your information, object to processing, withdraw consent, and complain to your supervisory authority. Contact privacy@example.test for privacy requests.").join(" ") });
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-committed-response-"));
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 12_000, discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl);
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.httpStatus, 200);
    assert.equal(privacy?.documentEvaluationState, "usable");
    assert.match(privacy?.textExcerpt ?? "", /controller of your personal information/);
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.ok(diagnostics.successfulFetches.some(row => row.attempts.some(attempt =>
      attempt.navigationMethod === "observed_link_click" && attempt.httpStatus === 200 && attempt.outcome === "fetched")));
    assert.ok(fixture.requests.includes("/never-loading-policy-resource"));
  } finally { await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});

test("policySurfaceScanner does not bind an unrelated committed destination to the observed policy link", async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture({ directPolicyBlocked: true, misdirectPolicyClick: true });
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-unrelated-response-"));
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 10_000, discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl);
    assert.equal(privacy?.status === "fetched", false);
    assert.equal(privacy?.documentEvaluationState === "usable", false);
    assert.equal(result.policySurfaceObservations.some(row => row.status === "fetched" && row.finalUrl?.endsWith("/unrelated-policy")), false);
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.ok(diagnostics.failedFetches.some(row => row.attempts.some(attempt =>
      attempt.navigationMethod === "observed_link_click" && attempt.outcome === "navigation_no_response" &&
      attempt.failureStage === "response_verification")));
  } finally { await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});

test("policySurfaceScanner resolves duplicate footer labels with one bounded href read", async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture({ directPolicyBlocked: true, duplicatePolicyLinks: true });
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-duplicate-links-"));
  const browser = await chromium.launch({ headless: true });
  let bulkHrefReads = 0;
  let serialHrefReads = 0;
  const originalNewContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const context = await originalNewContext(...args);
    const originalNewPage = context.newPage.bind(context);
    context.newPage = async () => {
      const page = await originalNewPage();
      const originalLocator = page.locator.bind(page);
      page.locator = (selector, options) => {
        const locator = originalLocator(selector, options);
        if (selector === 'a[href], [role="link"][data-href], [role="link"][data-url]') {
          const originalEvaluateAll = locator.evaluateAll.bind(locator);
          locator.evaluateAll = ((...args: Parameters<typeof locator.evaluateAll>) => {
            bulkHrefReads++; return originalEvaluateAll(...args);
          }) as typeof locator.evaluateAll;
          const originalNth = locator.nth.bind(locator);
          locator.nth = index => {
            const child = originalNth(index);
            const originalGetAttribute = child.getAttribute.bind(child);
            child.getAttribute = async (...args) => { serialHrefReads++; return originalGetAttribute(...args); };
            return child;
          };
        }
        return locator;
      };
      return page;
    };
    return context;
  };
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 12_000, discoveryMode: "fast", browser,
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl);
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.httpStatus, 200);
    assert.ok(bulkHrefReads >= 1, "Duplicate accessible labels require destination resolution");
    assert.equal(serialHrefReads, 0, "Large menus must not cause per-anchor protocol reads");
  } finally { await browser.close(); await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});

test("rendered policy failure stages retain only bounded diagnostic vocabulary", async () => {
  const result = await fetchRenderedPolicyDocumentText({
    browserRuntime: { async getBrowser() { throw new Error("secret-query-token-must-not-be-retained"); }, async close() {} },
    input: {} as Parameters<typeof policySurfaceScanner>[0],
    url: "https://policy.example/privacy", timeoutMs: 1_000,
  });
  assert.equal(result.ok, false);
  assert.equal(result.attempts?.[0]?.failureStage, "browser_start");
  assert.doesNotMatch(JSON.stringify(result), /secret-query-token/);
});

test("denied-homepage observed ranking overlaps a pending hub without guessed browser work", async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture({ hubWaitForPolicy: true,
    policyText: redirectedPolicyText.repeat(4), policyLinkText: "Do Not Sell or Share My Personal Information" });
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-observed-schedule-"));
  let observedRankingCalls = 0;
  let guessedRankingCalls = 0;
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 12_000, discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: {
        async classifyLinks(request) {
          if (request.candidates.every(row => row.discoveryMethod === "guessed_common_path")) guessedRankingCalls++;
          else { observedRankingCalls++; await fixture.hubRequest; assert.equal(fixture.hubPending, true); }
          return { rankedCandidates: request.candidates.filter(row => row.normalizedUrl.includes("privacy-policies-hub") || row.normalizedUrl === fixture.policyUrl)
            .map((row, priorityRank) => ({ candidateId: row.candidateId, likelySurfaceType: row.deterministicSurfaceType,
              shouldFetch: true, priorityRank, confidence: 0.95, uncertaintyNotes: [] })) };
        },
      } });
    assert.equal(fixture.policyRequestedBeforeHubClosed, true, "Observed policy fetch must not wait for the hub timeout");
    assert.equal(observedRankingCalls, 1);
    assert.equal(guessedRankingCalls, 0, "Observed recovery does not spend a speculative common-path model call");
    const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl && row.surfaceType === "privacy_policy");
    const choice = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl && row.surfaceType === "do_not_sell_or_share");
    assert.equal(privacy?.documentRole, "policy_document");
    assert.equal(privacy?.governingPolicySelection?.state, "primary");
    assert.equal(choice?.linkObservationState, "observed");
    assert.equal(choice?.discoveryMethod, "footer_link", "Nano assistance preserves actual observed link provenance");
    assert.equal(choice?.article13DisclosureSignals.length, 0);
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.equal(diagnostics.failedFetches.some(row => row.stage === "candidate_rendered" && row.candidateUrl?.includes("/privacy")), false);
    const textRefs = result.artifactRefs.filter(ref => ref.artifactId.startsWith("policy_surface_text_"));
    assert.equal(textRefs.length, 1, "Choice and privacy facets share one retained body artifact");
    assert.deepEqual(choice?.artifactRefs, privacy?.artifactRefs);
  } finally { await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});

for (const {visitorExcluded, choiceLink} of [{visitorExcluded:false,choiceLink:true}, {visitorExcluded:true,choiceLink:true}, {visitorExcluded:true,choiceLink:false}]) {
  test(`owned privacy body behind ${choiceLink ? "choice" : "privacy"} link retains separate ${visitorExcluded ? "visitor-excluded" : "governing"} document facet`, async () => {
    const text = `${visitorExcluded ? "This Policy applies to our customers, partners, and end-users. It does not cover our current and former employees, candidates, and website visitors. " : ""}${redirectedPolicyText.repeat(4)}`;
    const fixture = await startRedirectedPolicyRecoveryFixture({ policyText: text, policyTitle: "Clients Privacy Policy",
      policyLinkText: choiceLink ? "Do Not Sell or Share My Personal Information" : "Privacy Policy" });
    const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-choice-facet-"));
    try {
      const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
        scanStartedAtMs: Date.now(), internalBudgetMs: 8_000, discoveryMode: "fast",
        artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
      const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl && row.surfaceType === "privacy_policy");
      const choice = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl && row.surfaceType === "do_not_sell_or_share");
      assert.equal(privacy?.status, "fetched");
      assert.equal(privacy?.documentTextCoverage?.status, "complete");
      assert.equal(privacy?.documentRole, visitorExcluded ? "unknown" : "policy_document");
      assert.equal(privacy?.governingPolicySelection?.state, visitorExcluded ? "ineligible" : "primary");
      assert.equal(privacy?.governingPolicyBodyAssessment?.state, visitorExcluded ? "insufficient" : "substantive");
      if (choiceLink) {
        assert.equal(choice?.surfaceType, "do_not_sell_or_share");
        assert.equal(choice?.directlyLinkedFromScannedPage, true);
        assert.notEqual(privacy?.observationId, choice?.observationId);
      } else assert.equal(choice, undefined);
      if (visitorExcluded) {
        assert.ok(privacy?.documentRoleReasonCodes?.includes("policy_body_explicitly_excludes_website_visitors"));
        assert.deepEqual(privacy?.article13DisclosureSignals, []);
        assert.deepEqual(privacy?.gdprTransparencyTopicCandidates, []);
        assert.deepEqual(privacy?.retainedArticle13SectionEvidence, []);
      }
    } finally { await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
  });
}

test("a Privacy Policy link and marketing footer repetitions cannot establish a governing body", async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture({ policyTitle: "Cloud Security for Linux Web Servers",
    policyText: "Cloud Security is a comprehensive security suite for Linux web servers. Protect your website with malware scanning, firewall protection and server monitoring. Read our Privacy Policy, contact sales and start a free trial. ".repeat(15) });
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-marketing-"));
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 8_000, discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const surface = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl);
    assert.equal(surface?.governingPolicyBodyAssessment?.state, "insufficient");
    assert.equal(surface?.documentRole, "unknown");
    assert.equal(surface?.governingPolicySelection?.state, "ineligible");
    assert.deepEqual(surface?.article13DisclosureSignals, []);
  } finally { await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});

test("privacy document facet rejects URL-only, unowned, incomplete and marketing text", () => {
  const candidate = extractCandidates("https://example.test/", '<footer><a href="/clients-privacy-policy">Do Not Sell or Share My Personal Information</a></footer>', "")[0]!;
  const valid = { candidate, title: "Privacy Policy", text: redirectedPolicyText.repeat(4), targetRelationship: "target_controller" as const, completeTextRetentionAvailable: true };
  assert.ok(privacyDocumentCandidateFromRetainedBody(valid));
  assert.equal(privacyDocumentCandidateFromRetainedBody({ ...valid, title: "Security Services for Linux" }), undefined);
  assert.equal(privacyDocumentCandidateFromRetainedBody({ ...valid, targetRelationship: "third_party" }), undefined);
  assert.equal(privacyDocumentCandidateFromRetainedBody({ ...valid, completeTextRetentionAvailable: false }), undefined);
  assert.equal(privacyDocumentCandidateFromRetainedBody({ ...valid, text: "Our security suite protects cloud servers. Learn about our products and read our privacy policy. ".repeat(40) }), undefined);
  assert.equal(retainedPolicyExplicitlyExcludesWebsiteVisitors("This policy covers website visitors. It does not cover employees."), false);
  const privacyCandidate = privacyDocumentCandidateFromRetainedBody(valid)!;
  const excludedText = `This policy covers customers. It does not cover website visitors. ${valid.text}`;
  const body = assessGoverningPolicyBodyEvidence({ candidate: privacyCandidate, text: excludedText,
    title: valid.title, documentSubstance: assessPolicyDocumentSubstance({ surfaceType: "privacy_policy", title: valid.title, text: excludedText }),
    documentTextChars: excludedText.length, documentTextCoverageStatus: "complete", evidenceBoundObservedTopicCount: 4,
    substantiveDisclosureSignalCount: 4, targetRelationship: "target_controller" });
  assert.equal(body.state, "insufficient");
  assert.ok(body.reasonCodes.includes("policy_body_explicitly_excludes_website_visitors"));
  assert.equal(assessPolicyDocumentRoleForChildSelection(privacyCandidate, {fetchCandidates:[],observedChildCandidates:[]},
    {governingPolicyBodyAssessment:body,substantiveDisclosureSignalCount:4,evidenceBoundObservedTopicCount:4}).role, "unknown");
});

const irelandPolicyPage = "https://energizer.com/eu/ireland/";
const irelandBannerDestination = "https://energizergrouplegal.com/Energizer-Privacy-Notice-USA.html";
const irelandWebsiteNoticeScope = "This privacy notice applies to our website visitors in the European Economic Area.";

test("Ireland policy links preserve the exact footer anchor and banner within the bounded candidate order", () => {
  const destination = "https://legal.example/accessibility/privacy-notice/";
  const [urlHint, footer, banner] = extractCandidates(irelandPolicyPage,
    `<footer><a href="${destination}">Accessibility</a>
      <a href="${destination}" aria-label="Privacy Policy" title="External link">Legal</a></footer>
      <a href="${irelandBannerDestination}">Cookie Policy</a>`, "");
  assert.ok(urlHint && footer && banner);
  const observed = (candidate: typeof footer, selector: string) => ({
    ...candidate, selector, linkVisibility: "visible" as const, accessibleNameSource: "text" as const,
    linkSourcePageUrl: irelandPolicyPage,
  });
  const distinctLookalike = { ...observed(urlHint, "#accessibility"), normalizedUrl: destination + "other/" };
  const combined = dedupeCandidates([observed(urlHint, "#duplicate"), footer, observed(footer, "#privacy")]);
  assert.equal(combined.length, 1);
  assert.equal(combined[0]?.linkText, "Privacy Policy");
  assert.equal(combined[0]?.selector, "#privacy");
  const renderedBanner = observed(banner, "#cookie-policy");
  const candidates = [distinctLookalike, renderedBanner, ...combined];
  for (const selected of [
    deterministicFetchFallback(candidates),
    prioritizePolicyCandidateEvaluation(candidates),
    capPolicyCandidatesWithSurfaceDiversity(candidates, 2),
  ]) assert.deepEqual(selected.slice(0, 2).map(row => row.selector), ["#privacy", "#cookie-policy"]);
});

test("Ireland policy links require complete, owned privacy content and an applicable website scope behind the banner", () => {
  const [link] = extractCandidates(irelandPolicyPage, `<a href="${irelandBannerDestination}">Cookie Policy</a>`, "");
  assert.ok(link);
  const candidate = { ...link, linkSourcePageUrl: irelandPolicyPage, linkVisibility: "visible" as const, accessibleNameSource: "text" as const };
  const title = "Energizer Privacy Notice";
  const disclosures = redirectedPolicyText.repeat(4);
  const brandBinding = "Energizer Holdings is the data controller for personal data collected through the Energizer website.";
  const validText = `${irelandWebsiteNoticeScope} ${brandBinding} ${disclosures}`;
  const evaluate = (text: string, documentTitle = title, completeTextRetentionAvailable = true, scannedPageUrl = irelandPolicyPage) => {
    const ownership = classifyPolicyDocumentOwnership({
      targetUrl: scannedPageUrl, documentUrl: irelandBannerDestination, documentTitle, text,
      linkSourcePageUrl: candidate.linkSourcePageUrl, directlyLinkedFromScannedPage: true,
    });
    return privacyDocumentCandidateFromRetainedBody({
      candidate, scannedPageUrl, title: documentTitle, text, completeTextRetentionAvailable, ...ownership,
    });
  };
  assert.equal(evaluate(validText)?.deterministicSurfaceType, "privacy_policy");
  assert.equal(evaluate(validText.replace(irelandWebsiteNoticeScope,
    "This privacy notice applies to our website visitors in Ireland."))?.linkText, "Cookie Policy");
  assert.equal(evaluate(validText, title, false), undefined);
  assert.equal(evaluate(validText, title, true, "https://energizer.com/"), undefined);
  assert.equal(evaluate(validText.replace(brandBinding, "Independent Media is the data controller."), "Independent Media Privacy Notice"), undefined);
  assert.equal(evaluate(validText, "Energizer Accessibility Statement"), undefined);
  for (const scope of [
    "Residents of the EU may have additional rights under the GDPR.",
    "This privacy notice applies to website visitors in the United States. Residents in Ireland can contact our EU representative.",
    "This privacy notice applies only to U.S. website visitors. " + irelandWebsiteNoticeScope,
    "This privacy notice covers website visitors in the EEA except Ireland.",
    "This privacy notice applies to our website users. We host backups in the European Union.",
  ]) assert.equal(evaluate(`${scope} ${brandBinding} ${disclosures}`), undefined, scope);
});

for (const applicable of [true, false]) {
  test(`Ireland policy links retain the observed link and ${applicable ? "verify" : "withhold"} the privacy document through the scanner`, async () => {
    const requests: string[] = [];
    const footerPath = "/legal/website-notice";
    const bannerPath = "/legal/Energizer-Privacy-Notice-USA.html";
    const accessibilityPath = "/accessibility/privacy-notice";
    const server = createServer((request, response) => {
      const pathname = new URL(request.url ?? "/", "http://fixture.test").pathname;
      requests.push(pathname);
      response.setHeader("content-type", "text/html; charset=utf-8");
      if (pathname === "/") {
        response.writeHead(302, { location: "/eu/ireland/" }).end();
      } else if (pathname === "/eu/ireland/") {
        response.end(`<!doctype html><html lang="en"><title>Fixture Ireland</title>
          <main style="height:1800px"><h1>Fixture Ireland</h1></main>
          <aside class="osano-cm-dialog"><a href="${bannerPath}">Cookie Policy</a>
          <button onclick="fetch('/drawer-opened')">Storage Preferences</button></aside>
          <footer><a href="${accessibilityPath}">Accessibility</a><a aria-label="Privacy Policy" href="${footerPath}">Legal</a></footer>
          </html>`);
      } else if ([footerPath, bannerPath].includes(pathname)) {
        const scope = applicable ? irelandWebsiteNoticeScope :
          "This privacy notice applies exclusively to website visitors in the United States. Visitors in the EEA may have rights under the GDPR.";
        response.end(`<!doctype html><html lang="en"><title>Fixture Privacy Notice</title>
          <main><h1>Fixture Privacy Notice</h1><p>${scope}</p><p>${redirectedPolicyText.repeat(4)}</p></main></html>`);
      } else if (pathname === accessibilityPath) {
        response.end("<title>Accessibility Statement</title><main><h1>Accessibility</h1><p>We provide an accessible site.</p></main>");
      } else {
        response.writeHead(404).end("Not found");
      }
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-ireland-policy-links-"));
    try {
      const result = await policySurfaceScanner({
        url: baseUrl + "/", normalizedUrl: baseUrl + "/",
        region: process.env.CERTSCORE_OFFLINE_POLICY_REGION ?? "eu-west-1",
        scanStartedAtMs: Date.now(), internalBudgetMs: 8_000, discoveryMode: "fast",
        artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      });
      assert.ok(requests.indexOf(footerPath) >= 0 && requests.indexOf(footerPath) < requests.indexOf(accessibilityPath), requests.join(", "));
      assert.ok(!requests.includes("/drawer-opened"));
      const footer = result.policySurfaceObservations.find(row => row.normalizedUrl === baseUrl + footerPath);
      assert.equal(footer?.linkText, "Privacy Policy");
      assert.equal(footer?.linkSourcePageUrl, baseUrl + "/eu/ireland/");
      assert.equal(footer?.documentEvaluationState, applicable ? "usable" : "insufficient");
      const banner = result.policySurfaceObservations.find(row => row.normalizedUrl === baseUrl + bannerPath && row.surfaceType === "cookie_policy");
      assert.equal(banner?.linkText, "Cookie Policy");
      assert.equal(banner?.linkVisibility, "visible");
      assert.notEqual(banner?.documentEvaluationState, "usable");
      const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === baseUrl + bannerPath && row.surfaceType === "privacy_policy");
      assert.equal(privacy?.documentEvaluationState, applicable ? "usable" : undefined);
      if (applicable) {
        assert.equal(privacy?.governingPolicyBodyAssessment?.state, "substantive");
        assert.equal(privacy?.documentTextCoverage?.status, "complete");
      }
    } finally {
      server.close();
      server.closeAllConnections();
      await once(server, "close");
      await rm(tempRoot, { recursive: true, force: true });
    }
  });
}

test("ordinary policy discovery preserves footer CMP config as a declared hint", () => {
  const candidates = extractCandidates("https://security.example/", '<footer><script>window.didomiConfig = {"app":{"privacyPolicyURL":"/config-only-privacy"}};</script></footer>', "");
  const config = candidates.find(row => row.normalizedUrl === "https://security.example/config-only-privacy");
  assert.equal(config?.discoveryMethod, "deterministic_keyword_match");
  assert.equal(config?.clickable, false);
  assert.equal(config?.cmpDiscovery?.[0]?.source, "cmp_config");
});

for (const renderedBlocked of [false, true]) {
test(`policySurfaceScanner ${renderedBlocked ? "rejects blocked-page footer routes" : "preserves positive footer policy routes"} when later rendered readiness stalls`, async () => {
  const fixture = await startRedirectedPolicyRecoveryFixture({ renderedBlocked, footerConfig: true });
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-footer-checkpoint-"));
  const browser = await chromium.launch({ headless: true });
  const originalNewContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const context = await originalNewContext(...args);
    const originalNewPage = context.newPage.bind(context);
    context.newPage = async () => {
      const page = await originalNewPage();
      page.waitForFunction = (async () => {
        await page.waitForTimeout(12_000);
        throw new Error("Fixture stalled readiness");
      }) as typeof page.waitForFunction;
      return page;
    };
    return context;
  };
  try {
    const result = await policySurfaceScanner({ url: fixture.targetUrl, normalizedUrl: fixture.targetUrl,
      scanStartedAtMs: Date.now(), internalBudgetMs: 6_000, discoveryMode: "fast", browser,
      artifactWriter: await createArtifactWriter(tempRoot), nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const privacy = result.policySurfaceObservations.find(row => row.normalizedUrl === fixture.policyUrl);
    if (renderedBlocked) {
      assert.equal(privacy, undefined, "A denied rendered page must not provide a policy checkpoint");
      assert.equal(fixture.requests.includes("/canonical/security-privacy/"), false);
    } else {
      assert.equal(privacy?.status, "fetched");
      assert.equal(privacy?.linkObservationState, "observed");
      assert.equal(privacy?.linkSourcePageUrl, `${fixture.baseUrl}/canonical/`);
    }
    assert.equal(fixture.requests.includes("/config-only-privacy"), false,
      "A script/config hint is not an observed footer anchor checkpoint");
    assert.equal(result.policySurfaceObservations.some(row => row.normalizedUrl.endsWith("/config-only-privacy")), false);
    assert.equal(result.privacyChoiceInspection, undefined,
      "A positive checkpoint must never assert complete privacy-choice inspection");
    assert.ok(result.moduleRun.timingBreakdown?.some(row => row.label === "rendered discovery: policy link readiness" && row.detail.includes("still pending")));
    assert.equal(result.policySurfaceObservations.some(row => row.normalizedUrl === `${fixture.baseUrl}/canonical/` && row.status === "fetched"), false);
  } finally { await browser.close(); await fixture.close(); await rm(tempRoot, { recursive: true, force: true }); }
});
}

test("policySurfaceScanner uses common-path fallback when homepage fetch fails", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-scan-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const targetUrl = `${server.baseUrl}/blocked-homepage?secret-token=must-not-be-retained`;
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 5_000,
      artifactWriter,
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const fallback = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${server.baseUrl}/privacy`
    );

    assert.equal(result.moduleRun.status, "completed");
    assert.ok(fallback);
    assert.equal(fallback.surfaceType, "privacy_policy");
    assert.equal(result.moduleRun.errors.length, 0);
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.equal(diagnostics.artifactVersion, "policy_surface_capture_diagnostics.v2");
    assert.equal(diagnostics.homepageFetch?.ok, false);
    assert.equal(diagnostics.homepageFetch?.httpStatus, 404);
    assert.equal(diagnostics.homepageFetch?.failureReason, "http_error");
    assert.doesNotMatch(JSON.stringify(diagnostics.homepageFetch), /secret-token|must-not-be-retained/);
    assert.equal(
      diagnostics.failedFetches.some((failure) =>
        failure.stage === "homepage" &&
        failure.httpStatus === 404 &&
        failure.failureReason === "http_error"
      ),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("homepage-failed common-path")),
      true,
    );
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner keeps failed guessed paths coverage-limited after homepage failure", async () => {
  const server = createServer((_request, response) => {
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><html><body><h1>Not found</h1></body></html>");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://127.0.0.1:${address.port}/missing-homepage`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-failed-guesses-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 5_000,
      artifactWriter,
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });

    assert.equal(result.moduleRun.status, "partial");
    assert.equal(
      result.policySurfaceObservations.some((observation) =>
        observation.status === "observed" ||
        observation.status === "fetched" ||
        observation.linkObservationState === "observed"
      ),
      false,
    );
    assert.match(result.moduleRun.errors.join(" "), /only failed or skipped candidates/i);
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner bounds a Ford-like stalled homepage fetch and continues rendered discovery", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-scan-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const startedAt = Date.now();
    const result = await policySurfaceScanner({
      url: `${server.baseUrl}/stalled-policy-homepage`,
      normalizedUrl: `${server.baseUrl}/stalled-policy-homepage`,
      scanStartedAtMs: startedAt,
      internalBudgetMs: 10_000,
      artifactWriter,
      discoveryMode: "fast",
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const elapsedMs = Date.now() - startedAt;
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    const homepageTiming = result.moduleRun.timingBreakdown?.find((timing) => timing.label === "homepage fetch");
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${server.baseUrl}/stalled-policy-homepage/privacy`
    );

    assert.equal(POLICY_HOMEPAGE_FETCH_TIMEOUT_MS, 5_000);
    assert.ok((homepageTiming?.durationMs ?? 0) >= 4_500);
    assert.ok((homepageTiming?.durationMs ?? Infinity) < 6_500);
    assert.ok(elapsedMs < 12_000, `expected bounded fallback completion; elapsed=${elapsedMs}`);
    assert.equal(diagnostics.homepageFetch?.failureReason, "timeout");
    assert.equal(diagnostics.homepageFetch?.ok, false);
    assert.equal(privacy?.status, "fetched");
    assert.equal(privacy?.surfaceType, "privacy_policy");
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner stops redundant rendered discovery after a fresh prior index retains the governing child", async () => {
  let renderedPrivacyRequestedAt = 0;
  const server = createServer((request, response) => {
    const requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
    const isDirectScannerRequest = /^ConsentCheckBot\//.test(request.headers["user-agent"] ?? "");
    if (requestUrl.pathname === "/en-emea") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><head><title>English EMEA Privacy Policy</title></head><body><main>
        <h1>Privacy Policy</h1>
        <p>Example Media Company is the data controller for this service. Contact privacy@example.test.</p>
        <p>This policy applies to the websites and services that our group operates in Europe.</p>
        <p>We process account, device, and usage data to provide services, secure the site, and personalize content. Our legal bases include contract and legitimate interests.</p>
        <p>Service providers and advertising partners may receive information for these purposes.</p>
        <p>We retain account records for seven years and delete other information when it is no longer needed.</p>
        <p>You may access, rectify, erase, restrict, object to processing, and port your personal data.</p>
        <p>International transfers outside the EEA use standard contractual clauses. You may complain to your supervisory authority.</p>
        <p>We collect account details, subscription records, device identifiers, approximate location, service interactions, viewing preferences, and support correspondence when you use the service. We use this information to deliver requested features, authenticate accounts, prevent fraud, maintain security, provide customer support, measure service performance, and improve the reliability of our products.</p>
        <p>Depending on the activity, processing is based on performance of a contract, compliance with legal obligations, consent where requested, and our legitimate interests in operating, securing, and improving the service. Recipients can include hosting providers, payment processors, analytics suppliers, customer-support providers, professional advisers, advertising partners where permitted, and affiliated companies that support the purposes described in this notice.</p>
        <p>Retention periods depend on the type of record and the reason it was collected. Account and transaction records may be retained for seven years where tax or accounting rules require it, security logs are retained for a shorter defined period, and support correspondence is deleted when it is no longer needed. We periodically review retained information and erase or anonymize it when the applicable purpose and legal requirements expire.</p>
        <p>People in the European Economic Area may request access, correction, deletion, restriction, portability, or objection, and may withdraw consent without affecting earlier processing. Requests can be submitted to the privacy office identified above. Cross-border transfers use adequacy decisions or the European Commission standard contractual clauses, together with supplementary safeguards where appropriate.</p>
        ${`<p>This notice also explains how privacy requests are verified, how authorized representatives may act, how appeals are reviewed, how material policy updates are communicated, and how users can contact the controller or data protection officer. We maintain organizational and technical safeguards appropriate to the nature of the information and periodically review service-provider access, retention schedules, transfer safeguards, and incident-response controls.</p>`.repeat(3)}
      </main></body></html>`);
      return;
    }
    if (requestUrl.pathname === "/fr-emea") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end("<!doctype html><html lang='fr'><body><h1>Politique de Confidentialité</h1><p>Document régional non sélectionné.</p></body></html>");
      return;
    }
    if (isDirectScannerRequest) {
      response.writeHead(403, { "content-type": "text/plain" });
      response.end("blocked direct request");
      return;
    }
    if (requestUrl.pathname === "/privacy") {
      renderedPrivacyRequestedAt = Date.now();
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><head><title>Privacy Policy</title></head><body><main>
        <h1>Regional Privacy Policies</h1>
        <p>Select the privacy policy for your language and region.</p>
        <a href="/en-emea">English (Europe) Privacy Policy</a>
        <a href="/fr-emea">Français (Europe) Politique de Confidentialité</a>
      </main></body></html>`);
      return;
    }
    if (requestUrl.pathname === "/") {
      setTimeout(() => {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end("<!doctype html><html><body><main><h1>News</h1></main><footer><a href='/privacy'>Privacy Policy</a></footer></body></html>");
      }, 12_000);
      return;
    }
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("not found");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://127.0.0.1:${address.port}/`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-parallel-recovery-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const startedAt = Date.now();
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: startedAt,
      internalBudgetMs: 15_000,
      region: "eu-west-1",
      artifactWriter,
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
      policySurfaceSeeds: [{
        confidence: 0.95,
        hintType: "privacy_policy",
        source: "prior_scan_hint",
        sourceCompletedAt: new Date(startedAt - 24 * 60 * 60 * 1_000).toISOString(),
        sourceScanId: "prior-policy-index",
        url: `${targetUrl}privacy`,
      }],
    });
    const elapsedMs = Date.now() - startedAt;
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" && observation.normalizedUrl === `${targetUrl}en-emea`
    );
    const policyIndex = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" && observation.normalizedUrl === `${targetUrl}privacy`
    );

    assert.equal(result.moduleRun.status, "completed");
    assert.ok(privacy, JSON.stringify(result.policySurfaceObservations.map((observation) => ({
      documentRole: observation.documentRole,
      linkText: observation.linkText,
      matchedLocale: observation.matchedLocale,
      normalizedUrl: observation.normalizedUrl,
      selectionReasonCodes: observation.selectionReasonCodes,
      status: observation.status,
    }))));
    assert.equal(policyIndex?.documentRole, "policy_index", JSON.stringify(result.policySurfaceObservations.map(row=>({url:row.normalizedUrl,status:row.status,role:row.documentRole,parent:row.parentSurfaceUrl,reason:row.selectionReasonCodes}))));
    assert.equal(privacy.documentRole, "policy_document");
    assert.equal(privacy.selectionReasonCodes?.includes("scan_region_policy_route_match"), true);
    assert.equal(privacy.surfaceType, "privacy_policy");
    assert.equal(privacy.httpStatus, 200);
    assert.ok(renderedPrivacyRequestedAt > 0);
    assert.ok(elapsedMs < 10_000, `expected prior-seed recovery to avoid the redundant rendered-homepage wait; elapsed=${elapsedMs}`);
    assert.equal(diagnostics.renderedCandidateCount, 0);
    assert.equal(diagnostics.commonPathFallbackUsed, true);
    assert.equal(diagnostics.corePolicySurfaceRetained, true);
    assert.equal(
      diagnostics.failedFetches.some((failure) =>
        failure.stage === "candidate_direct" &&
        failure.candidateUrl === `${targetUrl}privacy` &&
        failure.httpStatus === 403
      ),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) =>
        timing.label === "homepage-failed rendered discovery superseded"
      ),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) =>
        timing.label.includes("homepage-failed speculative common-path recovery")
      ),
      true,
    );
    const policyTextArtifactFiles = (await readdir(tempRoot))
      .filter((fileName) => fileName.startsWith("policy_surface_text_") && fileName.endsWith(".txt"));
    const referencedPolicyTextArtifactFiles = new Set(result.policySurfaceObservations.flatMap((observation) =>
      observation.artifactRefs
        .filter((artifactRef) => artifactRef.artifactId.startsWith("policy_surface_text_"))
        .map((artifactRef) => path.basename(artifactRef.path))
    ));
    assert.ok(policyTextArtifactFiles.length >= 2);
    assert.deepEqual(
      policyTextArtifactFiles.filter((fileName) => !referencedPolicyTextArtifactFiles.has(fileName)),
      [],
      "every retained policy-text artifact must be bound to a canonical policy observation",
    );
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner keeps core common paths when Nano ranks only secondary controls after homepage failure", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-scan-"));
  let commonPathRanked = false;
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      const secondary = input.candidates
        .filter((candidate) =>
          candidate.discoveryMethod === "guessed_common_path" &&
          (candidate.normalizedUrl.endsWith("/privacy-choices") || candidate.normalizedUrl.endsWith("/cookie-settings"))
        )
        .slice(0, 2);
      if (secondary.length > 0) {
        commonPathRanked = true;
      }
      return {
        assistId: input.assistId,
        rankedCandidates: secondary.map((candidate, index) => ({
          candidateId: candidate.candidateId,
          likelySurfaceType: candidate.normalizedUrl.endsWith("/cookie-settings")
            ? "cookie_settings"
            : "your_privacy_choices",
          shouldFetch: true,
          priorityRank: index + 1,
          confidence: 0.92,
          reason: "Mock Nano ranked secondary consent controls before core policy paths.",
        })),
      };
    },
  };

  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const result = await policySurfaceScanner({
      url: `${server.baseUrl}/blocked-homepage`,
      normalizedUrl: `${server.baseUrl}/blocked-homepage`,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 5_000,
      artifactWriter,
      nanoAssistProvider,
    });

    const fetchedCorePolicy = result.policySurfaceObservations
      .filter((observation) => observation.status === "fetched")
      .some((observation) =>
        observation.surfaceType === "privacy_policy" &&
        observation.discoveryMethod === "guessed_common_path"
      );

    assert.equal(commonPathRanked, true);
    assert.equal(fetchedCorePolicy, true);
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("homepage-failed common-path")),
      true,
    );
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner keeps its owned browser for policy recovery after discovery times out", async (t) => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-discovery-timeout-"));
  const launch = chromium.launch.bind(chromium);
  let launches = 0;
  let contexts = 0;
  let discoveryClosed = false;
  let browserClosedBeforeRecovery = false;
  let ownedBrowser: Browser | undefined;
  t.mock.method(chromium, "launch", async (options) => {
    launches++;
    const browser = ownedBrowser = await launch(options);
    const newContext = browser.newContext.bind(browser);
    t.mock.method(browser, "newContext", async (contextOptions) => {
      const index = contexts++;
      if (index > 0) browserClosedBeforeRecovery ||= !browser.isConnected();
      const context = await newContext(contextOptions);
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin !== server.baseUrl) return route.abort("blockedbyclient");
        if (url.pathname === "/browser-visible-policy-homepage") return route.fulfill({
          status: 200, contentType: "text/html", body: `<html><body><main>${publisherPolicyText}</main>
            <footer><a href="/browser-visible-policy-homepage/privacy">Privacy Policy</a></footer></body></html>`,
        });
        return route.fallback();
      });
      if (index === 0) {
        context.once("close", () => { discoveryClosed = true; });
        const newPage = context.newPage.bind(context);
        t.mock.method(context, "newPage", async () => {
          const page = await newPage();
          // Stall readiness after the positive footer checkpoint, matching the
          // retained CNN sequence without contacting CNN or any external site.
          t.mock.method(page, "waitForFunction", () => new Promise((_resolve, reject) => {
            context.once("close", () => reject(new Error("Discovery context closed")));
          }));
          return page;
        });
      }
      return context;
    });
    return browser;
  });
  try {
    const url = `${server.baseUrl}/browser-visible-policy-homepage`;
    const result = await policySurfaceScanner({ url, normalizedUrl: url, scanStartedAtMs: Date.now(),
      internalBudgetMs: 2_500, discoveryMode: "fast", artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider() });
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.ok(result.moduleRun.timingBreakdown?.some(timing => timing.label === "rendered discovery: policy link readiness" &&
      timing.detail.includes("still pending")), "Exercise the soft timeout after retaining the observed link");
    assert.equal(discoveryClosed, true, "Timed-out discovery context is closed");
    assert.equal(browserClosedBeforeRecovery, false, "Recovery must not reuse a closed browser");
    assert.equal(launches, 1, "Recovery reuses the original browser without relaunching");
    assert.ok(contexts >= 2, "Recovery uses a fresh context after discovery cancellation");
    assert.ok(result.policySurfaceObservations.some(observation => observation.status === "fetched" &&
      observation.normalizedUrl === `${url}/privacy` && observation.httpStatus === 200));
    assert.ok(diagnostics.failedFetches.some(failure => failure.stage === "candidate_direct" && failure.httpStatus === 403));
    assert.ok(diagnostics.funnel.renderedRecoverySuccesses >= 1);
    assert.equal(ownedBrowser?.isConnected(), false, "Final cleanup still closes the owned browser");
  } finally {
    await ownedBrowser?.close();
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner uses rendered footer links before common-path fallback when homepage fetch is blocked", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-scan-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const defaultNanoProvider = createDefaultMockNanoPolicyAssistProvider();
    const classificationOrder: string[] = [];
    const nanoAssistProvider: PolicyNanoAssistProvider = {
      async classifyLinks(input) {
        const classificationKind = input.candidates.every((candidate) =>
          candidate.discoveryMethod === "guessed_common_path"
        ) ? "common_path" : "rendered";
        classificationOrder.push(classificationKind);
        assert.equal(classificationKind, "rendered",
          "Observed routes own the ranking call before any common-path fallback is needed");
        assert.ok(input.candidates.some(candidate =>
          candidate.normalizedUrl === `${server.baseUrl}/browser-visible-policy-homepage/privacy` &&
          candidate.clickable && candidate.discoveryMethod !== "guessed_common_path"),
        "Ranking consumes the actual observed policy route");
        return defaultNanoProvider.classifyLinks!(input);
      },
    };
    const result = await policySurfaceScanner({
      url: `${server.baseUrl}/browser-visible-policy-homepage`,
      normalizedUrl: `${server.baseUrl}/browser-visible-policy-homepage`,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 7_000,
      artifactWriter,
      nanoAssistProvider,
    });
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${server.baseUrl}/browser-visible-policy-homepage/privacy`
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.equal(result.moduleRun.status, "completed");
    assert.ok(privacy);
    assert.equal(privacy.surfaceType, "privacy_policy");
    assert.equal(diagnostics.renderedCandidateCount > 0, true);
    assert.equal(diagnostics.commonPathFallbackUsed, false);
    assert.deepEqual(classificationOrder, ["rendered"],
      "Successful observed recovery uses one ranking call and no speculative common-path ranking");
    assert.equal(
      diagnostics.candidateSummary.some((candidate) =>
        candidate.normalizedUrl === `${server.baseUrl}/browser-visible-policy-homepage/privacy`
      ),
      true,
    );
    assert.equal(privacy.httpStatus, 200);
    assert.equal(privacy.observedTopics.includes("data_retention"), true);
    assert.equal(
      diagnostics.failedFetches.some((failure) =>
        failure.stage === "candidate_direct" &&
        failure.httpStatus === 403 &&
        failure.failureReason === "http_error"
      ),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("homepage-failed rendered discovery")),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) =>
        timing.label.includes("homepage-failed deterministic rendered fetch group")
      ),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy rendered fetch fallback")),
      true,
    );
    assert.equal(diagnostics.funnel.renderedRecoveryAttempts >= 1, true);
    assert.equal(diagnostics.funnel.renderedRecoverySuccesses >= 1, true);
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner retains committed policy evidence when unrelated resources delay DOMContentLoaded", async () => {
  const policyText = Array.from({ length: 18 }, () => [
    "Example Media is the data controller and can be contacted at privacy@example.test.",
    "We process personal data for service delivery, analytics, security, and advertising using consent, contract, legal obligation, and legitimate interests.",
    "Recipients include service providers and affiliates, records are retained only as necessary, and international transfers use approved safeguards.",
    "You may request access, correction, deletion, restriction, portability, or objection and may complain to a supervisory authority.",
  ].join(" ")).join(" ");
  const server = createServer((request, response) => {
    const requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
    const isDirectScannerRequest = /^ConsentCheckBot\//.test(request.headers["user-agent"] ?? "");
    if (isDirectScannerRequest) {
      response.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
      response.end("direct request blocked");
      return;
    }
    if (requestUrl.pathname === "/slow-policy-resource.js") {
      const timer = setTimeout(() => {
        if (response.destroyed) return;
        response.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
        response.end("window.__slowPolicyResourceLoaded = true;");
      }, 10_000);
      response.on("close", () => clearTimeout(timer));
      return;
    }
    if (requestUrl.pathname === "/committed-policy-homepage/privacy") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><head><title>Privacy Policy</title></head><body>
        <main><h1>Privacy Policy</h1><p>${policyText}</p></main>
        <script src="/slow-policy-resource.js"></script>
      </body></html>`);
      return;
    }
    if (requestUrl.pathname === "/committed-policy-homepage") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><head><title>News</title></head><body>
        <main>Rendered publisher homepage.</main>
        <footer><a href="/committed-policy-homepage/privacy">Privacy Policy</a></footer>
        <script src="/slow-policy-resource.js"></script>
      </body></html>`);
      return;
    }
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("not found");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://127.0.0.1:${address.port}/committed-policy-homepage`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-committed-document-"));

  try {
    const startedAt = Date.now();
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: startedAt,
      internalBudgetMs: 12_000,
      discoveryMode: "fast",
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${targetUrl}/privacy`
    );

    assert.ok(privacy, JSON.stringify(result.policySurfaceObservations, null, 2));
    assert.equal(privacy.httpStatus, 200);
    assert.equal(privacy.documentEvaluationState, "usable");
    assert.match(privacy.textExcerpt ?? "", /data controller/i);
    assert.ok(Date.now() - startedAt < 10_000, "policy recovery must remain inside the existing bounded lane budget");
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner uses rendered policy document fallback when direct policy fetch times out", async () => {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-scan-"));
  try {
    const artifactWriter = await createArtifactWriter(tempRoot);
    const result = await policySurfaceScanner({
      url: `${server.baseUrl}/browser-timeout-policy-homepage`,
      normalizedUrl: `${server.baseUrl}/browser-timeout-policy-homepage`,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 12_000,
      artifactWriter,
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${server.baseUrl}/browser-timeout-policy-homepage/privacy`
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.ok(privacy);
    assert.equal(privacy.surfaceType, "privacy_policy");
    assert.equal(privacy.httpStatus, 200);
    assert.match(privacy.textExcerpt ?? "", /controller for this service/i);
    assert.equal(
      diagnostics.failedFetches.some((failure) =>
        failure.stage === "candidate_direct" &&
        failure.failureReason === "timeout" &&
        failure.candidateUrl === `${server.baseUrl}/browser-timeout-policy-homepage/privacy`
      ),
      true,
    );
    assert.equal(
      result.moduleRun.timingBreakdown?.some((timing) => timing.label.includes("policy rendered fetch fallback")),
      true,
    );
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("rendered policy fallback retains a substantive semantic article instead of page chrome", async () => {
  const policyText = [
    "Cookies Notice",
    "The data controller uses operational cookies to provide the service and advertising cookies only for the purposes described here.",
    "We process device information and personal data based on consent, contract, legal obligations, and legitimate interests.",
    "Recipients include service providers, analytics providers, advertising partners, and affiliated companies.",
    "Advertising cookie choices can be changed at any time through the privacy preferences page.",
    "Cookie identifiers are retained for defined periods and then deleted.",
    "You may request access, correction, deletion, restriction, portability, or object to processing.",
    "International transfers use adequacy decisions or standard contractual clauses.",
    "Contact privacy@example.test or lodge a complaint with a supervisory authority.",
  ].join(" ");
  const pageChrome = "Products Orders Help Account Careers Locations Terms Support ".repeat(40);
  const server = createServer((request, response) => {
    const requestUrl = new URL(request.url ?? "/", "http://fixture.test");
    if (requestUrl.pathname === "/delayed-rendered-cookie-homepage") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><body>
        <main>Fixture homepage.</main>
        <footer><a href="/delayed-rendered-cookie-homepage/cookies">Cookies Notice</a></footer>
      </body></html>`);
      return;
    }
    if (requestUrl.pathname === "/delayed-rendered-cookie-homepage/cookies") {
      if (request.headers["sec-fetch-mode"] !== "navigate") {
        response.writeHead(503, { "content-type": "text/html; charset=utf-8" });
        response.end("<!doctype html><html><body><main>Cookies Notice temporarily unavailable.</main></body></html>");
        return;
      }
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><body>
        <header>${pageChrome}</header>
        <div id="article-root"></div>
        <footer>${pageChrome}</footer>
        <script>
          setTimeout(() => {
            document.getElementById("article-root").innerHTML = '<article><h1>Cookies Notice</h1><p>${policyText}</p></article>';
          }, 1000);
        </script>
      </body></html>`);
      return;
    }
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("not found");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const targetUrl = `http://127.0.0.1:${address.port}/delayed-rendered-cookie-homepage`;
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-delayed-article-"));

  try {
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 12_000,
      artifactWriter: await createArtifactWriter(tempRoot),
      nanoAssistProvider: createDefaultMockNanoPolicyAssistProvider(),
    });
    const cookies = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${targetUrl}/cookies`
    );

    assert.ok(cookies, JSON.stringify(result.policySurfaceObservations, null, 2));
    assert.equal(cookies.documentEvaluationState, "usable");
    assert.match(cookies.textExcerpt ?? "", /advertising cookie choices can be changed/i);
    assert.doesNotMatch(cookies.textExcerpt ?? "", /^Products Orders Help Account/);
  } finally {
    server.close();
    await once(server, "close");
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("policySurfaceScanner falls back to common paths when Nano declines observed generic links", async () => {
  let classifyCalls = 0;
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      classifyCalls += 1;
      const fallback = input.candidates.find((candidate) =>
        candidate.discoveryMethod === "guessed_common_path" &&
        candidate.normalizedUrl.endsWith("/privacy"),
      );
      if (!fallback) {
        return { assistId: input.assistId, rankedCandidates: [] };
      }
      return {
        assistId: input.assistId,
        rankedCandidates: [{
          candidateId: fallback.candidateId,
          likelySurfaceType: "privacy_policy",
          shouldFetch: true,
          priorityRank: 1,
          confidence: 0.94,
          reason: "Fallback common privacy path after generic observed links were declined.",
        }],
      };
    },
  };

  await withPolicyScan("policy-generic-links", async ({ result, baseUrl }) => {
    const fallback = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${baseUrl}/privacy`,
    );

    assert.equal(classifyCalls, 2);
    assert.ok(fallback);
    assert.equal(fallback.surfaceType, "privacy_policy");
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner does not let Nano upgrade generic links without direct policy evidence", async () => {
  let classifyCalls = 0;
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      classifyCalls += 1;
      const generic = input.candidates.find((candidate) =>
        candidate.normalizedUrl.endsWith("/products")
      );
      if (generic) {
        return {
          assistId: input.assistId,
          rankedCandidates: [{
            candidateId: generic.candidateId,
            likelySurfaceType: "privacy_policy",
            shouldFetch: true,
            priorityRank: 1,
            confidence: 0.96,
            reason: "Mock Nano incorrectly upgraded a generic product link.",
          }],
        };
      }

      const fallback = input.candidates.find((candidate) =>
        candidate.discoveryMethod === "guessed_common_path" &&
        candidate.normalizedUrl.endsWith("/privacy"),
      );
      return {
        assistId: input.assistId,
        rankedCandidates: fallback
          ? [{
              candidateId: fallback.candidateId,
              likelySurfaceType: "privacy_policy",
              shouldFetch: true,
              priorityRank: 1,
              confidence: 0.94,
              reason: "Fallback common privacy path after generic observed links were rejected.",
            }]
          : [],
      };
    },
  };

  await withPolicyScan("policy-generic-links", async ({ result, baseUrl }) => {
    const genericUpgrade = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/products` &&
      observation.surfaceType === "privacy_policy"
    );
    const fallback = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${baseUrl}/privacy` &&
      observation.surfaceType === "privacy_policy"
    );

    assert.equal(classifyCalls, 2);
    assert.equal(genericUpgrade, undefined);
    assert.ok(fallback);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner ignores external powered-by attribution links as policy surfaces", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      return {
        assistId: input.assistId,
        rankedCandidates: input.candidates
          .filter((candidate) => candidate.deterministicSurfaceType !== "unknown")
          .map((candidate, index) => ({
            candidateId: candidate.candidateId,
            likelySurfaceType: candidate.deterministicSurfaceType,
            shouldFetch: true,
            priorityRank: index + 1,
            confidence: Math.max(0.8, candidate.deterministicScore),
            reason: "Rank deterministic policy candidates.",
          })),
      };
    },
  };

  await withPolicyScan("policy-powered-by-attribution", async ({ result, baseUrl }) => {
    const attribution = result.policySurfaceObservations.find((observation) =>
      (observation.normalizedUrl ?? observation.url).includes("onetrust.com/products/cookie-consent")
    );
    const privacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/privacy`
    );

    assert.equal(attribution, undefined);
    assert.ok(privacy);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner does not follow third-party privacy policy links from fetched policy pages", async () => {
  await withPolicyScan("policy-secondary-third-party-links", async ({ result, baseUrl }) => {
    const firstPartyCookie = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "cookie_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/cookies`
    );
    const thirdPartyPolicies = result.policySurfaceObservations.filter((observation) =>
      /facebook\.com\/privacy|linkedin\.com\/legal\/privacy-policy/i.test(observation.normalizedUrl ?? observation.url)
    );

    assert.ok(firstPartyCookie);
    assert.deepEqual(thirdPartyPolicies, []);
  }, { enableNanoPolicyAssist: true, internalBudgetMs: 20_000 });
});

test("policySurfaceScanner ignores external URL-only body privacy links as policy surfaces", async () => {
  await withPolicyScan("policy-homepage-external-url-only-policy-links", async ({ result, baseUrl }) => {
    const firstPartyPrivacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.surfaceType === "privacy_policy" &&
      observation.normalizedUrl === `${baseUrl}/policies/privacy`
    );
    const rawExternalPolicies = result.policySurfaceObservations.filter((observation) =>
      /facebook\.com\/privacy|linkedin\.com\/legal\/privacy-policy/i.test(observation.normalizedUrl ?? observation.url)
    );

    assert.ok(firstPartyPrivacy);
    assert.deepEqual(rawExternalPolicies, []);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner keeps deterministic common paths when speculative Nano common-path ranking is poor", async () => {
  let classifyCalls = 0;
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      classifyCalls += 1;
      if (input.candidates.some((candidate) => candidate.discoveryMethod !== "guessed_common_path")) {
        return { assistId: input.assistId, rankedCandidates: [] };
      }
      const badCandidate = input.candidates.find((candidate) =>
        candidate.normalizedUrl.endsWith("/privacy-choices")
      );
      return {
        assistId: input.assistId,
        rankedCandidates: badCandidate
          ? [{
              candidateId: badCandidate.candidateId,
              likelySurfaceType: "privacy_policy",
              shouldFetch: true,
              priorityRank: 1,
              confidence: 0.91,
              reason: "Mock Nano over-prioritized a less reliable common path.",
            }]
          : []
      };
    },
  };

  await withPolicyScan("policy-generic-links", async ({ result, baseUrl }) => {
    const retained = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.normalizedUrl === `${baseUrl}/privacy`
    );
    const diagnostics = await readPolicyCaptureDiagnostics(result);

    assert.equal(classifyCalls, 2);
    assert.ok(retained);
    assert.equal(retained.surfaceType, "privacy_policy");
    assert.equal(diagnostics.corePolicySurfaceRetained, true);
    assert.equal(diagnostics.commonPathFallbackUsed, true);
  }, { discoveryMode: "fast", enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner keeps core common paths when observed links are declined and Nano ranks secondary common paths", async () => {
  let commonPathRanked = false;
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      if (input.candidates.some((candidate) => candidate.discoveryMethod !== "guessed_common_path")) {
        return { assistId: input.assistId, rankedCandidates: [] };
      }
      const secondary = input.candidates
        .filter((candidate) =>
          candidate.deterministicSurfaceType === "your_privacy_choices" ||
          candidate.deterministicSurfaceType === "cookie_settings"
        )
        .slice(0, 2);
      if (secondary.length > 0) {
        commonPathRanked = true;
      }
      return {
        assistId: input.assistId,
        rankedCandidates: secondary.map((candidate, index) => ({
          candidateId: candidate.candidateId,
          likelySurfaceType: candidate.deterministicSurfaceType,
          shouldFetch: true,
          priorityRank: index + 1,
          confidence: 0.91,
          reason: "Mock Nano ranked secondary common paths before core policy paths.",
        })),
      };
    },
  };

  await withPolicyScan("policy-generic-links", async ({ result }) => {
    const fetchedCorePolicy = result.policySurfaceObservations
      .filter((observation) => observation.status === "fetched")
      .some((observation) =>
        observation.surfaceType === "privacy_policy" &&
        observation.discoveryMethod === "guessed_common_path"
      );

    assert.equal(commonPathRanked, true);
    assert.equal(fetchedCorePolicy, true);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner gold corpus retains core GDPR policy surfaces through bounded fallback", async () => {
  const cases = [
    {
      page: "policy-gold-ford-secondary-only",
      expectedSurfaceType: "privacy_policy",
      expectedPath: "/privacy-notice",
    },
    {
      page: "policy-gold-ikea-common-path",
      expectedSurfaceType: "privacy_policy",
      expectedPath: "/legal/privacy-cookie-statement",
    },
    {
      page: "policy-gold-nvidia-secondary-only",
      expectedSurfaceType: "privacy_policy",
      expectedPath: "/privacy-policy",
    },
    {
      page: "policy-gold-latimes-secondary-only",
      expectedSurfaceType: "privacy_policy",
      expectedPath: "/privacy-policy",
    },
    {
      page: "policy-gold-caltech-common-path",
      expectedSurfaceType: "privacy_policy",
      expectedPath: "/privacy-notice",
    },
  ] as const;

  for (const fixture of cases) {
    await withPolicyScan(fixture.page, async ({ result, baseUrl }) => {
      const fallbackObservations = result.policySurfaceObservations.filter((observation) =>
        observation.discoveryMethod === "guessed_common_path"
      );
      const retained = result.policySurfaceObservations.find((observation) =>
        observation.status === "fetched" &&
        observation.surfaceType === fixture.expectedSurfaceType &&
        observation.normalizedUrl === `${baseUrl}${fixture.expectedPath}`
      );

      assert.ok(retained, `${fixture.page} should retain ${fixture.expectedPath}`);
      assert.ok((retained.textExcerpt?.length ?? 0) > 80, `${fixture.page} should retain usable policy text`);
      assert.ok(fallbackObservations.length <= 18, `${fixture.page} should keep common-path fallback bounded`);
      const diagnostics = await readPolicyCaptureDiagnostics(result);
      assert.equal(diagnostics.corePolicySurfaceRetained, true);
      assert.equal(diagnostics.commonPathFallbackUsed, true);
      assert.ok(diagnostics.coreSurfaceTypes.includes(fixture.expectedSurfaceType));
      assert.ok(diagnostics.observedCandidateCount >= 1);
      assert.ok(diagnostics.fetchedCount >= 1);
      assert.ok(diagnostics.policyCaptureDurationMs >= 0);
    });
  }
});

test("policySurfaceScanner retains IKEA privacy-cookie statement as both privacy and cookie surfaces", async () => {
  await withPolicyScan("policy-gold-ikea-common-path", async ({ result, baseUrl }) => {
    const expectedUrl = `${baseUrl}/legal/privacy-cookie-statement`;
    const retainedTypes = new Set(result.policySurfaceObservations
      .filter((observation) =>
        observation.status === "fetched" &&
        observation.normalizedUrl === expectedUrl
      )
      .map((observation) => observation.surfaceType));

    assert.equal(retainedTypes.has("privacy_policy"), true);
    assert.equal(retainedTypes.has("cookie_policy"), true);
  });
});

test("policySurfaceScanner common-path fallback excludes site-specific brand paths", async () => {
  await withPolicyScan("policy-no-links", async ({ result }) => {
    const commonPathUrls = result.policySurfaceObservations
      .filter((observation) => observation.discoveryMethod === "guessed_common_path")
      .map((observation) => observation.normalizedUrl ?? observation.url);

    assert.ok(commonPathUrls.length > 0);
    assert.equal(commonPathUrls.some((url) => /about-nvidia|customer-service\/privacy-policy|global\/en\/customer-service/.test(url)), false);
    assert.equal(commonPathUrls.some((url) => /\/privacy(?:-policy|-notice)?\/?$/.test(new URL(url).pathname)), true);
  });
});

test("policySurfaceScanner does not let secondary-only surfaces satisfy core GDPR policy availability", async () => {
  await withPolicyScan("policy-gold-latimes-secondary-only", async ({ result }) => {
    const fetchedBeforeFallback = result.policySurfaceObservations.filter((observation) =>
      observation.status === "fetched" &&
      observation.discoveryMethod !== "guessed_common_path" &&
      observation.directVsInferred !== "mixed"
    );
    const secondaryOnlyTypes = new Set(fetchedBeforeFallback.map((observation) => observation.surfaceType));
    const fallbackPrivacy = result.policySurfaceObservations.find((observation) =>
      observation.status === "fetched" &&
      observation.discoveryMethod === "guessed_common_path" &&
      observation.surfaceType === "privacy_policy"
    );

    assert.equal(secondaryOnlyTypes.has("privacy_policy"), false);
    assert.ok(fallbackPrivacy);
  });
});

test("policySurfaceScanner keeps no-locale common-path fallback bounded to core plus datenschutz", async () => {
  await withPolicyScan("policy-no-links", async ({ result, baseUrl }) => {
    const fetchedPrivacyPaths = new Set(result.policySurfaceObservations
      .filter((observation) =>
        observation.discoveryMethod === "guessed_common_path" &&
        observation.status === "fetched" &&
        observation.surfaceType === "privacy_policy"
      )
      .map((observation) => observation.normalizedUrl));

    assert.equal(fetchedPrivacyPaths.has(`${baseUrl}/datenschutz`), true);
    for (const excludedPath of ["/politica-de-privacidad", "/informativa-privacy", "/privacybeleid"]) {
      assert.equal(fetchedPrivacyPaths.has(`${baseUrl}${excludedPath}`), false, excludedPath);
    }
  });
});

test("policySurfaceScanner adds localized common paths only for the detected locale", async () => {
  await withPolicyScan("policy-no-links-es", async ({ result, baseUrl }) => {
    const fetchedUrls = new Set(result.policySurfaceObservations
      .filter((observation) => observation.discoveryMethod === "guessed_common_path")
      .map((observation) => observation.normalizedUrl));
    assert.equal(fetchedUrls.has(`${baseUrl}/politica-de-privacidad`), true);
    assert.equal(fetchedUrls.has(`${baseUrl}/informativa-privacy`), false);
    assert.equal(fetchedUrls.has(`${baseUrl}/privacybeleid`), false);
  });
});

test("common-path discovery includes canonical aliases from the missed-surface cohort", () => {
  const urls = new Set(commonPathCandidatesFor(
    "https://example.test/",
    0,
    ["ru", "sv", "hu"],
  ).map((candidate) => new URL(candidate.normalizedUrl).pathname));

  for (const path of [
    "/privacypolicy",
    "/politic",
    "/dataskyddsinformation",
    "/adatvedelem",
  ]) {
    assert.equal(urls.has(path), true, path);
  }
});

test("policySurfaceScanner retains visible terms links across policy gold corpus", async () => {
  const cases = [
    ["policy-gold-caltech-common-path", ["/terms"]],
    ["policy-gold-ford-secondary-only", ["/terms"]],
    ["policy-gold-ikea-common-path", ["/terms"]],
    ["policy-gold-latimes-secondary-only", ["/gift-subscription-terms", "/subscriber-terms-and-conditions"]],
    ["policy-latimes-footer-surfaces", ["/terms"]],
  ] as const;

  for (const [page, expectedPaths] of cases) {
    await withPolicyScan(page, async ({ result, baseUrl }) => {
      const retainedTermsUrls = new Set(result.policySurfaceObservations
        .filter((observation) =>
          observation.surfaceType === "terms" &&
          observation.status === "fetched"
        )
        .map((observation) => observation.normalizedUrl));

      for (const expectedPath of expectedPaths) {
        assert.equal(
          retainedTermsUrls.has(`${baseUrl}${expectedPath}`),
          true,
          `${page} should retain ${expectedPath} as a terms surface`,
        );
      }
    });
  }
});

test("policySurfaceScanner dedupes slash variants per surface before applying common-path fallback cap", async () => {
  await withPolicyScan("policy-gold-ford-secondary-only", async ({ result, baseUrl }) => {
    const commonPathObservations = result.policySurfaceObservations
      .filter((observation) => observation.discoveryMethod === "guessed_common_path")
    const commonPathUrls = commonPathObservations
      .map((observation) => observation.normalizedUrl ?? observation.url);

    assert.ok(commonPathUrls.length <= 18);
    assert.equal(commonPathUrls.includes(`${baseUrl}/privacy-notice`), true);
    assert.equal(commonPathUrls.includes(`${baseUrl}/help/privacy/`), false);
    assert.equal(
      new Set(commonPathObservations.map((observation) =>
        `${observation.surfaceType}:${(observation.normalizedUrl ?? observation.url).replace(/\/$/, "")}`
      )).size,
      commonPathObservations.length,
      "expected common-path observations to be slash-normalized within each typed surface",
    );
  });
});

test("policySurfaceScanner preserves failed policy link attempts without marking them observed", async () => {
  await withPolicyScan("policy-broken-link", async ({ result }) => {
    const broken = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl?.endsWith("/policies/missing-privacy"),
    );

    assert.equal(broken?.status, "failed");
    assert.equal(broken?.httpStatus, 404);
    assert.equal(broken?.evidenceRefs.length, 0);
  });
});

test("policy surface fetch fallback only maps apex HTTPS URLs to same-site www URLs", () => {
  assert.equal(
    wwwFallbackUrlForPolicyFetch("https://caltech.edu/privacy-notice"),
    "https://www.caltech.edu/privacy-notice",
  );
  assert.equal(
    wwwFallbackUrlForPolicyFetch("https://caltech.edu/privacy-notice?source=footer#rights"),
    "https://www.caltech.edu/privacy-notice?source=footer#rights",
  );
  assert.equal(wwwFallbackUrlForPolicyFetch("https://www.caltech.edu/privacy-notice"), null);
  assert.equal(wwwFallbackUrlForPolicyFetch("https://privacy.caltech.edu/notice"), null);
  assert.equal(wwwFallbackUrlForPolicyFetch("http://caltech.edu/privacy-notice"), null);
});

test("policySurfaceScanner records mock Nano link ranking and topic extraction metadata", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    async classifyLinks(input) {
      const ambiguous = input.candidates.find((candidate) => candidate.linkText === "Your Choices");
      assert.ok(ambiguous);
      return {
        assistId: input.assistId,
        rankedCandidates: [{
          candidateId: ambiguous.candidateId,
          likelySurfaceType: "your_privacy_choices",
          shouldFetch: true,
          priorityRank: 1,
          confidence: 0.91,
          reason: "Ambiguous choices link likely maps to privacy choices.",
          uncertaintyNotes: ["Fixture ambiguity only."],
        }],
      };
    },
    async extractTopics(input) {
      assert.ok(input.excerpt.length <= 40_000);
      assert.doesNotMatch(input.excerpt, /<main|<script|<footer/i);
      if (input.surfaceType !== "your_privacy_choices") {
        return {
          assistId: input.assistId,
          observedTopics: [],
          mentionedVendors: [],
          mentionedPurposes: [],
          mentionedRights: [],
          mentionedControls: [],
          confidence: 0.5,
        };
      }
      return {
        assistId: input.assistId,
        observedTopics: ["global_privacy_control", "sale_or_share"],
        mentionedVendors: ["LiveRamp"],
        mentionedPurposes: ["targeted_advertising"],
        mentionedRights: ["do_not_sell_or_share"],
        mentionedControls: ["global_privacy_control"],
        confidence: 0.84,
        uncertaintyNotes: ["Alias detection came from bounded excerpt only."],
      };
    },
  };

  await withPolicyScan("policy-ambiguous-choices", async ({ result }) => {
    const choices = observedSurface(result.policySurfaceObservations, "your_privacy_choices");

    assert.equal(choices?.discoveryMethod, "footer_link");
    assert.equal(choices?.directVsInferred, "mixed");
    assert.equal(choices?.assistMetadata.some((meta) => meta.assistType === "link_classification"), true);
    assert.equal(choices?.assistMetadata.some((meta) => meta.assistType === "topic_extraction"), true);
    assert.equal(choices?.assistMetadata.every((meta) => meta.usedForFinalFinding === false), true);
    assert.equal(choices?.mentionedVendors.includes("LiveRamp"), true);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner escalates when Nano provider is unavailable", async () => {
  await withPolicyScan("policy-vendor-mentions", async ({ result }) => {
    assert.equal(result.moduleRun.status, "failed");
    assert.equal(
      result.moduleRun.errors.some((error) => error.includes("Nano policy assist is required")),
      true,
    );
    assert.deepEqual(result.policySurfaceObservations, []);
    const diagnostics = await readPolicyCaptureDiagnostics(result);
    assert.equal(diagnostics.fetchedCount, 0);
    assert.equal(diagnostics.funnel.documentUsableCount, 0);
    assert.ok(diagnostics.policyCaptureDurationMs >= 0);
  }, {}, { expectCompleted: false, useDefaultNanoProvider: false });
});

test("policySurfaceScanner escalates when Nano assist is explicitly disabled", async () => {
  await withPolicyScan("policy-vendor-mentions", async ({ result }) => {
    assert.equal(result.moduleRun.status, "failed");
    assert.equal(
      result.moduleRun.errors.some((error) => error.includes("cannot be disabled")),
      true,
    );
  }, { enableNanoPolicyAssist: false }, { expectCompleted: false });
});

test("policySurfaceScanner retains Nano Article 13 disclosure signals as bounded evidence", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    ...createDefaultMockNanoPolicyAssistProvider(),
    async extractTopics(input) {
      return {
        assistId: input.assistId,
        observedTopics: ["legal_basis", "data_subject_rights", "international_transfers"],
        article13DisclosureSignals: [
          {
            disclosureType: "legal_basis",
            status: "observed",
            evidenceText: "We rely on consent, contract, and legitimate interests as lawful bases.",
            confidence: 0.91,
            source: "nano",
          },
          {
            disclosureType: "international_transfers",
            status: "partial",
            evidenceText: "We may transfer personal data outside your country.",
            confidence: 0.67,
            source: "nano",
          },
        ],
        mentionedControls: [],
        mentionedPurposes: ["analytics"],
        mentionedRights: ["access", "delete"],
        mentionedVendors: [],
        confidence: 0.9,
      };
    },
  };

  await withPolicyScan("policy-simple", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    assert.ok(privacy);
    assert.equal(privacy.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "legal_basis" &&
      signal.status === "observed" &&
      signal.source === "nano"
    ), true);
    assert.equal(privacy.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "international_transfers" &&
      signal.status === "partial" &&
      signal.source === "nano"
    ), true);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner gives Nano enough bounded text for distant Article 13 disclosures", async () => {
  let nanoExcerpt = "";
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    ...createDefaultMockNanoPolicyAssistProvider(),
    async extractTopics(input) {
      nanoExcerpt = input.excerpt;
      return {
        assistId: input.assistId,
        observedTopics: ["data_retention", "data_subject_rights", "international_transfers"],
        article13DisclosureSignals: [
          {
            disclosureType: "data_retention",
            status: "observed",
            evidenceText: "We retain personal data only as long as necessary.",
            confidence: 0.91,
            source: "nano",
          },
          {
            disclosureType: "data_subject_rights",
            status: "observed",
            evidenceText: "You may exercise rights to access, rectification, erasure, restriction, portability, and objection.",
            confidence: 0.9,
            source: "nano",
          },
          {
            disclosureType: "international_transfers",
            status: "observed",
            evidenceText: "We may transfer personal data outside the European Economic Area using standard contractual clauses.",
            confidence: 0.89,
            source: "nano",
          },
        ],
        mentionedControls: [],
        mentionedPurposes: [],
        mentionedRights: ["access", "erasure", "objection"],
        mentionedVendors: [],
        confidence: 0.9,
      };
    },
  };

  await withPolicyScan("policy-article13-long", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.ok((privacy?.textExcerpt?.length ?? 0) > 1_000);
    assert.ok((privacy?.textExcerpt?.length ?? 0) <= 6_000);
    assert.ok(nanoExcerpt.length > 1_000);
    assert.ok(nanoExcerpt.length <= 40_000);
    assert.match(nanoExcerpt, /standard contractual clauses/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "data_retention" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "data_subject_rights" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "international_transfers" &&
      signal.status === "observed"
    ), true);
    assert.match(
      privacy?.article13DisclosureSignals.find((signal) => signal.disclosureType === "legal_basis")?.evidenceText ?? "",
      /lawful bases|legitimate interests/i,
      JSON.stringify(privacy?.retainedArticle13SectionEvidence?.filter((row) => row.coverageArea === "legal_basis")),
    );
    assert.match(
      privacy?.article13DisclosureSignals.find((signal) => signal.disclosureType === "data_retention")?.evidenceText ?? "",
      /retain personal data only as long as necessary/i,
    );
    assert.match(
      privacy?.article13DisclosureSignals.find((signal) => signal.disclosureType === "international_transfers")?.evidenceText ?? "",
      /standard contractual clauses|European Economic Area/i,
    );
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner confirms international transfer disclosure from recipient geography and safeguards", async () => {
  await withPolicyScan("policy-international-transfer-recipient-safeguards", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const transferSignal = privacy?.article13DisclosureSignals.find((signal) =>
      signal.disclosureType === "international_transfers"
    );

    assert.equal(privacy?.observedTopics.includes("international_transfers"), true);
    assert.equal(transferSignal?.status, "observed");
    assert.equal((transferSignal?.confidence ?? 0) >= 0.9, true);
    assert.match(transferSignal?.evidenceText ?? "", /Sometimes they may also be outside the EEA/i);
    assert.match(
      transferSignal?.evidenceText ?? "",
      /personal information is protected, both within and outside the EEA/i
    );
  }, {
    discoveryMode: "fast",
    nanoAssistProvider: {
      async classifyLinks() {
        throw new Error("Nano link ranking should not run for static privacy policy fixture.");
      },
    },
  });
});

test("retained policy sections prefer the governing controller and retain passive processing-purpose disclosures", () => {
  const sourceUrl = "https://sits.example/privacy-policy/";
  const evidence = retainedArticle13SectionEvidenceFromSections([
    {
      sourceUrl,
      heading: "Information on the controller",
      textExcerpt: "Information on the controller pursuant to Art. 4 No. 7 GDPR: SITS Group AG, Etzelmatt 1, CH-5430 Wettingen. E-Mail: INFO@SITS.EXAMPLE.",
      charStart: 0,
      charEnd: 142,
      quality: "partial",
    },
    {
      sourceUrl,
      heading: "Data Privacy Solutions",
      textExcerpt: "Our DPO-as-a-Service provides a seamless approach to managing your data. Every organization can use our data protection services to support its compliance program.",
      charStart: 143,
      charEnd: 301,
      quality: "partial",
    },
    {
      sourceUrl,
      heading: "LinkedIn fanpage controller",
      textExcerpt: "Our LinkedIn fanpage is jointly operated with the platform operator. LinkedIn is a joint controller for its platform processing.",
      charStart: 302,
      charEnd: 425,
      quality: "partial",
    },
    {
      sourceUrl,
      heading: "Contact form and appointments",
      textExcerpt: "Your details from the form, including the contact details you provide, will be stored by us for the purpose of processing the enquiry and follow-up questions.",
      charStart: 426,
      charEnd: 580,
      quality: "partial",
    },
    {
      sourceUrl,
      heading: "Data transfers",
      textExcerpt: "Data transfers to third countries are secured by an adequacy decision pursuant to Art. 45 GDPR or by appropriate safeguards pursuant to Art. 46 GDPR. https://vendor.example/privacy https://vendor.example/help https://vendor.example/contact https://vendor.example/legal https://vendor.example/settings https://vendor.example/faq https://vendor.example/about https://vendor.example/more",
      charStart: 581,
      charEnd: 980,
      quality: "strong",
    },
  ]);

  const controller = evidence.find((row) => row.coverageArea === "controller_contact");
  const purposes = evidence.find((row) => row.coverageArea === "processing_purposes");
  const transfers = evidence.find((row) => row.coverageArea === "international_transfers");

  assert.equal(controller?.signalObserved, "observed");
  assert.equal(controller?.selectedPolicySectionHeading, "Information on the controller");
  assert.match(controller?.selectedPolicySectionExcerpt ?? "", /SITS Group AG|INFO@SITS\.EXAMPLE/i);
  assert.doesNotMatch(controller?.selectedPolicySectionExcerpt ?? "", /DPO-as-a-Service/i);
  assert.doesNotMatch(controller?.selectedPolicySectionExcerpt ?? "", /LinkedIn/i);
  assert.equal(purposes?.signalObserved, "observed");
  assert.equal(purposes?.selectedPolicySectionHeading, "Contact form and appointments");
  assert.match(purposes?.selectedPolicySectionExcerpt ?? "", /processing the enquiry and follow-up questions/i);
  assert.equal(transfers?.signalObserved, "observed");
  assert.match(transfers?.selectedPolicySectionExcerpt ?? "", /Art\. 45 GDPR|Art\. 46 GDPR/i);
  assert.doesNotMatch(transfers?.selectedPolicySectionExcerpt ?? "", /vendor\.example/i);
});

test("retained policy sections prefer a substantive transfer sentence after a navigation heading", () => {
  const sourceUrl = "https://www.publisher.example/privacy?intake=publisher";
  const evidence = retainedArticle13SectionEvidenceFromSections([{
    sourceUrl,
    heading: "International Transfers",
    textExcerpt: "International Transfers. Privacy Policy. We may transfer your information to related companies, service providers, and other third parties located outside of your country of residence, including in the United States. Data privacy laws vary from country to country, and we use reasonable safeguards and data transfer agreements.",
    charStart: 40_000,
    charEnd: 40_340,
    quality: "strong",
  }], sourceUrl);
  const transfer = evidence.find((row) => row.coverageArea === "international_transfers");

  assert.equal(transfer?.signalObserved, "observed", JSON.stringify(transfer));
  assert.equal(transfer?.selectedEvidenceStrength, "strong");
  assert.match(transfer?.selectedPolicySectionExcerpt ?? "", /transfer your information.*outside of your country of residence/i);
});

test("retained US-policy sections confirm direct recipients, transfers, controller contact, and privacy contact without inventing a DPO", () => {
  const sourceUrl = "https://studio.example/privacy";
  const evidence = retainedArticle13SectionEvidenceFromSections([
    {
      sourceUrl,
      heading: "How we disclose Personal Information",
      textExcerpt: "We share Personal Information with service providers, affiliates, analytics providers, advertising networks, social networks, platforms, and governmental authorities.",
      charStart: 0,
      charEnd: 170,
      quality: "strong",
    },
    {
      sourceUrl,
      heading: "International Transfer",
      textExcerpt: "Personal Information may be transferred to and processed in the United States or other jurisdictions. Courts, law enforcement, and national security authorities in those jurisdictions may access it.",
      charStart: 171,
      charEnd: 370,
      quality: "strong",
    },
    {
      sourceUrl,
      heading: "Contact Us",
      textExcerpt: "Example Studios Inc. operates these services. Questions about this Privacy Policy may be submitted through our privacy request form or mailed to 100 Example Avenue, Culver City, California, Attention: Privacy Officer.",
      charStart: 371,
      charEnd: 590,
      quality: "strong",
    },
  ], sourceUrl);
  const row = (coverageArea: string) => evidence.find((candidate) => candidate.coverageArea === coverageArea);

  assert.equal(row("recipients_or_vendor_categories")?.signalObserved, "observed");
  assert.match(row("recipients_or_vendor_categories")?.selectedPolicySectionExcerpt ?? "", /analytics providers|advertising networks/i);
  assert.equal(row("international_transfers")?.signalObserved, "observed");
  assert.match(row("international_transfers")?.selectedPolicySectionExcerpt ?? "", /United States or other jurisdictions/i);
  assert.equal(row("controller_contact")?.signalObserved, "observed");
  assert.match(row("controller_contact")?.selectedPolicySectionExcerpt ?? "", /Example Studios Inc|Privacy Officer/i);
  assert.notEqual(row("dpo_contact")?.signalObserved, "observed");
});

test("retained policy excerpts directly support controller, purposes, legal basis, retention, and privacy contact rows", () => {
  const sourceUrl = "https://foundation.example/privacy";
  const textExcerpt = [
    "Some service providers act as independent data controllers.",
    "Foundation Example is the controller for personal data described in this notice and can be contacted at privacy@foundation.example.",
    "We process account and event information to provide services, secure accounts, and communicate requested updates.",
    "Our lawful bases are performance of a contract, legitimate interests, legal obligations, and consent where required.",
    "We retain account records only as long as necessary for these purposes and then delete or anonymize them.",
    "Questions about privacy may be sent to our Privacy Office at privacy@foundation.example."
  ].join(" ");
  const evidence = retainedArticle13SectionEvidenceFromSections([{
    sourceUrl,
    heading: "Privacy information",
    textExcerpt,
    charStart: 0,
    charEnd: textExcerpt.length,
    quality: "strong"
  }], sourceUrl);
  const excerpt = (area: string) => evidence.find((row) => row.coverageArea === area)?.selectedPolicySectionExcerpt ?? "";

  assert.match(excerpt("controller_contact"), /Foundation Example is the controller.*privacy@foundation\.example/i);
  assert.doesNotMatch(excerpt("controller_contact"), /service providers act as independent/i);
  assert.match(excerpt("processing_purposes"), /process account and event information to provide services/i);
  assert.match(excerpt("legal_basis"), /lawful bases are performance of a contract.*legitimate interests/i);
  assert.match(excerpt("data_retention"), /retain account records only as long as necessary.*delete or anonymize/i);
  assert.match(excerpt("dpo_contact"), /Privacy Office at privacy@foundation\.example/i);
});

test("retained policy sections prefer an explicit purpose-bound retention criterion over an erasure exception", () => {
  const sourceUrl = "https://publisher.example/privacy";
  const evidence = retainedArticle13SectionEvidenceFromSections([
    {
      sourceUrl,
      heading: "Policy body section 16",
      textExcerpt: "Retention. We only keep Information for as long as we need it to fulfil the purpose we are using it for, as permitted by law. Who Do We Disclose Your Information To?",
      charStart: 1_600,
      charEnd: 1_770,
      quality: "strong",
    },
    {
      sourceUrl,
      heading: "Policy body section 24",
      textExcerpt: "Right to erasure or deletion. In specific cases, we may keep some Information where we have a legal obligation, or where processing is necessary to continue providing a requested service.",
      charStart: 2_400,
      charEnd: 2_580,
      quality: "strong",
    },
    {
      sourceUrl,
      heading: "Policy body section 25",
      textExcerpt: "You may object to the processing of your Information on the basis of our legitimate interests, including direct marketing purposes.",
      charStart: 2_581,
      charEnd: 2_720,
      quality: "strong",
    },
  ], sourceUrl);
  const retention = evidence.find((row) => row.coverageArea === "data_retention");
  const legalBasis = evidence.find((row) => row.coverageArea === "legal_basis");

  assert.equal(retention?.signalObserved, "observed", JSON.stringify(retention));
  assert.equal(retention?.selectedPolicySectionHeading, "Policy body section 16");
  assert.match(retention?.selectedPolicySectionExcerpt ?? "", /keep Information for as long as we need it to fulfil the purpose/i);
  assert.equal(legalBasis?.signalObserved, "observed", JSON.stringify(legalBasis));
  assert.match(legalBasis?.selectedPolicySectionExcerpt ?? "", /basis of our legitimate interests/i);
});

test("transfer excerpts prefer concrete cross-border safeguards over nearby framework complaint prose", () => {
  const sourceUrl = "https://events.example/privacy";
  const evidence = retainedArticle13SectionEvidenceFromSections([
    {
      sourceUrl,
      heading: "International transfers",
      textExcerpt: "We transfer personal information to service providers in other countries and protect those transfers using Standard Contractual Clauses and adequacy decisions where available.",
      charStart: 0,
      charEnd: 170,
      quality: "strong",
    },
    {
      sourceUrl,
      heading: "Data Privacy Framework complaints",
      textExcerpt: "Questions and unresolved complaints under the Data Privacy Framework may be referred to an independent dispute-resolution provider.",
      charStart: 171,
      charEnd: 310,
      quality: "strong",
    },
  ], sourceUrl);
  const transfer = evidence.find((row) => row.coverageArea === "international_transfers");
  assert.match(transfer?.selectedPolicySectionExcerpt ?? "", /transfer personal information.*other countries.*Standard Contractual Clauses/i);
  assert.doesNotMatch(transfer?.selectedPolicySectionExcerpt ?? "", /unresolved complaints|dispute-resolution/i);
});

test("policySurfaceScanner extracts late mature-policy GDPR transparency signals without promoting legal basis", async () => {
  let nanoExcerpt = "";
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    ...createDefaultMockNanoPolicyAssistProvider(),
    async extractTopics(input) {
      nanoExcerpt = input.excerpt;
      return {
        assistId: input.assistId,
        observedTopics: [
          "controller_contact",
          "data_retention",
          "data_subject_rights",
          "international_transfers",
          "supervisory_authority",
          "automated_decision_making_or_profiling",
        ],
        article13DisclosureSignals: [],
        mentionedControls: [],
        mentionedPurposes: ["personalized ads"],
        mentionedRights: ["export", "delete"],
        mentionedVendors: [],
        confidence: 0.82,
      };
    },
  };

  await withPolicyScan("policy-google-like-late-sections", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");
    const signals = privacy?.article13DisclosureSignals ?? [];
    const signalFor = (type: string) => signals.find((signal) => signal.disclosureType === type);
    const sectionHeadings = privacy?.retainedPolicySections?.map((section) => section.heading) ?? [];
    const sectionEvidence = privacy?.retainedArticle13SectionEvidence ?? [];
    const sectionEvidenceFor = (type: string) => sectionEvidence.find((evidence) => evidence.coverageArea === type);

    assert.ok(privacy);
    assert.match(nanoExcerpt, /Retaining your information/i);
    assert.match(nanoExcerpt, /Data transfers/i);
    assert.match(nanoExcerpt, /Compliance and cooperation with regulators/i);
    assert.equal(sectionHeadings.includes("Your privacy controls"), true);
    assert.equal(sectionHeadings.includes("Exporting and deleting your information"), true);
    assert.equal(sectionHeadings.includes("Retaining your information"), true);
    assert.equal(sectionHeadings.includes("Data transfers"), true);
    assert.equal(sectionHeadings.includes("Compliance and cooperation with regulators"), true);
    assert.equal(sectionEvidenceFor("data_retention")?.selectedPolicySectionHeading, "Retaining your information");
    assert.match(sectionEvidenceFor("data_retention")?.selectedPolicySectionExcerpt ?? "", /deleted or anonymized|retained as long as necessary/i);
    assert.equal(sectionEvidenceFor("data_subject_rights")?.signalObserved, "observed");
    assert.match(sectionEvidenceFor("data_subject_rights")?.selectedPolicySectionHeading ?? "", /privacy controls|exporting and deleting/i);
    assert.match(sectionEvidenceFor("data_subject_rights")?.selectedPolicySectionExcerpt ?? "", /update important privacy controls|Google Takeout|delete your information/i);
    assert.equal(sectionEvidenceFor("international_transfers")?.selectedPolicySectionHeading, "Data transfers");
    assert.equal(sectionEvidenceFor("supervisory_authority")?.selectedPolicySectionHeading, "Compliance and cooperation with regulators");
    assert.equal(sectionEvidenceFor("legal_basis")?.signalObserved, "not_confirmed");
    assert.equal(signalFor("data_retention")?.status, "observed");
    assert.equal(signalFor("data_retention")?.confidence, 0.9);
    assert.equal(signalFor("data_retention")?.selectedPolicySectionHeading, "Retaining your information");
    assert.match(signalFor("data_retention")?.evidenceText ?? "", /deleted or anonymized|retained as long as necessary/i);
    assert.equal(signalFor("data_subject_rights")?.status, "observed");
    assert.equal(signalFor("data_subject_rights")?.confidence, 0.9);
    assert.match(signalFor("data_subject_rights")?.selectedPolicySectionHeading ?? "", /privacy controls|exporting and deleting/i);
    assert.match(signalFor("data_subject_rights")?.evidenceText ?? "", /privacy controls|activity controls|ad settings|personalization settings|Google Takeout|delete your information|My Activity/i);
    assert.equal(signalFor("international_transfers")?.status, "observed");
    assert.equal(signalFor("international_transfers")?.confidence, 0.84);
    assert.equal(signalFor("international_transfers")?.selectedPolicySectionHeading, "Data transfers");
    assert.match(signalFor("international_transfers")?.evidenceText ?? "", /servers around the world|outside the country where you live|data privacy frameworks/i);
    assert.equal(signalFor("supervisory_authority")?.status, "partial");
    assert.equal(signalFor("supervisory_authority")?.confidence, 0.62);
    assert.equal(signalFor("supervisory_authority")?.selectedPolicySectionHeading, "Compliance and cooperation with regulators");
    assert.match(signalFor("supervisory_authority")?.evidenceText ?? "", /regulatory authorities|local data protection authorities|formal written complaints/i);
    assert.equal(signalFor("automated_decision_making_or_profiling"), undefined);
    assert.equal(signalFor("controller_contact")?.status, "partial");
    assert.equal(signalFor("controller_contact")?.confidence, 0.62);
    assert.equal(signalFor("controller_contact")?.selectedPolicySectionHeading, "European requirements");
    assert.match(signalFor("controller_contact")?.evidenceText ?? "", /Google LLC|Google Ireland Limited|contact Google/i);
    assert.equal(signalFor("legal_basis"), undefined);
  }, { enableNanoPolicyAssist: true, nanoAssistProvider });
});

test("policySurfaceScanner does not classify deletion rights alone as retention disclosure", async () => {
  await withPolicyScan("policy-retention-rights-only", async ({ result }) => {
    const article13Signals = result.policySurfaceObservations.flatMap((observation) =>
      observation.surfaceType === "privacy_policy" ? observation.article13DisclosureSignals : []
    );
    const retention = article13Signals.find((signal) => signal.disclosureType === "data_retention");
    const rights = article13Signals.find((signal) => signal.disclosureType === "data_subject_rights");

    assert.equal(retention, undefined);
    assert.equal(rights?.status, "observed");
    assert.equal(rights?.confidence, 0.9);
    assert.match(rights?.evidenceText ?? "", /right to access, delete, erase/i);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner resolves OneTrust notice JSON when privacy page is an error shell", async () => {
  await withPolicyScan("policy-onetrust-notice-json", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /^Processing Error/i);
    assert.match(privacy?.textExcerpt ?? "", /legal bases for processing/i);
    assert.match(privacy?.textExcerpt ?? "", /standard contractual clauses/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "controller_contact" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "legal_basis" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "data_retention" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "data_subject_rights" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "international_transfers" &&
      signal.status === "observed"
    ), true);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner follows OneTrust index JSON to the final privacy notice", async () => {
  await withPolicyScan("policy-onetrust-index-json", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /^Processing Error/i);
    assert.match(privacy?.textExcerpt ?? "", /standard contractual clauses/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "legal_basis" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "data_subject_rights" &&
      signal.status === "observed"
    ), true);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner uses bounded Mini review to select one clearly labeled privacy-index child without requiring a date", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    ...createDefaultMockNanoPolicyAssistProvider(),
    async selectPrivacyDocumentLink(input) {
      const selected = input.candidates.find((candidate) =>
        candidate.url.endsWith("/policies/privacy-notice-current")
      );
      return {
        assistId: input.assistId,
        selectedCandidateId: selected?.candidateId ?? null,
        shouldFetch: Boolean(selected),
        confidence: 0.94,
        reason: "The link clearly identifies the service privacy policy; a date is not required.",
        uncertaintyNotes: [],
      };
    },
  };

  await withPolicyScan("policy-privacy-document-index", async ({ result, baseUrl }) => {
    const selected = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/privacy-notice-current`
    );
    const unselected = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/privacy-notice-legacy`
    );

    assert.equal(selected?.status, "fetched");
    assert.equal(selected?.traversalDepth, 1);
    assert.equal(selected?.parentSurfaceUrl, `${baseUrl}/policies/privacy-index`);
    assert.match(selected?.parentObservationId ?? "", /^policy_surface_/);
    assert.equal(
      selected?.selectionReasonCodes.includes("mini_semantic_privacy_document_selection"),
      true,
    );
    assert.equal(
      selected?.assistMetadata.some((metadata) =>
        metadata.modelAssistRole === "review" &&
        metadata.modelAssistProvider === "mini"
      ),
      true,
    );
    assert.equal(unselected?.status, "observed");
    assert.equal(unselected?.documentFetchState, "not_attempted");
    assert.equal(unselected?.documentEvaluationState, "not_attempted");
    assert.equal(unselected?.traversalDepth, 1);
    assert.equal(unselected?.parentSurfaceUrl, `${baseUrl}/policies/privacy-index`);
    assert.equal(
      unselected?.selectionReasonCodes.includes("not_selected_for_bounded_fetch"),
      true,
    );
  }, { nanoAssistProvider });
});

test("policySurfaceScanner deterministically retains a Lancaster-style website privacy notice from a privacy index", async () => {
  await withPolicyScan("policy-lancaster-style-privacy-index", async ({ result, baseUrl }) => {
    const index = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/website-privacy-index`
    );
    const selected = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/website-and-cookies-privacy`
    );
    const unselected = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/student-privacy`
    );

    assert.equal(index?.documentRole, "policy_index");
    assert.equal(selected?.status, "fetched");
    assert.equal(selected?.documentRole, "policy_document");
    assert.equal(selected?.traversalDepth, 1);
    assert.equal(
      selected?.selectionReasonCodes.includes("website_privacy_notice_for_scanned_site"),
      true,
    );
    assert.match(selected?.textExcerpt ?? "", /legitimate interests/i);
    for (const disclosureType of [
      "controller_contact",
      "data_retention",
      "dpo_contact",
      "supervisory_authority",
    ] as const) {
      assert.equal(
        selected?.article13DisclosureSignals.some((signal) =>
          signal.disclosureType === disclosureType && signal.status === "observed"
        ),
        true,
        `${disclosureType} should be retained from the governing child policy`,
      );
    }
    assert.equal(unselected?.status, "observed");
    assert.equal(unselected?.documentFetchState, "not_attempted");
  });
});

test("policySurfaceScanner does not follow links from the selected privacy-index child", async () => {
  const nanoAssistProvider: PolicyNanoAssistProvider = {
    ...createDefaultMockNanoPolicyAssistProvider(),
    async selectPrivacyDocumentLink(input) {
      const selected = input.candidates.find((candidate) =>
        candidate.url.endsWith("/policies/privacy-notice-legacy")
      );
      return {
        assistId: input.assistId,
        selectedCandidateId: selected?.candidateId ?? null,
        shouldFetch: Boolean(selected),
        confidence: 0.9,
        reason: "Fixture selection for one-hop failure coverage.",
        uncertaintyNotes: [],
      };
    },
  };

  await withPolicyScan("policy-privacy-document-index", async ({ result, baseUrl }) => {
    const selected = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/privacy-notice-legacy`
    );
    const deeper = result.policySurfaceObservations.find((observation) =>
      observation.normalizedUrl === `${baseUrl}/policies/privacy-notice-current`
    );

    assert.equal(selected?.status, "fetched");
    assert.equal(selected?.traversalDepth, 1);
    assert.equal(deeper?.status, "observed");
    assert.equal(deeper?.documentFetchState, "not_attempted");
    assert.equal(deeper?.parentSurfaceUrl, `${baseUrl}/policies/privacy-index`);
    assert.equal(deeper?.traversalDepth, 1);
  }, { nanoAssistProvider });
});

test("policySurfaceScanner extracts rendered policy body instead of nav and footer noise", async () => {
  await withPolicyScan("policy-noisy-policy-body", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.match(privacy?.textExcerpt ?? "", /legal obligation, and legitimate interests/i);
    assert.match(privacy?.textExcerpt ?? "", /standard contractual clauses/i);
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /Repeated header noise/i);
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /Repeated footer noise/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "legal_basis" &&
      signal.status === "observed"
    ), true);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner retains accordion policy disclosures from static DOM", async () => {
  await withPolicyScan("policy-article13-accordions", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.match(privacy?.textExcerpt ?? "", /lawful bases for processing/i);
    assert.match(privacy?.textExcerpt ?? "", /retain personal data only as long as necessary/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "data_retention" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "international_transfers" &&
      signal.status === "observed"
    ), true);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner prefers a canonical policy document linked from a privacy-center shell", async () => {
  await withPolicyScan("policy-canonical-near-privacy-center", async ({ result }) => {
    const privacy = observedSurface(result.policySurfaceObservations, "privacy_policy");

    assert.equal(privacy?.status, "fetched");
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /^Privacy Center/i);
    assert.match(privacy?.textExcerpt ?? "", /standard contractual clauses/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "controller_contact" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "legal_basis" &&
      signal.status === "observed"
    ), true);
  }, { enableNanoPolicyAssist: true });
});

test("policySurfaceScanner resolves canonical policy links against a redirected privacy-center URL", async () => {
  await withPolicyScan("policy-redirected-privacy-center", async ({ result, baseUrl }) => {
    const privacy = result.policySurfaceObservations.find(row=>row.status==="fetched" && row.normalizedUrl===`${baseUrl}/policycenter/b2c/en-us`);

    assert.equal(privacy?.status, "fetched", JSON.stringify(result.policySurfaceObservations.map(row=>({url:row.normalizedUrl,status:row.status,role:row.documentRole,parent:row.parentSurfaceUrl,reason:row.selectionReasonCodes}))));
    assert.equal(privacy?.normalizedUrl, `${baseUrl}/policycenter/b2c/en-us`);
    assert.equal(privacy?.finalUrl, privacy?.normalizedUrl);
    assert.equal(privacy?.linkSourcePageUrl, `${baseUrl}/policycenter/b2c/`);
    assert.equal(privacy?.traversalDepth, 1);
    assert.equal(privacy?.directlyLinkedFromScannedPage, false);
    const shell=result.policySurfaceObservations.find(row=>row.normalizedUrl===`${baseUrl}/policycenter/b2c/`);
    assert.ok(shell);assert.equal(privacy?.parentObservationId,shell.observationId);
    const sibling=result.policySurfaceObservations.find(row=>row.normalizedUrl===`${baseUrl}/policycenter/b2c/children`);
    assert.ok(sibling);assert.equal(sibling.parentSurfaceUrl,shell.normalizedUrl);
    assert.equal(sibling.linkSourcePageUrl,shell.normalizedUrl);
    assert.match(privacy?.title ?? "", /Privacy Policy/i);
    assert.doesNotMatch(privacy?.title ?? "", /Privacy Center/i);
    assert.ok(privacy?.retainedPolicySections.every(section=>section.sourceUrl===privacy.normalizedUrl));
    assert.ok(privacy?.retainedPolicySections.every(section=>!section.textExcerpt.includes("Choose the privacy notice that applies to you")));
    assert.match(privacy?.textExcerpt ?? "", /standard contractual clauses/i);
    assert.doesNotMatch(privacy?.textExcerpt ?? "", /Children's Privacy Policy/i);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "controller_contact" &&
      signal.status === "observed"
    ), true);
    assert.equal(privacy?.article13DisclosureSignals.some((signal) =>
      signal.disclosureType === "legal_basis" &&
      signal.status === "observed"
    ), true);
  }, { enableNanoPolicyAssist: true });
});

interface ScanContext {
  result: Awaited<ReturnType<typeof policySurfaceScanner>>;
  baseUrl: string;
}

async function withPolicyScan(
  page: StaticFixturePage,
  run: (context: ScanContext) => Promise<void> | void,
  options: Partial<Parameters<typeof policySurfaceScanner>[0]> = {},
  expectations: { expectCompleted?: boolean; useDefaultNanoProvider?: boolean } = {},
): Promise<void> {
  const server = await startStaticFixtureServer();
  const tempRoot = await mkdtemp(path.join(tmpdir(), "certscore-policy-scan-"));
  try {
    const targetUrl = server.urlFor(page);
    const artifactWriter = await createArtifactWriter(tempRoot);
    const result = await policySurfaceScanner({
      url: targetUrl,
      normalizedUrl: targetUrl,
      scanStartedAtMs: Date.now(),
      internalBudgetMs: 5_000,
      artifactWriter,
      nanoAssistProvider: expectations.useDefaultNanoProvider === false
        ? undefined
        : createDefaultMockNanoPolicyAssistProvider(),
      ...options,
    });
    if (expectations.expectCompleted !== false) {
      assert.equal(result.moduleRun.status, "completed", JSON.stringify(result.moduleRun.errors));
    }
    await run({ result, baseUrl: server.baseUrl });
  } finally {
    await server.close();
    await rm(tempRoot, { recursive: true, force: true });
  }
}

function observedSurface(
  observations: Awaited<ReturnType<typeof policySurfaceScanner>>["policySurfaceObservations"],
  surfaceType: string,
): Awaited<ReturnType<typeof policySurfaceScanner>>["policySurfaceObservations"][number] | undefined {
  return observations.find((observation) =>
    observation.surfaceType === surfaceType &&
    (observation.status === "observed" || observation.status === "fetched"),
  );
}

async function readPolicyCaptureDiagnostics(
  result: Awaited<ReturnType<typeof policySurfaceScanner>>,
): Promise<{
  artifactVersion: string;
  corePolicySurfaceRetained: boolean;
  coreSurfaceTypes: string[];
  observedCandidateCount: number;
  commonPathFallbackUsed: boolean;
  fetchedCount: number;
  failedCandidateCount: number;
  funnel: {
    candidateDiscoveredCount: number;
    candidateSelectedCount: number;
    documentFetchStartedCount: number;
    documentFetchedCount: number;
    documentUsableCount: number;
    fetchFailedCount: number;
    observedLinkCount: number;
    protectedObservedFetchAttempts: number;
    renderedRecoveryAttempts: number;
    renderedRecoverySuccesses: number;
    skippedBudgetCount: number;
  };
  homepageFetch?: {
    failureReason?: string;
    httpStatus?: number;
    ok: boolean;
    stage: string;
  };
  failedFetches: Array<{
    candidateUrl?: string;
    failureReason?: string;
    httpStatus?: number;
    ok: boolean;
    stage: string;
  }>;
  candidateSummary: Array<{
    classifierProvenance: string;
    classifierReasonCodes: string[];
    linkText: string;
    matchedLocale?: string;
    matchStrength?: string;
    normalizedUrl: string;
    observationOnly: boolean;
    surfaceType: string;
  }>;
  winningSurfaceUrls: string[];
  policyCaptureDurationMs: number;
  deterministicAnalysisCacheHits: number;
}> {
  const ref = result.artifactRefs.find((artifactRef) => artifactRef.artifactId === "policy_surface_capture_diagnostics");
  assert.ok(ref?.path, "policy capture diagnostics artifact should be retained");
  return JSON.parse(await readFile(ref.path, "utf8"));
}

for (const mechanism of ["lazy_footer", "registered_shadow"] as const) {
  test(`policy rendered discovery does not exhaust readiness wait for ${mechanism} links`, async () => {
    const policyText = "We process personal data to provide services. Contact our privacy officer. " +
      "We retain personal data for six months. You may request access, correction and deletion. ";
    const server = createServer((request, response) => {
      response.setHeader("content-type", "text/html");
      if (request.url === "/") {
        response.end(`<!doctype html><body><main style="height:2600px">Welcome</main><footer></footer><div id="onetrust-banner-sdk"></div><script>
          const mount = () => {
            const link = document.createElement('a'); link.href = '/public-notice'; link.textContent = 'Privacy policy';
            ${mechanism === "lazy_footer"
              ? "document.querySelector('footer').append(link);"
              : "document.querySelector('#onetrust-banner-sdk').attachShadow({mode:'open'}).append(link);"}
          };
          ${mechanism === "lazy_footer" ? "addEventListener('scroll', mount, {once:true});" : "mount();"}
        </script></body>`);
      } else if (request.url === "/public-notice") {
        response.end(`<title>Privacy policy</title><main><h1>Privacy policy</h1><p>${policyText.repeat(12)}</p></main>`);
      } else {response.statusCode = 404; response.end("Not found");}
    });
    server.listen(0, "127.0.0.1"); await once(server, "listening");
    const address = server.address(); assert.ok(address && typeof address === "object");
    const url = `http://127.0.0.1:${address.port}/`;
    const tempRoot = await mkdtemp(path.join(tmpdir(), "policy-ready-"));
    try {
      const result = await policySurfaceScanner({url, normalizedUrl:url, scanStartedAtMs:Date.now(),
        internalBudgetMs:10000, artifactWriter:await createArtifactWriter(tempRoot),
        nanoAssistProvider:createDefaultMockNanoPolicyAssistProvider()});
      const policy = result.policySurfaceObservations.find(row => row.normalizedUrl === `${url}public-notice`);
      assert.equal(policy?.status, "fetched"); assert.equal(policy?.documentEvaluationState, "usable");
      const timing = result.moduleRun.timingBreakdown?.find(row => row.label === "rendered discovery");
      assert.ok(timing && timing.durationMs < 3000, JSON.stringify(timing));
      const stages = result.moduleRun.timingBreakdown?.filter(row => row.label.startsWith("rendered discovery: ")) ?? [];
      assert.ok(stages.some(row => row.label === "rendered discovery: policy link readiness"));
      assert.ok(stages.some(row => row.label === "rendered discovery: DOM policy links"));
      assert.ok(stages.reduce((sum, row) => sum + row.durationMs, 0) <= timing.durationMs + 5,
        "substage durations must measure their own interval rather than cumulative elapsed time");
    } finally {server.close(); await once(server,"close"); await rm(tempRoot,{recursive:true,force:true});}
  });
}

function createDefaultMockNanoPolicyAssistProvider(): PolicyNanoAssistProvider {
  return {
    async classifyLinks(input) {
      const rankedCandidates = input.candidates
        .map((candidate) => {
          const surfaceType = candidate.deterministicSurfaceType !== "unknown"
            ? candidate.deterministicSurfaceType
            : mockSurfaceType(`${candidate.linkText} ${candidate.normalizedUrl}`);
          return {
            candidateId: candidate.candidateId,
            likelySurfaceType: surfaceType,
            shouldFetch: surfaceType !== "unknown",
            priorityRank: mockDiscoveryPriority(candidate.domLocation, candidate.discoveryMethod) + mockSurfacePriority(surfaceType),
            confidence: surfaceType === "unknown" ? 0.1 : 0.88,
            reason: "Mock Nano selected from observed link/url evidence.",
            uncertaintyNotes: [] as string[],
          };
        })
        .filter((candidate) => candidate.shouldFetch)
        .sort((left, right) =>
          left.priorityRank - right.priorityRank ||
          right.confidence - left.confidence ||
          left.candidateId.localeCompare(right.candidateId),
        )
        .slice(0, 8)
        .map((candidate, index) => ({
          ...candidate,
          priorityRank: index + 1,
        }));
      return {
        assistId: input.assistId,
        rankedCandidates,
      };
    },
  };
}

function mockSurfaceType(value: string): Awaited<ReturnType<typeof policySurfaceScanner>>["policySurfaceObservations"][number]["surfaceType"] {
  const lower = value.toLowerCase();
  if (/do not sell|do-not-sell|do not sell or share/.test(lower)) {
    return "do_not_sell_or_share";
  }
  if (/your privacy choices|privacy choices|your choices/.test(lower)) {
    return "your_privacy_choices";
  }
  if (/preference center|privacy center|privacy settings|consent settings/.test(lower)) {
    return "consent_preferences";
  }
  if (/notice at collection/.test(lower)) {
    return "notice_at_collection";
  }
  if (/california privacy|state privacy rights/.test(lower)) {
    return "california_notice";
  }
  if (/cookie settings|cookie preferences|manage preferences/.test(lower)) {
    return "cookie_settings";
  }
  if (/cookie policy|cookies\b/.test(lower)) {
    return "cookie_policy";
  }
  if (/privacy policy|privacy notice|privacy\b/.test(lower)) {
    return "privacy_policy";
  }
  if (/\bai\b|artificial intelligence/.test(lower)) {
    return "ai_disclosure";
  }
  if (/accessibility/.test(lower)) {
    return "accessibility_statement";
  }
  if (/terms/.test(lower)) {
    return "terms";
  }
  return "unknown";
}

function mockDiscoveryPriority(
  domLocation: "footer" | "header" | "nav" | "body",
  discoveryMethod: Awaited<ReturnType<typeof policySurfaceScanner>>["policySurfaceObservations"][number]["discoveryMethod"],
): number {
  if (domLocation === "footer") {
    return 0;
  }
  if (domLocation === "header" || domLocation === "nav") {
    return 20;
  }
  return discoveryMethod === "guessed_common_path" ? 80 : 40;
}

function mockSurfacePriority(
  surfaceType: Awaited<ReturnType<typeof policySurfaceScanner>>["policySurfaceObservations"][number]["surfaceType"],
): number {
  const priority = [
    "privacy_policy",
    "cookie_policy",
    "your_privacy_choices",
    "consent_preferences",
    "do_not_sell_or_share",
    "notice_at_collection",
    "california_notice",
    "ai_disclosure",
    "accessibility_statement",
    "terms",
  ].indexOf(surfaceType);
  return priority >= 0 ? priority : 99;
}

test("combined notice is analyzed as privacy before extraction and retains both facets with one fetch", async () => {
  const html = `<html><title>Privacy and Cookie Statement</title><main><h1>Privacy and Cookie Statement</h1><h2>Retention period</h2><p>We retain personal data for three years after the service relationship ends and then delete it unless a legal obligation requires a longer period.</p><h2>Your rights</h2><p>You have the right to access, rectify, erase and restrict processing of your personal data. You may object and request data portability. Contact privacy@example.test.</p><h2>Controller</h2><p>Example Limited is the controller for this website and your personal data. Contact privacy@example.test for privacy requests.</p>${"<p>We process personal information to provide services, measure usage and answer requests. Our controller can be contacted at privacy@example.test. Your personal data is retained for three years and then erased unless applicable law requires longer retention.</p>".repeat(15)}</main></html>`;
  const requests:string[]=[];
  const server=createServer((req,res)=>{requests.push(req.url!);res.setHeader("Content-Type","text/html");res.end(html);});
  await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  const address=server.address();assert.ok(address&&typeof address!=="string");
  const url=`http://127.0.0.1:${address.port}/`, tempRoot=await mkdtemp(path.join(tmpdir(),"combined-notice-"));
  let extractionCalls=0;
  const mockProvider=createDefaultMockNanoPolicyAssistProvider();
  const nanoAssistProvider:PolicyNanoAssistProvider={...mockProvider,extractTopics:async input=>{
    extractionCalls++;assert.equal(input.surfaceType,"privacy_policy");
    return {assistId:input.assistId,observedTopics:[],mentionedVendors:[],mentionedPurposes:[],mentionedRights:[],mentionedControls:[],confidence:.6};
  }};
  try {
    const links=[{domLocation:"footer" as const,href:`${url}privacy-and-cookie-statement`,linkText:"Privacy and Cookie Statement",pageUrl:url}];
    const recovered=await recoverPolicyDocumentsFromRetainedRenderedLinks({scannerInput:{url,normalizedUrl:url,scanStartedAtMs:Date.now(),internalBudgetMs:6000,artifactWriter:await createArtifactWriter(tempRoot),enableNanoPolicyAssist:true,nanoAssistProvider},links,existingObservations:[]});
    const privacy=recovered.observations.find(row=>row.surfaceType==="privacy_policy");
    assert.equal(privacy?.status,"fetched",JSON.stringify(recovered.observations));
    assert.ok(privacy!.retainedArticle13SectionEvidence.some(row=>row.coverageArea==="data_retention"&&row.signalObserved==="observed"));
    assert.equal(recovered.observations.filter(row=>row.status==="fetched"&&["privacy_policy","cookie_policy"].includes(row.surfaceType)).length,2);
    assert.equal(recovered.timingBreakdown.filter(row=>row.label.startsWith("policy deterministic analysis")).length,1);
    assert.equal(extractionCalls,1,"combined facets reuse the same routine model extraction call");
    assert.deepEqual(recovered.observations.find(row=>row.surfaceType==="cookie_policy")?.retainedArticle13SectionEvidence,[]);
    assert.equal(requests.filter(url=>url==="/privacy-and-cookie-statement").length,1,JSON.stringify(requests));
  } finally {server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));await rm(tempRoot,{recursive:true,force:true});}
});

test('policySurfaceScanner checkpoints immutable completed documents before later work settles', async()=>{
 const retained:Array<Parameters<NonNullable<Parameters<typeof policySurfaceScanner>[0]['onRetainedPolicyDocument']>>[0]>=[];
 await withPolicyScan('policy-footer-privacy',({result})=>{
  assert.ok(retained.length>0);
  const checkpoint=retained.find(r=>r.policySurfaceObservations.some(p=>p.surfaceType==='privacy_policy'&&p.documentFetchState==='fetched'));
  assert.ok(checkpoint);assert.ok(checkpoint.artifactRefs.length>0);
  const id=checkpoint.policySurfaceObservations[0]!.observationId;
  checkpoint.policySurfaceObservations[0]!.textExcerpt='mutated checkpoint';
  assert.notEqual(result.policySurfaceObservations.find(p=>p.observationId===id)?.textExcerpt,'mutated checkpoint');
 },{discoveryMode:'fast',onRetainedPolicyDocument:r=>{retained.push(r)}});
});
