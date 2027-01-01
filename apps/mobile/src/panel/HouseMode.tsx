import { useState, type ComponentType } from "react";
import * as Haptics from "expo-haptics";
import { Pressable, Text, View } from "react-native";
import { HOUSE_MODE_ENTITY, houseModeKey, type HassEntity, type HouseModeKey } from "@casa/core";
import { useCallService, useEntity, useVacation } from "@casa/core/react";
import { AwayDoorIcon, ChevronDownIcon, HomeIcon, MoonIcon, SuitcaseIcon, SunIcon, SunsetIcon } from "../icons";
import { font, RADIUS, useTheme } from "../theme";
import { Card, cardShadow, Sheet } from "./ui";
import { VacationNote, VacationSheet } from "./Vacation";

const ICONS: Record<HouseModeKey, ComponentType<{ size?: number; color?: string }>> = {
  day: SunIcon, home: HomeIcon, evening: SunsetIcon, night: MoonIcon, away: AwayDoorIcon, vacation: SuitcaseIcon, other: HomeIcon,
};

/** `onDone` runs once a mode is chosen or the vacation sheet closes. */
function useModes(onDone?: () => void) {
  const mode = useEntity(HOUSE_MODE_ENTITY);
  const callService = useCallService();
  const options = (mode?.attributes.options as string[] | undefined) ?? [];
  const vacation = useVacation();
  /** The vacation option being set up: choosing it asks for the return date first. */
  const [planning, setPlanning] = useState<string | null>(null);
  const vacationOption = options.find((o) => houseModeKey(o) === "vacation");
  const select = (option: string) => {
    if (option === vacationOption && vacation.available) return setPlanning(option);
    onDone?.();
    if (!mode || mode.state === option) return;
    void Haptics.selectionAsync();
    void callService("input_select", "select_option", { option }, { entity_id: mode.entity_id }).catch(() => {});
  };
  const sheet = planning && <VacationSheet option={planning} vacation={vacation} onClose={() => { setPlanning(null); onDone?.(); }} />;
  const note = vacation.active && vacationOption ? <VacationNote vacation={vacation} onEdit={() => setPlanning(vacationOption)} /> : null;
  return { mode, options, select, unavailable: mode?.state === "unavailable", sheet, note };
}

function ModeOptions({ mode, options, onSelect, tall }: { mode: HassEntity; options: string[]; onSelect: (option: string) => void; tall?: boolean }) {
  const { c } = useTheme();
  const unavailable = mode.state === "unavailable";
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Modo" style={{ flexDirection: "row", gap: 6 }}>
      {options.map((option) => {
        const Icon = ICONS[houseModeKey(option)];
        const selected = mode.state === option;
        return (
          <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: unavailable }} disabled={unavailable}
            onPress={() => onSelect(option)}
            style={{
              flex: 1, minHeight: tall ? 64 : 52, paddingVertical: 6, gap: 3, alignItems: "center", justifyContent: "center",
              borderRadius: RADIUS, borderWidth: 1, borderColor: selected ? "transparent" : c.line,
              backgroundColor: selected ? c.accent : c.inset, opacity: unavailable ? 0.45 : 1,
            }}>
            <Icon size={20} color={selected ? c.accentInk : c.muted} />
            <Text numberOfLines={1} style={[font(selected ? "600" : "400"), { fontSize: 11, color: selected ? c.accentInk : c.text2 }]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** `.house-mode`: the mode selector card. Renders nothing until the helper exists in HA. */
export function HouseMode() {
  const { mode, options, select, sheet, note } = useModes();
  if (!mode) return null;
  return (
    <Card style={{ paddingVertical: 10, paddingHorizontal: 12, gap: 8 }}>
      <ModeOptions mode={mode} options={options} onSelect={select} />
      {note}
      {sheet}
    </Card>
  );
}

/** `.mode-btn`: outside Inicio, the current mode in the view's header; tap to change it. */
export function ModeButton() {
  const { c, theme } = useTheme();
  const [open, setOpen] = useState(false);
  const { mode, options, select, unavailable, sheet, note } = useModes(() => setOpen(false));
  if (!mode) return null;
  const Icon = ICONS[houseModeKey(mode.state)];
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Modo de la casa: ${unavailable ? "sin conexión" : mode.state}. Cambiar`} disabled={unavailable}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 12, borderRadius: RADIUS, backgroundColor: c.surface, opacity: unavailable ? 0.45 : pressed ? 0.7 : 1 },
          theme === "light" && cardShadow,
        ]}>
        <Icon size={18} color={c.accentText} />
        <Text numberOfLines={1} style={[font("600"), { fontSize: 14, color: c.text }]}>{unavailable ? "—" : mode.state}</Text>
        <ChevronDownIcon size={14} color={c.muted} />
      </Pressable>
      {open && (
        // The vacation sheet opens from inside this one: iOS can't present a second modal while the first is closing.
        <Sheet title="Modo de la casa" bottom onClose={() => setOpen(false)}>
          <ModeOptions tall mode={mode} options={options} onSelect={select} />
          {note}
          {sheet}
        </Sheet>
      )}
    </>
  );
}
