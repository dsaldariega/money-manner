"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "budgetnest-theme";
const THEME_COOKIE_KEY = "budgetnest-theme";

type ThemeContextValue = {
  mode: ResolvedThemeMode;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: "light",
  preference: "system",
  setPreference: () => undefined,
});

function isThemePreference(
  value: string | null | undefined,
): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function subscribeThemePreference(callback: () => void) {
  window.addEventListener("budgetnest:theme-change", callback);
  const onStorage=(event:StorageEvent)=>{if(event.key===THEME_STORAGE_KEY||event.key===null)callback();};
  window.addEventListener("storage",onStorage);
  return () => {window.removeEventListener("budgetnest:theme-change", callback);window.removeEventListener("storage",onStorage);};
}
function getThemePreferenceSnapshot(): ThemePreference {
  try {
    const cookie = document.cookie.split("; ").find(item => item.startsWith(`${THEME_COOKIE_KEY}=`));
    const cookieValue = cookie?.slice(THEME_COOKIE_KEY.length + 1);
    if (isThemePreference(cookieValue)) return cookieValue;
    const legacy = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(legacy) ? legacy : "system";
  } catch { return "system"; }
}
function subscribeSystemMode(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function getSystemModeSnapshot(): ResolvedThemeMode {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function persistTheme(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    document.cookie = `${THEME_COOKIE_KEY}=${preference}; Path=/; Max-Age=31536000; SameSite=Lax`;
    window.dispatchEvent(new Event("budgetnest:theme-change"));
  } catch {
    // Keep the current session usable when browser storage is unavailable.
  }
}

export function ThemeProvider({
  children,
  initialPreference = "system",
}: {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
}) {
  const preference = useSyncExternalStore(subscribeThemePreference, getThemePreferenceSnapshot, () => initialPreference);
  const systemMode = useSyncExternalStore<ResolvedThemeMode>(subscribeSystemMode, getSystemModeSnapshot, (): ResolvedThemeMode => "light");

  useEffect(() => {
    try {
      const cookieExists = document.cookie
        .split("; ")
        .some((item) => item.startsWith(`${THEME_COOKIE_KEY}=`));
      if (!cookieExists) {
        const legacyPreference = window.localStorage.getItem(THEME_STORAGE_KEY);
        persistTheme(isThemePreference(legacyPreference) ? legacyPreference : initialPreference);
      }
    } catch {
      // The in-memory theme remains usable when browser storage is unavailable.
    }
  }, [initialPreference]);

  const mode: ResolvedThemeMode =
    preference === "system" ? systemMode : preference;

  useEffect(() => {
    // Read the live browser preference, not the initial server snapshot, to avoid a hydration flash.
    const actual=getThemePreferenceSnapshot();
    const resolved=actual==="system"?getSystemModeSnapshot():actual;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  }, [mode]);

  const setPreference = (nextPreference: ThemePreference) => {
    persistTheme(nextPreference);
  };

  return (
    <ThemeContext.Provider value={{ mode, preference, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeMode() {
  return useContext(ThemeContext);
}
