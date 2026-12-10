'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export type LoginState = { message: string } | null;

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ email: formData.get('email'), password: formData.get('password') });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? 'Check your details' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { message: error.code === 'invalid_credentials' ? 'Wrong email or password.' : error.message };
  }

  const { data: isAdmin, error: roleError } = await supabase.rpc('is_admin');
  if (roleError || !isAdmin) {
    await supabase.auth.signOut();
    return {
      message: roleError
        ? `Could not check admin access: ${roleError.message}`
        : 'This account is not a Pickle Hub admin. See docs/admin-dashboard.md to grant access.',
    };
  }

  redirect('/');
}
