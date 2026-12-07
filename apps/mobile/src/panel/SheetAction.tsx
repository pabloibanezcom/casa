import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { font, RADIUS, useTheme } from "../theme";

/** `.lock-sheet__action`: a row button with a round icon; red while waiting for the confirming tap. */
export function SheetAction({ icon, label, sub, armed, disabled, onPress }: {
  icon: (color: string) => ReactNode; label: string; sub?: string; armed?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, paddingHorizontal: 14,
        borderRadius: RADIUS, borderWidth: 1, borderColor: armed ? "transparent" : c.line, backgroundColor: armed ? c.warn : c.inset,
        opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.99 : 1 }],
      })}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: c.surface }}>
        {icon(armed ? c.warn : c.accentText)}
      </View>
      <View style={{ gap: 1, flexShrink: 1 }}>
        <Text style={[font("600"), { fontSize: 16, color: armed ? c.surface : c.text }]}>{label}</Text>
        {sub && !armed ? <Text style={[font("400"), { fontSize: 13, color: c.muted }]}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}
