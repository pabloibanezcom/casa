import { StyleSheet } from "react-native";

/** Dark palette of the web panel (apps/web/app/globals.css). */
export const colors = {
  bg: "#1a1f26",
  surface: "#222933",
  inset: "#1a1f26",
  line: "#2f3843",
  text: "#e8ecf1",
  muted: "#9aa6b4",
  accent: "#95e0bb",
  accentInk: "#0b2418",
  sun: "#f2b450",
  warn: "#f0937f",
};

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 16 },
  title: { color: colors.text, fontSize: 32, fontWeight: "300" },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 14, gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: "600" },
  muted: { color: colors.muted, fontSize: 13 },
  warn: { color: colors.warn },
});
