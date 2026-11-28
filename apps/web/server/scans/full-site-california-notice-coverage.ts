import { californiaSensitiveFieldCategories } from "@certscore/contracts";
import type { CrawlPage } from "@website-signal-risk-scanner/shared";

const personalCategories = new Set<string>(["name", "email", "phone", "address", ...californiaSensitiveFieldCategories]);

/** Reports form-associated proof from bound compact observations. A completed
 * search around a form does not establish absence of a page-level notice. */
export function summarizeAdditionalPageNoticeCoverage(
  pages: readonly CrawlPage[],
  scanId: string,
  configurationHash: string,
) {
  const result = { formsWithPersonalFields: 0, disclosureRetained: 0, noDisclosureNearForm: 0,
    limitedForms: 0, pagesWithoutCompleteInventory: 0 };
  for (const page of pages) {
    if (page.source === "homepage" || !["completed", "partial"].includes(page.status)) continue;
    const observation = page.observation;
    const inventory = observation?.collectionSurfaces?.inventory;
    const url = observation?.finalUrl ?? observation?.requestedUrl;
    if (!configurationHash || observation?.configurationHash !== configurationHash ||
        observation.parentScanId !== scanId || observation.pageJobId !== page.id ||
        observation.executionProfile !== "inventory_only" || !observation.sourceHash ||
        observation.failureKind || (observation.httpStatus !== null && observation.httpStatus >= 400) ||
        !inventory || inventory.pageUrl !== url || inventory.consentStateAtTime !== "pre_consent" ||
        inventory.coverage.interactionMode !== "none" || !["pre_consent", "fresh_pre_consent"].includes(inventory.scenario)) {
      result.pagesWithoutCompleteInventory++;
      continue;
    }
    const coverage = inventory.coverage;
    const complete = page.status === "completed" && observation.status === "completed" &&
      coverage.status === "complete" && !coverage.candidateScanTruncated && !coverage.retentionTruncated;
    if (!complete) result.pagesWithoutCompleteInventory++;
    for (const form of inventory.forms) {
      if (form.pageUrl !== url || form.structure !== "native_form" || form.directVsInferred !== "direct" ||
          !form.evidenceRefs.length || !["get", "post"].includes(form.method) ||
          !form.fields.some(field => !field.disabled && !field.readOnly && field.directVsInferred === "direct" &&
            field.confidence >= 0.9 && personalCategories.has(field.semanticCategory))) continue;
      result.formsWithPersonalFields++;
      const disclosure = form.privacyDisclosure;
      if (disclosure?.excerpts.length) result.disclosureRetained++;
      else if (complete && !form.fieldsTruncated && disclosure?.version === 2 && !disclosure.truncated) {
        result.noDisclosureNearForm++;
      } else {
        result.limitedForms++;
      }
    }
  }
  return result;
}

export type AdditionalPageNoticeCoverage = ReturnType<typeof summarizeAdditionalPageNoticeCoverage>;
