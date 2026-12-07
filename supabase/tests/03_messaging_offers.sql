begin;
create extension if not exists pgtap with schema extensions;
select plan(54);

create function pg_temp.as_user(_id uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', _id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.as_postgres() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;
-- Functions get no default EXECUTE (see the Phase 4 migration), so grant the test helpers.
grant execute on all functions in schema pg_temp to public;

\set admin_id '\'00000000-0000-4000-8000-000000000001\''
\set seller_id '\'00000000-0000-4000-8000-000000000002\''
\set buyer_id '\'00000000-0000-4000-8000-000000000003\''

create temp table fx as
select
  (select id from public.listings where title like 'DEV · Selkirk%') as selkirk,      -- ₱9,500 negotiable
  (select id from public.listings where title like 'DEV · JOOLA%') as joola,          -- ₱11,800 fixed price
  (select id from public.listings where title like 'DEV · ASICS%') as asics,          -- ₱3,200 negotiable
  (select id from public.listings where title like 'DEV · HEAD%') as head;            -- ₱2,100 negotiable
create temp table ids (k text primary key, v uuid);
grant select on fx to authenticated, anon;
grant select, insert, update on ids to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Conversations and messages
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids values ('conv', public.get_or_create_conversation((select selkirk from fx)));
select is(public.get_or_create_conversation((select selkirk from fx)), (select v from ids where k = 'conv'),
  'opening the same chat twice returns the same conversation');
select throws_ok($$ insert into public.messages (conversation_id, sender_id, body) select v, auth.uid(), 'hi' from ids where k = 'conv' $$,
  '42501', null, 'messages cannot be inserted directly');
select throws_ok($$ select public.send_message((select v from ids where k = 'conv'), '   ') $$,
  'P0001', 'Send either a message or a photo', 'blank messages are rejected');
select lives_ok($$ select public.send_message((select v from ids where k = 'conv'), 'Hi! Is the paddle still available?') $$,
  'buyer sends a message');
select is((select last_message_preview from public.conversations where id = (select v from ids where k = 'conv')),
  'Hi! Is the paddle still available?', 'conversation shows the latest message');
select throws_ok($$ select public.send_message((select v from ids where k = 'conv'), null, 'someone/else/x.jpg') $$,
  'P0001', 'Invalid photo', 'photos must be uploaded into the sender''s conversation folder');

select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.get_or_create_conversation((select selkirk from fx)) $$,
  'P0001', 'You can''t message yourself about your own listing', 'sellers cannot open a chat on their own listing');
select is((select unread_count from public.list_my_conversations() where id = (select v from ids where k = 'conv')), 1,
  'seller sees one unread message');
select is((select messages from public.my_unread_counts()), 1, 'unread badge counts the message');
select is((select count(*)::int from public.notifications where category = 'messages'), 1, 'seller got a message notification');
select lives_ok($$ select public.mark_conversation_read((select v from ids where k = 'conv')) $$, 'seller opens the chat');
select is((select messages from public.my_unread_counts()), 0, 'reading the chat clears the badge');
select is((select count(*)::int from public.notifications where category = 'messages' and read_at is null), 0,
  'reading the chat marks its message notifications read');
select lives_ok($$ select public.send_message((select v from ids where k = 'conv'), 'Yes, it is!') $$, 'seller replies');

select pg_temp.as_user(:admin_id);
select is((select count(*)::int from public.messages where conversation_id = (select v from ids where k = 'conv')), 0,
  'non-participants cannot read the conversation');
select throws_ok($$ select public.send_message((select v from ids where k = 'conv'), 'butting in') $$,
  'P0001', 'Conversation not found', 'non-participants cannot post');
select is((select count(*)::int from public.notifications), 0, 'users only see their own notifications');

select pg_temp.as_anon();
select throws_ok($$ select count(*) from public.messages $$, '42501', null, 'guests have no access to messages');

