import { Alert, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Screen,
  Skeleton,
  Text,
  type IconName,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { signOut } from '@/features/auth/api';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { formatLocation } from '@/features/profile/components/LocationPicker';
import { SuspendedNotice } from '@/features/profile/components/SuspendedNotice';
import { useLocation, useMyProfile } from '@/features/profile/hooks';
import { ratingSummary } from '@/features/reviews/components/StarRating';
import { cn } from '@/lib/cn';
import { toUserMessage } from '@/lib/errors';
import { avatarUrl } from '@/lib/storage';
import { useAppearanceStore, type AppearancePreference } from '@/stores/appearanceStore';

const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function MenuRow({ icon, label, href, onPress }: { icon: IconName; label: string; href: Href; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress ?? (() => router.push(href))}
      className="flex-row items-center gap-3 py-3.5 active:opacity-70"
    >
      <Icon name={icon} size={20} color="text-muted" />
      <Text className="flex-1">{label}</Text>
      <Icon name="chevron-forward" size={18} color="text-muted" />
    </Pressable>
  );
}

function AppearancePicker() {
  const preference = useAppearanceStore((s) => s.preference);
  const setPreference = useAppearanceStore((s) => s.setPreference);
  return (
    <View className="gap-2 py-2">
      <Text variant="label">Appearance</Text>
      <View className="flex-row rounded-lg bg-surface-muted p-1" accessibilityRole="radiogroup">
        {APPEARANCE_OPTIONS.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: preference === o.value }}
            onPress={() => setPreference(o.value)}
            hitSlop={{ top: 4, bottom: 4 }}
            className={cn('h-9 flex-1 items-center justify-center rounded-md', preference === o.value && 'bg-surface')}
          >
            <Text variant="label" tone={preference === o.value ? 'default' : 'muted'}>
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function ProfileHeader() {
  const profile = useMyProfile();
  const location = useLocation(profile.data?.location_id);

  if (profile.isPending) {
    return (
      <View className="flex-row items-center gap-4">
        <Skeleton width={72} height={72} className="rounded-full" />
        <View className="flex-1 gap-2">
          <Skeleton width="60%" height={20} />
          <Skeleton width="40%" height={14} />
        </View>
      </View>
    );
  }
  if (profile.isError || !profile.data) return <ErrorState onRetry={() => void profile.refetch()} />;

  const p = profile.data;
  const photo = avatarUrl(p.avatar_path);
  const joined = new Date(p.created_at).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });

  return (
    <View className="gap-4">
      <SuspendedNotice />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="View your public profile"
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
        className="flex-row items-center gap-4 active:opacity-70"
      >
        <Avatar uri={photo} name={p.display_name} size={72} />
        <View className="flex-1 gap-0.5">
          <Text variant="heading">{p.display_name}</Text>
          <Text tone="muted">@{p.username}</Text>
          <Text variant="caption" tone="muted">
            {location.data ? `${formatLocation(location.data)} · ` : ''}Joined {joined}
          </Text>
          <Text variant="caption" tone="muted">
            {ratingSummary(p.rating_avg, p.rating_count)}
          </Text>
        </View>
        <Icon name="chevron-forward" size={18} color="text-muted" />
      </Pressable>
    </View>
  );
}

export default function ProfileScreen() {
  const { session } = useAuth();
  const requireActive = useRequireActive();

  const confirmSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => signOut().catch((e: unknown) => Alert.alert('Could not sign out', toUserMessage(e))),
      },
    ]);
  };

  return (
    <Screen scroll contentClassName="gap-6 pt-2">
      <Text variant="title">Profile</Text>

      {session ? (
        <ProfileHeader />
      ) : (
        <Card>
          <EmptyState
            icon="person-circle-outline"
            title="Join Pickle Hub"
            message="Sign in to sell gear, save favorites and message sellers."
            actionLabel="Sign in or create account"
            onAction={() => router.push('/sign-in')}
          />
        </Card>
      )}

      {session ? (
        <Card className="py-1">
          <MenuRow
            icon="create-outline"
            label="Edit profile"
            href="/edit-profile"
            onPress={() => requireActive('edit your profile', () => router.push('/edit-profile'))}
          />
          <MenuRow icon="pricetags-outline" label="My listings" href="/my-listings" />
          <MenuRow icon="receipt-outline" label="My deals" href="/transactions" />
          <MenuRow icon="cash-outline" label="My offers" href="/offers" />
          <MenuRow icon="heart-outline" label="Saved items" href="/favorites" />
          <MenuRow icon="notifications-outline" label="Notifications" href="/notifications" />
          <MenuRow icon="options-outline" label="Notification settings" href="/notification-settings" />
          <MenuRow icon="ban-outline" label="Blocked users" href="/blocked-users" />
          <MenuRow icon="person-outline" label="Account" href="/account" />
        </Card>
      ) : null}

      <Card className="py-1">
        <AppearancePicker />
      </Card>

      <Card className="py-1">
        <MenuRow icon="help-circle-outline" label="Help and safety" href="/help" />
        <MenuRow icon="document-text-outline" label="Terms of Service" href="/legal/terms" />
        <MenuRow icon="lock-closed-outline" label="Privacy Policy" href="/legal/privacy" />
        <MenuRow icon="people-outline" label="Community Guidelines" href="/legal/guidelines" />
      </Card>

      {session ? <Button title="Sign out" variant="secondary" icon="log-out-outline" onPress={confirmSignOut} /> : null}
    </Screen>
  );
}
