import { Card, Icon, Text } from '@/components/ui';
import { useMyProfile } from '../hooks';

/** Shown to the signed-in user while their account is suspended by a moderator. */
export function SuspendedNotice() {
  const profile = useMyProfile();
  if (profile.data?.status !== 'suspended') return null;
  return (
    <Card variant="warning" className="flex-row gap-3">
      <Icon name="alert-circle-outline" color="warning" />
      <Text variant="label" className="flex-1">
        Your account is suspended. You can browse and read your messages, but you can&apos;t list items, chat, make
        offers or leave reviews. You can still report problems and block users.
      </Text>
    </Card>
  );
}
