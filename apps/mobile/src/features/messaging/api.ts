import { File } from 'expo-file-system';
import { supabase } from '@/lib/supabase';
import { uuidv4 } from '@/lib/uuid';
import type { ChatListing, ChatParticipant, ConversationDetail, ConversationSummary, Message } from './types';

export const MESSAGES_PAGE_SIZE = 30;

export async function listConversations(): Promise<ConversationSummary[]> {
  const { data, error } = await supabase.rpc('list_my_conversations');
  if (error) throw error;
  return (data ?? []) as ConversationSummary[];
}

export async function fetchUnreadCounts(): Promise<{ messages: number; notifications: number }> {
  const { data, error } = await supabase.rpc('my_unread_counts').single();
  if (error) throw error;
  return data ?? { messages: 0, notifications: 0 };
}

/** Opens (or reuses) the caller's thread with the seller of a listing. */
export async function openConversation(listingId: string): Promise<string> {
  const { data, error } = await supabase.rpc('get_or_create_conversation', { _listing_id: listingId });
  if (error) throw error;
  return data;
}

export async function fetchConversation(id: string, myId: string): Promise<ConversationDetail | null> {
  const { data, error } = await supabase
    .from('conversations')
    .select(
      `*,
       buyer:profiles!conversations_buyer_id_fkey(id, username, display_name, avatar_path, status),
       seller:profiles!conversations_seller_id_fkey(id, username, display_name, avatar_path, status),
       listing:listings!conversations_listing_id_fkey(id, title, price_php, is_negotiable, status, seller_id, images:listing_images(storage_path, position))`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { buyer, seller, listing, ...conversation } = data as typeof data & {
    buyer: ChatParticipant;
    seller: ChatParticipant;
    listing: (Omit<ChatListing, 'cover_path'> & { images: { storage_path: string; position: number }[] }) | null;
  };
  const myRole = conversation.buyer_id === myId ? 'buyer' : 'seller';
  const cover = listing?.images.slice().sort((a, b) => a.position - b.position)[0]?.storage_path ?? null;
  return {
    ...conversation,
    myRole,
    other: myRole === 'buyer' ? seller : buyer,
    listing: listing
      ? {
          id: listing.id,
          title: listing.title,
          price_php: listing.price_php,
          is_negotiable: listing.is_negotiable,
          status: listing.status,
          seller_id: listing.seller_id,
          cover_path: cover,
        }
      : null,
  };
}

/** Newest first. `before` is the created_at of the oldest message already loaded. */
export async function fetchMessages(conversationId: string, before?: string): Promise<Message[]> {
  let query = supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(MESSAGES_PAGE_SIZE);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function sendMessage(params: {
  conversationId: string;
  body?: string | null;
  imagePath?: string | null;
}): Promise<Message> {
  const { data, error } = await supabase
    .rpc('send_message', {
      _conversation_id: params.conversationId,
      _body: params.body ?? undefined,
      _image_path: params.imagePath ?? undefined,
    })
    .single();
  if (error) throw error;
  return data as Message;
}

/** Uploads a compressed photo into the private bucket at <conversation>/<me>/<uuid>.jpg. */
export async function uploadMessageImage(conversationId: string, myId: string, localUri: string): Promise<string> {
  const path = `${conversationId}/${myId}/${uuidv4()}.jpg`;
  const bytes = await new File(localUri).arrayBuffer();
  const { error } = await supabase.storage
    .from('message-images')
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** Private photos are shown through short-lived signed URLs. */
export async function signMessageImages(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await supabase.storage.from('message-images').createSignedUrls(paths, 60 * 60);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const item of data) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  return out;
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc('mark_conversation_read', { _conversation_id: conversationId });
  if (error) throw error;
}
