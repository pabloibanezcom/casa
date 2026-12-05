import type { HassEntity } from "home-assistant-js-websocket";
import { domainOf, type Registries } from "./registries";

/**
 * Floors → rooms → controls, derived from HA's floor/area registries.
 * Platform-neutral, so the Expo app and (later) the web panel share it.
 */
export interface RoomGroup {
  id: string;
  name: string;
  entityIds: string[];
}

export interface FloorGroup {
  id: string;
  name: string;
  icon: string | null;
  rooms: RoomGroup[];
}

export interface GroupOptions {
  /** Domains to keep, in display order inside a room. */
  domains: readonly string[];
  /** Rooms listed first, in this order (names, accents ignored). */
  roomOrder?: string[];
  /** Integrations whose entities are settings, not room controls. */
  excludedPlatforms?: ReadonlySet<string>;
}

export const normalizeName = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/** "Salón, Pasillo bajo" → ["salon", "pasillo bajo"]. */
export const parseNameList = (v: string | undefined) => (v ?? "").split(",").map(normalizeName).filter(Boolean);

export function groupByFloor(reg: Registries, entityAreas: Map<string, string>, opts: GroupOptions): FloorGroup[] {
  const order = opts.roomOrder ?? [];
  const rank = (name: string) => {
    const i = order.indexOf(normalizeName(name));
    return i === -1 ? order.length : i;
  };
  const platform = new Map(reg.entities.map((e) => [e.entity_id, e.platform]));

  const byArea = new Map<string, string[]>();
  for (const [entityId, areaId] of entityAreas) {
    if (!opts.domains.includes(domainOf(entityId))) continue;
    if (opts.excludedPlatforms?.has(platform.get(entityId) ?? "")) continue;
    byArea.set(areaId, [...(byArea.get(areaId) ?? []), entityId]);
  }

  const floors = [...reg.floors].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
  return [...floors.map((f) => ({ id: f.floor_id, name: f.name, icon: f.icon ?? null })), { id: "", name: "Otras", icon: null }]
    .map((f) => ({
      ...f,
      rooms: reg.areas
        .filter((a) => (a.floor_id ?? "") === f.id && byArea.has(a.area_id))
        .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, "es"))
        .map((a) => ({
          id: a.area_id,
          name: a.name,
          entityIds: byArea
            .get(a.area_id)!
            .sort((x, y) => opts.domains.indexOf(domainOf(x)) - opts.domains.indexOf(domainOf(y)) || x.localeCompare(y)),
        })),
    }))
    .filter((f) => f.rooms.length > 0);
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Luz pasillo cocina" in "Cocina" → "Pasillo"; a room's only light → "Principal"; never empty. */
export function shortName(e: HassEntity, areaName: string, keepPrefix = false) {
  const full = String(e.attributes.friendly_name ?? e.entity_id);
  const words = areaName.toLowerCase().split(/\s+/);
  const kept = full.split(/\s+/).filter((w) => !words.includes(w.toLowerCase()));
  if (!keepPrefix && kept.length > 1 && /^(luz|luces|interruptor)$/i.test(kept[0]!)) kept.shift();
  const short = kept.join(" ").trim();
  if (/^luz(es)?$/i.test(short)) return "Principal";
  return short ? capitalize(short) : full;
}

/** Orders controls by label: "Principal" first, then `order`, then the rest. */
export function controlRank(label: string, order: string[]) {
  if (normalizeName(label) === "principal") return -1;
  const i = order.indexOf(normalizeName(label));
  return i === -1 ? order.length : i;
}

/** Light brightness 0–100 (0 when off), or null when the light isn't dimmable. */
export function brightnessPct(e: HassEntity): number | null {
  const modes = e.attributes.supported_color_modes as string[] | undefined;
  if (!modes || modes.every((m) => m === "onoff")) return null;
  const b = Number(e.attributes.brightness);
  return e.state === "on" && Number.isFinite(b) ? Math.max(1, Math.round((b / 255) * 100)) : 0;
}
