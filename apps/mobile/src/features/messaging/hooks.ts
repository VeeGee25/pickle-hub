import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { supabase } from '@/lib/supabase';
import { uuidv4 } from '@/lib/uuid';
import {
  fetchConversation,
  fetchMessages,
  fetchUnreadCounts,
  listConversations,
  markConversationRead,
  MESSAGES_PAGE_SIZE,
  openConversation,
  sendMessage,
  signMessageImages,
  uploadMessageImage,
} from './api';
import type { ConversationDetail, Message, PendingMessage } from './types';

export const messagingKeys = {
  inbox: ['me', 'inbox'] as const,
  unread: ['me', 'unread'] as const,
  conversation: (id: string) => ['me', 'conversation', id] as const,
  messages: (id: string) => ['me', 'messages', id] as const,
  signed: (paths: string[]) => ['me', 'signed-images', ...paths] as const,
};
export const dealKeys = {
  conversationOffers: (conversationId: string) => ['me', 'conversation-offers', conversationId] as const,
  conversationTransaction: (conversationId: string) => ['me', 'conversation-transaction', conversationId] as const,
};

/** True while the app is in the foreground; realtime channels are closed in the background. */
export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

export function useConversations() {
  const { userId } = useAuth();
  return useQuery({ queryKey: messagingKeys.inbox, queryFn: listConversations, enabled: !!userId });
}

export function useUnreadCounts() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: messagingKeys.unread,
    queryFn: fetchUnreadCounts,
    enabled: !!userId,
    staleTime: 15_000,
  });
}

export function useConversation(id: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: messagingKeys.conversation(id ?? ''),
    queryFn: () => fetchConversation(id!, userId!),
    enabled: !!id && !!userId,
  });
}

export function useMessages(conversationId: string | undefined) {
  return useInfiniteQuery({
    queryKey: messagingKeys.messages(conversationId ?? ''),
    queryFn: ({ pageParam }) => fetchMessages(conversationId!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.length < MESSAGES_PAGE_SIZE ? undefined : last[last.length - 1]?.created_at),
    enabled: !!conversationId,
  });
}

type MessagePages = InfiniteData<PendingMessage[], string | undefined>;

/** Adds (or replaces, by id) a message at the newest end of the cached pages. */
function upsertMessage(qc: QueryClient, conversationId: string, message: PendingMessage, replaceId?: string) {
  qc.setQueryData<MessagePages>(messagingKeys.messages(conversationId), (data) => {
    if (!data) return data;
    const all = data.pages.flat();
    if (all.some((m) => m.id === message.id && !m.pending)) return data; // realtime already delivered it
    const pages = data.pages.map((page) => page.filter((m) => m.id !== message.id && m.id !== replaceId));
    pages[0] = [message, ...(pages[0] ?? [])];
    return { ...data, pages };
  });
}

function removeMessage(qc: QueryClient, conversationId: string, id: string) {
  qc.setQueryData<MessagePages>(messagingKeys.messages(conversationId), (data) =>
    data ? { ...data, pages: data.pages.map((p) => p.filter((m) => m.id !== id)) } : data,
  );
}

/** Sends text or a photo with an optimistic bubble; failures remove the bubble and rethrow. */
export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (input: { body?: string; localImageUri?: string; tempId: string }) => {
      const imagePath = input.localImageUri
        ? await uploadMessageImage(conversationId, userId!, input.localImageUri)
        : null;
      return sendMessage({ conversationId, body: input.body ?? null, imagePath });
    },
    onMutate: (input) => {
      const optimistic: PendingMessage = {
        id: input.tempId,
        conversation_id: conversationId,
        sender_id: userId,
        kind: input.localImageUri ? 'image' : 'text',
        body: input.body ?? null,
        image_path: null,
        offer_id: null,
        created_at: new Date().toISOString(),
        pending: true,
        localImageUri: input.localImageUri,
      };
      upsertMessage(qc, conversationId, optimistic);
    },
    onSuccess: (message, input) => {
      upsertMessage(qc, conversationId, message, input.tempId);
      void qc.invalidateQueries({ queryKey: messagingKeys.inbox });
    },
    onError: (_e, input) => removeMessage(qc, conversationId, input.tempId),
  });
}

