import { gzipSync, gunzipSync } from "node:zlib";
import { z } from "zod";
import { FULL_SITE_ARTIFACT_LIMITS } from "./full-site-crawl";

// Raw packets are normally stored directly. Compress only when adding the
// choice visits would push the existing page artifact past its byte limit.
const maxDecoded = FULL_SITE_ARTIFACT_LIMITS.evidence * 2;
const envelope = z.object({
  encoding:z.literal("crawl_page_privacy.gzip.v1"),
  decodedBytes:z.number().int().positive().max(maxDecoded),
  payload:z.string().max(FULL_SITE_ARTIFACT_LIMITS.evidence),
}).strict();

export function storeFullSiteChoiceEvidence<T extends object>(passive: T, pagePrivacy: object) {
  const evidence = {...passive,pagePrivacy};
  const size = Buffer.byteLength(JSON.stringify(evidence));
  if (size <= FULL_SITE_ARTIFACT_LIMITS.evidence) return evidence;
  const raw = Buffer.from(JSON.stringify(pagePrivacy));
  if (raw.length <= maxDecoded) {
    const packet = {...passive, pagePrivacy:{encoding:"crawl_page_privacy.gzip.v1",decodedBytes:raw.length,
      payload:gzipSync(raw,{level:1}).toString("base64")}};
    if (Buffer.byteLength(JSON.stringify(packet)) <= FULL_SITE_ARTIFACT_LIMITS.evidence) return packet;
  }
  return {...passive, pagePrivacy:{version:"crawl_page_privacy.v1",limitation:"page_choice_evidence_exceeds_limit"}};
}

export function readFullSiteChoiceEvidence(value: unknown) {
  if (!value || typeof value !== "object" || !("encoding" in value)) return value;
  const parsed = envelope.safeParse(value);
  if (!parsed.success) return null;
  try {
    const packet = parsed.data;
    const bytes = gunzipSync(Buffer.from(packet.payload,"base64"),{maxOutputLength:packet.decodedBytes});
    return bytes.length === packet.decodedBytes ? JSON.parse(bytes.toString()) as unknown : null;
  } catch { return null; }
}
