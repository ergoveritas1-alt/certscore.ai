import { projectRequestEvidence } from "./gpc-request-evidence.js";
import { beaconEndpoint } from "./gpc-beacon-fields.js";
import {createHash} from "node:crypto";
import {verifyRuntimeEvidenceGraph, type CanonicalEvidenceBundle} from "@certscore/contracts";
export { buildGpcMeasurementInventory } from "./gpc-measurement-inventory.js";
import { buildGpcCollectionComparison } from "./gpc-collection-comparison.js";
import { gpcActivityComparisonSchema, type GpcActivityComparison, type GpcBoundedObservation } from "@certscore/contracts";
import { buildGpcImpactAssessment, readVerifiedGpcImpactSource, type GpcImpactSource } from "./gpc-impact-assessment.js";

/** Reuse verified original bytes at the existing barrier; no reads or browser work. */
export function buildGpcActivityComparison(input: {
  scanId: string; baseline?: GpcImpactSource; gpc?: GpcImpactSource; observation?: GpcBoundedObservation;
}): GpcActivityComparison | undefined {
  const baseline = readVerifiedGpcImpactSource(input.baseline), gpc = readVerifiedGpcImpactSource(input.gpc);
  const pageHttpOnly = [baseline, gpc].every(bundle =>
    ["page_http_signal.v1", "page_http_signal.v2"].includes(bundle?.gpcImpactCapture?.comparisonPolicy ?? ""));
  const result = buildGpcImpactAssessment({ ...input, pageHttpOnly });
  if (result.status !== "measured" || !result.activity || !baseline || !gpc) return undefined;
  const project = (activity: NonNullable<typeof result.activity>["advertisingMarketing"]) => ({
    baselineRequests: activity.baselineRequests, gpcRequests: activity.gpcRequests,
    baselineServices: activity.baselineCount, gpcServices: activity.gpcCount,
  });
  const parsed = gpcActivityComparisonSchema.safeParse({
    contractVersion: "certscore.gpc-activity-comparison.v1", ...(pageHttpOnly ? { evidencePolicy: gpc.gpcImpactCapture?.comparisonPolicy } : {}), scanId: result.scanId,
    status: "measured", scope: "matched_post_commit_request_window", durationMs: result.durationMs,
    sourceHashes: result.sourceHashes,
    activity: { advertisingMarketing: project(result.activity.advertisingMarketing), analyticsReplay: project(result.activity.analyticsReplay) },
    scoreEffect: "none", causedByGpc: "not_established",
  });
  if (!parsed.success) return undefined;
  const collectionComparison = buildGpcCollectionComparison(input, result.durationMs!, { baseline, gpc });
  const enriched = collectionComparison && gpcActivityComparisonSchema.safeParse({ ...parsed.data, collectionComparison });
  // Optional samples cannot invalidate an independently measured request pair.
  const measured = enriched && enriched.success ? enriched.data : parsed.data;
  const left = readIdentityVisit(baseline, "pre_consent"), right = readIdentityVisit(gpc, "gpc");
  if (!left || !right) return measured;
  const b = left.idModules.map(row=>row.source), g = right.idModules.map(row=>row.source);
  const comparable = left.settleCompleted && right.settleCompleted && left.prebidStatus === "observed" && right.prebidStatus === "observed";
  return { ...measured, identityComparison: { contractVersion:"certscore.gpc-identity-comparison.v1", sourceHashes:measured.sourceHashes, baseline:left, gpc:right, scoreEffect:"none",
    tokenScope: left.tokenScopeRef && left.tokenScopeRef === right.tokenScopeRef ? "scan" : "visit",
    diff: comparable ? {baselineOnly:b.filter(v=>!g.includes(v)), observedInBoth:b.filter(v=>g.includes(v)), gpcOnly:g.filter(v=>!b.includes(v))} : null } };
}

function readIdentityVisit(bundle: CanonicalEvidenceBundle, scenario:"pre_consent"|"gpc") {
  const verified = readVerifiedGpcIdentityVisit(bundle, scenario);
  if (!verified) return;
  const { visit, graph } = verified;
  const {requestEvidence: _rows,requestEvidenceCoverage: _coverage,...retained}=visit;
  return {...retained,...projectRequestEvidence(bundle,graph,visit)};
}

export function readVerifiedGpcIdentityVisit(bundle: CanonicalEvidenceBundle, scenario:"pre_consent"|"gpc") {
  const v=bundle.gpcIdentityVisit, loader=bundle.gpcImpactCapture?.document?.token;
  if(!v || !loader) return;
  const graphs=bundle.runtimeEvidenceGraphs?.filter(g=>g.scenario===scenario);
  if(graphs?.length!==1) return;
  const graph=graphs[0]!;
  if(graph.captureId!==bundle.scanId+":"+(scenario==="gpc"?"gpc_observation":"runtime_evidence") || graph.sourceHash!==v.graphSha256 ||
    !graph.nodes.some(n=>n.id===v.documentRef && n.kind==="document" && n.sessionId==="main" && n.documentId===loader)) return;
  if(!verifyRuntimeEvidenceGraph(graph,{scenario,scanId:bundle.scanId,sha256:s=>createHash("sha256").update(s).digest("hex")}).graph)return;
  const nodes = new Map(graph.nodes.map(node=>[node.id,node]));
  if (v.writes.some(w=>nodes.get(w.evidenceId)?.observedAtMs !== w.msFromVisitStart || w.msFromVisitStart > v.checkpointMs)) return;
  if (v.beaconRequests?.length) {
    const responses = new Map(graph.edges.filter(e=>e.relation === "response_to").map(e=>[e.from, nodes.get(e.to)]));
    for (const row of v.beaconRequests) {
      const request = nodes.get(row.evidenceId), response = responses.get(row.evidenceId);
      if (request?.kind !== "request" || request.sessionId !== "main" || request.documentId !== v.documentRef ||
          request.observedAtMs !== row.msFromVisitStart || request.observedAtMs > v.checkpointMs) return;
      if (!request.url || !URL.canParse(request.url) || beaconEndpoint(new URL(request.url), true) !== row.fields.endpoint) return;
      if (row.httpStatus !== null && (response?.kind !== "response" || response.status !== row.httpStatus ||
          response.fromCache || response.fromServiceWorker || response.observedAtMs > v.checkpointMs)) return;
    }
  }
  if (v.flows.some(f=>{
    const request=nodes.get(f.evidenceId);
    return !request || request.kind !== "request" || request.documentId !== v.documentRef || request.hostname !== f.destinationDomain ||
      request.observedAtMs !== f.msFromVisitStart || f.msFromVisitStart > v.checkpointMs || !nodes.has(f.sourceEvidenceId);
  })) return;
  return {visit: v, graph, nodes};
}
