import { findEmbeddedCookieDisclosure } from "@certscore/contracts";

export function isCookiePolicyDestination(url: string): boolean {
  try {
    return /(?:^|\/)(?:cookies?|cookies?[-_]polic(?:y|ies)|cookies?[-_]notice)(?:[-_]\d{4})?(?:\.pdf)?\/?$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

export function isCookiePolicyAccessShell(url: string, title = ""): boolean {
  return /(?:^|\/)(?:login|log-in|signin|sign-in|authenticate|authorize)(?:[/?#]|$)/i.test(url.split("?")[0] ?? "") ||
    /^(?:sign in|log in|login|access denied|just a moment)(?:\s*[|:–—-]|$)/i.test(title.trim());
}

export function hasSubstantiveCookiePolicyText(text: string): boolean {
  if (findEmbeddedCookieDisclosure(text)) return true;
  // Definitions and category headings often appear in a third-person policy.
  // Require a description of cookie use or behavior, in addition to a category name.
  const englishCategoryUse = /\b(?:session|persistent|(?:first|third)[- ]party|(?:strictly )?necessary|essential|functional|performance|analytics|advertising|targeting) cookies?\b[^.!?]{0,110}\b(?:expire|are stored|are placed|are set|are used to|allow us|help us|help provide|recogniz[ez]|remember|preferences)\b/i;
  const frenchCategoryUse = /\b(?:utilisation|fonctionnement|dépôt) (?:des|de) cookies\b[^.!?]{0,130}\b(?:mesure d['’]audience|publicit(?:aires?|é)|personnalisation)(?!\p{L})/iu;
  return englishCategoryUse.test(text) || frenchCategoryUse.test(text);
}
