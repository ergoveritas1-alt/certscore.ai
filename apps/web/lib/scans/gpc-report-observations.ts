import type { GpcResponseAssessment } from "@certscore/contracts";

export type GpcReportSignal = {
  headerCount?: number;
  received: boolean;
  choices: Array<{ label: "Sale" | "Sharing"; optedOut: boolean }>;
  registeredProvider?: string;
  visibleAcknowledgment: boolean;
};

/** Present the bound document observation, or the independently verified pair for older captures. */
export function getGpcReportSignal(assessment?: GpcResponseAssessment): GpcReportSignal | undefined {
  if (!assessment || assessment.contractVersion === "certscore.gpc-response-assessment.v1") return;
  const observation = assessment.contractVersion === "certscore.gpc-response-assessment.v3" ? assessment.observation : undefined;
  const bound = observation && observation.status !== "unavailable" && observation.sourceSha256 && observation.sessionSha256 &&
    observation.documentUrlSha256 && observation.delivery.httpHeaderRetained && observation.delivery.mainNavigatorReadbackRetained
    ? observation : undefined;
  const { delivery, enabledProof } = assessment.comparison;
  const mainFrames = delivery?.gpc?.frames.filter(frame => frame.mainFrame);
  const paired = delivery?.status === "verified" && mainFrames?.length === 1 && mainFrames[0]?.navigatorValue === true &&
    enabledProof.secGpcHeaderValue === "1" && enabledProof.requestsWithSecGpc > 0;
  if (!bound && !paired) return;
  const choices: GpcReportSignal["choices"] = [];
  for (const [key, label] of [["sale", "Sale"], ["sharing", "Sharing"]] as const) {
    const choice = bound?.registration[key];
    if (choice === "opted_out" || choice === "not_opted_out") choices.push({ label, optedOut: choice === "opted_out" });
  }
  return {
    headerCount: bound?.requests.withGpcHeaderCount ?? (paired ? enabledProof.requestsWithSecGpc : undefined),
    received: bound?.registration.cmpGpcSignal === "received",
    choices,
    registeredProvider: bound?.passiveCmpIdentity?.source === "gpp_registered_cmp_id" ? bound.passiveCmpIdentity.provider : undefined,
    visibleAcknowledgment: bound?.acknowledgment.observed === true,
  };
}
