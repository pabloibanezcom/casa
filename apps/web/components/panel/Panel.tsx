"use client";

import { useHA } from "@casa/core/react";
import { Agenda } from "./Agenda";
import { Clock } from "./Clock";
import { HouseMode } from "./HouseMode";
import { NightScreen } from "./NightScreen";
import { PhonePanel } from "./PhonePanel";
import { Rooms } from "./Rooms";
import { StatusStrip } from "./StatusStrip";
import { ThemeProvider } from "./theme";
import { useMediaQuery } from "./useMediaQuery";
import { WeatherCard } from "./WeatherCard";

export function Panel() {
  const { status, error } = useHA();
  const phone = useMediaQuery("(max-width: 599px)");
  const problem = status === "error" ? error ?? "Sin conexión con Home Assistant" : null;

  return (
    <ThemeProvider>
      {(theme) => (
        <div className="panel" data-theme={theme}>
          {phone ? (
            <PhonePanel error={problem} />
          ) : (
            <>
              <aside className="panel__aside">
                <Clock />
                <HouseMode />
                <WeatherCard />
                <Agenda />
              </aside>
              <main className="panel__main">
                {problem && <p className="warn panel__error" style={{ margin: 0 }}>{problem}</p>}
                <StatusStrip />
                <Rooms />
              </main>
              <NightScreen />
            </>
          )}
        </div>
      )}
    </ThemeProvider>
  );
}
