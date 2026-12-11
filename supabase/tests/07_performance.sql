begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

create function pg_temp.as_anon() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.as_user(_id uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', _id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_postgres() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;
grant execute on all functions in schema pg_temp to public;

\set admin_id '\'00000000-0000-4000-8000-000000000001\''
\set seller_id '\'00000000-0000-4000-8000-000000000002\''
\set buyer_id '\'00000000-0000-4000-8000-000000000003\''

-- ---------------------------------------------------------------------------
-- Indexes the feeds and search rely on
-- ---------------------------------------------------------------------------
select has_index('public', 'listings', 'listings_active_published_idx', 'newest-active index exists');
select has_index('public', 'listings', 'listings_active_category_idx', 'category index exists');
select has_index('public', 'listings', 'listings_active_price_idx', 'price index exists');
select has_index('public', 'transactions', 'transactions_conversation_idx', 'deal-by-chat index exists');

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres): a draft, and a chat between seller and admin that the
-- buyer must never see
-- ---------------------------------------------------------------------------
create temp table fx as
select (select id from public.listings where title like 'DEV · Selkirk%') as selkirk,
       (select category_id from public.listings where title like 'DEV · Selkirk%') as paddles;
grant select on fx to anon, authenticated;

insert into public.listings (seller_id, category_id, title, price_php, condition, location_id, status)
select :seller_id, paddles, 'Hidden draft zebrapaddle', 999, 'good', (select location_id from public.listings where id = selkirk), 'draft'
  from fx;

insert into public.conversations (listing_id, buyer_id, seller_id, last_message_at, last_message_preview, last_message_sender_id)
select selkirk, :admin_id, :seller_id, now(), 'private', :admin_id from fx;
insert into public.messages (conversation_id, sender_id, kind, body)
select id, :admin_id, 'text', 'private' from public.conversations where buyer_id = :admin_id;

-- ---------------------------------------------------------------------------
-- Search returns the same public set as before
-- ---------------------------------------------------------------------------
select pg_temp.as_anon();
select is((select count(*)::int from public.search_listings()), 6, 'search with no filters returns the 6 active seed listings');
select is((select count(*)::int from public.search_listings(_query => 'zebrapaddle')), 0, 'drafts never appear in search');
select is((select count(*)::int from public.search_suggestions('zebrapaddle')), 0, 'drafts never appear in suggestions');
select is(
  (select count(*)::int from public.search_listings(_category_id => (select paddles from fx))),
  (select count(*)::int from public.listing_cards where status = 'active' and category_id = (select paddles from fx)),
  'category filter matches what the listing_cards view shows'
);
select is(
  (select array_agg(price_php order by ord)::numeric[] from (
     select price_php, row_number() over () as ord from public.search_listings(_sort => 'price_desc', _limit => 2)) s),
  (select array_agg(price_php order by price_php desc)::numeric[] from (
     select price_php from public.listing_cards where status = 'active' order by price_php desc limit 2) s),
  'price descending sort'
);
select ok(
  (select count(*) from public.search_listings(_query => 'selkirk', _sort => 'relevance')) >= 1,
  'text search with relevance sort finds a brand'
);

-- ---------------------------------------------------------------------------
-- Suspended sellers disappear from search, suggestions and recommendations
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into public.favorites (listing_id) select selkirk from fx;
select pg_temp.as_postgres();
update public.listings set status = 'active', published_at = now() where title = 'Hidden draft zebrapaddle';
select pg_temp.as_user(:buyer_id);
select ok(
  exists (select 1 from public.recommended_listings() where title = 'Hidden draft zebrapaddle'),
  'recommendations include a newly active listing in a favorited category'
);

select pg_temp.as_postgres();
update public.profiles set status = 'suspended' where id = :seller_id;
select pg_temp.as_anon();
select is((select count(*)::int from public.search_listings() where seller_id = :seller_id), 0,
  'a suspended seller''s listings leave search');
select is((select count(*)::int from public.search_suggestions('zebrapaddle')), 0,
  'a suspended seller''s titles leave suggestions');
select pg_temp.as_user(:buyer_id);
select is((select count(*)::int from public.recommended_listings() where seller_id = :seller_id), 0,
  'a suspended seller''s listings leave recommendations');
select pg_temp.as_anon();
select throws_ok($$ select public.recommended_listings() $$, '42501', null, 'guests cannot call recommendations');

-- ---------------------------------------------------------------------------
-- Inbox and badge counts only cover the caller's own chats
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
select is((select count(*)::int from public.list_my_conversations()), 0, 'the buyer does not see a chat they are not in');
select is((select messages from public.my_unread_counts()), 0, 'unread counts ignore chats the caller is not in');

select pg_temp.as_user(:seller_id);
select is((select count(*)::int from public.list_my_conversations()), 1, 'participants see their chat');
select is((select messages from public.my_unread_counts()), 1, 'participants get the unread count');

select * from finish();
rollback;
