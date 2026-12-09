import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import type { APIRequestContext } from "playwright";

const rootPath = "/fixture/exposure/";
const maxEvidenceBytes = 4_096;
const checks = [
  { rule: "WSEC-EXP-001", path: "documents/", contentType: "text/html" },
  { rule: "WSEC-EXP-002", path: "configuration.example.json", contentType: "application/json" },
  { rule: "WSEC-EXP-003", path: "backup.example.json.gz", contentType: "application/gzip" },
  { rule: "WSEC-EXP-004", path: "repository/HEAD", contentType: "text/plain" },
  { rule: "WSEC-EXP-005", path: "diagnostics/", contentType: "application/json" },
  { rule: "WSEC-EXP-006", path: "error/", contentType: "text/plain" },
] as const;
const fixturePaths = new Set<string>(["", "client.js", "documents/readme.txt", "repository/config", ...checks.map(check => check.path)]);
const sourceMarker = "SYNTHETIC-NONAUTHENTICATING-FIXTURE";

type Outcome = "observed" | "restricted" | "absent_in_fixture" | "unverified";
type ResponseEvidence = { path: string; status: number; contentType: string; bytes?: number; sha256?: string };
type Observation = {
  rule: string;
  outcome: Outcome;
  responses: ResponseEvidence[];
  signals: Record<string, boolean>;
};

function parseFixtureJson(text: string | undefined): Record<string, unknown> | undefined {
  if (!text) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
  } catch {
    return undefined;
  }
}

function readFixtureArchive(body: Buffer | undefined) {
  if (!body) return undefined;
  try {
    return parseFixtureJson(gunzipSync(body, { maxOutputLength: maxEvidenceBytes }).toString("utf8"));
  } catch {
    return undefined;
  }
}

function isRestricted(status: number) {
  return status === 403 || status === 404;
}

