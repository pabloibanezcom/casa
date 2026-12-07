import { createContext, useContext } from "react";
import { StyleSheet, type TextStyle } from "react-native";

/** The web panel's palettes (apps/web/app/globals.css :root / [data-theme]). Keep them in sync. */
export const palettes = {
  dark: {
    bg: "#1a1f26", surface: "#222933", inset: "#1a1f26", line: "#2f3843",
    text: "#e8ecf1", text2: "#c9d2dc", muted: "#9aa6b4",
    accent: "#95e0bb", accentInk: "#0b2418", accentText: "#95e0bb",
    sun: "#f2b450", info: "#7fb6e8", ok: "#8fd1a6", warn: "#f0937f",
  },
  light: {
    bg: "#eceff3", surface: "#ffffff", inset: "#eceff3", line: "#dde3ea",
    text: "#18202a", text2: "#3a4552", muted: "#566271",
    accent: "#95e0bb", accentInk: "#0b2418", accentText: "#1d7a4e",
    sun: "#d98e1a", info: "#2a669f", ok: "#23704a", warn: "#b23c28",
  },
} as const;

export type Theme = keyof typeof palettes;
export type Palette = { [K in keyof (typeof palettes)["dark"]]: string };

/** CSS `--radius`. */
export const RADIUS = 12;

/** `color-mix(in srgb, a p%, b)`, as the web uses for tinted backgrounds. */
export function mix(a: string, p: number, b: string) {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) * (p / 100) + ch(b, i) * (1 - p / 100)));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
/** `color-mix(in srgb, a p%, transparent)`. */
export const alpha = (a: string, p: number) => `${a}${Math.round((p / 100) * 255).toString(16).padStart(2, "0")}`;

export const ThemeContext = createContext<{ theme: Theme; c: Palette; preference: "auto" | Theme; cycle(): void }>({
  theme: "dark",
  c: palettes.dark,
  preference: "auto",
  cycle() {},
});
export const useTheme = () => useContext(ThemeContext);

/** CSS variables used inside the shared SVG icons. Set by the theme provider on each render. */
let current: Palette = palettes.dark;
export const setIconPalette = (p: Palette) => { current = p; };
const VARS: Record<string, keyof Palette> = { surface: "surface", "text-2": "text2", sun: "sun", info: "info", muted: "muted", text: "text", accent: "accent", warn: "warn" };
export const iconVar = (name: string) => current[VARS[name] ?? "text"];

/** Figtree (body) and Sora (display), as on the web. RN picks a font file per weight. */
type Weight = "200" | "300" | "400" | "500" | "600";
export function font(weight: Weight = "400", display = false): TextStyle {
  if (display) {
    const w = weight === "500" ? "400" : weight;
    return { fontFamily: `Sora_${w}` };
  }
  const w = weight === "200" || weight === "300" ? "400" : weight;
  return { fontFamily: `Figtree_${w}` };
}

export const FONTS = {
  Figtree_400: require("@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf"),
  Figtree_500: require("@expo-google-fonts/figtree/500Medium/Figtree_500Medium.ttf"),
  Figtree_600: require("@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf"),
  Sora_200: require("@expo-google-fonts/sora/200ExtraLight/Sora_200ExtraLight.ttf"),
  Sora_300: require("@expo-google-fonts/sora/300Light/Sora_300Light.ttf"),
  Sora_400: require("@expo-google-fonts/sora/400Regular/Sora_400Regular.ttf"),
  Sora_600: require("@expo-google-fonts/sora/600SemiBold/Sora_600SemiBold.ttf"),
};

/** Tabular figures (`.num`). */
export const num: TextStyle = { fontVariant: ["tabular-nums"] };

export const base = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
});
