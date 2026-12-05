import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { createApiClient, dayLabel, time } from "@casa/core";
import { useAccessToken } from "@casa/core/react";
import { API_URL } from "../config";
import { font, num, useTheme } from "../theme";
import { Card, Eyebrow } from "./ui";

interface CalendarEvent { id: string; title: string; start: string; allDay: boolean }

const REFRESH_MS = 10 * 60_000;

/** `.agenda`: the next events from the web backend's Google Calendar. */
export function Agenda() {
  const { c } = useTheme();
  const getAccessToken = useAccessToken();
  const api = useMemo(() => createApiClient({ baseUrl: API_URL, getAccessToken }), [getAccessToken]);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      api.get<CalendarEvent[]>("/api/calendar?days=7").then(
        (e) => { if (active) { setEvents(e); setFailed(false); } },
        () => { if (active) setFailed(true); },
      );
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => { active = false; clearInterval(id); };
  }, [api]);

  const groups = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of (events ?? []).slice(0, 8)) {
      const label = dayLabel(new Date(e.allDay ? `${e.start}T00:00` : e.start));
      map.set(label, [...(map.get(label) ?? []), e]);
    }
    return [...map];
  }, [events]);

  const muted = [font("400"), { fontSize: 16, color: c.muted }];
  return (
    <Card style={{ gap: 10, paddingVertical: 14, paddingHorizontal: 16 }}>
      {failed && !events && <Text style={muted}>Calendario no conectado</Text>}
      {events && groups.length === 0 && <Text style={muted}>Nada en los próximos días</Text>}
      {groups.map(([label, list], gi) => (
        <View key={label} style={{ gap: 10, marginTop: gi === 0 ? 0 : 6 }}>
          <Eyebrow>{label}</Eyebrow>
          {list.map((e) => (
            <View key={e.id} style={{ flexDirection: "row", gap: 12, alignItems: "baseline" }}>
              <Text style={[font("400"), num, { width: 48, fontSize: 16, color: label === "Hoy" ? c.accentText : c.text2 }]}>{e.allDay ? "Día" : time(new Date(e.start))}</Text>
              <Text numberOfLines={1} style={[font("400"), { flex: 1, fontSize: 16, color: c.text }]}>{e.title}</Text>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}
