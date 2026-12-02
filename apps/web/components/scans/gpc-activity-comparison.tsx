import React from "react";
import { GpcRequestTable } from "./gpc-request-table";
import { GpcRequestBars } from "./gpc-report-observations";
import { describeGpcCollectionComparison } from "@certscore/contracts";
import type { GpcActivityComparison as Comparison } from "@certscore/contracts";

const prebidSourceLabels = new Map([
  ["sharedid", "SharedID"], ["liveramp", "LiveRamp"], ["id5", "ID5"], ["uid2", "UID2"],
]);

export function GpcActivityComparison({ comparison, verifiedOnly = false }: {
  comparison?: Comparison;
  verifiedOnly?: boolean;
}) {
  if (!comparison) return null;
  const identity = comparison.identityComparison;
  const visits = identity ? (["baseline", "gpc"] as const).flatMap(side => {
    const visit = identity[side];
    const writes = verifiedOnly ? visit.writes.filter(write => write.outcome === "native_call_returned" && (write.writerScriptUrl || write.writerDomain)) : visit.writes;
    const flows = verifiedOnly ? visit.flows.filter(flow => flow.sourceTiming === "observed_by_request") : visit.flows;
    const modules = verifiedOnly && visit.prebidStatus !== "observed" ? [] : visit.idModules;
    return !verifiedOnly || writes.length || flows.length || modules.length ? [{ side, visit, writes, flows, modules }] : [];
  }) : [];
  const baselineTokens = new Set(visits.find(visit => visit.side === "baseline")?.flows.map(flow => flow.tokenId));
  const sharedIdentifier = identity?.tokenScope === "scan" && visits.some(visit =>
    visit.side === "gpc" && visit.flows.some(flow => baselineTokens.has(flow.tokenId)));
  const prebidDiff = verifiedOnly && identity?.diff && identity.baseline.settleCompleted && identity.gpc.settleCompleted &&
    identity.baseline.prebidStatus === "observed" && identity.gpc.prebidStatus === "observed"
    ? ([
        ["Baseline only at readback", identity.diff.baselineOnly],
        ["Observed on both visits", identity.diff.observedInBoth],
        ["GPC visit only at readback", identity.diff.gpcOnly],
      ] as const).map(([label, sources]) => ({ label, sources: sources.flatMap(source => prebidSourceLabels.get(source) ?? []) }))
        .filter(group => group.sources.length > 0)
    : [];
  const collection = comparison.collectionComparison;
  const collectionVisits = collection ? (["baseline", "gpc"] as const).filter(side => !verifiedOnly || collection[side].rows.length > 0) : [];
  return <>
    {verifiedOnly ? <GpcRequestBars comparison={comparison} /> : <GpcRequestTable comparison={comparison} />}
    {identity && visits.length > 0 && <details className="border-t border-zinc-100 px-3 py-2 text-xs text-zinc-700">
      <summary className="cursor-pointer font-medium">Identifier observations</summary>
      {verifiedOnly && sharedIdentifier && <p className="mt-2">A matched identifier was observed on both visits.</p>}
      {!verifiedOnly && identity.tokenScope === "scan" && visits.some(visit => visit.flows.length) && <p className="mt-2">Matching tokens refer to the same observed value across these two visits.</p>}
      {prebidDiff.length > 0 && <dl className="mt-2 space-y-1">
        {prebidDiff.map(group => <div key={group.label} className="flex flex-wrap items-baseline gap-x-2">
          <dt className="font-medium">{group.label}</dt><dd>{group.sources.join(", ")}</dd>
        </div>)}
      </dl>}
      {!verifiedOnly && identity.diff && <p className="mt-2">
        Baseline only · {identity.diff.baselineOnly.join(", ") || "—"}<br />
        Both checkpoints · {identity.diff.observedInBoth.join(", ") || "—"}<br />
        GPC only · {identity.diff.gpcOnly.join(", ") || "—"}
      </p>}
      {visits.map(({ side, visit, writes, flows, modules }) =>
        <section key={side} className="mt-2">
          <p className="font-medium">{side === "baseline" ? "Without GPC" : "With GPC"}</p>
          {verifiedOnly && modules.length > 0 && <div className="mt-1">
            <p className="font-medium">Prebid user IDs observed at +{visit.checkpointMs} ms</p>
            <ul className="flex flex-wrap gap-x-3">
              {modules.map(row => <li key={row.source}>{prebidSourceLabels.get(row.source) ?? "Other source"} · {row.count} {row.count === 1 ? "ID" : "IDs"}</li>)}
            </ul>
          </div>}
          {!verifiedOnly && <p>Prebid readback at +{visit.checkpointMs} ms
            {` · ${visit.prebidStatus.replaceAll("_"," ")} · ${visit.settleCompleted ? "settled" : "settle incomplete"}`}
            {modules.map(row => ` · ${row.source} (${row.count})`).join("")}</p>}
          {writes.length > 0 && <ul>{writes.map(w => <li key={w.evidenceId}>+{w.msFromVisitStart} ms · {w.storageArea} write · {w.name} · {w.outcome.replaceAll("_"," ")} · {w.writerScriptUrl ?? w.writerDomain ?? "writer unknown"}</li>)}</ul>}
          {flows.length > 0 && <ul className="space-y-1">{flows.map(f => <li key={f.evidenceId + f.sourceEvidenceId + f.sourceKey + f.tokenId}>
            +{f.msFromVisitStart} ms · {f.sourceKey}{verifiedOnly && f.sourceOwnerDomain ? ` (${f.sourceOwnerDomain})` : ""} matched in the {f.via} at {f.destinationVendor && verifiedOnly ? `${f.destinationVendor} (${f.destinationDomain})` : f.destinationDomain}
            {f.sourceTiming === "observed_later" ? " · source observed later" : ""}{f.returnedToVendor ? " · cookie sent to its vendor" : ""}
            {verifiedOnly ? <span className="block break-all">Request <code>{f.evidenceId}</code> · Source <code>{f.sourceEvidenceId}</code></span>
              : identity.tokenScope === "scan" && <> · token <code className="break-all">{f.tokenId}</code></>}
          </li>)}</ul>}
        </section>)}
    </details>}
    {collection && collectionVisits.length > 0 && <details className="border-t border-zinc-100 px-3 py-2 text-xs text-zinc-700">
      <summary className="cursor-pointer font-medium">Successful advertising collection · retained evidence</summary>
      {!verifiedOnly && <p className="mt-2">{describeGpcCollectionComparison(collection, false)}</p>}
      {collectionVisits.map(side => <div key={side} className="mt-2">
        <p className="font-medium">{side === "baseline" ? "Without GPC" : "With GPC"}</p>
        <ul className="list-inside list-disc">{collection[side].rows.map(row =>
          <li key={row.evidenceId}>{row.label} · <code className="break-all">{row.evidenceId}</code> · +{row.observedAfterDocumentCommitMs} ms after document commit
            {row.identifierActivity !== "not_established" ? ` · ${row.identifierActivity.replaceAll("_", " ")} · ${row.identifierBasis!.replaceAll("_", " ")}` : !verifiedOnly && " · identifier activity not established"}
            {row.processing === "privacy_context_observed" && " · privacy declarations or conflicts observed"}</li>)}</ul>
      </div>)}
    </details>}
  </>;
}
