import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useController, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { profileSetupSchema, usernameSchema, type ProfileSetupInput } from '@picklehub/shared';
import { FormInput } from '@/components/form/FormInput';
import { Avatar, Button, ErrorState, MenuSheet, Screen, Skeleton, Text, type MenuAction } from '@/components/ui';
import { isUsernameAvailable, type Profile } from '@/features/profile/api';
import { AvatarSelectionError, pickAvatar } from '@/features/profile/avatar';
import { LocationPicker } from '@/features/profile/components/LocationPicker';
import { useMyProfile, useUpdateAvatar, useUpdateMyProfile } from '@/features/profile/hooks';
import { toUserMessage } from '@/lib/errors';
import { avatarUrl } from '@/lib/storage';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

function usernameLockedUntil(p: Profile): Date | null {
  if (!p.username_changed_at) return null;
  const until = new Date(new Date(p.username_changed_at).getTime() + 30 * 86_400_000);
  return until > new Date() ? until : null;
}

function EditProfileForm({ profile }: { profile: Profile }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [photoMenu, setPhotoMenu] = useState(false);
  const update = useUpdateMyProfile();
  const avatar = useUpdateAvatar();
  const lockedUntil = usernameLockedUntil(profile);

  const { control, handleSubmit, setError } = useForm<ProfileSetupInput>({
    resolver: zodResolver(profileSetupSchema),
    defaultValues: {
      username: profile.username ?? '',
      displayName: profile.display_name ?? '',
      locationId: profile.location_id ?? undefined,
      bio: profile.bio ?? '',
    },
  });
  const location = useController({ control, name: 'locationId' });

  const username = useWatch({ control, name: 'username' });
  const debounced = useDebouncedValue(username?.trim().toLowerCase() ?? '', 400);
  const changed = debounced !== profile.username;
  const formatOk = usernameSchema.safeParse(debounced).success;
  const availability = useQuery({
    queryKey: ['me', 'username-available', debounced],
    queryFn: ({ signal }) => isUsernameAvailable(debounced, signal),
    enabled: formatOk && changed,
    staleTime: 10_000,
  });
  const usernameHint = lockedUntil
    ? `You can change your username again on ${lockedUntil.toLocaleDateString('en-PH', { month: 'long', day: 'numeric' })}.`
    : !changed
      ? 'Usernames can be changed once every 30 days.'
      : !formatOk
        ? 'Letters, numbers and underscores (3–24)'
        : availability.isFetching
          ? 'Checking availability…'
          : availability.data
            ? '✓ Available'
            : undefined;

  const choosePhoto = (source: 'camera' | 'library') => {
    void (async () => {
      try {
        const uri = await pickAvatar(source);
        if (!uri) return;
        await avatar.mutateAsync({ uri, previousPath: profile.avatar_path });
      } catch (e) {
        Alert.alert('Could not update photo', e instanceof AvatarSelectionError ? e.message : toUserMessage(e));
      }
    })();
  };

  const photoActions: MenuAction[] = [
    { label: 'Take photo', icon: 'camera-outline', onPress: () => choosePhoto('camera') },
    { label: 'Choose from library', icon: 'images-outline', onPress: () => choosePhoto('library') },
    ...(profile.avatar_path
      ? [
          {
            label: 'Remove photo',
            icon: 'trash-outline' as const,
            destructive: true,
            onPress: () =>
              avatar.mutate(
                { uri: null, previousPath: profile.avatar_path },
                { onError: (e) => Alert.alert('Could not remove photo', toUserMessage(e)) },
              ),
          },
        ]
      : []),
  ];

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    if (changed && availability.data === false) {
      setError('username', { message: 'That username is taken' });
      return;
    }
    try {
      await update.mutateAsync(values);
      router.back();
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '23505') setError('username', { message: 'That username is taken' });
      else setFormError(toUserMessage(error));
    }
  });

  return (
    <Screen scroll keyboardAware edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <View className="items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          onPress={() => setPhotoMenu(true)}
          disabled={avatar.isPending}
          className="active:opacity-70"
        >
          <Avatar uri={avatarUrl(profile.avatar_path)} name={profile.display_name} size={96} />
        </Pressable>
        <Button
          title={avatar.isPending ? 'Updating photo…' : 'Change photo'}
          variant="ghost"
          size="sm"
          fullWidth={false}
          align="center"
          loading={avatar.isPending}
          onPress={() => setPhotoMenu(true)}
        />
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
          editable={!lockedUntil}
          hint={usernameHint}
        />
        {changed && formatOk && availability.data === false ? (
          <Text variant="caption" tone="danger" className="-mt-3">
            That username is taken
          </Text>
        ) : null}
        <FormInput control={control} name="displayName" label="Display name" leftIcon="person-outline" maxLength={50} />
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
      <Button title="Save changes" onPress={() => void onSubmit()} loading={update.isPending} />

      <MenuSheet visible={photoMenu} onClose={() => setPhotoMenu(false)} actions={photoActions} />
    </Screen>
  );
}

export default function EditProfileScreen() {
  const profile = useMyProfile();
  if (profile.isPending) {
    return (
      <View className="items-center gap-4 p-6">
        <Skeleton width={96} height={96} className="rounded-full" />
        <Skeleton height={48} />
        <Skeleton height={48} />
      </View>
    );
  }
  if (profile.isError || !profile.data) return <ErrorState onRetry={() => void profile.refetch()} />;
  return <EditProfileForm profile={profile.data} />;
}
