import { createHash } from "node:crypto";

type PacketTarget = {
  targetUrl: string;
  normalizedUrl: string;
  exactTargetSha256?: string;
  interactionDiagnostics?: {
    navigation?: { documentCommitted?: boolean; finalUrlAuthorized?: boolean; redirectResolution?: unknown };
  };
};

/** Verify an exact, directly authorized query URL against the observer's redacted display fields. */
export function matchesDirectQueryActionTarget(packet: PacketTarget, requestedUrl: string): boolean {
  const url = new URL(requestedUrl);
  if (!url.search || url.hash) return false;
  const exactHash = createHash("sha256").update(url.href).digest("hex");
  url.search = "";
  const navigation = packet.interactionDiagnostics?.navigation;
  return packet.exactTargetSha256 === exactHash && packet.targetUrl === url.href.slice(0, 500) &&
    packet.normalizedUrl === packet.targetUrl && navigation?.documentCommitted === true &&
    navigation.finalUrlAuthorized === true && navigation.redirectResolution === undefined;
}
