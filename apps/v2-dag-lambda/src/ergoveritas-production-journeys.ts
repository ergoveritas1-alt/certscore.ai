import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  ergoVeritasProductionGrantKey,
  ergoVeritasProductionLaterReturns,
  readErgoVeritasProductionGrant,
  isErgoVeritasProductionScanId,
  type ErgoVeritasLaterReturnPath,
  type ErgoVeritasProductionGrant,
} from "@certscore/contracts";

function missingGrant(error: unknown) {
  return error instanceof Error && ["NoSuchKey", "NotFound"].includes(error.name);
}

/** The operator writes the grant to the private evidence bucket before the scan is created. */
export async function loadProductionErgoVeritasGrant(scanId: string, region: string, signal: AbortSignal) {
  const Bucket = process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_BUCKET;
  const prefix = process.env.CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_PREFIX;
  if (!isErgoVeritasProductionScanId(scanId) || !Bucket || !prefix || !process.env.AWS_LAMBDA_RUNTIME_API ||
    region !== process.env.AWS_REGION) return;
  try {
    const object = await new S3Client({ region }).send(new GetObjectCommand({
      Bucket, Key: ergoVeritasProductionGrantKey(prefix, scanId),
    }), { abortSignal: AbortSignal.any([signal, AbortSignal.timeout(2_000)]) });
    if (!object.Body || !object.ContentLength || object.ContentLength > 2_048) return;
    return readErgoVeritasProductionGrant(JSON.parse(await object.Body.transformToString()), scanId, region);
  } catch (error) {
    if (!missingGrant(error)) console.warn("[full-site] production canary grant could not be verified");
    return;
  }
}

export async function claimProductionLaterReturn(input: {
  grant: ErgoVeritasProductionGrant;
  path: ErgoVeritasLaterReturnPath;
  url: string;
  bucket: string;
  prefix: string;
  attemptId: string;
  signal: AbortSignal;
  store: Pick<S3Client, "send">;
}) {
  const { grant, path, url, bucket, prefix, attemptId, signal, store } = input;
  if (signal.aborted || url !== ergoVeritasProductionLaterReturns[path] ||
    !readErgoVeritasProductionGrant(grant, grant.scanId, grant.region)) return false;
  const directory = ergoVeritasProductionGrantKey(prefix, grant.scanId).replace(/\/ergoveritas-production-grant\.json$/, "");
  try {
    await store.send(new PutObjectCommand({
      Bucket: bucket, Key: `${directory}/later-return-claims/${path}`, Body: attemptId, IfNoneMatch: "*",
    }), { abortSignal: AbortSignal.any([signal, AbortSignal.timeout(2_000)]) });
    return !signal.aborted;
  } catch (error) {
    if (!(error instanceof Error && ["PreconditionFailed", "ConditionalRequestConflict"].includes(error.name))) {
      console.warn("[full-site] production canary later-return slot unavailable", { path });
    }
    return false;
  }
}
