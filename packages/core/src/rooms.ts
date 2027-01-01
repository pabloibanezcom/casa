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
  /** Cameras assigned to this area in HA (filter out SD duplicates when rendering). */
  cameraIds: string[];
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

  const camerasByArea = new Map<string, string[]>();
  for (const [entityId, areaId] of entityAreas) {
    if (domainOf(entityId) === "camera") camerasByArea.set(areaId, [...(camerasByArea.get(areaId) ?? []), entityId]);
  }

  const floors = [...reg.floors].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
  return [...floors.map((f) => ({ id: f.floor_id, name: f.name, icon: f.icon ?? null })), { id: "", name: "Otras", icon: "mdi:fence" }]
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
          cameraIds: camerasByArea.get(a.area_id) ?? [],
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

const pct = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

/** Glyph for a room control, from its domain and the icon set in HA (mirrors the web panel). */
export type ControlIconKey =
  | "blind" | "fan" | "tv" | "stringLights" | "planter" | "plug" | "car" | "ledStrip"
  | "downlight" | "plafon" | "spots" | "wallLight" | "pendant" | "bulb";

export function controlIcon(e: HassEntity): ControlIconKey {
  const domain = domainOf(e.entity_id);
  const icon = String(e.attributes.icon ?? "");
  return domain === "cover" ? "blind"
    : domain === "fan" ? "fan"
    : domain === "media_player" ? "tv"
    : /^mdi:string-lights/.test(icon) ? "stringLights"
    : /^mdi:(sprout|flower|flower-pot|planter|leaf)/.test(icon) ? "planter"
    : e.attributes.device_class === "outlet" ? "plug"
    : /^mdi:(car|garage)/.test(icon) ? "car"
    : /^mdi:led/.test(icon) ? "ledStrip"
    : /^mdi:(light-recessed|lightbulb-spot)/.test(icon) ? "downlight"
    : /^mdi:ceiling-light(?!-multiple)/.test(icon) ? "plafon"
    : /^mdi:(track-light|spotlight)/.test(icon) ? "spots"
    : /^mdi:(wall-sconce|vanity-light)/.test(icon) ? "wallLight"
    : /^mdi:(chandelier|lamp|ceiling-light-multiple)/.test(icon) ? "pendant"
    : "bulb";
}

export const controlOn = (e: HassEntity) => ["on", "open", "opening", "playing", "idle"].includes(e.state);

/** Short, readable state for the phone tiles: "Encendido · 60 %", "Abierta", "Sin conexión"… */
export function controlStateText(e: HassEntity): string {
  const domain = domainOf(e.entity_id);
  const on = controlOn(e);
  if (e.state === "unavailable") return "Sin conexión";
  if (domain === "cover") {
    if (e.state === "opening") return "Abriendo";
    if (e.state === "closing") return "Cerrando";
    const pos = pct(e.attributes.current_position);
    if (pos !== null && pos > 0 && pos < 100) return `Abierta · ${pos} %`;
    return e.state === "open" ? "Abierta" : "Cerrada";
  }
  if (domain === "media_player") return on ? "Encendida" : "Apagada";
  if (!on) return "Apagado";
  if (domain === "light") {
    const b = pct(e.attributes.brightness);
    return b !== null ? `Encendido · ${Math.round((b / 255) * 100)} %` : "Encendido";
  }
  if (domain === "fan") {
    const p = pct(e.attributes.percentage);
    return p !== null ? `Encendido · ${p} %` : "Encendido";
  }
  return "Encendido";
}

/** Fill level 0–100 of a control pill: brightness, blind position, or full when simply on. */
export function controlLevel(e: HassEntity): number {
  const domain = domainOf(e.entity_id);
  const dim = domain === "light" ? brightnessPct(e) : null;
  if (dim !== null) return dim;
  if (domain === "cover" && controlOn(e)) return pct(e.attributes.current_position) ?? 100;
  return controlOn(e) ? 100 : 0;
}

