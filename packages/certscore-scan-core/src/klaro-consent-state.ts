import type { Locator, Page } from "playwright";
import { randomUUID } from "node:crypto";
import { armKlaroLocalRejectSave } from "./klaro-local-reject-state.js";

export type KlaroConfiguration = { services: { name: string; required: boolean }[]; timeOrigin: number };
export type KlaroBaseline = KlaroConfiguration & {
  documentUrl: string;
  priorValue?: string;
  localStorage?: { nonce: string; key: string };
};

/** Read only the supported cookie configuration and its complete service list. */
export function readKlaroConfiguration(): KlaroConfiguration | undefined {
  const own = (value: unknown, key: string | number): unknown => {
    if (!value || typeof value !== "object") return undefined;
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field && "value" in field ? field.value : undefined;
  };
  const config = own(window, "klaroConfig");
  const storageMethod = own(config, "storageMethod");
  if (window.top !== window || !own(window, "klaro") ||
      (storageMethod !== undefined && storageMethod !== "cookie") ||
      [own(config, "storageName"), own(config, "cookieName")].some(name => name !== undefined && name !== "klaro") ||
      own(config, "cookieDomain") !== undefined || own(config, "cookiePath") !== undefined ||
      own(config, "apps") !== undefined) return undefined;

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
  return { services: rows, timeOrigin: performance.timeOrigin };
}

export function captureKlaroConfiguration(page: Page): Promise<KlaroConfiguration | undefined> {
  // tsx may emit a name-preservation helper inside the serialized reader.
  // Keep the helper lexical to this read instead of modifying the page.
  return page.evaluate(`(() => { const __name = value => value; return (${readKlaroConfiguration.toString()})(); })()`);
}

export async function captureKlaroBaseline(control: Locator, action: "accept" | "reject"): Promise<KlaroBaseline | undefined> {
  const bound = await control.evaluate((element, intent) => {
    const selector = intent === "reject" ? ".cn-decline" : ".cm-btn-success";
    if (!element.isConnected || !element.matches("button" + selector) ||
        !element.closest(".klaro #klaro-cookie-notice .cn-buttons") || window.top !== window) return undefined;
    const cookies = document.cookie.split(/;\s*/).filter(entry => entry.startsWith("klaro="));
    if (cookies.length > 1) return undefined;
    const config = Object.getOwnPropertyDescriptor(window, "klaroConfig")?.value;
    const localCandidate = intent === "reject" && (!config || Object.getOwnPropertyDescriptor(config, "storageMethod")?.value === "localStorage");
    return { documentUrl: location.href, timeOrigin: performance.timeOrigin, priorValue: cookies[0]?.slice(6), localCandidate };
  }, action, { timeout: 60 }).catch(() => undefined);
  if (!bound) return undefined;
  if (bound.localCandidate) {
    const local = await control.evaluate(armKlaroLocalRejectSave, randomUUID(), { timeout: 60 }).catch(() => undefined);
    return local?.timeOrigin === bound.timeOrigin && local.documentUrl === bound.documentUrl ? local : undefined;
  }
  // Playwright serializes this self-contained reader into the same document.
  const configuration = await captureKlaroConfiguration(control.page()).catch(() => undefined);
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
