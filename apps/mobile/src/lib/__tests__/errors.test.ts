import { AuthApiError } from '@supabase/supabase-js';
import { toUserMessage } from '../errors';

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
