import assert from "node:assert/strict";
import test from "node:test";
import { getCanonicalVendorPurposeDefinitions, resolveCanonicalVendorLabel, resolveVendorDisplayCategory, resolveVendorObservations } from "@certscore/vendor-resolver";
import {
  buildBrowserExtensionRequestInventoryRows,
  buildIframeInventoryRows,
  buildReportSurfaceVendorProjection,
  buildRuntimeInventoryGroupRows,
  buildRuntimeInventoryUngroupedRows,
  buildSanitizedRequestEvidenceRows,
  buildTrackerInventoryGroupRows,
  suppressUnsupportedCmpAliasRows,
  buildTrackerInventoryRows,
  classifyInventoryEvidence,
  buildNonEssentialInventoryTallies,
  buildReportInventorySummary,
  deriveInventoryMacroCategory,
  deriveRuntimeInventoryPresentationState,
  getInventoryGroupRowRenderKey,
  getInventoryCategoryLabel,
  getTrackerConsentReviewPriority,
  isInventoryDisplayHostname,
  isTimedPreConsentInventoryRow,
  type TrackerInventoryRow,
  type SanitizedRequestEvidenceRow,
  type PreConsentDataFlow,
} from "./runtime-inventory-projection";

test("inventory category lookup uses exact canonical identities, not vendor-name substrings", () => {
  for (const label of ["Bias", "Custom stripe-shaped widget", "My cloudflare helper", "Not Google Maps"]) {
    assert.equal(getInventoryCategoryLabel(label, "unknown"), "Unknown", label);
  }
  assert.equal(getInventoryCategoryLabel("Google Fonts", "unknown"), "CDN");
  assert.equal(getInventoryCategoryLabel("Facebook Page Plugin", "unknown"), "Embedded media");
  assert.equal(getInventoryCategoryLabel("Google", "unknown"), "Unknown");
});

test("retained iframe resources are neutral, bounded, and separate from cookies and requests", () => {
  const event = { frameUrl: "https://www.google.com/maps/embed?pb=private#fragment", timestampMs: 10875, preConsent: true };
  const rows = buildIframeInventoryRows({ iframeSummary: { iframeEvents: [
    event, { ...event, timestampMs: 11000 },
    { ...event, frameUrl: "https://www.facebook.com/plugins/page.php?href=private" },
    { ...event, preConsent: false },
    { ...event, timestampMs: null },
    { ...event, frameUrl: "about:blank" },
    { ...event, frameUrl: "https://user:secret@example.com/" },
  ] } }, "example.test");
  assert.equal(rows.length, 2);
  const maps = rows.find(row => row.rawProducts.includes("Google Maps embed"));
  assert.ok(maps);
  assert.equal(maps.type, "embed");
  assert.equal(maps.vendor, "Google");
  assert.equal(maps.purpose, "Embedded maps");
  assert.equal(rows.find(row => row.vendor === "Facebook")?.purpose, "Social media embed");
  assert.equal(maps.firstSeenMs, 10875);
  assert.equal(maps.siteRelationship, "cross_site");
  assert.equal(maps.requestCount, null);
  assert.deepEqual(maps.cookieDetails, []);
  assert.deepEqual(maps.requestDetails, []);
  assert.equal(classifyInventoryEvidence(maps), "Contextual");
  assert.doesNotMatch(JSON.stringify(rows), /private|fragment|secret/);
  assert.deepEqual(buildIframeInventoryRows({ iframeSummary: { preConsentIframeCount: 4 } }), []);
  assert.deepEqual(buildIframeInventoryRows(undefined), []);
});

function serviceTracker(product: string): TrackerInventoryRow {
  const owner = resolveCanonicalVendorLabel(product)!;
  return {
    label: product, category: owner.purpose, vendorDisplayCategory: owner.displayCategory,
    regulatoryRelevance: owner.regulatoryRelevance, confidence: owner.confidence,
    domains: [], firstSeenMs: 9330, observedVia: ["request"], party: "third_party",
    preConsent: true, requestCount: 1, source: "retained_canonical_vendor",
  };
}

test("resource details attach requests by service and endpoint context by host, not legal entity", () => {
  const request = (vendor: string | null, hostname: string, path: string): SanitizedRequestEvidenceRow => ({
    vendor, hostname, path, method: "GET", initiatorUrl: null, cookieNamesSent: [], responseCookieNamesSet: [],
    essentiality: "unknown", identifierParameterNames: [], responseObserved: true, responseStorageAttempted: false,
  });
  const requestRows = [request("Google Maps embed", "google.com", "/maps/embed"),
    request("Google Fonts", "fonts.googleapis.com", "/css"), request("Google Fonts", "fonts.gstatic.com", "/s/font.woff2"),
    request("Google Ads", "google.com", "/pagead/1p-user-list/123"), request(null, "google.com", "/search"),
    request("Google", "google.com", "/maps/embed")];
  const dataFlows = ["google.com", "fonts.googleapis.com", "fonts.gstatic.com"].map(endpoint => ({
    endpoint, controllingEntity: { legalEntity: "Google LLC", headquartersCountry: "US" }, idSync: false,
    networkDestination: { ip: null, country: null, countryCode: null, asn: null, provider: null, label: "server location (may be CDN edge)" },
    transferMechanism: { basis: "Not verified", mechanism: "unknown", verifiedAsOf: "2026-09-05" },
  } as PreConsentDataFlow));
  const trackerRows = [{ ...serviceTracker("Google Maps embed"), domains: ["google.com"], requestCount: null },
    { ...serviceTracker("Google Fonts"), domains: ["fonts.googleapis.com", "fonts.gstatic.com"] }];
  for (const build of [buildRuntimeInventoryGroupRows, buildRuntimeInventoryUngroupedRows]) {
    const result = build({ cookieRows: [], trackerRows, requestRows, dataFlows });
    const maps = result.find(row => row.rawProducts.includes("Google Maps embed"))!;
    const fonts = result.find(row => row.rawProducts.includes("Google Fonts"))!;
    assert.deepEqual(maps.requestDetails?.map(row => row.path), ["/maps/embed", "/maps/embed"]);
    assert.deepEqual(maps.dataFlows.map(flow => flow.endpoint), ["google.com"]);
    assert.deepEqual(fonts.requestDetails?.map(row => row.path), ["/css", "/s/font.woff2"]);
    assert.deepEqual(fonts.dataFlows.map(flow => flow.endpoint), ["fonts.googleapis.com", "fonts.gstatic.com"]);
    assert.equal(maps.requestCount, null, "Retained detail count cannot invent a total event count");
    assert.equal(maps.priority, "review_needed");
  }
  assert.equal(requestRows.length, 6, "Do not discard source evidence");
});

