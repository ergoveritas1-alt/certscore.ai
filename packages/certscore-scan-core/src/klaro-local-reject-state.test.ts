import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import test from "node:test";
import { projectPostRefusalEvidenceForReport } from "@certscore/contracts";
import { chromium } from "playwright";
import { buildCanonicalPostRefusalActionRecipes } from "./post-refusal-cmp-recipes.js";
import { runPostRefusalObserver } from "./post-refusal-observer.js";

const vendor = new URL("../../../apps/web/public/vendor/klaro/0.7.22/", import.meta.url);
const cases = [
  { name: "direct configuration", key: "certscore:cookie-preferences:v1", mode: "normal", confirmed: true },
  { name: "another site's configured key", key: "another-cmp-choice", mode: "normal", confirmed: true },
  { name: "unchanged refusal", key: "another-cmp-choice", mode: "prior", confirmed: false },
  { name: "existing refusal rewritten by the manager", key: "another-cmp-choice", mode: "prior_reencoded", confirmed: false },
  { name: "existing refusal outside the canonical decoder", key: "another-cmp-choice", mode: "prior_unsupported", confirmed: false },
  { name: "repair in the trusted click handler", key: "another-cmp-choice", mode: "repair", confirmed: false },
  { name: "mixed decision", key: "another-cmp-choice", mode: "mixed", confirmed: false },
  { name: "missing service", key: "another-cmp-choice", mode: "incomplete", confirmed: false },
  { name: "manager store replaced during the click", key: "another-cmp-choice", mode: "changed_store", confirmed: false },
  { name: "renderer ownership unavailable", key: "another-cmp-choice", mode: "unbound", confirmed: false },
  { name: "standard cookie", key: "klaro", mode: "cookie", confirmed: true },
] as const;

test("the existing Reject lane confirms a fresh native Klaro save with complete ownership and service evidence", { timeout: 35_000 }, async () => {
  const script = readFileSync(new URL("klaro-no-css.js", vendor));
  const css = readFileSync(new URL("klaro.min.css", vendor));
  const server = createServer((request, response) => {
    if (request.url === "/klaro.js") return response.writeHead(200, { "content-type": "application/javascript" }).end(script);
    if (request.url === "/klaro.css") return response.writeHead(200, { "content-type": "text/css" }).end(css);
    const entry = request.url?.match(/^\/fixture-(\d+)$/);
    const fixture = entry && cases[Number(entry[1])];
    if (!fixture) return response.writeHead(404).end();
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html>
      <body><div id="klaro-fixture"></div><link rel="stylesheet" href="/klaro.css">
      <script src="/klaro.js" data-no-auto-load="true"></script><script>
      const {key, mode}= ${JSON.stringify(fixture)};
      const config={elementID:"klaro-fixture",storageMethod:mode==="cookie"?"cookie":"localStorage",
        storageName:key,acceptAll:true,translations:{en:{decline:"Reject all",consentNotice:{title:"Cookie consent",description:"Choose optional cookies."}}},
        services:[{name:"essential",required:true,purposes:["analytics"]},{name:"metrics",purposes:["analytics"]},{name:"ads",purposes:["advertising"]}]};
      if(mode==="cookie")window.klaroConfig=config;
      const manager=klaro.getManager(config);
      klaro.render(config);
      const root=document.getElementById("klaro-fixture");
      const button=root.querySelector("button.cn-decline");
      const denial={essential:true,metrics:false,ads:false};
      const receipt=encodeURIComponent(JSON.stringify(denial));
      if(mode==="prior")localStorage.setItem(key,receipt);
      if(mode==="prior_reencoded")localStorage.setItem(key,JSON.stringify({ads:false,metrics:false,essential:true}));
      if(mode==="prior_unsupported")localStorage.setItem(key,'{"ads" : false, "metrics": false, "essential": true}');
      if(mode==="unbound"){
        const tree=root.__k;
        Object.defineProperty(root,"__k",{configurable:true,get(){return tree}});
      }
      if(mode==="changed_store") {
        document.addEventListener("click", event=>{
          if(event.isTrusted && event.composedPath().includes(button)) {
            manager.store={set:value=>localStorage.setItem(key,value),get:()=>localStorage.getItem(key)};
          }
        },true);
      }
      if(["prior","repair","mixed","incomplete"].includes(mode)){
        document.addEventListener("click", event=>{
          if(!event.isTrusted || !event.composedPath().includes(button))return;
          event.stopImmediatePropagation();
          if(mode==="repair")localStorage.setItem(key,receipt);
          if(mode==="mixed"||mode==="incomplete"){
            manager.consents=mode==="mixed"?{...denial,ads:true}:{essential:true,metrics:false};
            manager.saveConsents("decline");
          }
          root.hidden=true;
        },true);
      }
      </script></body>`);
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    const browser = await chromium.launch();
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async options => {
      const context = await newContext({ ...options, serviceWorkers: "block" });
      await context.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      return context;
    };
    try {
      const recipes = buildCanonicalPostRefusalActionRecipes();
      for (const [index, fixture] of cases.entries()) {
        const packet = await runPostRefusalObserver({ browser, scanId: `klaro-fixture-${index}`, url: `${origin}/fixture-${index}`,
          recipe: recipes[0]!, recipeCandidates: recipes, recipeSetId: "klaro-local-storage-fixture",
          allowCanonicalRejectDiscovery: true, productionProjectable: true,
          interactionAuthorization: { kind: "loopback", authorizationId: "loopback_local_lab" },
          actionSearchTimeoutMs: 1_000, resultBudgetMs: 6_000, confirmationTimeoutMs: 350, observationWindowMs: 500 });
        const projection = projectPostRefusalEvidenceForReport({ packet,
          packetSha256: createHash("sha256").update(JSON.stringify(packet)).digest("hex") });
        assert.equal(projection.execution?.clickCompleted, true, fixture.name);
        assert.equal(projection.execution?.observationCompleted, true, fixture.name);
        assert.equal(projection.execution?.consentConfirmed, fixture.confirmed, fixture.name);
        if (fixture.confirmed) assert.equal(projection.decisionEvidence?.timestampBasis, "instrumented_state_write", fixture.name);
      }
    } finally { await browser.close(); }
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
