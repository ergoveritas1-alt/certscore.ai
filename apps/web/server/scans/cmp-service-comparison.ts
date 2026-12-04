import { sanitizeEvidenceRequestUrl, type CanonicalEvidenceBundle, type CmpAuditAssessment } from "@certscore/contracts";
import { resolveCanonicalVendor, resolveCanonicalVendorLabel } from "@certscore/vendor-resolver";

type AuditRow = CmpAuditAssessment["rows"][number];
type Comparison = NonNullable<AuditRow["serviceComparison"]>;
type Match = Comparison["rows"][number]["match"];
type Entry = Extract<Match, { status: "matched" }>["declaration"];
type Service = NonNullable<NonNullable<AuditRow["inventory"]>["services"]>[number];

const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
const rank = { matched: 0, provider_only: 1, unresolved: 2 } as const;

type CmpServiceScope = {
  page: string;
  cmp: string;
  packet: "cmpBasicEvidence" | "cmpPreferencesEvidence";
  names: readonly string[];
  controls?: readonly { kind: string; label: string }[];
};

function declarationRef(service: Service, scope: CmpServiceScope) {
  const packetRef = `CanonicalEvidenceBundle.json#${scope.packet}`;
  switch (service.source) {
    case "cmp_api_inventory": {
      if (service.sourceRef) return `${packetRef}.sdkServiceInventory/${service.sourceRef}`;
      const index = scope.names.findIndex(name => name.trim() === service.name);
      return index < 0 ? undefined : `${packetRef}.serviceNames[${index}]`;
    }
    case "cmp_loaded_inventory":
      return service.sourceRef ? `${packetRef}.loadedInventory/${service.sourceRef}` : undefined;
    case "cmp_visible_inventory":
      return service.sourceRef ? `${packetRef}.visibleInventory/${service.sourceRef}` : undefined;
    case "cmp_named_disclosure":
      return `${packetRef}.serviceDisclosures[0]`;
    case "labelled_control": {
      const index = scope.controls?.findIndex(control => control.kind === "service" && control.label.trim() === service.name) ?? -1;
      return index < 0 ? undefined : `${packetRef}.controls[${index}]`;
    }
  }
}

/** Compare only scoped baseline requests and names supplied by the existing CMP
 * projection. The CMP capture fields currently describe cookies or name services.
 * Cookie purposes cannot supply service-level processing descriptions. */