test("cookie request context requires a retained matching name and compatible domain", () => {
  const cookie: Parameters<typeof buildRuntimeInventoryGroupRows>[0]["cookieRows"][number] = {
    category: "advertising", cookieName: "_fbp", domain: ".example.com",
    firstObservedAtMs: 120, initiatorDomain: "connect.facebook.net", initiatorUrl: null,
    initiatorVendor: "Meta Pixel", nonEssential: true, observedBeforeConsent: true,
    party: "first_party", responseUrl: null, sourceRequestUrl: null, setAtMs: 120,
    setMethod: "document_cookie", timingBasis: null, evidenceGrade: "high",
    timingEvidence: "before_consent_cookie_write",
  };
  const request = (hostname: string, sent: string[], set: string[] = []): SanitizedRequestEvidenceRow => ({
    vendor: "Meta", hostname, path: "/collect", method: "POST", initiatorUrl: null,
    cookieNamesSent: sent, responseCookieNamesSet: set, essentiality: "non_essential",
    identifierParameterNames: [], responseObserved: true, responseStorageAttempted: set.length > 0,
  });
  const requests = [
    request("example.com", ["_fbp"]), request("sub.example.com", [], ["_fbp"]),
    request("example.com", ["unrelated"]), request("connect.facebook.net", ["_fbp"]),
    request("notexample.com", ["_fbp"]), request("example.com.evil.test", ["_fbp"]),
  ];
  for (const build of [buildRuntimeInventoryGroupRows, buildRuntimeInventoryUngroupedRows]) {
    const [row] = build({ cookieRows: [cookie], trackerRows: [], requestRows: requests });
    assert.deepEqual(row?.requestDetails, requests.slice(0, 2));
    assert.equal(row?.requestCount, null, "Supporting context does not invent an event count");
  }
  assert.equal(requests.length, 6, "Unassociated request evidence remains retained");
});

test("request and iframe projections use the same canonical service purpose but retain distinct evidence", () => {
  const trackers = buildRuntimeInventoryUngroupedRows({ cookieRows: [], trackerRows: [
    serviceTracker("Google Maps embed"), serviceTracker("Facebook Page Plugin"),
    serviceTracker("Google Fonts"), serviceTracker("BST DSGVO Cookie notice plugin, non-TCF"),
  ] });
  const iframes = buildIframeInventoryRows({ iframeSummary: { iframeEvents: [
    { frameUrl: "https://www.google.com/maps/embed?pb=private", timestampMs: 10875, preConsent: true },
    { frameUrl: "https://www.facebook.com/plugins/page.php?href=private", timestampMs: 10875, preConsent: true },
    { frameUrl: "https://unrecognized.example/widget", timestampMs: 11000, preConsent: true },
  ] } });
  const expected = [
    ["Google Maps embed", "Embedded maps", "Review"],
    ["Facebook Page Plugin", "Social media embed", "Non-essential"],
    ["Google Fonts", "Font delivery", "Contextual"],
    ["BST DSGVO Cookie notice plugin, non-TCF", "Consent management", "Contextual"],
  ];
  for (const [product, purpose, evidence] of expected) {
    const row = trackers.find(row => row.rawProducts.includes(product!))!;
    assert.ok(row, product);
    assert.equal(row.purpose, purpose, product);
    assert.deepEqual(row.purposes, [purpose]);
    assert.equal(classifyInventoryEvidence(row), evidence, product);
    assert.equal(row.type, "tracker");
    assert.equal(row.firstSeenMs, 9330);
    const iframe = iframes.find(frame => frame.rawProducts.includes(product!));
    if (iframe) {
      assert.equal(iframe.purpose, row.purpose);
      assert.equal(iframe.type, "embed");
      assert.equal(iframe.firstSeenMs, 10875);
      assert.equal(classifyInventoryEvidence(iframe), "Contextual");
      assert.deepEqual(iframe.regulatoryRelevance, row.regulatoryRelevance);
    }
  }
  assert.equal(iframes[2]?.purpose, "Embedded content");
  assert.equal(iframes[2]?.confidence, "low");
  assert.deepEqual(iframes[2]?.regulatoryRelevance, []);
});

test("service-purpose labels cannot change canonical inventory priority or evidence classification", () => {
  for (const definition of getCanonicalVendorPurposeDefinitions()) {
    for (const requestCount of [0, 1]) {
      const input: TrackerInventoryRow = {
        label: definition.product, category: definition.purpose, vendorDisplayCategory: resolveVendorDisplayCategory(definition),
        regulatoryRelevance: definition.regulatoryRelevance, confidence: definition.confidence,
        domains: [], firstSeenMs: 9330, observedVia: ["request"], party: "third_party",
        preConsent: true, requestCount, source: "canonical_vendor",
      };
      const before = buildTrackerInventoryGroupRows([input])[0]!;
      const after = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: [input] })[0]!;
      assert.equal(after.priority, before.priority, definition.product);
      assert.equal(after.macroCategory, before.macroCategory, definition.product);
      assert.equal(classifyInventoryEvidence(after), classifyInventoryEvidence({ ...before, purposes: [before.purpose], type: "tracker" }), definition.product);
    }
  }
});

test("new purpose metadata does not change endpoint attribution or turn unknown hosts into known services", () => {
  const input = serviceTracker("Google Maps embed");
  const unknown = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: [{
    ...input, label: "google.com", domains: ["google.com"], regulatoryRelevance: [], vendorDisplayCategory: "Unknown",
  }] });
  assert.ok(unknown.every(row => row.purpose !== "Embedded maps"));
  assert.equal(resolveVendorObservations([{ type: "iframe", url: "https://www.google.com/maps/embed" }])[0]?.servicePurpose, "Embedded maps");
});

test("projects an empty inventory message only when canonical coverage is not limited", () => {
  assert.deepEqual(
    deriveRuntimeInventoryPresentationState({
      groupedRowCount: 0,
      runtimeCoverageLimited: false,
      scanCompleted: true
    }),
    {
      status: "empty",
      message: "No retained cookies or trackers were detected for this scan."
    }
  );

  assert.deepEqual(
    deriveRuntimeInventoryPresentationState({
      groupedRowCount: 0,
      runtimeCoverageLimited: true,
      scanCompleted: true
    }),
    {
      status: "insufficient_evidence",
      message: "Cookie and tracker inventory was not available because retained runtime coverage was incomplete."
    }
  );
});

test("retained canonical inventory rows take precedence over a coverage limitation", () => {
  assert.deepEqual(
    deriveRuntimeInventoryPresentationState({
      groupedRowCount: 2,
      runtimeCoverageLimited: true,
      scanCompleted: true
    }),
    { status: "retained", message: null }
  );
});

test("projects bounded request-level evidence without retaining parameter or cookie values", () => {
  const rows = buildSanitizedRequestEvidenceRows({
    requestPurposeClassificationConfidence: [{
      cookieNamesSent: ["session-id"],
      essentiality: "unknown",
      hostname: "ads.example.test",
      identifierParameterNames: ["client_id"],
      initiatorUrl: "https://cdn.example.test/app.js?secret=value",
      method: "POST",
      pathSample: "/collect",
      responseCookieNamesSet: ["ad-id"],
      responseObserved: true,
      responseStorageAttempted: true,
      vendor: "Example Ads",
    }],
  });

  assert.deepEqual(rows, [{
    cookieNamesSent: ["session-id"],
    essentiality: "unknown",
    hostname: "ads.example.test",
    identifierParameterNames: ["client_id"],
    initiatorUrl: "https://cdn.example.test/app.js",
    method: "POST",
    path: "/collect",
    responseCookieNamesSet: ["ad-id"],
    responseObserved: true,
    responseStorageAttempted: true,
    vendor: "Example Ads",
  }]);
});

