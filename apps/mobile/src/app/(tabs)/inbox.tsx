import { EmptyState, Screen, Text } from '@/components/ui';

// PHASE 3: replaced by the real-time conversation list.
export default function InboxScreen() {
  return (
    <Screen contentClassName="pt-2">
      <Text variant="title" className="px-5">
        Inbox
      </Text>
      <EmptyState
        icon="chatbubbles-outline"
        title="No conversations yet"
        message="When you message a seller or receive an offer, it will show up here."
      />
    </Screen>
  );
}
