import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planVerifiedSettings } from './deploy-verified-ecs-settings.mjs';
import { waitForStagedEcs } from './wait-for-staged-ecs.mjs';
import { fixedScannerTargetsSchema } from '../packages/shared/dist/fixed-scanner-route.js';

const [operation, manifestPath, scannerDigest, webSha, repository] = process.argv.slice(2);
const account = '199536052647';
const webRegion = 'us-west-1';
const irelandRegion = 'eu-west-1';
const cluster = 'certscore-web-cluster';
const name = 'certscore-web-certscore';
const container = 'certscore-web';

function awsIn(region, ...args) {
  try {
    return JSON.parse(execFileSync('aws', ['--no-cli-pager', ...args, '--region', region, '--output', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  } catch {
    throw new Error(`AWS ${args.slice(0, 2).join(' ')} failed. Task definition and environment values omitted.`);
  }
}

function checkFunction(name, route, expectedUri, inventory) {
  const fn = awsIn(irelandRegion, 'lambda', 'get-function', '--function-name', name, '--query',
    '{Image:Code.ResolvedImageUri,State:Configuration.State,Update:Configuration.LastUpdateStatus,Subnets:Configuration.VpcConfig.SubnetIds,Origin:Configuration.Environment.Variables.CERTSCORE_FIXED_SCANNER_ORIGIN,Ip:Configuration.Environment.Variables.CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH,Role:Configuration.Environment.Variables.CERTSCORE_FULL_SITE_INVENTORY_WORKER}');
  if (fn.Image !== expectedUri || fn.State !== 'Active' || fn.Update !== 'Successful' ||
      fn.Origin !== route.origin || fn.Ip !== route.expectedPublicIpHash ||
      fn.Role !== (inventory ? '1' : '0') || fn.Subnets?.length !== 1 || fn.Subnets[0] !== 'subnet-0ea3b7c316d9b0013') {
    throw new Error(`Unverified scanner function binding for ${route.origin}.`);
  }
}

let scannerManifest = null;
if (operation !== 'activate' && operation !== 'rollback') throw new Error('Use activate or rollback.');
if (!/^[a-f0-9]{40}$/.test(webSha ?? '') || !/^[a-z0-9/_-]+$/.test(repository ?? '')) {
  throw new Error('Supply the exact tested live web revision and repository.');
}
if (awsIn(webRegion, 'sts', 'get-caller-identity').Account !== account) throw new Error('Unexpected AWS account.');
if (operation === 'activate') {
  if (!/^sha256:[a-f0-9]{64}$/.test(scannerDigest ?? '')) throw new Error('Supply the published Ireland digest.');
  const manifest = fixedScannerTargetsSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
  if (manifest.some(target => !target.dispatchQueueUrl.includes(`/${account}/`) ||
      !target.resultQueueUrl.includes(`/${account}/`))) throw new Error('Unexpected dispatch or result queue account.');
  const imageUri = `${account}.dkr.ecr.${irelandRegion}.amazonaws.com/certscore-v2-dag-local-lambda@${scannerDigest}`;
  for (const target of manifest) {
    checkFunction(target.functionName, target.route, imageUri, false);
    checkFunction(`${target.functionName}-inventory`, target.route, imageUri, true);
  }
  scannerManifest = JSON.stringify(manifest);
}

const aws = (...args) => awsIn(webRegion, ...args);
const plan = () => planVerifiedSettings(aws, { cluster, name, container, region: webRegion, repository,
  sha: webSha, rollout: 'preserve', receipts: 'preserve', scannerManifest });
const change = await plan();
if (!change.input) {
  console.log('Scanner admission settings already verified.');
  process.exit(0);
}

const directory = mkdtempSync(join(tmpdir(), 'certscore-ireland-ecs-'));
let task;
try {
  const input = join(directory, 'task-definition.json');
  writeFileSync(input, JSON.stringify(change.input), { mode: 0o600 });
  task = aws('ecs', 'register-task-definition', '--cli-input-json', `file://${input}`).taskDefinition.taskDefinitionArn;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
const state = aws('ecs', 'describe-services', '--cluster', cluster, '--services', name).services?.[0];
if (!task || state?.taskDefinition !== change.currentArn || state.deployments?.length !== 1 ||
    state.deployments[0].rolloutState !== 'COMPLETED') throw new Error('The web service changed during cutover preparation.');

try {
  aws('ecs', 'update-service', '--cluster', cluster, '--service', name, '--task-definition', task);
  await waitForStagedEcs([{ name, task }], () => aws('ecs', 'describe-services', '--cluster', cluster, '--services', name));
  if ((await plan()).input) throw new Error('The expected scanner manifest was not verified on the running service.');
} catch (error) {
  const live = aws('ecs', 'describe-services', '--cluster', cluster, '--services', name).services?.[0];
  if (live?.taskDefinition === task) {
    aws('ecs', 'update-service', '--cluster', cluster, '--service', name, '--task-definition', change.currentArn);
    await waitForStagedEcs([{ name, task: change.currentArn }], () => aws('ecs', 'describe-services', '--cluster', cluster, '--services', name));
  }
  throw error;
}
console.log(JSON.stringify({ operation, newTaskDefinition: task, previousTaskDefinition: change.currentArn, webSha, scannerDigest }));