test("projects bounded BX01 request inventory without treating unresolved hosts as violations", () => {
  const rows = buildBrowserExtensionRequestInventoryRows({
    browserExtensionRequestInventory: [
      {
        attributionStatus: "resolved",
        category: "consent_management",
        confidence: 0.96,
        firstSeenMs: 7,
        hostname: "cdn.cookielaw.org",
        preConsent: true,
        product: "OneTrust CMP",
        regulatoryRelevance: ["consent"],
        requestCount: 6,
        vendor: "OneTrust"
      },
      {
        attributionStatus: "unresolved",
        category: "unresolved_host",
        confidence: null,
        firstSeenMs: 18,
        hostname: "cdn.pricespider.com",
        preConsent: true,
        product: null,
        regulatoryRelevance: [],
        requestCount: 4,
        vendor: null
      }
    ]
  });
  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows });
  const oneTrust = groupedRows.find((row) => row.canonicalEntity === "OneTrust, LLC");
  const priceSpider = groupedRows.find((row) => row.type === "tracker" && row.vendor === "cdn.pricespider.com");

  assert.equal(oneTrust?.purpose, "Consent management");
  assert.equal(oneTrust?.priority, "contextual");
  assert.equal(oneTrust?.type === "tracker" ? oneTrust.requestCount : null, 6);
  assert.equal(priceSpider?.purpose, "Unresolved Host");
  assert.equal(priceSpider?.priority, "review_needed");
  assert.equal(priceSpider?.type === "tracker" ? priceSpider.requestCount : null, 4);
});

test("creates unique render keys for repeated vendor-purpose inventory rows", () => {
  const baseRow = {
    confidence: "high" as const,
    cookieNames: ["uid"],
    domains: ["criteo.com"],
    firstSeenMs: 120,
    macroCategory: "Advertising" as const,
    party: "third_party" as const,
    priority: "high" as const,
    purpose: "Advertising",
    type: "cookie" as const,
    vendor: "Criteo"
  };
  const rows = [baseRow, { ...baseRow, cookieNames: ["cto_bundle"] }, { ...baseRow }];
  const keys = rows.map(getInventoryGroupRowRenderKey);

  assert.equal(new Set(keys).size, rows.length);
});

test("keeps untimed request-only rows out of the pre-consent inventory", () => {
  const base = {
    category: "consent_management",
    confidence: 0.99,
    domains: ["consent.cookiebot.eu"],
    label: "Cookiebot",
    observedVia: ["request"],
    party: "third_party" as const,
    preConsent: true,
    requestCount: 1,
    source: "runtime",
    vendorDisplayCategory: "Cookie compliance"
  };

  assert.equal(isTimedPreConsentInventoryRow({ ...base, cookieNames: [], firstSeenMs: null }), false);
  assert.equal(isTimedPreConsentInventoryRow({ ...base, cookieNames: [], firstSeenMs: 3346 }), true);
  assert.equal(isTimedPreConsentInventoryRow({ ...base, cookieNames: ["CookieConsent"], firstSeenMs: null }), true);
});

test("derives Fable macro categories without replacing detailed purposes", () => {
  assert.equal(deriveInventoryMacroCategory({ purpose: "Advertising", priority: "high", vendor: "Meta Pixel" }), "Advertising");
  assert.equal(deriveInventoryMacroCategory({ purpose: "Session replay", priority: "medium", vendor: "Microsoft Clarity" }), "Analytics");
  assert.equal(deriveInventoryMacroCategory({ purpose: "Security", priority: "contextual", vendor: "Cloudflare" }), "Essential");
  assert.equal(deriveInventoryMacroCategory({ purpose: "Tag management", priority: "medium", vendor: "Google Tag Manager" }), "Functional");
  assert.equal(deriveInventoryMacroCategory({ purpose: "CDN", priority: "contextual", vendor: "jQuery CDN" }), "Essential");
  assert.equal(deriveInventoryMacroCategory({ purpose: "CDN", priority: "contextual", vendor: "Instagram CDN" }), "Functional");
  assert.equal(deriveInventoryMacroCategory({ purpose: "Embedded media", priority: "medium", vendor: "Example Player" }), "Functional");
  assert.equal(deriveInventoryMacroCategory({ purpose: "Unknown", priority: "medium", vendor: "unresolved.example" }), "Review");
  assert.equal(deriveInventoryMacroCategory({ purpose: "Unknown", priority: "review_needed", vendor: "unresolved.example" }), "Review");
});

test("projects canonical embedded players without reclassifying them as analytics", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["player.vimeo.com"],
    firstPartyDomain: "example.com",
    preConsentVendors: ["Vimeo"],
    resolvedVendors: ["Vimeo"],
    sessionReplayVendors: [],
    trackerVendors: [],
    topObservedEntities: [{
      category: "unknown",
      label: "player.vimeo.com",
      requestCount: 2,
    }],
    unresolvedHosts: [],
  });
  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows });
  const player = groupedRows.find((row) => row.rawProducts.includes("Vimeo Embedded Player"));

  assert.equal(player?.purpose, "Embedded media");
  assert.equal(player?.observedRecordCount, 1);
  assert.equal(player?.macroCategory, "Functional");
  assert.equal(player?.priority, "medium");
  assert.deepEqual(player?.regulatoryRelevance, [
    "embedded_content",
    "media_delivery",
    "third_party_runtime",
  ]);
});

test("keeps incompatible products from one legal entity in distinct inventory rows", () => {
  const groupedRows = buildRuntimeInventoryGroupRows({
    cookieRows: [],
    trackerRows: [
      {
        category: "analytics",
        confidence: 0.99,
        domains: ["www.google-analytics.com"],
        firstSeenMs: 100,
        label: "Google Analytics",
        observedVia: ["request"],
        party: "third_party",
        preConsent: true,
        regulatoryRelevance: ["analytics", "audience_measurement"],
        requestCount: 1,
        source: "fixture",
      },
      {
        category: "authentication",
        confidence: 0.99,
        domains: ["accounts.google.com"],
        firstSeenMs: 150,
        label: "Google Sign-in",
        observedVia: ["request"],
        party: "third_party",
        preConsent: true,
        regulatoryRelevance: ["authentication"],
        requestCount: 1,
        source: "fixture",
      },
    ],
  });
  const googleRows = groupedRows.filter((row) => row.canonicalEntity === "Google LLC");

  assert.equal(googleRows.length, 2);
  assert.deepEqual(googleRows.map((row) => row.observedRecordCount), [1, 1]);
  assert.deepEqual(
    googleRows.map((row) => [row.rawProducts[0], row.purpose]).sort(),
    [
      ["Google Analytics", "Analytics"],
      ["Google Sign-in", "Authentication"],
    ],
  );
});

test("keeps context-dependent runtime activity out of Essential evidence without a necessity basis", () => {
  const base = {
    macroCategory: "Essential" as const,
    priority: "contextual" as const,
    purposes: [] as string[]
  };

  assert.equal(classifyInventoryEvidence({ ...base, purpose: "Payment processors" }), "Contextual");
  assert.equal(classifyInventoryEvidence({ ...base, purpose: "Authentication" }), "Contextual");
  assert.equal(classifyInventoryEvidence({ ...base, purpose: "Consent management" }), "Contextual");
  assert.equal(classifyInventoryEvidence({ ...base, purpose: "Necessary" }), "Essential");
  assert.equal(classifyInventoryEvidence({ ...base, purpose: "Security" }), "Essential");
});

test("keeps risk and review classifications ahead of contextual macro categories", () => {
  assert.equal(classifyInventoryEvidence({
    macroCategory: "Functional",
    priority: "medium",
    purpose: "Tag management",
    purposes: []
  }), "Non-essential");
  assert.equal(classifyInventoryEvidence({
    macroCategory: "Review",
    priority: "review_needed",
    purpose: "Unknown",
    purposes: []
  }), "Review");
});

test("classifies pre-consent audience measurement as high-risk tracker evidence", () => {
  assert.equal(
    deriveInventoryMacroCategory({ purpose: "Audience measurement", priority: "medium", vendor: "Publisher analytics" }),
    "Analytics"
  );
  assert.equal(getTrackerConsentReviewPriority({
    category: "analytics",
    confidence: 0.94,
    domains: ["cdn.publisher-analytics.example"],
    firstSeenMs: 2160,
    label: "Publisher Analytics",
    observedVia: ["script"],
    party: "third_party",
    preConsent: true,
    regulatoryRelevance: ["analytics", "audience_measurement"],
    requestCount: 1,
    source: "runtime requests",
    vendorDisplayCategory: "Analytics"
  }), "high");
});

