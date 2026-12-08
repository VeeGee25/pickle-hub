import { useState } from 'react';
import { View } from 'react-native';
import { Link, router } from 'expo-router';
import { Button, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { GoogleSignInError, isGoogleSignInAvailable, signInWithGoogle } from '../google';

interface GoogleSignInButtonProps {
  /** In-app path to open after signing in (from a deep link); otherwise the auth guard decides. */
  redirect?: string;
}

/**
 * "Continue with Google", with an "or" divider above it. Renders nothing in Expo Go or
 * until Google sign-in is configured, so email sign-in keeps working everywhere.
 */
export function GoogleSignInButton({ redirect }: GoogleSignInButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!isGoogleSignInAvailable()) return null;

  const onPress = async () => {
    setError(null);
    setBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn && redirect?.startsWith('/')) router.replace(redirect as never);
    } catch (e) {
      setError(e instanceof GoogleSignInError ? e.message : toUserMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="h-px flex-1 bg-border" />
        <Text variant="caption" tone="muted">
          or
        </Text>
        <View className="h-px flex-1 bg-border" />
      </View>
      <Button
        title="Continue with Google"
        icon="logo-google"
        variant="secondary"
        loading={busy}
        onPress={() => void onPress()}
      />
      {error ? (
        <Text tone="danger" accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}
      <Text variant="caption" tone="muted" className="text-center">
        By continuing with Google you agree to the{' '}
        <Link href="/legal/terms">
          <Text variant="caption" tone="primary">
            Terms
          </Text>
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy">
          <Text variant="caption" tone="primary">
            Privacy Policy
          </Text>
        </Link>
        .
      </Text>
    </View>
  );
}
