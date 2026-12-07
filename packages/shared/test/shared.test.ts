import { describe, expect, it } from 'vitest';
import {
  availableOfferActions,
  availableTransactionActions,
  canReviewDeal,
  deleteAccountSchema,
  reportSchema,
  reviewSchema,
  counterAmountSchema,
  offerAmountSchema,
  canTransitionTransaction,
  formatPHP,
  formatRelativeTime,
  priceSchema,
  signUpSchema,
  usernameSchema,
} from '../src';

describe('formatPHP', () => {
  it('formats pesos with grouping', () => {
    expect(formatPHP(4500)).toBe('₱4,500');
    expect(formatPHP(1234.5)).toBe('₱1,234.5');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  it('handles recent times', () => {
    expect(formatRelativeTime(new Date('2026-12-07T11:59:30Z'), now)).toBe('just now');
    expect(formatRelativeTime(new Date('2026-12-07T11:00:00Z'), now)).toBe('1h');
    expect(formatRelativeTime(new Date('2026-12-05T12:00:00Z'), now)).toBe('2d');
  });
});

describe('priceSchema', () => {
  it('accepts valid prices and rejects invalid ones', () => {
    expect(priceSchema.safeParse('1500').success).toBe(true);
    expect(priceSchema.safeParse(0).success).toBe(false);
    expect(priceSchema.safeParse(1_000_001).success).toBe(false);
    expect(priceSchema.safeParse(10.555).success).toBe(false);
    expect(priceSchema.safeParse('abc').success).toBe(false);
  });
});

describe('signUpSchema', () => {
  const base = { email: 'A@Example.com ', password: 'secret123', confirmPassword: 'secret123', acceptTerms: true };
  it('normalises email and validates', () => {
    const r = signUpSchema.safeParse(base);
    expect(r.success && r.data.email).toBe('a@example.com');
  });
  it('rejects mismatched passwords and unaccepted terms', () => {
    expect(signUpSchema.safeParse({ ...base, confirmPassword: 'other123' }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
  });
});

describe('usernameSchema', () => {
  it('enforces format', () => {
    expect(usernameSchema.parse('Pickle_King')).toBe('pickle_king');
    expect(usernameSchema.safeParse('no spaces').success).toBe(false);
  });
});

describe('offer actions', () => {
  it('lets the recipient respond and the maker withdraw', () => {
    expect(availableOfferActions({ status: 'pending', madeBy: 'buyer', role: 'seller', isExpired: false })).toEqual([
      'accept',
      'decline',
      'counter',
    ]);
    expect(availableOfferActions({ status: 'pending', madeBy: 'seller', role: 'buyer', isExpired: false })).toEqual([
      'accept',
      'decline',
    ]);
    expect(availableOfferActions({ status: 'pending', madeBy: 'buyer', role: 'buyer', isExpired: false })).toEqual([
      'withdraw',
    ]);
    expect(availableOfferActions({ status: 'pending', madeBy: 'buyer', role: 'seller', isExpired: true })).toEqual([]);
    expect(availableOfferActions({ status: 'accepted', madeBy: 'buyer', role: 'seller', isExpired: false })).toEqual(
      [],
    );
  });
});

describe('transaction transitions', () => {
  it('blocks leaving terminal states', () => {
    expect(canTransitionTransaction('reserved', 'completed')).toBe(true);
    expect(canTransitionTransaction('completed', 'cancelled')).toBe(false);
    expect(canTransitionTransaction('cancelled', 'reserved')).toBe(false);
  });
});

describe('offer amounts', () => {
  it('rejects offers above the price and off-price offers on fixed-price listings', () => {
    const negotiable = offerAmountSchema({ price: 9500, isNegotiable: true });
    expect(negotiable.safeParse(8000).success).toBe(true);
    expect(negotiable.safeParse(9600).success).toBe(false);
    const fixed = offerAmountSchema({ price: 9500, isNegotiable: false });
    expect(fixed.safeParse(9500).success).toBe(true);
    expect(fixed.safeParse(9000).success).toBe(false);
  });

  it('requires a different counter amount', () => {
    const counter = counterAmountSchema({ price: 9500, currentOffer: 8000 });
    expect(counter.safeParse(9000).success).toBe(true);
    expect(counter.safeParse(8000).success).toBe(false);
  });
});

describe('availableTransactionActions', () => {
  it('hides confirm once you confirmed, and everything once closed', () => {
    expect(
      availableTransactionActions({
        status: 'arrangement_pending',
        role: 'buyer',
        buyerConfirmed: true,
        sellerConfirmed: false,
      }),
    ).toEqual(['arrange', 'cancel', 'dispute']);
    expect(
      availableTransactionActions({ status: 'reserved', role: 'seller', buyerConfirmed: true, sellerConfirmed: false }),
    ).toContain('confirm');
    expect(
      availableTransactionActions({ status: 'disputed', role: 'buyer', buyerConfirmed: false, sellerConfirmed: false }),
    ).toEqual([]);
  });
});

describe('community schemas', () => {
  it('requires a 1–5 star rating and limits comments', () => {
    expect(reviewSchema.safeParse({ rating: 5, comment: ' Smooth deal ' }).data?.comment).toBe('Smooth deal');
    expect(reviewSchema.safeParse({ rating: 0 }).success).toBe(false);
    expect(reviewSchema.safeParse({ rating: 4.5 }).success).toBe(false);
    expect(reviewSchema.safeParse({ rating: 3, comment: 'x'.repeat(1001) }).success).toBe(false);
  });

  it('needs details only when the report reason is "other"', () => {
    expect(reportSchema.safeParse({ reason: 'scam' }).success).toBe(true);
    expect(reportSchema.safeParse({ reason: 'other', details: 'short' }).success).toBe(false);
    expect(reportSchema.safeParse({ reason: 'other', details: 'Seller asked me to pay outside the app' }).success).toBe(
      true,
    );
    expect(reportSchema.safeParse({ reason: 'not-a-reason' }).success).toBe(false);
  });

  it('asks for the password and the word DELETE before deleting an account', () => {
    expect(deleteAccountSchema.safeParse({ password: 'x', confirm: 'DELETE' }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ password: 'x', confirm: 'delete' }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ password: '', confirm: 'DELETE' }).success).toBe(false);
  });

  it('allows reviews for 30 days after completion', () => {
    const now = new Date('2026-12-31T00:00:00Z');
    expect(canReviewDeal('2026-12-02T00:00:00Z', now)).toBe(true);
    expect(canReviewDeal('2026-11-30T00:00:00Z', now)).toBe(false);
    expect(canReviewDeal(null, now)).toBe(false);
  });
});
