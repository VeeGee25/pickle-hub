import { z } from 'zod';
import { LIMITS } from '../constants';

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Use at least 3 characters')
  .max(24, 'Use at most 24 characters')
  .regex(/^[a-z0-9_]+$/, 'Use only letters, numbers and underscores');

export const profileSetupSchema = z.object({
  username: usernameSchema,
  displayName: z.string().trim().min(2, 'Enter your name').max(50, 'Use at most 50 characters'),
  locationId: z.uuid('Select your city or municipality'),
  bio: z.string().trim().max(LIMITS.bioMax, `Use at most ${LIMITS.bioMax} characters`).optional(),
});
export type ProfileSetupInput = z.infer<typeof profileSetupSchema>;
