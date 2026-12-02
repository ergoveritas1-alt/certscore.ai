import {gpcRequestFindingEvidence, gpcResponseAssessmentSchema} from "@certscore/contracts";
import {hasVerifiedCustomerGpcEvidence} from "./gpc-customer-policy";

export function deriveGpcRequestFindings(value: unknown) {
  const parsed = gpcResponseAssessmentSchema.safeParse(value);
  if (!parsed.success || parsed.data.contractVersion !== "certscore.gpc-response-assessment.v3" ||
      !hasVerifiedCustomerGpcEvidence(parsed.data)) return;
  return {assessment: parsed.data, evidence: gpcRequestFindingEvidence(parsed.data.observation)};
}
