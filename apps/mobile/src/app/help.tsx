import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Card, Icon, Screen, Text } from '@/components/ui';

const FAQ: { q: string; a: string }[] = [
  {
    q: 'How do I buy something?',
    a: 'Open a listing and tap Chat with seller to ask questions, or Make an offer. When the seller accepts, the item is reserved for you and a deal is created. Agree on the handover in the deal screen, and confirm once you have the item.',
  },
  {
    q: 'How do offers work?',
    a: 'An offer can be up to the listed price. The seller can accept, decline or counter. Offers expire after 48 hours without a reply. You can have one open offer per listing.',
  },
  {
    q: 'Does Pickle Hub handle payments?',
    a: "No. Pickle Hub doesn't process payments, hold money or offer buyer protection. Pay only after you've inspected the item, and never share bank passwords, card details, PINs or one-time codes.",
  },
  {
    q: 'When is a deal complete?',
    a: 'When both of you confirm in the deal screen. The listing is then marked sold, and you can review each other for 30 days.',
  },
  {
    q: 'How do I stay safe at a meetup?',
    a: 'Meet in a busy public place during the day, bring a friend if you can, and inspect the item before paying. If something feels wrong, walk away and report the user.',
  },
  {
    q: 'Someone is harassing me or I think it’s a scam',
    a: 'Open their profile or your chat with them, tap the ⋯ menu and choose Report or Block. Blocked users can’t message you or make offers on your listings. Reports are saved for the Pickle Hub moderators and kept private.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Go to Profile → Account → Delete account. Finish or cancel any open deals first.',
  },
];

function Item({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((v) => !v)}
      className="gap-2 py-3.5"
    >
      <View className="flex-row items-center gap-3">
        <Text weight="semibold" className="flex-1">
          {q}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="text-muted" />
      </View>
      {open ? <Text tone="muted">{a}</Text> : null}
    </Pressable>
  );
}

export default function HelpScreen() {
  return (
    <Screen scroll edges={['left', 'right', 'bottom']} contentClassName="gap-6 pt-4">
      <Card className="py-1">
        {FAQ.map((f) => (
          <Item key={f.q} {...f} />
        ))}
      </Card>
      <Card variant="muted" className="gap-2">
        <Text weight="semibold">Community Guidelines</Text>
        <Text variant="label" tone="muted">
          What you can sell and how to treat other players.
        </Text>
        <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/legal/guidelines')}>
          <Text variant="label" tone="primary">
            Read the guidelines
          </Text>
        </Pressable>
      </Card>
    </Screen>
  );
}
