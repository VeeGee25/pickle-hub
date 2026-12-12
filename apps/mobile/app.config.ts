import type { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Dynamic Expo config. Secrets are never read here — only public identifiers.
 * The EAS project ID is public (it identifies the project on expo.dev); EAS_PROJECT_ID overrides it.
 */
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? 'a9efc2f1-8463-481e-b849-b7e85fdd1c5d';
// Google sign-in on iOS needs the reversed iOS client ID as a URL scheme. The plugin is only
// added once that ID is configured (docs/google-sign-in.md); Android needs no plugin options.
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleSigninPlugin: [string, { iosUrlScheme: string }][] = googleIosClientId
  ? [
      [
        '@react-native-google-signin/google-signin',
        { iosUrlScheme: `com.googleusercontent.apps.${googleIosClientId.replace('.apps.googleusercontent.com', '')}` },
      ],
    ]
  : [];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Pickle Hub',
  slug: 'pickle-hub',
  scheme: 'picklehub',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'ph.picklehub.app',
    supportsTablet: false,
    infoPlist: {
      NSCameraUsageDescription: 'Pickle Hub uses your camera so you can photograph gear you want to sell.',
      NSPhotoLibraryUsageDescription:
        'Pickle Hub accesses your photos so you can add pictures to your listings and messages.',
    },
  },
  android: {
    package: 'ph.picklehub.app',
    adaptiveIcon: {
      backgroundColor: '#12372A',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 260,
        resizeMode: 'contain',
        backgroundColor: '#12372A',
        dark: { image: './assets/splash-icon.png', backgroundColor: '#0B1F17' },
      },
    ],
    [
      'expo-location',
      {
        // Foreground only, approximate: the app only needs the city or municipality.
        locationWhenInUsePermission:
          'Pickle Hub uses your approximate location to find your city so it can show gear for sale near you.',
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        isIosReducedAccuracyByDefault: true,
        locationFullAccuracyPermission: false,
        motionUsagePermission: false,
      },
    ],
    ...googleSigninPlugin,
    'expo-font',
    'expo-secure-store',
    'expo-image',
    'expo-web-browser',
    ['expo-notifications', { color: '#12372A' }],
  ],
  experiments: { typedRoutes: true },
  extra: {
    eas: { projectId: EAS_PROJECT_ID },
  },
});
