import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { settingsApi } from "../services/api";
import { DEFAULT_SITE_SETTINGS } from "../data/data";

const SettingsContext = createContext();

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await settingsApi.get();
      if (res?.settings) {
        setSettings({ ...DEFAULT_SITE_SETTINGS, ...res.settings });
      }
    } catch {
      // Keep default storefront settings when DB is offline
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SettingsContext.Provider value={{ settings, setSettings, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