export const newTempId = () => `temp-${uuidv4()}`;

export function useMarkConversationRead(conversationId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => markConversationRead(conversationId!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: messagingKeys.unread });
      void qc.invalidateQueries({ queryKey: messagingKeys.inbox });
    },
  });
}

/** Signed URLs for private chat photos (cached for 50 minutes; they last an hour). */
export function useSignedImages(paths: string[]) {
  const key = useMemo(() => [...new Set(paths)].sort(), [paths]);
  return useQuery({
    queryKey: messagingKeys.signed(key),
    queryFn: () => signMessageImages(key),
    enabled: key.length > 0,
    staleTime: 50 * 60_000,
  });
}

/** "Chat with seller": signs in if needed (suspended accounts are stopped), opens or creates the thread, then navigates to it. */
export function useOpenChat() {
  const requireActive = useRequireActive();
  const mutation = useMutation({ mutationFn: openConversation });
  const open = (listingId: string, onError: (e: unknown) => void) =>
    requireActive('chat', () =>
      mutation.mutate(listingId, {
        onSuccess: (id) => router.push({ pathname: '/chat/[id]', params: { id } }),
        onError,
      }),
    );
  return { open, isPending: mutation.isPending };
}

/** Live updates for one open chat: new messages, read receipts, offers and the deal. */
export function useChatRealtime(conversationId: string | undefined, onIncoming: () => void) {
  const qc = useQueryClient();
  const active = useAppActive();
  const onIncomingRef = useRef(onIncoming);
  useEffect(() => {
    onIncomingRef.current = onIncoming;
  });

  useEffect(() => {
    if (!conversationId || !active) return;
    const filter = `conversation_id=eq.${conversationId}`;
    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter }, (payload) => {
        upsertMessage(qc, conversationId, payload.new as Message);
        onIncomingRef.current();
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'conversations', filter: `id=eq.${conversationId}` },
        (payload) =>
          qc.setQueryData<ConversationDetail | null>(messagingKeys.conversation(conversationId), (old) =>
            old ? { ...old, ...(payload.new as Partial<ConversationDetail>) } : old,
          ),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'offers', filter }, () => {
        void qc.invalidateQueries({ queryKey: dealKeys.conversationOffers(conversationId) });
        // Offer outcomes change the listing's status (reserved/active), shown in the chat header.
        void qc.invalidateQueries({ queryKey: messagingKeys.conversation(conversationId) });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions', filter }, () => {
        void qc.invalidateQueries({ queryKey: dealKeys.conversationTransaction(conversationId) });
        void qc.invalidateQueries({ queryKey: messagingKeys.conversation(conversationId) });
      })
      .subscribe((status) => {
        // Catch up on anything sent while the channel was closed or still connecting.
        if (status === 'SUBSCRIBED') {
          void qc.invalidateQueries({ queryKey: messagingKeys.messages(conversationId) });
          void qc.invalidateQueries({ queryKey: dealKeys.conversationOffers(conversationId) });
          void qc.invalidateQueries({ queryKey: dealKeys.conversationTransaction(conversationId) });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, active, qc]);
}

/** App-wide live updates for the signed-in user: inbox order, unread badges, notifications. */
export function useUserRealtime() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const active = useAppActive();

  useEffect(() => {
    if (!userId || !active) return;
    const refreshInbox = () => {
      void qc.invalidateQueries({ queryKey: messagingKeys.inbox });
      void qc.invalidateQueries({ queryKey: messagingKeys.unread });
    };
    const channel = supabase
      .channel(`user:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations', filter: `buyer_id=eq.${userId}` },
        refreshInbox,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations', filter: `seller_id=eq.${userId}` },
        refreshInbox,
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          void qc.invalidateQueries({ queryKey: ['me', 'notifications'] });
          void qc.invalidateQueries({ queryKey: messagingKeys.unread });
          // "Account suspended" / "Account restored" arrive as system notices: reload the
          // account status so restricted buttons lock or unlock without a restart.
          if ((payload.new as { category?: string } | null)?.category === 'system') {
            void qc.invalidateQueries({ queryKey: ['me', 'profile'] });
          }
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          refreshInbox();
          void qc.invalidateQueries({ queryKey: ['me', 'notifications'] });
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, active, qc]);
}
