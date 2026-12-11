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
  buildPostActionObservationDispatchConfigs, ERGOVERITAS_KLARO_CANARY_ROOT, KLARO_LOOPBACK_CANARY_PATH,
  KLARO_LOOPBACK_CONSENT_COOKIE, isKlaroLoopbackCanaryPage,
  localDirtyCookieServiceIds, type CanonicalEvidenceBundle,
} from "@certscore/contracts";
import {
  assertPublicNetworkUrl, buildCanonicalPostAcceptActionRecipes, buildCanonicalPostRefusalActionRecipes,
  buildGpcActivityComparison, buildGpcProductionAssessment, buildGpcResponseAssessment,
  inventoryConfiguration, inventoryHash, localKlaroFixtureOrigin, publicNetworkGuardEnabled, runPostAcceptObserver, runPostRefusalObserver, runScan,
  type PostAcceptActionRecipe, type PostAcceptObserverInput, type RunScanInput,
} from "@certscore/scan-core";
import { crawlExclusion, robotsAllows, type RobotsPolicy } from "@website-signal-risk-scanner/shared";
import { buildLocalV2DagLambdaLaneRun } from "./handler";
import { isLocalKlaroFixtureHomepage, isScopedLiveKlaroChoiceVisit } from "@certscore/scan-core/public-network-guard";
import { runLocalKlaroIndividualSelection } from "@certscore/scan-core/local-klaro-individual-selection";
import { claimLocalIndividualSelection } from "./local-full-site-individual-selection";
import { createOpenAiScreenshotSafetyClassifier } from "./screenshot-safety";

export const FULL_SITE_PRIVACY_LANE = "certscore.full-site-privacy-lane.v1";
export const lanes = ["gpc", "accept", "reject"] as const;
const jobIdentity = {
  contractVersion: z.literal(FULL_SITE_PRIVACY_LANE), parentScanId: z.string().uuid(), pageId: z.string().uuid(),
  attemptId: z.string().uuid(),
};
const jobCapture = {
  url: z.string().url(), finalUrl: z.string().url(), region: z.enum(["us-west-1", "eu-west-1", "eu-central-1"]),
  configurationHash: z.string().regex(/^[a-f0-9]{64}$/), profile: z.enum(["standard", "tiny"]),
  waitMode: z.enum(["fast", "full"]), deadline: z.number().int().positive(),
};
const schema = z.object({ ...jobIdentity, lane: z.enum(lanes), ...jobCapture }).strict();
type Job = z.infer<typeof schema>;
type Lane = Job["lane"];
type Grant = {
  scanId: string; pageId: string; attemptId: string; url: string; hosts: string[]; robots: RobotsPolicy;
  configurationHash: string; configuration: { profile: "standard" | "tiny"; waitMode: "fast" | "full"; }; region: string; bucket: string; artifactPrefix: string;
};
type Raw = Awaited<ReturnType<typeof runPostAcceptObserver>> | Awaited<ReturnType<typeof runPostRefusalObserver>> | CanonicalEvidenceBundle;
type WithdrawalReceiver = NonNullable<PostAcceptObserverInput["onLocalKlaroWithdrawal"]>;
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
const maxBytes = 32 * 1024 * 1024;
const digest = (value: Buffer) => createHash("sha256").update(value).digest("hex");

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
  requireActivityEvidence?: boolean;
  signal: AbortSignal;
}): Promise<Raw> {
  const job = schema.parse(input);
  const liveCanaryScanId = isScopedLiveKlaroChoiceVisit(job.finalUrl, job.parentScanId) ? job.parentScanId : undefined;
  const loopback = isKlaroLoopbackCanaryPage(job.finalUrl) && new URL(job.finalUrl).origin === localKlaroFixtureOrigin();
  if (withdrawal && (job.lane !== "accept" || job.url !== job.finalUrl || (!liveCanaryScanId && !loopback)))
    throw new Error("Unbound local scanner withdrawal target");
  if (!publicNetworkGuardEnabled() || job.region !== process.env.AWS_REGION ||
    inventoryHash(inventoryConfiguration(job.region, job.profile, job.waitMode)) !== job.configurationHash)
    throw new Error("Unbound crawl lane configuration");
  const signal = AbortSignal.timeout(Math.max(1, Math.min(32_000, job.deadline - Date.now())));
  if (job.deadline <= Date.now()) throw new Error("Crawl lane deadline reached");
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
      interactionAuthorization: isKlaroLoopbackCanaryPage(job.finalUrl) ? config.interactionAuthorization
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
      return await runPostAcceptObserver({
        ...common, recipe: recipes[0]!, recipeCandidates: recipes,
        allowCanonicalAcceptDiscovery: !withdrawal, formSnapshotReviewer: createOpenAiScreenshotSafetyClassifier(),
        observeWithdrawal: !withdrawal,
        localSyntheticCollectorScanId: job.parentScanId,
        withdrawalDeadlineAtMs: job.deadline,
        ...(withdrawal ? {
          onLocalKlaroWithdrawal: withdrawal.receive,
          localLiveKlaroChoiceScanId: liveCanaryScanId,
          requireFullConfiguredWindow: true,
          requireWithdrawalActivity: withdrawal.requireActivityEvidence,
          retainConfirmedAfterClickInventory: true,
          signal: AbortSignal.any([signal, withdrawal.signal]),
        } : {}),
      });
    }
    const recipes = buildCanonicalPostRefusalActionRecipes();
    return await runPostRefusalObserver({
      ...common, recipe: recipes[0]!, recipeCandidates: recipes, allowCanonicalRejectDiscovery: true,
    });
  } finally { await rm(dir, { recursive: true, force: true }); }
}

