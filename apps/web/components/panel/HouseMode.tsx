"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { houseModeKey, type HouseModeKey } from "@casa/core";
import { useVacation } from "@casa/core/react";
import { useModeEntity } from "./modeMock";
import { AwayDoorIcon, HomeIcon, MoonIcon, SuitcaseIcon, SunIcon, SunsetIcon } from "./icons";
import { VacationNote, VacationSheet } from "./Vacation";

const ICONS: Record<HouseModeKey, ComponentType<{ size?: number }>> = {
  day: SunIcon,
  home: HomeIcon,
  evening: SunsetIcon,
  night: MoonIcon,
  away: AwayDoorIcon,
  vacation: SuitcaseIcon,
  other: HomeIcon,
};

/** Current house mode as a stable key ("night", "away"…), or null if HA has no mode helper. */
export function useHouseMode(): HouseModeKey | null {
  const mode = useModeEntity().entity;
  if (!mode || mode.state === "unavailable" || mode.state === "unknown") return null;
  return houseModeKey(mode.state);
}

/** Mode selector. Renders nothing until the helpers exist in HA. */
export function HouseMode() {
  const { entity: mode, mocked, select } = useModeEntity();
  const vacation = useVacation();
  /** The vacation option being set up: choosing it asks for the return date first. */
  const [planning, setPlanning] = useState<string | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const [cardHidden, setCardHidden] = useState(false);

  // Phones: once the card scrolls out of view, a dock with the modes stays at the bottom.
  useEffect(() => {
    const card = cardRef.current;
    if (!card || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setCardHidden(!e!.isIntersecting), { threshold: 0 });
    io.observe(card);
    return () => io.disconnect();
  }, [mode !== undefined]);

  if (!mode) return null;
  const options = (mode.attributes.options as string[] | undefined) ?? [];
  const unavailable = mode.state === "unavailable";
  const vacationOption = options.find((o) => houseModeKey(o) === "vacation");
  const choose = (option: string) => {
    if (option === vacationOption && vacation.available) return setPlanning(option);
    if (mode.state !== option) void select(option);
  };

  const modeButtons = (variant: "card" | "dock") =>
    options.map((option) => {
      const Icon = ICONS[houseModeKey(option)];
      const selected = mode.state === option;
      return (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={selected}
          className={variant === "dock" ? "mode-dock__item" : "mode"}
          disabled={unavailable}
          onClick={() => choose(option)}
        >
          <Icon size={20} />
          <span>{option}</span>
        </button>
      );
    });

  return (
    <>
      <section aria-label="Modo de la casa" className="card house-mode" ref={cardRef}>
        {mocked && <span className="eyebrow house-mode__mock">Modo simulado</span>}
        <div className="house-mode__options" role="radiogroup" aria-label="Modo">
          {modeButtons("card")}
        </div>
        {vacation.active && vacationOption && <VacationNote vacation={vacation} onEdit={() => setPlanning(vacationOption)} />}
      </section>

      {/* Only shown on phones (CSS) and only while the card is off screen. */}
      <nav className={`mode-dock ${cardHidden ? "mode-dock--visible" : ""}`} aria-label="Modo de la casa" inert={!cardHidden}>
        <div className="mode-dock__inner" role="radiogroup" aria-label="Modo">
          {modeButtons("dock")}
        </div>
      </nav>

      {planning && <VacationSheet option={planning} vacation={vacation} onClose={() => setPlanning(null)} />}
    </>
  );
}
