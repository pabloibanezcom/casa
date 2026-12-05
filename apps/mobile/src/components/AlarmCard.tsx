import { useState } from "react";
import * as Haptics from "expo-haptics";
import { Alert, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { alarmArmed, alarmArmModes, alarmLabel, alarmNeedsCode, alarmPartial, isWrongCodeError, type HassEntity } from "@casa/core";
import { useCallService } from "@casa/core/react";
import { biometricsAvailable, forgetPin, hasSavedPin, readSavedPin, savePin } from "../alarmPin";
import { colors, ui } from "../theme";
import { ActionButton } from "./ActionButton";
import { Keypad } from "./Keypad";

/**
 * The alarm: connect in any mode the panel supports, disconnect with the PIN.
 * With a PIN saved behind Face ID, disconnecting asks for Face ID instead of the keypad.
 */
export function AlarmCard({ alarm }: { alarm: HassEntity }) {
  const callService = useCallService();
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const state = alarm.state;
  const on = alarmArmed(state) || state === "pending";
  const busy = ["arming", "disarming", "unavailable"].includes(state);
  const tint = !on ? colors.muted : alarmPartial(state) ? colors.sun : colors.warn;

  /** Resolves true when HA accepted it; throws HA's error otherwise. */
  const call = async (service: string, code?: string) => {
    await callService("alarm_control_panel", service, code ? { code } : {}, { entity_id: alarm.entity_id });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const offerFaceId = (pin: string) => {
    if (!biometricsAvailable()) return;
    void hasSavedPin().then((saved) => {
      if (saved) return;
      Alert.alert("¿Usar Face ID?", "Guarda el PIN en este iPhone para desconectar la alarma con Face ID.", [
        { text: "Ahora no", style: "cancel" },
        { text: "Usar Face ID", onPress: () => void savePin(pin).catch(() => {}) },
      ]);
    });
  };

  const start = async (service: string, needsCode: boolean) => {
    setError(null);
    if (!needsCode) return void call(service).catch(() => setError("No se pudo completar"));
    if (service === "alarm_disarm" && (await hasSavedPin())) {
      const pin = await readSavedPin();
      if (pin) {
        try {
          return await call(service, pin);
        } catch (e) {
          if (!isWrongCodeError(e)) return setError("No se pudo completar");
          // The PIN changed in the integration: forget it and ask for the new one.
          await forgetPin();
          setError("El PIN guardado ya no vale");
        }
      }
    }
    setPinFor(service);
  };

  const submitPin = async (pin: string) => {
    const service = pinFor!;
    try {
      await call(service, pin);
      setError(null);
      setPinFor(null);
      if (service === "alarm_disarm") offerFaceId(pin);
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(isWrongCodeError(e) ? "PIN incorrecto" : "No se pudo completar");
    }
  };

  return (
    <View style={ui.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <SymbolView name={on ? "shield.fill" : "shield.slash"} size={20} tintColor={tint} />
        <Text style={[ui.cardTitle, { flex: 1 }]}>Alarma</Text>
        <Text style={[ui.muted, on && { color: tint }]}>{alarmLabel(state)}</Text>
      </View>

      {state === "disarmed"
        ? alarmArmModes(alarm).map((m) => (
            <ActionButton key={m.service} icon="shield" label={m.label} sub={m.sub} disabled={busy}
              onPress={() => void start(m.service, alarmNeedsCode(alarm, true))} />
          ))
        : <ActionButton icon="shield.slash" label="Desconectar" disabled={busy} onPress={() => void start("alarm_disarm", alarmNeedsCode(alarm, false))} />}
      {error && !pinFor ? <Text style={ui.warn}>{error}</Text> : null}

      <Keypad
        visible={pinFor !== null}
        title="Alarma"
        action={pinFor === "alarm_disarm" ? "Desconectar" : "Conectar"}
        error={error}
        onSubmit={(pin) => void submitPin(pin)}
        onCancel={() => { setPinFor(null); setError(null); }}
      />
    </View>
  );
}
