import { fixedScannerRouteSchema, type FixedScannerRoute } from "@website-signal-risk-scanner/shared";
import { matchesDirectQueryActionTarget } from "@website-signal-risk-scanner/shared/direct-action-target";
import { storeFullSiteChoiceEvidence } from "@website-signal-risk-scanner/shared/full-site-privacy-artifact";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { z } from "zod";
import {
  buildPostActionObservationDispatchConfigs, CROSS_PAGE_REJECT_PILOT_BUDGET_MS, CROSS_PAGE_REJECT_PILOT_VERSION, crossPageRejectEvidenceForScan,
  ERGOVERITAS_CROSS_PAGE_REJECT_ROOT, ERGOVERITAS_HOMEPAGE_REJECT_PAGE, ERGOVERITAS_KLARO_CANARY_ROOT, KLARO_LOOPBACK_CANARY_PATH, KLARO_LOOPBACK_CONSENT_COOKIE, ergoVeritasCrossPageRejectRootFor, isErgoVeritasCrossPageRejectPair,
  ergoVeritasKlaroAuditRejectTarget, ergoVeritasProductionLaterReturns, isErgoVeritasProductionScanId, localKlaroRejectReturnSchema, ergoVeritasProductionRejectTarget, ergoVeritasKlaroRejectTarget, isErgoVeritasKlaroCanaryPage, isKlaroLoopbackCanaryPage, klaroLoopbackRejectTarget,
  ERGOVERITAS_NESTED_REJECT_ORIGIN, isErgoVeritasKlaroChoiceCanaryPage,
  SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY, isExactHttpsCrossPageRejectPair,
  isLocalKlaroRejectReturnPage, localDirtyCookieServiceIds, type CanonicalEvidenceBundle, type FullSiteCrossPageReject, type LocalKlaroRejectReturn, type LocalRejectReturn,
} from "@certscore/contracts";
import {
  assertPublicNetworkUrl, buildCanonicalPostAcceptActionRecipes, buildCanonicalPostRefusalActionRecipes,
  buildGpcActivityComparison, buildGpcProductionAssessment, buildGpcResponseAssessment,
  guardedPublicFetch, inventoryConfiguration, inventoryHash, localKlaroFixtureOrigin, localLiveKlaroEnabled, proxyFetch, publicNetworkGuardEnabled, runPostAcceptObserver, runPostRefusalObserver, runScan,
  runLocalKlaroRejectReturn, type PostRefusalObserverInput, type PostAcceptActionRecipe, type PostAcceptObserverInput, type RunScanInput,
} from "@certscore/scan-core";
import { crawlDisplayUrl, crawlExclusion, getCrawlerProductToken, getCrawlerUserAgent, parseCrawlRobots, robotsAllows, type RobotsPolicy } from "@website-signal-risk-scanner/shared";
import { buildLocalV2DagLambdaLaneRun, verifyRuntimeFixedScannerRoute } from "./handler";
import { isLocalKlaroFixtureHomepage, isLocalErgoVeritasHomepage, isLocalErgoVeritasHomepageReject, isScopedLocalOneTrustRejectReturn, isScopedLiveKlaroChoiceVisit, isScopedProductionKlaroReturn, localLiveKlaroAuditRejectEnabled, type ProductionKlaroReturnScope } from "@certscore/scan-core/public-network-guard";
import { localOneTrustRejectCookie, runLocalOneTrustRejectReturn } from "@certscore/scan-core/local-onetrust-reject-return";
import { runLocalKlaroIndividualSelection } from "@certscore/scan-core/local-klaro-individual-selection";
import { claimLocalIndividualSelection, claimLocalLaterReturn, isSelectedLocalLaterReturn } from "./local-full-site-later-return";
import { claimProductionLaterReturn, loadProductionErgoVeritasGrant } from "./ergoveritas-production-journeys";
import { localCrossPageRejectTarget, withCrawlRejectRoute } from "@certscore/scan-core/public-network-guard";
import { createOpenAiScreenshotSafetyClassifier } from "./screenshot-safety";

export const FULL_SITE_PRIVACY_LANE = "certscore.full-site-privacy-lane.v1";
const jobIdentity = {
  contractVersion: z.literal(FULL_SITE_PRIVACY_LANE), parentScanId: z.string().uuid(), pageId: z.string().uuid(),
  attemptId: z.string().uuid(),
};
const jobCapture = {
  fixedScannerRoute: fixedScannerRouteSchema.optional(),
  url: z.string().url(), finalUrl: z.string().url(), region: z.enum(["us-west-1", "eu-west-1", "eu-central-1"]),
  configurationHash: z.string().regex(/^[a-f0-9]{64}$/), profile: z.enum(["standard", "tiny"]),
  waitMode: z.enum(["fast", "full"]), deadline: z.number().int().positive(),
};
const schema = z.object({ ...jobIdentity, lane: z.enum(["gpc", "accept", "reject"]), ...jobCapture }).strict();
const crossPageJobSchema = z.object({ ...jobIdentity, lane: z.literal("cross-page-reject"), ...jobCapture, rejectUrl: z.string().url() }).strict();
type ChoiceJob = z.infer<typeof schema>;
type CrossPageJob = z.infer<typeof crossPageJobSchema>;
type Job = ChoiceJob | CrossPageJob;
type Lane = ChoiceJob["lane"];
type Grant = {
  fixedScannerRoute?: FixedScannerRoute;
  scanId: string; pageId: string; attemptId: string; url: string; hosts: string[]; robots: RobotsPolicy;
  configurationHash: string; configuration: { profile: "standard" | "tiny"; waitMode: "fast" | "full"; }; region: string; bucket: string; artifactPrefix: string;
};
type Raw = Awaited<ReturnType<typeof runPostAcceptObserver>> | Awaited<ReturnType<typeof runPostRefusalObserver>> | CanonicalEvidenceBundle;
export const lanes = ["gpc", "accept", "reject"] as const;
type WithdrawalReceiver = NonNullable<PostAcceptObserverInput["onLocalKlaroWithdrawal"]>;
type ReturnReceiver = (receipt: LocalKlaroRejectReturn) => void;
type RejectReturnReceiver = (receipt: LocalRejectReturn) => void;
type ProductionReturn = { scope: ProductionKlaroReturnScope; claim: () => Promise<boolean> };
type ChoiceContinuation = {
  packet: Raw;
  withdrawal?: Parameters<WithdrawalReceiver>[0];
  laterReturn?: LocalKlaroRejectReturn;
};
const continuationVersion = "certscore.ergoveritas-choice-continuation.v1";
const localKlaroAcceptRecipe = {
  artifactVersion: "certscore.post_accept_action_recipe.v1",
  recipeId: "local-klaro-withdrawal-accept-v1",
  resolverMethod: "local_fixture_recipe",
  controlSelector: "#klaro #klaro-cookie-notice button.cm-btn-success",
  bannerSelector: "#klaro-cookie-notice",
  confirmation: { kind: "cmp_cookie_values_equal", cookies: [{
    name: "certscore_klaro_fixture", path: "/",
    expectedValue: encodeURIComponent(JSON.stringify({ "fixture-analytics": true })),
  }] },
} satisfies PostAcceptActionRecipe;
const localKlaroDirtyCookieControlsAcceptRecipe = {
  ...localKlaroAcceptRecipe,
  recipeId: "local-klaro-dirty-cookie-controls-accept-v1",
  confirmation: { kind: "cmp_cookie_values_equal", cookies: [{
    name: KLARO_LOOPBACK_CONSENT_COOKIE, path: "/",
    expectedValue: encodeURIComponent(JSON.stringify(Object.fromEntries(
      ["fixture-analytics", ...localDirtyCookieServiceIds].map(id => [id, true]),
    ))),
  }] },
} satisfies PostAcceptActionRecipe;
const localOneTrustRejectRecipe = {
  artifactVersion: "certscore.post_refusal_action_recipe.v1",
  recipeId: "local-onetrust-return-reject-v1",
  cmpId: "OneTrust",
  resolverMethod: "local_fixture_recipe",
  controlSelector: "#onetrust-reject-all-handler",
  bannerSelector: "#onetrust-banner-sdk",
  confirmation: { kind: "cmp_cookie_values_equal", cookies: [
    { name: "OptanonConsent", path: "/", expectedValue: localOneTrustRejectCookie },
  ] },
} satisfies PostRefusalObserverInput["recipe"];
const maxBytes = 32 * 1024 * 1024;
const digest = (value: Buffer) => createHash("sha256").update(value).digest("hex");