test("scores composite tracker purposes by their highest recognized pre-consent risk", () => {
  const hubSpotPriority = getTrackerConsentReviewPriority({
    category: "analytics",
    confidence: 0.95,
    domains: ["js-eu1.hs-analytics.net", "js-eu1.hs-banner.com"],
    firstSeenMs: 1690,
    label: "HubSpot",
    observedVia: ["request"],
    party: "third_party",
    preConsent: true,
    regulatoryRelevance: [],
    requestCount: 1,
    source: "runtime requests",
    vendorDisplayCategory: "Analytics, Marketing automation, Cookie compliance"
  });
  const leadfeederPriority = getTrackerConsentReviewPriority({
    category: "analytics",
    confidence: 0.95,
    domains: ["sc.lfeeder.com"],
    firstSeenMs: 3190,
    label: "Leadfeeder",
    observedVia: ["request"],
    party: "third_party",
    preConsent: true,
    regulatoryRelevance: [],
    requestCount: 1,
    source: "runtime requests",
    vendorDisplayCategory: "Analytics, Audience measurement"
  });

  assert.equal(hubSpotPriority, "medium");
  assert.equal(leadfeederPriority, "high");
});

test("keeps unresolved composite tracker purposes at review priority", () => {
  assert.equal(getTrackerConsentReviewPriority({
    category: "unknown",
    confidence: 0.8,
    domains: ["unresolved.example"],
    firstSeenMs: 1000,
    label: "Unresolved vendor",
    observedVia: ["request"],
    party: "third_party",
    preConsent: true,
    regulatoryRelevance: [],
    requestCount: 1,
    source: "runtime requests",
    vendorDisplayCategory: "Unknown, Unclassified"
  }), "review_needed");
});

test("projects Adobe Launch host as tag management instead of unknown tracker", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["assets.adobedtm.com"],
    firstPartyDomain: "nvidia.com",
    preConsentVendors: ["assets.adobedtm.com"],
    resolvedVendors: [],
    sessionReplayVendors: [],
    trackerVendors: [],
    topObservedEntities: [
      {
        category: "unknown",
        label: "assets.adobedtm.com",
        requestCount: 2,
      },
    ],
    unresolvedHosts: [],
  });

  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows });
  const adobeRow = groupedRows.find((row) => row.type === "tracker" && row.vendor === "Adobe");

  assert.equal(adobeRow?.purpose, "Tag management");
  assert.equal(adobeRow?.macroCategory, "Functional");
  assert.equal(adobeRow?.priority, "medium");
  assert.equal(adobeRow?.party, "third_party");
});

test("projects canonical hostless vendor labels with known purposes and categories", () => {
  const rows = buildTrackerInventoryRows({
    domains: [],
    firstPartyDomain: "example.com",
    preConsentVendors: ["Adobe Audience Manager / Experience Cloud", "Amazon Ads"],
    resolvedVendors: ["Adobe Audience Manager / Experience Cloud", "Akamai mPulse", "Amazon Ads"],
    sessionReplayVendors: [],
    trackerVendors: [],
    topObservedEntities: [],
    unresolvedHosts: [],
  });

  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows });
  const adobe = groupedRows.find((row) => row.canonicalEntity === "Adobe Inc.");
  const akamai = groupedRows.find((row) => row.canonicalEntity === "Akamai Technologies, Inc.");
  const amazon = groupedRows.find((row) => row.canonicalEntity === "Amazon.com, Inc.");

  assert.deepEqual(
    [adobe, akamai, amazon].map((row) => [row?.purpose, row?.macroCategory, row?.priority, row?.confidence]),
    [
      ["Advertising", "Advertising", "high", "high"],
      ["Performance monitoring", "Analytics", "contextual", "high"],
      ["Advertising", "Advertising", "high", "high"],
    ],
  );
  assert.equal(adobe?.attributionEvidence?.matchedOn, "vendor_label");
  assert.equal(akamai?.attributionEvidence?.matchedOn, "vendor_label");
  assert.equal(amazon?.attributionEvidence?.matchedOn, "vendor_label");
});

test("projects an untimed Taboola snapshot as advertising with review-only write timing", () => {
  const groupedRows = buildRuntimeInventoryGroupRows({
    cookieRows: [{
      category: "unknown",
      cookieName: "sp",
      domain: "taboola.com",
      evidenceGrade: "medium",
      firstObservedAtMs: null,
      initiatorDomain: null,
      initiatorUrl: null,
      initiatorVendor: null,
      nonEssential: true,
      party: "third_party",
      setAtMs: null,
      setMethod: "cookie_snapshot",
      timingEvidence: "initial_cookie_snapshot",
    }] as never,
    firstPartyDomain: "example.com",
    trackerRows: [],
  });
  const taboola = groupedRows.find((row) => row.type === "cookie" && row.vendor === "Taboola");

  assert.equal(taboola?.purpose, "Advertising");
  assert.equal(taboola?.observedRecordCount, 1);
  assert.equal(taboola?.macroCategory, "Advertising");
  assert.equal(taboola?.priority, "review_needed");
  assert.equal(taboola?.confidence, "high");
  assert.equal(taboola?.attributionEvidence?.matchedOn, "domain");
});

test("keeps first-party Akamai security tracker inventory contextual", () => {
  const rows = buildTrackerInventoryRows({
    domains: [],
    firstPartyDomain: "nvidia.com",
    preConsentVendors: ["Akamai Bot Manager / Edge"],
    resolvedVendors: [],
    sessionReplayVendors: [],
    trackerVendors: [
      {
        beforeConsent: true,
        confidence: 0.9,
        detectionSource: "vendor resolver",
        matchedCookieNames: ["bm_mi"],
        attributionSignatures: ["cookie_name_match"],
        observedVia: ["cookie"],
        scriptHost: "nvidia.com",
        vendorCategory: "security",
        vendorName: "Akamai Bot Manager / Edge",
      },
    ] as never,
    topObservedEntities: [],
    unresolvedHosts: [],
  });

  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows });
  const akamaiRow = groupedRows.find((row) => row.canonicalEntity === "Akamai Technologies, Inc.");

  assert.equal(akamaiRow?.purpose, "Security");
  assert.equal(akamaiRow?.macroCategory, "Essential");
  assert.equal(akamaiRow?.priority, "contextual");
  assert.equal(akamaiRow?.party, "first_party");
});

