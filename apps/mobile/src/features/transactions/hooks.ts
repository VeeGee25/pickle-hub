import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { listingKeys } from '@/features/listings/hooks';
import { dealKeys, messagingKeys, useAppActive } from '@/features/messaging/hooks';
import { supabase } from '@/lib/supabase';
import {
  cancelTransaction,
  confirmTransaction,
  disputeTransaction,
  fetchConversationTransaction,
  fetchMyTransactions,
  fetchTransaction,
  updateArrangement,
  type TransactionDetail,
} from './api';

export const transactionKeys = {
  all: ['me', 'transactions'] as const,
  detail: (id: string) => ['me', 'transactions', 'detail', id] as const,
};

export function useTransaction(id: string | undefined) {
  return useQuery({ queryKey: transactionKeys.detail(id ?? ''), queryFn: () => fetchTransaction(id!), enabled: !!id });
}

export function useMyTransactions() {
  const { userId } = useAuth();
  return useQuery({ queryKey: transactionKeys.all, queryFn: fetchMyTransactions, enabled: !!userId });
}

export function useConversationTransaction(conversationId: string | undefined) {
  return useQuery({
    queryKey: dealKeys.conversationTransaction(conversationId ?? ''),
    queryFn: () => fetchConversationTransaction(conversationId!),
    enabled: !!conversationId,
  });
}

/** Keeps the deal screen live while the other party confirms or changes details. */
export function useTransactionRealtime(id: string | undefined) {
  const qc = useQueryClient();
  const active = useAppActive();
  useEffect(() => {
    if (!id || !active) return;
    const channel = supabase
      .channel(`transaction:${id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'transactions', filter: `id=eq.${id}` },
        () => {
          void qc.invalidateQueries({ queryKey: transactionKeys.detail(id) });
        },
      )
      .subscribe((status) => {
        // Catch up on changes made while the channel was closed or still connecting.
        if (status === 'SUBSCRIBED') void qc.invalidateQueries({ queryKey: transactionKeys.detail(id) });
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, active, qc]);
}

function useInvalidateTransaction() {
  const qc = useQueryClient();
  return (tx: Pick<TransactionDetail, 'id' | 'conversation_id'>) => {
    void qc.invalidateQueries({ queryKey: transactionKeys.all });
    void qc.invalidateQueries({ queryKey: listingKeys.all });
    void qc.invalidateQueries({ queryKey: ['me', 'listings'] });
    if (tx.conversation_id) {
      void qc.invalidateQueries({ queryKey: dealKeys.conversationTransaction(tx.conversation_id) });
      void qc.invalidateQueries({ queryKey: messagingKeys.messages(tx.conversation_id) });
    }
  };
}

type TxRef = Pick<TransactionDetail, 'id' | 'conversation_id'>;

export function useUpdateArrangement() {
  const invalidate = useInvalidateTransaction();
  return useMutation({
    mutationFn: (input: {
      tx: TxRef;
      method: TransactionDetail['method'] & string;
      details: string;
      meetupAt: Date | null;
    }) =>
      updateArrangement({ id: input.tx.id, method: input.method, details: input.details, meetupAt: input.meetupAt }),
    onSettled: (_d, _e, input) => invalidate(input.tx),
  });
}

export function useConfirmTransaction() {
  const invalidate = useInvalidateTransaction();
  return useMutation({
    mutationFn: (tx: TxRef) => confirmTransaction(tx.id),
    onSettled: (_d, _e, tx) => invalidate(tx),
  });
}

export function useCancelTransaction() {
  const invalidate = useInvalidateTransaction();
  return useMutation({
    mutationFn: (input: { tx: TxRef; reason: string }) => cancelTransaction(input.tx.id, input.reason),
    onSettled: (_d, _e, input) => invalidate(input.tx),
  });
}

export function useDisputeTransaction() {
  const invalidate = useInvalidateTransaction();
  return useMutation({
    mutationFn: (input: { tx: TxRef; reason: string }) => disputeTransaction(input.tx.id, input.reason),
    onSettled: (_d, _e, input) => invalidate(input.tx),
  });
}