export function fullSiteCrossPageRejectEnabled(scanId: string, url: string, execution: "aws" | "local" = "aws") {
  if (execution !== "local" || !z.string().uuid().safeParse(scanId).success || process.env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID !== scanId ||
      !URL.canParse(url)) return false;
  const origin = new URL(url).origin;
  if (ergoVeritasKlaroAuditRejectTarget(url)) return localLiveKlaroAuditRejectEnabled();
  return isLocalKlaroFixtureHomepage(url) || isLocalErgoVeritasHomepage(url) || origin === localKlaroFixtureOrigin() && isKlaroLoopbackCanaryPage(url) ||
    localLiveKlaroEnabled() && isErgoVeritasKlaroCanaryPage(url);
}

function artifactParentPrefix(job: Job) {
  const prefix = process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX?.replace(/\/$/, "");
  if (!prefix) throw new Error("Missing crawl artifact prefix");
  return `${prefix}/full-site-privacy/${job.parentScanId}`;
}

function artifactKey(job: Job) {
  return `${artifactParentPrefix(job)}/${job.pageId}/${job.attemptId}/${job.lane}.json`;
}

function retainLane(bundle: CanonicalEvidenceBundle, workerLane: "runtime_evidence" | "gpc_observation") {
  if (!bundle.region) throw new Error("Missing crawl region");
  const lane = buildLocalV2DagLambdaLaneRun({ bundle, workerLane, region: bundle.region });
  if (!lane) throw new Error("Missing crawl runtime lane");
  // Inventory omits the full runtime DOM diagnostic. A same-document HTML
  // response and a later identified snapshot can establish access independently.
  if (lane.accessOutcome === "unknown" && !lane.challengeDetected && !bundle.scanNoGoAssessment &&
    lane.executionOutcome === "success" && bundle.scanEvidenceLaneAssessment?.outcome === "usable") {
    const finalUrl = bundle.resourceInventoryContext?.finalUrl;
    const requests = new Set(bundle.networkEvents.filter(event => event.isMainFrame &&
      event.resourceType === "document" && event.requestUrl === finalUrl).map(event => event.requestId));
    const captured = finalUrl && bundle.networkResponseEvents.some(response => response.requestId &&
      requests.has(response.requestId) && response.responseUrl === finalUrl && typeof response.status === "number" &&
      response.status >= 200 && response.status < 300 && /^(text\/html|application\/xhtml\+xml)(;|$)/i.test(response.contentType ?? "") &&
      bundle.domSnapshots.some(snapshot => snapshot.url === finalUrl && snapshot.documentIdentity?.token &&
        snapshot.capturedAtMs >= response.timestampMs && snapshot.textExcerpt?.trim()));
    if (captured) return { ...bundle, scanLaneRuns: [{ ...lane, accessOutcome: "representative_page" as const }] };
  }
  return { ...bundle, scanLaneRuns: [lane] };
}