-- ---------------------------------------------------------------------------
-- Offers
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
select throws_ok($$ select public.make_offer((select selkirk from fx), 9600) $$,
  'P0001', 'Your offer can''t be higher than the listed price', 'offers above the listed price are rejected');
select throws_ok($$ select public.make_offer((select joola from fx), 10000) $$,
  'P0001', 'This seller only accepts the listed price', 'fixed-price listings only take the listed price');
select lives_ok($$ insert into ids select 'offer1', (public.make_offer((select selkirk from fx), 8000)).id $$, 'buyer offers ₱8,000');
select throws_ok($$ select public.make_offer((select selkirk from fx), 8500) $$,
  'P0001', 'You already have an open offer on this listing', 'one open offer per buyer per listing');
select throws_ok($$ select public.respond_to_offer((select v from ids where k = 'offer1'), 'accept') $$,
  'P0001', 'You can''t respond to your own offer', 'buyers cannot accept their own offer');
select throws_ok($$ insert into public.offers (listing_id, conversation_id, buyer_id, seller_id, made_by, amount_php)
                   select selkirk, (select v from ids where k = 'conv'), auth.uid(), auth.uid(), 'buyer', 1 from fx $$,
  '42501', null, 'offers cannot be inserted directly');

-- A second buyer (the admin account) also bids, and will be cancelled on acceptance.
select pg_temp.as_user(:admin_id);
select lives_ok($$ insert into ids select 'offer_other', (public.make_offer((select selkirk from fx), 7000)).id $$, 'another buyer offers ₱7,000');

select pg_temp.as_user(:seller_id);
select is((select count(*)::int from public.notifications where category = 'offers'), 2, 'seller is notified of both offers');
select throws_ok($$ select public.respond_to_offer((select v from ids where k = 'offer1'), 'counter', 9700) $$,
  'P0001', 'Counteroffers must be between ₱1 and the listed price', 'counteroffers cannot exceed the listed price');
select lives_ok($$ select public.respond_to_offer((select v from ids where k = 'offer1'), 'counter', 9000) $$, 'seller counters at ₱9,000');
select is((select status::text from public.offers where id = (select v from ids where k = 'offer1')), 'countered', 'original offer is marked countered');
insert into ids select 'counter', id from public.offers where parent_offer_id = (select v from ids where k = 'offer1');
select is((select made_by::text || ':' || amount_php::text from public.offers where id = (select v from ids where k = 'counter')),
  'seller:9000.00', 'counteroffer is a new offer from the seller');

select pg_temp.as_user(:buyer_id);
select lives_ok($$ insert into ids select 'tx', public.respond_to_offer((select v from ids where k = 'counter'), 'accept') $$,
  'buyer accepts the counteroffer');
select is((select status::text from public.listings where id = (select selkirk from fx)), 'reserved', 'accepting reserves the listing');
select is((select status::text || ':' || agreed_price_php::text from public.transactions where id = (select v from ids where k = 'tx')),
  'reserved:9000.00', 'a reserved transaction is created at the agreed price');

select pg_temp.as_postgres();
select is((select status::text from public.offers where id = (select v from ids where k = 'offer_other')), 'cancelled',
  'competing offers are cancelled when one is accepted');

select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.respond_to_offer((select v from ids where k = 'offer_other'), 'withdraw') $$,
  'P0001', 'This offer is no longer open', 'cancelled offers cannot be acted on');
select throws_ok($$ select public.make_offer((select selkirk from fx), 9500) $$,
  'P0001', 'This listing isn''t accepting offers', 'reserved listings do not accept new offers');

-- ---------------------------------------------------------------------------
-- Transactions
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.set_listing_status((select selkirk from fx), 'sold') $$,
  'P0001', 'This listing has an open deal. Manage it from the deal screen.', 'manual status changes are blocked during a deal');
