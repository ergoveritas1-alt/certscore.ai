import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";

const [mode, evidenceDir] = process.argv.slice(2);
if (!["plan", "retire", "verify"].includes(mode) || !evidenceDir) {
  throw new Error("Use plan, retire, or verify with the legacy retirement evidence directory.");
}

const account = "199536052647";
const regions = ["eu-west-1", "eu-central-1", "us-west-1"];
const home = "certscore-v2-dag-local-lambda";
const inventory = home + "-inventory";
const legacyDispatch = "certscore-v2-dag-local-production-dispatch.fifo";
const legacyResults = "certscore-v2-dag-local-production-results";
const legacyDlq = "certscore-v2-dag-local-production-dispatch-dlq.fifo";
const resultDlq = legacyResults + "-dlq";
const mappingStates = new Set(["Enabled", "Disabled"]);

function aws(region, ...args) {
  const raw = execFileSync("aws", ["--no-cli-pager", "--region", region, ...args, "--output", "json"],
    { encoding: "utf8", timeout: 20000 }).trim();
  return raw ? JSON.parse(raw) : {};
}

function readEvidence(name) {
  return JSON.parse(readFileSync(join(evidenceDir, name), "utf8"));
}

function queueState(region, name) {
  const { Attributes } = aws(region, "sqs", "get-queue-attributes", "--queue-url",
    `https://sqs.${region}.amazonaws.com/${account}/${name}`, "--attribute-names",
    "ApproximateNumberOfMessages", "ApproximateNumberOfMessagesNotVisible", "ApproximateNumberOfMessagesDelayed");
  const counts = [Attributes?.ApproximateNumberOfMessages, Attributes?.ApproximateNumberOfMessagesNotVisible,
    Attributes?.ApproximateNumberOfMessagesDelayed];
  if (counts.some(count => typeof count !== "string" || !/^\d+$/.test(count))) throw new Error(`Unverified queue counts for ${region}/${name}.`);
  return counts.map(Number);
}

function ensureDrained(deadLetters) {
  for (const region of regions) {
    for (const queue of [legacyDispatch, legacyResults, resultDlq]) {
      if (queueState(region, queue).some(Boolean)) throw new Error(`Legacy queue still has work in ${region}/${queue}.`);
    }
    const [visible, inFlight, delayed] = queueState(region, legacyDlq);
    const accountedFor = deadLetters.filter(letter => letter.region === region).length;
    if (inFlight || delayed || visible > accountedFor) throw new Error(`Unaccounted legacy dead letters in ${region}.`);
  }
}

function capture(region) {
  const mapping = aws(region, "lambda", "list-event-source-mappings", "--function-name", home).EventSourceMappings;
  const inventoryMappings = aws(region, "lambda", "list-event-source-mappings", "--function-name", inventory).EventSourceMappings;
  const selected = mapping?.[0];
  if (mapping?.length !== 1 || inventoryMappings?.length !== 0 || !mappingStates.has(selected.State) ||
      selected.EventSourceArn !== `arn:aws:sqs:${region}:${account}:${legacyDispatch}` ||
      selected.FunctionArn !== `arn:aws:lambda:${region}:${account}:function:${home}` ||
      !/^[a-f0-9-]{36}$/.test(selected.UUID)) throw new Error(`Unexpected legacy trigger configuration for ${region}.`);
  return {
    region,
    mapping: { id: selected.UUID, enabled: selected.State === "Enabled" },
    workers: [home, inventory].map(name => ({
      name,
      concurrency: aws(region, "lambda", "get-function-concurrency", "--function-name", name).ReservedConcurrentExecutions ?? null,
    })),
  };
}

function verifyGermanAddress() {
  const address = aws("eu-central-1", "ec2", "describe-addresses", "--allocation-ids", "eipalloc-03325ebb49b9682ca",
    "--query", "Addresses[0].{IP:PublicIp,Association:AssociationId,Interface:NetworkInterfaceId}");
  if (address.IP !== "3.68.180.132" || address.Association !== "eipassoc-07ee116aa530596ec" ||
      address.Interface !== "eni-0be2ada1d69aeeeb2") throw new Error("Germany’s original Elastic IP attachment is unverified.");
}

