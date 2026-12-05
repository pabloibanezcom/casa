import { useMemo } from "react";
import * as Haptics from "expo-haptics";
import { Text, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { batteryLow, lockExtras, lockLabel, type HassEntity } from "@casa/core";
import { useCallService, useEntities, useHA } from "@casa/core/react";
import { colors, ui } from "../theme";
import { ActionButton } from "./ActionButton";
import { useConfirm } from "./useConfirm";

/** The front door: lock, unlock, open the latch and Lock 'n' Go. Opening needs a second tap. */
export function DoorCard({ lock }: { lock: HassEntity }) {
  const { session } = useHA();
  const entities = useEntities();
  const callService = useCallService();
  const { armed, confirm } = useConfirm();
  const extras = useMemo(() => (session ? lockExtras(lock, session.registries, entities) : null), [session, lock, entities]);

  const locked = lock.state === "locked";
  const busy = ["locking", "unlocking", "opening", "unavailable"].includes(lock.state);
  const target = { entity_id: lock.entity_id };
  const run = (domain: string, service: string, t = target) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void callService(domain, service, {}, t).catch(() => {});
  };

  const low = extras ? batteryLow(extras) : false;
  const battery =
    !extras ? null
    : extras.critical ? "Batería crítica"
    : extras.battery !== null ? `Batería ${extras.battery} %${extras.charging ? " · cargando" : ""}`
    : null;

  return (
    <View style={ui.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <SymbolView name={locked ? "lock.fill" : "lock.open.fill"} size={20} tintColor={locked ? colors.text : colors.sun} />
        <Text style={[ui.cardTitle, { flex: 1 }]}>Puerta</Text>
        <Text style={ui.muted}>{lockLabel(lock.state)}</Text>
      </View>
      {battery && <Text style={[ui.muted, low && ui.warn]}>{battery}{low && !extras?.critical ? " · conviene cargarla" : ""}</Text>}

      {locked ? (
        <ActionButton icon="lock.open" label={armed === "unlock" ? "Toca de nuevo para confirmar" : "Desbloquear"} armed={armed === "unlock"} disabled={busy}
          onPress={confirm("unlock", () => run("lock", "unlock"))} />
      ) : (
        <ActionButton icon="lock" label="Cerrar con llave" disabled={busy} onPress={() => run("lock", "lock")} />
      )}
      <ActionButton icon="door.left.hand.open" label={armed === "open" ? "Toca de nuevo para confirmar" : "Abrir puerta"} sub="Desbloquea y suelta el pestillo"
        armed={armed === "open"} disabled={busy} onPress={confirm("open", () => run("lock", "open"))} />
      {extras?.lockNGo && (
        <ActionButton icon="figure.walk.departure" label={armed === "lng" ? "Toca de nuevo para confirmar" : "Lock 'n' Go"} sub="Abre y vuelve a cerrar al salir"
          armed={armed === "lng"} disabled={busy} onPress={confirm("lng", () => run("button", "press", { entity_id: extras.lockNGo! }))} />
      )}
    </View>
  );
}
