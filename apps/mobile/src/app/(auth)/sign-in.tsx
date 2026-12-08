import { useState } from 'react';
import { View } from 'react-native';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@picklehub/shared';
import { FormInput } from '@/components/form/FormInput';
import { Button, Logo, Screen, Text } from '@/components/ui';
import { signIn } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import { GoogleSignInButton } from '@/features/auth/components/GoogleSignInButton';

export default function SignInScreen() {
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, getValues, formState } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signIn(values);
      // The auth guard removes the sign-in screens, which returns the user to the screen they
      // came from; an explicit redirect target (from a deep link) takes precedence.
      if (redirect && redirect.startsWith('/')) router.replace(redirect as never);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'email_not_confirmed') {
        router.push({ pathname: '/verify-email', params: { email: getValues('email') } });
        return;
      }
      setFormError(toUserMessage(error));
    }
  });

  return (
    <Screen scroll keyboardAware edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <View className="gap-2">
        <View className="mb-4 items-center">
          <Logo width={200} />
        </View>
        <Text variant="title">Welcome back</Text>
        <Text tone="muted">Sign in to buy, sell and chat with players.</Text>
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
          returnKeyType="next"
        />
        <FormInput
          control={control}
          name="password"
          label="Password"
          leftIcon="lock-closed-outline"
          secureTextEntry
          secureToggle
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void onSubmit()}
        />
        <Link href="/forgot-password" className="self-end">
          <Text variant="label" tone="primary">
            Forgot password?
          </Text>
        </Link>
      </View>

      {formError ? (
        <Text tone="danger" accessibilityLiveRegion="assertive">
          {formError}
        </Text>
      ) : null}

      <Button title="Sign in" onPress={() => void onSubmit()} loading={formState.isSubmitting} />
      <GoogleSignInButton redirect={redirect} />

      <View className="flex-row justify-center gap-1">
        <Text tone="muted">New to Pickle Hub?</Text>
        <Link href={{ pathname: '/sign-up', params: redirect ? { redirect } : {} }} replace>
          <Text weight="semibold" tone="primary">
            Create an account
          </Text>
        </Link>
      </View>
    </Screen>
  );
}
