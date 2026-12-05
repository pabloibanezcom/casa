import { useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHA } from "@casa/core/react";
import { font, useTheme } from "../theme";
import { Agenda } from "./Agenda";
import { Clock } from "./Clock";
import { HouseMode, ModeDock } from "./HouseMode";
import { FloorTabs, RoomList, useFloors } from "./Rooms";
import { StatusStrip } from "./StatusStrip";
import { WeatherCard } from "./WeatherCard";

/**
 * The web panel's phone layout (below 600 px): one column with the clock, mode, weather and
 * agenda, then the status strip, the floor tabs (pinned while scrolling) and the rooms.
 */
export function Panel() {
  const { c } = useTheme();
  const { status, error } = useHA();
  const insets = useSafeAreaInsets();
  const { floors, floor, select } = useFloors();
  const modeBottom = useRef(Infinity);
  const [dock, setDock] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 16, paddingBottom: insets.bottom + 96 }}
        stickyHeaderIndices={[1]}
        scrollEventThrottle={32}
        onScroll={(e) => setDock(e.nativeEvent.contentOffset.y > modeBottom.current)}
      >
        <View style={{ gap: 14, marginBottom: 24 }}>
          <Clock />
          <View onLayout={(e) => { const { y, height } = e.nativeEvent.layout; modeBottom.current = insets.top + 16 + y + height; }}>
            <HouseMode />
          </View>
          <WeatherCard />
          <Agenda />
          {status === "error" && <Text style={[font("400"), { color: c.warn }]}>{error ?? "Sin conexión con Home Assistant"}</Text>}
          <View style={{ marginTop: 10 }}><StatusStrip /></View>
        </View>
        <FloorTabs floors={floors} floor={floor} select={select} />
        <View style={{ marginTop: 12 }}><RoomList floor={floor} /></View>
      </ScrollView>
      <ModeDock visible={dock} bottom={insets.bottom} />
    </View>
  );
}
