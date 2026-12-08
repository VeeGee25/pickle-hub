import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Link, router } from 'expo-router';
import { useController, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signUpSchema, type SignUpInput } from '@picklehub/shared';
import { FormInput } from '@/components/form/FormInput';
import { Button, Icon, Screen, Text } from '@/components/ui';
import { signUp } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import { cn } from '@/lib/cn';
import { GoogleSignInButton } from '@/features/auth/components/GoogleSignInButton';

export default function SignUpScreen() {
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', confirmPassword: '', acceptTerms: false },
  });
  const terms = useController({ control, name: 'acceptTerms' });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { needsVerification } = await signUp(values);
      if (needsVerification) {
        router.replace({ pathname: '/verify-email', params: { email: values.email } });
      }
    } catch (error) {
      setFormError(toUserMessage(error));
    }
  });

  return (
    <Screen scroll keyboardAware edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <View className="gap-2">
        <Text variant="title">Create your account</Text>
        <Text tone="muted">One account to buy and sell pickleball gear.</Text>
      </View>

      <View className="gap-4">
        <FormInput
          control={control}
          name="email"
          label="Email"
          leftIcon="mail-outline"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <FormInput
          control={control}
          name="password"
          label="Password"
          leftIcon="lock-closed-outline"
          hint="At least 8 characters, with letters and numbers"
          secureTextEntry
          secureToggle
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <FormInput
          control={control}
          name="confirmPassword"
          label="Confirm password"
          leftIcon="lock-closed-outline"
          secureTextEntry
          secureToggle
          autoComplete="new-password"
          textContentType="newPassword"
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: terms.field.value === true }}
          onPress={() => terms.field.onChange(!terms.field.value)}
          className="flex-row items-start gap-3"
        >
          <View
            className={cn(
              'mt-0.5 h-6 w-6 items-center justify-center rounded-md border',
              terms.field.value ? 'border-primary bg-primary' : 'border-border bg-surface',
            )}
          >
            {terms.field.value ? <Icon name="checkmark" size={16} color="primary-foreground" /> : null}
          </View>
          <Text variant="label" weight="regular" className="flex-1">
            I agree to the{' '}
            <Link href="/legal/terms">
              <Text variant="label" tone="primary">
                Terms of Service
              </Text>
            </Link>{' '}
            and{' '}
            <Link href="/legal/privacy">
              <Text variant="label" tone="primary">
                Privacy Policy
              </Text>
            </Link>
            .
          </Text>
        </Pressable>
        {terms.fieldState.error ? (
          <Text variant="caption" tone="danger">
            {terms.fieldState.error.message}
          </Text>
        ) : null}
      </View>

      {formError ? (
        <Text tone="danger" accessibilityLiveRegion="assertive">
          {formError}
        </Text>
      ) : null}

      <Button title="Create account" onPress={() => void onSubmit()} loading={formState.isSubmitting} />
      <GoogleSignInButton />

      <View className="flex-row justify-center gap-1">
        <Text tone="muted">Already have an account?</Text>
        <Link href="/sign-in" replace>
          <Text weight="semibold" tone="primary">
            Sign in
          </Text>
        </Link>
      </View>
    </Screen>
  );
}
