"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CONDITION_LABELS, domainOf } from "@casa/core";
import { useEntities, useForecast, useHA } from "@casa/core/react";
import { degrees } from "@/lib/format";
import { ChevronRightIcon, CloseIcon, FloorIcon, WeatherIcon } from "./icons";

/** Outside now, the forecast and the indoor average per floor. Shared by the card, the phone line and its sheet. */
function useWeather() {
  const { session } = useHA();
  const entities = useEntities();
  const weatherId = useMemo(() => Object.keys(entities).find((id) => domainOf(id) === "weather"), [entities]);
  const weather = weatherId ? entities[weatherId] : undefined;
  const hourly = useForecast(weatherId, "hourly");
  const daily = useForecast(weatherId, "daily");

  const today = daily[0];
  const nextHours = hourly.filter((h) => Date.parse(h.datetime) > Date.now()).slice(0, 4);
  // Rain chances take a whole line, so only show them when something is actually expected.
  const anyRain = nextHours.some((h) => (h.precipitation_probability ?? 0) > 0);
  const todayKey = new Date().toDateString();
  const nextDays = daily.filter((d) => new Date(d.datetime).toDateString() !== todayKey && Date.parse(d.datetime) > Date.now()).slice(0, 4);
  const temp = weather?.attributes.temperature as number | undefined;

  // Indoor: average current_temperature of thermostats, per floor.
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
    const sorted = [...registries.floors].sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
    return sorted.slice(0, 2).map((f) => {
      const values = readings.get(f.floor_id) ?? [];
      return {
        id: f.floor_id,
        name: f.name,
        value: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
        count: values.length,
      };
    });
  }, [session, entities]);

  return { weather, temp, today, nextHours, anyRain, nextDays, floors };
}

/** Wall panel and desktop: the full card in the aside. */
export function WeatherCard() {
  return (
    <section aria-label="Tiempo" className="card weather">
      <WeatherBody />
    </section>
  );
}

/** Phones: one line under the date ("☾ 9° · Casa 23,2° / 22,6°"); tap for the forecast. */
export function WeatherLine() {
  const { weather, temp, floors } = useWeather();
  const [open, setOpen] = useState(false);
  const indoor = floors.filter((f) => f.value != null).map((f) => degrees(f.value!, 1));
  return (
    <>
      <button type="button" className="weather-line" aria-label="Ver el tiempo" onClick={() => setOpen(true)}>
        <WeatherIcon condition={weather?.state ?? "cloudy"} size={20} />
        <span className="weather-line__temp num">{temp != null ? degrees(temp) : "—"}</span>
        {indoor.length > 0 && <span className="weather-line__indoor num">· Casa {indoor.join(" / ")}</span>}
        <ChevronRightIcon />
      </button>
      {open && <WeatherSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function WeatherSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="blind" aria-label="Tiempo" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="blind__sheet">
        <header className="blind__head">
          <h3 className="blind__title">Tiempo</h3>
          <button type="button" className="round-btn" aria-label="Cerrar" onClick={() => ref.current?.close()}><CloseIcon /></button>
        </header>
        <div className="weather weather--sheet"><WeatherBody /></div>
      </div>
    </dialog>
  );
}

function WeatherBody() {
  const { weather, temp, today, nextHours, anyRain, nextDays, floors } = useWeather();
  return (
    <>
      <div className="weather__top">
        <div className="weather__now">
          <div className="eyebrow">Exterior</div>
          <div className="weather__main">
            <WeatherIcon condition={weather?.state ?? "cloudy"} />
            <span className="weather__temp display num">{temp != null ? degrees(temp) : "—"}</span>
          </div>
          <div className="weather__desc">
            {weather ? CONDITION_LABELS[weather.state] ?? weather.state : "Sin datos"}
            {today?.temperature != null && today.templow != null && ` · ${Math.round(today.temperature)}/${Math.round(today.templow)}°`}
          </div>
        </div>
        <div className="indoor" aria-label="Interior">
          {floors.map((f, i) => (
            <div key={f.id} className="indoor__row" title={f.count ? `Media de ${f.count} ${f.count === 1 ? "estancia" : "estancias"}` : undefined}>
              <FloorIcon storey={i} size={16} />
              <span className="indoor__name">{f.name}</span>
              <span className="indoor__value num">{f.value != null ? degrees(f.value, 1) : "—"}</span>
            </div>
          ))}
        </div>
      </div>

      {nextHours.length > 0 && (
        <div className="hours">
          {nextHours.map((h) => (
            <div key={h.datetime} className="hour">
              <span className="hour__t">{new Date(h.datetime).getHours()} h</span>
              <span className="hour__temp display num">{h.temperature != null ? degrees(h.temperature) : "—"}</span>
              {anyRain && <span className="hour__rain">{h.precipitation_probability != null ? `${h.precipitation_probability} %` : " "}</span>}
            </div>
          ))}
        </div>
      )}

      {nextDays.length > 0 && (
        <div className="hours days">
          {nextDays.map((d) => (
            <div key={d.datetime} className="hour">
              <span className="day__head">
                <span className="hour__t">{new Date(d.datetime).toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</span>
                <WeatherIcon condition={d.condition ?? "cloudy"} size={18} />
              </span>
              <span className="day__temps num">
                <span className="day__high">{d.temperature != null ? degrees(d.temperature) : "—"}</span>
                {d.templow != null && <span className="day__low">{degrees(d.templow)}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
