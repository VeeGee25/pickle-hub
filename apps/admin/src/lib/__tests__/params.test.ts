import { describe, expect, it } from 'vitest';
import { hrefWith, ilikePattern, pageRange, param, parsePage, pickOption } from '../params';

describe('param', () => {
  it('takes the first value and trims it', () => {
    expect(param({ q: ['  paddle ', 'other'] }, 'q')).toBe('paddle');
  });
  it('treats empty values as missing', () => {
    expect(param({ q: '   ' }, 'q')).toBeUndefined();
    expect(param({}, 'q')).toBeUndefined();
  });
});

describe('parsePage', () => {
  it('accepts positive whole numbers', () => {
    expect(parsePage('3')).toBe(3);
  });
  it.each([undefined, '', '0', '-2', '1.5', 'abc', '99999'])('falls back to 1 for %s', (value) => {
    expect(parsePage(value)).toBe(1);
  });
});

describe('pageRange', () => {
  it('gives an inclusive range', () => {
    expect(pageRange(1, 25)).toEqual({ from: 0, to: 24 });
    expect(pageRange(3, 25)).toEqual({ from: 50, to: 74 });
  });
});

describe('pickOption', () => {
  const statuses = ['active', 'suspended'] as const;
  it('keeps allowed values', () => {
    expect(pickOption('suspended', statuses)).toBe('suspended');
  });
  it('rejects anything else', () => {
    expect(pickOption('admin', statuses)).toBeUndefined();
    expect(pickOption('admin', statuses, 'active')).toBe('active');
  });
});

describe('hrefWith', () => {
  it('drops empty params', () => {
    expect(hrefWith('/users', { q: 'dink', status: undefined, page: 2 })).toBe('/users?q=dink&page=2');
    expect(hrefWith('/users', { q: '' })).toBe('/users');
  });
});

describe('ilikePattern', () => {
  it('escapes wildcards', () => {
    expect(ilikePattern('50%_off')).toBe('%50\\%\\_off%');
  });
  it('strips characters that would break a PostgREST filter', () => {
    expect(ilikePattern('a,b(c)*')).toBe('%a b c%');
  });
});
