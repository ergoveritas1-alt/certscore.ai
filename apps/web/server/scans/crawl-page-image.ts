import { createHash } from "node:crypto";
import type { CrawlObservation } from "@website-signal-risk-scanner/shared";
import { z } from "zod";

const maxImageBytes = 384 * 1024;
const crawlPageImageSchema = z.object({
  version: z.literal("crawl_page_viewport.v1"),
  scanId: z.string().uuid(),
  pageId: z.string().uuid(),
  attemptId: z.string().uuid(),
  documentUrl: z.string().min(1).max(2000),
  safety: z.literal("approved"),
  mimeType: z.literal("image/jpeg"),
  sizeBytes: z.number().int().positive().max(maxImageBytes),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  base64: z.string().max(4 * Math.ceil(maxImageBytes / 3)),
}).strict();

export function verifiedCrawlPageImage(evidence: unknown, observation: CrawlObservation) {
  if (observation.executionProfile !== "inventory_only" || observation.status !== "completed" ||
    !evidence || typeof evidence !== "object" || !("crawlPageImage" in evidence)) return null;
  const parsed = crawlPageImageSchema.safeParse(evidence.crawlPageImage);
  if (!parsed.success) return null;
  const image = parsed.data;
  if (image.scanId !== observation.parentScanId || image.pageId !== observation.pageJobId ||
    image.attemptId !== observation.attemptId || image.documentUrl !== observation.finalUrl) return null;
  const bytes = Buffer.from(image.base64, "base64");
  if (bytes.length !== image.sizeBytes || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
    createHash("sha256").update(bytes).digest("hex") !== image.sha256) return null;
  return bytes;
}
