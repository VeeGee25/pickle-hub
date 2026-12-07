import { useCallback, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SwitchRow } from '@/components/form/SwitchRow';
import { Button, Card, ErrorState, Screen, Skeleton, Text } from '@/components/ui';
import type { PreferenceKey } from '@/features/notifications/api';
import { useNotificationPreferences, useUpdateNotificationPreference } from '@/features/notifications/hooks';
import { toUserMessage } from '@/lib/errors';
import { getPushStatus, getPushSupport, registerForPush, type PushStatus } from '@/lib/push';

const ROWS: { key: PreferenceKey; label: string; description: string }[] = [
  { key: 'messages', label: 'Messages', description: 'New chat messages' },
  { key: 'offers', label: 'Offers', description: 'New offers, counteroffers, declines and expiries' },
  { key: 'transactions', label: 'Deals', description: 'Accepted offers, handover updates and confirmations' },
  { key: 'reviews', label: 'Reviews', description: 'When someone reviews you' },
];

export default function NotificationSettingsScreen() {
  const prefs = useNotificationPreferences();
  const update = useUpdateNotificationPreference();
  const support = getPushSupport();
  const [push, setPush] = useState<PushStatus | null>(null);
  const [enabling, setEnabling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void getPushStatus().then(setPush);
    }, []),
  );

  const enablePush = async () => {
    setEnabling(true);
    try {
      setPush(await registerForPush({ prompt: true }));
    } catch (e) {
      Alert.alert('Could not turn on notifications', toUserMessage(e));
    } finally {
      setEnabling(false);
    }
  };

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <Card className="gap-2">
        <Text variant="heading">Push notifications</Text>
        {!support.supported ? (
          <Text tone="muted">{support.reason} You&apos;ll still see updates in the app.</Text>
        ) : push === 'enabled' ? (
          <Text tone="muted">On for this phone.</Text>
        ) : push === 'denied' ? (
          <>
            <Text tone="muted">Notifications are blocked for Pickle Hub in your phone settings.</Text>
            <Button title="Open settings" variant="secondary" onPress={() => void Linking.openSettings()} />
          </>
        ) : (
          <>
            <Text tone="muted">Get alerted about messages, offers and deals even when the app is closed.</Text>
            <Button title="Turn on notifications" loading={enabling} onPress={() => void enablePush()} />
          </>
        )}
      </Card>

      <View className="gap-4">
        <Text variant="heading">Notify me about</Text>
        {prefs.isPending ? (
          <Skeleton height={160} />
        ) : prefs.isError || !prefs.data ? (
          <ErrorState onRetry={() => void prefs.refetch()} />
        ) : (
          ROWS.map((row) => (
            <SwitchRow
              key={row.key}
              label={row.label}
              description={row.description}
              value={prefs.data![row.key]}
              onChange={(value) =>
                update.mutate(
                  { key: row.key, value },
                  { onError: (e) => Alert.alert('Could not save', toUserMessage(e)) },
                )
              }
            />
          ))
        )}
        <Text variant="caption" tone="muted">
          These settings apply to push and in-app notifications. Account and safety notices are always sent.
        </Text>
      </View>
    </Screen>
  );
}
