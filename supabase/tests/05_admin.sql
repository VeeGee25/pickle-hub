begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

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

\set admin_id '\'00000000-0000-4000-8000-000000000001\''
\set seller_id '\'00000000-0000-4000-8000-000000000002\''
\set buyer_id '\'00000000-0000-4000-8000-000000000003\''

create temp table fx as
select
  (select id from public.listings where title like 'DEV · Selkirk%') as selkirk,
  (select id from public.listings where title like 'DEV · ASICS%') as asics,
  (select id from public.listings where title like 'DEV · HEAD%') as head,
  (select id from public.categories where slug = 'paddles') as paddles;
create temp table ids (k text primary key, v uuid);
grant select on fx to authenticated, anon;
grant select, insert, update on ids to authenticated, anon;

-- Buyer offers on a listing and the seller accepts; returns the deal id.
create function pg_temp.open_deal(_listing uuid, _amount numeric) returns uuid language plpgsql as $$
declare _offer uuid;
begin
  perform pg_temp.as_user('00000000-0000-4000-8000-000000000003');
  select id into _offer from public.make_offer(_listing, _amount);
  perform pg_temp.as_user('00000000-0000-4000-8000-000000000002');
  return public.respond_to_offer(_offer, 'accept');
end;
$$;
grant execute on all functions in schema pg_temp to public;

-- ---------------------------------------------------------------------------
-- Only admins get through
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.admin_overview() $$, '42501', 'Admins only', 'regular users cannot read the overview');
select throws_ok($$ select * from public.admin_list_users() $$, '42501', 'Admins only', 'regular users cannot list users');
select throws_ok($$ select public.admin_set_user_status('00000000-0000-4000-8000-000000000003', 'suspended', 'spamming people') $$,
  '42501', 'Admins only', 'regular users cannot suspend');
select throws_ok($$ select public.admin_remove_listing((select head from fx), 'not allowed') $$,
  '42501', 'Admins only', 'regular users cannot remove listings');
select throws_ok($$ select public.admin_set_listing_featured((select head from fx), true) $$,
  '42501', 'Admins only', 'sellers cannot feature their own listing');
select throws_ok($$ select public.admin_save_brand(null, 'Fake Brand', true) $$,
  '42501', 'Admins only', 'regular users cannot edit the catalog');

select pg_temp.as_anon();
select throws_ok($$ select public.admin_overview() $$, '42501', null, 'guests cannot call admin functions at all');

select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.require_admin() $$, '42501', null, 'the internal require_admin helper is not callable');

-- ---------------------------------------------------------------------------
-- Overview and user search
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:admin_id);
select is((public.admin_overview() ->> 'users_total')::int,
  (select count(*)::int from public.profiles where status <> 'deleted'), 'overview counts real users');
select is(jsonb_array_length(public.admin_overview() -> 'signups_by_day'), 30, 'sign-ups cover the last 30 days');
select is((select count(*)::int from public.admin_list_users('buyer@picklehub')), 1, 'users can be found by email');
select is((select email from public.admin_list_users('kitchen_queen')), 'buyer@picklehub.test', 'users can be found by username');
select is((public.admin_user_detail(:seller_id) ->> 'email'), 'seller@picklehub.test', 'user detail includes the email');

-- ---------------------------------------------------------------------------
-- Suspend and restore
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids select 'pending_offer', id from public.make_offer((select head from fx), 1500);

select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.admin_set_user_status('00000000-0000-4000-8000-000000000002', 'suspended', 'x') $$,
  'P0001', 'Reason must be at least 5 characters', 'suspending needs a reason');
select throws_ok($$ select public.admin_set_user_status('00000000-0000-4000-8000-000000000001', 'suspended', 'testing myself') $$,
  'P0001', 'You can''t change your own account status', 'admins cannot suspend themselves');
select lives_ok($$ select public.admin_set_user_status('00000000-0000-4000-8000-000000000002', 'suspended', 'Selling fakes repeatedly') $$,
  'admins can suspend a user');

