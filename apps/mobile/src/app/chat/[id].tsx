import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPHP, LIMITS, messageBodySchema, TRANSACTION_STATUS_LABELS, type OfferAction } from '@picklehub/shared';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  MenuSheet,
  Text,
  type MenuAction,
  renderBouncyScroll,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { showSuspendedAlert, useIsSuspended, useRequireActive } from '@/features/auth/useRequireActive';
import { StatusBadge } from '@/features/listings/components/ListingBadges';
import { ListingThumbnail } from '@/features/listings/components/ListingThumbnail';
import { MessageBubble } from '@/features/messaging/components/MessageBubble';
import {
  newTempId,
  useChatRealtime,
  useConversation,
  useMarkConversationRead,
  useMessages,
  useSendMessage,
  useSignedImages,
} from '@/features/messaging/hooks';
import type { PendingMessage } from '@/features/messaging/types';
import { ReportSheet } from '@/features/moderation/components/ReportSheet';
import { useBlockStatus, useSetBlocked } from '@/features/moderation/hooks';
import type { Offer } from '@/features/offers/api';
import { OfferCard } from '@/features/offers/components/OfferCard';
import { OfferSheet } from '@/features/offers/components/OfferSheet';
import { useConversationOffers, useMakeOffer, useRespondToOffer } from '@/features/offers/hooks';
import { ImageSelectionError, pickPhotos } from '@/features/sell/images';
import { useConversationTransaction } from '@/features/transactions/hooks';
import { toUserMessage } from '@/lib/errors';
import { avatarUrl } from '@/lib/storage';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();

  const conversation = useConversation(id);
  const messages = useMessages(id);
  const offers = useConversationOffers(id);
  const transaction = useConversationTransaction(id);
  const send = useSendMessage(id);
  const markRead = useMarkConversationRead(id);
  const makeOffer = useMakeOffer();
  const respond = useRespondToOffer();

  const [text, setText] = useState('');
  const [viewer, setViewer] = useState<string | null>(null);
  const [offerSheet, setOfferSheet] = useState<null | { kind: 'make' } | { kind: 'counter'; offer: Offer }>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const setBlocked = useSetBlocked();
  const requireActive = useRequireActive();
  const suspended = useIsSuspended();

  // Mark read when the chat opens or regains focus, and when messages arrive while open.
  const focused = useRef(false);
  const { mutate: markReadMutate } = markRead;
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      markReadMutate();
      return () => {
        focused.current = false;
      };
    }, [markReadMutate]),
  );
  useChatRealtime(id, () => {
    if (focused.current) markReadMutate();
  });

  const c = conversation.data;
  const block = useBlockStatus(c?.other.id);
  const blocked = block.data?.blocked ?? false;
  const blockedByMe = block.data?.blockedByMe ?? false;
  const all = useMemo(() => (messages.data?.pages.flat() ?? []) as PendingMessage[], [messages.data]);
  const offersById = useMemo(() => new Map((offers.data ?? []).map((o) => [o.id, o])), [offers.data]);
  const imagePaths = useMemo(
    () => all.filter((m) => m.kind === 'image' && m.image_path).map((m) => m.image_path!),
    [all],
  );
  const signed = useSignedImages(imagePaths);

  const otherReadAt = c ? (c.myRole === 'buyer' ? c.seller_last_read_at : c.buyer_last_read_at) : null;
  const lastSeenId = useMemo(() => {
    if (!otherReadAt) return null;
    const read = new Date(otherReadAt).getTime();
    return (
      all.find((m) => m.sender_id === userId && !m.pending && new Date(m.created_at).getTime() <= read)?.id ?? null
    );
  }, [all, otherReadAt, userId]);

  const otherName = c?.other.display_name ?? 'them';
  const otherActive = c?.other.status === 'active';
  const canChat = otherActive && !blocked;
  const myPendingOffer = (offers.data ?? []).some(
    (o) => o.status === 'pending' && o.made_by === 'buyer' && new Date(o.expires_at) > new Date(),
  );
  const openDeal = ['reserved', 'arrangement_pending'].includes(transaction.data?.status ?? '');
  const canOffer = c?.myRole === 'buyer' && c.listing?.status === 'active' && !myPendingOffer && !openDeal && canChat;

  const sendText = () => {
    const parsed = messageBodySchema.safeParse(text);
    if (!parsed.success) return;
    setText('');
    send.mutate(
      { body: parsed.data, tempId: newTempId() },
      {
        onError: (e) => {
          setText(parsed.data);
          Alert.alert('Message not sent', toUserMessage(e));
        },
      },
    );
  };

  const sendPhoto = (source: 'camera' | 'library') => {
    void (async () => {
      try {
        const [image] = await pickPhotos(source, 1);
        if (!image) return;
        send.mutate(
          { localImageUri: image.uri, tempId: newTempId() },
          { onError: (e) => Alert.alert('Photo not sent', toUserMessage(e)) },
        );
      } catch (e) {
        Alert.alert('Photo', e instanceof ImageSelectionError ? e.message : toUserMessage(e));
      }
    })();
  };

  const choosePhoto = () =>
    Alert.alert('Send a photo', undefined, [
      { text: 'Take photo', onPress: () => sendPhoto('camera') },
      { text: 'Choose from library', onPress: () => sendPhoto('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const onOfferAction = (offer: Offer, action: OfferAction) =>
    requireActive('respond to offers', () => handleOfferAction(offer, action));

  const handleOfferAction = (offer: Offer, action: OfferAction) => {
    if (!c) return;
    if (action === 'counter') {
      setOfferSheet({ kind: 'counter', offer });
      return;
    }
    const run = () =>
      respond.mutate(
        { offerId: offer.id, action, conversationId: c.id },
        {
          onSuccess: (transactionId) => {
            if (action === 'accept' && transactionId) {
              router.push({ pathname: '/transaction/[id]', params: { id: transactionId } });
            }
          },
          onError: (e) => Alert.alert('Could not update the offer', toUserMessage(e)),
        },
      );
    const amount = formatPHP(offer.amount_php);
    const prompts: Record<Exclude<OfferAction, 'counter'>, [string, string, string]> = {
      accept: [
        `Accept ${amount}?`,
        `The item will be reserved for ${c.myRole === 'seller' ? otherName : 'you'} and other open offers will be cancelled.`,
        'Accept',
      ],
      decline: [`Decline ${amount}?`, `${otherName} will be notified.`, 'Decline'],
      withdraw: [`Withdraw your offer of ${amount}?`, `${otherName} will be notified.`, 'Withdraw'],
    };
    const [title, message, confirm] = prompts[action];
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: confirm, style: action === 'accept' ? 'default' : 'destructive', onPress: run },
    ]);
  };

  const renderItem = useCallback(
    ({ item }: { item: PendingMessage }) => {
      if (item.kind === 'offer') {
        const offer = item.offer_id ? offersById.get(item.offer_id) : undefined;
        if (!offer || !c) return null;
        return (
          <OfferCard
            offer={offer}
            myRole={c.myRole}
            otherName={otherName}
            busy={respond.isPending}
            onAction={onOfferAction}
          />
        );
      }
      return (
        <MessageBubble
          message={item}
          mine={item.sender_id === userId}
          imageUrl={item.image_path ? (signed.data?.[item.image_path] ?? null) : null}
          seen={item.id === lastSeenId}
          onOpenImage={setViewer}
        />
      );
    },
    // onOfferAction closes over the latest state on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [offersById, c, otherName, respond.isPending, userId, signed.data, lastSeenId],
  );

  if (conversation.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }
  if (conversation.isError) return <ErrorState onRetry={() => void conversation.refetch()} />;
  if (!c) {
    return (
      <EmptyState
        icon="chatbubbles-outline"
        title="Conversation not found"
        actionLabel="Back"
        onAction={() => router.back()}
      />
    );
  }

  const tx = transaction.data;
  const other = c.other;
  const toggleBlock = () => {
    if (blockedByMe) {
      setBlocked.mutate(
        { userId: other.id, block: false },
        { onError: (e) => Alert.alert('Could not unblock', toUserMessage(e)) },
      );
      return;
    }
    Alert.alert(
      `Block ${other.display_name}?`,
      "They won't be able to message you or make offers on your listings, and open offers between you are cancelled. They aren't told that you blocked them.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () =>
            setBlocked.mutate(
              { userId: other.id, block: true },
              { onError: (e) => Alert.alert('Could not block', toUserMessage(e)) },
            ),
        },
      ],
    );
  };
  const menuActions: MenuAction[] = [
    {
      label: 'View profile',
      icon: 'person-outline',
      onPress: () => router.push({ pathname: '/user/[id]', params: { id: other.id } }),
    },
    { label: 'Report conversation', icon: 'flag-outline', onPress: () => setReporting(true) },
    ...(other.status !== 'deleted'
      ? [
          {
            label: blockedByMe ? 'Unblock user' : 'Block user',
            icon: 'ban-outline' as const,
            destructive: !blockedByMe,
            onPress: toggleBlock,
          },
        ]
      : []),
  ];

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`View ${c.other.display_name}'s profile`}
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: c.other.id } })}
              className="flex-row items-center gap-2"
            >
              <Avatar uri={avatarUrl(c.other.avatar_path)} name={c.other.display_name} size={32} />
              <View>
                <Text weight="semibold" numberOfLines={1}>
                  {c.other.display_name}
                </Text>
                {c.other.username ? (
                  <Text variant="caption" tone="muted">
                    @{c.other.username}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More options"
              hitSlop={8}
              onPress={() => setMenuOpen(true)}
              className="h-10 w-10 items-center justify-center"
            >
              <Icon name="ellipsis-horizontal" size={24} />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-background" edges={['bottom', 'left', 'right']}>
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
        >
          {c.listing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Listing: ${c.listing.title}, ${formatPHP(c.listing.price_php)}`}
              onPress={() => router.push({ pathname: '/listing/[id]', params: { id: c.listing!.id } })}
              className="flex-row items-center gap-3 border-b border-border px-4 py-2.5"
            >
              <View className="h-12 w-12 overflow-hidden rounded-md bg-surface-muted">
                {c.listing.cover_path ? (
                  <ListingThumbnail path={c.listing.cover_path} style={{ width: 48, height: 48 }} />
                ) : null}
              </View>
              <View className="flex-1">
                <Text weight="medium" numberOfLines={1}>
                  {c.listing.title}
                </Text>
                <Text variant="label" tone="primary">
                  {formatPHP(c.listing.price_php)}
                </Text>
              </View>
              {c.listing.status !== 'active' ? <StatusBadge status={c.listing.status} /> : null}
            </Pressable>
          ) : null}

          {tx ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })}
              className="flex-row items-center gap-3 bg-accent/30 px-4 py-2.5"
            >
              <Icon name="receipt-outline" color="primary" />
              <Text variant="label" className="flex-1">
                Deal {TRANSACTION_STATUS_LABELS[tx.status].toLowerCase()} · {formatPHP(tx.agreed_price_php)}
              </Text>
              <Text variant="label" tone="primary">
                View deal
              </Text>
            </Pressable>
          ) : null}

          <FlatList
            renderScrollComponent={renderBouncyScroll}
            inverted
            data={all}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            contentContainerClassName="gap-3 px-4 py-4"
            onEndReached={() => {
              if (messages.hasNextPage && !messages.isFetchingNextPage) void messages.fetchNextPage();
            }}
            onEndReachedThreshold={0.3}
            keyboardDismissMode="interactive"
            ListFooterComponent={
              // Inverted list: the footer renders at the top of the conversation.
              messages.hasNextPage ? (
                <ActivityIndicator className="py-4" />
              ) : (
                <Card variant="muted" className="mb-2 flex-row gap-3">
                  <Icon name="shield-checkmark-outline" color="primary" />
                  <Text variant="caption" tone="muted" className="flex-1">
                    Keep chats on Pickle Hub. Meet in a public place, inspect the item before paying, and never share
                    bank passwords, card details or PINs.
                  </Text>
                </Card>
              )
            }
          />

          {!canChat ? (
            <View className="border-t border-border px-4 py-3">
              <Text variant="caption" tone="muted" className="text-center">
                {blockedByMe
                  ? 'You blocked this user. Unblock them from the ⋯ menu to send messages.'
                  : blocked
                    ? "You can't reply to this conversation."
                    : "This account isn't active, so you can't send messages."}
              </Text>
            </View>
          ) : (
            <>
              {canOffer ? (
                <View className="flex-row px-4 pb-2">
                  <Button
                    title="Make an offer"
                    icon="pricetag-outline"
                    size="sm"
                    variant="secondary"
                    fullWidth={false}
                    onPress={() => requireActive('make offers', () => setOfferSheet({ kind: 'make' }))}
                  />
                </View>
              ) : null}
              {suspended ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Messaging is off while your account is suspended"
                  onPress={() => showSuspendedAlert('send messages')}
                  className="flex-row items-center justify-center gap-2 border-t border-border px-4 py-3"
                >
                  <Icon name="lock-closed-outline" size={18} color="text-muted" />
                  <Text variant="caption" tone="muted">
                    Your account is suspended, so messaging is off.
                  </Text>
                </Pressable>
              ) : (
                <View className="flex-row items-end gap-2 border-t border-border px-3 py-2">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send a photo"
                    hitSlop={8}
                    onPress={choosePhoto}
                    className="h-11 w-11 items-center justify-center"
                  >
                    <Icon name="image-outline" size={24} color="primary" />
                  </Pressable>
                  <Input
                    containerClassName="flex-1"
                    value={text}
                    onChangeText={setText}
                    placeholder="Message"
                    multiline
                    maxLength={LIMITS.messageMax}
                    accessibilityLabel="Message"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send message"
                    disabled={!text.trim()}
                    onPress={sendText}
                    className="h-11 w-11 items-center justify-center rounded-full bg-primary disabled:opacity-40"
                    style={{ opacity: text.trim() ? 1 : 0.4 }}
                  >
                    <Icon name="send" size={20} color="primary-foreground" />
                  </Pressable>
                </View>
              )}
            </>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>

      {c.listing ? (
        <OfferSheet
          visible={offerSheet !== null}
          onClose={() => setOfferSheet(null)}
          mode={
            offerSheet?.kind === 'counter'
              ? {
                  kind: 'counter',
                  listingTitle: c.listing.title,
                  price: c.listing.price_php,
                  currentOffer: offerSheet.offer.amount_php,
                }
              : {
                  kind: 'make',
                  listingTitle: c.listing.title,
                  price: c.listing.price_php,
                  isNegotiable: c.listing.is_negotiable,
                }
          }
          onSubmit={async (amount) => {
            if (offerSheet?.kind === 'counter') {
              await respond.mutateAsync({
                offerId: offerSheet.offer.id,
                action: 'counter',
                counterAmount: amount,
                conversationId: c.id,
              });
            } else {
              await makeOffer.mutateAsync({ listingId: c.listing!.id, amount });
            }
            setOfferSheet(null);
          }}
        />
      ) : null}

      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} actions={menuActions} />
      <ReportSheet visible={reporting} onClose={() => setReporting(false)} target="conversation" targetId={c.id} />

      <Modal visible={viewer !== null} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close photo"
          className="flex-1 items-center justify-center bg-black"
          onPress={() => setViewer(null)}
        >
          {viewer ? (
            <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" />
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}
