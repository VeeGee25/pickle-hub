import { describe, expect, it } from 'vitest';
import {
  availableOfferActions,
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
