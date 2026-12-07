import type { OfferStatus, TransactionStatus } from './constants';

/**
 * Client-side mirrors of the transitions enforced by Postgres RPCs.
 * The database is authoritative; these only decide which buttons to show.
 */
export type OfferAction = 'accept' | 'decline' | 'counter' | 'withdraw';
export type OfferRole = 'buyer' | 'seller';

/** Actions available to `role` on a pending offer made by `madeBy`. */
export function availableOfferActions(params: {
  status: OfferStatus;
  madeBy: OfferRole;
  role: OfferRole;
  isExpired: boolean;
}): OfferAction[] {
  const { status, madeBy, role, isExpired } = params;
  if (status !== 'pending' || isExpired) return [];
  if (role === madeBy) return ['withdraw'];
  // The recipient may respond. Only sellers counter (buyers can decline and make a new offer).
  return role === 'seller' ? ['accept', 'decline', 'counter'] : ['accept', 'decline'];
}

const TRANSACTION_TRANSITIONS: Record<TransactionStatus, readonly TransactionStatus[]> = {
  reserved: ['arrangement_pending', 'completed', 'cancelled', 'disputed'],
  arrangement_pending: ['completed', 'cancelled', 'disputed'],
  disputed: ['completed', 'cancelled'], // resolved by an administrator
  completed: [],
  cancelled: [],
};

export function canTransitionTransaction(from: TransactionStatus, to: TransactionStatus): boolean {
  return TRANSACTION_TRANSITIONS[from].includes(to);
}

export function isOpenTransaction(status: TransactionStatus): boolean {
  return status === 'reserved' || status === 'arrangement_pending' || status === 'disputed';
}

export type TransactionAction = 'arrange' | 'confirm' | 'cancel' | 'dispute';

/** Which deal actions to show `role`. Mirrors the confirm/cancel/dispute rules in Postgres. */
export function availableTransactionActions(params: {
  status: TransactionStatus;
  role: OfferRole;
  buyerConfirmed: boolean;
  sellerConfirmed: boolean;
}): TransactionAction[] {
  const { status, role, buyerConfirmed, sellerConfirmed } = params;
  if (status !== 'reserved' && status !== 'arrangement_pending') return [];
  const iConfirmed = role === 'buyer' ? buyerConfirmed : sellerConfirmed;
  const actions: TransactionAction[] = ['arrange'];
  if (!iConfirmed) actions.push('confirm');
  actions.push('cancel', 'dispute');
  return actions;
}
