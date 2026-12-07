import '../global.css';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
// Per-weight imports: the package root would bundle all 18 Inter font files.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { useMyProfile } from '@/features/profile/hooks';
import { queryClient } from '@/lib/queryClient';
import { usePersistedStoresHydrated } from '@/lib/useHydrated';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

// Home tabs sit underneath everything else in the root stack: the start URL, guard
// fallbacks and modal screens (sign-in, listing form) all resolve on top of them.
export const unstable_settings = { anchor: '(tabs)' };

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const storesHydrated = usePersistedStoresHydrated();

  if ((!fontsLoaded && !fontError) || !storesHydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider>
              <RootNavigator />
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { scheme, colors } = useTheme();
  const { session, isReady } = useAuth();
  const hasCompletedOnboarding = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const profile = useMyProfile();

  const isSignedIn = !!session;
  const profileResolved = !isSignedIn || profile.isFetched;
  const needsProfileSetup = isSignedIn && profile.isSuccess && !profile.data?.username;
  const ready = isReady && profileResolved;
  // Where a blocked route sends the user. Must be explicit: without `redirectTo`,
  // Expo Router falls back to the first allowed route in *file-name* order, which
  // would open `legal/[doc]` (with no document) on first launch.
  const home: Href = !hasCompletedOnboarding ? '/onboarding' : needsProfileSetup ? '/profile-setup' : '/';

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: 'Inter_600SemiBold' },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {/* First launch only */}
        <Stack.Protected guard={!hasCompletedOnboarding} redirectTo={home}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>

        {/* Signed in, but profile not finished: the only reachable app screen */}
        <Stack.Protected guard={hasCompletedOnboarding && needsProfileSetup} redirectTo={home}>
          <Stack.Screen name="profile-setup" options={{ headerShown: false, gestureEnabled: false }} />
        </Stack.Protected>

        {/* Main app — guests may browse; actions call useRequireAuth() */}
        <Stack.Protected guard={hasCompletedOnboarding && !needsProfileSetup} redirectTo={home}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="listing/[id]" options={{ title: '' }} />
        </Stack.Protected>

        {/* Signed-in only */}
        <Stack.Protected guard={hasCompletedOnboarding && isSignedIn && !needsProfileSetup} redirectTo={home}>
          <Stack.Screen
            name="listing-form"
            options={{ headerShown: false, presentation: 'modal', gestureEnabled: false }}
          />
          <Stack.Screen name="my-listings" options={{ title: 'My listings' }} />
          <Stack.Screen name="favorites" options={{ title: 'Saved items' }} />
        </Stack.Protected>

        {/* Guest-only auth screens */}
        <Stack.Protected guard={hasCompletedOnboarding && !isSignedIn} redirectTo={home}>
          <Stack.Screen name="(auth)" options={{ headerShown: false, presentation: 'modal' }} />
        </Stack.Protected>

        {/* Reachable during the recovery flow, which signs the user in mid-way */}
        <Stack.Screen name="reset-password" options={{ title: 'Reset password', presentation: 'modal' }} />
        <Stack.Screen name="legal" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