test("filters cookie names and cookie-domain tokens out of tracker display domains", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["region1.google-analytics.com", "_ga", ".seel.com", "__cf_bm"],
    firstPartyDomain: "seel.com",
    preConsentVendors: ["Google Analytics", "Cloudflare Bot Management"],
    resolvedVendors: [],
    sessionReplayVendors: [],
    trackerVendors: [
      {
        beforeConsent: true,
        confidence: 0.95,
        detectionSource: "vendor resolver",
        scriptHost: "region1.google-analytics.com",
        vendorCategory: "analytics",
        vendorName: "Google Analytics",
      },
      {
        beforeConsent: true,
        confidence: 0.93,
        detectionSource: "vendor resolver",
        matchedCookieNames: ["__cf_bm"],
        attributionSignatures: ["cookie_name_match"],
        scriptHost: "__cf_bm",
        vendorCategory: "security",
        vendorName: "Cloudflare Bot Management",
      },
      {
        beforeConsent: true,
        confidence: 0.93,
        detectionSource: "vendor resolver",
        scriptHost: ".seel.com",
        vendorCategory: "analytics",
        vendorName: "Google Analytics",
      },
      {
        beforeConsent: true,
        confidence: 0.93,
        detectionSource: "vendor resolver",
        scriptHost: "qc005",
        vendorCategory: "cmp",
        vendorName: "Quantcast Choice CMP",
      },
      {
        beforeConsent: true,
        confidence: 0.93,
        detectionSource: "vendor resolver",
        scriptHost: "permutive-consent",
        vendorCategory: "advertising",
        vendorName: "Permutive",
      },
      {
        beforeConsent: true,
        confidence: 0.93,
        detectionSource: "vendor resolver",
        scriptHost: "didomi",
        vendorCategory: "cmp",
        vendorName: "Didomi CMP",
      },
      {
        beforeConsent: true,
        confidence: 0.93,
        detectionSource: "vendor resolver",
        scriptHost: "iubenda",
        vendorCategory: "cmp",
        vendorName: "Iubenda CMP",
      },
    ] as never,
    topObservedEntities: [],
    unresolvedHosts: ["_ga_jkt0kkxlxe", "qc005", "didomi", "iubenda", "permutive-consent", ".osano-cm-window__dialog"],
  });

  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows });
  const googleAnalytics = groupedRows.find((row) => row.canonicalEntity === "Google LLC");
  const cloudflare = groupedRows.find((row) => row.canonicalEntity === "Cloudflare, Inc.");
  const quantcastChoice = groupedRows.find((row) => row.type === "tracker" && row.vendor === "Quantcast Choice CMP");
  const permutive = groupedRows.find((row) => row.type === "tracker" && row.vendor === "Permutive");
  const didomi = groupedRows.find((row) => row.type === "tracker" && row.vendor === "Didomi CMP");
  const iubenda = groupedRows.find((row) => row.type === "tracker" && row.vendor === "Iubenda CMP");

  assert.deepEqual(googleAnalytics?.domains, ["region1.google-analytics.com"]);
  assert.deepEqual(cloudflare?.domains, []);
  assert.equal(quantcastChoice, undefined);
  assert.equal(permutive, undefined);
  assert.equal(didomi, undefined);
  assert.equal(iubenda, undefined);
  assert.equal(groupedRows.some((row) => row.type === "tracker" && row.vendor === "_ga_jkt0kkxlxe"), false);
  assert.equal(isInventoryDisplayHostname("_ga"), false);
  assert.equal(isInventoryDisplayHostname(".seel.com"), false);
  assert.equal(isInventoryDisplayHostname("__cf_bm"), false);
  assert.equal(isInventoryDisplayHostname("qc005"), false);
  assert.equal(isInventoryDisplayHostname("didomi"), false);
  assert.equal(isInventoryDisplayHostname("iubenda"), false);
  assert.equal(isInventoryDisplayHostname("permutive-consent"), false);
  assert.equal(isInventoryDisplayHostname(".osano-cm-window__dialog"), false);
  assert.equal(isInventoryDisplayHostname("region1.google-analytics.com"), true);
});

test("deduplicates tracker inventory rows by vendor host and purpose", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["snap.licdn.com"],
    firstPartyDomain: "example.com",
    preConsentVendors: ["LinkedIn Insight Tag"],
    resolvedVendors: [],
    sessionReplayVendors: [],
    trackerVendors: [
      {
        beforeConsent: true,
        confidence: 0.95,
        detectionSource: "vendor resolver",
        scriptHost: "snap.licdn.com",
        vendorCategory: "advertising",
        vendorName: "LinkedIn Insight Tag",
      },
      {
        beforeConsent: true,
        confidence: 0.85,
        detectionSource: "vendor resolver",
        scriptHost: "snap.licdn.com",
        vendorCategory: "advertising",
        vendorName: "LinkedIn Insight Tag",
      },
    ] as never,
    topObservedEntities: [],
    unresolvedHosts: [],
  });

  const groupedRows = buildRuntimeInventoryGroupRows({ cookieRows: [], trackerRows: rows })
    .filter((row) => row.type === "tracker" && row.vendor === "LinkedIn");

  assert.equal(groupedRows.length, 1);
  assert.deepEqual(groupedRows[0]?.domains, ["snap.licdn.com"]);
  assert.equal(groupedRows[0]?.purpose, "Advertising");
  assert.equal(groupedRows[0]?.macroCategory, "Advertising");
});

test("deduplicates product aliases while retaining their raw domains and cookies", () => {
  const groupedRows = buildTrackerInventoryGroupRows([
    {
      attributionEvidence: {
        signatureId: "twitter_pixel_request",
        matchedOn: "request_pattern",
        matchedValue: "t.co/i/adsct"
      },
      category: "advertising",
      confidence: 0.95,
      cookieNames: ["personalization_id"],
      domains: ["t.co"],
      firstSeenMs: 210,
      label: "Twitter Pixel",
      observedVia: ["request"],
      party: "third_party",
      preConsent: true,
      requestCount: 1,
      source: "vendor resolver"
    },
    {
      attributionEvidence: {
        signatureId: "x_analytics_request",
        matchedOn: "domain",
        matchedValue: "analytics.twitter.com"
      },
      category: "advertising",
      confidence: 0.9,
      cookieNames: ["guest_id_ads"],
      domains: ["analytics.twitter.com"],
      firstSeenMs: 220,
      label: "X/Twitter",
      observedVia: ["script"],
      party: "third_party",
      preConsent: true,
      requestCount: 2,
      source: "runtime requests"
    }
  ]);

  assert.equal(groupedRows.length, 1);
  assert.equal(groupedRows[0]?.vendor, "X/Twitter");
  assert.deepEqual(groupedRows[0]?.rawProducts, ["Twitter Pixel", "X/Twitter"]);
  assert.deepEqual(groupedRows[0]?.attributionSignatures, ["twitter_pixel_request", "x_analytics_request"]);
  assert.deepEqual(groupedRows[0]?.domains, ["t.co", "analytics.twitter.com"]);
  assert.deepEqual(groupedRows[0]?.cookieNames, ["personalization_id", "guest_id_ads"]);
});

test("ungrouped inventory preserves distinct retained tracker signatures as individual rows", () => {
  const trackerRows = buildTrackerInventoryRows({
    domains: [],
    firstPartyDomain: "example.test",
    preConsentVendors: ["Example Analytics"],
    resolvedVendors: [],
    sessionReplayVendors: [],
    topObservedEntities: [],
    trackerVendors: [
      {
        beforeConsent: true,
        confidence: 0.96,
        detectionSource: "vendor resolver",
        matchedSignatureId: "example_request_signature",
        scriptHost: "analytics.vendor.test",
        vendorCategory: "analytics",
        vendorName: "Example Analytics",
      },
      {
        beforeConsent: true,
        confidence: 0.94,
        detectionSource: "vendor resolver",
        matchedSignatureId: "example_script_signature",
        scriptHost: "analytics.vendor.test",
        vendorCategory: "analytics",
        vendorName: "Example Analytics",
      },
    ] as never,
    unresolvedHosts: [],
  });
  const rows = buildRuntimeInventoryUngroupedRows({
    cookieRows: [],
    firstPartyDomain: "example.test",
    trackerRows,
  });

  assert.equal(trackerRows.length, 2);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.type === "tracker"));
  assert.deepEqual(
    rows.map((row) => row.attributionSignatures[0]).sort(),
    ["example_request_signature", "example_script_signature"],
  );
});

