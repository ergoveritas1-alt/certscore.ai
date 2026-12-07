import { z } from "zod";

export const consentControlStatesSchema = z.object({
  accept: z.enum(["observed", "not_observed", "unconfirmed"]),
  reject: z.enum(["observed", "not_observed", "unconfirmed"]),
  options: z.enum(["observed", "not_observed", "unconfirmed"]),
});

export const siteConsentControlSchema = z.object({
  pageId: z.string(), url: z.string(), controls: consentControlStatesSchema,
});
export type SiteConsentControl = z.infer<typeof siteConsentControlSchema>;
export type ConsentControlStates = SiteConsentControl["controls"];

export const unconfirmedControls: ConsentControlStates = { accept: "unconfirmed", reject: "unconfirmed", options: "unconfirmed" };

export function reportConsentControlStates(controls?: Record<keyof ConsentControlStates, string> | null): ConsentControlStates {
  function state(key: keyof ConsentControlStates) {
    return controls?.[key] === "Observed" || controls?.[key] === "observed" ? "observed" :
      controls?.[key] === "Not observed" || controls?.[key] === "not_observed" ? "not_observed" : "unconfirmed";
  }
  return { accept: state("accept"), reject: state("reject"), options: state("options") };
}
