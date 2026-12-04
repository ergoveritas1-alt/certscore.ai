import type { CmpAuditRow } from "./cmp-audit-projection";

type CategoryRow = Pick<CmpAuditRow, "detail" | "supportingEvidence">;

const phaseLabel = {
  before_choice: "Before any consent choice",
  after_opening_preferences: "After opening preferences",
  unknown: "Consent phase unverified",
};

const state = (checked: boolean | null) => checked === null ? "Not captured" : checked ? "On" : "Off";

export function cmpCategoryEvidenceTables(row: CategoryRow) {
  const inventory = row.supportingEvidence?.inventory;
  if (inventory?.categoryEvidence?.length) return inventory.categoryEvidence.map(capture => {
    const visit = capture.visit === "initial_visit" ? "Initial visit" : "Separate preference visit";
    const context = `${visit}. ${phaseLabel[capture.phase]}. Page: ${capture.page}. Source: ${capture.sourceRef}.`;
    return capture.kind === "configured"
      ? { title: "Configured categories", context, columns: ["Category"], rows: capture.names.map(name => [name]) }
      : { title: "Visible category controls", context, columns: ["Category", "Control state", "Setting at capture"],
        rows: capture.controls.map(control => [control.name, control.enabled ? "Enabled" : "Disabled", state(control.checked)]) };
  });
  if (!inventory?.categories?.length) return [];
  if (/^\d+ categories named in the CMP configuration\./.test(row.detail ?? "")) {
    return [{ title: "Configured categories", columns: ["Category"], rows: inventory.categories.map(category => [category.name]) }];
  }
  return [{ title: "Captured category controls", columns: ["Category", "Captured setting"],
    rows: inventory.categories.map(category => [category.name, state(category.checked)]) }];
}
