import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { alarmArmed, alarmLabel, alarmPartial, applianceStatus, batteryLow, dayLabel, domainOf, duration, findAppliances, lockExtras, lockLabel, time, type ApplianceStatus, type HassEntity } from "@casa/core";
import { useEntities, useHA } from "@casa/core/react";
import { LockIcon, LockOpenIcon, ShieldIcon, ShieldOffIcon } from "../icons";
import { font, mix, alpha, RADIUS, useTheme } from "../theme";
import { AlarmSheet } from "./AlarmSheet";
import { LockSheet } from "./LockSheet";
import { MusicStatusCard, useActivePlayers } from "./Music";
import { useNow } from "./useNow";

/** `.strip`: "what's happening now". On phones the door and the alarm sit side by side, above the rest. */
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

  return (
    <View style={{ gap: 10 }} accessibilityLabel="En marcha">
      {(lock || alarm) && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          {lock && <View style={{ flex: 1 }}><LockButton lock={lock} /></View>}
          {alarm && <View style={{ flex: 1 }}><AlarmButton alarm={alarm} /></View>}
        </View>
      )}
      {player && <MusicStatusCard players={players} />}
      {active.map(({ a, status }) => <ApplianceCard key={a.deviceId} name={a.name} status={status} now={now} />)}
      {active.length === 0 && !player && (
        <StatusCard>
          <Title>Electrodomésticos</Title>
          <Sub>Nada en marcha</Sub>
        </StatusCard>
      )}
    </View>
  );
}

const rank = (s: ApplianceStatus) => (s.kind === "running" ? 0 : s.kind === "attention" ? 1 : 2);

function StatusCard({ children, gap = 2 }: { children: React.ReactNode; gap?: number }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: RADIUS, paddingVertical: 10, paddingHorizontal: 14, gap, justifyContent: "center" }}>{children}</View>;
}
function Title({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return <Text numberOfLines={1} style={[font("600"), { fontSize: 14, color: c.text }]}>{children}</Text>;
}
function Sub({ children, color }: { children: React.ReactNode; color?: string }) {
  const { c } = useTheme();
  return <Text numberOfLines={1} style={[font("400"), { fontSize: 13, color: color ?? c.muted }]}>{children}</Text>;
}

function ApplianceCard({ name, status, now }: { name: string; status: ApplianceStatus; now: Date }) {
  const { c } = useTheme();
  if (status.kind === "running") {
    const title = status.program ? `${name} · ${status.program}` : name;
    const left = status.finishesAt ? status.finishesAt.getTime() - now.getTime() : null;
    return (
      <StatusCard gap={8}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <View style={{ flexShrink: 1 }}><Title>{title}</Title></View>
          <Sub>
            {status.paused ? "En pausa" : status.progress != null ? `${status.progress} %` : "En marcha"}
            {left != null && left > 0 && ` · quedan ${duration(left)}`}
            {status.finishesAt && ` · ${time(status.finishesAt)}`}
          </Sub>
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.line, overflow: "hidden" }} accessibilityRole="progressbar">
          <View style={{ height: "100%", width: `${status.progress ?? 0}%`, backgroundColor: c.info, borderRadius: 4 }} />
        </View>
      </StatusCard>
    );
  }
  if (status.kind === "finished") {
    const day = dayLabel(status.at, now);
    const since = day === "Hoy" ? `a las ${time(status.at)}` : `${day.toLowerCase()} · ${time(status.at)}`;
    return (
      <StatusCard>
        <Title>{name}</Title>
        <Text numberOfLines={1} style={[font("400"), { fontSize: 13 }]}>
          <Text style={{ color: c.ok }}>Terminado {since}</Text>
          <Text style={{ color: c.muted }}> · listo para vaciar</Text>
        </Text>
      </StatusCard>
    );
  }
  return (
    <StatusCard>
      <Title>{name}</Title>
      <Sub color={c.warn}>{status.kind === "attention" ? status.label : ""}</Sub>
    </StatusCard>
  );
}

/** `.lock-btn`: one big button; red while locked (amber for a partly connected alarm). */
function StateButton({ tone, icon, title, line, extra, disabled, label, onPress }: {
  tone: "off" | "red" | "amber"; icon: React.ReactNode; title: string; line: string; extra?: React.ReactNode; disabled?: boolean; label: string; onPress: () => void;
}) {
  const { c } = useTheme();
  const color = tone === "red" ? c.warn : tone === "amber" ? c.sun : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingLeft: 14, paddingRight: 12,
        borderRadius: RADIUS, borderWidth: 1,
        backgroundColor: color ? mix(color, 16, c.surface) : c.surface,
        borderColor: color ? alpha(color, 45) : "transparent",
        opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
      })}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: color ?? c.inset }}>
        {icon}
      </View>
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Title>{title}</Title>
        <Text style={[font("400"), { fontSize: 13, color: color ?? c.text }]}>{line}{extra}</Text>
      </View>
    </Pressable>
  );
}

function LockButton({ lock }: { lock: HassEntity }) {
  const { c } = useTheme();
  const { session } = useHA();
  const entities = useEntities();
  const [open, setOpen] = useState(false);
  const extras = useMemo(() => (session ? lockExtras(lock, session.registries, entities) : null), [session, lock, entities]);
  const locked = lock.state === "locked";
  const low = extras ? batteryLow(extras) : false;
  const label = lockLabel(lock.state);
  const iconColor = locked ? c.surface : c.muted;
  return (
    <>
      <StateButton
        tone={locked ? "red" : "off"}
        icon={locked ? <LockIcon color={iconColor} /> : <LockOpenIcon color={iconColor} />}
        title="Puerta"
        line={label}
        extra={low ? <Text style={{ color: c.warn }}> · batería {extras?.critical ? "crítica" : `${extras?.battery} %`}</Text> : null}
        disabled={lock.state === "unavailable"}
        label={`Puerta: ${label}${low ? ". Batería baja" : ""}. Abrir control`}
        onPress={() => setOpen(true)}
      />
      {open && extras && <LockSheet lock={lock} extras={extras} onClose={() => setOpen(false)} />}
    </>
  );
}

function AlarmButton({ alarm }: { alarm: HassEntity }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const state = alarm.state;
  const armed = alarmArmed(state) || state === "pending";
  const label = alarmLabel(state);
  const iconColor = armed ? c.surface : c.muted;
  return (
    <>
      <StateButton
        tone={alarmPartial(state) ? "amber" : armed ? "red" : "off"}
        icon={armed ? <ShieldIcon color={iconColor} /> : <ShieldOffIcon color={iconColor} />}
        title="Alarma"
        line={label}
        disabled={state === "unavailable"}
        label={`Alarma: ${label}. Abrir control`}
        onPress={() => setOpen(true)}
      />
      {open && <AlarmSheet alarm={alarm} onClose={() => setOpen(false)} />}
    </>
  );
}
