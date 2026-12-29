import type { ThemePreference } from '@/types/finance';

export interface AppThemeMeta {
  id: ThemePreference;
  label: string;
  swatch: string;
  primaryHex: string;
  lightHex: string;
  darkHex: string;
}

export const APP_THEMES: AppThemeMeta[] = [
  {
    id: 'blue',
    label: 'Biru',
    swatch: '#2875fb',
    primaryHex: '#2875fb',
    lightHex: '#7fb3ff',
    darkHex: '#1e3fb2',
  },
  {
    id: 'green',
    label: 'Hijau',
    swatch: '#10b981',
    primaryHex: '#10b981',
    lightHex: '#6ee7b7',
    darkHex: '#047857',
  },
  {
    id: 'black',
    label: 'Hitam',
    swatch: '#18181b',
    primaryHex: '#18181b',
    lightHex: '#52525b',
    darkHex: '#09090b',
  },
  {
    id: 'pink',
    label: 'Pink',
    swatch: '#db2777',
    primaryHex: '#db2777',
    lightHex: '#f472b6',
    darkHex: '#831843',
  },
];

export function normalizeThemePreference(raw?: string | null): ThemePreference {
  if (raw === 'green' || raw === 'black' || raw === 'pink' || raw === 'blue') {
    return raw;
  }
  return 'blue';
}

export function getAppTheme(theme: ThemePreference): AppThemeMeta {
  return APP_THEMES.find((t) => t.id === theme) || APP_THEMES[0];
}