export async function collectSitePrivacyLane(input: unknown, withdrawal?: {
  receive?: WithdrawalReceiver;
  receiveLaterReturn?: ReturnReceiver;
  requireActivityEvidence?: boolean;
  signal: AbortSignal;
}, laterReturn?: {
  receive: RejectReturnReceiver;
  signal: AbortSignal;
}, production?: ProductionReturn): Promise<Raw> {
  const job = schema.parse(input);
  if (production && (production.scope.parentScanId !== job.parentScanId || job.url !== job.finalUrl ||
      (production.scope.path === "withdrawal" ? job.lane !== "accept" : job.lane !== "reject") ||
      !isScopedProductionKlaroReturn(job.finalUrl, production.scope))) throw new Error("Unbound production later return");
  const liveCanaryScanId = isScopedLiveKlaroChoiceVisit(job.finalUrl, job.parentScanId) ? job.parentScanId : undefined;
  const oneTrust = !!laterReturn && isScopedLocalOneTrustRejectReturn(job.finalUrl, job.parentScanId);
  const loopback = isKlaroLoopbackCanaryPage(job.finalUrl) && new URL(job.finalUrl).origin === localKlaroFixtureOrigin();
  const expiryComparison = !!laterReturn && loopback && process.env.CERTSCORE_FULL_SITE_KLARO_LOCAL_STORAGE === "1" &&
    job.parentScanId === process.env.CERTSCORE_LOCAL_REJECT_RETURN_EXPIRY_SCAN_ID;
  const cookieExpiry = !!laterReturn && loopback && job.parentScanId === process.env.CERTSCORE_LOCAL_COOKIE_REJECT_EXPIRY_SCAN_ID;
  const withdrawalCookieExpiry = !!withdrawal?.receiveLaterReturn && loopback &&
    job.parentScanId === process.env.CERTSCORE_LOCAL_WITHDRAWAL_COOKIE_EXPIRY_SCAN_ID;
  const returnTarget = production || liveCanaryScanId || loopback &&
    isLocalKlaroRejectReturnPage(job.finalUrl, expiryComparison || cookieExpiry || withdrawalCookieExpiry);
  if (withdrawal && (job.lane !== "accept" || job.url !== job.finalUrl || (!production && !liveCanaryScanId && !loopback)))
    throw new Error("Unbound local scanner withdrawal target");
  if (withdrawal?.receiveLaterReturn && (!withdrawal.receive || !returnTarget ||
      !production && job.parentScanId !== process.env.CERTSCORE_LOCAL_WITHDRAWAL_RETURN_SCAN_ID)) {
    throw new Error("Unbound local scanner later withdrawal return target");
  }
  if (laterReturn && (job.lane !== "reject" || !production && job.parentScanId !== process.env.CERTSCORE_LOCAL_REJECT_RETURN_SCAN_ID ||
      job.url !== job.finalUrl || !(returnTarget || oneTrust))) throw new Error("Unbound local scanner later Reject return target");
  if (!publicNetworkGuardEnabled() || job.region !== process.env.AWS_REGION ||
    inventoryHash(inventoryConfiguration(job.region, job.profile, job.waitMode)) !== job.configurationHash)
    throw new Error("Unbound crawl lane configuration");
  const signal = AbortSignal.timeout(Math.max(1, Math.min(32_000, job.deadline - Date.now())));
  if (job.deadline <= Date.now()) throw new Error("Crawl lane deadline reached");
  await verifyRuntimeFixedScannerRoute(job.fixedScannerRoute);
  signal.throwIfAborted();
  await assertPublicNetworkUrl(job.finalUrl, { signal });
  const dir = await mkdtemp(join(tmpdir(), "crawl-choice-"));
  try {
    if (job.lane === "gpc") {
      const urls = [job.url, job.finalUrl];
      const bundle = await runScan({
        scanId: job.attemptId, url: job.url, region: job.region, profile: job.profile, outDir: dir,
        evidenceLane: "gpc_observation", retainGpcObservation: true, preConsentScreenshotMode: "never", signal,
        scenarioResourceMode: job.waitMode === "fast" ? "lean" : "normal",
        crawlPageCapture: { navigationHosts: urls.map(url => new URL(url).hostname), navigationAllowed: url => urls.includes(url) }
      });
      return retainLane(bundle, "gpc_observation");
    }
    const configs = buildPostActionObservationDispatchConfigs({
      intent: {
        orchestrationMode: "sharded",
        postAcceptWorkerEnabled: true, postRefusalRejectWorkerEnabled: true,
        postAcceptWorkerRolloutMode: "all_eligible", postRefusalRejectWorkerRolloutMode: "all_eligible"
      },
      targetUrl: job.finalUrl, scanId: job.attemptId
    });
    const config = job.lane === "accept" ? configs.postAcceptObservation : configs.postRefusalObservation;
    if (!config || config.resolver.kind !== "canonical_cmp_registry") throw new Error("Ineligible crawl choice target");
    const common = {
      url: job.finalUrl, crawlPageExactUrl: job.finalUrl, parentScanId: job.attemptId,
      scanId: job.attemptId + (job.lane === "accept" ? ":accept_observation" : ":reject_observation"),
      interactionAuthorization: (oneTrust || isKlaroLoopbackCanaryPage(job.finalUrl)) ? config.interactionAuthorization
        : { kind: "scan_target" as const, normalizedUrl: job.finalUrl, scanId: job.attemptId, authorizationId: "sharded_scan_exact_target.v1" as const },
      actionSearchTimeoutMs: config.actionSearchTimeoutMs,
      confirmationTimeoutMs: config.confirmationTimeoutMs, observationWindowMs: config.observationWindowMs,
      dispatchDelayMs: 0, boundControlDispatch: true, productionProjectable: true, signal, outDir: dir,
      recipeSetId: config.resolver.recipeSetId, runtimeGraph: { scanId: job.attemptId, mode: "project" as const }
    };
    if (job.lane === "accept") {
      const dirtyCookieControls = loopback && job.parentScanId === process.env.CERTSCORE_LOCAL_KLARO_DIRTY_COOKIE_CONTROLS_SCAN_ID &&
        job.finalUrl === new URL(KLARO_LOOPBACK_CANARY_PATH + "dirty.html", job.finalUrl).href;
      const recipes = withdrawal ? [dirtyCookieControls ? localKlaroDirtyCookieControlsAcceptRecipe : localKlaroAcceptRecipe]
        : buildCanonicalPostAcceptActionRecipes();
      let withdrawalReceipt: Parameters<WithdrawalReceiver>[0] | undefined;
      let savedState: Parameters<NonNullable<PostAcceptObserverInput["onLocalKlaroWithdrawalState"]>>[0] | undefined;
      const packet = await runPostAcceptObserver({
        ...common, recipe: recipes[0]!, recipeCandidates: recipes,
        allowCanonicalAcceptDiscovery: !withdrawal, formSnapshotReviewer: createOpenAiScreenshotSafetyClassifier(),
        observeWithdrawal: !withdrawal,
        localSyntheticCollectorScanId: job.parentScanId,
        withdrawalDeadlineAtMs: job.deadline,
        ...(withdrawal ? {
          onLocalKlaroWithdrawal: withdrawal.receive ? receipt => {
            withdrawalReceipt = receipt;
            withdrawal.receive?.(receipt);
          } : undefined,
          onLocalKlaroWithdrawalState: withdrawal.receiveLaterReturn ? state => { savedState = state; } : undefined,
          localLiveKlaroChoiceScanId: liveCanaryScanId,
          requireFullConfiguredWindow: true,
          requireWithdrawalActivity: withdrawal.requireActivityEvidence,
          retainConfirmedAfterClickInventory: true,
          signal: AbortSignal.any([signal, withdrawal.signal]),
          productionKlaroReturn: production?.scope,
        } : {}),
      });
      if (withdrawal?.receiveLaterReturn) {
        const completed = withdrawalReceipt?.status === "completed";
        if (completed && savedState && production && !await production.claim()) return packet;
        withdrawal.receiveLaterReturn(completed && savedState
          ? await runLocalKlaroRejectReturn(job.finalUrl, savedState, withdrawal.signal, liveCanaryScanId,
            withdrawalCookieExpiry ? "cookie-expiry" : undefined, production?.scope)
          : { version: "local_klaro_reject_return.v1", url: job.finalUrl, status: "unavailable",
            reason: completed ? "saved_choice_unavailable" : "reject_not_verified" });
      }
      return packet;
    }
    const recipes = oneTrust ? [localOneTrustRejectRecipe] : expiryComparison ? [{
      artifactVersion: "certscore.post_refusal_action_recipe.v1",
      recipeId: "certscore-local-klaro-storage-later-reject-v1",
      cmpId: "certscore_local_fixture",
      controlSelector: '[data-certscore-consent-action="reject"]',
      bannerSelector: "#certscore-fixture-consent-banner",
      confirmation: { kind: "local_storage_equals", key: KLARO_LOOPBACK_CONSENT_COOKIE,
        expectedValue: encodeURIComponent(JSON.stringify({ "fixture-analytics": false })) },
    } satisfies PostRefusalObserverInput["recipe"]] : buildCanonicalPostRefusalActionRecipes();
    const state: { captured?: Parameters<NonNullable<PostRefusalObserverInput["onLocalRejectReturnState"]>>[0] } = {};
    const packet = await runPostRefusalObserver({ ...common, recipe: recipes[0]!, recipeCandidates: recipes, allowCanonicalRejectDiscovery: !expiryComparison && !oneTrust,
      ...(laterReturn ? { signal: AbortSignal.any([signal, laterReturn.signal]),
        localOneTrustRejectScanId: oneTrust ? job.parentScanId : undefined,
        localLiveKlaroChoiceScanId: liveCanaryScanId, localKlaroRejectExpiryComparison: expiryComparison || cookieExpiry,
        productionKlaroReturn: production?.scope,
        onLocalRejectReturnState: value => { state.captured = value; } } : {}),
    });
    if (laterReturn) {
      if (state.captured && production && !await production.claim()) return packet;
      const receipt = state.captured ? oneTrust
        ? await runLocalOneTrustRejectReturn(job.finalUrl, state.captured, laterReturn.signal, job.parentScanId)
        : await runLocalKlaroRejectReturn(job.finalUrl, state.captured, laterReturn.signal, liveCanaryScanId,
          cookieExpiry ? "cookie-expiry" : expiryComparison ? job.finalUrl.endsWith("/dirty.html") ? "keep" : "expire" : undefined, production?.scope)
        : { version: oneTrust ? "local_onetrust_reject_return.v1" : "local_klaro_reject_return.v1", url: job.finalUrl, status: "unavailable",
          reason: packet.refusalRegistration.status === "confirmed" ? "saved_choice_unavailable" : "reject_not_verified" } as const;
      laterReturn.receive(receipt);
    }
    return packet;
  } finally { await rm(dir, { recursive: true, force: true }); }
}

