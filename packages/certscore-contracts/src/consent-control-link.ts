import { z } from "zod";

/**
 * Bounded destination classification for a consent-control link. The URL
 * itself is deliberately not retained in this contract.
 */
export const consentControlLinkDestinationSchema = z.enum([
  "same_document",
  "same_origin_cookie_preferences",
  "other_document",
  "unverified",
]);

export type ConsentControlLinkDestination = z.infer<typeof consentControlLinkDestinationSchema>;

// Dedicated routes, with optional locale and privacy/legal sections. Match
// the entire path so help articles and policy pages get no destination credit.
const COOKIE_PREFERENCES_PATH =
  /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:(?:privacy|legal)\/)?(?:cookies?[-_](?:preferences|settings)|cookies\/(?:preferences|settings))\/?$/i;

/**
 * Classify an observed destination from URL evidence alone. Callers reading
 * the DOM supply the browser-resolved href so document base URLs are honored.
 */
export function classifyConsentControlLinkDestination(
  href: string | null | undefined,
  documentUrl: string | null | undefined,
): ConsentControlLinkDestination {
  const rawHref = href?.trim();
  const rawDocumentUrl = documentUrl?.trim();
  if (!rawHref || !rawDocumentUrl) return "unverified";

  try {
    const document = new URL(rawDocumentUrl);
    const target = new URL(rawHref, document);
    if (
      (document.protocol !== "http:" && document.protocol !== "https:") ||
      (target.protocol !== "http:" && target.protocol !== "https:")
    ) {
      return "unverified";
    }

    // A fragment must preserve the current origin, path and query.
    if (
      target.origin === document.origin &&
      target.pathname === document.pathname &&
      target.search === document.search &&
      (Boolean(target.hash) || rawHref.endsWith("#"))
    ) {
      return "same_document";
    }
    if (
      target.origin === document.origin &&
      !document.username && !document.password &&
      target.href === target.origin + target.pathname &&
      target.pathname !== document.pathname &&
      COOKIE_PREFERENCES_PATH.test(target.pathname)
    ) {
      return "same_origin_cookie_preferences";
    }
    return "other_document";
  } catch {
    return "unverified";
  }
}
