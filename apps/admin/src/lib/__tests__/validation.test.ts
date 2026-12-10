import { describe, expect, it } from 'vitest';
import {
  attributeSchema,
  brandSchema,
  categorySchema,
  featureListingSchema,
  formObject,
  parseOptions,
  reportUpdateSchema,
  resolveDealSchema,
  reviewStatusSchema,
  userStatusSchema,
} from '../validation';

const ID = '00000000-0000-4000-8000-000000000002';

describe('userStatusSchema', () => {
  it('needs a reason of at least 5 characters', () => {
    expect(userStatusSchema.safeParse({ id: ID, status: 'suspended', reason: ' no ' }).success).toBe(false);
    expect(userStatusSchema.safeParse({ id: ID, status: 'suspended', reason: 'Selling fakes' }).success).toBe(true);
  });
  it('only suspends or restores', () => {
    expect(userStatusSchema.safeParse({ id: ID, status: 'deleted', reason: 'Selling fakes' }).success).toBe(false);
  });
  it('rejects ids that are not uuids', () => {
    expect(userStatusSchema.safeParse({ id: '1; drop table', status: 'active', reason: 'Appeal ok' }).success).toBe(
      false,
    );
  });
});

describe('reportUpdateSchema', () => {
  it('lets a report move to reviewing without a note', () => {
    expect(reportUpdateSchema.safeParse({ id: ID, status: 'reviewing', reason: '' }).success).toBe(true);
  });
  it('needs a note to resolve or dismiss', () => {
    expect(reportUpdateSchema.safeParse({ id: ID, status: 'resolved', reason: '' }).success).toBe(false);
    expect(reportUpdateSchema.safeParse({ id: ID, status: 'dismissed', reason: 'Not a violation' }).success).toBe(true);
  });
});

describe('reviewStatusSchema', () => {
  it('needs a longer reason to hide than to republish', () => {
    expect(reviewStatusSchema.safeParse({ id: ID, status: 'hidden', reason: 'Rude' }).success).toBe(false);
    expect(reviewStatusSchema.safeParse({ id: ID, status: 'published', reason: 'Oke' }).success).toBe(true);
  });
});

describe('resolveDealSchema', () => {
  it('only closes as completed or cancelled', () => {
    expect(resolveDealSchema.safeParse({ id: ID, outcome: 'disputed', reason: 'Looking into it' }).success).toBe(false);
    expect(resolveDealSchema.safeParse({ id: ID, outcome: 'cancelled', reason: 'Buyer left' }).success).toBe(true);
  });
});

describe('featureListingSchema', () => {
  it('turns the form value into a boolean', () => {
    expect(featureListingSchema.parse({ id: ID, featured: 'false' }).featured).toBe(false);
    expect(featureListingSchema.parse({ id: ID, featured: 'true' }).featured).toBe(true);
  });
});

describe('categorySchema', () => {
  it('normalises the slug and reads the checkbox', () => {
    const v = categorySchema.parse({
      id: '',
      slug: 'Paddle-Bags',
      name: 'Paddle bags',
      icon: 'bag',
      sort_order: '15',
      is_active: 'on',
    });
    expect(v).toEqual({
      id: undefined,
      slug: 'paddle-bags',
      name: 'Paddle bags',
      icon: 'bag',
      sort_order: 15,
      is_active: true,
    });
  });
  it('treats an unchecked box as inactive', () => {
    expect(categorySchema.parse({ slug: 'nets', name: 'Nets', icon: 'net' }).is_active).toBe(false);
  });
  it('rejects bad slugs and fractional sort orders', () => {
    expect(categorySchema.safeParse({ slug: 'bad slug!', name: 'Nets', icon: 'net' }).success).toBe(false);
    expect(categorySchema.safeParse({ slug: 'nets', name: 'Nets', icon: 'net', sort_order: '1.5' }).success).toBe(
      false,
    );
  });
});

describe('attributeSchema', () => {
  const base = { category_id: ID, key: 'core', label: 'Core', type: 'select' };

  it('needs choices for a choice list', () => {
    expect(attributeSchema.safeParse({ ...base, options: '\n  \n' }).success).toBe(false);
    expect(attributeSchema.parse({ ...base, options: 'Polymer\nNomex\nPolymer' }).options).toEqual([
      'Polymer',
      'Nomex',
    ]);
  });
  it('checks the number range', () => {
    const number = { ...base, key: 'weight', type: 'number' };
    expect(attributeSchema.safeParse({ ...number, min_value: '10', max_value: '5' }).success).toBe(false);
    expect(attributeSchema.parse({ ...number, min_value: '', max_value: '9.5' })).toMatchObject({
      min_value: null,
      max_value: 9.5,
    });
  });
  it('rejects keys that do not start with a letter', () => {
    expect(attributeSchema.safeParse({ ...base, key: '1core', options: 'A' }).success).toBe(false);
  });
});

describe('brandSchema', () => {
  it('trims the name', () => {
    expect(brandSchema.parse({ name: '  Selkirk ', is_active: 'on' })).toEqual({
      id: undefined,
      name: 'Selkirk',
      is_active: true,
    });
  });
});

describe('helpers', () => {
  it('parseOptions drops blanks and duplicates', () => {
    expect(parseOptions('a\r\n\r\nb\na')).toEqual(['a', 'b']);
  });
  it('formObject keeps string fields', () => {
    const fd = new FormData();
    fd.set('id', ID);
    fd.set('reason', 'x');
    expect(formObject(fd)).toEqual({ id: ID, reason: 'x' });
  });
});
