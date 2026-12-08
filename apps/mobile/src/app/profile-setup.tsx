import { useState } from 'react';
import { View } from 'react-native';
import { useController, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { profileSetupSchema, usernameSchema, type ProfileSetupInput } from '@picklehub/shared';
import { FormInput } from '@/components/form/FormInput';
import { Button, Screen, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { signOut } from '@/features/auth/api';
import { isUsernameAvailable } from '@/features/profile/api';
import { LocationPicker } from '@/features/profile/components/LocationPicker';
import { useUpdateMyProfile } from '@/features/profile/hooks';
import { toUserMessage } from '@/lib/errors';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

function nameFromProvider(metadata: Record<string, unknown> | undefined): string {
  const name = metadata?.full_name ?? metadata?.name;
  return typeof name === 'string' ? name.trim().slice(0, 50) : '';
}

export default function ProfileSetupScreen() {
  const { session } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const updateProfile = useUpdateMyProfile();
  const { control, handleSubmit, setError } = useForm<ProfileSetupInput>({
    resolver: zodResolver(profileSetupSchema),
    // Google accounts come with a name; prefill it (the user can change it).
    defaultValues: { username: '', displayName: nameFromProvider(session?.user.user_metadata), bio: '' },
  });
  const location = useController({ control, name: 'locationId' });

  // Live username availability (debounced; stale requests are cancelled).
  const username = useWatch({ control, name: 'username' });
  const debouncedUsername = useDebouncedValue(username?.trim().toLowerCase() ?? '', 400);
  const formatOk = usernameSchema.safeParse(debouncedUsername).success;
  const availability = useQuery({
    queryKey: ['me', 'username-available', debouncedUsername],
    queryFn: ({ signal }) => isUsernameAvailable(debouncedUsername, signal),
    enabled: formatOk,
    staleTime: 10_000,
  });
  const usernameHint = !formatOk
    ? 'Letters, numbers and underscores (3–24)'
    : availability.isFetching
      ? 'Checking availability…'
      : availability.data
        ? '✓ Available'
        : undefined;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (availability.data === false) {
      setError('username', { message: 'That username is taken' });
      return;
    }
    try {
      await updateProfile.mutateAsync(values);
      // Root guard switches to the main app once the profile has a username.
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '23505') setError('username', { message: 'That username is taken' });
      else setFormError(toUserMessage(error));
    }
  });

  return (
    <Screen scroll keyboardAware edges={['top', 'left', 'right', 'bottom']} contentClassName="gap-6 pt-6">
      <View className="gap-2">
        <Text variant="title">Set up your profile</Text>
        <Text tone="muted">This is what buyers and sellers will see. You can change it later.</Text>
      </View>

      <View className="gap-4">
        <FormInput
          control={control}
          name="username"
          label="Username"
          leftIcon="at"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={24}
          hint={usernameHint}
        />
        {formatOk && availability.data === false ? (
          <Text variant="caption" tone="danger" className="-mt-3">
            That username is taken
          </Text>
        ) : null}
        <FormInput
          control={control}
          name="displayName"
          label="Display name"
          leftIcon="person-outline"
          maxLength={50}
          autoComplete="name"
        />
        <LocationPicker
          value={location.field.value}
          onChange={location.field.onChange}
          error={location.fieldState.error?.message}
        />
        <FormInput
          control={control}
          name="bio"
          label="Bio (optional)"
          placeholder="e.g. 3.5 player, Saturday mornings in Quezon City"
          multiline
          maxLength={300}
          className="min-h-24 py-3 font-sans text-base text-text"
          textAlignVertical="top"
        />
      </View>

      {formError ? <Text tone="danger">{formError}</Text> : null}

      <View className="gap-3">
        <Button title="Continue" onPress={() => void onSubmit()} loading={updateProfile.isPending} />
        <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
      </View>
    </Screen>
  );
}
