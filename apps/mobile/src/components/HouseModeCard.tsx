import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { HOUSE_MODE_ENTITY, houseModeKey, type HouseModeKey } from "@casa/core";
import { useCallService, useEntity } from "@casa/core/react";
import { colors, ui } from "../theme";

const ICONS: Record<HouseModeKey, SFSymbol> = {
  day: "sun.max.fill",
  home: "house.fill",
  evening: "sun.horizon.fill",
  night: "moon.fill",
  away: "door.left.hand.open",
  vacation: "suitcase.fill",
  other: "house",
};

/** The house mode helper from HA; renders nothing until it exists. */
export function HouseModeCard() {
  const mode = useEntity(HOUSE_MODE_ENTITY);
  const callService = useCallService();
  if (!mode) return null;
  const options = (mode.attributes.options as string[] | undefined) ?? [];
  const unavailable = mode.state === "unavailable";

  return (
    <View style={ui.card} accessibilityRole="radiogroup" accessibilityLabel="Modo de la casa">
      <Text style={ui.cardTitle}>Modo</Text>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = mode.state === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: unavailable }}
              disabled={unavailable}
              onPress={() => {
                if (selected) return;
                void Haptics.selectionAsync();
                void callService("input_select", "select_option", { option }, { entity_id: mode.entity_id }).catch(() => {});
              }}
              style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
            >
              <SymbolView name={ICONS[houseModeKey(option)]} size={22} tintColor={selected ? colors.accentInk : colors.text} />
              <Text style={[styles.label, selected && styles.selectedText]} numberOfLines={1}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  options: { flexDirection: "row", gap: 8 },
  option: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.inset },
  selected: { backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
  label: { color: colors.text, fontSize: 13, fontWeight: "500" },
  selectedText: { color: colors.accentInk },
});
