// End-to-end API checks for messaging, offers, deals, chat photos, reviews, reports, blocking
// and account deletion.
//
// LOCAL DEVELOPMENT ONLY: signs in as the dev seed accounts and changes data. Run after
// `pnpm db:reset` with the local stack running:  pnpm test:api
// Uses apps/mobile/.env (EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY) unless API_URL / ANON_KEY are set.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(`${root}apps/mobile/package.json`);
const { createClient } = require('@supabase/supabase-js');

function envFile() {
  try {
    return Object.fromEntries(
      readFileSync(`${root}apps/mobile/.env`, 'utf8')
        .split(/\r?\n/)
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
const fileEnv = envFile();
const API_URL = process.env.API_URL ?? fileEnv.EXPO_PUBLIC_SUPABASE_URL;
const ANON = process.env.ANON_KEY ?? fileEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!API_URL || !ANON) throw new Error('Set API_URL and ANON_KEY, or create apps/mobile/.env');
if (!/^http:\/\/(127\.0\.0\.1|localhost|192\.168\.|10\.)/.test(API_URL)) {
  throw new Error(`Refusing to run against a non-local Supabase URL: ${API_URL}`);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
let failures = 0;
const check = (cond, label) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`);
  if (!cond) failures++;
};

async function signIn(email) {
  const c = createClient(API_URL, ANON, opts);
  const { data, error } = await c.auth.signInWithPassword({ email, password: 'PickleHub123' });
  if (error) throw error;
  return { c, id: data.user.id };
}

const seller = await signIn('seller@picklehub.test');
const buyerA = await signIn('buyer@picklehub.test');
const buyerB = await signIn('admin@picklehub.test'); // a second, unrelated user acting as buyer

// --- Every embedded select used by the app resolves (catches ambiguous PostgREST relationships).
const feature = `${root}apps/mobile/src/features/`;
const grab = (file, re) => readFileSync(feature + file, 'utf8').match(re)?.[1];
for (const [table, select] of [
  ['listings', grab('listings/api.ts', /\.from\('listings'\)\s*\.select\(\s*`([^`]+)`/)],
  ['conversations', grab('messaging/api.ts', /\.from\('conversations'\)\s*\.select\(\s*`([^`]+)`/)],
  ['offers', grab('offers/api.ts', /const OFFER_LIST_SELECT = `([^`]+)`/)],
  ['transactions', grab('transactions/api.ts', /const DETAIL_SELECT = `([^`]+)`/)],
]) {
  const { error } = select
    ? await buyerA.c.from(table).select(select).limit(1)
    : { error: { message: 'select not found in source' } };
  check(!error, `app select on ${table} resolves${error ? `: ${error.message}` : ''}`);
}

// A negotiable active listing of the seller.
const { data: listing, error: le } = await seller.c
  .from('listings')
  .select('id, price_php, status')
  .eq('seller_id', seller.id)
  .eq('status', 'active')
  .eq('is_negotiable', true)
  .limit(1)
  .single();
if (le) throw le;
const low = Math.floor(Number(listing.price_php) * 0.8);

// --- Two buyers make offers; the seller accepts both at the same moment.
const { data: offerA, error: oa } = await buyerA.c.rpc('make_offer', { _listing_id: listing.id, _amount: low });
const { data: offerB, error: ob } = await buyerB.c.rpc('make_offer', { _listing_id: listing.id, _amount: low + 1 });
check(!oa && !ob, 'two buyers can make offers on the same listing');

const results = await Promise.all([
  seller.c.rpc('respond_to_offer', { _offer_id: offerA.id, _action: 'accept' }),
  seller.c.rpc('respond_to_offer', { _offer_id: offerB.id, _action: 'accept' }),
]);
const ok = results.filter((r) => !r.error);
check(
  ok.length === 1,
  `concurrent double-accept: exactly one succeeds (got ${ok.length}; error: ${results.find((r) => r.error)?.error.message})`,
);

const { data: after } = await seller.c.from('listings').select('status').eq('id', listing.id).single();
check(after.status === 'reserved', 'listing is reserved after accept');
const { data: txs } = await seller.c.from('transactions').select('id, buyer_id, status').eq('listing_id', listing.id);
check(txs.length === 1, 'exactly one transaction exists for the listing');
const tx = txs[0];
const winner = tx.buyer_id === buyerA.id ? buyerA : buyerB;
const loserOfferId = winner === buyerA ? offerB.id : offerA.id;
const { data: loserOffer } = await seller.c.from('offers').select('status').eq('id', loserOfferId).single();
check(loserOffer.status === 'cancelled', `competing offer is cancelled (status: ${loserOffer.status})`);

// --- Private chat photos.
const convId = winner === buyerA ? offerA.conversation_id : offerB.conversation_id;
const outsider = winner === buyerA ? buyerB : buyerA;
const path = `${convId}/${winner.id}/${crypto.randomUUID()}.jpg`;
const jpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);
const up = await winner.c.storage.from('message-images').upload(path, jpeg, { contentType: 'image/jpeg' });
check(!up.error, `participant can upload a chat photo${up.error ? `: ${up.error.message}` : ''}`);
const badPath = `${convId}/${outsider.id}/${crypto.randomUUID()}.jpg`;
const badUp = await outsider.c.storage.from('message-images').upload(badPath, jpeg, { contentType: 'image/jpeg' });
check(!!badUp.error, 'outsider cannot upload into the conversation');

const sent = await winner.c.rpc('send_message', { _conversation_id: convId, _image_path: path });
check(!sent.error && sent.data.kind === 'image', 'participant can send the photo message');

const sellerSign = await seller.c.storage.from('message-images').createSignedUrl(path, 60);
check(!sellerSign.error, 'other participant can get a signed URL');
const outsiderSign = await outsider.c.storage.from('message-images').createSignedUrl(path, 60);
check(!!outsiderSign.error, 'outsider cannot get a signed URL');
const outsiderDl = await outsider.c.storage.from('message-images').download(path);
check(!!outsiderDl.error, 'outsider cannot download the photo');
const anon = createClient(API_URL, ANON, opts);
const anonDl = await anon.storage.from('message-images').download(path);
check(!!anonDl.error, 'anonymous cannot download the photo');
const outsiderMsgs = await outsider.c.from('messages').select('id').eq('conversation_id', convId);
check(outsiderMsgs.data?.length === 0, 'outsider sees no messages in the conversation');
const fakeImg = await outsider.c.rpc('send_message', { _conversation_id: convId, _body: 'hi' });
check(!!fakeImg.error, 'outsider cannot post into the conversation');

// --- Realtime: the buyer receives the seller's messages live.
// Right after `supabase db reset` the local Realtime server needs a few seconds to reconnect to
// the restarted database, so the seller sends a message every 2 s (up to 20 s) and the check
// passes on the first live delivery. The app covers this gap by refetching once subscribed.
const started = Date.now();
let stop = false;
const received = new Promise((resolve) => {
  const timer = setTimeout(() => resolve(null), 20_000);
  winner.c
    .channel(`e2e:${convId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${convId}` },
      (p) => {
        if (p.new.body?.startsWith('Realtime check')) {
          clearTimeout(timer);
          resolve(p.new);
        }
      },
    )
    .subscribe(async (status) => {
      if (status !== 'SUBSCRIBED') return;
      for (let i = 1; i <= 10 && !stop; i++) {
        await seller.c.rpc('send_message', { _conversation_id: convId, _body: `Realtime check ${i}` });
        await new Promise((r) => setTimeout(r, 2_000));
      }
    });
});
const live = await received;
stop = true;
check(
  !!live,
  `realtime delivers new messages to the other participant${live ? ` (first after ${Date.now() - started} ms)` : ''}`,
);
await winner.c.removeAllChannels();

const unread = await winner.c.rpc('my_unread_counts');
check(!unread.error && unread.data?.[0]?.messages >= 1, `buyer has unread messages (${JSON.stringify(unread.data)})`);

// --- Deal lifecycle.
const arr = await winner.c.rpc('update_transaction_arrangement', {
  _transaction_id: tx.id,
  _method: 'meetup',
  _details: 'BGC courts, Saturday 9am',
});
check(!arr.error, 'buyer can set the meetup arrangement');
const c1 = await winner.c.rpc('confirm_transaction', { _transaction_id: tx.id });
check(c1.data !== 'completed', 'one confirmation does not complete the deal');
const c2 = await seller.c.rpc('confirm_transaction', { _transaction_id: tx.id });
check(c2.data === 'completed', 'both confirmations complete the deal');
const { data: sold } = await seller.c.from('listings').select('status').eq('id', listing.id).single();
check(sold.status === 'sold', 'listing is sold after completion');

const notes = await winner.c.from('notifications').select('category, title');
check(
  (notes.data ?? []).some((n) => n.category === 'transactions'),
  'buyer got deal notifications',
);

// --- Reviews: both parties of the completed deal review each other once.
const sellerReview = await seller.c.rpc('submit_review', {
  _transaction_id: tx.id,
  _rating: 5,
  _comment: 'Smooth deal',
});
check(!sellerReview.error, `seller can review the buyer${sellerReview.error ? `: ${sellerReview.error.message}` : ''}`);
const buyerReview = await winner.c.rpc('submit_review', { _transaction_id: tx.id, _rating: 4 });
check(!buyerReview.error, 'buyer can review the seller');
const again = await winner.c.rpc('submit_review', { _transaction_id: tx.id, _rating: 1 });
check(!!again.error, 'a second review of the same deal is refused');
const outsiderReview = await outsider.c.rpc('submit_review', { _transaction_id: tx.id, _rating: 1 });
check(!!outsiderReview.error, 'someone outside the deal cannot review it');
const { data: rated } = await anon.from('profiles').select('rating_avg, rating_count').eq('id', seller.id).single();
check(
  rated?.rating_count >= 1 && Number(rated.rating_avg) > 0,
  `seller rating updates from published reviews (${JSON.stringify(rated)})`,
);
const reviewSelect = grab('reviews/api.ts', /\.from\('reviews'\)\s*\.select\(\s*['`]([^'`]+)['`]/);
const publicReviews = reviewSelect
  ? await anon.from('reviews').select(reviewSelect).eq('reviewee_id', seller.id)
  : { error: { message: 'select not found in source' } };
check(
  !publicReviews.error && publicReviews.data.length >= 1,
  `guests can read published reviews with the app select${publicReviews.error ? `: ${publicReviews.error.message}` : ''}`,
);

// --- Reports.
const reviewId = buyerReview.data?.id;
const report = await seller.c.rpc('submit_report', {
  _target_type: 'review',
  _target_id: reviewId,
  _reason: 'harassment',
});
check(!report.error, `a user can report a review${report.error ? `: ${report.error.message}` : ''}`);
const dupReport = await seller.c.rpc('submit_report', {
  _target_type: 'review',
  _target_id: reviewId,
  _reason: 'spam',
});
check(!!dupReport.error, 'a second open report on the same target is refused');
const vagueOther = await seller.c.rpc('submit_report', {
  _target_type: 'user',
  _target_id: winner.id,
  _reason: 'other',
  _details: 'bad',
});
check(!!vagueOther.error, '"Other" reports need details');
const theirReports = await winner.c.from('reports').select('id');
check(theirReports.data?.length === 0, "users cannot see other people's reports");
const anonReport = await anon.rpc('submit_report', { _target_type: 'user', _target_id: winner.id, _reason: 'spam' });
check(!!anonReport.error, 'guests cannot file reports');

// --- Blocking.
const blk = await seller.c.rpc('block_user', { _user_id: outsider.id });
check(!blk.error, `a user can block another user${blk.error ? `: ${blk.error.message}` : ''}`);
const st = await outsider.c.rpc('block_status', { _user_id: seller.id });
check(
  st.data?.[0]?.blocked === true && st.data?.[0]?.blocked_by_me === false,
  'the blocked user sees "blocked", not who did it',
);
const { data: other } = await seller.c
  .from('listings')
  .select('id')
  .eq('seller_id', seller.id)
  .eq('status', 'active')
  .limit(1)
  .single();
const blockedConv = await outsider.c.rpc('get_or_create_conversation', { _listing_id: other.id });
const blockedMsg = blockedConv.error
  ? blockedConv
  : await outsider.c.rpc('send_message', { _conversation_id: blockedConv.data, _body: 'hello?' });
check(!!blockedMsg.error, 'a blocked user cannot message the blocker');
const blockedOffer = await outsider.c.rpc('make_offer', { _listing_id: other.id, _amount: 100 });
check(!!blockedOffer.error, 'a blocked user cannot make offers');
const directBlock = await outsider.c.from('blocked_users').insert({ blocker_id: outsider.id, blocked_id: seller.id });
check(!!directBlock.error, 'blocks can only be created through block_user');
const unblk = await seller.c.rpc('unblock_user', { _user_id: outsider.id });
const st2 = await outsider.c.rpc('block_status', { _user_id: seller.id });
check(!unblk.error && st2.data?.[0]?.blocked === false, 'unblocking restores contact');

// --- Internal functions are not callable from the app.
for (const [fn, args] of [
  ['delete_account_data', { _user_id: outsider.id }],
  ['notify_user', { _user_id: outsider.id, _category: 'messages', _title: 'x', _body: 'x', _data: {} }],
  ['is_blocked_between', { _a: seller.id, _b: outsider.id }],
]) {
  const r = await outsider.c.rpc(fn, args);
  check(!!r.error, `${fn} is not callable by signed-in users`);
}

// --- Account deletion through the delete-account Edge Function (needs a throwaway user).
const SERVICE = process.env.SERVICE_ROLE_KEY;
if (!SERVICE) {
  console.log('SKIP  account deletion (set SERVICE_ROLE_KEY from `supabase status -o env` to run it)');
} else {
  const admin = createClient(API_URL, SERVICE, opts);
  const email = `e2e-delete-${Date.now()}@example.test`;
  const password = 'DeleteMe12345';
  const { data: made, error: me } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (me) throw me;
  const doomed = createClient(API_URL, ANON, opts);
  await doomed.auth.signInWithPassword({ email, password });
  const wrong = await doomed.functions.invoke('delete-account', { body: { password: 'not-it' } });
  check(wrong.error?.context?.status === 403, 'deletion with the wrong password is refused');
  const noPassword = await doomed.functions.invoke('delete-account', { body: {} });
  check(
    noPassword.error?.context?.status === 400,
    'an account with a password cannot skip it (the Google path is for accounts without one)',
  );
  const right = await doomed.functions.invoke('delete-account', { body: { password } });
  check(!right.error && right.data?.deleted === true, 'deletion with the right password succeeds');
  const relogin = await createClient(API_URL, ANON, opts).auth.signInWithPassword({ email, password });
  check(!!relogin.error, 'a deleted account cannot sign in');
  // service_role has no table grants (it works through RPCs), so read the public profile.
  const { data: gone } = await anon.from('profiles').select('status, username').eq('id', made.user.id).single();
  check(gone?.status === 'deleted' && gone.username === null, 'the profile is anonymised');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
