import { AuthApiError } from '@supabase/supabase-js';
import { isPermissionError, toUserMessage } from '../errors';

describe('toUserMessage', () => {
  it('maps known auth error codes to friendly messages', () => {
    const err = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(toUserMessage(err)).toBe('Incorrect email or password.');
  });

  it('passes through our own database exception messages (P0001)', () => {
    expect(toUserMessage({ code: 'P0001', message: 'Username can only be changed once every 30 days' })).toBe(
      'Username can only be changed once every 30 days',
    );
  });

  it('never exposes raw database errors', () => {
    const raw = { code: 'XX000', message: 'internal: relation "secret_table" does not exist' };
    expect(toUserMessage(raw)).toBe('Something went wrong. Please try again.');
  });

  it('maps permission and uniqueness errors', () => {
    expect(toUserMessage({ code: '42501' })).toMatch(/permission/);
    expect(toUserMessage({ code: '23505' })).toBe('That already exists.');
  });
});

describe('isPermissionError', () => {
  it('matches RLS violations and our suspension errors', () => {
    expect(isPermissionError({ code: '42501', message: 'new row violates row-level security policy' })).toBe(true);
    expect(
      isPermissionError({ code: 'P0001', message: "Your account is suspended, so you can't do this right now." }),
    ).toBe(true);
    expect(isPermissionError({ code: 'P0001', message: 'Your account cannot publish listings' })).toBe(true);
  });

  it('ignores other errors', () => {
    expect(isPermissionError({ code: 'P0001', message: 'Only drafts and archived listings can be published' })).toBe(
      false,
    );
    expect(isPermissionError({ code: '23505', message: 'duplicate key' })).toBe(false);
    expect(isPermissionError(null)).toBe(false);
  });
});
