begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ---------------------------------------------------------------------------
-- Helpers: impersonate anon / a specific authenticated user.
-- ---------------------------------------------------------------------------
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

-- Seeded users (supabase/seed.sql)
\set admin_id '\'00000000-0000-4000-8000-000000000001\''
\set seller_id '\'00000000-0000-4000-8000-000000000002\''
\set buyer_id '\'00000000-0000-4000-8000-000000000003\''

-- ---------------------------------------------------------------------------
-- Structure
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'RLS is enabled on every public table'
);
select ok((select count(*) from public.locations) > 1600, 'PSGC locations are loaded');
select is((select count(*)::int from public.categories), 12, 'All 12 categories exist');
select ok(
  exists (select 1 from public.category_attributes a join public.categories c on c.id = a.category_id
          where c.slug = 'paddles' and a.key = 'core_thickness'),
  'Paddles have category-specific attributes'
);

-- ---------------------------------------------------------------------------
-- Anonymous visitors
-- ---------------------------------------------------------------------------
select pg_temp.as_anon();
select ok((select count(*) from public.categories) = 12, 'anon can read categories');
select ok((select count(*) from public.locations) > 1600, 'anon can read locations');
select ok((select count(*) from public.profiles) >= 3, 'anon can read public profiles');
select throws_ok($$ select 1 from public.audit_logs $$, '42501', null, 'anon has no access to audit logs');
select throws_ok(
  $$ update public.profiles set display_name = 'Hacked' where true $$,
  '42501', null, 'anon cannot update profiles'
);
select throws_ok(
  $$ insert into public.categories (slug, name) values ('fake', 'Fake') $$,
  '42501', null, 'anon cannot create categories'
);

-- ---------------------------------------------------------------------------
-- Regular signed-in user
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:seller_id);
select ok(not public.is_admin(), 'seller is not an admin');
select ok(public.is_active_user(), 'seller is an active user');

update public.profiles set bio = 'Weekend dinker' where id = :seller_id;
select is((select bio from public.profiles where id = :seller_id), 'Weekend dinker', 'user can update own bio');

update public.profiles set bio = 'Not mine' where id = :buyer_id;
select isnt((select bio from public.profiles where id = :buyer_id), 'Not mine', 'user cannot update another profile (RLS filters it out)');

select throws_ok(
  format($$ update public.profiles set rating_avg = 5 where id = %L $$, :seller_id),
  '42501', null, 'user cannot write their own rating (column privilege)'
);
select throws_ok(
  format($$ update public.profiles set status = 'active' where id = %L $$, :seller_id),
  '42501', null, 'user cannot change their own account status'
);
select throws_ok(
  format($$ insert into public.user_roles (user_id, role) values (%L, 'admin') $$, :seller_id),
  '42501', null, 'user cannot grant themselves the admin role'
);
select is(
  (select count(*)::int from public.user_roles where user_id <> :seller_id),
  0, 'user cannot see other users'' roles'
);
select is((select count(*)::int from public.notification_preferences), 1, 'user sees only their own notification preferences');

-- Username rules
select ok(not public.is_username_available('kitchen_queen'), 'taken username is unavailable');
select ok(not public.is_username_available('Bad Name!'), 'invalid username format is unavailable');
select ok(public.is_username_available('brand_new_name'), 'free username is available');
select throws_ok(
  format($$ update public.profiles set username = 'renamed_seller' where id = %L $$, :seller_id),
  'P0001', 'Username can only be changed once every 30 days',
  'username cannot be changed again within 30 days'
);

-- ---------------------------------------------------------------------------
-- Administrator
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:admin_id);
select ok(public.is_admin(), 'admin user is recognised as admin');

select * from finish();
rollback;
