import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { useColorScheme, vars } from 'nativewind';
import * as SystemUI from 'expo-system-ui';
import { useAppearanceStore } from '@/stores/appearanceStore';
import { paletteToCssVars, palettes, type Palette } from './tokens';

interface ThemeContextValue {
  scheme: 'light' | 'dark';
  colors: Palette;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Pre-computed once: CSS variable maps for each scheme.
const themeVars = {
  light: vars(paletteToCssVars(palettes.light)),
  dark: vars(paletteToCssVars(palettes.dark)),
};

/**
 * Applies the user's appearance preference (system/light/dark), exposes the
 * active palette to JS, and injects the palette as CSS variables so Tailwind
 * classes such as `bg-surface` resolve to the correct colour.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useAppearanceStore((s) => s.preference);
  const { colorScheme, setColorScheme } = useColorScheme();

  useEffect(() => {
    try {
      setColorScheme(preference);
    } catch (error) {
      // NativeWind refuses manual schemes if the compiled CSS lacks darkMode:'class'.
      // Fall back to following the OS setting rather than crashing.
      if (__DEV__) console.warn('Could not apply appearance preference', error);
    }
  }, [preference, setColorScheme]);

  const scheme = colorScheme === 'dark' ? 'dark' : 'light';
  const value = useMemo<ThemeContextValue>(() => ({ scheme, colors: palettes[scheme] }), [scheme]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(palettes[scheme].background);
  }, [scheme]);

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVars[scheme]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
