-- =============================================================================
-- Pickle Hub — Phase 4: community and safety
--   reviews (with rating aggregates), reports, block/unblock, account deletion
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Profiles: deleted accounts are anonymised (see delete_account_data), so they can
-- stay readable. The other party's chats and deals then show "Deleted user"
-- instead of breaking.
-- -----------------------------------------------------------------------------
drop policy "Profiles are public, except deleted accounts" on public.profiles;
create policy "Profiles are public"
  on public.profiles for select to anon, authenticated
  using (true);

-- Usernames may change at most once every 30 days, except when an account is
-- anonymised on deletion.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.username is distinct from old.username and new.status <> 'deleted' then
    if old.username is not null
       and old.username_changed_at is not null
       and old.username_changed_at > now() - interval '30 days' then
      raise exception 'Username can only be changed once every 30 days'
        using errcode = 'P0001';
    end if;
    new.username_changed_at := now();
  end if;
  return new;
end;
$$;

-- =============================================================================
-- Reviews
-- =============================================================================
create type public.review_status as enum ('published', 'hidden');

create table public.reviews (
  id              uuid primary key default gen_random_uuid(),
  transaction_id  uuid not null references public.transactions (id) on delete cascade,
  reviewer_id     uuid not null references public.profiles (id) on delete cascade,
  reviewee_id     uuid not null references public.profiles (id) on delete cascade,
  -- The reviewee's role in the deal, shown as "as seller" / "as buyer".
  reviewee_role   public.offer_party not null,
  -- Snapshot, so the review still makes sense if the listing is later removed.
  listing_title   text not null check (char_length(listing_title) <= 120),
  rating          smallint not null check (rating between 1 and 5),
  comment         text check (char_length(comment) <= 1000),
  status          public.review_status not null default 'published',
  hidden_reason   text check (char_length(hidden_reason) <= 500),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint reviews_one_per_party unique (transaction_id, reviewer_id),
  constraint reviews_not_self check (reviewer_id <> reviewee_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc) where status = 'published';
create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

-- Keeps profiles.rating_avg / rating_count in step with published reviews only.
create or replace function public.refresh_rating(_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles p
     set rating_avg = coalesce(r.avg, 0), rating_count = coalesce(r.n, 0)
    from (
      select round(avg(rating)::numeric, 2) as avg, count(*)::int as n
        from public.reviews
       where reviewee_id = _user_id and status = 'published'
    ) r
   where p.id = _user_id;
$$;

create or replace function public.reviews_refresh_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_rating(new.reviewee_id);
  end if;
  if tg_op in ('DELETE', 'UPDATE') and (tg_op = 'DELETE' or old.reviewee_id <> new.reviewee_id) then
    perform public.refresh_rating(old.reviewee_id);
  end if;
  return null;
end;
$$;
create trigger reviews_rating_aggregate
  after insert or update of rating, status, reviewee_id or delete on public.reviews
  for each row execute function public.reviews_refresh_rating();

-- Either party of a completed deal may review the other once, within 30 days.
create or replace function public.submit_review(_transaction_id uuid, _rating integer, _comment text default null)
returns public.reviews
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public.require_active_user();
  _t public.transactions;
  _title text;
  _reviewee uuid;
  _r public.reviews;
  _comment_clean text := nullif(btrim(coalesce(_comment, '')), '');
begin
  select * into _t from public.transactions where id = _transaction_id;
  if not found or _uid not in (_t.buyer_id, _t.seller_id) then
    raise exception 'Deal not found' using errcode = 'P0001';
  end if;
  if _t.status <> 'completed' then
    raise exception 'You can review once both of you have confirmed the deal' using errcode = 'P0001';
  end if;
  if _t.completed_at < now() - interval '30 days' then
    raise exception 'Reviews can be left up to 30 days after a deal is completed' using errcode = 'P0001';
  end if;
  if _rating is null or _rating not between 1 and 5 then
    raise exception 'Choose a rating from 1 to 5 stars' using errcode = 'P0001';
  end if;
  if char_length(_comment_clean) > 1000 then
    raise exception 'Reviews can be up to 1000 characters' using errcode = 'P0001';
  end if;

  _reviewee := case when _uid = _t.buyer_id then _t.seller_id else _t.buyer_id end;
  select title into _title from public.listings where id = _t.listing_id;

  begin
    insert into public.reviews (transaction_id, reviewer_id, reviewee_id, reviewee_role, listing_title, rating, comment)
    values (
      _transaction_id, _uid, _reviewee,
      case when _reviewee = _t.seller_id then 'seller' else 'buyer' end::public.offer_party,
      left(coalesce(_title, 'A Pickle Hub listing'), 120), _rating, _comment_clean
    )
    returning * into _r;
  exception when unique_violation then
    raise exception 'You already reviewed this deal' using errcode = 'P0001';
  end;

  perform public.notify_user(
    _reviewee, 'reviews', 'New review',
    public.display_name_of(_uid) || ' gave you ' || _rating || ' star' || case when _rating = 1 then '' else 's' end || '.',
    jsonb_build_object('href', '/user/' || _reviewee, 'review_id', _r.id)
  );
  return _r;
end;
$$;

-- =============================================================================
-- Reports (reviewed by moderators in the admin dashboard, Phase 5)
-- =============================================================================
create type public.report_reason as enum
  ('counterfeit', 'prohibited_item', 'scam', 'harassment', 'spam', 'inappropriate', 'other');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');

create table public.reports (
  id                uuid primary key default gen_random_uuid(),
  reporter_id       uuid not null references public.profiles (id) on delete cascade,
  listing_id        uuid references public.listings (id) on delete cascade,
  reported_user_id  uuid references public.profiles (id) on delete cascade,
  conversation_id   uuid references public.conversations (id) on delete cascade,
  review_id         uuid references public.reviews (id) on delete cascade,
  reason            public.report_reason not null,
  details           text check (char_length(details) <= 1000),
  status            public.report_status not null default 'open',
  resolved_by       uuid references public.profiles (id) on delete set null,
  resolution_note   text check (char_length(resolution_note) <= 1000),
  resolved_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint reports_one_target check (
    num_nonnulls(listing_id, reported_user_id, conversation_id, review_id) = 1
  )
);
-- One open report per reporter and target.
create unique index reports_one_open_per_target on public.reports (
  reporter_id,
  coalesce(listing_id, reported_user_id, conversation_id, review_id)
) where status in ('open', 'reviewing');
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);
create trigger reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- _target_type: listing | user | conversation | review. Returns the report id.
-- Suspended users can still report (safety), but must be signed in.
create or replace function public.submit_report(
  _target_type text, _target_id uuid, _reason public.report_reason, _details text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
  _details_clean text := nullif(btrim(coalesce(_details, '')), '');
  _id uuid;
begin
  if _uid is null then
    raise exception 'Please sign in to continue' using errcode = '42501';
  end if;
  if _reason is null then
    raise exception 'Choose a reason' using errcode = 'P0001';
  end if;
  if _reason = 'other' and char_length(coalesce(_details_clean, '')) < 10 then
    raise exception 'Describe the problem in at least 10 characters' using errcode = 'P0001';
  end if;
  if char_length(_details_clean) > 1000 then
    raise exception 'Details can be up to 1000 characters' using errcode = 'P0001';
  end if;
  if (select count(*) from public.reports where reporter_id = _uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You''ve sent a lot of reports today. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  case _target_type
    when 'listing' then
      if not exists (
        select 1 from public.listings
         where id = _target_id and seller_id <> _uid and status in ('active', 'reserved', 'sold')
      ) then
        raise exception 'Listing not found' using errcode = 'P0001';
      end if;
    when 'user' then
      if _target_id = _uid or not exists (select 1 from public.profiles where id = _target_id and status <> 'deleted') then
        raise exception 'User not found' using errcode = 'P0001';
      end if;
    when 'conversation' then
      if not exists (
        select 1 from public.conversations where id = _target_id and _uid in (buyer_id, seller_id)
      ) then
        raise exception 'Conversation not found' using errcode = 'P0001';
      end if;
    when 'review' then
      if not exists (
        select 1 from public.reviews where id = _target_id and status = 'published' and reviewer_id <> _uid
      ) then
        raise exception 'Review not found' using errcode = 'P0001';
      end if;
    else
      raise exception 'Unknown report type' using errcode = 'P0001';
  end case;

  begin
    insert into public.reports (reporter_id, listing_id, reported_user_id, conversation_id, review_id, reason, details)
    values (
      _uid,
      case when _target_type = 'listing' then _target_id end,
      case when _target_type = 'user' then _target_id end,
      case when _target_type = 'conversation' then _target_id end,
      case when _target_type = 'review' then _target_id end,
      _reason, _details_clean
    )
    returning id into _id;
  exception when unique_violation then
    raise exception 'You''ve already reported this' using errcode = 'P0001';
  end;
  return _id;
end;
$$;

-- =============================================================================
-- Blocking: through functions, so pending offers between the two are cancelled.
-- =============================================================================
drop policy "Users block others" on public.blocked_users;
revoke insert on public.blocked_users from authenticated;

create or replace function public.block_user(_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
  _o record;
begin
  if _uid is null then
    raise exception 'Please sign in to continue' using errcode = '42501';
  end if;
  if _user_id is null or _user_id = _uid or not exists (select 1 from public.profiles where id = _user_id) then
    raise exception 'User not found' using errcode = 'P0001';
  end if;
  if (select count(*) from public.blocked_users where blocker_id = _uid) >= 1000 then
    raise exception 'You''ve reached the limit of blocked users' using errcode = 'P0001';
  end if;

  insert into public.blocked_users (blocker_id, blocked_id) values (_uid, _user_id)
  on conflict do nothing;

  -- Open offers between the two can no longer be answered, so close them.
  for _o in
    update public.offers
       set status = 'cancelled', responded_at = now()
     where status = 'pending'
       and ((buyer_id = _uid and seller_id = _user_id) or (buyer_id = _user_id and seller_id = _uid))
    returning id, conversation_id
  loop
    perform public.append_message(_o.conversation_id, null, 'system', 'The open offer was cancelled.');
  end loop;
end;
$$;

create or replace function public.unblock_user(_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.blocked_users where blocker_id = (select auth.uid()) and blocked_id = _user_id;
$$;

-- Lets a chat explain why it's read-only without revealing more than needed.
create or replace function public.block_status(_user_id uuid)
returns table (blocked boolean, blocked_by_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_blocked_between((select auth.uid()), _user_id),
         exists (select 1 from public.blocked_users where blocker_id = (select auth.uid()) and blocked_id = _user_id);
$$;

-- =============================================================================
-- Account deletion. Called only by the delete-account Edge Function (service role)
-- after it re-checks the password. Personal data is removed and the profile is
-- anonymised; the Edge Function then deletes stored photos and locks the login.
-- Messages, reviews and completed deals stay, so the other party keeps their
-- history; they show "Deleted user".
-- Returns the storage paths the Edge Function must delete.
-- =============================================================================
create or replace function public.delete_account_data(_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  _p public.profiles;
  _avatar text;
  _images text[];
  _o record;
begin
  select * into _p from public.profiles where id = _user_id for update;
  if not found then
    raise exception 'Account not found' using errcode = 'P0001';
  end if;
  if _p.status = 'deleted' then
    return jsonb_build_object('avatar_path', null, 'listing_image_paths', '[]'::jsonb);
  end if;

  if exists (
    select 1 from public.transactions
     where _user_id in (buyer_id, seller_id) and status in ('reserved', 'arrangement_pending', 'disputed')
  ) then
    raise exception 'Finish or cancel your open deals before deleting your account. A deal with a reported problem must be resolved first.'
      using errcode = 'P0001';
  end if;

  -- Close pending offers made by or to this user.
  for _o in
    update public.offers
       set status = 'cancelled', responded_at = now()
     where status = 'pending' and _user_id in (buyer_id, seller_id)
    returning id, conversation_id, buyer_id, seller_id
  loop
    perform public.append_message(_o.conversation_id, null, 'system', 'The open offer was cancelled because an account was deleted.');
  end loop;

  _avatar := _p.avatar_path;
  select coalesce(array_agg(i.storage_path), '{}') into _images
    from public.listing_images i join public.listings l on l.id = i.listing_id
   where l.seller_id = _user_id;

  delete from public.listing_images i using public.listings l
   where l.id = i.listing_id and l.seller_id = _user_id;
  delete from public.listings where seller_id = _user_id and status = 'draft';
  update public.listings set status = 'archived'
   where seller_id = _user_id and status in ('active', 'reserved');

  delete from public.favorites where user_id = _user_id;
  delete from public.push_tokens where user_id = _user_id;
  delete from public.notifications where user_id = _user_id;
  delete from public.blocked_users where blocker_id = _user_id;
  delete from public.user_roles where user_id = _user_id;

  update public.profiles
     set status = 'deleted', username = null, display_name = 'Deleted user', bio = null,
         avatar_path = null, location_id = null, username_changed_at = null
   where id = _user_id;

  insert into public.audit_logs (actor_id, action, target_table, target_id, reason)
  values (_user_id, 'account.deleted', 'profiles', _user_id::text, 'Deleted by the account owner');

  return jsonb_build_object('avatar_path', _avatar, 'listing_image_paths', to_jsonb(_images));
end;
$$;

-- =============================================================================
-- Privileges
-- =============================================================================
grant select on public.reviews to anon, authenticated;
grant select on public.reports to authenticated;

grant execute on function
  public.submit_review(uuid, integer, text),
  public.submit_report(text, uuid, public.report_reason, text),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.block_status(uuid)
to authenticated;
-- Internal: refresh_rating, reviews_refresh_rating stay non-executable for clients.
grant execute on function public.delete_account_data(uuid) to service_role;

-- =============================================================================
-- RLS
-- =============================================================================
alter table public.reviews enable row level security;
alter table public.reports enable row level security;

create policy "Published reviews are public; authors and moderators see all"
  on public.reviews for select to anon, authenticated
  using (status = 'published' or reviewer_id = (select auth.uid()) or (select public.is_moderator()));

create policy "Reporters see their own reports; moderators see all"
  on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_moderator()));

-- =============================================================================
-- Security fix: functions were executable by PUBLIC (so by anon and authenticated)
-- unless explicitly revoked. Phase 1 revoked the default only "in schema public",
-- and Postgres can't remove a built-in default per schema, so internal helpers from
-- Phases 2–4 (notify_user, append_message, cancel_pending_offers, refresh_rating, …)
-- were callable through the API. Remove the global default and revoke PUBLIC from
-- every function; client-callable functions keep their explicit grants above and
-- in earlier migrations. supabase/tests/04_community_safety.sql pins the allowlist.
-- =============================================================================
alter default privileges for role postgres revoke execute on functions from public;
revoke execute on all functions in schema public from public;
-- Any user could ask whether two other people blocked each other; block_status()
-- covers the caller's own case.
revoke execute on function public.is_blocked_between(uuid, uuid) from authenticated;
