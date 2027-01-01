"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { houseModeKey, type HassEntity, type HouseModeKey } from "@casa/core";
import { useVacation } from "@casa/core/react";
import { useModeEntity } from "./modeMock";
import { AwayDoorIcon, ChevronDownIcon, CloseIcon, HomeIcon, MoonIcon, SuitcaseIcon, SunIcon, SunsetIcon } from "./icons";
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

/** The modes, how to choose one, and the vacation sheet that choosing that mode opens first. */
function useModes() {
  const { entity: mode, mocked, select } = useModeEntity();
  const vacation = useVacation();
  /** The vacation option being set up: choosing it asks for the return date first. */
  const [planning, setPlanning] = useState<string | null>(null);
  const options = (mode?.attributes.options as string[] | undefined) ?? [];
  const vacationOption = options.find((o) => houseModeKey(o) === "vacation");
  const choose = (option: string) => {
    if (option === vacationOption && vacation.available) return setPlanning(option);
    if (mode?.state !== option) void select(option);
  };
  return {
    mode, mocked, options, choose,
    /** Set while a vacation lasts: opens the sheet to change the return. */
    editVacation: vacation.active && vacationOption ? () => setPlanning(vacationOption) : null,
    vacation,
    sheet: planning && <VacationSheet option={planning} vacation={vacation} onClose={() => setPlanning(null)} />,
  };
}

function ModeOptions({ mode, options, onChoose }: { mode: HassEntity; options: string[]; onChoose: (option: string) => void }) {
  return (
    <div className="house-mode__options" role="radiogroup" aria-label="Modo">
      {options.map((option) => {
        const Icon = ICONS[houseModeKey(option)];
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={mode.state === option}
            className="mode"
            disabled={mode.state === "unavailable"}
            onClick={() => onChoose(option)}
          >
            <Icon size={20} />
            <span>{option}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Mode selector. Renders nothing until the helpers exist in HA. */
export function HouseMode() {
  const { mode, mocked, options, choose, vacation, editVacation, sheet } = useModes();
  if (!mode) return null;
  return (
    <>
      <section aria-label="Modo de la casa" className="card house-mode">
        {mocked && <span className="eyebrow house-mode__mock">Modo simulado</span>}
        <ModeOptions mode={mode} options={options} onChoose={choose} />
        {editVacation && <VacationNote vacation={vacation} onEdit={editVacation} />}
      </section>
      {sheet}
    </>
  );
}

/** Phones, outside Inicio: the current mode in the view's header; tap to change it. */
export function ModeButton() {
  const { mode, options, choose, vacation, editVacation, sheet } = useModes();
  const [open, setOpen] = useState(false);
  if (!mode) return null;
  const Icon = ICONS[houseModeKey(mode.state)];
  const unavailable = mode.state === "unavailable";
  return (
    <>
      <button type="button" className="mode-btn" aria-haspopup="dialog" aria-label={`Modo de la casa: ${unavailable ? "sin conexión" : mode.state}. Cambiar`} disabled={unavailable} onClick={() => setOpen(true)}>
        <Icon size={18} />
        <span>{unavailable ? "—" : mode.state}</span>
        <ChevronDownIcon size={14} />
      </button>
      {open && (
        <ModeSheet onClose={() => setOpen(false)}>
          {(close) => (
            <>
              <ModeOptions mode={mode} options={options} onChoose={(option) => { close(); choose(option); }} />
              {editVacation && <VacationNote vacation={vacation} onEdit={() => { close(); editVacation(); }} />}
            </>
          )}
        </ModeSheet>
      )}
      {sheet}
    </>
  );
}

function ModeSheet({ onClose, children }: { onClose: () => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} className="blind mode-sheet" aria-label="Modo de la casa" onClose={onClose} onClick={(e) => { if (e.target === ref.current) close(); }}>
      <div className="blind__sheet">
        <header className="blind__head">
          <h3 className="blind__title">Modo de la casa</h3>
          <button type="button" className="round-btn" aria-label="Cerrar" onClick={close}><CloseIcon /></button>
        </header>
        {children(close)}
      </div>
    </dialog>
  );
}
