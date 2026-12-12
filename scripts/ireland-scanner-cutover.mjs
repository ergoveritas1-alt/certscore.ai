import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planVerifiedSettings } from './deploy-verified-ecs-settings.mjs';
import { waitForStagedEcs } from './wait-for-staged-ecs.mjs';
import { fixedScannerTargetsSchema } from '../packages/shared/dist/fixed-scanner-route.js';

const [operation, manifestPath, scannerDigest, webSha, repository, receiptPath] = process.argv.slice(2);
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

function checkFunction(name, route, expectedUri, inventory, subnet, peer) {
  const fn = awsIn(irelandRegion, 'lambda', 'get-function', '--function-name', name, '--query',
    '{Proxy:Configuration.Environment.Variables.CERTSCORE_V2_DAG_LAMBDA_PROXY_SERVER,Control:Configuration.Environment.Variables.CERTSCORE_FIXED_FULL_SITE_CONTROL_ENDPOINT,Image:Code.ResolvedImageUri,State:Configuration.State,Update:Configuration.LastUpdateStatus,Subnets:Configuration.VpcConfig.SubnetIds,Origin:Configuration.Environment.Variables.CERTSCORE_FIXED_SCANNER_ORIGIN,Ip:Configuration.Environment.Variables.CERTSCORE_V2_DAG_LAMBDA_EGRESS_PUBLIC_IP_HASH,Role:Configuration.Environment.Variables.CERTSCORE_FULL_SITE_INVENTORY_WORKER}');
  if (fn.Image !== expectedUri || fn.State !== 'Active' || fn.Update !== 'Successful' ||
      fn.Origin !== route.origin || fn.Ip !== route.expectedPublicIpHash ||
      fn.Role !== (inventory ? '1' : '0') || fn.Subnets?.length !== 1 || fn.Subnets[0] !== subnet ||
      (peer && fn.Control !== 'lambda-control-v1') ||
      !fn.Proxy || 'sha256:' + createHash('sha256').update(fn.Proxy).digest('hex') !== route.proxyUrlSha256) {
    throw new Error(`Unverified scanner function binding for ${route.origin}.`);
  }
}

let scannerManifest = null;
let scannerCanary = null;
if (!['stage-canary', 'activate', 'rollback'].includes(operation)) throw new Error('Use stage-canary, activate or rollback.');
if (!/^[a-f0-9]{40}$/.test(webSha ?? '') || !/^[a-z0-9/_-]+$/.test(repository ?? '')) {
  throw new Error('Supply the exact tested live web revision and repository.');
}
if (awsIn(webRegion, 'sts', 'get-caller-identity').Account !== account) throw new Error('Unexpected AWS account.');
if (operation !== 'rollback') {
  if (!/^sha256:[a-f0-9]{64}$/.test(scannerDigest ?? '')) throw new Error('Supply the published Ireland digest.');
  const input = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const manifest = fixedScannerTargetsSchema.parse(operation === 'stage-canary' ? input.targets : input);
  if (manifest.some(target => !target.dispatchQueueUrl.includes(`/${account}/`) ||
      !target.resultQueueUrl.includes(`/${account}/`))) throw new Error('Unexpected dispatch or result queue account.');
  const imageUri = `${account}.dkr.ecr.${irelandRegion}.amazonaws.com/certscore-v2-dag-local-lambda@${scannerDigest}`;
  const peer = manifest.some(t => t.functionName.startsWith('certscore-v2-dag-local-lambda-peer-'));
  const subnet = peer ? awsIn(irelandRegion, 'cloudformation', 'describe-stacks', '--stack-name',
    'certscore-ireland-network-peer-hub').Stacks[0].Outputs.find(o=>o.OutputKey==='PrivateSubnet')?.OutputValue : 'subnet-0ea3b7c316d9b0013';
  if (!subnet) throw Error('Ireland subnet unverified');
  for (const target of manifest) {
    if (peer && (target.functionName !== 'certscore-v2-dag-local-lambda-peer-'+target.route.origin.replaceAll('_','-') ||
        !target.dispatchQueueUrl.endsWith('/'+target.functionName+'-dispatch.fifo'))) throw Error('Incorrect parallel queue');
    checkFunction(target.functionName, target.route, imageUri, false, subnet, peer);
    checkFunction(`${target.functionName}-inventory`, target.route, imageUri, true, subnet, peer);
  }
  if (operation === 'stage-canary') {
    const { batch, expiresAt, fixture, operator } = input;
    if (typeof batch !== 'string' || !/^[a-f0-9-]{36}$/.test(batch) ||
        !Number.isSafeInteger(expiresAt) || expiresAt <= Date.now() || expiresAt > Date.now() + 86400000 ||
        typeof fixture !== 'string' || !/^https:\/\/[a-z0-9]+\.lambda-url\.eu-west-1\.on\.aws\/$/.test(fixture) ||
        typeof operator !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(operator)) {
      throw new Error('Provide a short-lived owned fixture and a specific operator for the six canaries.');
    }
    scannerManifest = undefined; // Keep the active fleet serving while testing the candidate.
    scannerCanary = JSON.stringify({ batch, expiresAt, fixture, operator, targets: manifest });
  } else {
    const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'));
    if (receipt.imageDigest !== scannerDigest || receipt.webSha !== webSha ||
        !Number.isSafeInteger(receipt.verifiedAt) || receipt.verifiedAt > Date.now() || Date.now() - receipt.verifiedAt > 3600000 ||
        !Array.isArray(receipt.canaries) || receipt.canaries.length !== 6 ||
        new Set(receipt.canaries.map(result => result.scanId)).size !== 6 ||
        !manifest.every(({route}) => receipt.canaries.some(result => result.origin === route.origin &&
          result.ipHash === route.expectedPublicIpHash && result.completedPages === 2 &&
          result.startingPageObserved === true && result.crawledPageObserved === true && (!peer || result.gpcObserved === true)))) {
      throw new Error('Six completed two-page canaries on the live web revision and Ireland image are required.');
    }
    const german = awsIn('eu-central-1', 'ec2', 'describe-addresses', '--allocation-ids', 'eipalloc-03325ebb49b9682ca',
      '--query', 'Addresses[0].{Association:AssociationId,Interface:NetworkInterfaceId,Address:PublicIp}');
    if (german.Association !== 'eipassoc-07ee116aa530596ec' || german.Interface !== 'eni-0be2ada1d69aeeeb2' ||
        german.Address !== '3.68.180.132') throw new Error('Germany must retain its existing Elastic IP and attachment.');
    scannerManifest = JSON.stringify(manifest);
  }
}

const aws = (...args) => awsIn(webRegion, ...args);
const plan = () => planVerifiedSettings(aws, { cluster, name, container, region: webRegion, repository,
  sha: webSha, rollout: 'preserve', receipts: 'preserve', scannerManifest, scannerCanary });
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
