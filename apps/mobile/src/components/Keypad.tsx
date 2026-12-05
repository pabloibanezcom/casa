import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import { colors } from "../theme";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

/** PIN pad in a sheet. The PIN only leaves it through onSubmit. */
export function Keypad({ visible, title, action, error, onSubmit, onCancel }: {
  visible: boolean;
  title: string;
  action: string;
  error: string | null;
  onSubmit: (pin: string) => void;
  onCancel: () => void;
}) {
  const [pin, setPin] = useState("");
  const close = () => { setPin(""); onCancel(); };
  const submit = () => { const p = pin; setPin(""); onSubmit(p); };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={styles.sheet}>
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.dots, error && !pin ? styles.error : null]} accessibilityLiveRegion="polite">
          {pin ? "•".repeat(pin.length) : (error ?? "Introduce el PIN")}
        </Text>
        <View style={styles.grid}>
          {KEYS.map((k, i) =>
            k === "" ? <View key={i} style={styles.key} /> : (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={k === "⌫" ? "Borrar" : k}
                onPress={() => setPin((p) => (k === "⌫" ? p.slice(0, -1) : (p + k).slice(0, 12)))}
                style={({ pressed }) => [styles.key, styles.keyButton, pressed && styles.pressed]}
              >
                <Text style={styles.keyText}>{k}</Text>
              </Pressable>
            ),
          )}
        </View>
        <View style={styles.foot}>
          <Pressable accessibilityRole="button" onPress={close} style={[styles.btn, styles.cancel]}>
            <Text style={styles.btnText}>Cancelar</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!pin} onPress={submit} style={[styles.btn, styles.go, !pin && styles.disabled]}>
            <Text style={[styles.btnText, styles.goText]}>{action}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg, padding: 24, paddingTop: 32, alignItems: "center", gap: 24 },
  title: { color: colors.text, fontSize: 20, fontWeight: "600" },
  dots: { color: colors.text, fontSize: 22, letterSpacing: 6, minHeight: 30 },
  error: { color: colors.warn, letterSpacing: 0, fontSize: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", width: 288, gap: 16, justifyContent: "center" },
  key: { width: 80, height: 80 },
  keyButton: { borderRadius: 40, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  keyText: { color: colors.text, fontSize: 28, fontWeight: "300" },
  pressed: { opacity: 0.6 },
  foot: { flexDirection: "row", gap: 12, width: 288 },
  btn: { flex: 1, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cancel: { backgroundColor: colors.surface },
  go: { backgroundColor: colors.accent },
  goText: { color: colors.accentInk },
  btnText: { color: colors.text, fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.45 },
});
