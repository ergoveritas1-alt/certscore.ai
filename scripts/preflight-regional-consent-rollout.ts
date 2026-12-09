import { createHash } from "node:crypto";
import {
  SCANNER_PROVENANCE_REGIONS, scannerAws, scannerImageDigest, serializeScannerEnvironment, type ScannerRegion,
} from "./lib/scanner-image-provenance";
import { scannerOperationalSnapshot } from "./lib/scanner-configuration-scope";

const functionName = "certscore-v2-dag-local-lambda";
const account = "199536052647";
const preParityBuild = "8646d6689e8560d0196858bbaabb367aa45d404e";
const earlyNavigation = "CERTSCORE_EARLY_CONSENT_NAVIGATION_ENABLED";
const legacyOverrides = ["CERTSCORE_CA_WORKER_CONSENT_DISCOVERY_ENABLED", "CERTSCORE_V2_DAG_LAMBDA_HANDLER_SAFETY_TIMEOUT_MS"] as const;
const gateFlags = ["CERTSCORE_ACCEPT_GATE_PRODUCTION_ENFORCE", "CERTSCORE_REJECT_GATE_PRODUCTION_ENFORCE"] as const;
const workerFlags = ["CERTSCORE_POST_ACCEPT_WORKER_ENABLED", "CERTSCORE_POST_REFUSAL_REJECT_WORKER_ENABLED", "CERTSCORE_AR_BOUND_CONTROL_DISPATCH_ENABLED"] as const;
const commonTimeoutDefaults = ["CERTSCORE_V2_DAG_LAMBDA_SCANNER_WORK_TIMEOUT_MS", "CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_CHAIN_TIMEOUT_MS"] as const;
const dispatchSettings: Record<string, string> = {
  CERTSCORE_V2_DAG_LAMBDA_ENABLED: "true",
  CERTSCORE_V2_DAG_LAMBDA_ORCHESTRATION_MODE: "sharded",
  CERTSCORE_V2_DAG_LAMBDA_TARGET_ENV: "production",
  CERTSCORE_POST_ACCEPT_WORKER_ENABLED: "1",
  CERTSCORE_POST_REFUSAL_REJECT_WORKER_ENABLED: "1",
  CERTSCORE_POST_ACCEPT_WORKER_ROLLOUT_MODE: "all_eligible",
  CERTSCORE_POST_REFUSAL_REJECT_WORKER_ROLLOUT_MODE: "all_eligible",
};
const routeKeys: Record<ScannerRegion, string> = {
  "eu-central-1": "EU_DE", "eu-west-1": "EU_IE", "us-west-1": "US_WEST",
};

async function readImageDefaults(region: ScannerRegion, imageId: string) {
  const result = await scannerAws(region, ["ecr", "batch-get-image", "--repository-name", functionName, "--image-ids", imageId]);
  const image = result?.images?.[0];
  const digest: unknown = image?.imageId?.imageDigest;
  if (typeof digest !== "string" || !/^sha256:[a-f0-9]{64}$/.test(digest) || typeof image.imageManifest !== "string" ||
      `sha256:${createHash("sha256").update(image.imageManifest).digest("hex")}` !== digest) {
    throw new Error(`${region}: immutable ECR image manifest is unavailable or unverifiable`);
  }
  const config: unknown = JSON.parse(image.imageManifest).config?.digest;
  if (typeof config !== "string" || !/^sha256:[a-f0-9]{64}$/.test(config)) throw new Error(`${region}: ECR image config is missing`);
  const response = await scannerAws(region, ["ecr", "get-download-url-for-layer", "--repository-name", functionName, "--layer-digest", config]);
  let bytes: Buffer;
  try {
    const url = new URL(response.downloadUrl);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".amazonaws.com")) throw new Error();
    const blob = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
    const size = Number(blob.headers.get("content-length"));
    if (!blob.ok || size <= 0 || size > 512 * 1024) throw new Error();
    bytes = Buffer.from(await blob.arrayBuffer());
    if (bytes.length !== size || `sha256:${createHash("sha256").update(bytes).digest("hex")}` !== config) throw new Error();
  } catch {
    throw new Error(`${region}: ECR image config could not be verified`);
  }
  const entries = JSON.parse(bytes.toString()).config?.Env;
  if (!Array.isArray(entries)) throw new Error(`${region}: ECR image environment is missing`);
  const setting = (key: string) => {
    const values = entries.filter((entry: unknown): entry is string => typeof entry === "string" && entry.startsWith(`${key}=`));
    if (values.length > 1) throw new Error(`${region}: duplicate ${key} image setting`);
    return values[0]?.slice(key.length + 1);
  };
  return {
    digest, buildSha: setting("BUILD_GIT_SHA"), proofGates: Object.fromEntries(gateFlags.map(key => [key, setting(key) ?? null])),
    overrideKeys: [...legacyOverrides, ...commonTimeoutDefaults].filter(key => setting(key) !== undefined),
  };
}

