import { useState } from "react";
import * as Haptics from "expo-haptics";
import { Pressable, Text, View } from "react-native";
import {
  addMonths, DAY, HOUR, monthDays, RETURN_STEP, startOfWallDay, wallLongDay, wallMonth, wallShort, wallTime, WEEKDAYS,
} from "@casa/core";
import type { useVacation } from "@casa/core/react";
import { ChevronLeftIcon, ChevronRightIcon, MinusIcon, PlusIcon, SuitcaseIcon } from "../icons";
import { font, num, RADIUS, useTheme } from "../theme";
import { Grid, Sheet } from "./ui";

type Vacation = ReturnType<typeof useVacation>;

/** `.vacation-note`: the line under the modes while a vacation lasts. Tap to change the return. */
export function VacationNote({ vacation: v, onEdit }: { vacation: Vacation; onEdit: () => void }) {
  const { c } = useTheme();
  if (v.returnAt === null || v.normalAt === null) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onEdit}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingVertical: 6, paddingHorizontal: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: c.line, backgroundColor: c.inset }}>
      <SuitcaseIcon size={20} color={c.accentText} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={[font("600"), { fontSize: 14, color: c.text }]}>Vuelta: {wallShort(v.returnAt)}</Text>
        <Text style={[font("400"), { fontSize: 12, color: c.muted }]}>
          {v.normalAt > v.now ? `Clima normal desde: ${wallShort(v.normalAt)}` : "Clima en modo normal para la vuelta"}
        </Text>
      </View>
      <ChevronRightIcon color={c.accentText} />
    </Pressable>
  );
}

/** Asks for the return date and time, and how long before it the climate goes back to normal. */
export function VacationSheet({ option, vacation: v, onClose }: { option: string; vacation: Vacation; onClose: () => void }) {
  const { c } = useTheme();
  const [returnAt, setReturnAt] = useState(v.suggested);
  const [lead, setLead] = useState(v.lead);
  const [month, setMonth] = useState(() => addMonths(v.suggested, 0));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const today = startOfWallDay(v.now);
  const day = startOfWallDay(returnAt);
  const normalAt = returnAt - lead * HOUR;
  const past = returnAt <= v.now;

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await v.save(returnAt, lead, v.active ? undefined : option);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <Sheet title={v.active ? "Cambiar la vuelta" : "¿Cuándo vuelves?"} status={`${wallLongDay(returnAt)}, ${wallTime(returnAt)}`} onClose={onClose}>
      <View style={{ gap: 12, marginTop: -4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <InsetButton label="Mes anterior" onPress={month > today ? () => setMonth(addMonths(month, -1)) : undefined}><ChevronLeftIcon color={c.text} /></InsetButton>
          <Text accessibilityLiveRegion="polite" style={[font("600"), { fontSize: 16, color: c.text }]}>{wallMonth(month)}</Text>
          <InsetButton label="Mes siguiente" onPress={() => setMonth(addMonths(month, 1))}><ChevronRightIcon color={c.text} /></InsetButton>
        </View>
        <Grid columns={7} gap={2}>
          {WEEKDAYS.map((d) => <Text key={d} style={[font("400"), { fontSize: 12, lineHeight: 20, textAlign: "center", color: c.muted }]}>{d}</Text>)}
          {monthDays(month).map((d, i) => {
            if (d === null) return <View key={`pad${i}`} />;
            const selected = d === day;
            const disabled = d < today;
            return (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={wallLongDay(d)} accessibilityState={{ selected, disabled }} disabled={disabled}
                onPress={() => { void Haptics.selectionAsync(); setReturnAt(d + (returnAt - day)); }}
                style={{ height: 38, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", backgroundColor: selected ? c.accent : "transparent", opacity: disabled ? 0.35 : 1 }}>
                <Text style={[font(selected ? "600" : "400"), num, { fontSize: 15, color: selected ? c.accentInk : c.text }]}>{new Date(d).getUTCDate()}</Text>
              </Pressable>
            );
          })}
        </Grid>

        <Stepper label="Hora de vuelta" value={wallTime(returnAt)} what="hora"
          onLess={() => setReturnAt(day + (returnAt - day - RETURN_STEP + DAY) % DAY)} onMore={() => setReturnAt(day + (returnAt - day + RETURN_STEP) % DAY)} />
        <Stepper label="Clima normal" value={`${lead} h antes`} what="antelación"
          onLess={lead > 0 ? () => setLead(lead - 1) : undefined} onMore={lead < v.maxLead ? () => setLead(lead + 1) : undefined} />

        <Text style={[font("400"), { minHeight: 40, fontSize: 14, lineHeight: 20, color: past || failed ? c.warn : c.muted }]}>
          {failed ? "No se pudo guardar. Inténtalo otra vez."
            : past ? "Esa hora ya ha pasado."
            : normalAt <= v.now ? `Vuelves en menos de ${lead} h, así que el clima se queda en modo normal.`
            : `Uponor estará en ausente hasta: ${wallShort(normalAt)}. Si vuelves antes, pon Día.`}
        </Text>
        <Pressable accessibilityRole="button" disabled={saving || past} onPress={() => void save()}
          style={{ minHeight: 48, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, opacity: saving || past ? 0.4 : 1 }}>
          <Text style={[font("600"), { fontSize: 16, color: c.accentInk }]}>{v.active ? "Guardar" : "Activar vacaciones"}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

function InsetButton({ label, onPress, children }: { label: string; onPress?: () => void; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", backgroundColor: c.inset, opacity: !onPress ? 0.35 : pressed ? 0.7 : 1 })}>
      {children}
    </Pressable>
  );
}

function Stepper({ label, value, what, onLess, onMore }: { label: string; value: string; what: string; onLess?: () => void; onMore?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={[font("400"), { flex: 1, fontSize: 15, color: c.text2 }]}>{label}</Text>
      <InsetButton label={`Menos ${what}`} onPress={onLess}><MinusIcon size={18} color={c.text} /></InsetButton>
      <Text accessibilityLiveRegion="polite" style={[font("600"), num, { minWidth: 84, textAlign: "center", fontSize: 16, color: c.text }]}>{value}</Text>
      <InsetButton label={`Más ${what}`} onPress={onMore}><PlusIcon size={18} color={c.text} /></InsetButton>
    </View>
  );
}
