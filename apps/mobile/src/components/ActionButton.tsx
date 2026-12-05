import { Pressable, StyleSheet, Text, View } from "react-native";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { colors } from "../theme";

/** A row-style action inside a card (door and alarm sheets on the web). */
export function ActionButton({ icon, label, sub, armed, disabled, onPress }: {
  icon: SFSymbol;
  label: string;
  sub?: string;
  /** Waiting for the confirming second tap. */
  armed?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, armed && styles.armed, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <SymbolView name={icon} size={20} tintColor={armed ? colors.accentInk : colors.text} />
      <View style={styles.text}>
        <Text style={[styles.label, armed && styles.armedText]}>{label}</Text>
        {sub && !armed ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: colors.inset },
  armed: { backgroundColor: colors.accent },
  armedText: { color: colors.accentInk },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  label: { color: colors.text, fontSize: 15, fontWeight: "500" },
  sub: { color: colors.muted, fontSize: 13 },
});
