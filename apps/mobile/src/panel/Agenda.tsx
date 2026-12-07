import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { createApiClient, dayLabel, time } from "@casa/core";
import { useAccessToken } from "@casa/core/react";
import { API_URL } from "../config";
import { CalendarIcon } from "../icons";
import { font, num, useTheme } from "../theme";
import { Card, Eyebrow } from "./ui";
import { useNow } from "./useNow";

interface CalendarEvent { id: string; title: string; start: string; allDay: boolean }

const REFRESH_MS = 10 * 60_000;

function useAgenda() {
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

  return { events, failed };
}

const startOf = (e: CalendarEvent) => new Date(e.allDay ? `${e.start}T00:00` : e.start);

/** The next event today: the next one with a time, else an all-day one. Null when there is none. */
function nextToday(events: CalendarEvent[] | null, now: Date) {
  const today = (events ?? []).filter((e) => dayLabel(startOf(e)) === "Hoy");
  return today.find((e) => !e.allDay && startOf(e) >= now) ?? today.find((e) => e.allDay) ?? null;
}

/** `.agenda-next`: on phones only today's next event, as a slim row; nothing when the day is clear. */
export function AgendaNext() {
  const { c } = useTheme();
  const { events } = useAgenda();
  const now = useNow();
  const next = nextToday(events, now);
  if (!next) return null;
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14 }}>
      <CalendarIcon color={c.accentText} />
      <Text style={[font("400"), num, { fontSize: 16, color: c.accentText }]}>{next.allDay ? "Hoy" : time(startOf(next))}</Text>
      <Text numberOfLines={1} style={[font("400"), { flex: 1, fontSize: 16, color: c.text }]}>{next.title}</Text>
    </Card>
  );
}

/** `.agenda`: the next events from the web backend's Google Calendar (wall panel layout). */
export function Agenda() {
  const { c } = useTheme();
  const { events, failed } = useAgenda();
  const groups = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of (events ?? []).slice(0, 8)) {
      const label = dayLabel(startOf(e));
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
