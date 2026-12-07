import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Pressable, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import {
  BLIND_PRESETS, blindPosition, blindPresetLabel, blindStatusText, COVER_SET_POSITION, COVER_STOP, coverHas, type HassEntity,
} from "@casa/core";
import { useCallService } from "@casa/core/react";
import { INVERTED_COVERS } from "../config";
import { ChevronDownIcon, ChevronUpIcon, StopIcon } from "../icons";
import { font, mix, RADIUS, useTheme } from "../theme";
import { ActionTile, BigValue, Preset, RangeSlider } from "./controls";
import { Sheet } from "./ui";

const COMMIT_DELAY = 350;
const invertKey = (id: string) => `casa.blind.inverted.${id}`;

/** Blinds that report their position backwards: env default, overridden per device by the switch in the dialog. */
export function useInverted(entityId: string) {
  const fallback = INVERTED_COVERS.has(entityId);
  const [inverted, setInverted] = useState(fallback);
  useEffect(() => {
    AsyncStorage.getItem(invertKey(entityId)).then((saved) => setInverted(saved === null ? fallback : saved === "1")).catch(() => {});
  }, [entityId, fallback]);
  const toggle = () => {
    const next = !inverted;
    void AsyncStorage.setItem(invertKey(entityId), next ? "1" : "0").catch(() => {});
    setInverted(next);
  };
  return [inverted, toggle] as const;
}

export function BlindDialog({ entity, label, inverted, onToggleInverted, onClose }: {
  entity: HassEntity; label: string; inverted: boolean; onToggleInverted: () => void; onClose: () => void;
}) {
  const { c } = useTheme();
  const callService = useCallService();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [draft, setDraft] = useState<number | null>(null);
  const target = { entity_id: entity.entity_id };
  const canSet = coverHas(entity, COVER_SET_POSITION);
  const canStop = coverHas(entity, COVER_STOP);
  const moving = entity.state === "opening" || entity.state === "closing";
  const value = draft ?? blindPosition(entity, inverted);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (draft !== null && !moving) {
      const id = setTimeout(() => setDraft(null), 20_000);
      return () => clearTimeout(id);
    }
  }, [draft, moving]);
  useEffect(() => { if (!moving) setDraft(null); }, [entity.state]);

  const commit = (v: number) => {
    clearTimeout(timer.current);
    setDraft(v);
    void callService("cover", "set_cover_position", { position: inverted ? 100 - v : v }, target).catch(() => {});
  };
  const slide = (v: number) => {
    setDraft(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(v), COMMIT_DELAY);
  };
  const run = (service: "open_cover" | "close_cover" | "stop_cover") => {
    clearTimeout(timer.current);
    setDraft(null);
    void callService("cover", service, {}, target).catch(() => {});
  };

  const shut = 100 - value;
  return (
    <Sheet title={label} status={blindStatusText(entity, value)} onClose={onClose}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {/* `.blind__preview`: a window with the slats coming down. */}
        <View style={{ width: 88, height: 112, borderRadius: RADIUS - 2, overflow: "hidden", borderWidth: 2, borderColor: c.line, backgroundColor: c.inset }}>
          <Svg style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%">
            <Defs>
              <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={mix(c.sun, 28, c.inset)} />
                <Stop offset="1" stopColor={c.inset} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#sky)" />
          </Svg>
          <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: `${shut}%`, backgroundColor: c.surface, borderBottomWidth: shut > 0 ? 3 : 0, borderBottomColor: c.muted, overflow: "hidden" }}>
            {Array.from({ length: 14 }, (_, i) => <View key={i} style={{ height: 2, marginTop: 7, backgroundColor: c.line }} />)}
          </View>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
          {canSet ? (
            <>
              <BigValue>{value} %</BigValue>
              <RangeSlider value={value} step={5} label={`Apertura de ${label}`} valueText={`${value} % abierta`} onChange={slide} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }} accessibilityLabel="Posiciones rápidas">
                {BLIND_PRESETS.map((p) => <Preset key={p} selected={value === p} label={blindPresetLabel(p)} onPress={() => commit(p)} />)}
              </View>
            </>
          ) : (
            <Text style={[font("400"), { fontSize: 14, color: c.muted }]}>Esta persiana no admite posiciones intermedias. Usa Abrir, Parar y Cerrar.</Text>
          )}
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <ActionTile icon={(col) => <ChevronUpIcon color={col} />} label="Abrir" onPress={() => run("open_cover")} />
        {(canStop || !canSet) && <ActionTile icon={(col) => <StopIcon color={col} />} label="Parar" onPress={() => run("stop_cover")} />}
        <ActionTile icon={(col) => <ChevronDownIcon color={col} />} label="Cerrar" onPress={() => run("close_cover")} />
      </View>

      {canSet && (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: inverted }} onPress={() => { setDraft(null); onToggleInverted(); }}
          style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <View style={{ width: 18, height: 18, marginTop: 3, borderRadius: 4, borderWidth: inverted ? 0 : 1.5, borderColor: c.muted, backgroundColor: inverted ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
            {inverted && <Text style={[font("600"), { fontSize: 12, lineHeight: 14, color: c.accentInk }]}>✓</Text>}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[font("400"), { fontSize: 14, color: c.text }]}>Invertir posición</Text>
            <Text style={[font("400"), { fontSize: 12, color: c.muted, marginTop: 2 }]}>Actívalo si la persiana abierta aparece como cerrada.</Text>
          </View>
        </Pressable>
      )}
    </Sheet>
  );
}
