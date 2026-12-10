import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Icon, Logo, Text } from '@/components/ui';
import { LocationPicker } from '@/features/profile/components/LocationPicker';

interface HomeHeaderProps {
  locationId: string | null;
  onLocationChange: (locationId: string) => void;
  /** Notifications need an account, so the bell is hidden for guests. */
  showNotifications: boolean;
  unreadNotifications: number;
}

/** Wordmark, browsing-location selector and notifications bell. */
export function HomeHeader({ locationId, onLocationChange, showNotifications, unreadNotifications }: HomeHeaderProps) {
  return (
    <View className="h-14 flex-row items-center gap-3">
      <Logo width={112} />
      <View className="h-6 w-px bg-border" />
      <View className="flex-1">
        <LocationPicker variant="chip" value={locationId} onChange={onLocationChange} />
      </View>
      {showNotifications ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : 'Notifications'}
          hitSlop={4}
          onPress={() => router.push('/notifications')}
          className="-mr-2 h-11 w-11 items-center justify-center active:opacity-70"
        >
          <Icon name="notifications-outline" size={26} />
          {unreadNotifications ? (
            <View className="absolute right-1.5 top-1.5 min-w-4 items-center rounded-full bg-danger px-1">
              <Text variant="caption" weight="bold" tone="inverse" style={{ fontSize: 10 }}>
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}