// Each synchronous Lambda returns a small receipt. Larger packets travel through S3.
export async function handleSitePrivacyLane(event: unknown) {
  const job = z.union([schema, crossPageJobSchema]).parse(event);
  const bucket = process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET;
  if (!bucket || process.env.CERTSCORE_FULL_SITE_INVENTORY_WORKER !== "1") throw new Error("Invalid crawl lane worker");
  const productionGrant = job.lane === "cross-page-reject" &&
      ergoVeritasProductionRejectTarget(job.url) === job.rejectUrl
    ? await loadProductionErgoVeritasGrant(job.parentScanId, job.region, AbortSignal.timeout(2_000))
    : undefined;
  const crossPageAuthorized = job.lane === "cross-page-reject" && (productionGrant ||
    (fullSiteCrossPageRejectEnabled(job.parentScanId, job.url) &&
      isErgoVeritasCrossPageRejectPair(job.finalUrl, job.rejectUrl)));
  if (job.lane === "cross-page-reject" && (!crossPageAuthorized || job.url !== job.finalUrl ||
    !publicNetworkGuardEnabled() || job.region !== process.env.AWS_REGION ||
    inventoryHash(inventoryConfiguration(job.region, job.profile, job.waitMode)) !== job.configurationHash)) {
    throw new Error("Unbound full-site cross-page Reject job");
  }
  const key = artifactKey(job);
  const store = new S3Client({ region: job.region });
  if (job.deadline <= Date.now()) throw new Error("Crawl lane deadline reached");
  const crossPageSignal = job.lane === "cross-page-reject"
    ? AbortSignal.timeout(Math.max(1, Math.min(32_000, job.deadline - Date.now()))) : undefined;
  const io = crossPageSignal ? { abortSignal: crossPageSignal } : {};
  const grant = await store.send(new GetObjectCommand({ Bucket: bucket, Key: key + ".grant" }), io);
  const serialized = JSON.stringify(job);
  if (job.deadline <= Date.now() || grant.ContentLength !== Buffer.byteLength(serialized) ||
    await grant.Body?.transformToString() !== serialized) throw new Error("Crawl lane grant mismatch");
  // Duplicate invocations cannot exercise a privacy choice twice for one attempt.
  await store.send(new PutObjectCommand({ Bucket: bucket, Key: key + ".claim", Body: "1", IfNoneMatch: "*" }), io);
  let result: unknown;
  if (job.lane === "cross-page-reject") {
    // The full-site scheduler can redeliver a page with a new attempt ID.
    const claim = `${artifactParentPrefix(job)}/cross-page-reject-claims/${digest(Buffer.from(job.finalUrl))}`;
    await store.send(new PutObjectCommand({ Bucket: bucket, Key: claim, Body: job.attemptId, IfNoneMatch: "*" }), io);
    await Promise.all([job.finalUrl, job.rejectUrl].map(url => assertPublicNetworkUrl(url, { signal: crossPageSignal })));
    crossPageSignal?.throwIfAborted();
    const { runCrossPageRejectPilot } = await import("@certscore/scan-core/cross-page-reject-journey");
    result = await runCrossPageRejectPilot({ contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION, scanId: job.attemptId,
      auditedUrl: job.finalUrl, rejectUrl: job.rejectUrl }, crossPageSignal,
      productionGrant && { grant: productionGrant, parentScanId: job.parentScanId });
  } else {
    const path = job.lane === "accept" && job.url === ergoVeritasProductionLaterReturns.withdrawal ? "withdrawal"
      : job.lane === "reject" && job.url === ergoVeritasProductionLaterReturns.reject ? "reject" : undefined;
    const signal = AbortSignal.timeout(Math.max(1, job.deadline - Date.now() - 1_000));
    const scope = path && job.finalUrl === job.url
      ? await loadProductionErgoVeritasGrant(job.parentScanId, job.region, signal) : undefined;
    const prefix = process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX;
    if (scope && path && prefix) {
      const value: Omit<ChoiceContinuation, "packet"> = {};
      const production: ProductionReturn = { scope: { grant: scope, parentScanId: job.parentScanId, path },
        claim: () => claimProductionLaterReturn({
          grant: scope, path, url: job.url, bucket, prefix, attemptId: job.attemptId, signal, store,
        }) };
      const receiveReturn = (receipt: LocalKlaroRejectReturn) => { value.laterReturn = receipt; };
      const packet = await collectSitePrivacyLane(job, path === "withdrawal" ? {
        receive: receipt => { value.withdrawal = receipt; }, receiveLaterReturn: receiveReturn,
        requireActivityEvidence: true, signal,
      } : undefined, path === "reject" ? {
        receive: receipt => { value.laterReturn = localKlaroRejectReturnSchema.parse(receipt); }, signal,
      } : undefined, production);
      result = { version: continuationVersion, packet, ...value };
    } else {
      result = await collectSitePrivacyLane(job);
    }
  }
  const bytes = Buffer.from(JSON.stringify(result));
  if (bytes.length > maxBytes) throw new Error("Crawl privacy artifact exceeds limit");
  await store.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: "application/json" }));
  return { sha256: digest(bytes), sizeBytes: bytes.length, key };
}
async function invokeLane(job: ChoiceJob, bucket: string, signal: AbortSignal): Promise<Raw | (ChoiceContinuation & { version: typeof continuationVersion })>;
async function invokeLane(job: CrossPageJob, bucket: string, signal: AbortSignal): Promise<unknown>;
async function invokeLane(job: Job, bucket: string, signal: AbortSignal): Promise<unknown> {
  const currentFunction = process.env.AWS_LAMBDA_FUNCTION_NAME;
  const fn = currentFunction && job.lane === "cross-page-reject" && process.env.CERTSCORE_FULL_SITE_INVENTORY_WORKER !== "1"
    ? currentFunction + "-inventory" : currentFunction;
  if (!fn || bucket !== process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET) throw new Error("Invalid crawl lane destination");
  const store = new S3Client({ region: job.region });
  // Only the admitted page worker creates this short-lived, exact-target grant.
  await store.send(new PutObjectCommand({
    Bucket: bucket, Key: artifactKey(job) + ".grant",
    Body: JSON.stringify(job), ContentType: "application/json", IfNoneMatch: "*"
  }), { abortSignal: signal });
  const response = await new LambdaClient({ region: job.region, maxAttempts: 1 }).send(new InvokeCommand({
    FunctionName: fn, InvocationType: "RequestResponse", Payload: Buffer.from(JSON.stringify(job)),
  }), { abortSignal: signal });
  if (response.FunctionError || !response.Payload) throw new Error("Crawl privacy worker failed");
  const receipt = z.object({
    sha256: z.string().regex(/^[a-f0-9]{64}$/), sizeBytes: z.number().int().positive().max(maxBytes),
    key: z.literal(artifactKey(job))
  }).parse(JSON.parse(Buffer.from(response.Payload).toString()));
  const object = await store.send(new GetObjectCommand({ Bucket: bucket, Key: receipt.key }), { abortSignal: signal });
  if (!object.Body || object.ContentLength !== receipt.sizeBytes) throw new Error("Crawl privacy artifact size mismatch");
  const bytes = Buffer.from(await object.Body.transformToByteArray());
  if (bytes.length !== receipt.sizeBytes || digest(bytes) !== receipt.sha256) throw new Error("Crawl privacy artifact hash mismatch");
  return JSON.parse(bytes.toString());
}

