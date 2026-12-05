import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { PanResponder, Pressable, ScrollView, Text, View, type LayoutChangeEvent } from "react-native";
import {
  brightnessPct, controlIcon, controlLevel, controlOn, controlStateText, degrees, domainOf, groupByFloor, isOutdoorIcon, roomModel,
  type ControlIconKey, type FloorGroup, type HassEntity, type RoomGroup,
} from "@casa/core";
import { useCallService, useEntities, useHA } from "@casa/core/react";
import { CONTROL_ORDER, ROOM_ORDER } from "../config";
import {
  BlindIcon, BulbIcon, CarIcon, DownlightIcon, FanIcon, FlameIcon, FloorIcon, GardenIcon, LedStripIcon, PendantIcon, PlafonIcon,
  PlanterIcon, PlugIcon, SpotsIcon, StringLightsIcon, TempIcon, TvIcon, WallLightIcon,
} from "../icons";
import { alpha, font, mix, num, RADIUS, useTheme } from "../theme";

const DOMAINS = ["light", "switch", "cover", "fan", "climate", "media_player"] as const;
/** Integrations whose switches are settings, not room controls (same as the web panel). */
const EXCLUDED_PLATFORMS = new Set(["home_connect", "tapo_control", "eufy_security"]);
const TAB_KEY = "casa.panel.floor";

const ICONS: Record<ControlIconKey, ComponentType<{ size?: number; color?: string }>> = {
  blind: BlindIcon, fan: FanIcon, tv: TvIcon, stringLights: StringLightsIcon, planter: PlanterIcon, plug: PlugIcon, car: CarIcon,
  ledStrip: LedStripIcon, downlight: DownlightIcon, plafon: PlafonIcon, spots: SpotsIcon, wallLight: WallLightIcon, pendant: PendantIcon, bulb: BulbIcon,
};

/** Floors from HA, and the selected one (kept per device, like the web's localStorage). */
export function useFloors() {
  const { session } = useHA();
  const floors = useMemo(
    () => (session ? groupByFloor(session.registries, session.entityAreas, { domains: DOMAINS, roomOrder: ROOM_ORDER, excludedPlatforms: EXCLUDED_PLATFORMS }) : []),
    [session],
  );
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { AsyncStorage.getItem(TAB_KEY).then(setSelected).catch(() => {}); }, []);
  const select = (id: string) => { setSelected(id); void AsyncStorage.setItem(TAB_KEY, id).catch(() => {}); };
  const floor = floors.find((f) => f.id === selected) ?? floors[0];
  return { floors, floor, select };
}

