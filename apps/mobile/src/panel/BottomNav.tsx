import type { ComponentType } from "react";
import * as Haptics from "expo-haptics";
import { Pressable, Text, View } from "react-native";
import { font, RADIUS, useTheme } from "../theme";

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: ComponentType<{ size?: number; color?: string }>;
  /** Something is going on there: a dot on the icon while another section is open. */
  live?: "heat" | "play";
}

/** `.bottom-nav`: the sections, always at the bottom. */
export function BottomNav<T extends string>({ items, current, bottom, onSelect }: { items: NavItem<T>[]; current: T; bottom: number; onSelect: (id: T) => void }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Secciones"
      style={{ flexDirection: "row", paddingTop: 8, paddingHorizontal: 8, paddingBottom: Math.max(8, bottom), backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.line }}>
      {items.map(({ id, label, icon: Icon, live }) => {
        const active = id === current;
        return (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: active }}
            accessibilityLabel={live ? `${label}, ${live === "heat" ? "calentando" : "sonando"}` : label}
            onPress={() => { if (!active) void Haptics.selectionAsync(); onSelect(id); }}
            style={{ flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 4 }}>
            <View style={{ width: 56, height: 32, borderRadius: RADIUS, alignItems: "center", justifyContent: "center", backgroundColor: active ? c.accent : "transparent" }}>
              <Icon size={22} color={active ? c.accentInk : c.muted} />
              {live && !active && (
                <View style={{ position: "absolute", top: 4, right: 12, width: 7, height: 7, borderRadius: 3.5, backgroundColor: live === "heat" ? c.sun : c.accentText }} />
              )}
            </View>
            <Text numberOfLines={1} style={[font(active ? "600" : "400"), { fontSize: 12, color: active ? c.text : c.muted }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
