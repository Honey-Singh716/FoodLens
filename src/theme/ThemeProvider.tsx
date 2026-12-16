import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useAppStore } from '@/store/use-app-store';
import { palette, type Palette } from '@/theme/palette';

type Scheme = 'light' | 'dark';

const ThemeContext = createContext<{ scheme: Scheme; colors: Palette }>({
  scheme: 'light',
  colors: palette.light,
});

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const preference = useAppStore((state) => state.themePreference);
  const system = useColorScheme();
  const scheme: Scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const value = useMemo(() => ({ scheme, colors: palette[scheme] }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useColors() {
  return useContext(ThemeContext).colors;
}

export function useScheme() {
  return useContext(ThemeContext).scheme;
}
