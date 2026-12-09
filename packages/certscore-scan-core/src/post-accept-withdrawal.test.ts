import assert from "node:assert/strict";
import test from "node:test";
import { postAcceptWithdrawalSchema } from "@certscore/contracts";
import { chromium } from "playwright";
import { observePostAcceptWithdrawal } from "./post-accept-withdrawal.js";

test("withdrawal reopens preferences, verifies Reject and observes only post-withdrawal activity", { timeout: 24_000 }, async () => {
  const browser = await chromium.launch();
  try {
    await Promise.all(["tracked", "quiet", "missing"].map(async variant => {
      const page = await browser.newPage();
      const url = "http://127.0.0.1/" + variant;
      const collector = "https://www.google-analytics.com/g/collect";
      await page.route("**/*", route => {
        if (route.request().url().startsWith(collector)) return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" } });
        if (new URL(route.request().url()).pathname === "/events.json") return route.fulfill({ json: { ok: true } });
        if (route.request().url() !== url) return route.abort();
        return route.fulfill({ contentType: "text/html", body: `
          ${variant === "missing" ? "" : '<button type="button" id="ot-sdk-btn">Cookie settings</button>'}
          <section hidden id="onetrust-pc-sdk">
            <button type="button" class="ot-pc-refuse-all-handler">Reject all</button>
          </section>
          <script>
            const read = (granted) => {
              document.cookie = "OptanonConsent=groups=C0001%3A1%2CC0002%3A" + (granted ? 1 : 0) + "; path=/";
            };
            window.OneTrust = { GetDomainData: () => ({ Groups: [
              { CustomGroupId: "C0001", Status: "always active" },
              { CustomGroupId: "C0002", Status: "active" },
            ] }) };
            read(true);
            const panel = document.getElementById("onetrust-pc-sdk");
            document.getElementById("ot-sdk-btn")?.addEventListener("click", () => panel.hidden = false);
            panel.querySelector("button").addEventListener("click", () => {
              read(false);
              panel.hidden = true;
              ${variant === "tracked" ? `setTimeout(() => { fetch("${collector}?tid=G-TEST&en=page_view"); fetch("/events.json?visit=private"); }, 375);` : ""}
            });
            fetch("${collector}?tid=G-TEST&en=page_view");
          </script>` });
      });
      await page.goto(url);
      let ready = 0;
      const receipt = postAcceptWithdrawalSchema.parse(await observePostAcceptWithdrawal(
        page, url, "onetrust", AbortSignal.timeout(15_000), () => { ready++; }));
      if (variant === "missing") {
        assert.equal(receipt.reason, "preferences_unavailable");
        assert.equal(ready, 0);
        assert.equal(receipt.savedAtMs, undefined);
      } else {
        assert.equal(receipt.status, "completed", JSON.stringify(receipt));
        assert.equal(receipt.terminalDecision, "denied");
        assert.equal(receipt.windowMs, 8_000);
        assert.equal(ready, 1);
        assert.equal(receipt.unclassifiedJsonRequests ?? 0, variant === "tracked" ? 1 : 0);
        assert.deepEqual(receipt.unclassifiedJsonResources ?? [], variant === "tracked" ? ["events.json"] : []);
        assert.deepEqual(receipt.requests.map(({ resource, httpStatus }) => ({ resource, httpStatus })),
          variant === "tracked" ? [{ resource: collector, httpStatus: 204 }] : []);
      }
      await page.close();
    }));
  } finally { await browser.close(); }
});
