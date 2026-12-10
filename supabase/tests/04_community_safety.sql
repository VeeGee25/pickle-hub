begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

create function pg_temp.as_user(_id uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', _id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_anon() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.as_service() returns void language sql as $$
  select set_config('role', 'service_role', true), set_config('request.jwt.claims', '{"role":"service_role"}', true);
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
  (select id from public.listings where title like 'DEV · HEAD%') as head;
create temp table ids (k text primary key, v uuid);
grant select on fx to authenticated, anon, service_role;
grant select, insert, update on ids to authenticated, anon, service_role;

-- Completes a deal on a listing: buyer offers, seller accepts, both confirm.
create function pg_temp.complete_deal(_listing uuid, _amount numeric, _key text) returns void language plpgsql as $$
declare _offer uuid; _tx uuid;
begin
  perform pg_temp.as_user('00000000-0000-4000-8000-000000000003');
  select id into _offer from public.make_offer(_listing, _amount);
  perform pg_temp.as_user('00000000-0000-4000-8000-000000000002');
  _tx := public.respond_to_offer(_offer, 'accept');
  insert into ids values (_key, _tx);
  perform public.confirm_transaction(_tx);
  perform pg_temp.as_user('00000000-0000-4000-8000-000000000003');
  perform public.confirm_transaction(_tx);
end;
$$;
-- Functions get no default EXECUTE (see the Phase 4 migration), so grant the test helpers.
grant execute on all functions in schema pg_temp to public;

-- ---------------------------------------------------------------------------
-- Function privileges: only these are callable through the API.
-- ---------------------------------------------------------------------------
create function pg_temp.callable_by(_role text) returns text[] language sql as $$
  select coalesce(array_agg(p.proname::text order by p.proname), '{}')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
     and has_function_privilege(_role, p.oid, 'execute');
$$;
select is(pg_temp.callable_by('anon'),
  array['escape_like', 'is_active_user', 'is_admin', 'is_moderator', 'search_listings', 'search_suggestions'],
  'guests can call only the public browsing functions');
select is(pg_temp.callable_by('authenticated'), array[
  -- Admin RPCs (Phase 5) check is_admin() themselves; see 05_admin.sql.
  'admin_delete_category_attribute', 'admin_list_users', 'admin_overview', 'admin_remove_listing',
  'admin_reported_conversation', 'admin_resolve_transaction', 'admin_restore_listing', 'admin_save_brand',
  'admin_save_category', 'admin_save_category_attribute', 'admin_set_listing_featured', 'admin_set_review_status',
  'admin_set_user_status', 'admin_update_report', 'admin_user_detail',
  'block_status', 'block_user', 'can_access_message_image', 'cancel_transaction', 'confirm_transaction',
  'dispute_transaction', 'escape_like', 'format_php', 'get_or_create_conversation', 'is_active_user', 'is_admin',
  'is_conversation_participant', 'is_moderator', 'is_username_available', 'list_my_conversations', 'make_offer',
  'mark_conversation_read', 'mark_notifications_read', 'my_unread_counts', 'publish_listing', 'recommended_listings',
  'register_push_token', 'respond_to_offer', 'search_listings', 'search_suggestions', 'send_message',
  'set_listing_status', 'submit_report', 'submit_review', 'sync_listing_images', 'unblock_user',
  'unregister_push_token', 'update_transaction_arrangement'
], 'signed-in users can call only the app RPCs (no internal helpers)');

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids select 'open_offer', id from public.make_offer((select selkirk from fx), 9000);
select pg_temp.as_user(:seller_id);
insert into ids values ('open_tx', public.respond_to_offer((select v from ids where k = 'open_offer'), 'accept'));
select pg_temp.as_user(:buyer_id);
select throws_ok($$ select public.submit_review((select v from ids where k = 'open_tx'), 5) $$,
  'P0001', 'You can review once both of you have confirmed the deal', 'deals must be completed before reviewing');
select pg_temp.as_user(:seller_id);
select public.cancel_transaction((select v from ids where k = 'open_tx'), 'Changed my mind');

select pg_temp.as_postgres();
select pg_temp.complete_deal((select head from fx), 2000, 'tx1');

select pg_temp.as_user(:buyer_id);
select lives_ok($$ select public.submit_review((select v from ids where k = 'tx1'), 5, '  Great paddle, smooth meetup!  ') $$,
  'the buyer can review the seller after a completed deal');
select is((select rating_avg from public.profiles where id = :seller_id), 5.00::numeric(3,2), 'seller rating average updates');
select is((select rating_count from public.profiles where id = :seller_id), 1, 'seller rating count updates');
select is((select comment from public.reviews where reviewer_id = :buyer_id), 'Great paddle, smooth meetup!', 'comments are trimmed');
select is((select reviewee_role::text from public.reviews where reviewer_id = :buyer_id), 'seller', 'the review records the reviewee as seller');
select throws_ok($$ select public.submit_review((select v from ids where k = 'tx1'), 4) $$,
  'P0001', 'You already reviewed this deal', 'one review per party per deal');
select throws_ok($$ insert into public.reviews (transaction_id, reviewer_id, reviewee_id, reviewee_role, listing_title, rating)
  values ((select v from ids where k = 'tx1'), auth.uid(), '00000000-0000-4000-8000-000000000002', 'seller', 'x', 5) $$,
  '42501', null, 'reviews cannot be inserted directly');

select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.submit_review((select v from ids where k = 'tx1'), 6) $$,
  'P0001', 'Choose a rating from 1 to 5 stars', 'ratings must be 1 to 5');