select pg_temp.as_postgres();
select is((select status::text from public.profiles where id = :seller_id), 'suspended', 'the account is suspended');
select is((select status::text from public.offers where id = (select v from ids where k = 'pending_offer')), 'cancelled',
  'pending offers involving the suspended user are cancelled');
select is((select count(*)::int from public.notifications where user_id = :seller_id and title = 'Account suspended'), 1,
  'the suspended user is told why');
select is((select count(*)::int from public.audit_logs where action = 'user.suspended' and target_id = :seller_id::text
            and actor_id = :admin_id and reason = 'Selling fakes repeatedly'), 1, 'the suspension is audit-logged');

select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.publish_listing((select head from fx)) $$, 'P0001', null, 'a suspended user cannot act');

select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.admin_set_user_status('00000000-0000-4000-8000-000000000002', 'suspended', 'again please') $$,
  'P0001', 'This account is already suspended', 'suspending twice is refused');
select lives_ok($$ select public.admin_set_user_status('00000000-0000-4000-8000-000000000002', 'active', 'Appeal accepted') $$,
  'admins can restore a user');
select is((select status::text from public.profiles where id = :seller_id), 'active', 'the account is active again');

-- ---------------------------------------------------------------------------
-- Listings: feature, remove, restore
-- ---------------------------------------------------------------------------
select lives_ok($$ select public.admin_set_listing_featured((select head from fx), true) $$, 'admins can feature an active listing');
select is((select is_featured from public.listings where id = (select head from fx)), true, 'the listing is featured');

select lives_ok($$ select public.admin_remove_listing((select head from fx), 'Counterfeit item') $$, 'admins can remove a listing');
select results_eq($$ select status::text, removed_reason, is_featured from public.listings where id = (select head from fx) $$,
  $$ values ('removed', 'Counterfeit item', false) $$, 'a removed listing keeps the reason and loses its feature');
select throws_ok($$ select public.admin_set_listing_featured((select head from fx), true) $$,
  'P0001', 'Only active listings can be featured', 'removed listings cannot be featured');

select pg_temp.as_anon();
select is((select count(*)::int from public.listings where id = (select head from fx)), 0, 'guests no longer see a removed listing');

select pg_temp.as_user(:admin_id);
select is(public.admin_restore_listing((select head from fx), 'Seller showed a receipt')::text, 'active',
  'restoring puts the listing back in its earlier state');
select is((select removed_reason from public.listings where id = (select head from fx)), null, 'the removal reason is cleared');
select throws_ok($$ select public.admin_restore_listing((select head from fx), 'again') $$,
  'P0001', 'Only removed listings can be restored', 'only removed listings can be restored');

-- A listing with an open deal must have the deal resolved first.
insert into ids values ('deal_cancel', pg_temp.open_deal((select selkirk from fx), 9000));
select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.admin_remove_listing((select selkirk from fx), 'Counterfeit item') $$,
  'P0001', 'This listing has an open deal. Resolve or cancel the deal first.', 'listings with open deals cannot be removed');

-- ---------------------------------------------------------------------------
-- Deals and disputes
-- ---------------------------------------------------------------------------
select lives_ok($$ select public.admin_resolve_transaction((select v from ids where k = 'deal_cancel'), 'cancelled', 'Buyer stopped replying') $$,
  'admins can cancel an open deal');
select pg_temp.as_postgres();
select results_eq($$ select t.status::text, t.cancelled_by, l.status::text from public.transactions t join public.listings l on l.id = t.listing_id
                     where t.id = (select v from ids where k = 'deal_cancel') $$,
  $$ values ('cancelled', null::uuid, 'active') $$, 'a cancelled deal puts the listing back on sale');

