import { Pressable, Text, View } from "react-native";
import { longDate, time } from "@casa/core";
import { useHA } from "@casa/core/react";
import { AutoThemeIcon, MoonIcon, SunIcon } from "../icons";
import { font, num, RADIUS, useTheme } from "../theme";
import { useNow } from "./useNow";

const LABEL = { auto: "Tema automático", light: "Tema claro", dark: "Tema oscuro" } as const;

/** `.clock`: time (Sora 300, 56 px on phones), the theme button, the date and the connection dot. */
export function Clock() {
  const now = useNow();
  const { status } = useHA();
  const { c, preference, cycle } = useTheme();
  const Icon = preference === "auto" ? AutoThemeIcon : preference === "light" ? SunIcon : MoonIcon;
  const dot = status === "reconnecting" ? c.accent : status === "error" ? c.warn : c.ok;

  return (
    <View style={{ gap: 2, paddingHorizontal: 4, paddingTop: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <Text style={[font("300", true), num, { fontSize: 56, lineHeight: 60, letterSpacing: -1.7, color: c.text }]}>{time(now)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${LABEL[preference]} (cambiar)`} onPress={cycle}
          style={{ width: 40, height: 40, borderRadius: RADIUS, borderWidth: 1, borderColor: c.line, alignItems: "center", justifyContent: "center" }}>
          <Icon color={c.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={[font("400"), { fontSize: 16, color: c.muted }]}>{longDate(now)}</Text>
        {status !== "connected" && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} accessibilityLabel="Conexión con Home Assistant" />}
      </View>
    </View>
  );
}