select lives_ok($$ select public.update_transaction_arrangement((select v from ids where k = 'tx'), 'meetup', 'SM North EDSA, main entrance', now() + interval '1 day') $$,
  'seller proposes a meetup');
select is((select status::text from public.transactions where id = (select v from ids where k = 'tx')), 'arrangement_pending',
  'proposing details moves the deal to arrangement pending');
select is(public.confirm_transaction((select v from ids where k = 'tx'))::text, 'arrangement_pending',
  'one confirmation is not enough');

select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.confirm_transaction((select v from ids where k = 'tx')) $$,
  'P0001', 'Deal not found', 'outsiders cannot confirm a deal');

select pg_temp.as_user(:buyer_id);
select is(public.confirm_transaction((select v from ids where k = 'tx'))::text, 'completed', 'both confirmations complete the deal');
select is((select status::text from public.listings where id = (select selkirk from fx)), 'sold', 'completed deal marks the listing sold');

-- Cancel path: offer → accept → cancel returns the listing to the market.
select lives_ok($$ insert into ids select 'offer2', (public.make_offer((select asics from fx), 3000)).id $$, 'buyer offers on the shoes');
select pg_temp.as_user(:seller_id);
insert into ids select 'tx2', public.respond_to_offer((select v from ids where k = 'offer2'), 'accept');
select throws_ok($$ select public.cancel_transaction((select v from ids where k = 'tx2'), '') $$,
  'P0001', 'Tell the other person why you''re cancelling', 'cancelling needs a reason');
select lives_ok($$ select public.cancel_transaction((select v from ids where k = 'tx2'), 'Found a scratch I missed, sorry') $$, 'seller cancels the deal');
select is((select status::text from public.listings where id = (select asics from fx)), 'active', 'cancelling puts the listing back on sale');

-- Dispute path
select pg_temp.as_user(:buyer_id);
insert into ids select 'offer3', (public.make_offer((select head from fx), 2000)).id;
select pg_temp.as_user(:seller_id);
insert into ids select 'tx3', public.respond_to_offer((select v from ids where k = 'offer3'), 'accept');
select pg_temp.as_user(:buyer_id);
select lives_ok($$ select public.dispute_transaction((select v from ids where k = 'tx3'), 'Seller stopped replying after I paid') $$, 'buyer disputes the deal');
select throws_ok($$ select public.confirm_transaction((select v from ids where k = 'tx3')) $$,
  'P0001', 'This deal can no longer be confirmed', 'disputed deals wait for the Pickle Hub team');

-- ---------------------------------------------------------------------------
-- Expiry, preferences, blocking, push tokens
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids select 'offer4', (public.make_offer((select asics from fx), 2500)).id;
select pg_temp.as_postgres();
update public.offers set expires_at = now() - interval '1 minute' where id = (select v from ids where k = 'offer4');
select ok(public.expire_stale_offers() >= 1, 'the scheduled job expires stale offers');
select is((select status::text from public.offers where id = (select v from ids where k = 'offer4')), 'expired', 'stale offer is expired');

select pg_temp.as_user(:seller_id);
update public.notification_preferences set offers = false where user_id = auth.uid();
create temp table notif_count as select count(*)::int as n from public.notifications where title like 'New offer%';
select pg_temp.as_user(:buyer_id);
select public.make_offer((select asics from fx), 2400);
select pg_temp.as_user(:seller_id);
select is((select count(*)::int from public.notifications where title like 'New offer%'), (select n from notif_count),
  'turning off offer notifications stops them');

select pg_temp.as_user(:buyer_id);
select public.block_user(:seller_id);
select throws_ok($$ select public.send_message((select v from ids where k = 'conv'), 'hello?') $$,
  'P0001', 'You can''t message this user', 'blocked users cannot message each other');
select throws_ok($$ select public.register_push_token('not-a-token', 'android') $$,
  'P0001', 'Invalid push token', 'push tokens are validated');

select * from finish();
rollback;
