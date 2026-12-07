import type { HassEntities, HassEntity } from "home-assistant-js-websocket";
import { domainOf, type Registries } from "./registries";

/**
 * Front door (lock) and alarm helpers, shared by the web panel and the iOS app.
 * Wording follows Securitas Spain: "Conectar/Desconectar", never "armar".
 */

// AlarmControlPanelEntityFeature bits in Home Assistant.
const ARM_HOME = 1;
const ARM_AWAY = 2;
const ARM_NIGHT = 4;
const ARM_CUSTOM = 16;
const ARM_VACATION = 32;

export const ALARM_ARM_MODES = [
  { bit: ARM_AWAY, service: "alarm_arm_away", label: "Conectar total", sub: "Nadie en casa" },
  { bit: ARM_HOME, service: "alarm_arm_home", label: "Conectar parcial", sub: "Estáis en casa" },
  { bit: ARM_NIGHT, service: "alarm_arm_night", label: "Conectar noche", sub: "Para dormir" },
  { bit: ARM_VACATION, service: "alarm_arm_vacation", label: "Conectar vacaciones", sub: undefined },
  { bit: ARM_CUSTOM, service: "alarm_arm_custom_bypass", label: "Conectar personalizado", sub: undefined },
] as const;

/** The arm modes this alarm panel supports. */
export const alarmArmModes = (alarm: HassEntity) => {
  const features = Number(alarm.attributes.supported_features ?? 0);
  return ALARM_ARM_MODES.filter((m) => features & m.bit);
};

export const alarmArmed = (state: string) => state.startsWith("armed_") || state === "triggered";
/** Partial modes (amber); total and triggered are red. */
export const alarmPartial = (state: string) => ["armed_home", "armed_night", "armed_custom_bypass"].includes(state);
export const alarmNeedsCode = (alarm: HassEntity, arming: boolean) =>
  alarm.attributes.code_format != null && (!arming || alarm.attributes.code_arm_required !== false);

export function alarmLabel(state: string) {
  return state === "disarmed" ? "Desconectada"
    : state === "armed_away" ? "Conectada · total"
    : state === "armed_home" ? "Conectada · parcial"
    : state === "armed_night" ? "Conectada · noche"
    : state === "armed_vacation" ? "Conectada · vacaciones"
    : state === "armed_custom_bypass" ? "Conectada · personalizada"
    : state === "arming" ? "Conectando…"
    : state === "disarming" ? "Desconectando…"
    : state === "pending" ? "Entrada detectada"
    : state === "triggered" ? "¡Saltó la alarma!"
    : state === "unavailable" ? "Sin conexión"
    : state;
}

export function lockLabel(state: string) {
  return state === "locked" ? "Cerrada con llave"
    : state === "unlocked" ? "Sin llave"
    : state === "open" ? "Abierta"
    : state === "locking" ? "Cerrando…"
    : state === "unlocking" || state === "opening" ? "Abriendo…"
    : state === "jammed" ? "Atascada"
    : state === "unavailable" ? "Sin conexión"
    : state;
}

const LOW_BATTERY = 30;

export interface LockExtras {
  battery: number | null;
  critical: boolean;
  charging: boolean;
  /** Button entity for Nuki's Lock 'n' Go, if the lock has one. */
  lockNGo?: string;
}

/** The lock's battery and Lock 'n' Go button, found through the lock's device in HA. */
export function lockExtras(lock: HassEntity, reg: Registries, entities: HassEntities): LockExtras {
  const device = reg.entities.find((e) => e.entity_id === lock.entity_id)?.device_id;
  const siblings = device ? reg.entities.filter((e) => e.device_id === device && !e.disabled_by).map((e) => entities[e.entity_id]) : [];
  const find = (domain: string, pred: (e: HassEntity) => boolean) =>
    siblings.find((e): e is HassEntity => !!e && domainOf(e.entity_id) === domain && pred(e));

  const level = Number(find("sensor", (e) => e.attributes.device_class === "battery")?.state);
  const name = (e: HassEntity) => String(e.attributes.friendly_name);
  return {
    battery: Number.isFinite(level) ? Math.round(level) : null,
    critical: find("binary_sensor", (e) => e.attributes.device_class === "battery")?.state === "on",
    charging: find("binary_sensor", (e) => e.attributes.device_class === "battery_charging")?.state === "on",
    lockNGo: find("button", (e) => /lock 'n' go/i.test(name(e)) && !/unlatch/i.test(name(e)))?.entity_id,
  };
}

export const batteryLow = (x: LockExtras) => x.critical || (x.battery !== null && x.battery <= LOW_BATTERY && !x.charging);

/** HA reports a wrong alarm PIN as a service error (an Error or a `{ code, message }` object) mentioning the code. */
export function isWrongCodeError(e: unknown) {
  const message = e instanceof Error ? e.message : String((e as { message?: unknown } | null)?.message ?? "");
  return /code|pin|c[oó]digo/i.test(message);
}
