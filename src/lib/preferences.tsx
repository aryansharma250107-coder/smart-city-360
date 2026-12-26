import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type AppLanguage = 'en' | 'hi' | 'gu';
export type FontScale = 'normal' | 'lg' | 'xl';

export interface PreferencesState {
  darkMode: boolean;
  lowBandwidth: boolean;
  fontScale: FontScale;
  highContrast: boolean;
  language: AppLanguage;
}

interface PreferencesContextValue extends PreferencesState {
  setDarkMode: (val: boolean) => void;
  toggleDarkMode: () => void;
  setLowBandwidth: (val: boolean) => void;
  toggleLowBandwidth: () => void;
  setFontScale: (val: FontScale) => void;
  setHighContrast: (val: boolean) => void;
  toggleHighContrast: () => void;
  setLanguage: (val: AppLanguage) => void;
  syncLanguageForUser: (uid: string | null) => void;
  resetPreferences: () => void;
}

const STORAGE_KEY = 'smartcity360_preferences_v2';
const USER_LANG_PREFIX = 'smartcity360_user_lang_';

const DEFAULT_PREFERENCES: PreferencesState = {
  darkMode: false,
  lowBandwidth: false,
  fontScale: 'normal',
  highContrast: false,
  language: 'en',
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function isValidLang(v: unknown): v is AppLanguage {
  return v === 'en' || v === 'hi' || v === 'gu';
}

function loadStoredPreferences(): PreferencesState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<PreferencesState>;
    return {
      darkMode: Boolean(parsed.darkMode),
      lowBandwidth: Boolean(parsed.lowBandwidth),
      fontScale: parsed.fontScale === 'lg' || parsed.fontScale === 'xl' ? parsed.fontScale : 'normal',
      highContrast: Boolean(parsed.highContrast),
      language: isValidLang(parsed.language) ? parsed.language : 'en',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [activeUid, setActiveUid] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<PreferencesState>(() => {
    if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
    return loadStoredPreferences();
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', prefs.darkMode);
    root.classList.toggle('low-bandwidth', prefs.lowBandwidth);
    root.classList.toggle('high-contrast', prefs.highContrast);
    root.classList.toggle('font-lg', prefs.fontScale === 'lg');
    root.classList.toggle('font-xl', prefs.fontScale === 'xl');
    root.lang = prefs.language;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      if (activeUid) {
        window.localStorage.setItem(`${USER_LANG_PREFIX}${activeUid}`, prefs.language);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs, activeUid]);

  const setLanguage = (language: AppLanguage) => {
    if (!isValidLang(language)) return;
    setPrefs((p) => ({ ...p, language }));
  };

  const syncLanguageForUser = (uid: string | null) => {
    setActiveUid(uid);
    if (!uid) return;
    try {
      const saved = window.localStorage.getItem(`${USER_LANG_PREFIX}${uid}`);
      if (isValidLang(saved)) {
        setPrefs((p) => (p.language === saved ? p : { ...p, language: saved }));
      } else {
        // Persist current choice under the newly logged-in user
        window.localStorage.setItem(`${USER_LANG_PREFIX}${uid}`, prefs.language);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const value: PreferencesContextValue = {
    ...prefs,
    setDarkMode: (darkMode) => setPrefs((p) => ({ ...p, darkMode })),
    toggleDarkMode: () => setPrefs((p) => ({ ...p, darkMode: !p.darkMode })),
    setLowBandwidth: (lowBandwidth) => setPrefs((p) => ({ ...p, lowBandwidth })),
    toggleLowBandwidth: () => setPrefs((p) => ({ ...p, lowBandwidth: !p.lowBandwidth })),
    setFontScale: (fontScale) => setPrefs((p) => ({ ...p, fontScale })),
    setHighContrast: (highContrast) => setPrefs((p) => ({ ...p, highContrast })),
    toggleHighContrast: () => setPrefs((p) => ({ ...p, highContrast: !p.highContrast })),
    setLanguage,
    syncLanguageForUser,
    resetPreferences: () => setPrefs(DEFAULT_PREFERENCES),
  };

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
