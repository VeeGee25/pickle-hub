begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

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
-- Functions get no default EXECUTE (see the Phase 4 migration), so grant the test helpers.
grant execute on all functions in schema pg_temp to public;

\set seller_id '\'00000000-0000-4000-8000-000000000002\''
\set buyer_id '\'00000000-0000-4000-8000-000000000003\''

-- Fixture ids (as postgres)
create temp table fx as
select
  (select id from public.categories where slug = 'balls') as balls,
  (select id from public.categories where slug = 'paddles') as paddles,
  (select id from public.locations where name = 'Quezon City') as qc,
  (select id from public.listings where title like 'DEV · Selkirk%') as selkirk;
grant select on fx to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Anonymous visitors
-- ---------------------------------------------------------------------------
select pg_temp.as_anon();
select is((select count(*)::int from public.listing_cards), 6, 'anon sees the 6 active seed listings');
select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id)
     select balls, 'Anon listing', 100, 'good', qc from fx $$,
  '42501', null, 'anon cannot create listings'
);
select is((select count(*)::int from public.search_listings(_query => 'selkirk')), 1, 'full-text search finds by title word');
select is((select count(*)::int from public.search_listings(_query => 'selk')), 1, 'partial query matches (trigram/brand prefix)');
select is((select count(*)::int from public.search_listings(_query => 'joola')), 1, 'search matches brand name');
select is((select count(*)::int from public.search_listings(_min_price => 5000, _max_price => 10000)), 2, 'price range filter');
select is((select count(*)::int from public.search_listings(_attributes => '{"face_material":"Carbon fiber"}')), 2, 'category attribute filter');
select is(
  (select array_agg(price_php order by ord)::numeric[] from (
     select price_php, row_number() over () as ord from public.search_listings(_sort => 'price_asc', _limit => 3)) s),
  array[950, 2100, 3200]::numeric[], 'price ascending sort'
);
select is((select count(*)::int from public.search_listings(_query => '100%_')), 0, 'LIKE wildcards in queries are matched literally');
select ok((select count(*) from public.search_suggestions('sel')) >= 1, 'suggestions return brand/listing matches');

-- ---------------------------------------------------------------------------
-- Seller: drafts, validation, images, publishing
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:seller_id);

select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id, status)
     select balls, 'Sneaky active', 100, 'good', qc, 'active'::public.listing_status from fx $$,
  '42501', null, 'sellers cannot set status on insert (column privilege)'
);

insert into public.listings (category_id, title, price_php, condition, location_id, attributes)
select balls, 'Test balls draft', 500, 'brand_new', qc, '{"ball_type":"Indoor"}' from fx;
create temp table mine as select id from public.listings where title = 'Test balls draft';
grant select on mine to authenticated, anon;
select is((select status::text from public.listings where id = (select id from mine)), 'draft', 'new listings start as drafts');

select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id, attributes)
     select balls, 'Bad attribute', 500, 'good', qc, '{"warp_speed":9}' from fx $$,
  'P0001', 'Unknown specification "warp_speed" for this category', 'unknown attributes are rejected'
);
select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id, attributes)
     select balls, 'Bad option', 500, 'good', qc, '{"ball_type":"Lunar"}' from fx $$,
  'P0001', 'Choose a valid option for Indoor / outdoor', 'select attributes must use a configured option'
);
select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id, attributes)
     select paddles, 'Bad range', 500, 'good', qc, '{"core_thickness":99}' from fx $$,
  'P0001', null, 'number attributes are range-checked'
);
select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id)
     select balls, 'Too cheap', 0, 'good', qc from fx $$,
  '23514', null, 'price must be at least 1 peso'
);

select throws_ok(
  $$ select public.publish_listing((select id from mine)) $$,
  'P0001', 'Add at least one photo before publishing', 'cannot publish without photos'
);
select throws_ok(
  format($$ select public.sync_listing_images((select id from mine), '[{"path":"%s/other/x.jpg"}]') $$, :seller_id),
  'P0001', 'Invalid image path', 'image paths must be inside the listing folder'
);
select lives_ok(
  format($$ select public.sync_listing_images((select id from mine),
           jsonb_build_array(jsonb_build_object('path', %L || '/' || (select id from mine) || '/a.jpg', 'width', 800, 'height', 600))) $$, :seller_id),
  'owner can attach images'
);
select throws_ok(
  $$ select public.publish_listing((select id from mine)) $$,
  'P0001', 'Quantity is required for this category', 'required specifications are enforced on publish'
);
update public.listings set attributes = '{"ball_type":"Indoor","quantity":3}' where id = (select id from mine);
select lives_ok($$ select public.publish_listing((select id from mine)) $$, 'complete listing publishes');
select is((select status::text from public.listings where id = (select id from mine)), 'active', 'published listing is active');

select throws_ok(
  $$ update public.listings set status = 'sold' where id = (select id from mine) $$,
  '42501', null, 'status cannot be written directly'
);
select lives_ok($$ select public.set_listing_status((select id from mine), 'sold') $$, 'active -> sold via RPC');
select throws_ok(
  $$ select public.set_listing_status((select id from mine), 'active') $$,
  'P0001', 'A sold listing cannot be marked active', 'sold is terminal for sellers'
);

-- ---------------------------------------------------------------------------
-- Another user
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
update public.listings set price_php = 1 where id = (select selkirk from fx);
select is((select price_php from public.listings where id = (select selkirk from fx)), 9500.00, 'non-owners cannot edit listings');
select throws_ok(
  $$ select public.set_listing_status((select selkirk from fx), 'archived') $$,
  'P0001', 'Listing not found', 'non-owners cannot change status'
);
select lives_ok($$ insert into public.favorites (listing_id) select selkirk from fx $$, 'buyer can favorite a listing');
select throws_ok(
  $$ insert into public.favorites (listing_id) select selkirk from fx $$,
  '23505', null, 'duplicate favorites are prevented'
);
select is((select count(*)::int from public.recommended_listings()), 2, 'recommendations come from favorited categories, excluding favorites');

select pg_temp.as_user(:seller_id);
select throws_ok(
  $$ insert into public.favorites (listing_id) select selkirk from fx $$,
  '42501', null, 'sellers cannot favorite their own listings'
);
select is((select count(*)::int from public.favorites), 0, 'users only see their own favorites');

-- Rate limit: seed (6) + test draft (1) = 7 today; 23 more reach the cap of 30.
select lives_ok($$
  insert into public.listings (category_id, title, price_php, condition, location_id)
  select balls, 'Bulk draft ' || g, 100, 'good', qc from fx, generate_series(1, 23) g $$,
  'up to 30 listings per day are allowed');
select throws_ok(
  $$ insert into public.listings (category_id, title, price_php, condition, location_id)
     select balls, 'One too many', 100, 'good', qc from fx $$,
  'P0001', 'You have created too many listings today. Please try again tomorrow.', 'listing creation is rate limited'
);

-- ---------------------------------------------------------------------------
-- Suspended sellers' listings disappear from public view
-- ---------------------------------------------------------------------------
select pg_temp.as_postgres();
update public.profiles set status = 'suspended' where id = :seller_id;
select pg_temp.as_anon();
select is((select count(*)::int from public.listing_cards), 0, 'listings of suspended sellers are hidden');

select * from finish();
rollback;
