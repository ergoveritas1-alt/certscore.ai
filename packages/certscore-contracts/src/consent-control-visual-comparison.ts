import { z } from "zod";
import { consentMainFrameVisualCaptureSchema } from "./consent-main-frame-visual-capture";

export const CONSENT_VISUAL_COMPARISON_VERSION = "consent_control_visual_comparison.v1" as const;
export const CONSENT_VISUAL_SAMPLE_RADIUS = 12;

export const consentIframeVisualCaptureSchema = z.object({
  version: z.literal("consent_iframe_visual_capture.v1"),
  frameUrl: z.string().url().max(500),
  documentToken: z.string().min(1).max(160),
  screenshotArtifactRef: z.string().min(1).max(500),
  capturedAt: z.string().datetime(),
  contentBox: z.tuple([z.number().finite().nonnegative(), z.number().finite().nonnegative(),
    z.number().int().positive().max(4096), z.number().int().positive().max(4096)]),
  candidateIds: z.tuple([z.string().min(1).max(160), z.string().min(1).max(160)]),
}).strict().refine(capture => capture.candidateIds[0] !== capture.candidateIds[1]);
export type ConsentIframeVisualCapture = z.infer<typeof consentIframeVisualCaptureSchema>;

export function verifiedConsentVisualBounds(geometry: Record<string, any>, candidate: Record<string, any>):
  [number, number, number, number] | undefined {
  const { x, y, width, height } = candidate.boundingBox ?? {};
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return;
  if (candidate.frameContext?.frameKind === "main_frame" && candidate.frameContext.frameUrl === geometry.pageUrl) {
    return [x, y, width, height];
  }
  const proof = consentIframeVisualCaptureSchema.safeParse(geometry.iframeVisualCapture);
  if (!proof.success || geometry.documentIdentity?.source !== "cdp_loader_id" ||
      proof.data.documentToken !== geometry.documentIdentity.token ||
      proof.data.screenshotArtifactRef !== geometry.screenshotArtifactRef ||
      !(Math.abs(Date.parse(proof.data.capturedAt) - Date.parse(geometry.capturedAt)) <= 100) ||
      candidate.frameContext?.frameKind !== "child_frame" || candidate.frameContext.frameUrl !== proof.data.frameUrl ||
      !proof.data.candidateIds.includes(candidate.candidateId) || candidate.screenshotArtifactRef !== proof.data.screenshotArtifactRef) return;
  const [left, top, frameWidth, frameHeight] = proof.data.contentBox;
  if (left + frameWidth > geometry.viewport?.width || top + frameHeight > geometry.viewport?.height ||
      frameWidth !== candidate.viewport?.width || frameHeight !== candidate.viewport?.height ||
      consentVisualSurround([x, y, width, height], frameWidth, frameHeight) !== "full") return;
  return [left + x, top + y, width, height];
}

export function consentVisualSurround([x, y, width, height]: readonly [number, number, number, number], imageWidth: number, imageHeight: number) {
  const margins = [x, y, imageWidth - x - width, imageHeight - y - height];
  const shortenedSides = margins.filter(margin => margin < CONSENT_VISUAL_SAMPLE_RADIUS).length;
  if (margins.some(margin => margin < 8) || shortenedSides > 1) return "insufficient";
  return shortenedSides === 1 ? "single_edge" : "full";
}
const measurementSchema = z.object({
  candidateId: z.string().min(1).max(160),
  bounds: z.tuple([z.number().finite().nonnegative(), z.number().finite().nonnegative(),
    z.number().finite().positive(), z.number().finite().positive()]),
  fillContrast: z.number().finite().min(1).max(21),
  outerEmphasisFraction: z.number().finite().min(0).max(1),
  backgroundUniformity: z.number().finite().min(0.6).max(1),
  interiorUniformity: z.number().finite().min(0.6).max(1),
}).strict();

/** Pixel measurements only. Scanner output does not decide finding eligibility. */
export const consentControlVisualComparisonSchema = z.object({
  version: z.enum([CONSENT_VISUAL_COMPARISON_VERSION, "consent_control_visual_comparison.v2"]),
  mainFrameCapture: consentMainFrameVisualCaptureSchema.optional(),
  documentToken: z.string().min(1).max(160),
  screenshotArtifactRef: z.string().min(1).max(500),
  screenshotSha256: z.string().regex(/^[a-f0-9]{64}$/),
  imageWidth: z.number().int().positive().max(4096),
  imageHeight: z.number().int().positive().max(4096),
  captureSkewMs: z.number().int().nonnegative().max(500),
  viewportEdgeSampling: z.literal("visible_ring.v1").optional(),
  accept: measurementSchema,
  reject: measurementSchema,
}).strict().superRefine((value, context) => {
  if (value.version === "consent_control_visual_comparison.v2" ? !value.mainFrameCapture ||
      value.mainFrameCapture.documentToken !== value.documentToken || value.mainFrameCapture.screenshotArtifactRef !== value.screenshotArtifactRef ||
      ![value.accept.candidateId, value.reject.candidateId].every(id => value.mainFrameCapture!.candidateIds.includes(id)) : value.mainFrameCapture !== undefined)
    context.addIssue({code: z.ZodIssueCode.custom, message: "Scoped visual comparison requires its versioned retained capture proof"});
  const surrounds = [value.accept, value.reject].map(({ bounds }) => consentVisualSurround(bounds, value.imageWidth, value.imageHeight));
  if (value.imageWidth * value.imageHeight > 4_000_000 || value.accept.candidateId === value.reject.candidateId ||
      surrounds.includes("insufficient") || surrounds.includes("single_edge") !== Boolean(value.viewportEdgeSampling)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Visual comparison requires distinct, fully covered controls and surrounding pixels." });
  }
});
export type ConsentControlVisualComparison = z.infer<typeof consentControlVisualComparisonSchema>;

export const consentVisualProminenceProjectionSchema = z.object({
  version: z.literal("consent_visual_prominence_projection.v1"),
  assessmentSourceHash: z.string().regex(/^fnv1a-[a-f0-9]{8}$/),
  comparison: consentControlVisualComparisonSchema,
}).strict();
export function hasTypedConsentVisualProminence(value: unknown): boolean {
  const parsed = consentVisualProminenceProjectionSchema.safeParse(value);
  return parsed.success && hasMaterialAcceptVisualProminence(parsed.data.comparison);
}

/** Conservative material contrast/outline asymmetry; size alone is insufficient. */
export function hasMaterialAcceptVisualProminence(value: ConsentControlVisualComparison): boolean {
  const { accept, reject } = value;
  return (accept.fillContrast >= 3 && accept.fillContrast >= reject.fillContrast * 1.5 && reject.fillContrast <= 2) ||
    (accept.outerEmphasisFraction >= 0.18 && accept.outerEmphasisFraction >= reject.outerEmphasisFraction * 2.5 &&
      accept.outerEmphasisFraction - reject.outerEmphasisFraction >= 0.15);
}