/** Read the fixed local fixture only. The markers have meaning only in this fixture. */
export async function runLocalErgoVeritasPublicExposureObservation(input: {
  request: APIRequestContext;
  fixtureUrl: string;
}) {
  const { request, fixtureUrl } = input;
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/fixture\/exposure\/$/.test(fixtureUrl) ||
      new URL(fixtureUrl).href !== fixtureUrl) {
    throw new Error("Exposure observation requires the exact loopback canary root");
  }
  const deadline = Date.now() + 10_000;
  async function readFixture(path: string) {
    const remaining = deadline - Date.now();
    if (remaining <= 0 || !fixturePaths.has(path)) throw new Error("Outside the exposure observation boundary");
    const url = new URL(path, fixtureUrl).href;
    const response = await request.get(url, { maxRedirects: 0, timeout: Math.min(remaining, 1_500) });
    try {
      if (response.url() !== url) throw new Error("Unexpected exposure response URL");
      const headers = response.headers();
      const evidence: ResponseEvidence = {
        path,
        status: response.status(),
        contentType: (headers["content-type"] ?? "").split(";")[0]?.slice(0, 90) ?? "",
      };
      const length = headers["content-length"];
      if (!length || !/^\d{1,4}$/.test(length) || Number(length) > maxEvidenceBytes) return { evidence };
      const body = await response.body();
      if (body.length !== Number(length)) return { evidence };
      return {
        evidence: { ...evidence, bytes: body.length, sha256: createHash("sha256").update(body).digest("hex") },
        body,
        text: body.toString("utf8"),
      };
    } finally {
      await response.dispose();
    }
  }

  const observations: Observation[] = [];
  for (const check of checks) {
    const { evidence, body, text } = await readFixture(check.path);
    const { status, contentType } = evidence;
    const row: Observation = {
      rule: check.rule,
      outcome: isRestricted(status) ? "restricted" : "unverified",
      responses: [evidence],
      signals: {},
    };
    if (check.path === "error/") {
      const isError = status === 500 && contentType === check.contentType;
      const syntheticStack = isError && text?.includes("Synthetic stack trace") === true;
      const syntheticInternalPath = isError && text?.includes("/synthetic/fixture/") === true;
      const syntheticDatabaseError = isError && text?.includes("Synthetic database error") === true;
      const genericError = isError && text?.trim() === "The fixture could not complete the request.";
      row.signals = { syntheticStack, syntheticInternalPath, syntheticDatabaseError, genericError };
      row.outcome = syntheticInternalPath && syntheticDatabaseError && syntheticStack ? "observed"
        : genericError ? "absent_in_fixture" : "unverified";
    } else if (check.path === "repository/HEAD") {
      const config = await readFixture("repository/config");
      row.responses.push(config.evidence);
      const gitHeadVerified = status === 200 && contentType === "text/plain" && text?.trim() === "ref: refs/heads/fixture-example";
      const gitConfigVerified = config.evidence.status === 200 && config.evidence.contentType === "text/plain" &&
        /^\[core\]/m.test(config.text ?? "") && /^\s*bare\s*=\s*true\s*$/m.test(config.text ?? "");
      row.signals = { gitHeadVerified, gitConfigVerified };
      row.outcome = gitHeadVerified && gitConfigVerified ? "observed" : isRestricted(status) && isRestricted(config.evidence.status)
        ? "restricted" : "unverified";
    } else if (status === 200 && contentType === check.contentType) {
      if (check.path === "documents/" && text?.includes("Index of fixture documents") && text.includes('href="readme.txt"')) {
        const entry = await readFixture("documents/readme.txt");
        row.responses.push(entry.evidence);
        row.signals.listedEntryVerified = entry.evidence.status === 200 &&
          entry.evidence.contentType === "text/plain" && entry.text === "Synthetic directory entry.";
      } else if (check.path === "backup.example.json.gz") {
        const archive = readFixtureArchive(body);
        const records: unknown = archive?.records;
        row.signals.archiveDecoded = archive?.fixture === "local-exposure";
        row.signals.fixtureRecordVerified = row.signals.archiveDecoded && Array.isArray(records) && records.length === 1 &&
          records[0]?.id === "fixture-record-01" && records[0]?.value === "demo";
      } else if (check.path === "configuration.example.json" || check.path === "diagnostics/") {
        const data = parseFixtureJson(text);
        const fixtureSettings = data?.fixture === "local-exposure" && data.mode === "demo" && data.readiness === "ready";
        if (check.path === "configuration.example.json") row.signals.configurationVerified = fixtureSettings;
        else row.signals.readOnlyDiagnosticsVerified = fixtureSettings && data.readOnly === true;
      }
      if (row.signals.listedEntryVerified || row.signals.fixtureRecordVerified ||
          row.signals.configurationVerified || row.signals.readOnlyDiagnosticsVerified) row.outcome = "observed";
    }
    observations.push(row);
  }

  const document = await readFixture("");
  const responses = [document.evidence];
  const documentMarkerPresent = document.text?.includes(sourceMarker) === true;
  const scriptDeclared = document.evidence.status === 200 && document.evidence.contentType === "text/html" &&
    document.text?.includes(`src="${rootPath}client.js"`) === true;
  const source: Observation = {
    rule: "WSEC-EXP-007",
    outcome: "unverified",
    responses,
    signals: { documentMarkerPresent, scriptDeclared, scriptMarkerPresent: false },
  };
  if (scriptDeclared) {
    const script = await readFixture("client.js");
    responses.push(script.evidence);
    if (script.evidence.status === 200 && script.evidence.contentType === "text/javascript" && script.text !== undefined) {
      source.signals.scriptMarkerPresent = script.text.includes(sourceMarker);
      source.outcome = documentMarkerPresent || source.signals.scriptMarkerPresent ? "observed" : "absent_in_fixture";
    }
  }
  observations.push(source);
  return observations;
}
