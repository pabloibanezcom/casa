import type { ReactNode } from "react";
import Slider from "@react-native-community/slider";
import { Pressable, Text } from "react-native";
import { font, num, RADIUS, useTheme } from "../theme";

/** `.blind__value` */
export function BigValue({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <Text style={[font("300"), num, { fontSize: 34, lineHeight: 36, color: c.text }]}>{children}</Text>;
}

/** `.blind__slider`: a range input with the accent colour. */
export function RangeSlider({ value, step, label, valueText, onChange }: {
  value: number; step: number; label: string; valueText: string; onChange: (v: number) => void;
}) {
  const { c } = useTheme();
  return (
    <Slider style={{ width: "100%", height: 36 }} minimumValue={0} maximumValue={100} step={step} value={value}
      minimumTrackTintColor={c.accent} maximumTrackTintColor={c.line} thumbTintColor="#ffffff"
      onValueChange={(v) => onChange(Math.round(v))} accessibilityLabel={label} accessibilityValue={{ text: valueText }} />
  );
}

/** `.blind__preset` */
export function Preset({ selected, label, onPress }: { selected: boolean; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 36, paddingHorizontal: 10, borderRadius: RADIUS, borderWidth: 1, alignItems: "center", justifyContent: "center",
        borderColor: selected ? "transparent" : c.line, backgroundColor: selected ? c.accent : c.inset, transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      <Text style={[font(selected ? "600" : "400"), { fontSize: 13, color: selected ? c.accentInk : c.text2 }]}>{label}</Text>
    </Pressable>
  );
}

/** `.blind__action`: icon over label, in a row of equal buttons. */
export function ActionTile({ icon, label, onPress }: { icon: (color: string) => ReactNode; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({
        flex: 1, minHeight: 52, gap: 2, alignItems: "center", justifyContent: "center", borderRadius: RADIUS, borderWidth: 1,
        borderColor: c.line, backgroundColor: c.inset, transform: [{ scale: pressed ? 0.98 : 1 }],
      })}>
      {icon(c.text2)}
      <Text style={[font("400"), { fontSize: 13, color: c.text2 }]}>{label}</Text>
    </Pressable>
  );
}
