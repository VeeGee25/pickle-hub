import { Pressable, Text as RNText, View, type ColorValue } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs, type BottomTabBarButtonProps } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Text, type IconName } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useUnreadCounts } from '@/features/messaging/hooks';
import { useStartSelling } from '@/features/sell/useStartSelling';
import { useTheme } from '@/theme/ThemeProvider';

/** Tabs that need an account. Guests tapping them are sent to sign-in instead. */
const PROTECTED_TABS = new Set(['inbox']);

function tabIcon(outline: IconName, filled: IconName) {
  function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
    // The navigator passes a theme-aware tint colour.
    return <Ionicons name={focused ? filled : outline} size={size} color={String(color)} />;
  }
  return TabIcon;
}

/** The compact lime "Sell" action in the middle of the tab bar, sized like its neighbours. */
function SellTabButton({ onPress, accessibilityState }: BottomTabBarButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sell an item"
      accessibilityState={accessibilityState}
      onPress={onPress}
      className="flex-1 items-center justify-center gap-1 active:opacity-80"
    >
      <View className="h-8 w-11 items-center justify-center rounded-md bg-accent">
        <Icon name="add" size={24} color="accent-foreground" />
      </View>
      <Text variant="caption" weight="medium" tone="muted" style={{ fontSize: 12 }}>
        Sell
      </Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const { startNew } = useStartSelling();
  const unread = useUnreadCounts().data?.messages ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors['text-muted'],
        // Labels grow with the system font size, capped so all five still fit the bar.
        tabBarLabel: ({ color, children }) => (
          <RNText
            maxFontSizeMultiplier={1.3}
            numberOfLines={1}
            style={{ color, fontFamily: 'Inter_500Medium', fontSize: 12 }}
          >
            {children}
          </RNText>
        ),
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          height: 64 + insets.bottom,
          paddingTop: 8,
        },
      }}
      screenListeners={({ route }) => ({
        tabPress: (e) => {
          if (route.name === 'sell') {
            // Selling opens the listing form as a modal flow (handles sign-in and draft resume).
            e.preventDefault();
            startNew();
            return;
          }
          if (!session && PROTECTED_TABS.has(route.name)) {
            e.preventDefault();
            router.push({ pathname: '/sign-in', params: { redirect: `/${route.name}` } });
          }
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home-outline', 'home') }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: tabIcon('search-outline', 'search') }} />
      <Tabs.Screen
        name="sell"
        options={{ title: 'Sell', tabBarLabel: () => null, tabBarButton: (props) => <SellTabButton {...props} /> }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: 'Inbox',
          tabBarIcon: tabIcon('chatbubble-outline', 'chatbubble'),
          tabBarBadge: session && unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors['primary-foreground'], fontSize: 11 },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle-outline', 'person-circle') }}
      />
    </Tabs>
  );
}
