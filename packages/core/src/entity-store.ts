import { subscribeEntities, type Connection, type HassEntities, type HassEntity } from "home-assistant-js-websocket";

/**
 * Tiny external store over `subscribeEntities`. Unchanged entities keep their
 * object identity between updates, so components subscribed to a single
 * entity only re-render when that entity changes — important on the wall
 * tablet (Snapdragon 680).
 */
export interface EntityStore {
  /** Resolves once the first full set of states has arrived. */
  ready: Promise<void>;
  getSnapshot(): HassEntities;
  subscribe(listener: () => void): () => void;
  destroy(): void;
}

/**
 * `namePrefixes` (entity id → text) is dropped from the front of those entities'
 * friendly names, e.g. the "Canal2 " HA adds for a channel sub-device.
 */
export function createEntityStore(connection: Connection, namePrefixes: ReadonlyMap<string, string> = new Map()): EntityStore {
  let entities: HassEntities = {};
  const listeners = new Set<() => void>();
  let markReady!: () => void;
  const ready = new Promise<void>((resolve) => (markReady = resolve));
  // Renamed copies, cached per HA object so unchanged entities keep their identity.
  const renamed = new WeakMap<HassEntity, HassEntity>();
  const rename = (e: HassEntity, prefix: string) => {
    const name = String(e.attributes.friendly_name ?? "");
    if (!name.startsWith(prefix) || name.length === prefix.length) return e;
    let copy = renamed.get(e);
    if (!copy) {
      copy = { ...e, attributes: { ...e.attributes, friendly_name: name.slice(prefix.length) } };
      renamed.set(e, copy);
    }
    return copy;
  };

  const unsubscribe = subscribeEntities(connection, (next) => {
    if (namePrefixes.size) {
      next = { ...next };
      for (const [id, prefix] of namePrefixes) if (next[id]) next[id] = rename(next[id], prefix);
    }
    entities = next;
    markReady();
    listeners.forEach((l) => l());
  });

  return {
    ready,
    getSnapshot: () => entities,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy() {
      unsubscribe();
      listeners.clear();
    },
  };
}
