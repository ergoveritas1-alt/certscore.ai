import type { Cookie, Frame, Locator, Page } from "playwright";
import { randomUUID } from "node:crypto";
import { armKlaroLocalRejectSave } from "./klaro-local-reject-state.js";

export type KlaroConfiguration = { services: { name: string; required: boolean }[]; timeOrigin: number };
export type KlaroCookieConfiguration = KlaroConfiguration & { cookieName?: string; cookiePath?: string };
export type KlaroStorageConfiguration = KlaroConfiguration & { storageKey: string };
export type KlaroBaseline = (KlaroCookieConfiguration | KlaroStorageConfiguration) & {
  documentUrl: string; priorValue?: string; localStorage?: { nonce: string; key: string };
};

/**
 * Read the mounted Klaro view's Preact props. Programmatic integrations can
 * pass configuration to render() without publishing window.klaroConfig.
 * Use own data only and fail closed on unsupported view shapes.
 */
export function readRenderedKlaroStorage(control?: Element | void) {
  const own = (value: unknown, key: string | number): unknown => {
    if (!value || typeof value !== "object") return undefined;
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field && "value" in field ? field.value : undefined;
  };
  if (window.top !== window || !own(window, "klaro")) return undefined;
  const roots = document.getElementsByClassName("klaro");
  if (roots.length !== 1 || (control && !roots[0]!.contains(control))) return undefined;
  const host = roots[0]!.parentElement;
  const children = own(own(host, "__k"), "__k");
  if (!host?.id || !Array.isArray(children) || children.length !== 1) return undefined;
  const props = own(own(children, 0), "props");
  const manager = own(props, "manager");
  const config = own(manager, "config");
  const renderedConfig = own(props, "config");
  const storageKey = own(config, "storageName") ?? own(config, "cookieName") ?? "klaro";
  const effectiveKey = own(renderedConfig, "storageName") ?? own(renderedConfig, "cookieName") ?? "klaro";
  const services = own(config, "services");
  if (own(config, "storageMethod") !== "localStorage" || own(renderedConfig, "storageMethod") !== "localStorage" ||
      own(renderedConfig, "elementID") !== host.id || storageKey !== effectiveKey ||
      typeof storageKey !== "string" || !/^[a-zA-Z0-9_:-]{1,80}$/.test(storageKey) ||
      own(own(manager, "store"), "handle") !== window.localStorage ||
      own(own(manager, "store"), "key") !== storageKey || own(renderedConfig, "services") !== services ||
      own(config, "required") === true || !Array.isArray(services) || !services.length || services.length > 16) return undefined;
  const rows: KlaroConfiguration["services"] = [];
  for (let index = 0; index < services.length; index++) {
    const service = own(services, index);
    const name = own(service, "name");
    const required = own(service, "required");
    if (typeof name !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(name) ||
        (required !== undefined && typeof required !== "boolean")) return undefined;
    rows.push({ name, required: required === true });
  }
  if (new Set(rows.map(row => row.name)).size !== rows.length || rows.every(row => row.required)) return undefined;
  const value = Storage.prototype.getItem.call(window.localStorage, storageKey);
  if (value !== null && value.length > 2048) return undefined;
  const consents = own(manager, "consents");
  return {
    configuration: { storageKey, services: rows, timeOrigin: performance.timeOrigin },
    documentUrl: location.href,
    hostId: host.id,
    value,
    confirmed: own(manager, "confirmed") === true,
    applied: rows.map(row => own(consents, row.name) === true ? true : own(consents, row.name) === false ? false : null),
  };
}

export function captureRenderedKlaroStorage(page: Page | Frame) {
  return page.evaluate<ReturnType<typeof readRenderedKlaroStorage>>(
    `(() => { const __name = value => value; return (${readRenderedKlaroStorage.toString()})(); })()`);
}

export function renderedKlaroStorageDecision(read: Awaited<ReturnType<typeof captureRenderedKlaroStorage>>) {
  if (!read || !read.confirmed || !read.value) return undefined;
  const decision = decodeKlaroServiceDecision(read.value, read.configuration);
  if (!decision || read.applied.some(value => value === null)) return undefined;
  const applied = Object.fromEntries(read.configuration.services.map(({ name }, index) => [name, read.applied[index]]));
  const saved = JSON.parse(decodeURIComponent(read.value)) as Record<string, boolean>;
  return Object.entries(applied).every(([name, value]) => saved[name] === value) ? decision : undefined;
}

export function findKlaroConsentCookie(cookies: Cookie[], url: string, configuration: KlaroCookieConfiguration) {
  const matches = cookies.filter(cookie => cookie.name === (configuration.cookieName ?? "klaro"));
  const cookie = matches.length === 1 ? matches[0] : undefined;
  if (cookie && cookie.domain === new URL(url).hostname && cookie.path === (configuration.cookiePath ?? "/") &&
      !cookie.httpOnly && !cookie.partitionKey) return cookie;
}

