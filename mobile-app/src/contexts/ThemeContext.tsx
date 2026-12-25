import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  applyThemeColors,
  DARK_COLORS,
  LIGHT_COLORS,
  ThemeColors,
} from '../theme/colors';

export type ThemeMode = 'light' | 'dark';

export interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  themeColors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [mode, setModeState] = useState<ThemeMode>('light');

  const setMode = useCallback((nextMode: ThemeMode) => {
    applyThemeColors(nextMode);
    setModeState(nextMode);
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      applyThemeColors(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      themeColors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS,
      setMode,
      toggleTheme,
    }),
    [mode, setMode, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export const useOptionalTheme = (): ThemeContextValue | null =>
  useContext(ThemeContext);

export const useTheme = (): ThemeContextValue => {
  const ctx = useContext(ThemeContext);
  if (ctx) {
    return ctx;
  }
  return {
    mode: 'light',
    isDark: false,
    themeColors: LIGHT_COLORS,
    setMode: () => undefined,
    toggleTheme: () => undefined,
  };
};
