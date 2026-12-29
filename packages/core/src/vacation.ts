import type { HassEntity } from "home-assistant-js-websocket";
import { capitalize } from "./format";

/**
 * Vacation: the house mode "Vacaciones" plus a return date. Home Assistant keeps the state
 * (it survives restarts and the evening/night cycle while away) and its automations put the
 * climate system back to normal some hours before the return. The app only edits it.
 *
 * Dates are the house's wall-clock time, never the phone's: when travelling the two differ.
 * A "wall" value is that clock reading encoded as if it were UTC, in milliseconds.
 */
export const VACATION_ACTIVE_ENTITY = "input_boolean.vacaciones_en_curso";
export const VACATION_RETURN_ENTITY = "input_datetime.vacaciones_vuelta";
export const VACATION_LEAD_ENTITY = "input_number.vacaciones_antelacion";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
/** Step of the time picker. */
export const RETURN_STEP = HOUR / 2;

/** "2027-01-02 12:00:00" → wall, or null if it isn't a full date and time. */
export function parseWall(state: string | undefined): number | null {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(state ?? "");
  return m ? Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!) : null;
}

/** wall → what `input_datetime.set_datetime` expects. */
export const wallToHa = (wall: number) => new Date(wall).toISOString().slice(0, 19).replace("T", " ");

/** The house's clock now. HA gives the stored date both as wall time and as a timestamp; the gap is its UTC offset. */
export function houseNow(ret: HassEntity | undefined, now = Date.now()): number {
  const wall = parseWall(ret?.state);
  const ts = Number(ret?.attributes.timestamp);
  const offset = wall !== null && Number.isFinite(ts) ? Math.floor(wall / 60_000) * 60_000 - Math.floor(ts / 60) * 60_000 : -new Date(now).getTimezoneOffset() * 60_000;
  return now + offset;
}

export const startOfWallDay = (wall: number) => Math.floor(wall / DAY) * DAY;

/** Days of the month that contains `wall`, Monday first, with nulls before day 1. */
export function monthDays(wall: number): (number | null)[] {
  const d = new Date(wall);
  const first = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  const count = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => first + i * DAY)];
}

export function addMonths(wall: number, n: number) {
  const d = new Date(wall);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
}

export const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];

const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", ...options });
const monthFmt = fmt({ month: "long", year: "numeric" });
const dayFmt = fmt({ weekday: "short", day: "numeric", month: "short" });
const longDayFmt = fmt({ weekday: "long", day: "numeric", month: "long" });

export const wallMonth = (wall: number) => capitalize(monthFmt.format(wall));
export const wallTime = (wall: number) => new Date(wall).toISOString().slice(11, 16);
export const wallLongDay = (wall: number) => capitalize(longDayFmt.format(wall));
/** "vie, 2 ene, 12:00" */
export const wallShort = (wall: number) => `${dayFmt.format(wall)}, ${wallTime(wall)}`;
