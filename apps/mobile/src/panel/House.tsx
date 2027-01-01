import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { degrees, isOutdoorIcon, lightsText, summarizeFloor, type FloorGroup } from "@casa/core";
import { useEntities } from "@casa/core/react";
import { BulbIcon } from "../icons";
import { font, mix, num, RADIUS, useTheme } from "../theme";
import { cardShadow } from "./ui";

/**
 * `.house`: Inicio's house as a menu. One storey per floor (top one first), a window per room
 * that glows while its lights are on, and the outdoor areas as a strip at the bottom.
 */
export function House({ floors, onOpen }: { floors: FloorGroup[]; onOpen: (floorId: string) => void }) {
  const { c, theme } = useTheme();
  const entities = useEntities();
  if (!floors.length) return null;
  const indoor = floors.filter((f) => !isOutdoorIcon(f.icon)).reverse();
  const outdoor = floors.filter((f) => isOutdoorIcon(f.icon));

  const storey = (f: FloorGroup, i: number, outside: boolean) => {
    const { lights, rooms, temperature } = summarizeFloor(f, entities);
    const detail = [temperature !== null && degrees(temperature, 1), lightsText(lights)].filter(Boolean).join(" · ");
    const green = mix(c.accent, 16, c.surface);
    return (
      <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`${f.name}, ${detail}`} onPress={() => onOpen(f.id)}
        style={({ pressed }) => [
          { minHeight: 72, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, backgroundColor: pressed ? mix(c.accent, 14, c.surface) : "transparent" },
          i > 0 && !outside && { minHeight: 76, borderTopWidth: 4, borderTopColor: c.line },
          outside && { minHeight: 60, borderRadius: RADIUS, backgroundColor: green, marginTop: i > 0 ? 6 : 0 },
        ]}>
        <View style={{ gap: 2, flexShrink: 1 }}>
          <Text numberOfLines={1} style={[font("600"), { fontSize: 16, color: c.text }]}>{f.name}</Text>
          <Text numberOfLines={1} style={[font("400"), num, { fontSize: 13, color: outside ? c.text2 : c.muted }]}>{detail}</Text>
        </View>
        {outside ? (
          <BulbIcon size={24} color={lights > 0 ? c.sun : c.muted} />
        ) : (
          <View style={{ flexDirection: "row", gap: 6 }}>
            {rooms.slice(0, 6).map((r) => (
              <View key={r.id} style={{ width: 20, height: 26, borderRadius: 4, borderWidth: 2, borderColor: r.lit ? c.sun : c.line, backgroundColor: r.lit ? c.sun : c.inset }} />
            ))}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View accessibilityLabel="Plantas">
      {indoor.length > 0 && (
        <>
          <Svg width="100%" height={48} viewBox="0 0 358 48" preserveAspectRatio="none">
            <Path d="M262 4h24v34h-24z" fill={c.line} stroke={c.line} />
            <Path d="M179 3 350 44H8z" fill={c.line} stroke={c.line} strokeWidth={6} strokeLinejoin="round" />
          </Svg>
          <View style={[{ marginHorizontal: "5%", backgroundColor: c.surface }, theme === "light" && cardShadow]}>{indoor.map((f, i) => storey(f, i, false))}</View>
        </>
      )}
      {outdoor.map((f, i) => storey(f, i, true))}
    </View>
  );
}
