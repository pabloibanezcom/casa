"use client";

import { useEffect, useRef, useState } from "react";
import {
  addMonths, DAY, HOUR, monthDays, RETURN_STEP, startOfWallDay, wallLongDay, wallMonth, wallShort, wallTime, WEEKDAYS,
} from "@casa/core";
import type { useVacation } from "@casa/core/react";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, MinusIcon, PlusIcon, SuitcaseIcon } from "./icons";

type Vacation = ReturnType<typeof useVacation>;

/** The line under the modes while a vacation lasts, whatever mode the evening cycle is in. Tap to change the return. */
export function VacationNote({ vacation: v, onEdit }: { vacation: Vacation; onEdit: () => void }) {
  if (v.returnAt === null || v.normalAt === null) return null;
  return (
    <button type="button" className="vacation-note" onClick={onEdit}>
      <SuitcaseIcon size={20} />
      <span className="vacation-note__text">
        <span className="vacation-note__title">Vuelta: {wallShort(v.returnAt)}</span>
        <span className="vacation-note__sub">
          {v.normalAt > v.now ? `Clima normal desde: ${wallShort(v.normalAt)}` : "Clima en modo normal para la vuelta"}
        </span>
      </span>
      <ChevronRightIcon />
    </button>
  );
}

/** Asks for the return date and time, and how long before it the climate goes back to normal. */
export function VacationSheet({ option, vacation: v, onClose }: { option: string; vacation: Vacation; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [returnAt, setReturnAt] = useState(v.suggested);
  const [lead, setLead] = useState(v.lead);
  const [month, setMonth] = useState(() => addMonths(v.suggested, 0));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { ref.current?.showModal(); }, []);

  const today = startOfWallDay(v.now);
  const day = startOfWallDay(returnAt);
  const normalAt = returnAt - lead * HOUR;
  const past = returnAt <= v.now;

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await v.save(returnAt, lead, v.active ? undefined : option);
      ref.current?.close();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} className="blind" aria-label="Vacaciones" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="blind__sheet vacation">
        <header className="blind__head">
          <div>
            <h3 className="blind__title">{v.active ? "Cambiar la vuelta" : "¿Cuándo vuelves?"}</h3>
            <p className="blind__status">{wallLongDay(returnAt)}, {wallTime(returnAt)}</p>
          </div>
          <button type="button" className="round-btn" aria-label="Cerrar" onClick={() => ref.current?.close()}><CloseIcon /></button>
        </header>

        <div className="vacation__month">
          <button type="button" className="round-btn" aria-label="Mes anterior" disabled={month <= today} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeftIcon /></button>
          <span aria-live="polite">{wallMonth(month)}</span>
          <button type="button" className="round-btn" aria-label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))}><ChevronRightIcon /></button>
        </div>
        <div className="vacation__grid">
          {WEEKDAYS.map((d) => <span key={d} className="vacation__weekday" aria-hidden="true">{d}</span>)}
          {monthDays(month).map((d, i) => d === null ? <span key={`pad${i}`} /> : (
            <button key={d} type="button" className="vacation__day num" aria-label={wallLongDay(d)} aria-pressed={d === day} disabled={d < today}
              onClick={() => setReturnAt(d + (returnAt - day))}>
              {new Date(d).getUTCDate()}
            </button>
          ))}
        </div>

        <Stepper label="Hora de vuelta" value={wallTime(returnAt)} what="hora"
          onLess={() => setReturnAt(day + (returnAt - day - RETURN_STEP + DAY) % DAY)} onMore={() => setReturnAt(day + (returnAt - day + RETURN_STEP) % DAY)} />
        <Stepper label="Clima normal" value={`${lead} h antes`} what="antelación"
          onLess={lead > 0 ? () => setLead(lead - 1) : undefined} onMore={lead < v.maxLead ? () => setLead(lead + 1) : undefined} />

        <p className={`vacation__summary${past || failed ? " warn" : ""}`}>
          {failed ? "No se pudo guardar. Inténtalo otra vez."
            : past ? "Esa hora ya ha pasado."
            : normalAt <= v.now ? `Vuelves en menos de ${lead} h, así que el clima se queda en modo normal.`
            : `Uponor estará en ausente hasta: ${wallShort(normalAt)}. Si vuelves antes, pon Día.`}
        </p>
        <button type="button" className="keypad__btn keypad__btn--go" disabled={saving || past} onClick={() => void save()}>
          {v.active ? "Guardar" : "Activar vacaciones"}
        </button>
      </div>
    </dialog>
  );
}

function Stepper({ label, value, what, onLess, onMore }: { label: string; value: string; what: string; onLess?: () => void; onMore?: () => void }) {
  return (
    <div className="vacation__row">
      <span>{label}</span>
      <button type="button" className="round-btn" aria-label={`Menos ${what}`} disabled={!onLess} onClick={onLess}><MinusIcon size={18} /></button>
      <span className="vacation__value num" aria-live="polite">{value}</span>
      <button type="button" className="round-btn" aria-label={`Más ${what}`} disabled={!onMore} onClick={onMore}><PlusIcon size={18} /></button>
    </div>
  );
}
