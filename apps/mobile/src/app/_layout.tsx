import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { NativeTabs } from "expo-router/native-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HAProvider, useHA } from "@casa/core/react";
import { nativeConnector, secureTokenStore } from "../auth";
import { CLIENT_ID, HA_URL } from "../config";
import { colors } from "../theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {HA_URL && CLIENT_ID ? (
        <HAProvider hassUrl={HA_URL} tokenStore={secureTokenStore} connect={nativeConnector}>
          <Gate />
        </HAProvider>
      ) : (
        <Centered>
          <Text style={styles.text}>Falta configurar EXPO_PUBLIC_HA_URL y EXPO_PUBLIC_CLIENT_ID en .env.local.</Text>
        </Centered>
      )}
    </SafeAreaProvider>
  );
}

/** Spinner while connecting, a retry button on errors (e.g. a cancelled login), the tabs once connected. */
function Gate() {
  const { status, error, session, retry } = useHA();
  if (session) return <Tabs />;
  if (status === "error")
    return (
      <Centered>
        <Text style={styles.text}>{error ?? "No se pudo conectar con Home Assistant."}</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
          <Text style={styles.buttonText}>Iniciar sesión</Text>
        </Pressable>
      </Centered>
    );
  return (
    <Centered>
      <ActivityIndicator color={colors.accent} />
    </Centered>
  );
}

function Tabs() {
  return (
    <NativeTabs tintColor={colors.accent}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="rooms">
        <NativeTabs.Trigger.Label>Habitaciones</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "lightbulb", selected: "lightbulb.fill" }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

const styles = StyleSheet.create({
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: 32, gap: 20 },
  text: { color: colors.text, fontSize: 15, textAlign: "center" },
  button: { backgroundColor: colors.accent, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 12 },
  buttonText: { color: colors.accentInk, fontSize: 15, fontWeight: "600" },
});
