"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { applianceStatus, domainOf, findAppliances, type ApplianceStatus, type HassEntity } from "@casa/core";
import { useEntities, useHA } from "@casa/core/react";
import { dayLabel, duration, time } from "@/lib/format";
import { AlarmSheet, alarmArmed, alarmLabel } from "./AlarmSheet";
import { LockIcon, LockOpenIcon, ShieldIcon, ShieldOffIcon } from "./icons";
import { batteryLow, LockSheet, lockLabel, useLockExtras } from "./LockSheet";
import { MusicStatusCard, useActivePlayers } from "./Music";
import { useNow } from "./useNow";

/** "What's happening now": music, running/finished appliances, the front door and the alarm. */
export function StatusStrip() {
  const { session } = useHA();
  const entities = useEntities();
  const now = useNow();

  const appliances = useMemo(() => (session ? findAppliances(session.registries) : []), [session]);
  const lock = useMemo(() => Object.values(entities).find((e) => domainOf(e.entity_id) === "lock"), [entities]);
  const alarm = useMemo(() => Object.values(entities).find((e) => domainOf(e.entity_id) === "alarm_control_panel"), [entities]);

  const players = useActivePlayers();
  const player = players.length > 0;
  const slots = Math.max(1, 3 - (lock ? 1 : 0) - (alarm ? 1 : 0) - (player ? 1 : 0));

  const active = appliances
    .map((a) => ({ a, status: applianceStatus(a, entities) }))
    .filter(({ status }) => status.kind !== "idle")
    .sort((x, y) => rank(x.status) - rank(y.status))
    .slice(0, slots);

  // Each card with its column weight: music and running appliances get more room.
  const cards: { el: ReactNode; wide: boolean; fit?: boolean }[] = [
    ...(player ? [{ el: <MusicStatusCard key="music" players={players} />, wide: true }] : []),
    ...active.map(({ a, status }) => ({
      el: <ApplianceCard key={a.deviceId} name={a.name} status={status} now={now} />,
      wide: status.kind === "running",
    })),
    ...(active.length === 0 && !player
      ? [{ el: <div key="idle" className="card status"><span className="status__title">Electrodomésticos</span><span className="status__sub">Nada en marcha</span></div>, wide: false }]
      : []),
    ...(lock ? [{ el: <LockButton key="lock" lock={lock} />, wide: false, fit: true }] : []),
    ...(alarm ? [{ el: <AlarmButton key="alarm" alarm={alarm} />, wide: false, fit: true }] : []),
  ];

  const columns = cards.map((c) => (c.fit ? "max-content" : c.wide && cards.length > 1 ? "1.6fr" : "1fr")).join(" ");

  return (
    // Columns go through a CSS variable so the stylesheet can stack them on phones.
    <section aria-label="En marcha" className="strip" style={{ "--strip-cols": columns } as CSSProperties}>
      {cards.map((c) => c.el)}
    </section>
  );
}

const rank = (s: ApplianceStatus) => (s.kind === "running" ? 0 : s.kind === "attention" ? 1 : 2);

function ApplianceCard({ name, status, now }: { name: string; status: ApplianceStatus; now: Date }) {
  if (status.kind === "running") {
    const title = status.program ? `${name} · ${status.program}` : name;
    const left = status.finishesAt ? status.finishesAt.getTime() - now.getTime() : null;
    return (
      <div className="card status status--wide">
        <div className="status__head">
          <span className="status__title">{title}</span>
          <span className="status__sub">
            {status.paused ? "En pausa" : status.progress != null ? `${status.progress} %` : "En marcha"}
            {left != null && left > 0 && ` · quedan ${duration(left)}`}
            {status.finishesAt && ` · ${time(status.finishesAt)}`}
          </span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={status.progress ?? undefined} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress__bar" style={{ width: `${status.progress ?? 0}%` }} />
        </div>
      </div>
    );
  }
  if (status.kind === "finished") {
    return (
      <div className="card status">
        <span className="status__title">{name}</span>
        <span className="status__line">
          <span className="ok">Terminado {sinceLabel(status.at, now)}</span>
          <span className="status__sub"> · listo para vaciar</span>
        </span>
      </div>
    );
  }
  return (
    <div className="card status">
      <span className="status__title">{name}</span>
      <span className="status__line warn">{status.kind === "attention" ? status.label : ""}</span>
    </div>
  );
}


/**
 * The front door as one button: red while locked. Tapping opens the door sheet
 * (lock, unlock, open the latch, Lock 'n' Go); the tile warns when the battery is low.
 */
function LockButton({ lock }: { lock: HassEntity }) {
  const [open, setOpen] = useState(false);
  const extras = useLockExtras(lock);
  const state = lock.state;
  const locked = state === "locked";
  const low = batteryLow(extras);
  const label = lockLabel(state);

  return (
    <>
      <button
        type="button"
        className="card status lock-btn"
        data-state={state}
        aria-haspopup="dialog"
        disabled={state === "unavailable"}
        onClick={() => setOpen(true)}
        aria-label={`Puerta: ${label}${low ? ". Batería baja" : ""}. Abrir control`}
      >
        <span className="lock-btn__icon">{locked ? <LockIcon /> : <LockOpenIcon />}</span>
        <span className="lock-btn__text">
          <span className="status__title">Puerta</span>
          <span className="status__line">
            {label}
            {low && <span className="warn lock-btn__batt"> · batería {extras.critical ? "crítica" : `${extras.battery} %`}</span>}
          </span>
        </span>
      </button>
      {open && <LockSheet lock={lock} extras={extras} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The alarm as one button, styled like the door: red while connected (armed). Tapping opens the alarm sheet. */
function AlarmButton({ alarm }: { alarm: HassEntity }) {
  const [open, setOpen] = useState(false);
  const state = alarm.state;
  const armed = alarmArmed(state) || state === "pending";
  // Red only when fully connected (or going off); partial modes use the amber accent.
  const partial = ["armed_home", "armed_night", "armed_custom_bypass"].includes(state);
  const label = alarmLabel(state);

  return (
    <>
      <button
        type="button"
        className="card status lock-btn"
        data-state={partial ? "partial" : armed ? "locked" : state}
        aria-haspopup="dialog"
        disabled={state === "unavailable"}
        onClick={() => setOpen(true)}
        aria-label={`Alarma: ${label}. Abrir control`}
      >
        <span className="lock-btn__icon">{armed ? <ShieldIcon /> : <ShieldOffIcon />}</span>
        <span className="lock-btn__text">
          <span className="status__title">Alarma</span>
          <span className="status__line">{label}</span>
        </span>
      </button>
      {open && <AlarmSheet alarm={alarm} onClose={() => setOpen(false)} />}
    </>
  );
}

/** "a las 17:58" today, "ayer a las 17:58" / "el lunes 12" otherwise. */
function sinceLabel(d: Date, now: Date, prefix = "a las") {
  const day = dayLabel(d, now);
  if (day === "Hoy") return `${prefix} ${time(d)}`;
  return `${day.toLowerCase()} · ${time(d)}`;
}
