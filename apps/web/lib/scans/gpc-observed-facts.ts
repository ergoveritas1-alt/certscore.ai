import { isQualifyingSaleSharingRequest, type GpcActivityComparison, type GpcBoundedObservation } from "@certscore/contracts";
import { formatReportSeconds } from "./report-time";

export const VISIBLE_GPC_ACKNOWLEDGMENT = "Visible GPC acknowledgment";
export const QUALIFYING_GPC_COLLECTION = "Qualifying advertising collection";

/** Describes an already-projected observation; never changes its outcome or score. */
export function describeGpcObservedFacts(observation?: GpcBoundedObservation, comparison?: GpcActivityComparison) {
  if (!observation || observation.status === "unavailable" || !observation.sourceSha256 ||
    !observation.sessionSha256 || !observation.documentUrlSha256) return [];

  const facts: Array<{ label: string; value: string }> = [];
  const requests = observation.requests;
  const delivered = observation.delivery.httpHeaderRetained && observation.delivery.mainNavigatorReadbackRetained;
  if (requests.classifiedCount > 0) {
    facts.push({ label: "Activity with GPC", value: `${requests.classifiedCount} tracking request${requests.classifiedCount === 1 ? "" : "s"} observed with GPC` });
  } else if (observation.status === "complete" && requests.complete) {
    facts.push({ label: "Activity with GPC", value: "No classified tracking requests observed in this capture" });
  }
  if (requests.withGpcHeaderCount !== undefined && observation.delivery.mainNavigatorReadbackRetained) {
    const count = requests.withGpcHeaderCount;
    facts.push({ label: "GPC signal", value: `${count} captured request${count === 1 ? "" : "s"} carried Sec-GPC: 1. The browser’s GPC setting read on.` });
  } else if (delivered) {
    facts.push({ label: "GPC signal", value: "Observed on the page request and in the browser" });
  }
  for (const [key, label] of [["sale", "Site-recorded sale opt-out"], ["sharing", "Site-recorded sharing opt-out"]] as const) {
    const state = observation.registration[key];
    if (state !== "unknown") facts.push({ label, value: state === "opted_out" ? "Opted out" : "Not opted out" });
  }
  if (observation.registration.cmpGpcSignal !== "unknown") {
    const receipt = observation.registration.cmpGpcSignal === "received" ? "Received" : "Not received";
    const label = receipt === "Received" && observation.cmpStatusReadback?.source === "visible_onetrust_gpc_notification"
      ? "CMP-reported GPC signal (OneTrust)" : "Site-recorded GPC receipt";
    facts.push({ label, value: receipt });
  }
  if (observation.acknowledgment.observed) {
    facts.push({ label: VISIBLE_GPC_ACKNOWLEDGMENT, value: "Observed" });
  } else if (delivered && observation.acknowledgment.captureComplete) {
    facts.push({ label: VISIBLE_GPC_ACKNOWLEDGMENT, value: "Not observed in this capture" });
  }
  const collection = comparison?.collectionComparison;
  if (delivered && observation.status === "complete" && requests.complete && !requests.samplesTruncated &&
    collection && !collection.baseline.rowsTruncated && !collection.gpc.rowsTruncated) {
    // The baseline sample retains URL-only proof and a coarse privacy context flag.
    // Use only baseline rows whose eligibility can be stated from those fields.
    const baselineCount = collection.baseline.rows.filter(row =>
      row.identifierActivity !== "not_established" && row.processing === "no_supported_privacy_context_observed").length;
    const gpcIds = new Set(collection.gpc.rows.map(row => row.evidenceId));
    const gpcCount = requests.advertisingCollectionQualification?.rows.filter(row =>
      gpcIds.has(row.evidenceId) && isQualifyingSaleSharingRequest(row)).length ?? 0;
    if (baselineCount > 0 || gpcCount > 0) {
      const outcome = gpcCount === 0 ? "None observed with GPC" : "Observed with GPC";
      const window = formatReportSeconds(collection.durationMs);
      facts.push({ label: QUALIFYING_GPC_COLLECTION,
        value: `${outcome} · ${baselineCount} without GPC, ${gpcCount} with GPC in the matched ${window} sample` });
    }
  }
  return facts;
}
