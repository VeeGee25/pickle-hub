import { describe, expect, it } from 'vitest';
import { reportTargetType } from '../../app/(dashboard)/reports/target';
import { actionErrorMessage } from '../errors';
import { formatDate, humanize, userLabel } from '../format';

describe('actionErrorMessage', () => {
  it('shows business-rule messages as written', () => {
    expect(actionErrorMessage({ code: 'P0001', message: 'Only active listings can be featured' })).toBe(
      'Only active listings can be featured',
    );
  });
  it('explains permission errors', () => {
    expect(actionErrorMessage({ code: '42501', message: 'Admins only' })).toBe(
      'Your account is not allowed to do this.',
    );
  });
  it('marks anything else as unexpected', () => {
    expect(actionErrorMessage({ code: '08006', message: 'connection failure' })).toBe(
      'Unexpected error: connection failure',
    );
  });
});

describe('format', () => {
  it('labels users by username first', () => {
    expect(userLabel({ username: 'dink_master', display_name: 'Dev Seller' })).toBe('@dink_master');
    expect(userLabel({ username: null, display_name: 'Deleted user' })).toBe('Deleted user');
    expect(userLabel(null)).toBe('Unknown user');
  });
  it('humanizes enum values', () => {
    expect(humanize('arrangement_pending')).toBe('Arrangement pending');
  });
  it('formats dates in Manila time and handles missing ones', () => {
    // 2026-12-10 20:00 UTC is already 11 December in Manila (UTC+8).
    expect(formatDate('2026-12-10T20:00:00Z')).toContain('11');
    expect(formatDate(null)).toBe('—');
  });
});

describe('reportTargetType', () => {
  const none = { listing_id: null, reported_user_id: null, conversation_id: null, review_id: null };
  it('finds the reported thing', () => {
    expect(reportTargetType({ ...none, conversation_id: 'c1' })).toEqual({
      type: 'conversation',
      id: 'c1',
      label: 'Chat',
    });
    expect(reportTargetType({ ...none, review_id: 'r1' })).toEqual({ type: 'review', id: 'r1', label: 'Review' });
  });
});