select lives_ok($$ select public.submit_review((select v from ids where k = 'tx1'), 3) $$, 'the seller can review the buyer');
select is((select reviewee_role::text from public.reviews where reviewer_id = :seller_id), 'buyer', 'the review records the reviewee as buyer');
select is((select count(*)::int from public.notifications where user_id = :seller_id and category = 'reviews'), 1,
  'the reviewee is notified');

select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.submit_review((select v from ids where k = 'tx1'), 5) $$,
  'P0001', 'Deal not found', 'outsiders cannot review a deal');

select pg_temp.as_anon();
select is((select count(*)::int from public.reviews where transaction_id = (select v from ids where k = 'tx1')), 2,
  'published reviews are public');

-- Hiding a review (moderation) removes it from the public and from the average.
select pg_temp.as_postgres();
update public.reviews set status = 'hidden', hidden_reason = 'Test' where reviewer_id = :buyer_id;
select is((select rating_count from public.profiles where id = :seller_id), 0, 'hidden reviews leave the rating aggregate');
select pg_temp.as_anon();
select is((select count(*)::int from public.reviews where reviewer_id = '00000000-0000-4000-8000-000000000003'), 0,
  'hidden reviews are not public');
select pg_temp.as_user(:buyer_id);
select is((select count(*)::int from public.reviews where reviewer_id = auth.uid()), 1, 'authors still see their hidden review');

-- The 30-day window.
select pg_temp.as_postgres();
select pg_temp.complete_deal((select asics from fx), 3000, 'tx2');
select pg_temp.as_postgres();
update public.transactions set completed_at = now() - interval '31 days' where id = (select v from ids where k = 'tx2');
select pg_temp.as_user(:buyer_id);
select throws_ok($$ select public.submit_review((select v from ids where k = 'tx2'), 4) $$,
  'P0001', 'Reviews can be left up to 30 days after a deal is completed', 'reviews close 30 days after completion');

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
select isnt(public.submit_report('listing', (select selkirk from fx), 'counterfeit', 'Logo looks off'), null,
  'users can report a listing');
select throws_ok($$ select public.submit_report('listing', (select selkirk from fx), 'scam') $$,
  'P0001', 'You''ve already reported this', 'one open report per target');
select throws_ok($$ select public.submit_report('user', auth.uid(), 'spam') $$,
  'P0001', 'User not found', 'users cannot report themselves');
select throws_ok($$ select public.submit_report('user', '00000000-0000-4000-8000-000000000002', 'other', 'short') $$,
  'P0001', 'Describe the problem in at least 10 characters', '"other" needs details');
select lives_ok($$ select public.submit_report('user', '00000000-0000-4000-8000-000000000002', 'harassment') $$,
  'users can report another user');
select lives_ok($$ select public.submit_report('review', (select id from public.reviews where reviewer_id = '00000000-0000-4000-8000-000000000002'), 'inappropriate') $$,
  'users can report a review about them');
select throws_ok($$ insert into public.reports (reporter_id, listing_id, reason) values (auth.uid(), (select head from fx), 'spam') $$,
  '42501', null, 'reports cannot be inserted directly');
select is((select count(*)::int from public.reports), 3, 'reporters see their own reports');

select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.submit_report('listing', (select selkirk from fx), 'spam') $$,
  'P0001', 'Listing not found', 'sellers cannot report their own listing');
select is((select count(*)::int from public.reports), 0, 'users cannot see reports made by others');

select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.submit_report('conversation', (select conversation_id from public.transactions where id = (select v from ids where k = 'tx1')), 'spam') $$,
  'P0001', 'Conversation not found', 'only participants can report a conversation');

select pg_temp.as_anon();
select throws_ok($$ select public.submit_report('listing', (select selkirk from fx), 'spam') $$,
  '42501', null, 'guests cannot report');

select pg_temp.as_postgres();
insert into public.reports (reporter_id, listing_id, reason, status)
select :admin_id, (select selkirk from fx), 'spam', 'dismissed' from generate_series(1, 10);
select pg_temp.as_user(:admin_id);
select throws_ok($$ select public.submit_report('listing', (select head from fx), 'spam') $$,
  'P0001', 'You''ve sent a lot of reports today. Please try again tomorrow.', 'reports are rate-limited');

