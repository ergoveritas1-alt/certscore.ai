"""Compose the consent-enabled HTML used by the ErgoVeritas test crawl."""
from pathlib import Path
import re

CONSENT = Path(__file__).resolve().parents[1] / "infra/aws/ergoveritas-navigation/consent"
PAGES = (
    "index.html", "test-environment-notice/index.html", "terms/index.html",
    "privacy/index.html", "legal/index.html", ".well-known/certscore-canary/index.html",
    *(f"form-inventory-{number:02d}/index.html" for number in range(1, 6)),
    "contact/index.html",
)

def _gate_analytics(html):
    """Replace the exact legacy bootstrap in the exported Next.js payload."""
    prefix = '\\"id\\":\\"google-tag-manager\\",\\"strategy\\":\\"afterInteractive\\",\\"children\\":\\"'
    loader = re.escape(prefix) + r'[^"]*?googletagmanager\.com/gtm\.js\?id=[^"]*?GTM-KKJCG9NV[^"]*?(?=' + re.escape('\\"') + ')'
    html, count = re.subn(loader, lambda _: prefix + "void 0;", html)
    if count > 1 or "https://www.googletagmanager.com/gtm.js?id=" in html:
        raise ValueError("Unexpected analytics bootstrap")
    noscript_url = "https://www.googletagmanager.com/ns.html?id=GTM-KKJCG9NV"
    if count:
        if html.count(noscript_url) != 2:
            raise ValueError("Unexpected analytics noscript markup")
        html = html.replace(noscript_url, "about:blank")
    elif noscript_url in html:
        raise ValueError("Unbound analytics noscript markup")
    return html, bool(count) or 'data-ergo-analytics="true"' in html


def with_consent(html):
    html, analytics = _gate_analytics(html)
    snippet = (CONSENT / "banner.html").read_text().strip()
    if analytics:
        snippet = snippet.replace('src="/assets/ergo-consent/config.js"', 'data-ergo-analytics="true" src="/assets/ergo-consent/config.js"')
    pattern = r"<!-- ergoveritas-consent:start -->.*?<!-- ergoveritas-consent:end -->"
    existing = re.findall(pattern, html, flags=re.S)
    if existing:
        if len(existing) != 1:
            raise ValueError("Ambiguous consent markup")
        return re.sub(pattern, lambda _: snippet, html, flags=re.S)
    if html.count("</body>") != 1:
        raise ValueError("Expected a single HTML body")
    return html.replace("</body>", snippet + "\n</body>")
