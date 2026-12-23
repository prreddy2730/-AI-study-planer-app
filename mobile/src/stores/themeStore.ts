import {create} from 'zustand';
import EncryptedStorage from 'react-native-encrypted-storage';

export type MobileThemeMode = 'dark' | 'light';

export interface ThemePalette {
  mode: MobileThemeMode;
  PRIMARY: string;
  PRIMARY_DARK: string;
  PRIMARY_LIGHT: string;
  SECONDARY: string;
  ACCENT: string;
  BG_DEEP: string;
  BG_SURFACE: string;
  BG_ELEVATED: string;
  BG_BORDER: string;
  TEXT_PRIMARY: string;
  TEXT_SECONDARY: string;
  TEXT_MUTED: string;
  TEXT_INVERSE: string;
  SUCCESS: string;
  WARNING: string;
  DANGER: string;
  INFO: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  PRIMARY: '#22D3EE',
  PRIMARY_DARK: '#0284C7',
  PRIMARY_LIGHT: '#BAE6FD',
  SECONDARY: '#38BDF8',
  ACCENT: '#F5B942',
  BG_DEEP: '#07111A',
  BG_SURFACE: 'rgba(13, 28, 42, 0.72)',
  BG_ELEVATED: 'rgba(18, 38, 56, 0.88)',
  BG_BORDER: 'rgba(255, 255, 255, 0.14)',
  TEXT_PRIMARY: '#F1F5F9',
  TEXT_SECONDARY: '#94A3B8',
  TEXT_MUTED: '#64748B',
  TEXT_INVERSE: '#07111A',
  SUCCESS: '#10B981',
  WARNING: '#F5B942',
  DANGER: '#F87171',
  INFO: '#38BDF8',
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  PRIMARY: '#0284C7',
  PRIMARY_DARK: '#0369A1',
  PRIMARY_LIGHT: '#0EA5E9',
  SECONDARY: '#06B6D4',
  ACCENT: '#F59E0B',
  BG_DEEP: '#ECF7FB',
  BG_SURFACE: 'rgba(255, 255, 255, 0.74)',
  BG_ELEVATED: 'rgba(235, 249, 255, 0.90)',
  BG_BORDER: 'rgba(148, 163, 184, 0.28)',
  TEXT_PRIMARY: '#0F172A',
  TEXT_SECONDARY: '#475569',
  TEXT_MUTED: '#64748B',
  TEXT_INVERSE: '#FFFFFF',
  SUCCESS: '#059669',
  WARNING: '#D97706',
  DANGER: '#DC2626',
  INFO: '#0284C7',
};

const THEME_STORAGE_KEY = 'app_theme_mode';

interface ThemeState {
  mode: MobileThemeMode;
  hydrated: boolean;
  setMode: (mode: MobileThemeMode) => Promise<void>;
  toggleMode: () => Promise<void>;
  hydrateTheme: () => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'light',
  hydrated: false,
  setMode: async (mode: MobileThemeMode) => {
    set({mode});
    try {
      await EncryptedStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore non-fatal storage error
    }
  },
  toggleMode: async () => {
    const next: MobileThemeMode = get().mode === 'dark' ? 'light' : 'dark';
    await get().setMode(next);
  },
  hydrateTheme: async () => {
    try {
      const saved = await EncryptedStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        set({mode: saved, hydrated: true});
        return;
      }
    } catch {
      // ignore
    }
    set({hydrated: true});
  },
}));

export function useThemeColors(): ThemePalette {
  const mode = useThemeStore(s => s.mode);
  return mode === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}
