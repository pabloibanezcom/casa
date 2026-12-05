import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { brightnessPct, controlRank, domainOf, groupByFloor, shortName, type HassEntity, type RoomGroup } from "@casa/core";
import { useCallService, useEntities, useHA } from "@casa/core/react";
import { CONTROL_ORDER, ROOM_ORDER } from "./config";
import { colors } from "./theme";

/** First step of the app: lights and switches, by floor and room. */
const DOMAINS = ["light", "switch"] as const;
/** Integrations whose switches are settings, not room controls (same as the web panel). */
const EXCLUDED_PLATFORMS = new Set(["home_connect", "tapo_control", "eufy_security"]);

export function RoomsScreen() {
  const { session, signOut } = useHA();
  const entities = useEntities();
  const insets = useSafeAreaInsets();

  const floors = useMemo(
    () =>
      session
        ? groupByFloor(session.registries, session.entityAreas, { domains: DOMAINS, roomOrder: ROOM_ORDER, excludedPlatforms: EXCLUDED_PLATFORMS })
        : [],
    [session],
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 16 }}>
      <Text style={styles.title}>Casa</Text>
      {floors.length === 0 && <Text style={styles.muted}>No hay estancias con luces. Revisa las áreas en Home Assistant.</Text>}
      {floors.map((floor) => (
        <View key={floor.id} style={styles.floor}>
          <Text style={styles.floorName}>{floor.name}</Text>
          {floor.rooms.map((room) => (
            <Room key={room.id} room={room} entities={entities} />
          ))}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => void signOut()} style={styles.signOut}>
        <Text style={styles.muted}>Cerrar sesión</Text>
      </Pressable>
    </ScrollView>
  );
}

function Room({ room, entities }: { room: RoomGroup; entities: Record<string, HassEntity> }) {
  const controls = room.entityIds
    .map((id) => entities[id])
    .filter((e): e is HassEntity => !!e)
    .map((e) => ({ entity: e, label: shortName(e, room.name) }))
    .sort((a, b) => controlRank(a.label, CONTROL_ORDER) - controlRank(b.label, CONTROL_ORDER));
  if (!controls.length) return null;
  const on = controls.filter((c) => c.entity.state === "on").length;

  return (
    <View style={styles.room}>
      <View style={styles.roomHeader}>
        <Text style={styles.roomName}>{room.name}</Text>
        <Text style={styles.muted}>{on ? `${on} encendida${on > 1 ? "s" : ""}` : "Todo apagado"}</Text>
      </View>
      <View style={styles.controls}>
        {controls.map((c) => (
          <Control key={c.entity.entity_id} entity={c.entity} label={c.label} />
        ))}
      </View>
    </View>
  );
}

function Control({ entity, label }: { entity: HassEntity; label: string }) {
  const callService = useCallService();
  const on = entity.state === "on";
  const unavailable = entity.state === "unavailable" || entity.state === "unknown";
  const level = domainOf(entity.entity_id) === "light" ? brightnessPct(entity) : null;
  const fill = on ? (level ?? 100) : 0;

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on, disabled: unavailable }}
      accessibilityLabel={label}
      disabled={unavailable}
      onPress={() => void callService("homeassistant", "toggle", {}, { entity_id: entity.entity_id }).catch(() => {})}
      style={({ pressed }) => [styles.pill, unavailable && styles.pillDisabled, pressed && styles.pillPressed]}
    >
      <View style={[styles.pillFill, { width: `${fill}%` }]} />
      <Text style={[styles.pillLabel, on && styles.pillLabelOn]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.pillState, on && styles.pillLabelOn]}>
        {unavailable ? "No disponible" : on ? (level !== null ? `${level} %` : "On") : "Off"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  title: { color: colors.text, fontSize: 32, fontWeight: "300", marginBottom: 8 },
  muted: { color: colors.muted, fontSize: 13 },
  floor: { marginTop: 16, gap: 12 },
  floorName: { color: colors.muted, fontSize: 13, fontWeight: "600", letterSpacing: 1, textTransform: "uppercase" },
  room: { backgroundColor: colors.surface, borderRadius: 18, padding: 14, gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  roomHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  roomName: { color: colors.text, fontSize: 18, fontWeight: "600" },
  controls: { gap: 8 },
  pill: {
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.inset,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  pillFill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.accent },
  pillPressed: { opacity: 0.8 },
  pillDisabled: { opacity: 0.45 },
  pillLabel: { color: colors.text, fontSize: 15, fontWeight: "500", flexShrink: 1 },
  pillState: { color: colors.muted, fontSize: 13, marginLeft: 8 },
  pillLabelOn: { color: colors.accentInk },
  signOut: { alignSelf: "center", marginTop: 32, padding: 12 },
});
