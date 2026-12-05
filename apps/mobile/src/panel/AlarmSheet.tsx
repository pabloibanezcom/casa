import { useState } from "react";
import * as Haptics from "expo-haptics";
import { Alert, Pressable, Text, View } from "react-native";
import { alarmArmed, alarmArmModes, alarmLabel, alarmNeedsCode, isWrongCodeError, type HassEntity } from "@casa/core";
import { useCallService } from "@casa/core/react";
import { biometricsAvailable, forgetPin, hasSavedPin, readSavedPin, savePin } from "../alarmPin";
import { ShieldIcon, ShieldOffIcon } from "../icons";
import { font, RADIUS, useTheme } from "../theme";
import { SheetAction } from "./SheetAction";
import { Sheet } from "./ui";

/**
 * The alarm sheet, as on the web: connect in any supported mode, disconnect with the PIN.
 * iOS only: once typed, the PIN can be kept behind Face ID so disconnecting skips the keypad.
 */
export function AlarmSheet({ alarm, onClose }: { alarm: HassEntity; onClose: () => void }) {
  const { c } = useTheme();
  const callService = useCallService();
  const [pin, setPin] = useState("");
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const state = alarm.state;
  const busy = ["arming", "disarming", "unavailable"].includes(state);
  const call = (service: string, code?: string) =>
    callService("alarm_control_panel", service, code ? { code } : {}, { entity_id: alarm.entity_id });

  const finish = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const offerFaceId = (code: string) => {
    if (!biometricsAvailable()) return;
    void hasSavedPin().then((saved) => {
      if (saved) return;
      Alert.alert("¿Usar Face ID?", "Guarda el PIN en este iPhone para desconectar la alarma con Face ID.", [
        { text: "Ahora no", style: "cancel" },
        { text: "Usar Face ID", onPress: () => void savePin(code).catch(() => {}) },
      ]);
    });
  };

  const run = async (service: string, code?: string) => {
    setError(null);
    try {
      await call(service, code);
      if (code && service === "alarm_disarm") offerFaceId(code);
      finish();
    } catch (e) {
      setPin("");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(isWrongCodeError(e) ? "PIN incorrecto" : "No se pudo completar");
    }
  };

  const start = async (service: string, withCode: boolean) => {
    setError(null);
    if (!withCode) return void run(service);
    if (service === "alarm_disarm" && (await hasSavedPin())) {
      const saved = await readSavedPin();
      if (saved) {
        try {
          await call(service, saved);
          return finish();
        } catch (e) {
          if (!isWrongCodeError(e)) return setError("No se pudo completar");
          await forgetPin();
          setError("El PIN guardado ya no vale");
        }
      }
    }
    setPin("");
    setPinFor(service);
  };

  const warn = alarmArmed(state) || state === "pending";
  return (
    <Sheet title="Alarma" status={alarmLabel(state)} statusColor={warn ? c.warn : undefined} onClose={onClose}>
      {pinFor ? (
        <Keypad
          pin={pin}
          error={error}
          label={pinFor === "alarm_disarm" ? "Desconectar" : "Conectar"}
          onChange={(p) => { setPin(p); setError(null); }}
          onCancel={() => { setPinFor(null); setError(null); }}
          onSubmit={() => void run(pinFor, pin)}
        />
      ) : (
        <View style={{ gap: 8 }}>
          {state === "disarmed"
            ? alarmArmModes(alarm).map((m) => (
                <SheetAction key={m.service} icon={(col) => <ShieldIcon color={col} />} label={m.label} sub={m.sub} disabled={busy}
                  onPress={() => void start(m.service, alarmNeedsCode(alarm, true))} />
              ))
            : <SheetAction icon={(col) => <ShieldOffIcon color={col} />} label="Desconectar" disabled={busy}
                onPress={() => void start("alarm_disarm", alarmNeedsCode(alarm, false))} />}
          {error && <Text style={[font("400"), { fontSize: 14, color: c.warn }]}>{error}</Text>}
        </View>
      )}
    </Sheet>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

/** `.keypad` */
function Keypad({ pin, error, label, onChange, onCancel, onSubmit }: {
  pin: string; error: string | null; label: string;
  onChange: (pin: string) => void; onCancel: () => void; onSubmit: () => void;
}) {
  const { c } = useTheme();
  const btn = { minHeight: 48, borderRadius: RADIUS, borderWidth: 1, alignItems: "center" as const, justifyContent: "center" as const, flex: 1 };
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityLiveRegion="polite" style={[font("400"), { minHeight: 28, textAlign: "center" },
        error ? { fontSize: 15, color: c.warn } : { fontSize: 22, letterSpacing: 6, color: c.text2 }]}>
        {error ?? (pin ? "•".repeat(pin.length) : "Introduce el PIN")}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {KEYS.map((k, i) => (
          <View key={i} style={{ width: "31.5%", flexGrow: 1 }}>
            {k === "" ? null : (
              <Pressable accessibilityRole="button" accessibilityLabel={k === "⌫" ? "Borrar" : k}
                onPress={() => onChange(k === "⌫" ? pin.slice(0, -1) : (pin + k).slice(0, 12))}
                style={({ pressed }) => ({ minHeight: 56, borderRadius: RADIUS, borderWidth: 1, borderColor: c.line, backgroundColor: c.inset, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                <Text style={[font("600"), { fontSize: 22, color: c.text }]}>{k}</Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={onCancel} style={[btn, { borderColor: c.line }]}>
          <Text style={[font("600"), { fontSize: 16, color: c.text }]}>Cancelar</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!pin} onPress={onSubmit} style={[btn, { borderColor: "transparent", backgroundColor: c.accent, opacity: pin ? 1 : 0.4 }]}>
          <Text style={[font("600"), { fontSize: 16, color: c.accentInk }]}>{label}</Text>
        </Pressable>
      </View>
    </View>
  );
}