function assertRetired(workers) {
  if (workers.some(entry => entry.mapping.enabled || entry.workers.some(worker => worker.concurrency !== 0))) {
    throw new Error("One or more legacy scanners remain enabled.");
  }
}

if (aws("eu-west-1", "sts", "get-caller-identity").Account !== account) throw new Error("Unexpected AWS account.");
const fleet = execFileSync("gh", ["variable", "get", "CERTSCORE_SCANNER_FLEET", "--repo", "ergoveritas1-alt/certscore.ai"],
  { encoding: "utf8", timeout: 15000 }).trim();
if (fleet !== "ireland_fixed") throw new Error("The Ireland-only release guard is unverified.");
const originsResponse = await fetch("https://certscore.ai/api/scan-locations", { signal: AbortSignal.timeout(10000) });
if (!originsResponse.ok) throw new Error("Could not verify live origin admission.");
const { origins } = await originsResponse.json();
if (JSON.stringify([...new Set(origins)].sort()) !== JSON.stringify(["au_sydney", "california", "eu_de", "eu_ie", "gb_london", "sg_singapore"])) {
  throw new Error("Production is not admitting the six fixed origins.");
}
verifyGermanAddress();

const deadLetters = readEvidence("dlq.json");
const terminal = readEvidence("terminal.json");
if (new Set(deadLetters.map(letter => letter.idHash)).size !== deadLetters.length || deadLetters.length !== terminal.length ||
    !deadLetters.every(letter => regions.includes(letter.region) && terminal.some(row => row.fingerprint === letter.idHash &&
      ["completed", "failed", "cancelled"].includes(row.scanStatus) && [null, "completed", "stopped", "cancelled"].includes(row.crawlStatus) &&
      [null, "completed", "failed", "cancelled"].includes(row.dispatchState)))) throw new Error("Unaccounted legacy dead-letter message.");

ensureDrained(deadLetters);
const current = regions.map(capture);
if (mode === "retire") {
  const drain = readEvidence("drain.json");
  const age = Date.now() - Date.parse(drain.checkedAt);
  if (!Number.isFinite(age) || age < 0 || age > 15 * 60 * 1000 || drain.activeLegacyScans !== 0 || drain.activeLegacyCrawls !== 0) {
    throw new Error("Recent production drain evidence is required before retirement.");
  }
  writeFileSync(join(evidenceDir, "rollback-state.json"), JSON.stringify(current, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  for (const { region, mapping } of current) {
    if (mapping.enabled) aws(region, "lambda", "update-event-source-mapping", "--uuid", mapping.id, "--no-enabled", "--query", "State");
  }
  for (const { region, mapping } of current) {
    let state;
    for (let attempt = 0; attempt < 20; attempt++) {
      state = aws(region, "lambda", "get-event-source-mapping", "--uuid", mapping.id, "--query", "State");
      if (state === "Disabled") break;
      if (state !== "Disabling" && state !== "Updating") throw new Error(`Unexpected trigger state ${state} for ${region}.`);
      await setTimeout(1500);
    }
    if (state !== "Disabled") throw new Error(`Legacy trigger did not disable in ${region}.`);
  }
  ensureDrained(deadLetters);
  for (const { region, workers } of current) for (const worker of workers) {
    aws(region, "lambda", "put-function-concurrency", "--function-name", worker.name, "--reserved-concurrent-executions", "0");
  }
  verifyGermanAddress();
  assertRetired(regions.map(capture));
} else if (mode === "verify") {
  assertRetired(current);
}
console.log(JSON.stringify({ mode, legacyWorkers: current.length * 2, deadLettersAccountedFor: deadLetters.length,
  germanElasticIp: "3.68.180.132", legacySettings: mode === "retire" ? regions.map(capture) : current }));
