import type { CmpAuditAssessment } from "@certscore/contracts";

type Comparison = NonNullable<CmpAuditAssessment["rows"][number]["serviceComparison"]>;
type Row = Comparison["rows"][number];
type Declaration = Extract<Row["match"], { status: "matched" }>["declaration"];

export const cmpServiceSourceLabel: Record<Declaration["source"], string> = {
  cmp_api_inventory: "Loaded CMP configuration",
  labelled_control: "Labelled control",
  cmp_named_disclosure: "CMP disclosure",
  cmp_visible_inventory: "Visible CMP provider field",
  cmp_loaded_inventory: "Loaded CMP provider field",
};

function declarationText(entry: Declaration) {
  return `${entry.name} (${cmpServiceSourceLabel[entry.source]}, ${entry.ref})`;
}

export function cmpServiceComparisonNotes(comparison: Comparison) {
  return [
    `Before choice on ${comparison.pageUrl} · ${comparison.cmp}. ${comparison.visitRelation === "separate_visits"
      ? "The request and CMP capture came from separate visits to this page."
      : "Both sources refer to this page. A shared browser visit was unverified."}`,
    comparison.inventory === "captured_sample"
      ? "The comparison uses a captured sample of CMP entries."
      : "No CMP service inventory was available for this comparison.",
    "The scan recorded a request to the service. Request purpose, disclosure visibility and individual controls remain unverified.",
    ...(comparison.omittedServiceCount
      ? [`${comparison.omittedServiceCount} more observed services or providers are outside this display sample.`]
      : []),
  ];
}

export function cmpServiceComparisonCells(row: Row): [string, string, string] {
  const request = `${row.requestKind === "script" ? "Script request" : "Request"} to ${row.requestHost} (${row.requestRef})`;
  const match = row.match;
  const result = match.status === "matched"
    ? `${declarationText(match.declaration)}. The request endpoint and CMP name identify the same canonical product. No service-level processing description was captured.`
    : match.status === "provider_only"
      ? `${match.candidates.map(declarationText).join(" · ")}. Same provider. Product match remains unresolved.`
      : "No match established in the captured CMP evidence.";
  return [row.service, request, result];
}
