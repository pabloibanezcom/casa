import type { HassEntity } from "home-assistant-js-websocket";

// HA cover feature bits.
export const COVER_SET_POSITION = 4;
export const COVER_STOP = 8;
export const coverHas = (e: HassEntity, bit: number) => (Number(e.attributes.supported_features ?? 0) & bit) !== 0;

/**
 * How open the blind is, 0–100. Falls back to open/closed when it doesn't report a position.
 * Some devices (Tuya curtain switches, for one) report it the wrong way round, so it can be inverted per blind.
 */
export function blindPosition(e: HassEntity, inverted = false): number {
  const p = e.attributes.current_position;
  const raw = typeof p === "number" && Number.isFinite(p) ? Math.max(0, Math.min(100, Math.round(p))) : e.state === "closed" ? 0 : 100;
  return inverted ? 100 - raw : raw;
}

export function blindStatusText(e: HassEntity, position: number) {
  if (e.state === "unavailable") return "Sin conexión";
  if (e.state === "opening") return "Abriendo…";
  if (e.state === "closing") return "Cerrando…";
  if (position === 0) return "Cerrada";
  if (position === 100) return "Abierta";
  return `Abierta al ${position} %`;
}

export const blindPresetLabel = (p: number) => (p === 0 ? "Cerrada" : p === 100 ? "Abierta" : `${p} %`);
export const BLIND_PRESETS = [0, 25, 50, 75, 100];
export const LIGHT_PRESETS = [10, 25, 50, 75, 100];

/** Brightness 0–100 for the light dialog (100 for an on light without brightness, 0 when off). */
export const lightLevel = (e: HassEntity) => {
  const b = e.attributes.brightness;
  return e.state === "on" && typeof b === "number" ? Math.max(1, Math.round((b / 255) * 100)) : e.state === "on" ? 100 : 0;
};
