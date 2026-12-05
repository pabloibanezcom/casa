import { useEffect, useMemo, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEntity } from "@casa/core/react";
import { palettes, setIconPalette, ThemeContext, type Theme } from "../theme";

type Preference = "auto" | Theme;
const KEY = "casa.panel.theme";
const NEXT: Record<Preference, Preference> = { auto: "light", light: "dark", dark: "auto" };

/** Same rule as the web: auto follows sun.sun (light while the sun is up); a manual choice is kept per device. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const sun = useEntity("sun.sun");
  const [preference, setPreference] = useState<Preference>("auto");

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => (v === "light" || v === "dark") && setPreference(v)).catch(() => {});
  }, []);

  const theme: Theme = preference === "auto" ? (sun?.state === "above_horizon" ? "light" : "dark") : preference;
  const c = palettes[theme];
  setIconPalette(c);

  const value = useMemo(() => ({
    theme, c, preference,
    cycle() {
      const next = NEXT[preference];
      setPreference(next);
      void (next === "auto" ? AsyncStorage.removeItem(KEY) : AsyncStorage.setItem(KEY, next)).catch(() => {});
    },
  }), [theme, c, preference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