type CrossPageAdmission = {
  parentScanId: string; pageId: string; attemptId: string; url: string; finalUrl: string | null;
  region: string; configurationHash: string; profile: "standard" | "tiny"; waitMode: "fast" | "full";
  baselineVerified: boolean; bucket: string; deadline: number;
};

export async function runFullSiteCrossPageRejectLane(
  input: CrossPageAdmission,
  admitsPair: (auditedUrl: string, rejectUrl: string, signal: AbortSignal) => boolean | Promise<boolean>,
  signal: AbortSignal,
  execution: "aws" | "local" = "aws",
): Promise<FullSiteCrossPageReject | undefined> {
  const productionRejectUrl = execution === "aws" ? ergoVeritasProductionRejectTarget(input.url) : undefined;
  const productionGrant = productionRejectUrl
    ? await loadProductionErgoVeritasGrant(input.parentScanId, input.region, signal) : undefined;
  const { parentScanId, pageId, attemptId, url, finalUrl, region, configurationHash, profile, waitMode, deadline } = input;
  const scopedTarget = execution === "local" && finalUrl ? localCrossPageRejectTarget(parentScanId, finalUrl) : undefined;
  if (!productionGrant && !scopedTarget && !fullSiteCrossPageRejectEnabled(parentScanId, url, execution)) return;
  const binding = { scanId: attemptId, auditedUrl: crawlDisplayUrl(finalUrl ?? url) };
  const unavailable = (reason: Extract<FullSiteCrossPageReject["result"], { status: "unavailable" }>["reason"]): FullSiteCrossPageReject =>
    ({ ...binding, result: { status: "unavailable", reason } });
  const fixtureOrigin = execution === "local" ? localKlaroFixtureOrigin() : undefined;
  const publicRoot = ergoVeritasCrossPageRejectRootFor(url);
  const localRejectUrl = execution === "local"
    ? (localLiveKlaroAuditRejectEnabled() ? ergoVeritasKlaroAuditRejectTarget(url) : undefined) ??
      (localLiveKlaroEnabled() ? (isLocalErgoVeritasHomepageReject(url, ERGOVERITAS_HOMEPAGE_REJECT_PAGE, parentScanId)
        ? ERGOVERITAS_HOMEPAGE_REJECT_PAGE : ergoVeritasKlaroRejectTarget(url))
        : fixtureOrigin && new URL(url).origin === fixtureOrigin ? klaroLoopbackRejectTarget(url) : undefined)
    : undefined;
  const rejectUrl = (productionGrant && productionRejectUrl) ?? scopedTarget ?? localRejectUrl ?? (publicRoot && publicRoot + "reject.html");
  if (!rejectUrl) return unavailable("no_approved_route");
  if (!input.baselineVerified || !finalUrl || (scopedTarget
    ? new URL(url).origin !== new URL(finalUrl).origin : finalUrl !== url)) return unavailable("baseline_unverified");
  const remaining = deadline - Date.now();
  if (signal.aborted || remaining < CROSS_PAGE_REJECT_PILOT_BUDGET_MS) return unavailable("deadline");
  const laneSignal = AbortSignal.any([signal, AbortSignal.timeout(remaining)]);
  let admitted: boolean;
  try {
    admitted = await admitsPair(finalUrl, rejectUrl, laneSignal);
  } catch {
    return unavailable(laneSignal.aborted ? "deadline" : "crawl_policy");
  }
  if (!admitted) return unavailable("crawl_policy");
  if (laneSignal.aborted || deadline - Date.now() < CROSS_PAGE_REJECT_PILOT_BUDGET_MS) return unavailable("deadline");
  try {
    const job = crossPageJobSchema.parse({ contractVersion: FULL_SITE_PRIVACY_LANE, lane: "cross-page-reject",
      parentScanId, pageId, attemptId, url, finalUrl, rejectUrl, region, configurationHash, profile, waitMode, deadline });
    let packet: unknown;
    if (execution === "local") {
      if (process.env.AWS_LAMBDA_RUNTIME_API || process.env.NODE_ENV === "production" ||
        process.env.CERTSCORE_FULL_SITE_LOCAL_EXECUTION !== "1" || !publicNetworkGuardEnabled()) {
        throw new Error("Local full-site cross-page Reject is unavailable");
      }
      const { runCrossPageRejectPilot } = await import("@certscore/scan-core/cross-page-reject-journey");
      const fixtureResourceOrigin = process.env.CERTSCORE_LOCAL_CROSS_ORIGIN_ANALYTICS_ORIGIN;
      const captureCrossOriginAnalytics = fixtureOrigin && /\/(dirty|clean)\.html$/.test(finalUrl) &&
        parentScanId === process.env.CERTSCORE_LOCAL_CROSS_ORIGIN_ANALYTICS_SCAN_ID;
      const captureIframeAnalytics = fixtureOrigin && /\/(dirty|clean)\.html$/.test(finalUrl) &&
        parentScanId === process.env.CERTSCORE_LOCAL_IFRAME_ANALYTICS_SCAN_ID;
      const captureWorkerAnalytics = fixtureOrigin && /\/(dirty|clean)\.html$/.test(finalUrl) &&
        parentScanId === process.env.CERTSCORE_LOCAL_WORKER_ANALYTICS_SCAN_ID;
      const captureCrossOriginIframe = fixtureOrigin && /\/(dirty|clean)\.html$/.test(finalUrl) &&
        parentScanId === process.env.CERTSCORE_LOCAL_CROSS_ORIGIN_IFRAME_SCAN_ID;
      const captureNestedIframe = !!captureCrossOriginIframe && parentScanId === process.env.CERTSCORE_LOCAL_NESTED_IFRAME_SCAN_ID;
      const captureLiveNestedIframe = localLiveKlaroEnabled() && isErgoVeritasKlaroChoiceCanaryPage(finalUrl) &&
        parentScanId === process.env.CERTSCORE_LOCAL_ERGOVERITAS_NESTED_SCAN_ID;
      packet = scopedTarget ? await runCrossPageRejectPilot({
        contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION, routePolicy: SAME_ORIGIN_CROSS_PAGE_REJECT_POLICY,
        scanId: job.attemptId, localScopeScanId: parentScanId, auditedUrl: job.finalUrl, rejectUrl: job.rejectUrl,
      }, laneSignal) : await runCrossPageRejectPilot({ contractVersion: CROSS_PAGE_REJECT_PILOT_VERSION,
        scanId: job.attemptId, auditedUrl: job.finalUrl, rejectUrl: job.rejectUrl,
        ...(captureLiveNestedIframe ? { fixtureResourceOrigin: ERGOVERITAS_NESTED_REJECT_ORIGIN,
          captureCrossOriginAnalytics: true, captureNestedIframeAnalytics: true,
          fixtureCrossOriginFrameOrigin: ERGOVERITAS_NESTED_REJECT_ORIGIN } : {}),
        ...(captureCrossOriginAnalytics || captureIframeAnalytics || captureWorkerAnalytics || captureCrossOriginIframe ? { fixtureResourceOrigin,
          captureCrossOriginAnalytics: !!captureCrossOriginAnalytics || captureNestedIframe,
          captureIframeAnalytics: !!(captureIframeAnalytics || captureWorkerAnalytics || captureCrossOriginIframe && !captureNestedIframe),
          captureWorkerAnalytics: !!(captureWorkerAnalytics || captureCrossOriginIframe && !captureNestedIframe),
          ...(captureNestedIframe ? { captureNestedIframeAnalytics: true } : {}),
          ...(captureCrossOriginIframe ? { fixtureCrossOriginFrameOrigin: "http://localhost:" + new URL(finalUrl).port } : {}) } : {}) }, laneSignal);
    } else {
      packet = await invokeLane(job, input.bucket, laneSignal);
    }
    const evidence = crossPageRejectEvidenceForScan(packet, attemptId, finalUrl);
    if (!evidence || evidence.rejectUrl !== job.rejectUrl) throw new Error("Unbound cross-page Reject evidence");
    return { ...binding, result: { status: "observed", evidence } };
  } catch (error) {
    console.warn("[full-site] cross-page Reject unavailable", { pageId, reason: error instanceof Error ? error.name : "unknown" });
    return unavailable(laneSignal.aborted ? "deadline" : "worker_unavailable");
  }
}

