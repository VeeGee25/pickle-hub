import { z } from 'zod';

const uuid = z.uuid({ message: 'Invalid id' });

export const reasonText = (min: number, what = 'Reason') =>
  z
    .string()
    .trim()
    .min(min, `${what} must be at least ${min} characters`)
    .max(500, `${what} can be up to 500 characters`);

export const idSchema = z.object({ id: uuid });

export const userStatusSchema = z.object({
  id: uuid,
  status: z.enum(['active', 'suspended']),
  reason: reasonText(5),
});

export const removeListingSchema = z.object({ id: uuid, reason: reasonText(5) });
export const restoreListingSchema = z.object({ id: uuid, reason: reasonText(3, 'Note') });
export const featureListingSchema = z.object({
  id: uuid,
  featured: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export const reportUpdateSchema = z
  .object({
    id: uuid,
    status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']),
    reason: z.string().trim().max(500, 'Note can be up to 500 characters').default(''),
  })
  .refine((v) => !['resolved', 'dismissed'].includes(v.status) || v.reason.length >= 3, {
    message: 'Note must be at least 3 characters',
    path: ['reason'],
  });

export const reviewStatusSchema = z
  .object({
    id: uuid,
    status: z.enum(['published', 'hidden']),
    reason: z.string().trim().max(500, 'Reason can be up to 500 characters'),
  })
  .refine((v) => v.reason.length >= (v.status === 'hidden' ? 5 : 3), {
    message: 'Add a reason: at least 5 characters to hide a review, 3 to republish it',
    path: ['reason'],
  });

export const resolveDealSchema = z.object({
  id: uuid,
  outcome: z.enum(['completed', 'cancelled']),
  reason: reasonText(5, 'Note'),
});

const checkbox = z
  .union([z.literal('on'), z.literal('true'), z.literal('')])
  .optional()
  .transform((v) => v === 'on' || v === 'true');

const optionalInt = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return 0;
    const n = Number(v);
    if (!Number.isInteger(n)) {
      ctx.addIssue({ code: 'custom', message: 'Sort order must be a whole number' });
      return z.NEVER;
    }
    return n;
  });

const optionalNumber = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v);
      if (!Number.isFinite(n)) {
        ctx.addIssue({ code: 'custom', message: `${label} must be a number` });
        return z.NEVER;
      }
      return n;
    });

export const categorySchema = z.object({
  id: uuid.optional().or(z.literal('').transform(() => undefined)),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, 'Slug: 2–40 lowercase letters, numbers or dashes'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(40, 'Name can be up to 40 characters'),
  icon: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9-]{0,29}$/, 'Choose an icon'),
  sort_order: optionalInt,
  is_active: checkbox,
});

/** One option per line; blank lines and duplicates are dropped. */
export function parseOptions(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
}

export const attributeSchema = z
  .object({
    id: uuid.optional().or(z.literal('').transform(() => undefined)),
    category_id: uuid,
    key: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z][a-z0-9_]{1,39}$/, 'Key: 2–40 lowercase letters, numbers or underscores, starting with a letter'),
    label: z.string().trim().min(1, 'Add a label').max(60, 'Label can be up to 60 characters'),
    type: z.enum(['text', 'number', 'select', 'boolean']),
    options: z.string().optional().default('').transform(parseOptions),
    unit: z.string().trim().max(10, 'Unit can be up to 10 characters').optional().default(''),
    min_value: optionalNumber('Minimum'),
    max_value: optionalNumber('Maximum'),
    is_required: checkbox,
    is_filterable: checkbox,
    sort_order: optionalInt,
  })
  .refine((v) => v.type !== 'select' || v.options.length > 0, {
    message: 'A choice list needs at least one option',
    path: ['options'],
  })
  .refine((v) => v.min_value === null || v.max_value === null || v.min_value <= v.max_value, {
    message: 'Minimum must not be larger than the maximum',
    path: ['min_value'],
  });

export const brandSchema = z.object({
  id: uuid.optional().or(z.literal('').transform(() => undefined)),
  name: z.string().trim().min(1, 'Add a brand name').max(50, 'Brand names can be up to 50 characters'),
  is_active: checkbox,
});

/** Turns FormData into a plain object for zod (last value wins). */
export function formObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === 'string') out[key] = value;
  });
  return out;
}

/** The first validation message, for showing next to the form. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check the form and try again';
}