test("grouped tracker request counts sum disjoint domains without double-counting overlap", () => {
  const makeRow = (input: {
    domain: string;
    label: string;
    requestCount: number;
  }) => ({
    category: "infrastructure",
    confidence: 0.95,
    cookieNames: [],
    domains: [input.domain],
    firstSeenMs: 100,
    label: input.label,
    observedVia: ["request"],
    party: "third_party" as const,
    preConsent: true,
    requestCount: input.requestCount,
    source: "browser_extension_bx01",
  });
  const rows = buildTrackerInventoryGroupRows([
    makeRow({ domain: "fonts.googleapis.com", label: "Google Fonts", requestCount: 2 }),
    makeRow({ domain: "fonts.gstatic.com", label: "Google Fonts", requestCount: 1 }),
    makeRow({ domain: "fonts.googleapis.com", label: "Google Fonts", requestCount: 2 }),
    makeRow({ domain: "facebook.com", label: "Facebook Page Plugin", requestCount: 2 }),
  ]);
  const google = rows.find((row) => row.vendor === "Google Fonts");
  const facebook = rows.find((row) => row.vendor === "Facebook Page Plugin");

  assert.equal(google?.requestCount, 3);
  assert.deepEqual(google?.domains, ["fonts.googleapis.com", "fonts.gstatic.com"]);
  assert.equal(facebook?.requestCount, 2);
  assert.equal(rows.reduce((total, row) => total + (row.requestCount ?? 0), 0), 5);
});

test("row-level inventory does not merge cookie records into a tracker row and emit them twice", () => {
  const cookieNames = [
    "sbjs_migrations",
    "sbjs_current_add",
    "sbjs_first_add",
    "sbjs_current",
    "sbjs_first",
    "sbjs_udata",
    "sbjs_session",
  ];
  const rows = buildRuntimeInventoryUngroupedRows({
    cookieRows: cookieNames.map((cookieName) => ({
      category: "analytics",
      cookieName,
      domain: ".pferdeklinik-muehlen.de",
      essentiality: "non_essential",
      essentialitySource: "canonical_registry",
      evidenceGrade: "high",
      firstObservedAtMs: 5_420,
      initiatorDomain: "pferdeklinik-muehlen.de",
      initiatorVendor: "Sourcebuster.js",
      nonEssential: true,
      observedBeforeConsent: true,
      party: "first_party",
      setAtMs: null,
      setMethod: "periodic_cookie_snapshot",
      timingEvidence: "periodic_cookie_snapshot",
    })) as never,
    firstPartyDomain: "pferdeklinik-muehlen.de",
    trackerRows: [
      {
        category: "analytics",
        confidence: 0.95,
        cookieNames,
        domains: ["pferdeklinik-muehlen.de"],
        firstSeenMs: 2_360,
        label: "Sourcebuster.js",
        observedVia: ["cookie"],
        party: "first_party",
        preConsent: true,
        requestCount: null,
        source: "runtime",
      },
      {
        category: "consent_management",
        confidence: 0.95,
        cookieNames: [],
        domains: ["pferdeklinik-muehlen.de"],
        firstSeenMs: 2_350,
        label: "DSGVO All in One",
        observedVia: ["script"],
        party: "first_party",
        preConsent: true,
        requestCount: null,
        source: "runtime",
      },
    ],
  });
  const sourcebusterTracker = rows.find((row) => row.type === "tracker" && row.vendor === "Sourcebuster.js");
  const sourcebusterCookies = rows.filter((row) => row.type === "cookie" && row.vendor === "Sourcebuster.js");

  assert.equal(rows.length, 9);
  assert.equal(sourcebusterTracker?.observedRecordCount, 1);
  assert.deepEqual(sourcebusterTracker?.cookieNames, cookieNames);
  assert.equal(classifyInventoryEvidence(sourcebusterTracker!), "Review");
  assert.equal(sourcebusterCookies.length, 7);
  assert.ok(sourcebusterCookies.every((row) => row.priority === "review_needed"));
  assert.ok(sourcebusterCookies.every((row) => classifyInventoryEvidence(row) === "Non-essential"));
  assert.equal(rows.reduce((total, row) => total + row.observedRecordCount, 0), 9);
});

test("inventory marks a tracker non-essential only when concrete request evidence is retained", () => {
  const base = {
    cookieDetails: [],
    macroCategory: "Analytics" as const,
    priority: "medium" as const,
    purpose: "Analytics",
    purposes: ["Analytics"],
    requestCount: null,
    requestDetails: [],
    type: "tracker" as const,
  };

  assert.equal(classifyInventoryEvidence(base), "Review");
  assert.equal(classifyInventoryEvidence({
    ...base,
    requestDetails: [{
      cookieNamesSent: [],
      essentiality: "non_essential",
      hostname: "analytics.example.test",
      identifierParameterNames: ["visitor_id"],
      initiatorUrl: null,
      method: "POST",
      path: "/collect",
      responseCookieNamesSet: [],
      responseObserved: true,
      responseStorageAttempted: false,
      vendor: "Example Analytics",
    }],
  }), "Non-essential");
});

test("benchmark tallies use the same ungrouped non-essential rows as the inventory table", () => {
  const base = {
    attributionSignatures: [],
    canonicalEntity: null,
    confidence: "high" as const,
    cookieDetails: [],
    cookieNames: [],
    dataFlows: [],
    domains: ["example.test"],
    entityRelationship: "unknown" as const,
    firstSeenMs: 100,
    macroCategory: "Analytics" as const,
    observedRecordCount: 1,
    party: "first_party" as const,
    preConsent: true,
    priority: "medium" as const,
    purpose: "Analytics",
    purposes: ["Analytics"],
    rawProducts: [],
    regulatoryRelevance: [],
    requestCount: 1,
    setByThirdPartyScript: false,
    siteRelationship: "same_site" as const,
    vendor: "Example Analytics",
  };
  const tallies = buildNonEssentialInventoryTallies([
    { ...base, requestDetails: [], type: "tracker" },
    {
      ...base,
      cookieDetails: [{ essentiality: "non_essential" } as never],
      requestCount: null,
      type: "cookie",
    },
    { ...base, priority: "contextual", requestCount: null, type: "tracker" },
  ]);

  assert.deepEqual(tallies, { cookiesStorage: 1, requests: 1 });
  const summary = buildReportInventorySummary([
    { ...base, type: "tracker", requestCount: 8 },
    { ...base, type: "cookie", requestCount: null, observedRecordCount: 3, cookieDetails: [{ essentiality: "non_essential" } as never] },
    { ...base, type: "embed", requestCount: null, observedRecordCount: 2, priority: "contextual" },
  ]);
  assert.deepEqual(summary.map(metric => metric.value), [3, 8, 2]);
  for (const metric of summary) assert.equal(Object.values(metric.counts!).reduce((sum, count) => sum + count, 0), metric.value);
  assert.equal(summary[0]?.counts?.nonEssential, 3);
  assert.equal(buildReportInventorySummary([{ ...base, type: "tracker", requestCount: null }])[1]?.value, null);
});

