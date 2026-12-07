"use client";

import { useEffect, useMemo, useState } from "react";
import { createApiClient } from "@casa/core";
import { useAccessToken } from "@casa/core/react";
import { dayLabel, time } from "@/lib/format";
import { CalendarIcon } from "./icons";
import { useNow } from "./useNow";

interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  allDay: boolean;
}

const REFRESH_MS = 10 * 60_000;

function useAgenda() {
  const getAccessToken = useAccessToken();
  const api = useMemo(() => createApiClient({ baseUrl: "", getAccessToken }), [getAccessToken]);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      api.get<CalendarEvent[]>("/api/calendar?days=7").then(
        (e) => active && (setEvents(e), setFailed(false)),
        () => active && setFailed(true),
      );
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [api]);

  return { events, failed };
}

const startOf = (e: CalendarEvent) => new Date(e.allDay ? `${e.start}T00:00` : e.start);

/** The next event today: the next one with a time, else an all-day one. Null when there is none. */
export function nextToday(events: CalendarEvent[] | null, now: Date) {
  const today = (events ?? []).filter((e) => dayLabel(startOf(e)) === "Hoy");
  return today.find((e) => !e.allDay && startOf(e) >= now) ?? today.find((e) => e.allDay) ?? null;
}

/** Phones: only the next event today, as a slim row; nothing when the day is clear. */
export function AgendaNext() {
  const { events } = useAgenda();
  const now = useNow();
  const next = nextToday(events, now);
  if (!next) return null;
  return (
    <section aria-label="Próximo evento" className="card agenda-next">
      <CalendarIcon />
      <span className="event__time num">{next.allDay ? "Hoy" : time(startOf(next))}</span>
      <span className="event__title">{next.title}</span>
    </section>
  );
}

/** Wall panel and desktop: the next events of the week. */
export function Agenda() {
  const { events, failed } = useAgenda();
  const groups = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of (events ?? []).slice(0, 8)) {
      const label = dayLabel(startOf(e));
      map.set(label, [...(map.get(label) ?? []), e]);
    }
    return [...map];
  }, [events]);

  return (
    <section aria-label="Agenda" className="card agenda">
      {failed && !events && <p className="muted" style={{ margin: 0 }}>Calendario no conectado</p>}
      {events && groups.length === 0 && <p className="muted" style={{ margin: 0 }}>Nada en los próximos días</p>}
      {groups.map(([label, list]) => (
        <div key={label} style={{ display: "contents" }}>
          <div className="eyebrow agenda__day">{label}</div>
          {list.map((e) => (
            <div key={e.id} className={`event ${label === "Hoy" ? "event--today" : ""}`}>
              <span className="event__time num">{e.allDay ? "Día" : time(new Date(e.start))}</span>
              <span className="event__title">{e.title}</span>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
