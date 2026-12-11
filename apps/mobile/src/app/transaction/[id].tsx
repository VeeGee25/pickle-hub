import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  availableTransactionActions,
  cancelReasonSchema,
  disputeReasonSchema,
  formatPHP,
  TRANSACTION_METHOD_LABELS,
  TRANSACTION_STATUS_LABELS,
} from '@picklehub/shared';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Icon, Screen, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { DealReview } from '@/features/reviews/components/DealReview';
import { ArrangementSheet, ReasonSheet } from '@/features/transactions/components/DealSheets';
import {
  useCancelTransaction,
  useConfirmTransaction,
  useDisputeTransaction,
  useTransaction,
  useTransactionRealtime,
  useUpdateArrangement,
} from '@/features/transactions/hooks';
import { cn } from '@/lib/cn';
import { toUserMessage } from '@/lib/errors';
import { ListingThumbnail } from '@/features/listings/components/ListingThumbnail';
import { avatarUrl } from '@/lib/storage';

const statusTone = {
  reserved: 'warning',
  arrangement_pending: 'warning',
  completed: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
} as const;

function Step({ done, label, detail }: { done: boolean; label: string; detail?: string }) {
  return (
    <View className="flex-row gap-3">
      <View
        className={cn(
          'mt-0.5 h-6 w-6 items-center justify-center rounded-full',
          done ? 'bg-primary' : 'border-2 border-border',
        )}
      >
        {done ? <Icon name="checkmark" size={16} color="primary-foreground" /> : null}
      </View>
      <View className="flex-1">
        <Text weight={done ? 'semibold' : 'regular'}>{label}</Text>
        {detail ? (
          <Text variant="caption" tone="muted">
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const tx = useTransaction(id);
  useTransactionRealtime(id);
  const arrange = useUpdateArrangement();
  const confirm = useConfirmTransaction();
  const cancel = useCancelTransaction();
  const dispute = useDisputeTransaction();
  const [sheet, setSheet] = useState<null | 'arrange' | 'cancel' | 'dispute'>(null);
  const requireActive = useRequireActive();
  const openSheet = (next: 'arrange' | 'cancel' | 'dispute') => requireActive('update deals', () => setSheet(next));

  if (tx.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }
  if (tx.isError) return <ErrorState onRetry={() => void tx.refetch()} />;
  const t = tx.data;
  if (!t)
    return (
      <EmptyState icon="receipt-outline" title="Deal not found" actionLabel="Back" onAction={() => router.back()} />
    );

  const role = t.buyer_id === userId ? 'buyer' : 'seller';
  const other = role === 'buyer' ? t.seller : t.buyer;
  const iConfirmed = !!(role === 'buyer' ? t.buyer_confirmed_at : t.seller_confirmed_at);
  const theyConfirmed = !!(role === 'buyer' ? t.seller_confirmed_at : t.buyer_confirmed_at);
  const actions = availableTransactionActions({
    status: t.status,
    role,
    buyerConfirmed: !!t.buyer_confirmed_at,
    sellerConfirmed: !!t.seller_confirmed_at,
  });
  const cover = t.listing?.images.slice().sort((a, b) => a.position - b.position)[0]?.storage_path;
  const ref = { id: t.id, conversation_id: t.conversation_id };
  const busy = arrange.isPending || confirm.isPending || cancel.isPending || dispute.isPending;

  const onConfirm = () =>
    requireActive('update deals', () =>
      Alert.alert(
        'Confirm the deal is done?',
        role === 'buyer'
          ? 'Only confirm after you received and checked the item. The deal completes when both of you confirm.'
          : 'Only confirm after the buyer has the item and you received payment. The deal completes when both of you confirm.',
        [
          { text: 'Not yet', style: 'cancel' },
          {
            text: 'Confirm',
            onPress: () => confirm.mutate(ref, { onError: (e) => Alert.alert('Could not confirm', toUserMessage(e)) }),
          },
        ],
      ),
    );

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} contentClassName="gap-5 pt-4">
      <Pressable
        accessibilityRole="button"
        onPress={() => t.listing && router.push({ pathname: '/listing/[id]', params: { id: t.listing.id } })}
        className="flex-row items-center gap-3"
      >
        <View className="h-16 w-16 overflow-hidden rounded-lg bg-surface-muted">
          {cover ? <ListingThumbnail path={cover} style={{ width: 64, height: 64 }} /> : null}
        </View>
        <View className="flex-1 gap-1">
          <Text weight="semibold" numberOfLines={2}>
            {t.listing?.title ?? 'Listing no longer available'}
          </Text>
          <Text variant="heading" tone="primary">
            {formatPHP(t.agreed_price_php)}
          </Text>
        </View>
        <Badge label={TRANSACTION_STATUS_LABELS[t.status]} tone={statusTone[t.status]} />
      </Pressable>

      <Card className="flex-row items-center gap-3">
        <Avatar uri={avatarUrl(other.avatar_path)} name={other.display_name} size={44} />
        <View className="flex-1">
          <Text variant="caption" tone="muted">
            {role === 'buyer' ? 'Seller' : 'Buyer'}
          </Text>
          <Text weight="semibold">{other.display_name}</Text>
        </View>
        {t.conversation_id ? (
          <Button
            title="Chat"
            icon="chatbubble-outline"
            size="sm"
            variant="secondary"
            fullWidth={false}
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: t.conversation_id! } })}
          />
        ) : null}
      </Card>

      {t.status === 'cancelled' ? (
        <Card variant="muted" className="gap-1">
          <Text weight="semibold">This deal was cancelled</Text>
          <Text tone="muted">
            {t.cancelled_by === userId ? 'You' : other.display_name} cancelled it
            {t.cancel_reason ? `: “${t.cancel_reason}”` : '.'}
          </Text>
        </Card>
      ) : null}
      {t.status === 'disputed' ? (
        <Card variant="warning" className="gap-1">
          <Text weight="semibold">Deal on hold</Text>
          <Text tone="muted">
            {t.disputed_by === userId ? 'You' : other.display_name} reported a problem. The deal is on hold and flagged
            for the Pickle Hub moderators. Keep all communication in the chat.
          </Text>
        </Card>
      ) : null}
      {t.status === 'completed' ? (
        <>
          <Card variant="muted" className="gap-1">
            <Text weight="semibold">Deal completed 🎉</Text>
            <Text tone="muted">Both of you confirmed, and the listing is marked sold.</Text>
          </Card>
          <DealReview
            transactionId={t.id}
            completedAt={t.completed_at}
            other={other}
            otherRole={role === 'buyer' ? 'seller' : 'buyer'}
          />
        </>
      ) : null}

      <View className="gap-4">
        <Text variant="heading">Progress</Text>
        <Step done label="Offer accepted · item reserved" />
        <Step
          done={!!t.method}
          label="Agree on the handover"
          detail={
            t.method
              ? `${TRANSACTION_METHOD_LABELS[t.method]}${t.meetup_details ? ` · ${t.meetup_details}` : ''}`
              : 'Set a meetup place and time, or courier details.'
          }
        />
        <Step
          done={iConfirmed}
          label={iConfirmed ? 'You confirmed' : 'You confirm the deal is done'}
          detail={iConfirmed ? undefined : 'After the handover and payment.'}
        />
        <Step done={theyConfirmed} label={`${other.display_name} ${theyConfirmed ? 'confirmed' : 'confirms'}`} />
        <Step done={t.status === 'completed'} label="Completed" />
      </View>

      {actions.length ? (
        <View className="gap-3">
          {actions.includes('confirm') ? (
            <Button
              title="Confirm the deal is done"
              icon="checkmark-circle-outline"
              disabled={busy}
              loading={confirm.isPending}
              onPress={onConfirm}
            />
          ) : (
            <Text variant="caption" tone="muted" className="text-center">
              Waiting for {other.display_name} to confirm.
            </Text>
          )}
          <Button
            title={t.method ? 'Edit handover details' : 'Set handover details'}
            variant="secondary"
            icon="location-outline"
            disabled={busy}
            onPress={() => openSheet('arrange')}
          />
          <View className="flex-row gap-2">
            <Button
              title="Cancel deal"
              variant="ghost"
              className="flex-1"
              disabled={busy}
              onPress={() => openSheet('cancel')}
            />
            <Button
              title="Report a problem"
              variant="ghost"
              className="flex-1"
              disabled={busy}
              onPress={() => openSheet('dispute')}
            />
          </View>
        </View>
      ) : null}

      <Card variant="muted" className="gap-2">
        <View className="flex-row items-center gap-2">
          <Icon name="shield-checkmark-outline" color="primary" />
          <Text weight="semibold">Stay safe</Text>
        </View>
        <Text variant="caption" tone="muted">
          • Meet in a busy public place, ideally during the day.{'\n'}• Inspect the item before you pay.{'\n'}• Pickle
          Hub doesn&apos;t handle payments. Never share bank passwords, card details, OTPs or PINs.{'\n'}• Be wary of
          requests to pay outside the agreed method or to move the chat elsewhere.
        </Text>
      </Card>

      <ArrangementSheet
        visible={sheet === 'arrange'}
        initial={{ method: t.method, details: t.meetup_details ?? '' }}
        onClose={() => setSheet(null)}
        onSubmit={async ({ method, details }) => {
          await arrange.mutateAsync({ tx: ref, method, details, meetupAt: null });
          setSheet(null);
        }}
      />
      <ReasonSheet
        visible={sheet === 'cancel'}
        title="Cancel this deal"
        description={`${other.display_name} will be notified and the listing goes back on sale.`}
        label="Reason"
        submitLabel="Cancel deal"
        destructive
        schema={cancelReasonSchema}
        onClose={() => setSheet(null)}
        onSubmit={async (reason) => {
          await cancel.mutateAsync({ tx: ref, reason });
          setSheet(null);
        }}
      />
      <ReasonSheet
        visible={sheet === 'dispute'}
        title="Report a problem"
        description="The deal is put on hold and flagged for the Pickle Hub team. Describe what happened."
        label="What went wrong?"
        submitLabel="Send report"
        destructive
        schema={disputeReasonSchema}
        onClose={() => setSheet(null)}
        onSubmit={async (reason) => {
          await dispute.mutateAsync({ tx: ref, reason });
          setSheet(null);
        }}
      />
    </Screen>
  );
}
