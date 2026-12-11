/**
 * Pickle Hub design tokens — the single source of truth for colour, spacing,
 * radius and type. Colours are exposed to Tailwind as CSS variables (see
 * ThemeProvider + tailwind.config.js) and to JS via `useTheme()`.
 */

export const brand = {
  forest: '#12372A',
  lime: '#C9F253',
  offWhite: '#F8F9F5',
  charcoal: '#172019',
} as const;

export type ColorName =
  | 'background'
  | 'surface'
  | 'surface-muted'
  | 'text'
  | 'text-muted'
  | 'border'
  | 'border-strong'
  | 'primary'
  | 'primary-foreground'
  | 'accent'
  | 'accent-foreground'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info';

export type Palette = Record<ColorName, string>;

export const palettes: { light: Palette; dark: Palette } = {
  light: {
    background: brand.offWhite,
    surface: '#FFFFFF',
    'surface-muted': '#EEF1EA',
    text: brand.charcoal,
    'text-muted': '#56615A', // 5.9:1 on background
    border: '#DDE2D8', // decorative only (cards, dividers)
    'border-strong': '#818A82', // outlines that identify a control: 3.1:1+ on every background (WCAG 1.4.11)
    primary: brand.forest,
    'primary-foreground': '#FFFFFF',
    accent: brand.lime,
    'accent-foreground': brand.forest,
    danger: '#B42318',
    success: '#1D7146',
    warning: '#8A4F06', // 4.9:1+ as badge text on its 15% tint
    info: '#1F5FA8',
  },
  // Layered dark forest greens (no pure black); lime is reserved for actions, prices and icons.
  dark: {
    background: '#071A13',
    surface: '#10261D',
    'surface-muted': '#183428',
    text: '#F5F7F5',
    'text-muted': '#A3B5AA', // 8.4:1 on background, 7.4:1 on surface
    border: '#22402F', // decorative only (cards, dividers)
    'border-strong': '#667E70', // outlines that identify a control: 3.0:1+ on every background
    primary: '#B9F43B', // lime on dark keeps CTA contrast high
    'primary-foreground': brand.forest,
    accent: '#B9F43B',
    'accent-foreground': brand.forest,
    danger: '#F97066',
    success: '#47CD89',
    warning: '#FDB022',
    info: '#7CB4F5',
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, '3xl': 48 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 9999 } as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Converts #RRGGBB to "R G B" for `rgb(var(--x) / <alpha-value>)` usage. */
export function hexToRgbChannels(hex: string): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export function paletteToCssVars(palette: Palette): Record<`--color-${ColorName}`, string> {
  const entries = Object.entries(palette).map(([name, hex]) => [`--color-${name}`, hexToRgbChannels(hex)]);
  return Object.fromEntries(entries) as Record<`--color-${ColorName}`, string>;
}
