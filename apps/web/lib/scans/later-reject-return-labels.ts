export const noOptionalRequestsBeforeNewChoice = "0 optional requests before a new choice.";

export function laterRejectChoiceLabel(value: boolean | null) {
  return value === false ? "Reject" : value === true ? "Accept" : "Unknown";
}

export const laterRejectUnavailableReasons = {
  exact_target_unavailable: "The original page could not be verified.",
  reject_not_verified: "Reject could not be verified on the initial visit.",
  saved_choice_unavailable: "The saved Reject choice was unavailable for the return visit.",
  return_timeout: "The return observation reached its time limit.",
  return_capture_incomplete: "The return evidence could not be verified.",
};

export function laterReturnUnavailableLabel(reason: keyof typeof laterRejectUnavailableReasons, afterWithdrawal: boolean) {
  return afterWithdrawal && reason === "reject_not_verified"
    ? "Withdrawal could not be verified on the initial visit."
    : laterRejectUnavailableReasons[reason];
}
