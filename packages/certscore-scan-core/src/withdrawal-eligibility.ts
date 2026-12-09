import type { PostAcceptEvidencePacket, PostAcceptStorageWrite } from "@certscore/contracts";

export function isWithdrawalTrackingPurpose(purpose: string | undefined): purpose is "advertising" | "analytics" | "session_replay" {
  return purpose === "advertising" || purpose === "analytics" || purpose === "session_replay";
}
const collectionResourceTypes = new Set(["fetch", "xhr", "beacon", "ping"]);

type AcceptEvidence = Pick<PostAcceptEvidencePacket, "acceptanceRegistration" | "afterActionCapture"> &
  { network: Pick<PostAcceptEvidencePacket["network"], "requests"> };

export function acceptWithdrawalEligibility(packet: AcceptEvidence, positiveWrites: PostAcceptStorageWrite[],
  fixtureAnalyticsUrls?: string | readonly string[]) {
  if (packet.acceptanceRegistration.status !== "confirmed" || !packet.acceptanceRegistration.acceptanceExercised)
    return "accept_not_verified" as const;

  const capture = packet.afterActionCapture;
  if (!capture || capture.activationStatus !== "completed" || capture.stopReason !== "window_elapsed") return "accept_activity_capture_incomplete" as const;
  const ancestry = new Map(capture.requestAncestry?.map(row => [row.requestId, row.rootStartedAtMs]));
  const collectedTracking = packet.network.requests.some(request => {
    const root = ancestry.get(request.requestId);
    const status = request.httpStatus;
    if (root === undefined || root < capture.actionDispatchedAtMs || request.startedAtMs > capture.captureEndedAtMs ||
        status === undefined || status < 200 || status >= 300 || request.choiceRequestRole === "tag_library") return false;
    const collectionType = collectionResourceTypes.has(request.resourceType);
    const fixtureCollection = typeof fixtureAnalyticsUrls === "string"
      ? request.sanitizedUrl === fixtureAnalyticsUrls : fixtureAnalyticsUrls?.includes(request.sanitizedUrl);
    if (collectionType && fixtureCollection) return true;
    const trackingRole = request.choiceRequestRole === "analytics" || request.choiceRequestRole === "advertising";
    return (trackingRole && (collectionType || request.resourceType === "image")) ||
      (collectionType && request.nonEssential && isWithdrawalTrackingPurpose(request.purpose));
  });
  const wroteTracking = positiveWrites.some(write =>
    write.nonEssential && isWithdrawalTrackingPurpose(write.purpose));
  if (collectedTracking || wroteTracking) return "eligible" as const;
  return capture.requestsDropped > 0 ? "accept_activity_capture_incomplete" as const : "no_qualifying_accept_activity" as const;
}
