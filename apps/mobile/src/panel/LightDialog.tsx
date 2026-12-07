import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { LIGHT_PRESETS, lightLevel, type HassEntity } from "@casa/core";
import { useCallService } from "@casa/core/react";
import { PowerIcon } from "../icons";
import { ActionTile, BigValue, Preset, RangeSlider } from "./controls";
import { Sheet } from "./ui";

const COMMIT_DELAY = 300;

/** Long-press popup for a dimmable light: big slider, quick levels and on/off. */
export function LightDialog({ entity, label, onClose }: { entity: HassEntity; label: string; onClose: () => void }) {
  const callService = useCallService();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [draft, setDraft] = useState<number | null>(null);
  const target = { entity_id: entity.entity_id };
  const value = draft ?? lightLevel(entity);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => setDraft(null), [entity.state, entity.attributes.brightness]);

  const commit = (v: number) => {
    clearTimeout(timer.current);
    setDraft(v);
    void (v === 0 ? callService("light", "turn_off", {}, target) : callService("light", "turn_on", { brightness_pct: v }, target)).catch(() => {});
  };
  const slide = (v: number) => {
    setDraft(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(v), COMMIT_DELAY);
  };

  return (
    <Sheet title={label} status={value > 0 ? `Encendida · ${value} %` : "Apagada"} onClose={onClose}>
      <View style={{ gap: 12 }}>
        <BigValue>{value} %</BigValue>
        <RangeSlider value={value} step={1} label={`Brillo de ${label}`} valueText={`${value} %`} onChange={slide} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }} accessibilityLabel="Niveles rápidos">
          {LIGHT_PRESETS.map((p) => <Preset key={p} selected={value === p} label={`${p} %`} onPress={() => commit(p)} />)}
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <ActionTile icon={(col) => <PowerIcon color={col} />} label={value > 0 ? "Apagar" : "Encender"} onPress={() => commit(value > 0 ? 0 : 100)} />
      </View>
    </Sheet>
  );
}
