import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { CodeInput } from '@/components/form/CodeInput';
import { Button, Screen, Text } from '@/components/ui';
import { resendSignUpCode, verifySignUpCode } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const verify = async () => {
    if (code.length !== 6 || verifying) return;
    setError(null);
    setVerifying(true);
    try {
      // On success the auth guard moves the user on to profile setup.
      await verifySignUpCode(email, code);
    } catch (e) {
      setError(toUserMessage(e));
      setVerifying(false);
    }
  };

  const resend = async () => {
    setError(null);
    setNotice(null);
    try {
      await resendSignUpCode(email);
      setNotice('We sent you a new code.');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      setError(toUserMessage(e));
    }
  };

  return (
    <Screen scroll keyboardAware edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <View className="gap-2">
        <Text variant="title">Check your email</Text>
        <Text tone="muted">
          Enter the 6-digit code we sent to <Text weight="semibold">{email}</Text>.
        </Text>
      </View>

      <CodeInput value={code} onChange={setCode} error={!!error} />

      {error ? (
        <Text tone="danger" accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : notice ? (
        <Text tone="success" accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      <Button title="Verify email" onPress={verify} loading={verifying} disabled={code.length !== 6} />
      <Button
        title={cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        variant="ghost"
        onPress={resend}
        disabled={cooldown > 0 || !email}
      />
    </Screen>
  );
}
