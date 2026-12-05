import * as Haptics from "expo-haptics";
import { Text, View } from "react-native";
import { batteryLow, lockLabel, type HassEntity, type LockExtras } from "@casa/core";
import { useCallService } from "@casa/core/react";
import { DoorIcon, LockIcon, LockOpenIcon } from "../icons";
import { font, useTheme } from "../theme";
import { SheetAction } from "./SheetAction";
import { Sheet } from "./ui";
import { useConfirm } from "./useConfirm";

/** The front door: lock, unlock, open the latch and Lock 'n' Go. Opening actions need a second tap. */
export function LockSheet({ lock, extras, onClose }: { lock: HassEntity; extras: LockExtras; onClose: () => void }) {
  const { c } = useTheme();
  const callService = useCallService();
  const { armed, confirm } = useConfirm();
  const locked = lock.state === "locked";
  const busy = ["locking", "unlocking", "opening", "unavailable"].includes(lock.state);
  const target = { entity_id: lock.entity_id };
  const run = (domain: string, service: string, t = target) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void callService(domain, service, {}, t).catch(() => {});
    onClose();
  };

  const battery = extras.battery;
  const low = batteryLow(extras);
  const batteryText = extras.critical ? "Batería crítica" : battery !== null ? `Batería ${battery} %${extras.charging ? " · cargando" : ""}` : null;
  const confirmLabel = "Toca de nuevo para confirmar";

  return (
    <Sheet title="Puerta" status={lockLabel(lock.state)} onClose={onClose}>
      {batteryText && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={[font("400"), { fontSize: 14, color: low ? c.warn : c.text2 }]}>
            {batteryText}{low && !extras.critical ? " · conviene cargarla" : ""}
          </Text>
          {battery !== null && (
            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.inset, overflow: "hidden" }}>
              <View style={{ height: "100%", width: `${battery}%`, backgroundColor: low ? c.warn : c.accent }} />
            </View>
          )}
        </View>
      )}
      <View style={{ gap: 8 }}>
        {locked ? (
          <SheetAction icon={(col) => <LockOpenIcon color={col} />} label={armed === "unlock" ? confirmLabel : "Desbloquear"} armed={armed === "unlock"} disabled={busy}
            onPress={confirm("unlock", () => run("lock", "unlock"))} />
        ) : (
          <SheetAction icon={(col) => <LockIcon color={col} />} label="Cerrar con llave" disabled={busy} onPress={() => run("lock", "lock")} />
        )}
        <SheetAction icon={(col) => <DoorIcon color={col} />} label={armed === "open" ? confirmLabel : "Abrir puerta"} sub="Desbloquea y suelta el pestillo"
          armed={armed === "open"} disabled={busy} onPress={confirm("open", () => run("lock", "open"))} />
        {extras.lockNGo && (
          <SheetAction icon={(col) => <LockIcon color={col} />} label={armed === "lng" ? confirmLabel : "Lock 'n' Go"} sub="Abre y vuelve a cerrar al salir"
            armed={armed === "lng"} disabled={busy} onPress={confirm("lng", () => run("button", "press", { entity_id: extras.lockNGo! }))} />
        )}
      </View>
    </Sheet>
  );
}