export function projectCmpServiceComparison(
  bundle: CanonicalEvidenceBundle,
  row: AuditRow,
  scope: CmpServiceScope,
): Comparison | undefined {
  const pageUrl = sanitizeEvidenceRequestUrl(scope.page, { query: "omit" });
  if (!pageUrl || !bundle.normalizedVendorObservations?.length) return undefined;

  const entries = (row.inventory?.services ?? []).flatMap(service => {
    const ref = declarationRef(service, scope);
    return ref ? [{
      entry: { name: service.name, source: service.source, ref } satisfies Entry,
      label: resolveCanonicalVendorLabel(service.name),
      normalizedName: normalizeName(service.name),
    }] : [];
  });
  const requests = new Map(bundle.networkEvents.filter(event =>
    event.sourceScanner === "pre_consent_runtime" && event.scenario === "fresh_pre_consent" &&
    event.consentStateAtTime === "pre_consent" && event.directVsInferred === "direct" &&
    event.isThirdParty === true && event.frameContext?.isMainFrame === true &&
    event.documentUrl === scope.page && event.topLevelUrl === scope.page &&
    event.frameContext.frameUrl === scope.page && /^[a-zA-Z0-9_-]{1,100}$/.test(event.eventId)
  ).map(event => [event.eventId, event]));
  const resolutions = new Map<string, ReturnType<typeof resolveCanonicalVendor>>();
  const rows = new Map<string, Comparison["rows"][number]>();
  for (const vendor of bundle.normalizedVendorObservations) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(vendor.observationId)) continue;
    const sources = (vendor.matchSources ?? []).filter(source => source.sourceEventType === "network_request" &&
      source.sourceScanner === "pre_consent_runtime" && source.scenario === "fresh_pre_consent" &&
      source.consentStateAtTime === "pre_consent" &&
      (source.source === "network_request" || source.source === "script_url") &&
      (source.matchedField === "url_pattern" || source.matchedField === "hostname"));
    let providerFallback: Comparison["rows"][number] | undefined;
    for (const source of sources) {
      const event = requests.get(source.sourceEventId ?? "");
      if (!event) continue;
      const host = event.requestHostname ?? event.hostname;
      if (!host || !/^[a-z0-9.-]{1,253}$/.test(host)) continue;
      let identity = resolutions.get(event.eventId);
      if (!identity) {
        // Resolve the individual request without borrowing cookie, query-value
        // or aggregate attribution. Preserve only the host and event reference.
        const url = sanitizeEvidenceRequestUrl(event.requestUrl, { query: "omit" });
        if (!url || new URL(url).hostname !== host) continue;
        identity = resolveCanonicalVendor({ type: event.resourceType === "script" ? "script" : "request", url, hostname: host });
        resolutions.set(event.eventId, identity);
      }
      if (identity.status !== "resolved" || identity.observation.entity !== vendor.entity ||
        identity.observation.vendor !== vendor.vendor) continue;
      const retained = vendor.registryAttribution;
      const endpoint = identity.observation.registryAttribution;
      if (vendor.product && endpoint?.matchKind === "endpoint" && identity.observation.product !== vendor.product) continue;
      const endpointRule = endpoint?.matchKind === "endpoint" && retained?.serviceId === endpoint.serviceId &&
        source.matchedField === "url_pattern" ? endpoint.ruleIds.find(rule => source.resolverBasis?.includes(rule)) : undefined;
      const product = endpointRule ? vendor.product : undefined;
      const key = product ? `product:${retained!.serviceId}` : `provider:${vendor.entity}`;
      if (rows.has(key)) {
        if (product) {
          providerFallback = undefined;
          break;
        }
        continue;
      }

      const providerNames = [vendor.vendor, vendor.entity].map(normalizeName);
      const candidates = entries.filter(({ label, normalizedName }) => label?.entity === vendor.entity || providerNames.includes(normalizedName));
      const exact = product && candidates.find(({ entry, label, normalizedName }) =>
        (entry.source === "cmp_api_inventory" || entry.source === "labelled_control") && label?.basis === "canonical_product_label" &&
        label.product === product && !providerNames.includes(normalizedName));
      const match: Match = exact && endpointRule ? {
        status: "matched", basis: "canonical_product_and_request_endpoint", endpointRule, declaration: exact.entry,
        processingDescriptionStatus: "not_captured",
      } : candidates.length ? {
        status: "provider_only", basis: "canonical_provider", candidates: candidates.slice(0, 3).map(({ entry }) => entry),
      } : { status: "unresolved" };
      const comparisonRow: Comparison["rows"][number] = {
        service: product ?? vendor.vendor, requestHost: host, requestRef: `networkEvent:${event.eventId}`,
        observationRef: `normalizedVendorObservation:${vendor.observationId}`,
        requestKind: event.resourceType === "script" ? "script" : "other", match,
      };
      if (product) {
        rows.set(key, comparisonRow);
        providerFallback = undefined;
        break;
      }
      providerFallback ??= comparisonRow;
    }
    if (providerFallback) rows.set(`provider:${vendor.entity}`, providerFallback);
  }

  if (!rows.size) return undefined;
  const productRequests = new Set([...rows].filter(([key]) => key.startsWith("product:")).map(([, entry]) => entry.requestRef));
  const ordered = [...rows].filter(([key, entry]) => !key.startsWith("provider:") || !productRequests.has(entry.requestRef))
    .map(([, entry]) => entry).sort((a, b) => rank[a.match.status] - rank[b.match.status]);
  const distinctLanes = ["runtime_evidence", "consent_proof"].every(laneId =>
    bundle.scanLaneRuns?.some(lane => lane.laneId === laneId));
  return {
    pageUrl, phase: "before_choice", cmp: scope.cmp,
    visitRelation: scope.packet === "cmpPreferencesEvidence" || distinctLanes ? "separate_visits" : "same_page_visit_unverified",
    inventory: entries.length ? "captured_sample" : "unavailable",
    omittedServiceCount: Math.max(0, ordered.length - 16), rows: ordered.slice(0, 16),
  };
}
