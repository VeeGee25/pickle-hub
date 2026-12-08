import { z } from 'zod';

/**
 * Public runtime configuration. EXPO_PUBLIC_* variables are inlined into the
 * bundle at build time, so they must be referenced statically and must never
 * contain secrets (the Supabase anon key is public by design; RLS protects data).
 */
const envSchema = z.object({
  supabaseUrl: z.url({ error: 'EXPO_PUBLIC_SUPABASE_URL is missing or invalid — see apps/mobile/.env.example' }),
  supabaseAnonKey: z
    .string()
    .min(20, { error: 'EXPO_PUBLIC_SUPABASE_ANON_KEY is missing — see apps/mobile/.env.example' }),
  // Optional: Google sign-in is hidden until these are set (see docs/google-sign-in.md).
  googleWebClientId: z.string().endsWith('.apps.googleusercontent.com').optional().catch(undefined),
  googleIosClientId: z.string().endsWith('.apps.googleusercontent.com').optional().catch(undefined),
});

export const env = envSchema.parse({
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
});
