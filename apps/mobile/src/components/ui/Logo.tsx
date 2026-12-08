import { Image } from 'expo-image';
import { useTheme } from '@/theme/ThemeProvider';

// Tightly cropped copies of assets/brand/pickle-hub-logo-{light,dark}-bg.png (1618×333).
const LOGO_LIGHT_BG = require('../../../assets/brand/logo-inapp-light.png');
const LOGO_DARK_BG = require('../../../assets/brand/logo-inapp-dark.png');
const ASPECT = 1618 / 333;

interface LogoProps {
  /** Rendered width in points; height follows the logo's aspect ratio. */
  width?: number;
}

/** The Pickle Hub wordmark, in the version that suits the current light or dark theme. */
export function Logo({ width = 140 }: LogoProps) {
  const { scheme } = useTheme();
  return (
    <Image
      source={scheme === 'dark' ? LOGO_DARK_BG : LOGO_LIGHT_BG}
      style={{ width, height: width / ASPECT }}
      contentFit="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Pickle Hub"
    />
  );
}
