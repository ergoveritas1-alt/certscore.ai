/** Verify continuity of the rolling audit metric registry. */

// The November 8 dashboard retirement covers these four state series.
// Retained observations and findings still use their historical contracts.
const RETIRED_CONTINUITY_METRIC_IDS = new Set([
  'checklist.consent_browsing_as_consent',
  'verdict.consent_browsing_as_consent',
  'sealed.checklist.consent_browsing_as_consent',
  'sealed.verdict.consent_browsing_as_consent',
]);

type MetricRegistry = {
  metrics: readonly { id: string }[];
  quantities: readonly { id: string }[];
};

export function assertPriorMetricContinuity(previous: MetricRegistry, current: MetricRegistry): void {
  const currentMetricIds = new Set(current.metrics.map(metric => metric.id));
  for (const { id } of previous.metrics) {
    if (RETIRED_CONTINUITY_METRIC_IDS.has(id) || currentMetricIds.has(id) || currentMetricIds.has(`sealed.${id}`)) continue;
    throw new Error(`Prior metric lost: ${id}`);
  }

  const currentQuantityIds = new Set(current.quantities.map(quantity => quantity.id));
  for (const { id } of previous.quantities) {
    if (!currentQuantityIds.has(id)) throw new Error(`Prior quantity lost: ${id}`);
  }
}
