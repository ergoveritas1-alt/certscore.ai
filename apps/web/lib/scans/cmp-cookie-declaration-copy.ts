import type { PublicCmpAudit } from "@certscore/api-contracts";
import { formatRetainedReportTiming } from "./report-time";

type Inventory = NonNullable<NonNullable<PublicCmpAudit["rows"][number]["supportingEvidence"]>["inventory"]>;
type Cookie = NonNullable<Inventory["cookies"]>[number];
type DeclarationSource = NonNullable<Inventory["declarations"]>[number]["source"];
type ServiceSource = NonNullable<Inventory["services"]>[number]["source"];

export const cmpServiceSourceLabel: Record<ServiceSource, string> = {
  cmp_api_inventory: "CMP configuration",
  cmp_named_disclosure: "CMP disclosure",
  cmp_visible_inventory: "Visible CMP disclosure",
  cmp_loaded_inventory: "Loaded CMP disclosure",
  labelled_control: "Labelled control",
};

export const cmpDeclarationSourceLabel: Record<DeclarationSource, string> = {
  cmp_loaded_inventory: "Already-loaded CMP declaration (visibility unverified)",
  cmp_api_inventory: "CMP configuration",
  cmp_visible_inventory: "Visible CMP text",
};

export function cmpCookieDeclarationLines(cookie: Cookie): string[] {
  const match = cookie.declarationMatch;
  if (!match) {
    if (cookie.possibleTemplateMatch) return [`Possible template match: ${cookie.possibleTemplateMatch.pattern}`];
    if (cookie.matchedPattern) return [`Name comparison: ${cookie.matchedPattern}`];
    return ["No match established in the captured entries"];
  }
  if (match.status !== "matched") return [{
    ambiguous_cookie: "Same name recorded for distinct cookie identities",
    ambiguous_declaration: "More than one captured declaration could match",
    provider_unresolved: "The declared provider could not be linked to this cookie",
    scope_unverified: "Cookie and declaration visit could not be linked",
    declaration_details_unavailable: "Only the declaration name or pattern was retained",
  }[match.status], "No entry selected"];

  const declaration = match.declaration;
  const basis = match.basis === "exact_name" ? "Exact cookie name" : "Declared wildcard pattern";
  const providerBasis = match.providerBasis && {
    exact_domain: "matching domain",
    retained_vendor: "matching retained vendor",
    canonical_vendor: "matching canonical provider",
  }[match.providerBasis];
  return [
    `${declaration.name} · ${cmpDeclarationSourceLabel[declaration.source]}`,
    `Match by ${basis.toLowerCase()}${providerBasis ? ` and ${providerBasis}` : ""} · ${match.observedDomain}`,
    `CMP-stated provider: ${declaration.provider ?? "Not captured"}`,
    `CMP-stated purpose: ${declaration.purpose || "Not captured"}`,
    `CMP-stated duration: ${formatRetainedReportTiming(declaration.duration) || "Not captured"}`,
    match.visitRelation === "separate_visits"
      ? `Before-choice cookie and declaration recorded on separate visits to ${match.pageUrl}.`
      : `Compared with the before-choice cookie on the same captured document at ${match.pageUrl}.`,
  ];
}

export function formatCookieRemainingDays(seconds: number) {
  return Number((seconds / 86400).toFixed(8)).toString();
}

export function cmpCookieRemainingAfterAccept(seconds: number) {
  return `${formatCookieRemainingDays(seconds)} days (browser inspected after Accept click)`;
}
