import { useState, type ComponentType } from "react";
import * as Haptics from "expo-haptics";
import { Pressable, Text, View } from "react-native";
import { HOUSE_MODE_ENTITY, houseModeKey, type HouseModeKey } from "@casa/core";
import { useCallService, useEntity, useVacation } from "@casa/core/react";
import { AwayDoorIcon, HomeIcon, MoonIcon, SuitcaseIcon, SunIcon, SunsetIcon } from "../icons";
import { font, RADIUS, useTheme } from "../theme";
import { Card } from "./ui";
import { VacationNote, VacationSheet } from "./Vacation";

const ICONS: Record<HouseModeKey, ComponentType<{ size?: number; color?: string }>> = {
  day: SunIcon, home: HomeIcon, evening: SunsetIcon, night: MoonIcon, away: AwayDoorIcon, vacation: SuitcaseIcon, other: HomeIcon,
};

function useModes() {
  const mode = useEntity(HOUSE_MODE_ENTITY);
  const callService = useCallService();
  const options = (mode?.attributes.options as string[] | undefined) ?? [];
  const vacation = useVacation();
  /** The vacation option being set up: choosing it asks for the return date first. */
  const [planning, setPlanning] = useState<string | null>(null);
  const vacationOption = options.find((o) => houseModeKey(o) === "vacation");
  const select = (option: string) => {
    if (option === vacationOption && vacation.available) return setPlanning(option);
    if (!mode || mode.state === option) return;
    void Haptics.selectionAsync();
    void callService("input_select", "select_option", { option }, { entity_id: mode.entity_id }).catch(() => {});
  };
  const sheet = planning && <VacationSheet option={planning} vacation={vacation} onClose={() => setPlanning(null)} />;
  const note = vacation.active && vacationOption ? <VacationNote vacation={vacation} onEdit={() => setPlanning(vacationOption)} /> : null;
  return { mode, options, select, unavailable: mode?.state === "unavailable", sheet, note };
}

/** `.house-mode`: the mode selector card. Renders nothing until the helper exists in HA. */
export function HouseMode() {
  const { c } = useTheme();
  const { mode, options, select, unavailable, sheet, note } = useModes();
  if (!mode) return null;
  return (
    <Card style={{ paddingVertical: 10, paddingHorizontal: 12, gap: 8 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Modo" style={{ flexDirection: "row", gap: 6 }}>
        {options.map((option) => {
          const Icon = ICONS[houseModeKey(option)];
          const selected = mode.state === option;
          return (
            <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: unavailable }} disabled={unavailable}
              onPress={() => select(option)}
              style={{
                flex: 1, minHeight: 52, paddingVertical: 6, gap: 3, alignItems: "center", justifyContent: "center",
                borderRadius: RADIUS, borderWidth: 1, borderColor: selected ? "transparent" : c.line,
                backgroundColor: selected ? c.accent : c.inset, opacity: unavailable ? 0.45 : 1,
              }}>
              <Icon size={20} color={selected ? c.accentInk : c.muted} />
              <Text numberOfLines={1} style={[font(selected ? "600" : "400"), { fontSize: 11, color: selected ? c.accentInk : c.text2 }]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
      {note}
      {sheet}
    </Card>
  );
}

/** `.mode-dock`: on phones, once the card scrolls away, the modes stay at the bottom. */
export function ModeDock({ visible, bottom }: { visible: boolean; bottom: number }) {
  const { c } = useTheme();
  const { mode, options, select, unavailable, sheet } = useModes();
  if (!mode || !visible) return null;
  return (
    <View style={{ position: "absolute", left: 12, right: 12, bottom: bottom + 12 }} pointerEvents="box-none">
      <View accessibilityRole="radiogroup" accessibilityLabel="Modo de la casa"
        style={{
          flexDirection: "row", gap: 4, padding: 4, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: RADIUS,
          shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 12 },
        }}>
        {options.map((option) => {
          const Icon = ICONS[houseModeKey(option)];
          const selected = mode.state === option;
          return (
            <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected }} disabled={unavailable}
              onPress={() => select(option)}
              style={{ flex: 1, minHeight: 52, paddingVertical: 4, gap: 3, alignItems: "center", justifyContent: "center", borderRadius: RADIUS - 4, backgroundColor: selected ? c.accent : "transparent" }}>
              <Icon size={20} color={selected ? c.accentInk : c.muted} />
              <Text numberOfLines={1} style={[font(selected ? "600" : "400"), { fontSize: 11, color: selected ? c.accentInk : c.text2 }]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
      {sheet}
    </View>
  );
}
