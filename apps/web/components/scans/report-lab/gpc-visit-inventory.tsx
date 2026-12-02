import type { GpcResponseAssessment } from "@certscore/contracts";
import { gpcCookieInventory } from "../../../lib/scans/gpc-cookie-inventory";

/** Positive GPC-side identities only. Cookie purpose is a current registry lookup,
 * independent of the historical finding and its score. */
export function GpcVisitInventory({ assessment }: { assessment: GpcResponseAssessment }) {
  if (assessment.contractVersion === "certscore.gpc-response-assessment.v1") return null;
  const { gpcCount } = assessment.comparison.deltas.cookies;
  if (gpcCount === 0) return null;
  const rows = gpcCookieInventory(assessment);
  const flagged = rows.filter(row => row.essentiality === "non_essential");
  return <details className="rounded-md border border-zinc-200 px-3 py-2">
    <summary className="cursor-pointer text-zinc-800">{gpcCount} cookie {gpcCount === 1 ? "identity" : "identities"}</summary>
    {flagged.length > 0 && <p className="mt-2">{rows.length < gpcCount ? "At least " : ""}{flagged.length} classified non-essential</p>}
    {rows.length > 0 ? <div className="mt-2 max-h-64 overflow-auto"><table className="w-full text-left text-xs">
      <caption className="pb-2 text-left text-zinc-600">Cookie identities and current registry classifications. A write attempt alone does not confirm storage.</caption>
      <thead><tr><th scope="col" className="p-1">Cookie</th><th scope="col" className="p-1">Purpose</th><th scope="col" className="p-1">Classification</th></tr></thead>
      <tbody>{[...flagged, ...rows.filter(row => row.essentiality !== "non_essential")].map(row => <tr key={row.key} className="border-t border-zinc-100">
        <th scope="row" className="break-all p-1 font-medium">{row.name}<span className="block font-normal text-zinc-500">{row.domain}{row.path}</span></th>
        <td className="p-1 capitalize">{row.category.replaceAll("_", " ")}</td><td className="p-1">{row.essentiality === "non_essential" ? "Non-essential" : row.inventoryEvidence}</td>
      </tr>)}</tbody>
    </table></div> : null}
    {rows.length < gpcCount ? <p className="mt-2">{rows.length} of {gpcCount} identities available for classification.</p> : null}
  </details>;
}
