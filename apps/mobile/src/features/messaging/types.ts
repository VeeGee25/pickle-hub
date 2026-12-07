import type { Database, Tables } from '@picklehub/shared/database';

type ConversationRpcRow = Database['public']['Functions']['list_my_conversations']['Returns'][number];

/** The listing can be gone (deleted) and a message author can be "system", so loosen those fields. */
export type ConversationSummary = Omit<
  ConversationRpcRow,
  | 'listing_id'
  | 'listing_title'
  | 'listing_status'
  | 'listing_price_php'
  | 'listing_cover_path'
  | 'last_message_sender_id'
> & {
  listing_id: string | null;
  listing_title: string | null;
  listing_status: ConversationRpcRow['listing_status'] | null;
  listing_price_php: number | null;
  listing_cover_path: string | null;
  last_message_sender_id: string | null;
};

export type Message = Tables<'messages'>;
export type Conversation = Tables<'conversations'>;
export type OfferParty = Database['public']['Enums']['offer_party'];

export interface ChatParticipant {
  id: string;
  /** Null for deleted accounts. */
  username: string | null;
  display_name: string;
  avatar_path: string | null;
  status: Database['public']['Enums']['account_status'];
}

export interface ChatListing {
  id: string;
  title: string;
  price_php: number;
  is_negotiable: boolean;
  status: Database['public']['Enums']['listing_status'];
  seller_id: string;
  cover_path: string | null;
}

export interface ConversationDetail extends Conversation {
  myRole: OfferParty;
  other: ChatParticipant;
  listing: ChatListing | null;
}

/** Messages shown before the server confirms them. */
export interface PendingMessage extends Message {
  pending?: true;
  localImageUri?: string;
}
