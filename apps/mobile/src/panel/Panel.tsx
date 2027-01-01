import { useRef, useState } from "react";
import { ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isHeating } from "@casa/core";
import { useEntities, useHA } from "@casa/core/react";
import { CameraIcon, FloorIcon, HomeIcon, MusicIcon, ThermostatIcon } from "../icons";
import { font, useTheme } from "../theme";
import { AgendaNext } from "./Agenda";
import { BottomNav, type NavItem } from "./BottomNav";
import { Cameras, useCameras } from "./Cameras";
import { Climate, useClimateSystem } from "./Climate";
import { Clock } from "./Clock";
import { House } from "./House";
import { HouseMode, ModeButton } from "./HouseMode";
import { Music, useActivePlayers, useMusicAssistant } from "./Music";
import { FloorTabs, RoomList, useFloors } from "./Rooms";
import { StatusStrip } from "./StatusStrip";
import { WeatherLine } from "./WeatherCard";

type Section = "home" | "rooms" | "climate" | "music" | "cameras";

const RoomsIcon = (p: { size?: number; color?: string }) => <FloorIcon storey={0} {...p} />;

/**
 * The web's phone layout (PhonePanel, below 600 px): one section at a time, switched from a bar at
 * the bottom. Inicio has the clock, the weather, today's next event, the house, the modes and the
 * status strip; Estancias the floor tabs (pinned while scrolling) and the rooms.
 */
export function Panel() {
  const { c } = useTheme();
  const { status, error } = useHA();
  const insets = useSafeAreaInsets();
  const entities = useEntities();
  const { floors, floor, select } = useFloors();
  const climate = useClimateSystem();
  const hasMusic = !!useMusicAssistant();
  const hasCameras = useCameras().length > 0;
  const playing = useActivePlayers().some((p) => p.state === "playing");
  const heating = climate?.zones.some((z) => isHeating(z, entities)) ?? false;
  const scroll = useRef<ScrollViewInstance>(null);
  const [selected, setSelected] = useState<Section>("home");

  const sections: NavItem<Section>[] = [
    { id: "home", label: "Inicio", icon: HomeIcon },
    ...(floor ? [{ id: "rooms" as const, label: "Estancias", icon: RoomsIcon }] : []),
    ...(climate?.zones.length ? [{ id: "climate" as const, label: "Clima", icon: ThermostatIcon, live: heating ? ("heat" as const) : undefined }] : []),
    ...(hasMusic ? [{ id: "music" as const, label: "Música", icon: MusicIcon, live: playing ? ("play" as const) : undefined }] : []),
    ...(hasCameras ? [{ id: "cameras" as const, label: "Cámaras", icon: CameraIcon }] : []),
  ];
  const current = sections.find((s) => s.id === selected) ?? sections[0]!;

  const go = (section: Section) => {
    setSelected(section);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const openFloor = (id: string) => { select(id); go("rooms"); };
  const tabs = current.id === "rooms" && floor && floors.length > 1;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {/* A new ScrollView per section, so each one starts at the top with its own pinned header. */}
      <ScrollView
        key={current.id}
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 24 }}
        stickyHeaderIndices={tabs ? [1] : undefined}
      >
        <View style={{ gap: 14 }}>
          {status === "error" && <Text style={[font("400"), { color: c.warn }]}>{error ?? "Sin conexión con Home Assistant"}</Text>}
          {current.id === "home" ? (
            <>
              <Clock />
              <WeatherLine />
              <AgendaNext />
              <House floors={floors} onOpen={openFloor} />
              <HouseMode />
              <StatusStrip />
            </>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 }}>
              <Text accessibilityRole="header" style={[font("600"), { fontSize: 28, lineHeight: 31, color: c.text }]}>{current.label}</Text>
              <ModeButton />
            </View>
          )}
        </View>
        {tabs && <FloorTabs floors={floors} selected={floor.id} onSelect={openFloor} />}
        {current.id !== "home" && (
          <View style={{ marginTop: tabs ? 0 : 12 }}>
            {current.id === "rooms" ? <RoomList floor={floor} /> : current.id === "climate" ? <Climate /> : current.id === "music" ? <Music /> : <Cameras />}
          </View>
        )}
      </ScrollView>
      <BottomNav items={sections} current={current.id} bottom={insets.bottom} onSelect={go} />
    </View>
  );
}
