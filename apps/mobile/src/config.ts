import { parseNameList } from "@casa/core";

/** Instance-specific values come from .env.local (see .env.example), never from code. */
export const HA_URL = (process.env.EXPO_PUBLIC_HA_URL ?? "").replace(/\/$/, "");
export const CLIENT_ID = process.env.EXPO_PUBLIC_CLIENT_ID ?? "";
/** Must match app.json's `scheme` and the redirect_uri link on the web page. */
export const REDIRECT_URI = "casa://auth";

export const ROOM_ORDER = parseNameList(process.env.EXPO_PUBLIC_ROOM_ORDER);
export const CONTROL_ORDER = parseNameList(process.env.EXPO_PUBLIC_CONTROL_ORDER);
/** The web app's backend (calendar, pending devices): the same origin as the client id. */
export const API_URL = CLIENT_ID.replace(/\/$/, "");
export const INVERTED_COVERS = new Set((process.env.EXPO_PUBLIC_INVERTED_COVERS ?? "").split(",").map((v: string) => v.trim()).filter(Boolean));
