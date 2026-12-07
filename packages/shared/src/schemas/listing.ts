import { z } from 'zod';
import { DELIVERY_OPTIONS, LIMITS, LISTING_CONDITIONS } from '../constants';

export const priceSchema = z.coerce
  .number({ error: 'Enter a price' })
  .refine(Number.isFinite, 'Enter a valid price')
  .min(LIMITS.priceMin, `Minimum price is ₱${LIMITS.priceMin}`)
  .max(LIMITS.priceMax, `Maximum price is ₱${LIMITS.priceMax.toLocaleString('en-PH')}`)
  .refine((v) => Math.round(v * 100) === v * 100, 'Use at most 2 decimal places');

/** Category-specific attribute values. Validated in detail against category_attributes server-side. */
export const attributeValuesSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

export const listingDetailsSchema = z.object({
  title: z.string().trim().min(LIMITS.titleMin, `Use at least ${LIMITS.titleMin} characters`).max(LIMITS.titleMax),
  categoryId: z.uuid('Select a category'),
  brandId: z.uuid().nullable(),
  brandOther: z.string().trim().max(50).nullable(),
  model: z.string().trim().max(80).nullable(),
  condition: z.enum(LISTING_CONDITIONS, { error: 'Select the condition' }),
  description: z.string().trim().max(LIMITS.descriptionMax).default(''),
});

export const listingPricingSchema = z.object({
  price: priceSchema,
  isNegotiable: z.boolean(),
  locationId: z.uuid('Select a city or municipality'),
  deliveryOptions: z.array(z.enum(DELIVERY_OPTIONS)).min(1, 'Choose at least one option'),
});

export const publishListingSchema = listingDetailsSchema.extend({
  ...listingPricingSchema.shape,
  attributes: attributeValuesSchema,
  imageCount: z.number().int().min(1, 'Add at least one photo').max(LIMITS.imagesMax),
});
export type PublishListingInput = z.infer<typeof publishListingSchema>;
