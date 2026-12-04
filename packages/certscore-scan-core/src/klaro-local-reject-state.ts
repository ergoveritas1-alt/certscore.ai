import type { KlaroBaseline, KlaroConfiguration } from "./klaro-consent-state.js";

export type KlaroLocalSave = {
  nonce: string;
  storageKey: string;
  documentUrl: string;
  timeOrigin: number;
  savedAtEpochMs: number;
  value: string;
};

/** Inspect the pinned Klaro notice's existing renderer. Calling getManager
 * with an unproven cache entry can construct a manager and apply defaults. */
export function armKlaroLocalRejectSave(element: Element, nonce: string): KlaroBaseline | undefined {
  const slot = "__certscoreKlaroLocalRejectSave";
  if (Object.hasOwn(window, slot) || window !== window.top || !element.isConnected || !element.matches("button.cn-decline") ||
      !element.closest(".klaro #klaro-cookie-notice .cn-buttons")) return undefined;

  const own = (value: unknown, key: string | number): unknown => {
    if (!value || typeof value !== "object") return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && "value" in descriptor ? descriptor.value : undefined;
  };
  const sdk = own(window, "klaro") as { version?: () => string } | undefined;
  if (typeof sdk?.version !== "function" || sdk.version() !== "0.7.22") return undefined;

  // Klaro 0.7.22 renders Preact vnodes. Prove the selected DOM button is a
  // rendered descendant of the same live manager whose configuration we read.
  let root = element.closest(".klaro");
  for (let depth = 0; root && !own(root, "__k") && depth < 4; depth++) root = root.parentElement;
  const vnode = own(root, "__k");
  if (!root?.id || !vnode) return undefined;
  const stack = [{ vnode, depth: 0, props: undefined as object | undefined }];
  let manager: object | undefined;
  let config: unknown;
  let inspected = 0;
  while (stack.length > 0) {
    if (++inspected > 96) return undefined;
    const entry = stack.pop()!;
    const props = own(entry.vnode, "props");
    const owner = own(props, "manager");
    const renderer = owner && typeof props === "object" && props ? props : entry.props;
    if (own(entry.vnode, "type") === "button" && own(entry.vnode, "__e") === element) {
      if (manager) return undefined;
      const found = own(renderer, "manager");
      if (!found || typeof found !== "object") return undefined;
      manager = found;
      config = own(renderer, "config");
    } else {
      const children = own(entry.vnode, "__k");
      if (!Array.isArray(children)) continue;
      if (entry.depth >= 12 || children.length > 24) return undefined;
      for (let index = 0; index < children.length; index++) {
        const child = own(children, index);
        if (child) stack.push({ vnode: child, depth: entry.depth + 1, props: renderer });
      }
    }
  }
  const managerConfig = own(manager, "config");
  const storageKey = own(config, "storageName");
  const services = own(config, "services");
  if (!manager || own(config, "elementID") !== root.id || own(managerConfig, "elementID") !== root.id ||
      own(config, "storageMethod") !== "localStorage" || own(managerConfig, "storageMethod") !== "localStorage" ||
      typeof storageKey !== "string" || !/^[a-zA-Z0-9_.:-]{1,160}$/.test(storageKey) ||
      own(managerConfig, "storageName") !== storageKey || own(managerConfig, "services") !== services ||
      own(config, "apps") !== undefined || own(managerConfig, "apps") !== undefined ||
      !Array.isArray(services) || !services.length || services.length > 16) return undefined;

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

  const prototype = Object.getPrototypeOf(manager);
  const watch = own(prototype, "watch");
  const unwatch = own(prototype, "unwatch");
  if (typeof watch !== "function" || typeof unwatch !== "function" || !(own(manager, "watchers") instanceof Set)) return undefined;

  const timeOrigin = performance.timeOrigin;
  const documentUrl = location.href;
  const storage = window.localStorage;
  const store = own(manager, "store");
  if (own(store, "handle") !== storage || own(store, "key") !== storageKey) return undefined;
  const priorValue = Storage.prototype.getItem.call(storage, storageKey) ?? undefined;
  if (priorValue !== undefined && priorValue.length > 2048) return undefined;

  const sameConfiguration = () => own(manager, "config") === managerConfig &&
    own(manager, "store") === store && own(store, "handle") === storage && own(store, "key") === storageKey &&
    own(managerConfig, "storageMethod") === "localStorage" && own(managerConfig, "storageName") === storageKey &&
    own(managerConfig, "services") === services && services.length === rows.length &&
    rows.every((row, index) => {
      const service = own(services, index);
      const required = own(service, "required");
      return own(service, "name") === row.name && (required === undefined ? !row.required : required === row.required);
    });
  let save: KlaroLocalSave | undefined;
  let ambiguous = false;
  const watcher = { update(owner: unknown, name: string, detail?: unknown) {
    const event = window.event;
    if (owner !== manager || name !== "saveConsents" || own(detail, "type") !== "decline" ||
        event?.type !== "click" || !event.isTrusted || !event.composedPath().includes(element) ||
        location.href !== documentUrl || performance.timeOrigin !== timeOrigin || !sameConfiguration()) return;
    const current = Storage.prototype.getItem.call(storage, storageKey);
    if (!current || current.length > 2048 || current === priorValue) return;
    const consents = own(detail, "consents");
    if (!consents || typeof consents !== "object" || Object.keys(consents).length !== rows.length) return;
    const decision: Record<string, boolean> = Object.create(null);
    for (const row of rows) {
      const value = own(consents, row.name);
      if (typeof value !== "boolean" || value !== row.required) return;
      decision[row.name] = value;
    }
    if (current !== encodeURIComponent(JSON.stringify(decision)) && current !== JSON.stringify(decision)) return;
    if (save) { ambiguous = true; return; }
    save = { nonce, storageKey, documentUrl, timeOrigin, value: current, savedAtEpochMs: timeOrigin + performance.now() };
  } };
  const probe = Object.freeze({
    read() {
      if (!save || ambiguous || location.href !== documentUrl || performance.timeOrigin !== timeOrigin ||
          !sameConfiguration() || Storage.prototype.getItem.call(storage, storageKey) !== save.value) return undefined;
      return { ...save };
    },
  });
  Reflect.apply(watch, manager, [watcher]);
  try { Object.defineProperty(window, slot, { value: probe }); }
  catch (error) { Reflect.apply(unwatch, manager, [watcher]); throw error; }
  return { services: rows, timeOrigin, documentUrl, priorValue, localStorage: { nonce, key: storageKey } };
}