async function inspectRegion(region: ScannerRegion) {
  const [live, mappings] = await Promise.all([
    scannerAws(region, ["lambda", "get-function", "--function-name", functionName, "--query",
      "{image:Code.ResolvedImageUri,MemorySize:Configuration.MemorySize,Timeout:Configuration.Timeout,RevisionId:Configuration.RevisionId,EnvironmentError:Configuration.Environment.Error,State:Configuration.State,LastUpdateStatus:Configuration.LastUpdateStatus,Variables:Configuration.Environment.Variables}"]),
    scannerAws(region, ["lambda", "list-event-source-mappings", "--function-name", functionName, "--query",
      "EventSourceMappings[].{state:State,source:EventSourceArn,target:FunctionArn,batch:BatchSize}"]),
  ]);
  const snapshot = scannerOperationalSnapshot(live, { memoryMb: 3008, inventory: false });
  const digest = scannerImageDigest(live.image);
  const current = live.Variables as Record<string, string>;
  const blockers: string[] = [];
  if (!live.image.startsWith(`${account}.dkr.ecr.${region}.amazonaws.com/`) || current.SCANNER_IMAGE_DIGEST !== digest) blockers.push("Live image provenance does not match the regional image");
  if (snapshot.timeoutSeconds !== 75) blockers.push("Live Lambda timeout differs from 75 s");
  if (!Array.isArray(mappings) || mappings.length !== 1 || !mappings.some(m => m.state === "Enabled" && m.batch === 1 &&
    m.source === `arn:aws:sqs:${region}:${account}:certscore-v2-dag-local-production-dispatch.fifo` &&
    m.target === `arn:aws:lambda:${region}:${account}:function:${functionName}`)) blockers.push("Production FIFO mapping differs from the expected batch-one route");
  for (const key of workerFlags) if (current[key] !== "1") blockers.push(`${key} must be 1`);
  for (const key of [...gateFlags, "CERTSCORE_ACCEPT_CLICK_CHECKPOINT_ENABLED", "CERTSCORE_REJECT_CLICK_CHECKPOINT_ENABLED"]) {
    if (current[key] !== undefined && current[key] !== "1") blockers.push(`${key} conflicts with the shared proof-gated path`);
  }
  for (const key of commonTimeoutDefaults) {
    if (current[key] !== undefined) blockers.push(`${key} has an unexpected timeout override`);
  }
  if (current.CERTSCORE_PUBLIC_NETWORK_GUARD_DISABLED === "true") blockers.push("Public network guard is disabled");
  const next: Record<string, string> = { ...current, [earlyNavigation]: "1" };
  for (const key of legacyOverrides) delete next[key];
  const expectedLegacy = ["1", "65000"];
  for (const [index, key] of legacyOverrides.entries()) {
    if (current[key] !== undefined && (region !== "us-west-1" || current[key] !== expectedLegacy[index])) blockers.push(`${key} differs from the reviewed legacy setting`);
  }
  const byteSize = (variables: Record<string, string>) => Buffer.byteLength(JSON.stringify({ Variables: variables }));
  try { serializeScannerEnvironment(next, `${region}/${functionName}`); }
  catch (error) { blockers.push((error as Error).message); }
  return {
    region, functionName, liveDigest: digest, revisionId: live.RevisionId as string,
    memoryMb: snapshot.memoryMb, timeoutSeconds: snapshot.timeoutSeconds, environmentBytes: { live: byteSize(current), planned: byteSize(next), limit: 4096 },
    environmentChanges: [earlyNavigation, ...legacyOverrides].filter(key => current[key] !== next[key])
      .map(key => ({ key, before: current[key] ?? null, after: next[key] ?? null })),
    blockers,
  };
}

async function inspectEcsSettings(cluster: string, service: string, container: string, expected: Record<string, string>) {
  const services = await scannerAws("us-west-1", ["ecs", "describe-services", "--cluster", cluster, "--services", service,
    "--query", "services[0].{taskDefinition:taskDefinition,running:runningCount,rollouts:deployments[].rolloutState}"]);
  if (!services?.taskDefinition || services.running < 1 || services.rollouts?.length !== 1 || services.rollouts[0] !== "COMPLETED") throw new Error(`${service} is not on one stable ECS revision`);
  const names = Object.keys(expected).map(key => `name=='${key}'`).join(" || ");
  const rows = await scannerAws("us-west-1", ["ecs", "describe-task-definition", "--task-definition", services.taskDefinition,
    "--query", `taskDefinition.containerDefinitions[?name=='${container}'].environment[] | [?${names}]`]);
  if (!Array.isArray(rows)) throw new Error(`${service} dispatch configuration is unavailable`);
  const settings = Object.fromEntries(rows.map(row => [row.name, row.value]));
  const blockers = Object.entries(expected).filter(([key, value]) => settings[key] !== value).map(([key]) => `${service} ${key} differs from its rollout setting`);
  return { taskDefinition: (services.taskDefinition as string).split("/").at(-1), blockers };
}

