import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { degrees, findClimateSystem, isHeating, PRESET_LABELS, type ClimateZone, type HassEntities } from "@casa/core";
import { useCallService, useEntities, useHA } from "@casa/core/react";
import { AwayIcon, FlameIcon, LeafIcon, MinusIcon, PlusIcon, PowerIcon } from "../icons";
import { alpha, font, mix, num, RADIUS, useTheme } from "../theme";
import { Eyebrow } from "./ui";
import { useSetpoint } from "./useSetpoint";

export function useClimateSystem() {
  const { session } = useHA();
  return useMemo(() => (session ? findClimateSystem(session.registries) : null), [session]);
}

/** `.climate`: summary with the house-wide presets and away switch, then the zones per floor (2 columns on phones). */
export function Climate() {
  const { c } = useTheme();
  const { session } = useHA();
  const entities = useEntities();
  const callService = useCallService();
  const system = useClimateSystem();
  const [openId, setOpenId] = useState<string | null>(null);

  const floors = useMemo(() => {
    if (!session || !system) return [];
    const { registries } = session;
    const areas = new Map(registries.areas.map((a) => [a.area_id, a]));
    const floorList = [...registries.floors].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
    return [...floorList.map((f) => ({ id: f.floor_id as string | null, name: f.name })), { id: null, name: "Otras" }]
      .map((f) => ({
        ...f,
        zones: system.zones
          .filter((z) => (z.areaId ? areas.get(z.areaId)?.floor_id ?? null : null) === f.id)
          .map((z) => ({ zone: z, name: (z.areaId && areas.get(z.areaId)?.name) || String(entities[z.entityId]?.attributes.friendly_name ?? z.entityId) }))
          .sort((a, b) => a.name.localeCompare(b.name, "es")),
      }))
      .filter((f) => f.zones.length > 0);
  }, [session, system]);

  if (!system || system.zones.length === 0) {
    return <Text style={[font("400"), { color: c.muted, paddingVertical: 8, paddingHorizontal: 4 }]}>No hay termostatos en Home Assistant.</Text>;
  }

  const zoneIds = system.zones.map((z) => z.entityId);
  const heating = system.zones.filter((z) => isHeating(z, entities));
  const boilerOn = system.boilerDemand.some((id) => entities[id]?.state === "on");
  const away = system.away ? entities[system.away] : undefined;
  const awayOn = away?.state === "on";
  const presets = zoneIds.map((id) => entities[id]?.attributes.preset_mode).filter(Boolean);
  const allEco = presets.length > 0 && presets.every((p) => p === "eco");
  const allComfort = presets.length > 0 && presets.every((p) => p === "comfort");
  const supportsPresets = zoneIds.some((id) => (entities[id]?.attributes.preset_modes as string[] | undefined)?.includes("eco"));
  const setAllPresets = (preset: string) => void callService("climate", "set_preset_mode", { preset_mode: preset }, { entity_id: zoneIds }).catch(() => {});

  return (
    <View style={{ gap: 10 }}>
      <View style={{ backgroundColor: c.surface, borderRadius: RADIUS, padding: 12, gap: 10 }} accessibilityLabel="Resumen de calefacción">
        <View style={{ gap: 2 }}>
          <Text style={[font("600"), { fontSize: 16, color: c.text }]}>
            {awayOn ? "Modo ausente" : heating.length ? `Calentando ${heating.length} ${heating.length === 1 ? "zona" : "zonas"}` : "En reposo"}
          </Text>
          <Text numberOfLines={1} style={[font("400"), { fontSize: 13, color: c.muted }]}>
            {floorAverages(floors, entities)}
            {system.boilerDemand.length > 0 && ` · caldera ${boilerOn ? "en marcha" : "parada"}`}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          {supportsPresets && (
            <View style={{ flex: 1, flexDirection: "row", padding: 3, gap: 3, borderRadius: RADIUS, backgroundColor: c.inset, borderWidth: 1, borderColor: c.line }} accessibilityLabel="Modo de todas las zonas">
              <Segment selected={allComfort} onPress={() => setAllPresets("comfort")}>Confort</Segment>
              <Segment selected={allEco} onPress={() => setAllPresets("eco")} icon={(col) => <LeafIcon color={col} />}>Eco</Segment>
            </View>
          )}
          {away && (
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: awayOn }} disabled={away.state === "unavailable"}
              onPress={() => void callService("switch", "toggle", {}, { entity_id: away.entity_id }).catch(() => {})}
              style={{
                minHeight: 40, paddingHorizontal: 12, gap: 10, flexDirection: "row", alignItems: "center", borderRadius: RADIUS, borderWidth: 1,
                borderColor: awayOn ? "transparent" : c.line, backgroundColor: awayOn ? mix(c.accent, 14, c.inset) : c.inset,
              }}>
              <AwayIcon size={20} color={awayOn ? c.accentText : c.text2} />
              <Text style={[font("600"), { fontSize: 14, color: awayOn ? c.text : c.text2 }]}>Ausente</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        {floors.map((f) => (
          <View key={f.id ?? "none"} accessibilityLabel={f.name}>
            <Eyebrow style={{ marginTop: 4, marginHorizontal: 4, marginBottom: 8 }}>{f.name}</Eyebrow>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {f.zones.map(({ zone, name }) => (
                <View key={zone.entityId} style={{ width: "48%", flexGrow: 1, height: openId === zone.entityId ? undefined : 104, zIndex: openId === zone.entityId ? 10 : 0 }}>
                  <Zone zone={zone} name={name} entities={entities} open={openId === zone.entityId}
                    onToggle={() => setOpenId((id) => (id === zone.entityId ? null : zone.entityId))} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function Segment({ selected, onPress, icon, children }: { selected: boolean; onPress: () => void; icon?: (color: string) => React.ReactNode; children: string }) {
  const { c } = useTheme();
  const color = selected ? c.accentInk : c.text2;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={{ flex: 1, minHeight: 34, paddingHorizontal: 12, gap: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: RADIUS - 4, backgroundColor: selected ? c.accent : "transparent" }}>
      {icon?.(color)}
      <Text style={[font(selected ? "600" : "400"), { fontSize: 14, color }]}>{children}</Text>
    </Pressable>
  );
}

function floorAverages(floors: { name: string; zones: { zone: ClimateZone }[] }[], entities: HassEntities) {
  return floors
    .map((f) => {
      const temps = f.zones.map(({ zone }) => Number(entities[zone.entityId]?.attributes.current_temperature)).filter(Number.isFinite);
      return temps.length ? `${f.name} ${degrees(temps.reduce((a, b) => a + b, 0) / temps.length, 1)}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

/** `.zone`: tap to open the setpoint and the eco / power chips. On phones the open card grows in place. */
function Zone({ zone, name, entities, open, onToggle }: { zone: ClimateZone; name: string; entities: HassEntities; open: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const entity = entities[zone.entityId]!;
  const callService = useCallService();
  const setpoint = useSetpoint(entity);

  const unavailable = entity.state === "unavailable";
  const off = entity.state === "off";
  const heating = !off && isHeating(zone, entities);
  const current = Number(entity.attributes.current_temperature);
  const preset = entity.attributes.preset_mode as string | undefined;
  const presets = (entity.attributes.preset_modes as string[] | undefined) ?? [];
  const eco = preset === "eco";
  const setback = Number(entity.attributes.eco_setback);
  const demand = Number(entity.attributes.pulse_width_modulation);
  const canTurnOff = ((entity.attributes.hvac_modes as string[] | undefined) ?? []).includes("off");
  const state = unavailable ? "Sin conexión" : off ? "Apagado" : heating ? (Number.isFinite(demand) ? `${demand} %` : "Calentando") : preset === "away" ? "Ausente" : null;
  const stateColor = unavailable ? c.warn : heating ? c.sun : c.muted;

  return (
    <View style={{
      minHeight: "100%", backgroundColor: c.surface, borderRadius: RADIUS, borderWidth: 1, overflow: "hidden",
      borderColor: heating ? alpha(c.sun, 55) : open ? c.line : "transparent",
      ...(open ? { shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 12 } } : null),
    }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle}
        style={{ minHeight: 102, paddingVertical: 14, paddingHorizontal: 16, gap: 8, justifyContent: "space-between" }}>
        <Text numberOfLines={1} style={[font("600"), { fontSize: 16, color: c.text }]}>{name}</Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 8 }}>
          <Text style={[font("300", true), num, { fontSize: 34, lineHeight: 36, letterSpacing: -0.7, color: c.text, opacity: off || unavailable ? 0.45 : 1 }]}>
            {Number.isFinite(current) ? degrees(current, 1) : "—"}
          </Text>
          <View style={{ alignItems: "flex-end", gap: 2, flexShrink: 1 }}>
            {!off && setpoint.value != null && (
              <Text numberOfLines={1} style={[font("400"), num, { fontSize: 14, color: setpoint.pending ? c.accentText : c.muted }]}>→ {degrees(setpoint.value, 1)}</Text>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {heating && <FlameIcon size={14} color={c.sun} />}
              {eco && !heating && !off && <LeafIcon size={14} color={c.muted} />}
              {state && <Text style={[font("400"), { fontSize: 13, color: stateColor }]}>{state}</Text>}
            </View>
          </View>
        </View>
      </Pressable>

      {open && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 12, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, backgroundColor: c.inset, borderRadius: RADIUS, padding: 6 }}>
            <Round label={`Bajar objetivo de ${name}`} disabled={off || unavailable || !setpoint.canLower} onPress={setpoint.lower}><MinusIcon color={c.text} /></Round>
            <View style={{ alignItems: "center", gap: 2, flexShrink: 1 }}>
              <Text numberOfLines={1} style={[font("400"), { fontSize: 12, color: c.muted }]}>{eco && Number.isFinite(setback) ? `Objetivo · eco −${setback}°` : "Objetivo"}</Text>
              <Text style={[font("400", true), num, { fontSize: 22, color: setpoint.pending ? c.accentText : c.text }]}>{setpoint.value != null ? degrees(setpoint.value, 1) : "—"}</Text>
            </View>
            <Round label={`Subir objetivo de ${name}`} disabled={off || unavailable || !setpoint.canRaise} onPress={setpoint.raise}><PlusIcon color={c.text} /></Round>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {presets.includes("eco") && (
              <Chip selected={eco} disabled={off || unavailable} icon={(col) => <LeafIcon color={col} />} label={PRESET_LABELS.eco!}
                onPress={() => void callService("climate", "set_preset_mode", { preset_mode: eco ? "comfort" : "eco" }, { entity_id: zone.entityId }).catch(() => {})} />
            )}
            {canTurnOff && (
              <Chip selected={false} disabled={unavailable} icon={(col) => <PowerIcon color={col} />} label={off ? "Encender" : "Apagar"}
                onPress={() => void callService("climate", "set_hvac_mode", { hvac_mode: off ? "heat" : "off" }, { entity_id: zone.entityId }).catch(() => {})} />
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function Round({ label, disabled, onPress, children }: { label: string; disabled: boolean; onPress: () => void; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={{ width: 48, height: 48, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, opacity: disabled ? 0.35 : 1 }}>
      {children}
    </Pressable>
  );
}

/** `.chip` */
function Chip({ selected, disabled, icon, label, onPress }: { selected: boolean; disabled: boolean; icon: (color: string) => React.ReactNode; label: string; onPress: () => void }) {
  const { c } = useTheme();
  const color = selected ? c.accentInk : c.text2;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={{ flex: 1, minHeight: 44, paddingHorizontal: 12, gap: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: RADIUS, borderWidth: 1, borderColor: selected ? "transparent" : c.line, backgroundColor: selected ? c.accent : "transparent", opacity: disabled ? 0.4 : 1 }}>
      {icon(color)}
      <Text style={[font(selected ? "600" : "400"), { fontSize: 14, color }]}>{label}</Text>
    </Pressable>
  );
}
