/** @type {import('tailwindcss').Config} */
const colorNames = [
  'background',
  'surface',
  'surface-muted',
  'text',
  'text-muted',
  'border',
  'border-strong',
  'primary',
  'primary-foreground',
  'accent',
  'accent-foreground',
  'danger',
  'success',
  'warning',
  'info',
];

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: Object.fromEntries(colorNames.map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`])),
      // One family per weight: Android ignores fontWeight for custom fonts, so
      // never combine these with font-bold/font-semibold weight utilities.
      fontFamily: {
        sans: ['Inter_400Regular'],
        'inter-medium': ['Inter_500Medium'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
      },
      borderRadius: { sm: '8px', md: '12px', lg: '16px', xl: '24px' },
    },
  },
  plugins: [],
};
