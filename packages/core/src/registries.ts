import type { Connection } from "home-assistant-js-websocket";

export interface Area {
  area_id: string;
  name: string;
  floor_id: string | null;
  icon: string | null;
}

export interface Floor {
  floor_id: string;
  name: string;
  level: number | null;
  icon?: string | null;
}

export interface DeviceEntry {
  id: string;
  name: string | null;
  name_by_user: string | null;
  area_id: string | null;
  manufacturer: string | null;
  model: string | null;
  /** Set on sub-devices, e.g. each channel of a multi-gang Tuya switch ("Canal1", "Canal2"). */
  parent_device_id?: string | null;
}

export interface EntityEntry {
  entity_id: string;
  platform: string;
  translation_key: string | null;
  device_id: string | null;
  area_id: string | null;
  hidden_by: string | null;
  disabled_by: string | null;
  entity_category: string | null;
  config_entry_id: string | null;
}

export interface Registries {
  floors: Floor[];
  areas: Area[];
  devices: DeviceEntry[];
  entities: EntityEntry[];
}

export async function fetchRegistries(conn: Connection): Promise<Registries> {
  const [floors, areas, devices, entities] = await Promise.all([
    conn.sendMessagePromise<Floor[]>({ type: "config/floor_registry/list" }),
    conn.sendMessagePromise<Area[]>({ type: "config/area_registry/list" }),
    conn.sendMessagePromise<DeviceEntry[]>({ type: "config/device_registry/list" }),
    conn.sendMessagePromise<EntityEntry[]>({ type: "config/entity_registry/list" }),
  ]);
  return { floors, areas, devices, entities };
}

/** A device's area, falling back to its parent's: HA leaves sub-devices without one. */
export function resolveDeviceArea(reg: Registries): Map<string, string | null> {
  const byId = new Map(reg.devices.map((d) => [d.id, d]));
  const areaOf = (id: string, depth = 0): string | null => {
    const d = byId.get(id);
    if (!d) return null;
    if (d.area_id || !d.parent_device_id || depth > 4) return d.area_id;
    return areaOf(d.parent_device_id, depth + 1);
  };
  return new Map(reg.devices.map((d) => [d.id, areaOf(d.id)]));
}

/**
 * HA puts a sub-device's own name in front of its entities' names ("Canal2 Luz entrada").
 * Those default channel names say nothing, so map each such entity to the prefix to drop.
 * A sub-device renamed in HA keeps its name.
 */
export function subDeviceNamePrefixes(reg: Registries): Map<string, string> {
  const prefix = new Map(reg.devices.filter((d) => d.parent_device_id && !d.name_by_user && d.name).map((d) => [d.id, `${d.name} `]));
  const result = new Map<string, string>();
  for (const e of reg.entities) {
    const p = e.device_id ? prefix.get(e.device_id) : undefined;
    if (p) result.set(e.entity_id, p);
  }
  return result;
}

/** An entity's area is its own override, falling back to its device's area (or its parent device's). */
export function resolveEntityArea(reg: Registries): Map<string, string> {
  const deviceArea = resolveDeviceArea(reg);
  const result = new Map<string, string>();
  for (const e of reg.entities) {
    if (e.disabled_by || e.hidden_by || e.entity_category) continue;
    const area = e.area_id ?? (e.device_id ? deviceArea.get(e.device_id) : null);
    if (area) result.set(e.entity_id, area);
  }
  return result;
}

/** Controllable domains shown per room on the panel. */
export const CONTROL_DOMAINS = ["light", "switch", "cover", "fan", "climate", "lock"] as const;
export type ControlDomain = (typeof CONTROL_DOMAINS)[number];

export const domainOf = (entityId: string) => entityId.slice(0, entityId.indexOf("."));
