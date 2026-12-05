"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { HassEntity } from "@casa/core";
import { useCallService } from "@casa/core/react";
import { CloseIcon, ShieldIcon, ShieldOffIcon } from "./icons";

// AlarmControlPanelEntityFeature bits in Home Assistant.
const ARM_HOME = 1;
const ARM_AWAY = 2;
const ARM_NIGHT = 4;
const ARM_CUSTOM = 16;
const ARM_VACATION = 32;

const ARM_MODES = [
  { bit: ARM_AWAY, service: "alarm_arm_away", label: "Conectar total", sub: "Nadie en casa" },
  { bit: ARM_HOME, service: "alarm_arm_home", label: "Conectar parcial", sub: "Estáis en casa" },
  { bit: ARM_NIGHT, service: "alarm_arm_night", label: "Conectar noche", sub: "Para dormir" },
  { bit: ARM_VACATION, service: "alarm_arm_vacation", label: "Conectar vacaciones", sub: undefined },
  { bit: ARM_CUSTOM, service: "alarm_arm_custom_bypass", label: "Conectar personalizado", sub: undefined },
] as const;

export const alarmArmed = (state: string) => state.startsWith("armed_") || state === "triggered";

export function alarmLabel(state: string) {
  return state === "disarmed" ? "Desconectada"
    : state === "armed_away" ? "Conectada · total"
    : state === "armed_home" ? "Conectada · parcial"
    : state === "armed_night" ? "Conectada · noche"
    : state === "armed_vacation" ? "Conectada · vacaciones"
    : state === "armed_custom_bypass" ? "Conectada · personalizada"
    : state === "arming" ? "Conectando…"
    : state === "disarming" ? "Desconectando…"
    : state === "pending" ? "Entrada detectada"
    : state === "triggered" ? "¡Saltó la alarma!"
    : state === "unavailable" ? "Sin conexión"
    : state;
}

/**
 * The alarm: connect (arm) in any mode the panel supports, disconnect with the PIN when HA
 * asks for one. The PIN never leaves this dialog except in the service call.
 */
export function AlarmSheet({ alarm, onClose }: { alarm: HassEntity; onClose: () => void }) {
  const callService = useCallService();
  const ref = useRef<HTMLDialogElement>(null);
  const [pin, setPin] = useState("");
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const state = alarm.state;
  const features = Number(alarm.attributes.supported_features ?? 0);
  const needsCode = alarm.attributes.code_format != null;
  const armNeedsCode = needsCode && alarm.attributes.code_arm_required !== false;
  const busy = ["arming", "disarming", "unavailable"].includes(state);
  const disarmed = state === "disarmed";
  const target = { entity_id: alarm.entity_id };

  useEffect(() => { ref.current?.showModal(); }, []);

  const done = () => ref.current?.close();
  const run = async (service: string, code?: string) => {
    setError(null);
    try {
      await callService("alarm_control_panel", service, code ? { code } : {}, target);
      done();
    } catch (e) {
      setPin("");
      setError(e instanceof Error && /code|pin|c[oó]digo/i.test(e.message) ? "PIN incorrecto" : "No se pudo completar");
    }
  };
  const start = (service: string, withCode: boolean) => () => {
    if (!withCode) return void run(service);
    setPin("");
    setError(null);
    setPinFor(service);
  };

  return (
    <dialog ref={ref} className="blind" aria-label="Alarma" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="blind__sheet">
        <header className="blind__head">
          <div>
            <h3 className="blind__title">Alarma</h3>
            <p className={`blind__status${alarmArmed(state) || state === "pending" ? " warn" : ""}`}>{alarmLabel(state)}</p>
          </div>
          <button type="button" className="round-btn" aria-label="Cerrar" onClick={done}><CloseIcon /></button>
        </header>

        {pinFor ? (
          <Keypad
            pin={pin}
            error={error}
            label={pinFor === "alarm_disarm" ? "Desconectar" : "Conectar"}
            onChange={(p) => { setPin(p); setError(null); }}
            onCancel={() => setPinFor(null)}
            onSubmit={() => void run(pinFor, pin)}
          />
        ) : (
          <div className="lock-sheet__actions">
            {disarmed
              ? ARM_MODES.filter((m) => features & m.bit).map((m) => (
                  <Action key={m.service} icon={<ShieldIcon />} label={m.label} sub={m.sub} disabled={busy} onClick={start(m.service, armNeedsCode)} />
                ))
              : <Action icon={<ShieldOffIcon />} label="Desconectar" disabled={busy} onClick={start("alarm_disarm", needsCode)} />}
            {error && <p className="warn alarm__error">{error}</p>}
          </div>
        )}
      </div>
    </dialog>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

function Keypad({ pin, error, label, onChange, onCancel, onSubmit }: {
  pin: string; error: string | null; label: string;
  onChange: (pin: string) => void; onCancel: () => void; onSubmit: () => void;
}) {
  return (
    <div className="keypad">
      <p className={`keypad__dots${error ? " warn" : ""}`} aria-live="polite">
        {error ?? (pin ? "•".repeat(pin.length) : "Introduce el PIN")}
      </p>
      <div className="keypad__grid">
        {KEYS.map((k, i) =>
          k === "" ? <span key={i} /> : (
            <button key={i} type="button" className="keypad__key" aria-label={k === "⌫" ? "Borrar" : k}
              onClick={() => onChange(k === "⌫" ? pin.slice(0, -1) : (pin + k).slice(0, 12))}>
              {k}
            </button>
          ),
        )}
      </div>
      <div className="keypad__foot">
        <button type="button" className="keypad__btn" onClick={onCancel}>Cancelar</button>
        <button type="button" className="keypad__btn keypad__btn--go" disabled={!pin} onClick={onSubmit}>{label}</button>
      </div>
    </div>
  );
}

function Action({ icon, label, sub, disabled, onClick }: { icon: ReactNode; label: string; sub?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="lock-sheet__action" disabled={disabled} onClick={onClick}>
      <span className="lock-sheet__icon">{icon}</span>
      <span className="lock-sheet__text">
        <span className="lock-sheet__label">{label}</span>
        {sub && <span className="lock-sheet__sub">{sub}</span>}
      </span>
    </button>
  );
}
