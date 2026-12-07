// Delivers a notification row to the recipient's devices through the Expo Push API.
// Called by the `notifications_dispatch_push` database trigger (pg_net), never by apps.
// Auth: shared secret in the `x-push-secret` header (PUSH_FUNCTION_SECRET).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge runtime.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Constant-time comparison so the secret can't be guessed byte by byte. */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('PUSH_FUNCTION_SECRET');
  const provided = req.headers.get('x-push-secret') ?? '';
  if (!secret || !safeEqual(provided, secret)) return json({ error: 'Unauthorized' }, 401);

  let notificationId: unknown;
  try {
    ({ notification_id: notificationId } = await req.json());
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (typeof notificationId !== 'string' || !UUID.test(notificationId)) {
    return json({ error: 'notification_id is required' }, 400);
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: notification, error } = await admin
    .from('notifications')
    .select('id, user_id, title, body, data, category')
    .eq('id', notificationId)
    .maybeSingle();
  if (error) return json({ error: 'Lookup failed' }, 500);
  if (!notification) return json({ sent: 0, reason: 'not found' });

  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', notification.user_id);
  if (!tokens?.length) return json({ sent: 0, reason: 'no devices' });

  const messages = tokens.map(({ token }) => ({
    to: token,
    title: notification.title,
    body: notification.body,
    data: { ...(notification.data as Record<string, unknown>), notification_id: notification.id },
    sound: 'default',
    channelId: 'default',
  }));

  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const expoToken = Deno.env.get('EXPO_ACCESS_TOKEN'); // optional: only if "enhanced push security" is on
  if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

  const res = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(messages) });
  if (!res.ok) return json({ error: `Expo push API returned ${res.status}` }, 502);
  const { data: tickets = [] } = (await res.json()) as { data?: ExpoTicket[] };

  // Forget tokens of uninstalled apps so we stop sending to them.
  const dead = tickets
    .map((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? messages[i]?.to : null))
    .filter((t): t is string => !!t);
  if (dead.length) await admin.from('push_tokens').delete().in('token', dead);

  return json({
    sent: tickets.filter((t) => t.status === 'ok').length,
    failed: tickets.filter((t) => t.status === 'error').map((t) => t.details?.error ?? t.message),
    removedTokens: dead.length,
  });
});
