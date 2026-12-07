import { useState } from 'react';
import { View } from 'react-native';
import { counterAmountSchema, formatPHP, offerAmountSchema } from '@picklehub/shared';
import { Button, Card, Icon, Input, Sheet, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';

type Mode =
  | { kind: 'make'; listingTitle: string; price: number; isNegotiable: boolean }
  | { kind: 'counter'; listingTitle: string; price: number; currentOffer: number };

interface OfferSheetProps {
  visible: boolean;
  mode: Mode;
  onClose: () => void;
  /** Resolve on success; throw to show the error in the sheet. */
  onSubmit: (amount: number) => Promise<void>;
}

/** Amount entry for a new offer or a seller's counteroffer. Validated here and again in Postgres. */
export function OfferSheet({ visible, mode, onClose, onSubmit }: OfferSheetProps) {
  return (
    <Sheet visible={visible} title={mode.kind === 'make' ? 'Make an offer' : 'Counteroffer'} onClose={onClose}>
      <OfferForm mode={mode} onSubmit={onSubmit} />
    </Sheet>
  );
}

function OfferForm({ mode, onSubmit }: Pick<OfferSheetProps, 'mode' | 'onSubmit'>) {
  const fixedPrice = mode.kind === 'make' && !mode.isNegotiable;
  const [text, setText] = useState(fixedPrice ? String(mode.price) : '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const schema =
      mode.kind === 'make'
        ? offerAmountSchema({ price: mode.price, isNegotiable: mode.isNegotiable })
        : counterAmountSchema({ price: mode.price, currentOffer: mode.currentOffer });
    const parsed = schema.safeParse(text.replace(/[,₱\s]/g, ''));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid amount');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <View className="gap-1">
        <Text tone="muted" numberOfLines={2}>
          {mode.listingTitle}
        </Text>
        <Text variant="label">
          Listed at {formatPHP(mode.price)}
          {mode.kind === 'counter' ? ` · Their offer ${formatPHP(mode.currentOffer)}` : ''}
        </Text>
      </View>

      <Input
        label={mode.kind === 'make' ? 'Your offer (₱)' : 'Your counteroffer (₱)'}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(null);
        }}
        keyboardType="decimal-pad"
        leftIcon="cash-outline"
        editable={!fixedPrice}
        error={error ?? undefined}
        hint={
          fixedPrice
            ? 'This seller only accepts the listed price. Sending this asks them to reserve it for you.'
            : 'Offers expire after 48 hours if the other person doesn’t respond.'
        }
        autoFocus={!fixedPrice}
      />

      <Card variant="muted" className="flex-row gap-3">
        <Icon name="shield-checkmark-outline" color="primary" />
        <Text variant="caption" tone="muted" className="flex-1">
          An accepted offer reserves the item. Pickle Hub doesn&apos;t handle payments: pay only after inspecting the
          item, and never share bank passwords, card details or PINs.
        </Text>
      </Card>

      <Button
        title={mode.kind === 'make' ? 'Send offer' : 'Send counteroffer'}
        onPress={() => void submit()}
        loading={submitting}
      />
    </>
  );
}