-- ---------------------------------------------------------------------------
-- Blocking
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into ids select 'offer_before_block', id from public.make_offer((select selkirk from fx), 8000);
select throws_ok($$ insert into public.blocked_users (blocked_id) values ('00000000-0000-4000-8000-000000000002') $$,
  '42501', null, 'blocks go through block_user');
select throws_ok($$ select public.block_user(auth.uid()) $$, 'P0001', 'User not found', 'users cannot block themselves');

select pg_temp.as_user(:seller_id);
select lives_ok($$ select public.block_user('00000000-0000-4000-8000-000000000003') $$, 'users can block another user');
select is((select status::text from public.offers where id = (select v from ids where k = 'offer_before_block')), 'cancelled',
  'blocking cancels pending offers between the two');
select results_eq($$ select blocked, blocked_by_me from public.block_status('00000000-0000-4000-8000-000000000003') $$,
  $$ values (true, true) $$, 'the blocker sees they blocked the user');

select pg_temp.as_user(:buyer_id);
select results_eq($$ select blocked, blocked_by_me from public.block_status('00000000-0000-4000-8000-000000000002') $$,
  $$ values (true, false) $$, 'the blocked user sees the chat is blocked, not by them');
select throws_ok($$ select public.make_offer((select selkirk from fx), 8000) $$,
  'P0001', 'You can''t make offers to this user', 'blocked users cannot make offers');

select pg_temp.as_user(:seller_id);
select public.unblock_user(:buyer_id);
select results_eq($$ select blocked from public.block_status('00000000-0000-4000-8000-000000000003') $$,
  $$ values (false) $$, 'unblocking lifts the block');

-- ---------------------------------------------------------------------------
-- Suspended accounts
-- ---------------------------------------------------------------------------
select pg_temp.as_postgres();
update public.profiles set status = 'suspended' where id = :seller_id;
select pg_temp.as_user(:seller_id);
select throws_ok($$ select public.submit_review((select v from ids where k = 'tx2'), 4) $$,
  'P0001', 'Your account is suspended, so you can''t do this right now.', 'suspended users cannot review');
select lives_ok($$ select public.submit_report('user', '00000000-0000-4000-8000-000000000003', 'harassment') $$,
  'suspended users can still report');
select pg_temp.as_postgres();
update public.profiles set status = 'active' where id = :seller_id;

-- ---------------------------------------------------------------------------
-- Account deletion
-- ---------------------------------------------------------------------------
select pg_temp.as_user(:buyer_id);
insert into public.favorites (listing_id) values ((select selkirk from fx));
select throws_ok($$ select public.delete_account_data(auth.uid()) $$, '42501', null, 'users cannot call delete_account_data directly');

select pg_temp.as_user(:buyer_id);
insert into ids select 'open_offer2', id from public.make_offer((select selkirk from fx), 9000);
select pg_temp.as_user(:seller_id);
insert into ids values ('open_tx2', public.respond_to_offer((select v from ids where k = 'open_offer2'), 'accept'));

select pg_temp.as_service();
select throws_ok($$ select public.delete_account_data('00000000-0000-4000-8000-000000000003') $$,
  'P0001', 'Finish or cancel your open deals before deleting your account. A deal with a reported problem must be resolved first.',
  'accounts with open deals cannot be deleted');

select pg_temp.as_user(:seller_id);
select public.cancel_transaction((select v from ids where k = 'open_tx2'), 'Buyer is leaving');

select pg_temp.as_service();
select ok(public.delete_account_data(:buyer_id) ? 'listing_image_paths', 'deletion returns the storage paths to remove');

select pg_temp.as_anon();
select results_eq(
  $$ select status::text, display_name, username::text, bio from public.profiles where id = '00000000-0000-4000-8000-000000000003' $$,
  $$ values ('deleted', 'Deleted user', null::text, null::text) $$,
  'the profile is anonymised but still readable');

select pg_temp.as_postgres();
select is((select count(*)::int from public.favorites where user_id = :buyer_id), 0, 'favorites are deleted');
select is((select count(*)::int from public.reviews where reviewer_id = :buyer_id), 1, 'reviews they wrote stay');
select is((select count(*)::int from public.audit_logs where action = 'account.deleted' and target_id = :buyer_id::text), 1,
  'the deletion is audit-logged');

select pg_temp.as_user(:buyer_id);
select throws_ok($$ select public.send_message((select conversation_id from public.transactions where id = (select v from ids where k = 'tx1')), 'still here?') $$,
  'P0001', 'Your account is suspended, so you can''t do this right now.', 'a deleted account cannot act');

select * from finish();
rollback;