function inspectDispatch() {
  const web: Record<string, string> = { ...dispatchSettings };
  const publisher: Record<string, string> = {
    CERTSCORE_V2_DAG_LAMBDA_DISPATCH_PUBLISH_ENABLED: "1",
    CERTSCORE_V2_DAG_LAMBDA_RESULT_POLL_ENABLED: "1",
    CERTSCORE_V2_DAG_LAMBDA_TARGET_ENV: "production",
  };
  for (const region of SCANNER_PROVENANCE_REGIONS) {
    const key = routeKeys[region];
    web[`CERTSCORE_V2_DAG_LAMBDA_${key}_ENABLED`] = "true";
    web[`CERTSCORE_V2_DAG_LAMBDA_${key}_FUNCTION_NAME`] = functionName;
    publisher[`CERTSCORE_V2_DAG_LAMBDA_${key}_DISPATCH_QUEUE_URL`] = `https://sqs.${region}.amazonaws.com/${account}/certscore-v2-dag-local-production-dispatch.fifo`;
  }
  return Promise.all([
    inspectEcsSettings("certscore-web-cluster", "certscore-web-certscore", "certscore-web", web),
    inspectEcsSettings("certscore-validation-cluster", "certscore-validation-worker", "validation-worker", publisher),
  ]);
}

async function main() {
  const [flag, candidateSha, verification, ...extra] = process.argv.slice(2);
  if (flag !== undefined && (flag !== "--candidate-sha" || !candidateSha || !/^[a-f0-9]{40}$/.test(candidateSha) ||
      (verification !== undefined && verification !== "--require-converged") || extra.length)) {
    throw new Error("Usage: node --import tsx scripts/preflight-regional-consent-rollout.ts [--candidate-sha <40-character Git SHA> [--require-converged]]");
  }
  const [regions, [web, publisher]] = await Promise.all([Promise.all(SCANNER_PROVENANCE_REGIONS.map(inspectRegion)), inspectDispatch()]);
  const blockers = [...web.blockers, ...publisher.blockers, ...regions.flatMap(row => row.blockers.map(reason => `${row.region}: ${reason}`))];
  const liveDigests = [...new Set(regions.map(row => row.liveDigest))];
  if (liveDigests.length !== 1) blockers.push("Live regional image digests differ");
  const liveImage = await readImageDefaults(regions[0].region, `imageDigest=${regions[0].liveDigest}`);
  if (gateFlags.some(key => liveImage.proofGates[key] !== "1")) blockers.push("Live image defaults differ from the reviewed proof gates");
  if (liveImage.overrideKeys.length > 0) blockers.push("Live image contains legacy consent or timeout overrides");

  const candidates: Array<{region: ScannerRegion; digest: string}> = [];
  if (!candidateSha) blockers.push("Reviewed, tested release SHA and replicated candidate images are pending");
  else {
    const checks = await Promise.allSettled(SCANNER_PROVENANCE_REGIONS.map(async region => {
      const candidate = await readImageDefaults(region, `imageTag=${candidateSha}`);
      if (candidate.buildSha !== candidateSha || gateFlags.some(key => candidate.proofGates[key] !== "1") || candidate.overrideKeys.length > 0) {
        throw new Error(`${region}: candidate build identity or proof defaults differ from the requested release`);
      }
      return {region, digest: candidate.digest};
    }));
    for (const check of checks) {
      if (check.status === "fulfilled") candidates.push(check.value);
      else blockers.push(check.reason instanceof Error ? check.reason.message : "Candidate image check failed");
    }
    if (new Set(candidates.map(candidate => candidate.digest)).size > 1) blockers.push("Candidate image digests differ across regions");
    if (candidateSha === preParityBuild) blockers.push("The candidate predates regional consent parity");
  }
  if (verification) for (const row of regions) {
    if (row.liveDigest !== candidates.find(candidate => candidate.region === row.region)?.digest) blockers.push(`${row.region}: candidate image is not live`);
    if (row.environmentChanges.length > 0) blockers.push(`${row.region}: consent settings have not converged`);
  }
  console.log(JSON.stringify({
    checkedAt: new Date().toISOString(), status: blockers.length ? "blocked" : verification ? "converged" : "aws_preflight_passed",
    operation: "read_only", liveImage, dispatch: {web, publisher}, regions, candidateSha: candidateSha ?? null, candidates, blockers,
  }, null, 2));
  if (blockers.length) process.exitCode = 2;
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : "Regional consent preflight failed");
  process.exitCode = 1;
});
