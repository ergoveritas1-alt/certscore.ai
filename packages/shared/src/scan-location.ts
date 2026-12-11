export const SERVER_SCAN_FROM_VALUES = ["eu_de", "eu_ie", "california", "gb_london", "au_sydney", "sg_singapore"] as const;
export const SCAN_FROM_VALUES = ["default", ...SERVER_SCAN_FROM_VALUES] as const;

export type ServerScanFrom = (typeof SERVER_SCAN_FROM_VALUES)[number];
export type ScanFrom = (typeof SCAN_FROM_VALUES)[number];

export type RequestedGeoTarget = {
  countryCode: string | null;
  provider: "aws-default" | "decodo-residential" | "fixed-proxy";
  regionCode: string | null;
};

export type ScanFromDefinition = {
  description: string;
  label: string;
  requestedGeo: RequestedGeoTarget;
  value: ScanFrom;
};

export const DEFAULT_SCAN_FROM = "eu_ie" satisfies ServerScanFrom;
export const IRELAND_SCANNER_REGION = "eu-west-1" as const;

export const SCANNER_ORIGIN_LOCATIONS = {
  eu_ie: { label: "Ireland", city: "Dublin", flag: "🇮🇪", countryCode: "IE", locale: "en-IE", acceptLanguage: "en-IE,en;q=0.9", timeZone: "Europe/Dublin" },
  eu_de: { label: "Germany", city: "Frankfurt", flag: "🇩🇪", countryCode: "DE", locale: "de-DE", acceptLanguage: "de-DE,de;q=0.9,en;q=0.8", timeZone: "Europe/Berlin" },
  california: { label: "California", city: "California", flag: "california", countryCode: "US", locale: "en-US", acceptLanguage: "en-US,en;q=0.9", timeZone: "America/Los_Angeles" },
  gb_london: { label: "United Kingdom", city: "London", flag: "🇬🇧", countryCode: "GB", locale: "en-GB", acceptLanguage: "en-GB,en;q=0.9", timeZone: "Europe/London" },
  au_sydney: { label: "Australia", city: "Sydney", flag: "🇦🇺", countryCode: "AU", locale: "en-AU", acceptLanguage: "en-AU,en;q=0.9", timeZone: "Australia/Sydney" },
  sg_singapore: { label: "Singapore", city: "Singapore", flag: "🇸🇬", countryCode: "SG", locale: "en-SG", acceptLanguage: "en-SG,en;q=0.9", timeZone: "Asia/Singapore" },
} as const satisfies Record<ServerScanFrom, { label: string; city: string; flag: string; countryCode: string; locale: string; acceptLanguage: string; timeZone: string }>;

const legacyRegions = { eu_de: "eu-central-1", eu_ie: "eu-west-1", california: "us-west-1" } as const;

function defineOrigin(value: ServerScanFrom): ScanFromDefinition {
  const location = SCANNER_ORIGIN_LOCATIONS[value];
  const regionCode = value in legacyRegions ? legacyRegions[value as keyof typeof legacyRegions] : null;
  return {
    description: `Outbound scan traffic from ${location.label}`,
    label: location.label,
    requestedGeo: { countryCode: location.countryCode, provider: regionCode ? "aws-default" : "fixed-proxy", regionCode },
    value,
  };
}

export const SCAN_FROM_DEFINITIONS = {
  default: {
    description: "Legacy default CertScore.ai scan",
    label: "Default",
    requestedGeo: { countryCode: null, provider: "aws-default", regionCode: null },
    value: "default",
  },
  eu_de: defineOrigin("eu_de"),
  eu_ie: defineOrigin("eu_ie"),
  california: defineOrigin("california"),
  gb_london: defineOrigin("gb_london"),
  au_sydney: defineOrigin("au_sydney"),
  sg_singapore: defineOrigin("sg_singapore"),
} as const satisfies Record<ScanFrom, ScanFromDefinition>;

export function isServerScanFrom(value: unknown): value is ServerScanFrom {
  return typeof value === "string" && (SERVER_SCAN_FROM_VALUES as readonly string[]).includes(value);
}

export function normalizeScanFrom(value: unknown): ScanFrom {
  if (value === "eu") return "eu_de";
  if (value === "uk") return "eu_ie";
  return value === "default" || isServerScanFrom(value) ? value : DEFAULT_SCAN_FROM;
}

export function getScanFromDefinition(value: unknown): ScanFromDefinition {
  return SCAN_FROM_DEFINITIONS[normalizeScanFrom(value)];
}

export function formatScanFromLabel(value: unknown) {
  return getScanFromDefinition(value).label;
}
