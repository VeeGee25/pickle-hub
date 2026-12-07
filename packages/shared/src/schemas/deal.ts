import { z } from 'zod';
import { LIMITS, TRANSACTION_METHODS } from '../constants';
import { priceSchema } from './listing';

export const messageBodySchema = z
  .string()
  .trim()
  .min(1, 'Type a message')
  .max(LIMITS.messageMax, `Messages can be up to ${LIMITS.messageMax} characters`);

/** Offer amount: at least ₱1 and not above the asking price; fixed-price listings take only the price. */
export function offerAmountSchema(listing: { price: number; isNegotiable: boolean }) {
  return priceSchema
    .refine((v) => v <= listing.price, "Your offer can't be higher than the listed price")
    .refine((v) => listing.isNegotiable || v === listing.price, 'This seller only accepts the listed price');
}

/** Seller counteroffer: between ₱1 and the asking price, and different from the current offer. */
export function counterAmountSchema(params: { price: number; currentOffer: number }) {
  return priceSchema
    .refine((v) => v <= params.price, "A counteroffer can't be higher than the listed price")
    .refine((v) => v !== params.currentOffer, 'To agree to this amount, accept the offer instead');
}

export const arrangementSchema = z.object({
  method: z.enum(TRANSACTION_METHODS, { error: 'Choose how the item will be handed over' }),
  details: z.string().trim().max(500, 'Up to 500 characters'),
});
export type ArrangementInput = z.infer<typeof arrangementSchema>;

export const cancelReasonSchema = z.string().trim().min(3, "Tell the other person why you're cancelling").max(500);
export const disputeReasonSchema = z
  .string()
  .trim()
  .min(10, 'Describe the problem in at least 10 characters')
  .max(1000);
