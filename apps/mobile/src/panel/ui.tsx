import { Children, isValidElement, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CloseIcon } from "../icons";
import { font, RADIUS, useTheme } from "../theme";

/** CSS `--shadow` (light theme only). */
export const cardShadow: ViewStyle = { shadowColor: "#18202a", shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } };

/** `.card` */
export function Card({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { c, theme } = useTheme();
  return (
    <View style={[{ backgroundColor: c.surface, borderRadius: RADIUS, padding: 20 }, theme === "light" && cardShadow, style]}>
      {children}
    </View>
  );
}

/** `.eyebrow` */
export function Eyebrow({ children, style }: { children: ReactNode; style?: StyleProp<any> }) {
  const { c } = useTheme();
  return <Text style={[font("400"), { fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: c.muted }, style]}>{children}</Text>;
}

/**
 * `.blind` dialog: a centred sheet over a dimmed backdrop, with a title, a status line and a
 * close button. Tapping the backdrop closes it, like the web dialog. `bottom` pins it to the
 * bottom edge (`.mode-sheet`).
 */
export function Sheet({ title, status, statusColor, bottom, onClose, children }: {
  title: string; status?: string; statusColor?: string; bottom?: boolean; onClose: () => void; children: ReactNode;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.backdrop, bottom && styles.backdropBottom]}>
        <Backdrop onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: c.surface }, bottom && [styles.sheetBottom, { paddingBottom: 18 + insets.bottom }]]}>
          <View style={[styles.head, bottom && { alignItems: "center" }]}>
            <View style={{ flex: 1 }}>
              <Text style={[font("600"), { fontSize: 18, color: c.text }]}>{title}</Text>
              {status ? <Text style={[font("400"), { fontSize: 14, marginTop: 2, color: statusColor ?? c.muted }]}>{status}</Text> : null}
            </View>
            <RoundButton label="Cerrar" onPress={onClose}><CloseIcon color={c.text} /></RoundButton>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** Tap outside to close. A sibling of the sheet, not its parent: a pressable parent hides the sheet's controls from VoiceOver. */
export function Backdrop({ onPress }: { onPress: () => void }) {
  return <Pressable style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} onPress={onPress} accessible={false} />;
}

/** `.round-btn` */
export function RoundButton({ label, onPress, disabled, children }: { label: string; onPress: () => void; disabled?: boolean; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ width: 48, height: 48, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 16 },
  sheet: {
    width: "100%", maxWidth: 440, borderRadius: RADIUS, padding: 18, gap: 16,
    shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 12 },
  },
  backdropBottom: { justifyContent: "flex-end", padding: 0 },
  sheetBottom: { maxWidth: undefined, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
});

/** CSS `grid-template-columns: repeat(n, 1fr)`: equal columns, each row as tall as its tallest cell, a short last row stays aligned. */
export function Grid({ columns, gap, align, children }: { columns: number; gap: number; align?: "stretch" | "flex-start"; children: ReactNode }) {
  const cells = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < cells.length; i += columns) rows.push(cells.slice(i, i + columns));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap, alignItems: align ?? "stretch" }}>
          {row.map((cell, i) => <View key={isValidElement(cell) && cell.key != null ? cell.key : i} style={{ flex: 1, minWidth: 0 }}>{cell}</View>)}
          {Array.from({ length: columns - row.length }, (_, i) => <View key={`pad${i}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}
