import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@picklehub/shared';
import { FormInput } from '@/components/form/FormInput';
import { Button, Screen, Text } from '@/components/ui';
import { requestPasswordReset } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';

export default function ForgotPasswordScreen() {
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await requestPasswordReset(values);
      // Same response whether or not the account exists (prevents account enumeration).
      router.push({ pathname: '/reset-password', params: { email: values.email } });
    } catch (error) {
      setFormError(toUserMessage(error));
    }
  });

  return (
    <Screen scroll keyboardAware edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <View className="gap-2">
        <Text variant="title">Forgot your password?</Text>
        <Text tone="muted">Enter your email and we will send you a code to reset it.</Text>
      </View>
      <FormInput
        control={control}
        name="email"
        label="Email"
        leftIcon="mail-outline"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        onSubmitEditing={() => void onSubmit()}
      />
      {formError ? <Text tone="danger">{formError}</Text> : null}
      <Button title="Send reset code" onPress={() => void onSubmit()} loading={formState.isSubmitting} />
    </Screen>
  );
}