function runWithDiscoveredRejectRoute<T>(scanId: string, finalUrl: string | null, inventory: {
  links: string[]; consentChoiceLink?: string;
} | undefined, eligible: boolean, run: () => Promise<T>) {
  const target = inventory?.consentChoiceLink;
  if (eligible && finalUrl && target && inventory.links.includes(target) && isExactHttpsCrossPageRejectPair(finalUrl, target) &&
      !crawlExclusion(target, [new URL(finalUrl).hostname])) {
    return withCrawlRejectRoute(scanId, finalUrl, target, run);
  }
  return run();
}

export async function runHomepageCrossPageRejectLane(
  input: Omit<CrossPageAdmission, "pageId" | "attemptId" | "configurationHash" | "waitMode"> & { configurationHash: string | undefined; inventory?: { links: string[]; consentChoiceLink?: string } },
  signal: AbortSignal,
  execution: "aws" | "local" = "aws",
) {
  const waitMode = (["fast", "full"] as const).find(mode =>
    inventoryHash(inventoryConfiguration(input.region, input.profile, mode)) === input.configurationHash);
  const run = () => runFullSiteCrossPageRejectLane({ ...input, pageId: input.parentScanId, attemptId: input.parentScanId,
    baselineVerified: input.baselineVerified && waitMode !== undefined,
    configurationHash: input.configurationHash ?? "", waitMode: waitMode ?? "fast" }, async (auditedUrl, rejectUrl, laneSignal) => {
    if (!publicNetworkGuardEnabled()) return false;
    // The homepage coordinator runs before full-site discovery has stored robots.txt.
    const response = await guardedPublicFetch(new URL("/robots.txt", auditedUrl), {
      headers: { "User-Agent": getCrawlerUserAgent() }, signal: AbortSignal.any([laneSignal, AbortSignal.timeout(4_000)]),
    }, {
      maxRedirects: 0, returnRedirectResponse: true,
      fetchImpl: execution === "aws" && isErgoVeritasProductionScanId(input.parentScanId) ? proxyFetch : undefined,
    });
    if (response.status === 404 || response.status === 410) {
      await response.body?.cancel();
      return true;
    }
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      return false;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 512 * 1024) return false;
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    const policy = parseCrawlRobots(Buffer.concat(chunks).toString("utf8"), getCrawlerProductToken());
    return !policy.crawlDelaySeconds && robotsAllows(auditedUrl, policy) && robotsAllows(rejectUrl, policy);
  }, signal, execution);
  return runWithDiscoveredRejectRoute(input.parentScanId, input.finalUrl, input.inventory,
    execution === "local" && input.baselineVerified && !!waitMode, run);
}

