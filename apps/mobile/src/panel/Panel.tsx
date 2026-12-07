import { useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHA } from "@casa/core/react";
import { font, useTheme } from "../theme";
import { AgendaNext } from "./Agenda";
import { Clock } from "./Clock";
import { HouseMode, ModeDock } from "./HouseMode";
import { Cameras } from "./Cameras";
import { Climate } from "./Climate";
import { Music } from "./Music";
import { FloorTabs, RoomList, useFloors } from "./Rooms";
import { StatusStrip } from "./StatusStrip";
import { WeatherLine } from "./WeatherCard";

/**
 * The web panel's phone layout (below 600 px): one column with the clock, a weather line, today's
 * next event, the mode, then the status strip, the floor tabs (pinned while scrolling) and the selected tab:
 * a floor's rooms, climate, music or cameras.
 */
export function Panel() {
  const { c } = useTheme();
  const { status, error } = useHA();
  const insets = useSafeAreaInsets();
  const tabs = useFloors();
  const modeBottom = useRef(Infinity);
  const [dock, setDock] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: insets.bottom + 96 }}
        stickyHeaderIndices={[1]}
        scrollEventThrottle={32}
        onScroll={(e) => setDock(e.nativeEvent.contentOffset.y > modeBottom.current)}
      >
        <View style={{ gap: 14, marginBottom: 24 }}>
          <Clock />
          <WeatherLine />
          <AgendaNext />
          <View onLayout={(e) => { const { y, height } = e.nativeEvent.layout; modeBottom.current = 16 + y + height; }}>
            <HouseMode />
          </View>
          {status === "error" && <Text style={[font("400"), { color: c.warn }]}>{error ?? "Sin conexión con Home Assistant"}</Text>}
          <View style={{ marginTop: 10 }}><StatusStrip /></View>
        </View>
        <FloorTabs {...tabs} />
        <View style={{ marginTop: 12 }}>
          {tabs.view === "cameras" ? <Cameras /> : tabs.view === "music" ? <Music /> : tabs.view === "climate" ? <Climate /> : <RoomList floor={tabs.floor} />}
        </View>
      </ScrollView>
      <ModeDock visible={dock} bottom={insets.bottom} />
    </View>
  );
}