/** Read only the supported cookie configuration and its complete service list. */
export function readKlaroConfiguration(allowScopedCookie = false): KlaroCookieConfiguration | undefined {
  const own = (value: unknown, key: string | number): unknown => {
    if (!value || typeof value !== "object") return undefined;
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field && "value" in field ? field.value : undefined;
  };
  const config = own(window, "klaroConfig");
  const storageMethod = own(config, "storageMethod");
  const storageName = own(config, "storageName");
  const configuredCookieName = own(config, "cookieName");
  const configuredPath = own(config, "cookiePath");
  if (window.top !== window || !own(window, "klaro") ||
      (storageMethod !== undefined && storageMethod !== "cookie") ||
      own(config, "cookieDomain") !== undefined || own(config, "apps") !== undefined) return undefined;
  const cookieName = storageName === undefined ? "klaro" : storageName;
  if (typeof cookieName !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(cookieName) ||
      (configuredCookieName !== undefined && configuredCookieName !== cookieName)) return undefined;
  const cookiePath = configuredPath === undefined ? "/" : configuredPath;
  if (typeof cookiePath !== "string" || cookiePath.length > 256 || !/^\/[a-zA-Z0-9._~/\-]*$/.test(cookiePath)) return undefined;
  if (!allowScopedCookie && (cookieName !== "klaro" || configuredPath !== undefined)) return undefined;
  if (cookiePath !== "/" && location.pathname !== cookiePath &&
      !location.pathname.startsWith(cookiePath.endsWith("/") ? cookiePath : cookiePath + "/")) return undefined;

  const services = own(config, "services");
  if (!Array.isArray(services) || !services.length || services.length > 16) return undefined;
  const rows: KlaroConfiguration["services"] = [];
  for (let index = 0; index < services.length; index++) {
    const service = own(services, index);
    const name = own(service, "name");
    const required = own(service, "required");
    if (typeof name !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(name) ||
        (required !== undefined && typeof required !== "boolean")) return undefined;
    rows.push({ name, required: required === true });
  }
  if (new Set(rows.map(row => row.name)).size !== rows.length || rows.every(row => row.required)) return undefined;
  return {
    services: rows, timeOrigin: performance.timeOrigin,
    ...(cookieName !== "klaro" && { cookieName }),
    ...(cookiePath !== "/" && { cookiePath }),
  };
}

export function captureKlaroConfiguration(page: Page | Frame): Promise<KlaroConfiguration | undefined>;
export function captureKlaroConfiguration(page: Page | Frame, allowScopedCookie: true): Promise<KlaroCookieConfiguration | undefined>;
export function captureKlaroConfiguration(page: Page | Frame, allowScopedCookie = false): Promise<KlaroCookieConfiguration | undefined> {
  // tsx may emit a name-preservation helper inside the serialized reader.
  // Keep the helper lexical to this read instead of modifying the page.
  return page.evaluate(`(() => { const __name = value => value; return (${readKlaroConfiguration.toString()})(${allowScopedCookie}); })()`);
}

export async function captureKlaroBaseline(control: Locator, action: "accept" | "reject"): Promise<KlaroBaseline | undefined> {
  const [local, configuration] = await Promise.all([
    action === "accept" ? captureRenderedKlaroStorage(control.page()).catch(() => undefined) : undefined,
    captureKlaroConfiguration(control.page(), true).catch(() => undefined),
  ]);
  if (!local && !configuration) {
    // Reject requires the nonce-bound native save. A changed storage value
    // alone can be a rewrite of an already-saved denial.
    return action === "reject"
      ? control.evaluate(armKlaroLocalRejectSave, randomUUID(), { timeout: 60 }).catch(() => undefined)
      : undefined;
  }
  const bound = await control.evaluate((element, { intent, cookieName, hostId }) => {
    const selector = intent === "reject" ? "button.cn-decline" : "button.cm-btn-success";
    if (!element.isConnected || !element.matches(selector) ||
        !element.closest(".klaro #klaro-cookie-notice .cn-buttons") || window.top !== window) return;
    const documentUrl = location.href;
    const timeOrigin = performance.timeOrigin;
    if (hostId) return element.closest(".klaro")?.parentElement?.id === hostId ? { documentUrl, timeOrigin } : undefined;
    const prefix = cookieName + "=";
    const cookies = document.cookie.split(/;\s*/).filter(entry => entry.startsWith(prefix));
    if (cookies.length > 1) return;
    return { documentUrl, timeOrigin, priorValue: cookies[0]?.slice(prefix.length) };
  }, { intent: action, cookieName: configuration?.cookieName ?? "klaro", hostId: local?.hostId },
  { timeout: 60 }).catch(() => undefined);
  if (!bound) return;
  if (local) return bound.timeOrigin === local.configuration.timeOrigin && bound.documentUrl === local.documentUrl
    ? { ...local.configuration, ...bound, priorValue: local.value ?? undefined } : undefined;
  return configuration && configuration.timeOrigin === bound.timeOrigin ? { ...configuration, ...bound } : undefined;
}

export function decodeKlaroServiceDecision(value: string, configuration: Pick<KlaroConfiguration, "services">) {
  if (value.length > 2048) return undefined;
  try {
    const decoded = decodeURIComponent(value);
    // Klaro emits a flat object with literal service names and boolean values.
    if (!/^\{\s*"[-\w]+":\s*(true|false)(\s*,\s*"[-\w]+":\s*(true|false))*\s*\}$/.test(decoded)) return undefined;
    const keys = [...decoded.matchAll(/"([-\w]+)":/g)].map(match => match[1]);
    if (keys.length !== configuration.services.length || new Set(keys).size !== keys.length) return undefined;
    const values = JSON.parse(decoded) as Record<string, boolean>;
    if (configuration.services.some(({ name, required }) => !Object.hasOwn(values, name) || (required && values[name] !== true))) return undefined;
    const optional = configuration.services.filter(row => !row.required).map(row => values[row.name]);
    if (optional.every(value => value === false)) return "denied";
    if (optional.every(value => value === true)) return "granted";
    return "mixed";
  } catch { return undefined; }
}