// Each synchronous Lambda returns a small receipt. Larger packets travel through S3.
export async function handleSitePrivacyLane(event: unknown) {
  const job = schema.parse(event);
  const bucket = process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET;
  if (!bucket || process.env.CERTSCORE_FULL_SITE_INVENTORY_WORKER !== "1") throw new Error("Invalid crawl lane worker");
  const key = artifactKey(job);
  const store = new S3Client({ region: job.region });
  if (job.deadline <= Date.now()) throw new Error("Crawl lane deadline reached");
  const grant = await store.send(new GetObjectCommand({ Bucket: bucket, Key: key + ".grant" }));
  const serialized = JSON.stringify(job);
  if (job.deadline <= Date.now() || grant.ContentLength !== Buffer.byteLength(serialized) ||
    await grant.Body?.transformToString() !== serialized) throw new Error("Crawl lane grant mismatch");
  // Duplicate invocations cannot exercise a privacy choice twice for one attempt.
  await store.send(new PutObjectCommand({ Bucket: bucket, Key: key + ".claim", Body: "1", IfNoneMatch: "*" }));
  const result = await collectSitePrivacyLane(job);
  const bytes = Buffer.from(JSON.stringify(result));
  if (bytes.length > maxBytes) throw new Error("Crawl privacy artifact exceeds limit");
  await store.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: "application/json" }));
  return { sha256: digest(bytes), sizeBytes: bytes.length, key };
}
async function invokeLane(job: Job, bucket: string, signal: AbortSignal): Promise<Raw> {
  const fn = process.env.AWS_LAMBDA_FUNCTION_NAME;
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

export async function runHomepageIndividualSelection(scanId: string, url: string, signal: AbortSignal) {
  if (!isLocalKlaroFixtureHomepage(url) || scanId !== process.env.CERTSCORE_LOCAL_INDIVIDUAL_SELECTION_SCAN_ID ||
      signal.aborted || !await claimLocalIndividualSelection(scanId)) return;
  return runLocalKlaroIndividualSelection(url, signal);
}

export async function runPageWithPrivacy(grant: Grant, outDir: string, signal: AbortSignal, local: boolean) {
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
  const comparisonPage = withdrawalRoot && withdrawalMode === "observe"
    ? process.env.CERTSCORE_LOCAL_WITHDRAWAL_COMPARE_CLEAN === "1" && configuredWithdrawalPage === withdrawalRoot + "dirty.html"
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
  const baselineVerified = !!finalUrl && allowed(finalUrl) && baseline.scanLaneRuns[0]!.accessOutcome === "representative_page" &&
    captured.moduleRun.status === "completed" && bundle.resourceInventoryContext?.configurationHash === grant.configurationHash;
  const deadline = Date.now() + 32_000;
  if (baselineVerified && finalUrl) {
    await Promise.all(lanes.map(async lane => {
      try {
        const job = schema.parse({
          profile: grant.configuration.profile, waitMode: grant.configuration.waitMode,
          contractVersion: FULL_SITE_PRIVACY_LANE, parentScanId: grant.scanId, pageId: grant.pageId, attemptId: grant.attemptId,
          region: grant.region, configurationHash: grant.configurationHash, url: grant.url, finalUrl, lane, deadline
        });
        const packet = local
          ? await collectSitePrivacyLane(job, withdrawalTarget && finalUrl === grant.url && lane === "accept"
            ? { receive: withdrawalSelected ? receipt => { withdrawal = receipt; } : undefined,
              requireActivityEvidence: activityBasedWithdrawal, signal } : undefined)
          : await invokeLane(job, grant.bucket, signal);
        if (lane === "gpc" ? packet.scanId !== grant.attemptId || !("url" in packet) || packet.url !== grant.url || packet.region !== grant.region :
          !("parentScanId" in packet) || packet.parentScanId !== grant.attemptId || (packet.targetUrl !== finalUrl && !matchesDirectQueryActionTarget(packet, finalUrl)) ||
          packet.scanId !== grant.attemptId + (lane === "accept" ? ":accept_observation" : ":reject_observation")) throw new Error("Unbound crawl lane");
        packets[lane] = packet;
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
  const pagePrivacy = {
    version: "crawl_page_privacy.v1", ...binding, requestedUrl: grant.url, region: grant.region,
    baseline, ...packets, limited, assessment, activity,
    ...(withdrawalSelected ? { withdrawal: withdrawal ?? {
      version: "local_klaro_withdrawal.v1", status: "unavailable",
      reason: finalUrl !== grant.url ? "exact_target_unavailable"
        : limited.includes("accept") ? "accept_lane_unavailable" : "accept_not_verified", url: grant.url,
    } } : {}),
  };
  return {
    evidence: storeFullSiteChoiceEvidence({ ...captured, siteIntegrityPageCapture: binding }, pagePrivacy),
    finalUrl, links: bundle.resourceInventoryContext?.links ?? [],
    startedAt: bundle.startedAt, completedAt: bundle.completedAt
  };
}