/** A room's card contents, as the web panel lays them out. */
export function roomModel(room: RoomGroup, entities: Record<string, HassEntity | undefined>, controlOrder: string[]) {
  const list = room.entityIds
    .map((id) => entities[id])
    .filter((e): e is HassEntity => !!e && (domainOf(e.entity_id) !== "media_player" || e.attributes.device_class === "tv"));
  const climate = list.find((e) => domainOf(e.entity_id) === "climate");
  const raw = list.filter((e) => !["climate", "cover"].includes(domainOf(e.entity_id)));
  // Two controls that would get the same label (a fan and its light) keep the "Luz" prefix to tell them apart.
  const base = raw.map((e) => shortName(e, room.name));
  const labels = new Map(
    raw.map((e, i): [string, string] => [
      e.entity_id,
      base.filter((l) => l.toLowerCase() === base[i]!.toLowerCase()).length > 1 && domainOf(e.entity_id) === "light" ? shortName(e, room.name, true) : base[i]!,
    ]),
  );
  const controls = [...raw]
    .sort((a, b) => controlRank(labels.get(a.entity_id)!, controlOrder) - controlRank(labels.get(b.entity_id)!, controlOrder))
    .map((e) => ({ entity: e, label: labels.get(e.entity_id)! }));
  const blinds = list.filter((e) => domainOf(e.entity_id) === "cover").map((e) => ({ entity: e, label: shortName(e, room.name) }));
  return { list, climate, controls, blinds, summary: summarizeRoom(list) };
}

export function summarizeRoom(list: HassEntity[]): { text: string; tone?: "on" | "warn" } {
  const parts: string[] = [];
  let tone: "on" | "warn" | undefined;

  const lightsOn = list.filter((e) => ["light", "switch"].includes(domainOf(e.entity_id)) && e.state === "on").length;
  if (lightsOn) {
    parts.push(`${lightsOn} ${lightsOn === 1 ? "luz encendida" : "luces encendidas"}`);
    tone = "on";
  }

  const covers = list.filter((e) => domainOf(e.entity_id) === "cover" && e.state !== "unavailable");
  if (covers.length === 1) {
    const pos = covers[0]!.attributes.current_position;
    if (typeof pos === "number" && pos > 0) parts.push(`persiana al ${pos} %`);
  } else if (covers.length > 1) {
    const open = covers.filter((c) => c.state === "open").length;
    if (open) parts.push(`${open} persianas abiertas`);
  }

  return parts.length ? { text: capitalize(parts.join(" · ")), tone } : { text: "Todo apagado" };
}

/** The floor icon is set in HA; outdoor-looking ones (tree, flower, garden…) get the garden glyph. */
export const isOutdoorIcon = (icon?: string | null) =>
  /^mdi:(tree|pine-tree|palm-tree|flower|flower-tulip|sprout|leaf|grass|fence|garden|home-group|terrain)/.test(icon ?? "");

const LIGHT_GLYPHS: ReadonlySet<ControlIconKey> = new Set(["stringLights", "ledStrip", "downlight", "plafon", "spots", "wallLight", "pendant", "bulb"]);

/** Lights, plus the switches the app draws as one (a relay behind a lamp, string lights on a plug). */
export const isLightControl = (e: HassEntity) => {
  const domain = domainOf(e.entity_id);
  return domain === "light" || (domain === "switch" && LIGHT_GLYPHS.has(controlIcon(e)));
};

export interface FloorSummary {
  /** How many lights are on. */
  lights: number;
  /** One entry per room: whether any of its lights is on (the windows of the house on the phone's home). */
  rooms: { id: string; lit: boolean }[];
  /** Average of the floor's thermostats, or null when none has a reading. */
  temperature: number | null;
}

export function summarizeFloor(floor: FloorGroup, entities: Record<string, HassEntity | undefined>): FloorSummary {
  let lights = 0;
  const temps: number[] = [];
  const rooms = floor.rooms.map((room) => {
    let on = 0;
    for (const id of room.entityIds) {
      const e = entities[id];
      if (!e) continue;
      if (e.state === "on" && isLightControl(e)) on++;
      const t = e.attributes.current_temperature;
      if (domainOf(id) === "climate" && typeof t === "number" && Number.isFinite(t)) temps.push(t);
    }
    lights += on;
    return { id: room.id, lit: on > 0 };
  });
  return { lights, rooms, temperature: temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null };
}

/** "3 luces", "1 luz", "Luces apagadas". */
export const lightsText = (n: number) => (n === 0 ? "Luces apagadas" : n === 1 ? "1 luz" : `${n} luces`);
