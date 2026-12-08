import { useRef, useState, type ComponentProps } from 'react';
import {
  FlatList,
  Pressable,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Button, Logo, Screen, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useTheme } from '@/theme/ThemeProvider';

interface Slide {
  key: string;
  /** Material Community Icons (Ionicons has no handshake). Unused on the logo slide. */
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  body: string;
}

const SLIDES: Slide[] = [
  {
    key: 'welcome',
    icon: 'storefront-outline',
    title: 'Your Court. Your Gear.\nYour Marketplace.',
    body: 'Pickle Hub is the marketplace built only for pickleball players in the Philippines.',
  },
  {
    key: 'buy-sell',
    icon: 'storefront-outline',
    title: 'Buy and sell with one account',
    body: 'Find new and pre-owned paddles, shoes and accessories, or list your own gear in minutes.',
  },
  {
    key: 'trust',
    icon: 'handshake-outline',
    title: 'Deal with confidence',
    body: 'Chat, negotiate offers and arrange safe meetups. Seller ratings come only from completed deals.',
  },
];

export default function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const listRef = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);
  const isLast = index === SLIDES.length - 1;

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const finish = (then?: () => void) => {
    completeOnboarding();
    then?.();
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View className="flex-row justify-end px-5 py-2">
        {!isLast ? (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => finish()}>
            <Text variant="label" tone="muted">
              Skip
            </Text>
          </Pressable>
        ) : (
          <View className="h-5" />
        )}
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        renderItem={({ item }) => (
          <View style={{ width }} className="flex-1 items-center justify-center gap-6 px-8">
            {item.key === 'welcome' ? (
              <Logo width={260} />
            ) : (
              <View className="h-36 w-36 items-center justify-center rounded-full bg-primary">
                <MaterialCommunityIcons
                  name={item.icon}
                  size={72}
                  color={colors['primary-foreground']}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
              </View>
            )}
            <Text variant="display" className="text-center">
              {item.title}
            </Text>
            <Text tone="muted" className="text-center">
              {item.body}
            </Text>
          </View>
        )}
      />

      <View className="gap-6 px-5 pb-4">
        <View className="flex-row justify-center gap-2" accessibilityLabel={`Page ${index + 1} of ${SLIDES.length}`}>
          {SLIDES.map((s, i) => (
            <View key={s.key} className={cn('h-2 rounded-full', i === index ? 'w-6 bg-primary' : 'w-2 bg-border')} />
          ))}
        </View>
        {isLast ? (
          <View className="gap-3">
            <Button title="Start browsing" variant="accent" size="lg" onPress={() => finish()} />
            <Button
              title="Sign in or create account"
              variant="ghost"
              onPress={() => finish(() => router.push('/sign-in'))}
            />
          </View>
        ) : (
          <Button
            title="Next"
            size="lg"
            onPress={() => {
              listRef.current?.scrollToIndex({ index: index + 1, animated: true });
              setIndex(index + 1);
            }}
          />
        )}
      </View>
    </Screen>
  );
}