test("consolidates common runtime aliases and suppresses unsupported CMP identities", () => {
  const rows = suppressUnsupportedCmpAliasRows([
    {
      category: "consent_management", confidence: 0.96, domains: ["cmp.inmobi.com"], firstSeenMs: 1039,
      label: "InMobi Choice CMP", observedVia: ["request"], party: "third_party", preConsent: true,
      requestCount: 4, source: "runtime", cookieNames: []
    },
    {
      category: "consent_management", confidence: 0.93, domains: [], firstSeenMs: null,
      label: "Quantcast Choice CMP", observedVia: ["resolver"], party: "unknown", preConsent: true,
      requestCount: null, source: "vendor resolver", cookieNames: []
    },
    {
      category: "session_replay", confidence: 0.95, domains: ["www.clarity.ms"], firstSeenMs: 1044,
      label: "Microsoft", observedVia: ["request"], party: "third_party", preConsent: true,
      requestCount: 1, source: "runtime", cookieNames: []
    },
    {
      category: "session_replay", confidence: 0.95, domains: ["i.clarity.ms"], firstSeenMs: 1050,
      label: "Microsoft Clarity", observedVia: ["request"], party: "third_party", preConsent: true,
      requestCount: 4, source: "runtime", cookieNames: []
    },
    {
      category: "infrastructure", confidence: 0.9, domains: ["cdn.jsdelivr.net"], firstSeenMs: 1018,
      label: "jsDelivr", observedVia: ["script"], party: "third_party", preConsent: true,
      requestCount: 1, source: "runtime", cookieNames: []
    },
    {
      category: "infrastructure", confidence: 0.92, domains: ["cdn.jsdelivr.net"], firstSeenMs: 1018,
      label: "jsDelivr CDN", observedVia: ["request"], party: "third_party", preConsent: true,
      requestCount: 1, source: "resolver", cookieNames: []
    },
    {
      category: "advertising", confidence: 0.95, domains: ["securepubads.g.doubleclick.net"], firstSeenMs: 1018,
      label: "Google Publisher Tag", observedVia: ["script"], party: "third_party", preConsent: true,
      requestCount: 1, source: "runtime", cookieNames: []
    },
    {
      category: "advertising", confidence: 0.96, domains: ["securepubads.g.doubleclick.net"], firstSeenMs: 2013,
      label: "Google Ads / DoubleClick", observedVia: ["request", "cookie"], party: "third_party", preConsent: true,
      requestCount: 2, source: "resolver", cookieNames: ["test_cookie"]
    }
  ]);
  assert.equal(rows.some((row) => row.label === "Quantcast Choice CMP"), false);
  const grouped = buildTrackerInventoryGroupRows(rows);
  assert.equal(grouped.filter((row) => row.vendor === "Microsoft Clarity").length, 1);
  assert.equal(grouped.filter((row) => row.vendor === "jsDelivr CDN").length, 1);
  const googleAds = grouped.filter((row) => row.vendor === "Google Ads / DoubleClick");
  assert.equal(googleAds.length, 1);
  assert.deepEqual(googleAds[0]?.rawProducts, ["Google Publisher Tag", "Google Ads / DoubleClick"]);
  assert.deepEqual(googleAds[0]?.cookieNames, ["test_cookie"]);
});

test("separates cookie names from domains and preserves canonical ownership", () => {
  const groupedRows = buildRuntimeInventoryGroupRows({
    cookieRows: [
      {
        category: "unknown", cookieName: "_sp_su", domain: ".bild.de", evidenceGrade: "medium",
        firstObservedAtMs: 80, initiatorDomain: "cdn.privacy-mgmt.com", initiatorUrl: "https://cdn.privacy-mgmt.com/wrapper.js?google_gid=123",
        initiatorVendor: "Google", nonEssential: false, party: "first_party", setAtMs: 80, setMethod: "document_cookie", timingEvidence: "initial_cookie_snapshot"
      },
      {
        category: "unknown", cookieName: "optanonconsent", domain: ".bild.de", evidenceGrade: "medium",
        firstObservedAtMs: 90, initiatorDomain: "cdn.cookielaw.org", initiatorVendor: "OneTrust",
        nonEssential: false, party: "first_party", setAtMs: 90, setMethod: "document_cookie", timingEvidence: "initial_cookie_snapshot"
      }
    ] as never,
    firstPartyDomain: "bild.de",
    trackerRows: []
  });

  const sourcepointRow = groupedRows.find((row) => row.type === "cookie" && row.vendor === "Sourcepoint");
  const oneTrustRow = groupedRows.find((row) => row.type === "cookie" && row.vendor === "OneTrust");
  assert.deepEqual(sourcepointRow?.cookieNames, ["_sp_su"]);
  assert.equal(sourcepointRow?.observedRecordCount, 1);
  assert.deepEqual(sourcepointRow?.domains, ["bild.de"]);
  assert.equal(sourcepointRow?.macroCategory, "Essential");
  assert.deepEqual(sourcepointRow?.syncedIdentifiers, ["Google"]);
  assert.deepEqual(oneTrustRow?.cookieNames, ["optanonconsent"]);
  assert.equal(oneTrustRow?.observedRecordCount, 1);
  assert.deepEqual(oneTrustRow?.domains, ["bild.de"]);
  assert.equal(oneTrustRow?.macroCategory, "Essential");
  assert.ok(groupedRows.every((row) => row.domains.every((domain) => !row.cookieNames.includes(domain))));
});

test("does not project canonically owned OpenAI hosts beside a contaminated ZoomInfo row", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["bzrcdn.openai.com", "js.zi-scripts.com", "ws.zoominfo.com"],
    firstPartyDomain: "example.test",
    preConsentVendors: ["ZoomInfo WebSights"],
    resolvedVendors: ["ZoomInfo WebSights", "OpenAI advertising measurement"],
    sessionReplayVendors: [],
    trackerVendors: [{
      beforeConsent: true,
      confidence: 0.95,
      detectionSource: "resolver",
      matchedHostnames: ["bzrcdn.openai.com", "js.zi-scripts.com", "ws.zoominfo.com"],
      scriptHost: "bzrcdn.openai.com",
      vendorCategory: "analytics",
      vendorName: "ZoomInfo WebSights"
    } as never],
    topObservedEntities: [],
    unresolvedHosts: []
  });
  const zoomInfo = rows.find((row) => row.label === "ZoomInfo");
  assert.ok(zoomInfo);
  assert.deepEqual(zoomInfo.domains.sort(), ["js.zi-scripts.com", "ws.zoominfo.com"]);
});

test("suppresses label-only ad-tech aliases attached to concrete Yandex evidence", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["yandex.ru", "mc.yandex.ru"],
    firstPartyDomain: "life.ru",
    preConsentVendors: ["Yandex Metrica", "Bombora Visitor Insights", "OpenX", "Quantcast Measure"],
    resolvedVendors: [],
    sessionReplayVendors: [],
    trackerVendors: [
      {
        beforeConsent: true,
        detectionSource: "local_v2_dag_runtime",
        matchedUrls: ["https://mc.yandex.ru/watch/34662240"],
        attributionSignatures: ["yandex_metrica_webvisor_runtime"],
        scriptHost: "mc.yandex.ru",
        vendorCategory: "analytics",
        vendorName: "Yandex Metrica",
      },
      ...["Bombora Visitor Insights", "OpenX", "Quantcast Measure"].map((vendorName) => ({
        beforeConsent: true,
        detectionSource: "local_v2_dag_runtime",
        matchedHostnames: ["yandex.ru"],
        attributionSignatures: ["canonical_product_label"],
        scriptHost: "yandex.ru",
        vendorCategory: "advertising",
        vendorName,
      })),
    ] as never,
    topObservedEntities: [],
    unresolvedHosts: [],
  });

  assert.ok(rows.some((row) => row.label === "Yandex Metrica"));
  assert.equal(rows.some((row) => /Bombora|OpenX|Quantcast/.test(row.label)), false);
});

