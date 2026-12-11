begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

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

\set seller_id '\'00000000-0000-4000-8000-000000000002\''
\set buyer_id '\'00000000-0000-4000-8000-000000000003\''

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres): files in each bucket, some referenced, some orphaned
-- ---------------------------------------------------------------------------
create temp table fx as
select (select id from public.listings where seller_id = :seller_id and status = 'active' order by created_at limit 1) as listing,
       :seller_id::text as seller;
grant select on fx to anon, authenticated;

insert into public.listing_images (listing_id, storage_path, position)
select listing, :seller_id || '/' || listing || '/kept.jpg', 9 from fx;

insert into storage.objects (bucket_id, name, owner_id, created_at)
select 'listing-images', :seller_id || '/' || listing || '/kept.jpg', :seller_id, now() - interval '3 days' from fx
union all
select 'listing-images', :seller_id || '/' || listing || '/orphan-old.jpg', :seller_id, now() - interval '3 days' from fx
union all
select 'listing-images', :seller_id || '/' || listing || '/orphan-new.jpg', :seller_id, now() - interval '1 hour' from fx
union all
select 'listing-images', :seller_id || '/' || listing || '/thumbs/kept.jpg', :seller_id, now() - interval '3 days' from fx
union all
select 'listing-images', :seller_id || '/' || listing || '/thumbs/orphan-old.jpg', :seller_id, now() - interval '3 days' from fx
union all
select 'avatars', :buyer_id || '/old-avatar.jpg', :buyer_id, now() - interval '3 days'
union all
select 'message-images', 'some-conversation/' || :buyer_id || '/unsent.jpg', :buyer_id, now() - interval '3 days';

-- ---------------------------------------------------------------------------
-- pg_net and the cleanup job
-- ---------------------------------------------------------------------------
select is(
  (select n.nspname::text from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_net'),
  'extensions', 'pg_net lives in the extensions schema'
);
select ok(exists (select 1 from cron.job where jobname = 'cleanup-orphaned-storage'), 'the daily storage cleanup job is scheduled');

-- ---------------------------------------------------------------------------
-- Orphan detection
-- ---------------------------------------------------------------------------
select set_eq(
  $$ select f from public.orphaned_storage_files('listing-images') f where f not like '%/thumbs/%' and (f like '%/kept.jpg' or f like '%/orphan-%') $$,
  $$ select seller || '/' || listing || '/orphan-old.jpg' from fx $$,
  'only old, unreferenced listing photos are orphans (referenced and recent files are kept)'
);
select set_eq(
  $$ select f from public.orphaned_storage_files('listing-images') f where f like '%/thumbs/%' $$,
  $$ select seller || '/' || listing || '/thumbs/orphan-old.jpg' from fx $$,
  'a thumbnail is kept while its photo is in use, and removed with it'
);
select ok(
  (:buyer_id || '/old-avatar.jpg') in (select * from public.orphaned_storage_files('avatars')),
  'an avatar no profile points at is an orphan'
);
select ok(
  ('some-conversation/' || :buyer_id || '/unsent.jpg') in (select * from public.orphaned_storage_files('message-images')),
  'a chat photo no message points at is an orphan'
);
select is((select count(*)::int from public.orphaned_storage_files('unknown-bucket')), 0, 'unknown buckets return nothing');

-- ---------------------------------------------------------------------------
-- Guests can't list storage
-- ---------------------------------------------------------------------------
select pg_temp.as_anon();
select is((select count(*)::int from storage.objects where bucket_id = 'listing-images'), 0, 'guests cannot list listing photos');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0, 'guests cannot list avatars');
select throws_ok($$ select public.orphaned_storage_files('avatars') $$, '42501', null, 'guests cannot call orphaned_storage_files');

-- ---------------------------------------------------------------------------
-- Signed-in users see only their own folder
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'listing-images' and name like :seller_id || '/%'),
  0, 'users cannot list another seller''s photos'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'avatars' and name like :buyer_id || '/%'),
  1, 'users can see their own avatar files (needed to delete them)'
);
select throws_ok($$ select public.orphaned_storage_files('avatars') $$, '42501', null, 'users cannot call orphaned_storage_files');
select throws_ok($$ select public.dispatch_storage_cleanup() $$, '42501', null, 'users cannot trigger the cleanup');

select pg_temp.as_user(:seller_id);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'listing-images' and name like :seller_id || '/%'),
  5, 'sellers can see their own listing photo files'
);

-- ---------------------------------------------------------------------------
-- Suspended sellers can't change listing photos
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.sync_listing_images(listing,
       (select jsonb_agg(jsonb_build_object('path', storage_path) order by position)
          from public.listing_images where listing_id = fx.listing)) from fx $$,
  'an active seller can sync listing photos'
);

select pg_temp.as_postgres();
update public.profiles set status = 'suspended' where id = :seller_id;
select pg_temp.as_user(:seller_id);
select throws_ok(
  $$ select public.sync_listing_images(listing,
       (select jsonb_agg(jsonb_build_object('path', storage_path) order by position)
          from public.listing_images where listing_id = fx.listing)) from fx $$,
  'P0001', 'Your account is suspended, so you can''t do this right now.',
  'a suspended seller cannot change listing photos'
);

select * from finish();
rollback;
