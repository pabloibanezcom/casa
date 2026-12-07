import type { HassEntity } from "home-assistant-js-websocket";

/** Tapo exposes one entity per stream quality ("… HD stream" / "… SD stream"). Only the HD ones are wanted. */
export const isSd = (e: HassEntity) => /(^|[\s_.])sd([\s_.]|$)/i.test(`${e.entity_id} ${e.attributes.friendly_name ?? ""}`);

/** "Camara_Andres HD stream" → "Andres". */
export function cameraName(e: HassEntity) {
  const full = String(e.attributes.friendly_name ?? e.entity_id).replace(/_/g, " ").trim();
  const short = full
    .replace(/\b(hd|stream|streaming)\b/gi, " ")
    .replace(/^c[aá]mara\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const name = short || full;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Snapshot URL (entity_picture carries a rotating token), cache-busted by `tick`. */
export function cameraSnapshotUrl(e: HassEntity, hassUrl: string, tick: number) {
  const pic = e.attributes.entity_picture as string | undefined;
  if (!pic || e.state === "unavailable") return null;
  return `${pic.startsWith("http") ? pic : `${hassUrl}${pic}`}${pic.includes("?") ? "&" : "?"}_=${tick}`;
}

/** Live MJPEG stream; open it once and keep it while the view is shown. */
export function cameraStreamUrl(e: HassEntity, hassUrl: string) {
  const token = e.attributes.access_token as string | undefined;
  return `${hassUrl}/api/camera_proxy_stream/${e.entity_id}${token ? `?token=${token}` : ""}`;
}