test("preserves publisher-owned cross-site infrastructure as cross-site same-entity context", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["a.bildstatic.de"], firstPartyDomain: "bild.de", preConsentVendors: [], resolvedVendors: [], sessionReplayVendors: [],
    trackerVendors: [], topObservedEntities: [{ category: "unknown", label: "a.bildstatic.de", requestCount: 12 }], unresolvedHosts: ["a.bildstatic.de"]
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.siteRelationship, "cross_site");
  assert.equal(rows[0]?.entityRelationship, "same_entity");
});

test("attributes Amazon-owned advertising and media hosts to the amazon.de entity", () => {
  const rows = buildTrackerInventoryRows({
    domains: ["aax-eu.amazon-adsystem.com", "m.media-amazon.com"],
    firstPartyDomain: "amazon.de",
    preConsentVendors: ["Amazon Ads"],
    resolvedVendors: ["Amazon Ads", "Amazon Media CDN"],
    sessionReplayVendors: [],
    trackerVendors: [{
      beforeConsent: true,
      confidence: 0.94,
      detectionSource: "canonical_vendor_resolver",
      matchedHostnames: ["aax-eu.amazon-adsystem.com"],
      scriptHost: "aax-eu.amazon-adsystem.com",
      vendorCategory: "advertising",
      vendorName: "Amazon Ads"
    } as never],
    topObservedEntities: [{
      category: "infrastructure",
      label: "m.media-amazon.com",
      requestCount: 4
    }],
    unresolvedHosts: []
  });

  const amazonAds = rows.find((row) => row.domains.includes("aax-eu.amazon-adsystem.com"));
  assert.equal(amazonAds?.label, "Amazon");
  assert.equal(amazonAds?.party, "third_party");
  assert.equal(amazonAds?.siteRelationship, "cross_site");
  assert.equal(amazonAds?.entityRelationship, "same_entity");
  assert.equal(rows.some((row) => row.domains.includes("m.media-amazon.com")), true);
});

test("canonical report vendor projection consolidates Amazon products and owned hosts to one vendor", () => {
  const projection = buildReportSurfaceVendorProjection({
    rawThirdPartyDomains: ["aax-eu.amazon-adsystem.com"],
    resolvedVendorNames: ["Amazon Ads", "Amazon Media CDN"],
    topObservedEntities: [
      { category: "advertising", label: "Amazon Ads", requestCount: 1 },
      { category: "infrastructure", label: "m.media-amazon.com", requestCount: 4 }
    ],
    unresolvedVendorHosts: ["aax-eu.amazon-adsystem.com"],
    vendorCategoryCounts: { advertising: 1, infrastructure: 1 }
  });

  assert.deepEqual(projection.execSummary.resolvedVendorNames, ["Amazon"]);
  assert.deepEqual(projection.execSummary.topObservedEntities, [{
    category: "advertising",
    label: "Amazon",
    requestCount: 5
  }]);
  assert.deepEqual(projection.execSummary.unresolvedVendorHosts, []);
  assert.deepEqual(projection.evidenceInventory.resolvedVendorNames, ["Amazon Ads", "Amazon Media CDN"]);
});

test("preserves literal Daily raw hosts and applies multi-label PSL party classification", () => {
  const rows = buildTrackerInventoryRows({
    domains: [],
    firstPartyDomain: "www.daily.co.jp",
    preConsentVendors: [],
    resolvedVendors: [],
    sessionReplayVendors: [],
    trackerVendors: [],
    topObservedEntities: [
      { category: "unknown", label: "i.daily.jp", requestCount: 34 },
      { category: "analytics", label: "region1.analytics.google.com", requestCount: 2 }
    ],
    unresolvedHosts: []
  });
  const byLabel = new Map(rows.map((row) => [row.label, row]));

  assert.deepEqual(byLabel.get("i.daily.jp")?.domains, ["i.daily.jp"]);
  assert.equal(byLabel.get("i.daily.jp")?.party, "third_party");
  assert.deepEqual(byLabel.get("region1.analytics.google.com")?.domains, ["region1.analytics.google.com"]);
  assert.equal(byLabel.get("region1.analytics.google.com")?.party, "third_party");
});

test("deduplicates Daily vendor aliases while retaining product labels", () => {
  const grouped = buildTrackerInventoryGroupRows([
    ...["Teads", "Teads Video Advertising"].map((label) => ({
      category: "advertising", confidence: 0.98, cookieNames: [], domains: ["a.teads.tv"], firstSeenMs: 3_465,
      label, observedVia: ["request"], party: "third_party" as const, preConsent: true,
      requestCount: 1, source: "runtime", syncedIdentifiers: []
    })),
    ...["Microsoft", "Microsoft Clarity"].map((label) => ({
      category: "session_replay", confidence: 0.98, cookieNames: [], domains: ["i.clarity.ms"], firstSeenMs: 5_013,
      label, observedVia: ["request"], party: "third_party" as const, preConsent: true,
      requestCount: 1, source: "runtime", syncedIdentifiers: []
    })),
    ...["ID5", "ID5 Identity"].map((label) => ({
      category: "advertising", confidence: 0.98, cookieNames: ["id5"], domains: ["id5-sync.com"], firstSeenMs: 11_859,
      label, observedVia: ["request", "cookie"], party: "third_party" as const, preConsent: true,
      requestCount: 1, source: "runtime", syncedIdentifiers: []
    }))
  ]);

  assert.equal(grouped.length, 3);
  assert.deepEqual(grouped.find((row) => row.vendor === "Teads Video Advertising")?.rawProducts.sort(), ["Teads", "Teads Video Advertising"]);
  assert.deepEqual(grouped.find((row) => row.vendor === "Microsoft Clarity")?.rawProducts.sort(), ["Microsoft", "Microsoft Clarity"]);
  assert.deepEqual(grouped.find((row) => row.vendor === "ID5 Identity")?.rawProducts.sort(), ["ID5", "ID5 Identity"]);
});

test("corporate Cloudflare label uses the retained analytics host, never a guessed bot product", () => {
  const row = { ...serviceTracker("Cloudflare Web Analytics"), label: "Cloudflare", domains: ["static.cloudflareinsights.com"] };
  const grouped = buildTrackerInventoryGroupRows([row]);
  assert.equal(grouped[0]?.vendor, "Cloudflare Web Analytics");
  assert.equal(grouped[0]?.purpose, "Audience measurement");
  const ambiguous = buildTrackerInventoryGroupRows([{ ...row, domains: [] }]);
  assert.equal(ambiguous[0]?.vendor, "Cloudflare");
});

test("retained request totals survive missing vendor-row counts without invented classifications", () => {
  const retained = { metricBasis: "retained_unique_request_events", preConsentRequestCount: 80,
    retainedRequestEventCount: 83, totalRequestCount: 83 };
  // Vendor presence and bounded display samples are not the request-event inventory.
  const rows = [{ type: "tracker", requestCount: null }] as Parameters<typeof buildReportInventorySummary>[0];
  const metric = buildReportInventorySummary(rows, retained)[1]!;
  assert.equal(metric.value, 80);
  assert.equal(metric.counts, undefined);
  assert.equal(metric.note, undefined);
  assert.equal(buildReportInventorySummary([], retained)[1]!.value, 80);
  assert.equal(buildReportInventorySummary(rows, { ...retained, preConsentRequestCount: 0 })[1]!.value, 0);
  for (const invalid of [undefined, {}, { ...retained, metricBasis: "raw_requests" },
    { ...retained, preConsentRequestCount: -1 }, { ...retained, preConsentRequestCount: 84 },
    { ...retained, totalRequestCount: 90 }]) {
    assert.equal(buildReportInventorySummary(rows, invalid)[1]!.value, null);
  }
});
