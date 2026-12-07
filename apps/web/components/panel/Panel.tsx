"use client";

import { useHA } from "@casa/core/react";
import { Agenda, AgendaNext } from "./Agenda";
import { Clock } from "./Clock";
import { HouseMode } from "./HouseMode";
import { NightScreen } from "./NightScreen";
import { Rooms } from "./Rooms";
import { StatusStrip } from "./StatusStrip";
import { ThemeProvider } from "./theme";
import { useMediaQuery } from "./useMediaQuery";
import { WeatherCard, WeatherLine } from "./WeatherCard";

export function Panel() {
  const { status, error } = useHA();
  // Phones keep the top short: a weather line and today's next event instead of the two cards.
  const phone = useMediaQuery("(max-width: 599px)");

  return (
    <ThemeProvider>
      {(theme) => (
        <div className="panel" data-theme={theme}>
          <aside className="panel__aside">
            <Clock />
            {phone ? (
              <>
                <WeatherLine />
                <AgendaNext />
                <HouseMode />
              </>
            ) : (
              <>
                <HouseMode />
                <WeatherCard />
                <Agenda />
              </>
            )}
          </aside>
          <main className="panel__main">
            {status === "error" && <p className="warn panel__error" style={{ margin: 0 }}>{error ?? "Sin conexión con Home Assistant"}</p>}
            <StatusStrip />
            <Rooms />
          </main>
          <NightScreen />
        </div>
      )}
    </ThemeProvider>
  );
}
