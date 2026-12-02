import { z } from "zod";

export const CALIFORNIA_POLICY_DATE_VERSION = "california.policy-revision-date.v1" as const;
export const CALIFORNIA_POLICY_DATE_FINDING = "california_policy_revision_date_review" as const;
export const CALIFORNIA_POLICY_DATE_SCORE_VERSION = "california-regulatory-posture.v31-policy-date" as const;

const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const monthNames = ["sept", ...months.map(name => name.slice(0, 3) + "(?:" + name.slice(3) + ")?")].join("|");
const day = "(\\d{1,2})(?:st|nd|rd|th)?";
const monthFirst = new RegExp("^(" + monthNames + ")\\.?\\s+" + day + ",?\\s+(\\d{4})\\b", "i");
const dayFirst = new RegExp("^" + day + "\\s+(" + monthNames + ")\\.?\\s+(\\d{4})\\b", "i");

function readDay(value: string) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})\b/.exec(value);
  const us = monthFirst.exec(value);
  const international = dayFirst.exec(value);
  const numeric = /^(\d{1,2})([./-])(\d{1,2})\2(\d{4})\b/.exec(value);
  let year: number;
  let month: number;
  let date: number;
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    date = Number(iso[3]);
  } else if (us || international) {
    const match = (us ?? international)!;
    year = Number(match[3]);
    const name = match[us ? 1 : 2]!.toLowerCase();
    month = months.findIndex(full => full.startsWith(name)) + 1;
    date = Number(match[us ? 2 : 1]);
  } else if (numeric) {
    const a = Number(numeric[1]), b = Number(numeric[3]);
    if (a !== b && a <= 12 && b <= 12) return null;
    year = Number(numeric[4]);
    month = a > 12 ? b : a;
    date = a > 12 ? a : b;
  } else return null;
  const calendar = new Date(Date.UTC(year, month - 1, date));
  return calendar.getUTCFullYear() === year && calendar.getUTCMonth() + 1 === month && calendar.getUTCDate() === date
    ? calendar.toISOString().slice(0, 10) : null;
}

const revisionLabel = /\b(?:last\s+(?:updated|revised|modified|amended)|date of (?:last )?(?:update|revision)|revision date|updated|revised)\b/gi;
const separator = /^\s*(?:on\b\s*)?[:–—-]?\s*/i;
function isPolicyDateLabel(prefix: string) {
  const context = prefix.trimEnd();
  const otherSubject = /\b(?:cookie (?:policy|notice)|terms(?: of (?:service|use))?|account|records?|article|profile|settings|subscription|billing|processors?)\s*(?:(?:was|were|is|are)\s*)?[.:(|–—-]*$/i;
  if (otherSubject.test(context)) return false;
  return !context || /[.!?]$/.test(context) || /\n\s*$/.test(prefix) ||
    /\b(?:(?:this|our|the) (?:policy|notice|statement)|privacy (?:policy|notice|statement))\s*(?:(?:was|is)\s*)?[.:|(–—-]*$/i.test(context);
}

const validDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => readDay(value) === value);
const datedResult = { revisionDate: validDay, label: z.string().max(50).regex(new RegExp("^" + revisionLabel.source + "$", "i")) };
const resultSchema = z.discriminatedUnion("status", [
  z.object({status:z.literal("current"), ...datedResult}).strict(),
  z.object({status:z.literal("older_than_12_months"), ...datedResult}).strict(),
  z.object({status:z.literal("missing")}).strict(),
  z.object({status:z.literal("undetermined")}).strict(),
]);
export const californiaPolicyDateAssessmentSchema = z.object({
  version: z.literal(CALIFORNIA_POLICY_DATE_VERSION),
  document: z.object({evidenceRef:z.string().startsWith("policy-text:").max(240), url:z.string().url().max(800), sha256:z.string().regex(/^[0-9a-f]{64}$/)}).strict().optional(),
  result: resultSchema,
}).strict().refine(row => row.result.status === "undetermined" || Boolean(row.document));
export type CaliforniaPolicyDateAssessment = z.infer<typeof californiaPolicyDateAssessmentSchema>;

export function classifyRevisionDay(revision: string, scanTime: string) {
  if (readDay(revision) !== revision) return "undetermined";
  const scan = new Date(scanTime);
  if (!Number.isFinite(scan.getTime()) || revision > scan.toISOString().slice(0, 10)) return "undetermined";
  const [year, month, day] = revision.split("-").map(Number) as [number, number, number];
  const anniversary = new Date(Date.UTC(year + 1, month - 1, Math.min(day, new Date(Date.UTC(year + 1, month, 0)).getUTCDate())));
  return scan.toISOString().slice(0, 10) > anniversary.toISOString().slice(0, 10) ? "older_than_12_months" : "current";
}

/** Input is complete, original, verified English text of the selected privacy policy. */
export function inspectCaliforniaPolicyDate(text: string, scanTime: string): z.infer<typeof resultSchema> {
  const dates = new Map<string, string>();
  let ambiguous = false;
  for (const match of text.matchAll(revisionLabel)) {
    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 75).replace(separator, "");
    if (!/^\d|^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(after) && !monthFirst.test(after)) {
      if (/^(?:last|date|revision)/i.test(match[0])) ambiguous = true;
      continue;
    }
    const date = readDay(after);
    const before = text.slice(Math.max(0, match.index - 100), match.index);
    // A dated change to an account, linked document or other subject cannot date the policy.
    if (!date || !isPolicyDateLabel(before)) ambiguous = true;
    else dates.set(date, match[0]);
  }
  if (ambiguous || dates.size > 1) return {status:"undetermined"};
  const entry = dates.entries().next().value;
  if (entry) {
    const [revisionDate, label] = entry;
    const status = classifyRevisionDay(revisionDate, scanTime);
    return status === "undetermined" ? {status} : {status, revisionDate, label};
  }
  // An effective date, an unsupported format, or an unlabeled calendar date
  // leaves the revision uncertain. A copyright year alone does not do so.
  const possibleDate = /\b(?:effective|as of|version date|published|amended)\s*(?:(?:date|on|from)\s*)?[:–—-]?\s*(?:\d|[a-z]+\s+\d)|\b\d{1,4}[./-]\d{1,2}[./-]\d{1,4}\b|\b(?:jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\s+\d/i;
  return {status:possibleDate.test(text) ? "undetermined" : "missing"};
}

export function policyDateSummary(result: z.infer<typeof resultSchema>) {
  switch (result.status) {
    case "current": return `The policy displays a revision date of ${result.revisionDate}, within 12 months of the scan.`;
    case "older_than_12_months": return `The policy displays a revision date of ${result.revisionDate}, more than 12 months before the scan.`;
    case "missing": return "The complete privacy policy reviewed did not display a recognizable last-updated date.";
    case "undetermined": return "The policy revision date could not be determined from the available evidence.";
  }
}
