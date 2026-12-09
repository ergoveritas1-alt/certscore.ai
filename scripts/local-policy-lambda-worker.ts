import { handler, runLocalV2DagLambdaArtifactChain } from '../apps/v2-dag-lambda/src/handler';
import { LocalDiskS3Client } from './run-local-v2-dag-lambda-parity';
import type { SendMessageCommand } from '@aws-sdk/client-sqs';
import { isLocalKlaroScanTarget, isScopedLocalOneTrustRejectReturn } from '@certscore/scan-core/public-network-guard';

const send = (message: unknown) => new Promise<void>((resolve, reject) => {
  if (!process.send) { reject(new Error('Local policy worker requires IPC.')); return; }
  process.send(message, error => error ? reject(error) : resolve());
});
process.once('message', async (input: {payload: unknown; storageRoot: string; workspaceRoot: string}) => {
  try {
    const record = input.payload as {workerLane?: string; targetEnvironment?: string; scanId?: string; targetUrl?: string};
    if (record.workerLane !== 'policy_evidence' || record.targetEnvironment !== 'local') throw new Error('Only local policy work may use this entrypoint.');
    const s3 = new LocalDiskS3Client(input.storageRoot);
    const offlineFixture = !!record.targetUrl && (
      (record.scanId === process.env.CERTSCORE_FULL_SITE_CROSS_PAGE_REJECT_SCAN_ID && isLocalKlaroScanTarget(record.targetUrl)) ||
      isScopedLocalOneTrustRejectReturn(record.targetUrl, record.scanId)
    );
    const result = await handler(input.payload, {s3Client: s3, s3GetClient: s3, workspaceRoot: input.workspaceRoot,
      runArtifactChain: offlineFixture ? (payload, options) => runLocalV2DagLambdaArtifactChain(payload, {
        ...options, s3Client: s3, workspaceRoot: input.workspaceRoot,
        localPolicyNanoAssistProvider: {
          // The canary roster contains no policy documents. Leave those findings unobserved.
          classifyLinks: async ({ assistId }) => ({ assistId, rankedCandidates: [] }),
          extractTopics: async ({ assistId }) => ({ assistId, observedTopics: [], mentionedVendors: [],
            mentionedPurposes: [], mentionedRights: [], mentionedControls: [], confidence: 0 }),
        },
      }) : undefined,
      sqsClient: {send: async (command: SendMessageCommand) => {
        await send({type:'sqs',body:String(command.input.MessageBody ?? '')}); return {$metadata:{}};
      }}});
    await send({type:'result',result});
    process.exit(0);
  } catch (error) {
    await send({type:'error',error:error instanceof Error ? error.message : String(error)}).catch(()=>{});
    process.exit(1);
  }
});