/** `.tabs`: the floor switcher, a segmented control that scrolls sideways on phones. */
export function FloorTabs({ floors, floor, select }: { floors: FloorGroup[]; floor?: FloorGroup; select: (id: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.bg, paddingVertical: 8, paddingHorizontal: 16, marginHorizontal: -16 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="Plantas"
        style={{ backgroundColor: c.surface, borderRadius: RADIUS }} contentContainerStyle={{ padding: 4, gap: 4, flexGrow: 1 }}>
        {floors.map((f, i) => {
          const active = f.id === floor?.id;
          const color = active ? c.accentInk : c.muted;
          return (
            <Pressable key={f.id} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => select(f.id)}
              style={{ flexGrow: 1, minHeight: 44, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: RADIUS - 4, backgroundColor: active ? c.accent : "transparent" }}>
              {isOutdoorIcon(f.icon) ? <GardenIcon color={color} /> : <FloorIcon storey={i} color={color} />}
              <Text style={[font(active ? "600" : "400"), { fontSize: 14, color: active ? c.accentInk : c.text2 }]}>{f.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** `.rooms`: the selected floor's room cards, one column on phones. */
export function RoomList({ floor }: { floor?: FloorGroup }) {
  const { c } = useTheme();
  const entities = useEntities();
  if (!floor) return <Text style={[font("400"), { color: c.muted, paddingVertical: 8, paddingHorizontal: 4 }]}>No hay estancias con dispositivos. Revisa las áreas en Home Assistant.</Text>;
  return (
    <View style={{ gap: 8 }} accessibilityLabel={`Estancias · ${floor.name}`}>
      {floor.rooms.map((room) => <Room key={room.id} room={room} entities={entities} />)}
    </View>
  );
}

function Room({ room, entities }: { room: RoomGroup; entities: Record<string, HassEntity | undefined> }) {
  const { c } = useTheme();
  const { climate, controls, blinds, summary } = roomModel(room, entities, CONTROL_ORDER);
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: RADIUS, paddingVertical: 12, paddingHorizontal: 14, gap: 8 }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={1} style={[font("600"), { fontSize: 16, color: c.text, marginRight: "auto", flexShrink: 1 }]}>{room.name}</Text>
          {climate && <RoomTemp entity={climate} />}
        </View>
        {summary.tone === "warn" && <Text style={[font("400"), { fontSize: 13, color: c.warn }]}>{summary.text}</Text>}
      </View>
      {controls.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {controls.map(({ entity, label }) => (
            <View key={entity.entity_id} style={{ width: "48.5%", flexGrow: 1 }}>
              <Control entity={entity} label={label} />
            </View>
          ))}
        </View>
      )}
      {blinds.length > 0 && (
        <View style={{ gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.line }}>
          {blinds.map(({ entity, label }) => <Control key={entity.entity_id} entity={entity} label={label} />)}
        </View>
      )}
    </View>
  );
}

function RoomTemp({ entity }: { entity: HassEntity }) {
  const { c } = useTheme();
  const current = Number(entity.attributes.current_temperature);
  const target = Number(entity.attributes.temperature);
  const off = entity.state === "off";
  const heating = !off && entity.attributes.hvac_action === "heating";
  const text = [font("400"), num, { fontSize: 15, color: c.text2 }];
  if (entity.state === "unavailable" || !Number.isFinite(current)) {
    return <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><TempIcon size={16} color={c.muted} /><Text style={text}>—</Text></View>;
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
      accessibilityLabel={`Temperatura ${degrees(current, 1)}${!off && Number.isFinite(target) ? `, objetivo ${degrees(target, 1)}` : ""}${heating ? ", calentando" : ""}`}>
      {heating ? <FlameIcon size={14} color={c.sun} /> : <TempIcon size={16} color={c.muted} />}
      <Text style={[text, font("600"), { color: c.text }]}>{degrees(current, 1)}</Text>
      {!off && Number.isFinite(target) && <Text style={[text, { color: heating ? c.sun : c.muted }]}>→ {degrees(target, 1)}</Text>}
      {off && <Text style={[text, { color: c.muted }]}>apagado</Text>}
    </View>
  );
}

const DRAG_THRESHOLD = 6;

/**
 * `.control` tile: icon, name and state, with a green fill for the level. Tap toggles;
 * on dimmable lights, dragging sideways sets the brightness (release near the left edge to switch off).
 */
function Control({ entity, label }: { entity: HassEntity; label: string }) {
  const { c } = useTheme();
  const callService = useCallService();
  const domain = domainOf(entity.entity_id);
  const unavailable = entity.state === "unavailable";
  const dimmable = domain === "light" && brightnessPct(entity) !== null;
  const [drag, setDrag] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const width = useRef(1);
  const startLevel = useRef(0);
  const dragRef = useRef<number | null>(null);

  useEffect(() => setPending(null), [entity.state, entity.attributes.brightness]);

  const level = drag ?? pending ?? controlLevel(entity);
  const lit = level > 0;
  const Icon = ICONS[controlIcon(entity)];
  const state = drag !== null ? `${drag} %` : controlStateText(entity);

  const toggle = () => {
    void Haptics.selectionAsync();
    const target = { entity_id: entity.entity_id };
    const service = domain === "cover" ? ["cover", "toggle"] : domain === "media_player" ? ["media_player", "toggle"] : ["homeassistant", "toggle"];
    void callService(service[0]!, service[1]!, {}, target).catch(() => {});
  };

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => dimmable && !unavailable && Math.abs(g.dx) > DRAG_THRESHOLD && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { startLevel.current = controlLevel(entity); },
    onPanResponderMove: (_, g) => {
      const v = Math.max(0, Math.min(100, Math.round(startLevel.current + (g.dx / width.current) * 100)));
      dragRef.current = v;
      setDrag(v);
    },
    onPanResponderRelease: () => {
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (d === null) return;
      const value = d < 3 ? 0 : d;
      setPending(value);
      void Haptics.selectionAsync();
      const target = { entity_id: entity.entity_id };
      void (value === 0 ? callService("light", "turn_off", {}, target) : callService("light", "turn_on", { brightness_pct: value }, target)).catch(() => {});
    },
    onPanResponderTerminate: () => { dragRef.current = null; setDrag(null); },
  }), [dimmable, unavailable, entity, callService]);

  const on = lit || controlOn(entity);
  return (
    <View {...pan.panHandlers} onLayout={(e: LayoutChangeEvent) => { width.current = e.nativeEvent.layout.width || 1; }}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on, disabled: unavailable }} accessibilityLabel={`${label}: ${state}`}
        disabled={unavailable} onPress={toggle}
        style={{
          minHeight: 56, paddingVertical: 8, paddingHorizontal: 12, gap: 10, flexDirection: "row", alignItems: "center",
          borderRadius: RADIUS, borderWidth: 1, borderColor: lit ? "transparent" : c.line, overflow: "hidden",
          backgroundColor: lit ? mix(c.accent, 14, c.inset) : c.inset, opacity: unavailable ? 0.45 : 1,
        }}>
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${level}%`, backgroundColor: alpha(c.accent, 45) }} />
        <Icon size={20} color={lit ? c.accentText : c.text2} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <Text numberOfLines={1} style={[font("600"), { fontSize: 14, color: lit ? c.text : c.text2 }]}>{label}</Text>
          <Text numberOfLines={1} style={[font("400"), { fontSize: 12, color: lit ? c.text2 : c.muted }]}>{state}</Text>
        </View>
      </Pressable>
    </View>
  );
}
