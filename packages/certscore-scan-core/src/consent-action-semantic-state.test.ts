import assert from "node:assert/strict";
import test from "node:test";
import { matchingStateWriteTime, verifiedCanonicalStateWrite, type ActionStateWrite } from "./consent-action-semantic-state.js";
import type { BrowserContext, Page } from "playwright";

test("repeated receipt writes share current readback without weakening freshness or identity checks", async () => {
  let cookieReads = 0;
  const writes: ActionStateWrite[] = Array.from({length: 12}, (_, index) => ({storageType: "cookie", name: "consent", value: "denied", observedAtEpochMs: 20 + index, sequence: 1 + index}));
  const context = {cookies: async () => {cookieReads++; return [{name: "consent", value: "denied"}];}} as unknown as BrowserContext;
  const scope = {url: () => "https://example.test/", evaluate: async () => writes} as unknown as Page;
  const state = await verifiedCanonicalStateWrite({context, scope, actionAt: 20, registeredKeys: ["consent"]});
  assert.equal(state?.decision, "denied");
  assert.equal(state?.observedAtEpochMs, 31);
  assert.equal(cookieReads, 1);
  assert.equal(await verifiedCanonicalStateWrite({context, scope, actionAt: 100, registeredKeys: ["consent"]}), undefined);
  const ambiguous = {cookies: async () => [{name: "consent", value: "denied"}, {name: "consent", value: "denied"}]} as unknown as BrowserContext;
  assert.equal(await verifiedCanonicalStateWrite({context: ambiguous, scope, actionAt: 20, registeredKeys: ["consent"]}), undefined);
});

test("AbeBooks confirmation binds the two observed choices to a fresh, exact cookie write", async () => {
  const document = "https://www.abebooks.co.uk/";
  const valueFor = (choice: string) => encodeURIComponent(JSON.stringify(choice));
  const fixture = (value: string) => {
    const cookie = {name: "abeconsent", domain: ".abebooks.co.uk", path: "/", secure: true, httpOnly: false, value};
    const write: ActionStateWrite = {name: cookie.name, documentUrl: document, storageType: "cookie", value,
      cookieAssignment: `abeconsent=${value}; Domain=.abebooks.co.uk; Path=/; Secure`, observedAtEpochMs: 21, sequence: 2};
    const writes = [write];
    const cookies = [cookie];
    const scope = {url: () => document, mainFrame: () => ({}), evaluate: async () => writes};
    return {cookie, cookies, write, writes, scope, read: () => verifiedCanonicalStateWrite({
      context: {cookies: async () => cookies} as unknown as BrowserContext,
      scope: scope as unknown as Page, actionAt: 20, afterSequence: 1,
    })};
  };
  for (const [value, expected] of [["1:1,2:1,3:1,4:1", "granted"], ["1:1,2:0,3:0,4:0", "denied"]]) {
    const state = await fixture(valueFor(value!)).read();
    assert.equal(state?.decision, expected);
    assert.equal(state?.observedAtEpochMs, 21);
  }
  for (const value of ["1:1,2:1,3:0,4:0", "1:0,2:0,3:0,4:0", "1:1,2:0,2:0,4:0", "1:1,2:0,3:0", "1:1,2:0,3:0,4:0,5:0"]) {
    assert.equal(await fixture(valueFor(value)).read(), undefined, value);
  }
  const denied = valueFor("1:1,2:0,3:0,4:0");
  for (const [name, mutate] of Object.entries({
    otherSite: f => { f.scope.url = () => "https://example.test/"; },
    differentPath: f => { f.scope.url = () => document + "cookie-preferences/"; },
    differentDocument: f => { f.write.documentUrl = "https://example.test/"; },
    preClickWrite: f => { f.write.observedAtEpochMs = 19; },
    staleSequence: f => { f.write.sequence = 1; },
    wrongStorage: f => { f.write.storageType = "local_storage"; },
    wrongCookieScope: f => { f.cookie.path = "/other"; },
    wrongAssignmentPath: f => { f.write.cookieAssignment = f.write.cookieAssignment!.replace("Path=/;", "Path=/other;"); },
    mismatchedValue: f => { f.cookie.value = valueFor("1:1,2:1,3:1,4:1"); },
    duplicate: f => { f.cookies.push({...f.cookie}); },
    laterInvalidWrite: f => { f.writes.push({...f.write, value: "unknown", sequence: 3}); },
  } satisfies Record<string, (f: ReturnType<typeof fixture>) => void>)) {
    const f = fixture(denied);
    mutate(f);
    assert.equal(await f.read(), undefined, name);
  }
});

test("a registration anchor binds the exact value, storage type, and fresh write", () => {
  const writes: ActionStateWrite[] = [
    { storageType: "cookie", name: "consent", value: "denied", observedAtEpochMs: 9, sequence: 1 },
    { storageType: "local_storage", name: "consent", value: "denied", observedAtEpochMs: 11, sequence: 2 },
    { storageType: "cookie", name: "consent", value: "granted", observedAtEpochMs: 12, sequence: 3 },
    { storageType: "cookie", name: "consent", value: "denied", observedAtEpochMs: 14, sequence: 4 },
  ];
  assert.equal(matchingStateWriteTime(writes, "consent", "denied", 10, "cookie"), 14);
  assert.equal(matchingStateWriteTime(writes, "consent", "denied", 10, "local_storage"), 11);
  assert.equal(matchingStateWriteTime(writes, "consent", "denied", 15, "cookie"), undefined);
  assert.equal(matchingStateWriteTime(writes, "consent", "granted", 10, "cookie"), 12);
});

test("Klaro confirmation requires a fresh write for the exact configured cookie scope and value", async () => {
  const documentUrl = "https://example.test/shop/product";
  const cookieName = "shop_preferences";
  const cookiePath = "/shop/";
  const timeOrigin = 10;
  const configuration = {cookieName, cookiePath, timeOrigin, services: [{name: "optional", required: false}]};
  const value = encodeURIComponent(JSON.stringify({optional: true}));
  const write: ActionStateWrite = {
    name: cookieName, documentUrl, storageType: "cookie", value, observedAtEpochMs: 21, sequence: 2,
  };
  const cookie = {name: cookieName, value, domain: "example.test", path: cookiePath, httpOnly: false};
  const read = (cookieAssignment: string | undefined, currentTimeOrigin = timeOrigin) => verifiedCanonicalStateWrite({
    actionAt: 20,
    context: {cookies: async () => [cookie]} as unknown as BrowserContext,
    scope: {url: () => documentUrl, evaluate: async (source: unknown) => typeof source === "string"
      ? {...configuration, timeOrigin: currentTimeOrigin} : [{...write, cookieAssignment}]} as unknown as Page,
    klaroBaseline: {...configuration, documentUrl},
  });

  const assignment = `${cookieName}=${value}; Path=${cookiePath}; Secure`;
  assert.equal((await read(assignment))?.decision, "granted");
  assert.equal(await read(undefined), undefined);
  assert.equal(await read(assignment.replace(cookiePath, "/")), undefined);
  assert.equal(await read(assignment.replace(value, "%7B%22optional%22%3Afalse%7D")), undefined);
  assert.equal(await read(assignment, timeOrigin + 1), undefined);
});
