import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HAProvider, useHA } from "@casa/core/react";
import { nativeConnector, secureTokenStore } from "./src/auth";
import { CLIENT_ID, HA_URL } from "./src/config";
import { RoomsScreen } from "./src/RoomsScreen";
import { colors } from "./src/theme";

export default function App() {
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

/** Spinner while connecting, a retry button on errors (e.g. a cancelled login), the app once connected. */
function Gate() {
  const { status, error, session, retry } = useHA();
  if (session) return <RoomsScreen />;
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

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

const styles = StyleSheet.create({
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: 32, gap: 20 },
  text: { color: colors.text, fontSize: 15, textAlign: "center" },
  button: { backgroundColor: colors.accent, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 12 },
  buttonText: { color: colors.accentInk, fontSize: 15, fontWeight: "600" },
});
