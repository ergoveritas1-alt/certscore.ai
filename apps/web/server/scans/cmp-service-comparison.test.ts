import assert from "node:assert/strict";
import test from "node:test";

import type { CanonicalEvidenceBundle, CmpAuditAssessment, NetworkEvent } from "@certscore/contracts";
import { resolveCanonicalVendor } from "@certscore/vendor-resolver";

import { projectCmpServiceComparison } from "./cmp-service-comparison";

const page = "https://example.test/";
const scope = { page, cmp: "OneTrust", packet: "cmpBasicEvidence" as const, names: ["Google Analytics", "Google Tag Manager"] };

function fixture(requestPath = "/g/collect?cid=private-fixture-identifier") {
  const hostname = "www.google-analytics.com";
  const requestUrl = `https://${hostname}${requestPath}`;
  const resolved = resolveCanonicalVendor({ type: "request", url: requestUrl, hostname });
  assert.equal(resolved.status, "resolved");
  if (resolved.status !== "resolved") throw new Error("The fixture requires a reviewed registry identity");
  const event = {
    eventId: "net_1", requestUrl, requestHostname: hostname, eventType: "network_request",
    sourceScanner: "pre_consent_runtime", scenario: "fresh_pre_consent", consentStateAtTime: "pre_consent",
    directVsInferred: "direct", isThirdParty: true, frameContext: { frameUrl: page, isMainFrame: true },
    documentUrl: page, topLevelUrl: page,
  } as NetworkEvent;
  const observation = {
    ...resolved.observation,
    observationId: "vendor_1",
    matchSources: [{
      source: "network_request", sourceEventId: event.eventId, sourceEventType: event.eventType, sourceScanner: event.sourceScanner,
      scenario: event.scenario, consentStateAtTime: event.consentStateAtTime, matchedField: "url_pattern",
      resolverBasis: resolved.observation.registryAttribution!.ruleIds, confidence: 1,
    }],
  } satisfies NonNullable<CanonicalEvidenceBundle["normalizedVendorObservations"]>[number];
  const bundle = { networkEvents: [event], normalizedVendorObservations: [observation] } as CanonicalEvidenceBundle;
  const row: CmpAuditAssessment["rows"][number] = {
    id: "services", status: "observed", detail: "", evidenceRefs: [],
    inventory: { services: scope.names.map(name => ({ name, source: "cmp_api_inventory" })) },
  };
  return { bundle, row, event, observation };
}

test("matches a specific request endpoint to the named CMP product and omits request identifiers", () => {
  const { bundle, row, event, observation } = fixture();
  const secondEvent = { ...event, eventId: "net_2" };
  bundle.networkEvents.push(secondEvent);
  observation.matchSources.push({ ...observation.matchSources[0]!, sourceEventId: secondEvent.eventId });
  const comparison = projectCmpServiceComparison(bundle, row, scope);
  assert.ok(comparison);
  assert.equal(comparison.rows.length, 1);
  assert.deepEqual(comparison.rows[0], {
    service: "Google Analytics", requestHost: "www.google-analytics.com", requestRef: "networkEvent:net_1",
    observationRef: "normalizedVendorObservation:vendor_1", requestKind: "other",
    match: {
      status: "matched", basis: "canonical_product_and_request_endpoint", endpointRule: "ga_endpoint_or_cookie",
      declaration: { name: "Google Analytics", source: "cmp_api_inventory", ref: "CanonicalEvidenceBundle.json#cmpBasicEvidence.serviceNames[0]" },
      processingDescriptionStatus: "not_captured",
    },
  });
  assert.equal(comparison.visitRelation, "same_page_visit_unverified");
  assert.doesNotMatch(JSON.stringify(comparison), /private-fixture-identifier|cid|\/g\/collect/);
});

test("a company-level request cannot pick between the CMP's two named products", () => {
  const { bundle, row, observation } = fixture("/");
  const { product: _product, ...company } = observation;
  bundle.normalizedVendorObservations = [company];
  const comparison = projectCmpServiceComparison(bundle, row, scope);
  assert.ok(comparison);
  assert.equal(comparison.rows[0]?.service, "Google");
  const match = comparison.rows[0]?.match;
  assert.equal(match?.status, "provider_only");
  assert.deepEqual(match.candidates.map(candidate => candidate.name), scope.names);
});

test("a matching cookie provider field does not turn a cookie purpose into a service declaration", () => {
  const { bundle, row } = fixture();
  row.inventory = { services: [{ name: "Google Analytics", source: "cmp_loaded_inventory", sourceRef: "provider:0/record:0" }] };
  assert.equal(projectCmpServiceComparison(bundle, row, scope)?.rows[0]?.match.status, "provider_only");
});

test("references the exact labelled service control and rejects entries without source records", () => {
  const { bundle, row } = fixture();
  row.inventory = { services: [{ name: "Google Analytics", source: "labelled_control" }] };
  const comparison = projectCmpServiceComparison(bundle, row, {
    ...scope, packet: "cmpPreferencesEvidence",
    controls: [{ kind: "category", label: "Google Analytics" }, { kind: "service", label: " Google Analytics " }],
  });
  const match = comparison?.rows[0]?.match;
  assert.equal(match?.status, "matched");
  assert.equal(match.declaration.ref, "CanonicalEvidenceBundle.json#cmpPreferencesEvidence.controls[1]");

  const noControl = projectCmpServiceComparison(bundle, row, scope);
  assert.equal(noControl?.inventory, "unavailable");
  assert.equal(noControl.rows[0]?.match.status, "unresolved");
  row.inventory.services![0]!.source = "cmp_api_inventory";
  const noConfiguredName = projectCmpServiceComparison(bundle, row, { ...scope, names: [] });
  assert.equal(noConfiguredName?.rows[0]?.match.status, "unresolved");
});

test("reports unavailable service entries without inferring an inventory omission", () => {
  const { bundle, row } = fixture();
  delete row.inventory;
  const comparison = projectCmpServiceComparison(bundle, row, scope);
  assert.equal(comparison?.inventory, "unavailable");
  assert.deepEqual(comparison.rows[0]?.match, { status: "unresolved" });
});

test("rejects cross-page, post-choice and cookie-only attribution", () => {
  const { bundle, row, event, observation } = fixture();
  assert.equal(projectCmpServiceComparison(bundle, row, { ...scope, page: "https://example.test/different" }), undefined);
  event.consentStateAtTime = "post_accept";
  assert.equal(projectCmpServiceComparison(bundle, row, scope), undefined);
  event.consentStateAtTime = "pre_consent";
  observation.matchSources = [];
  assert.equal(projectCmpServiceComparison(bundle, row, scope), undefined);
});
