import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Panel } from "./src/panel/Panel";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HAProvider, useHA } from "@casa/core/react";
import { nativeConnector, secureTokenStore } from "./src/auth";
import { CLIENT_ID, HA_URL } from "./src/config";
import { ThemeProvider } from "./src/panel/ThemeProvider";
import { FONTS, font, palettes, useTheme } from "./src/theme";

export default function App() {
  const [fontsLoaded] = useFonts(FONTS);
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: palettes.dark.bg }} />;
  return (
    <SafeAreaProvider>
      {HA_URL && CLIENT_ID ? (
        <HAProvider hassUrl={HA_URL} tokenStore={secureTokenStore} connect={nativeConnector}>
          <ThemeProvider>
            <Gate />
          </ThemeProvider>
        </HAProvider>
      ) : (
        <Centered>
          <Text style={[font("400"), { color: palettes.dark.text, fontSize: 15, textAlign: "center" }]}>
            Falta configurar EXPO_PUBLIC_HA_URL y EXPO_PUBLIC_CLIENT_ID en .env.local.
          </Text>
        </Centered>
      )}
    </SafeAreaProvider>
  );
}

/** Spinner while connecting, a retry button on errors (e.g. a cancelled login), the panel once connected. */
function Gate() {
  const { theme, c } = useTheme();
  const { status, error, session, retry } = useHA();
  return (
    <>
      <StatusBar style={theme === "light" ? "dark" : "light"} />
      {session ? (
        <Panel />
      ) : status === "error" ? (
        <Centered>
          <Text style={[font("400"), { color: c.text, fontSize: 15, textAlign: "center" }]}>{error ?? "No se pudo conectar con Home Assistant."}</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={{ backgroundColor: c.accent, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 12 }}>
            <Text style={[font("600"), { color: c.accentInk, fontSize: 15 }]}>Iniciar sesión</Text>
          </Pressable>
        </Centered>
      ) : (
        <Centered><ActivityIndicator color={c.accent} /></Centered>
      )}
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg, alignItems: "center", justifyContent: "center", padding: 32, gap: 20 }}>{children}</View>;
}
