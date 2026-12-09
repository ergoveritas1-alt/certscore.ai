import type { Page } from "playwright";

export async function inventoryPageLinks(page: Page, discover: boolean) {
  if (!discover) return { links: [] };
  return page.locator("a[href]").evaluateAll(nodes => {
    const links: string[] = [];
    const choiceLinks = new Set<string>();
    const policyLinks = new Set<string>();
    const navigationLinks = new Set<string>();
    const rejectControls = document.querySelectorAll(".klaro #klaro-cookie-notice button.cn-decline");
    const canCheckOtherPages = rejectControls.length === 1 &&
      rejectControls[0]!.checkVisibility({ visibilityProperty: true });
    for (const [index, node] of nodes.slice(0, 5000).entries()) {
      if (!(node instanceof HTMLAnchorElement) || node.href.length > 2000) continue;
      links.push(node.href);
      if (index >= 64 || node.hasAttribute("download") || node.closest("form") || node.href.length > 500) continue;
      const label = (node.getAttribute("aria-label") || node.textContent || "").trim().replace(/\s+/g, " ");
      const settings = /^(?:(?:manage|change|your) )?(?:cookie|privacy|consent) (?:choices|settings|preferences)$/i.test(label);
      // Navigation labels may include a section prefix. A topic list mentioning rejection is not a choice control.
      const reject = /(?:^|[·|–—]\s*)(?:reject|decline)\b/i.test(label) &&
        !/[,;]/.test(label) && (node.closest("nav,[role=navigation]") ||
          /^(?:reject|decline)(?: all| optional)?(?: cookies| tracking)?$/i.test(label));
      const policy = node.relList.contains("privacy-policy") ||
        /^(?:(?:our|site) )?privacy(?: policy| notice)?$/i.test(label);
      const navigation = canCheckOtherPages && node.closest("nav,[role=navigation],header,footer");
      if (!settings && !reject && !policy && !navigation) continue;
      if (!URL.canParse(node.href, document.baseURI)) continue;
      const url = new URL(node.href, document.baseURI);
      if (url.protocol === "https:" && url.origin === location.origin && url.pathname !== location.pathname &&
          !url.username && !url.password && !url.hash && node.checkVisibility({ visibilityProperty: true })) {
        if (settings || reject) choiceLinks.add(url.href);
        else if (policy) policyLinks.add(url.href);
        else if (navigation && !url.search) navigationLinks.add(url.href);
      }
    }
    const choices = choiceLinks.size ? choiceLinks : policyLinks;
    const target = choices.size === 1 ? choices.values().next().value
      : choices.size === 0 ? navigationLinks.values().next().value : undefined;
    return { links, ...(target ? { consentChoiceLink: target } : {}) };
  });
}
