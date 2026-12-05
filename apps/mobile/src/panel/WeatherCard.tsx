import { useMemo } from "react";
import { Text, View } from "react-native";
import { CONDITION_LABELS, degrees, domainOf } from "@casa/core";
import { useEntities, useForecast, useHA } from "@casa/core/react";
import { FloorIcon, WeatherIcon } from "../icons";
import { font, num, useTheme } from "../theme";
import { Card, Eyebrow } from "./ui";

/** `.weather`: outside now, indoor average per floor, the next hours and days. */
export function WeatherCard() {
  const { c } = useTheme();
  const { session } = useHA();
  const entities = useEntities();
  const weatherId = useMemo(() => Object.keys(entities).find((id) => domainOf(id) === "weather"), [entities]);
  const weather = weatherId ? entities[weatherId] : undefined;
  const hourly = useForecast(weatherId, "hourly");
  const daily = useForecast(weatherId, "daily");

  const today = daily[0];
  const nextHours = hourly.filter((h) => Date.parse(h.datetime) > Date.now()).slice(0, 4);
  const anyRain = nextHours.some((h) => (h.precipitation_probability ?? 0) > 0);
  const todayKey = new Date().toDateString();
  const nextDays = daily.filter((d) => new Date(d.datetime).toDateString() !== todayKey && Date.parse(d.datetime) > Date.now()).slice(0, 4);
  const temp = weather?.attributes.temperature as number | undefined;

  const floors = useMemo(() => {
    if (!session) return [];
    const { registries, entityAreas } = session;
    const areaFloor = new Map(registries.areas.map((a) => [a.area_id, a.floor_id]));
    const readings = new Map<string, number[]>();
    for (const [entityId, areaId] of entityAreas) {
      if (domainOf(entityId) !== "climate") continue;
      const floorId = areaFloor.get(areaId);
      const value = Number(entities[entityId]?.attributes.current_temperature);
      if (!floorId) continue;
      const list = readings.get(floorId) ?? [];
      if (Number.isFinite(value)) list.push(value);
      readings.set(floorId, list);
    }
    return [...registries.floors].sort((a, b) => (a.level ?? 0) - (b.level ?? 0)).slice(0, 2).map((f) => {
      const values = readings.get(f.floor_id) ?? [];
      return { id: f.floor_id, name: f.name, value: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null };
    });
  }, [session, entities]);

  const t = (size: number, color = c.text) => ({ fontSize: size, color });

  return (
    <Card style={{ gap: 8, paddingVertical: 12, paddingHorizontal: 16 }}>
      <View style={{ flexDirection: "row", gap: 14 }}>
        <View style={{ justifyContent: "center", gap: 2, flexShrink: 0 }}>
          <Eyebrow>Exterior</Eyebrow>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <WeatherIcon condition={weather?.state ?? "cloudy"} size={28} />
            <Text style={[font("400", true), num, t(32), { lineHeight: 36 }]}>{temp != null ? degrees(temp) : "—"}</Text>
          </View>
          <Text numberOfLines={1} style={[font("400"), t(12, c.muted)]}>
            {weather ? CONDITION_LABELS[weather.state] ?? weather.state : "Sin datos"}
            {today?.temperature != null && today.templow != null && ` · ${Math.round(today.temperature)}/${Math.round(today.templow)}°`}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, justifyContent: "center", gap: 8, paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: c.line }}>
          {floors.map((f, i) => (
            <View key={f.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <FloorIcon storey={i} size={16} color={c.muted} />
              <Text numberOfLines={1} style={[font("400"), t(13, c.muted), { flex: 1 }]}>{f.name}</Text>
              <Text style={[font("500"), num, t(18)]}>{f.value != null ? degrees(f.value, 1) : "—"}</Text>
            </View>
          ))}
        </View>
      </View>

      {nextHours.length > 0 && (
        <View style={{ flexDirection: "row", gap: 6, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 }}>
          {nextHours.map((h) => (
            <View key={h.datetime} style={{ flex: 1, alignItems: "center" }}>
              <Text style={[font("400"), t(13, c.muted)]}>{new Date(h.datetime).getHours()} h</Text>
              <Text style={[font("400", true), num, t(16), { lineHeight: 19 }]}>{h.temperature != null ? degrees(h.temperature) : "—"}</Text>
              {anyRain && <Text style={[font("400"), t(12, c.info)]}>{h.precipitation_probability != null ? `${h.precipitation_probability} %` : " "}</Text>}
            </View>
          ))}
        </View>
      )}

      {nextDays.length > 0 && (
        <View style={{ flexDirection: "row", gap: 6, borderTopWidth: 1, borderTopColor: c.line, borderStyle: "dashed", paddingTop: 6 }}>
          {nextDays.map((d) => (
            <View key={d.datetime} style={{ flex: 1, alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={[font("400"), t(13, c.muted)]}>{new Date(d.datetime).toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</Text>
                <WeatherIcon condition={d.condition ?? "cloudy"} size={18} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
                <Text style={[font("500"), num, t(14)]}>{d.temperature != null ? degrees(d.temperature) : "—"}</Text>
                {d.templow != null && <Text style={[font("400"), num, t(13, c.muted)]}>{degrees(d.templow)}</Text>}
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
