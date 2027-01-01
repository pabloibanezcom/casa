import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { degrees, isOutdoorIcon, lightsText, summarizeFloor, type FloorGroup } from "@casa/core";
import { useEntities } from "@casa/core/react";
import { font, mix, num, RADIUS, useTheme } from "../theme";
import { cardShadow } from "./ui";

/**
 * `.house`: Inicio's house as a menu. One storey per floor (top one first), a window per room
 * that glows while its lights are on, and the garden to its right, with a lamp that does the same.
 */
export function House({ floors, onOpen }: { floors: FloorGroup[]; onOpen: (floorId: string) => void }) {
  const { c, theme } = useTheme();
  const entities = useEntities();
  if (!floors.length) return null;
  const indoor = floors.filter((f) => !isOutdoorIcon(f.icon)).reverse();
  const outdoor = floors.filter((f) => isOutdoorIcon(f.icon));

  const summary = (f: FloorGroup) => {
    const { lights, rooms, temperature } = summarizeFloor(f, entities);
    return { lights, rooms, detail: [temperature !== null && degrees(temperature, 1), lightsText(lights)].filter(Boolean).join(" · ") };
  };
  const label = (f: FloorGroup, detail: string, color: string) => (
    <>
      <Text numberOfLines={1} style={[font("600"), { fontSize: 16, color: c.text }]}>{f.name}</Text>
      <Text numberOfLines={1} style={[font("400"), num, { fontSize: 13, color }]}>{detail}</Text>
    </>
  );

  const storey = (f: FloorGroup, i: number) => {
    const { rooms, detail } = summary(f);
    return (
      <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`${f.name}, ${detail}`} onPress={() => onOpen(f.id)}
        style={({ pressed }) => [
          { minHeight: 72, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, backgroundColor: pressed ? mix(c.accent, 14, c.surface) : "transparent" },
          i > 0 && { borderTopWidth: 4, borderTopColor: c.line },
          i === indoor.length - 1 && { borderBottomLeftRadius: RADIUS },
        ]}>
        <View style={{ gap: 2, flexShrink: 0, maxWidth: "70%" }}>{label(f, detail, c.muted)}</View>
        {/* On narrow phones the windows get thinner before the name is cut. */}
        <View style={{ flex: 1, minWidth: 0, flexDirection: "row", justifyContent: "flex-end", gap: 4 }}>
          {rooms.slice(0, 6).map((r) => (
            <View key={r.id} style={{ width: 14, flexShrink: 1, height: 24, borderRadius: 3, borderWidth: 2, borderColor: r.lit ? c.sun : c.line, backgroundColor: r.lit ? c.sun : c.inset }} />
          ))}
        </View>
      </Pressable>
    );
  };

  /** `.garden` */
  const garden = (f: FloorGroup) => {
    const { lights, detail } = summary(f);
    const post = mix(c.muted, 45, c.surface);
    return (
      <Pressable key={f.id} accessibilityRole="button" accessibilityLabel={`${f.name}, ${detail}`} onPress={() => onOpen(f.id)}
        style={{ flex: 1, minHeight: 60, justifyContent: "flex-end" }}>
        {({ pressed }) => (
          <>
            <View style={{ height: 80, flexShrink: 1, minHeight: 0 }}>
              <Svg width="100%" height="100%" viewBox="0 0 84 80" preserveAspectRatio="xMidYMax meet">
                <Path d="M30 44v36" stroke={post} strokeWidth={4} />
                <Ellipse cx={30} cy={34} rx={18} ry={24} fill={mix(c.accentText, 45, c.surface)} />
                <Path d="M62 46v34" stroke={post} strokeWidth={4} />
                <Circle cx={62} cy={42} r={7} fill={lights > 0 ? c.sun : post} />
              </Svg>
            </View>
            <View style={{ minHeight: 60, paddingHorizontal: 12, justifyContent: "center", gap: 2, borderTopRightRadius: RADIUS, borderBottomRightRadius: RADIUS, backgroundColor: mix(c.accent, pressed ? 28 : 16, c.surface) }}>
              {label(f, detail, c.text2)}
            </View>
          </>
        )}
      </Pressable>
    );
  };

  return (
    <View accessibilityLabel="Plantas" style={{ flexDirection: "row" }}>
      {indoor.length > 0 && (
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ height: 10, borderRadius: 3, backgroundColor: c.line }} />
          <View style={[{ marginHorizontal: 6, backgroundColor: c.surface, borderBottomLeftRadius: RADIUS }, theme === "light" && cardShadow]}>{indoor.map(storey)}</View>
        </View>
      )}
      {outdoor.length > 0 && (
        <View style={indoor.length > 0 ? { width: 90, marginLeft: -6, gap: 6 } : { flex: 1, gap: 6 }}>{outdoor.map(garden)}</View>
      )}
    </View>
  );
}
