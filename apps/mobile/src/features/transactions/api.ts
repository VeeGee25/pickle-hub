import type { Database, Tables } from '@picklehub/shared/database';
import { supabase } from '@/lib/supabase';

export type Transaction = Tables<'transactions'>;
export type TransactionMethod = Database['public']['Enums']['transaction_method'];

interface Party {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
}

export interface TransactionDetail extends Transaction {
  listing: {
    id: string;
    title: string;
    price_php: number;
    images: { storage_path: string; position: number }[];
  } | null;
  buyer: Party;
  seller: Party;
}

const DETAIL_SELECT = `*,
  listing:listings!transactions_listing_id_fkey(id, title, price_php, images:listing_images(storage_path, position)),
  buyer:profiles!transactions_buyer_id_fkey(id, username, display_name, avatar_path),
  seller:profiles!transactions_seller_id_fkey(id, username, display_name, avatar_path)`;

export async function fetchTransaction(id: string): Promise<TransactionDetail | null> {
  const { data, error } = await supabase.from('transactions').select(DETAIL_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as TransactionDetail | null;
}

export async function fetchMyTransactions(): Promise<TransactionDetail[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select(DETAIL_SELECT)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data as unknown as TransactionDetail[];
}

/** The open (or most recent) deal in a conversation, for the chat banner. */
export async function fetchConversationTransaction(conversationId: string): Promise<Transaction | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateArrangement(params: {
  id: string;
  method: TransactionMethod;
  details: string;
  meetupAt: Date | null;
}): Promise<void> {
  const { error } = await supabase.rpc('update_transaction_arrangement', {
    _transaction_id: params.id,
    _method: params.method,
    _details: params.details,
    _meetup_at: params.meetupAt?.toISOString(),
  });
  if (error) throw error;
}

export async function confirmTransaction(id: string): Promise<Transaction['status']> {
  const { data, error } = await supabase.rpc('confirm_transaction', { _transaction_id: id });
  if (error) throw error;
  return data;
}

export async function cancelTransaction(id: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_transaction', { _transaction_id: id, _reason: reason });
  if (error) throw error;
}

export async function disputeTransaction(id: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('dispute_transaction', { _transaction_id: id, _reason: reason });
  if (error) throw error;
}
