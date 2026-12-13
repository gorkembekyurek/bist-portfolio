import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type RefreshInterval = '10s' | '1m' | '5m' | 'manual';

export interface AppSettings {
  theme: ThemeMode;
  refreshInterval: RefreshInterval;
  showDailyChange: boolean;
  compactView: boolean;
}

const DEFAULTS: AppSettings = {
  theme: 'system',
  refreshInterval: '1m',
  showDailyChange: true,
  compactView: false,
};

const STORAGE_KEY = 'bist_app_settings';

interface AppSettingsContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  effectiveTheme: 'light' | 'dark';
}

const AppSettingsContext = createContext<AppSettingsContextValue>({
  settings: DEFAULTS,
  updateSettings: () => {},
  effectiveTheme: 'light',
});

export const useAppSettings = () => useContext(AppSettingsContext);

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

function saveSettings(s: AppSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') return getSystemTheme();
  return mode;
}

function applyThemeToDOM(effective: 'light' | 'dark') {
  document.documentElement.classList.toggle('ion-palette-dark', effective === 'dark');
}

export const AppSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>(() =>
    resolveTheme(loadSettings().theme)
  );

  const applyTheme = useCallback((mode: ThemeMode) => {
    const eff = resolveTheme(mode);
    setEffectiveTheme(eff);
    applyThemeToDOM(eff);
  }, []);

  useEffect(() => {
    applyTheme(settings.theme);
  }, [settings.theme, applyTheme]);

  useEffect(() => {
    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings.theme, applyTheme]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  return (
    <AppSettingsContext.Provider value={{ settings, updateSettings, effectiveTheme }}>
      {children}
    </AppSettingsContext.Provider>
  );
};
