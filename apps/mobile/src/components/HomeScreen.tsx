import { useMemo } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { domainOf } from "@casa/core";
import { useEntities, useHA } from "@casa/core/react";
import { ui } from "../theme";
import { AlarmCard } from "./AlarmCard";
import { DoorCard } from "./DoorCard";
import { HouseModeCard } from "./HouseModeCard";

/** The phone's first screen: house mode, front door and alarm. */
export function HomeScreen() {
  const { signOut } = useHA();
  const entities = useEntities();
  const lock = useMemo(() => Object.values(entities).find((e) => domainOf(e.entity_id) === "lock"), [entities]);
  const alarm = useMemo(() => Object.values(entities).find((e) => domainOf(e.entity_id) === "alarm_control_panel"), [entities]);

  return (
    <ScrollView style={ui.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={ui.content}>
      <Text style={ui.title}>Casa</Text>
      <HouseModeCard />
      {lock && <DoorCard lock={lock} />}
      {alarm && <AlarmCard alarm={alarm} />}
      <Pressable accessibilityRole="button" onPress={() => void signOut()} style={{ alignSelf: "center", padding: 12, marginTop: 8 }}>
        <Text style={ui.muted}>Cerrar sesión</Text>
      </Pressable>
    </ScrollView>
  );
}