insert into ids values ('deal_dispute', pg_temp.open_deal((select asics from fx), 3000));
select pg_temp.as_user(:buyer_id);
select public.dispute_transaction((select v from ids where k = 'deal_dispute'), 'Seller sent the wrong size');
select pg_temp.as_user(:admin_id);
select is((public.admin_overview() ->> 'disputes_open')::int, 1, 'the overview counts the open dispute');
select throws_ok($$ select public.admin_resolve_transaction((select v from ids where k = 'deal_dispute'), 'disputed', 'still looking') $$,
  'P0001', 'A deal can only be closed as completed or cancelled', 'a deal can only be closed as completed or cancelled');
select lives_ok($$ select public.admin_resolve_transaction((select v from ids where k = 'deal_dispute'), 'completed', 'Seller sent the right size after all') $$,
  'admins can resolve a dispute as completed');
select pg_temp.as_postgres();
select results_eq($$ select t.status::text, l.status::text, t.buyer_confirmed_at is not null and t.seller_confirmed_at is not null
                     from public.transactions t join public.listings l on l.id = t.listing_id
                     where t.id = (select v from ids where k = 'deal_dispute') $$,
  $$ values ('completed', 'sold', true) $$, 'a dispute resolved as completed marks the listing sold');
select is((select count(*)::int from public.notifications
            where title = 'Deal completed' and data ->> 'transaction_id' = (select v from ids where k = 'deal_dispute')::text), 2,
  'both parties are notified');
select is((select count(*)::int from public.audit_logs where action = 'dispute.resolved'), 1, 'the resolution is audit-logged');
select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.admin_resolve_transaction((select v from ids where k = 'deal_dispute'), 'cancelled', 'changed my mind') $$,
  'P0001', 'This deal is already completed', 'closed deals cannot be resolved again');

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids select 'review', (public.submit_review((select v from ids where k = 'deal_dispute'), 1, 'Terrible')).id;
select pg_temp.as_user(:admin_id);
select lives_ok($$ select public.admin_set_review_status((select v from ids where k = 'review'), 'hidden', 'Abusive language') $$,
  'admins can hide a review');
select pg_temp.as_anon();
select is((select rating_count from public.profiles where id = :seller_id), 0, 'hidden reviews no longer count towards the rating');
select pg_temp.as_user(:admin_id);
select lives_ok($$ select public.admin_set_review_status((select v from ids where k = 'review'), 'published', 'Reviewed again') $$,
  'admins can republish a review');
select pg_temp.as_anon();
select is((select rating_count from public.profiles where id = :seller_id), 1, 'a republished review counts again');

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids select 'report', public.submit_report('conversation',
  (select conversation_id from public.transactions where id = (select v from ids where k = 'deal_dispute')), 'harassment');
select pg_temp.as_user(:admin_id);
select ok((select count(*) from public.admin_reported_conversation((select v from ids where k = 'report'))) > 0,
  'admins can read a reported conversation');
select throws_ok($$ select public.admin_update_report((select v from ids where k = 'report'), 'resolved', '') $$,
  'P0001', 'Note must be at least 3 characters', 'resolving needs a note');
select lives_ok($$ select public.admin_update_report((select v from ids where k = 'report'), 'resolved', 'Warned the seller') $$,
  'admins can resolve a report');
select pg_temp.as_postgres();
select results_eq($$ select status::text, resolved_by, resolution_note from public.reports where id = (select v from ids where k = 'report') $$,
  $$ values ('resolved', '00000000-0000-4000-8000-000000000001'::uuid, 'Warned the seller') $$, 'the resolution is recorded');

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.admin_save_brand(null, 'Selkirk', true) $$,
  'P0001', 'The brand "Selkirk" already exists', 'duplicate brands are refused');
select throws_ok($$ select public.admin_save_category_attribute(null, (select paddles from fx), 'core', 'Core', 'select', '[]'::jsonb,
                     null, null, null, false, true, 99) $$,
  'P0001', 'A choice list needs at least one option', 'choice attributes need options');

select * from finish();
rollback;