export async function runHomepageIndividualSelection(scanId: string, url: string, signal: AbortSignal) {
  if (!isLocalKlaroFixtureHomepage(url) || scanId !== process.env.CERTSCORE_LOCAL_INDIVIDUAL_SELECTION_SCAN_ID ||
      signal.aborted || !await claimLocalIndividualSelection(scanId)) return;
  return runLocalKlaroIndividualSelection(url, signal);
}

export async function runPageWithPrivacy(grant: Grant, outDir: string, signal: AbortSignal, local: boolean, captureDeadline = Infinity) {
  if (inventoryHash(inventoryConfiguration(grant.region, grant.configuration.profile, grant.configuration.waitMode)) !== grant.configurationHash)
    throw new Error("Observation configuration differs from homepage baseline");
  const allowed = (url: string) => !crawlExclusion(url, grant.hosts) && robotsAllows(url, grant.robots);
  if (!allowed(grant.url)) throw new Error("Page outside crawl admission");
  type Evidence = Parameters<NonNullable<NonNullable<RunScanInput["crawlPageCapture"]>["onInventoryEvidence"]>>[0];
  let captured: Evidence | undefined;
  const bundle = await runScan({
    scanId: grant.attemptId, url: grant.url, outDir, region: grant.region, profile: grant.configuration.profile,
    evidenceLane: "runtime_evidence", signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    resourceInventoryCrawl: true, resourceInventoryDiscovery: true, preConsentScreenshotMode: "never",
    scenarioResourceMode: grant.configuration.waitMode === "fast" ? "lean" : "normal",
    formSnapshotReviewer: createOpenAiScreenshotSafetyClassifier(), crawlPageCapture: {
      navigationHosts: grant.hosts, navigationAllowed: allowed,
      inventoryGraph: { pageId: grant.pageId, attemptId: grant.attemptId }, onInventoryEvidence: value => { captured = value; }
    }
  });
  if (!captured) throw new Error("Crawl page runtime unavailable");
  const baseline = retainLane(bundle, "runtime_evidence");
  const finalUrl = bundle.resourceInventoryContext?.finalUrl ?? null;
  const binding = {
    parentScanId: grant.scanId, pageId: grant.pageId, attemptId: grant.attemptId, configurationHash: grant.configurationHash,
    startedAt: bundle.startedAt, completedAt: bundle.completedAt, finalUrl
  };
  const packets: Partial<Record<Lane, Raw>> = {};
  const limited: Lane[] = [];
  const withdrawalMode = process.env.CERTSCORE_LOCAL_WITHDRAWAL_MODE;
  const withdrawalOrigin = localKlaroFixtureOrigin();
  const liveChoice = local && isScopedLiveKlaroChoiceVisit(grant.url, grant.scanId);
  const withdrawalRoot = liveChoice ? ERGOVERITAS_KLARO_CANARY_ROOT :
    withdrawalOrigin && withdrawalOrigin + KLARO_LOOPBACK_CANARY_PATH;
  const configuredWithdrawalPage = process.env.CERTSCORE_LOCAL_WITHDRAWAL_PAGE_URL;
  const withdrawalCookieExpirySelected = local && !liveChoice &&
    grant.scanId === process.env.CERTSCORE_LOCAL_WITHDRAWAL_COOKIE_EXPIRY_SCAN_ID;
  const comparisonPage = withdrawalRoot && withdrawalMode === "observe"
    ? withdrawalCookieExpirySelected && configuredWithdrawalPage === withdrawalRoot + "clean.html"
      ? withdrawalRoot + "runtime-transport.html"
      : process.env.CERTSCORE_LOCAL_WITHDRAWAL_COMPARE_CLEAN === "1" && configuredWithdrawalPage === withdrawalRoot + "dirty.html"
        ? withdrawalRoot + "clean.html" : undefined
    : undefined;
  const defaultFixtureWithdrawal = local && !withdrawalMode &&
    isKlaroLoopbackCanaryPage(grant.url) && new URL(grant.url).origin === withdrawalOrigin;
  const activityBasedWithdrawal = withdrawalMode === "activity" || defaultFixtureWithdrawal;
  const selectedWithdrawalPage = grant.url === configuredWithdrawalPage || grant.url === comparisonPage;
  const withdrawalTarget = defaultFixtureWithdrawal ||
    local && grant.scanId === process.env.CERTSCORE_LOCAL_WITHDRAWAL_SCAN_ID &&
    (activityBasedWithdrawal || selectedWithdrawalPage && (withdrawalMode === "observe" || withdrawalMode === "baseline")) &&
    (liveChoice || isKlaroLoopbackCanaryPage(grant.url) && new URL(grant.url).origin === withdrawalOrigin);
  let withdrawal: Parameters<WithdrawalReceiver>[0] | undefined;
  const withdrawalSelected = withdrawalTarget && (activityBasedWithdrawal || withdrawalMode === "observe");
  const laterWithdrawalEligible = local && withdrawalSelected &&
    isSelectedLocalLaterReturn(grant.scanId, grant.url, "withdrawal") &&
    (liveChoice || isLocalKlaroRejectReturnPage(grant.url, withdrawalCookieExpirySelected));
  let laterWithdrawalReturn: LocalKlaroRejectReturn | undefined;
  const expiryComparisonSelected = process.env.CERTSCORE_FULL_SITE_KLARO_LOCAL_STORAGE === "1" &&
    grant.scanId === process.env.CERTSCORE_LOCAL_REJECT_RETURN_EXPIRY_SCAN_ID;
  const cookieExpirySelected = grant.scanId === process.env.CERTSCORE_LOCAL_COOKIE_REJECT_EXPIRY_SCAN_ID;
  const oneTrustReturn = local && isScopedLocalOneTrustRejectReturn(grant.url, grant.scanId);
  const laterReturnEligible = local && isSelectedLocalLaterReturn(grant.scanId, grant.url, "reject") &&
    (oneTrustReturn || liveChoice || isLocalKlaroRejectReturnPage(grant.url, expiryComparisonSelected || cookieExpirySelected) &&
      new URL(grant.url).origin === withdrawalOrigin && (!cookieExpirySelected || !grant.url.endsWith("/dirty.html")));
  let laterRejectReturn: LocalRejectReturn | undefined;
  const baselineVerified = !!finalUrl && allowed(finalUrl) && baseline.scanLaneRuns[0]!.accessOutcome === "representative_page" &&
    captured.moduleRun.status === "completed" && bundle.resourceInventoryContext?.configurationHash === grant.configurationHash;
  const [laterReturnSelected, laterWithdrawalSelected] = await Promise.all([
    laterReturnEligible && claimLocalLaterReturn(grant.scanId, "reject"),
    laterWithdrawalEligible && claimLocalLaterReturn(grant.scanId, "withdrawal"),
  ]);
  const deadline = Date.now() + 32_000;
  const productionGrant = !local && (grant.url === ergoVeritasProductionLaterReturns.reject ||
    grant.url === ergoVeritasProductionLaterReturns.withdrawal)
    ? await loadProductionErgoVeritasGrant(grant.scanId, grant.region, signal)
    : undefined;
  const runReturn = () => runFullSiteCrossPageRejectLane({ ...grant.configuration, ...binding, url: grant.url, region: grant.region,
      bucket: grant.bucket, baselineVerified, deadline },
      (auditedUrl, rejectUrl) => !grant.robots.crawlDelaySeconds && allowed(auditedUrl) && allowed(rejectUrl), signal, local ? "local" : "aws");
  const crossPageReject = runWithDiscoveredRejectRoute(grant.scanId, finalUrl, bundle.resourceInventoryContext,
    local && baselineVerified, runReturn);
  if (baselineVerified && finalUrl) {
    await Promise.all(lanes.map(async lane => {
      try {
        const productionPath = productionGrant && finalUrl === grant.url &&
          (lane === "reject" && grant.url === ergoVeritasProductionLaterReturns.reject ? "reject" :
            lane === "accept" && grant.url === ergoVeritasProductionLaterReturns.withdrawal ? "withdrawal" : undefined);
        const job = schema.parse({
          profile: grant.configuration.profile, waitMode: grant.configuration.waitMode,
          contractVersion: FULL_SITE_PRIVACY_LANE, parentScanId: grant.scanId, pageId: grant.pageId, attemptId: grant.attemptId,
          ...(grant.fixedScannerRoute ? { fixedScannerRoute: grant.fixedScannerRoute } : {}),
          region: grant.region, configurationHash: grant.configurationHash, url: grant.url, finalUrl, lane, deadline: productionPath ? Math.min(captureDeadline - 1_000, Date.now() + 52_000) : deadline
        });
        const result = local
          ? await collectSitePrivacyLane(job, withdrawalTarget && finalUrl === grant.url && lane === "accept"
            ? { receive: withdrawalSelected ? receipt => { withdrawal = receipt; } : undefined,
              receiveLaterReturn: laterWithdrawalSelected ? receipt => { laterWithdrawalReturn = receipt; } : undefined,
              requireActivityEvidence: activityBasedWithdrawal, signal } : undefined,
            laterReturnSelected && finalUrl === grant.url && lane === "reject"
              ? { receive: receipt => { laterRejectReturn = receipt; }, signal } : undefined)
          : await invokeLane(job, grant.bucket, signal);
        const continuation = "version" in result && result.version === continuationVersion && "packet" in result ? result : undefined;
        if (continuation && (!productionPath || continuation.withdrawal && (productionPath !== "withdrawal" || continuation.withdrawal.url !== finalUrl) ||
          continuation.laterReturn && continuation.laterReturn.url !== finalUrl)) throw new Error("Unbound privacy continuation");
        const packet = continuation?.packet ?? result as Raw;
        if (lane === "gpc" ? packet.scanId !== grant.attemptId || !("url" in packet) || packet.url !== grant.url || packet.region !== grant.region :
          !("parentScanId" in packet) || packet.parentScanId !== grant.attemptId || (packet.targetUrl !== finalUrl && !matchesDirectQueryActionTarget(packet, finalUrl)) ||
          packet.scanId !== grant.attemptId + (lane === "accept" ? ":accept_observation" : ":reject_observation")) throw new Error("Unbound crawl lane");
        packets[lane] = packet;
        if (continuation?.withdrawal) withdrawal = continuation.withdrawal;
        if (continuation?.laterReturn) {
          const receipt = localKlaroRejectReturnSchema.parse(continuation.laterReturn);
          if (productionPath === "withdrawal") laterWithdrawalReturn = receipt;
          else laterRejectReturn = receipt;
        }
      } catch (error) {
        limited.push(lane);
        console.warn("[full-site] privacy lane unavailable", { pageId: grant.pageId, lane, reason: error instanceof Error ? (local ? error.message.split("\n")[0]?.slice(0, 180) : error.name) : "unknown" });
      }
    }));
  } else limited.push(...lanes);
  const gpc = packets.gpc as CanonicalEvidenceBundle | undefined;
  const source = (name: string, value: CanonicalEvidenceBundle) => {
    const bytes = Buffer.from(JSON.stringify(value));
    return {
      bytes, bundle: value, pointer: {
        uri: `s3://${grant.bucket}/${grant.artifactPrefix}/${grant.pageId}/${grant.attemptId}/evidence.json#${name}`,
        sha256: digest(bytes), sizeBytes: bytes.length
      }
    };
  };
  const off = source("baseline", baseline), on = gpc ? source("gpc", gpc) : undefined;
  const comparison = buildGpcResponseAssessment({
    baseline, baselineArtifact: off.pointer, gpc, gpcArtifact: on?.pointer,
    ...(!gpc ? { failureReason: "gpc_worker_failed" as const } : {})
  });
  const assessment = buildGpcProductionAssessment({ scanId: grant.attemptId, comparison, source: on });
  const activity = buildGpcActivityComparison({ scanId: grant.attemptId, baseline: off, gpc: on, observation: assessment.observation });
  const fullSiteCrossPageReject = await crossPageReject;
  const pagePrivacy = {
    version: "crawl_page_privacy.v1", ...binding, requestedUrl: grant.url, region: grant.region,
    baseline, ...packets, limited, assessment, activity,
    ...(withdrawalSelected || withdrawal ? { withdrawal: withdrawal ?? {
      version: "local_klaro_withdrawal.v1", status: "unavailable",
      reason: finalUrl !== grant.url ? "exact_target_unavailable"
        : limited.includes("accept") ? "accept_lane_unavailable" : "accept_not_verified", url: grant.url,
    } } : {}),
    ...(laterReturnSelected || laterRejectReturn ? { laterRejectReturn: laterRejectReturn ?? {
      version: oneTrustReturn ? "local_onetrust_reject_return.v1" : "local_klaro_reject_return.v1", status: "unavailable", url: grant.url,
      reason: finalUrl !== grant.url ? "exact_target_unavailable" : "reject_not_verified",
    } } : {}),
    ...(laterWithdrawalSelected || laterWithdrawalReturn ? { laterWithdrawalReturn: laterWithdrawalReturn ?? {
      version: "local_klaro_reject_return.v1", status: "unavailable", url: grant.url,
      reason: finalUrl !== grant.url ? "exact_target_unavailable" : "reject_not_verified",
    } } : {}),
  };
  return {
    evidence: {
      ...storeFullSiteChoiceEvidence({ ...captured, siteIntegrityPageCapture: binding }, pagePrivacy),
      ...(fullSiteCrossPageReject ? { fullSiteCrossPageReject } : {}),
    },
    finalUrl, links: bundle.resourceInventoryContext?.links ?? [],
    startedAt: bundle.startedAt, completedAt: bundle.completedAt
  };
}
