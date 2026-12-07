import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema, type ResetPasswordInput } from '@picklehub/shared';
import { CodeInput } from '@/components/form/CodeInput';
import { FormInput } from '@/components/form/FormInput';
import { Button, Screen, Text } from '@/components/ui';
import { resetPasswordWithCode } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';

export default function ResetPasswordScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (code.length !== 6) {
      setFormError('Enter the 6-digit code from your email.');
      return;
    }
    setFormError(null);
    try {
      await resetPasswordWithCode(email, code, values);
      Alert.alert('Password updated', 'You are now signed in with your new password.');
      router.dismissTo('/');
    } catch (error) {
      setFormError(toUserMessage(error));
    }
  });

  return (
    <Screen scroll keyboardAware edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <View className="gap-2">
        <Text tone="muted">
          Enter the code sent to <Text weight="semibold">{email}</Text> and choose a new password.
        </Text>
      </View>
      <CodeInput value={code} onChange={setCode} />
      <FormInput
        control={control}
        name="password"
        label="New password"
        hint="At least 8 characters, with letters and numbers"
        secureTextEntry
        secureToggle
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <FormInput
        control={control}
        name="confirmPassword"
        label="Confirm new password"
        secureTextEntry
        secureToggle
        autoComplete="new-password"
        textContentType="newPassword"
      />
      {formError ? <Text tone="danger">{formError}</Text> : null}
      <Button title="Update password" onPress={() => void onSubmit()} loading={formState.isSubmitting} />
    </Screen>
  );
}
