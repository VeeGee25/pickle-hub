-- =============================================================================
-- Pickle Hub — Phase 5: admin dashboard
--
-- Every admin write goes through one of the admin_* functions below. Each checks
-- is_admin() itself, makes the change and writes an audit_logs entry, so the
-- dashboard only needs the public key plus the admin's own session: RLS still
-- applies and no service-role key is involved.
--
-- Reads that RLS already allows for admins (listings, transactions, reviews,
-- reports, audit_logs, categories) are done directly from the dashboard; the
-- functions here cover what RLS can't express (auth.users emails, aggregates)
-- and every state change.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Internal helper: raises unless the caller is an admin. Returns the caller id.
-- -----------------------------------------------------------------------------
create or replace function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
begin
  if _uid is null or not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
  return _uid;
end;
$$;

-- Trims a reason/note and enforces a minimum length.
create or replace function public.admin_require_text(_value text, _min integer, _what text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(_value, ''))) < _min then
    raise exception '% must be at least % characters', _what, _min using errcode = 'P0001';
  end if;
  return left(btrim(_value), 500);
end;
$$;

-- =============================================================================
-- Overview
-- =============================================================================
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _result jsonb;
begin
  perform public.require_admin();

  select jsonb_build_object(
    'users_total',        (select count(*) from public.profiles where status <> 'deleted'),
    'users_new_7d',       (select count(*) from public.profiles where status <> 'deleted' and created_at > now() - interval '7 days'),
    'users_suspended',    (select count(*) from public.profiles where status = 'suspended'),
    'listings_active',    (select count(*) from public.listings where status = 'active'),
    'listings_featured',  (select count(*) from public.listings where status = 'active' and is_featured),
    'listings_new_7d',    (select count(*) from public.listings where published_at > now() - interval '7 days'),
    'reports_open',       (select count(*) from public.reports where status in ('open', 'reviewing')),
    'disputes_open',      (select count(*) from public.transactions where status = 'disputed'),
    'deals_open',         (select count(*) from public.transactions where status in ('reserved', 'arrangement_pending')),
    'deals_completed',    (select count(*) from public.transactions where status = 'completed'),
    'deals_completed_30d',(select count(*) from public.transactions where status = 'completed' and completed_at > now() - interval '30 days'),
    'completed_value_php',(select coalesce(sum(agreed_price_php), 0) from public.transactions where status = 'completed'),
    'signups_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'count', d.n) order by d.day), '[]'::jsonb)
        from (
          select g.day::date as day,
                 (select count(*) from public.profiles p
                   where p.created_at >= g.day and p.created_at < g.day + interval '1 day') as n
            from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') as g(day)
        ) d
    ),
    'top_categories', (
      select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'count', c.n) order by c.n desc, c.name), '[]'::jsonb)
        from (
          select cat.name, count(l.id) as n
            from public.categories cat
            left join public.listings l on l.category_id = cat.id and l.status = 'active'
           group by cat.id, cat.name
           order by n desc, cat.name
           limit 8
        ) c
    )
  ) into _result;

  return _result;
end;
$$;

-- =============================================================================
-- Users
-- =============================================================================

-- Search users by username, display name or email. Emails live in auth.users,
-- which clients can't read, so this is the only way the dashboard sees them.
create or replace function public.admin_list_users(
  _query text default null,
  _status public.account_status default null,
  _limit integer default 25,
  _offset integer default 0
)
returns table (
  id uuid,
  username text,
  display_name text,
  email text,
  status public.account_status,
  is_admin boolean,
  rating_avg numeric,
  rating_count integer,
  listings_count bigint,
  open_reports bigint,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _q text := nullif(btrim(coalesce(_query, '')), '');
  _pattern text := '%' || public.escape_like(coalesce(_q, '')) || '%';
begin
  perform public.require_admin();

  return query
  select p.id, p.username::text, p.display_name, u.email::text, p.status,
         exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'),
         p.rating_avg, p.rating_count,
         (select count(*) from public.listings l where l.seller_id = p.id and l.status <> 'draft'),
         (select count(*) from public.reports r
           where r.status in ('open', 'reviewing')
             and (r.reported_user_id = p.id
                  or r.listing_id in (select l.id from public.listings l where l.seller_id = p.id))),
         p.created_at, u.last_sign_in_at,
         count(*) over ()
    from public.profiles p
    join auth.users u on u.id = p.id
   where (_status is null or p.status = _status)
     and (_q is null
          or p.username::text ilike _pattern
          or p.display_name ilike _pattern
          or u.email ilike _pattern
          or p.id::text = _q)
   order by p.created_at desc
   limit least(greatest(coalesce(_limit, 25), 1), 100)
  offset greatest(coalesce(_offset, 0), 0);
end;
$$;

create or replace function public.admin_user_detail(_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _result jsonb;
begin
  perform public.require_admin();

  select jsonb_build_object(
    'id', p.id,
    'username', p.username,
    'display_name', p.display_name,
    'bio', p.bio,
    'avatar_path', p.avatar_path,
    'status', p.status,
    'rating_avg', p.rating_avg,
    'rating_count', p.rating_count,
    'location', (select loc.name || coalesce(', ' || loc.province, '') from public.locations loc where loc.id = p.location_id),
    'created_at', p.created_at,
    'email', u.email,
    'email_confirmed_at', u.email_confirmed_at,
    'last_sign_in_at', u.last_sign_in_at,
    'providers', coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb),
    'is_admin', exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'),
    'listings_by_status', (
      select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
        from (select l.status, count(*) as n from public.listings l where l.seller_id = p.id group by l.status) s
    ),
    'deals_completed', (select count(*) from public.transactions t
                         where p.id in (t.buyer_id, t.seller_id) and t.status = 'completed'),
    'deals_open', (select count(*) from public.transactions t
                    where p.id in (t.buyer_id, t.seller_id) and t.status in ('reserved', 'arrangement_pending', 'disputed')),
    'reports_against', (select count(*) from public.reports r where r.reported_user_id = p.id),
    'reports_filed', (select count(*) from public.reports r where r.reporter_id = p.id)
  ) into _result
    from public.profiles p
    join auth.users u on u.id = p.id
   where p.id = _user_id;

  if _result is null then
    raise exception 'User not found' using errcode = 'P0001';
  end if;
  return _result;
end;
$$;

-- Suspend or restore an account. Suspended users keep signing in but can't sell,
-- chat or make offers (Phase 4 enforcement); their public listings are hidden by RLS.
create or replace function public.admin_set_user_status(_user_id uuid, _status public.account_status, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _admin uuid := public.require_admin();
  _p public.profiles;
  _why text := public.admin_require_text(_reason, 5, 'Reason');
  _o record;
begin
  if _status not in ('active', 'suspended') then
    raise exception 'Accounts can only be suspended or restored here' using errcode = 'P0001';
  end if;

  select * into _p from public.profiles where id = _user_id for update;
  if not found then
    raise exception 'User not found' using errcode = 'P0001';
  end if;
  if _p.status = 'deleted' then
    raise exception 'This account was deleted' using errcode = 'P0001';
  end if;
  if _user_id = _admin then
    raise exception 'You can''t change your own account status' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.user_roles where user_id = _user_id and role = 'admin') then
    raise exception 'Admin accounts can''t be suspended' using errcode = 'P0001';
  end if;
  if _p.status = _status then
    raise exception 'This account is already %', _status using errcode = 'P0001';
  end if;

  update public.profiles set status = _status where id = _user_id;

  if _status = 'suspended' then
    -- Close pending offers made by or to this user.
    for _o in
      update public.offers
         set status = 'cancelled', responded_at = now()
       where status = 'pending' and _user_id in (buyer_id, seller_id)
      returning id, conversation_id, buyer_id, seller_id
    loop
      perform public.append_message(_o.conversation_id, null, 'system', 'The open offer was cancelled because an account was suspended.');
      perform public.notify_user(
        case when _o.buyer_id = _user_id then _o.seller_id else _o.buyer_id end,
        'offers', 'Offer cancelled', 'An offer was cancelled because the other account was suspended.',
        jsonb_build_object('href', '/chat/' || _o.conversation_id, 'offer_id', _o.id));
    end loop;

    perform public.notify_user(_user_id, 'system', 'Account suspended',
      'Your account was suspended by Pickle Hub. Reason: ' || left(_why, 200), '{}'::jsonb);
  else
    perform public.notify_user(_user_id, 'system', 'Account restored',
      'Your account was restored. You can sell, chat and make offers again.', '{}'::jsonb);
  end if;

  perform public.write_audit_log(
    case when _status = 'suspended' then 'user.suspended' else 'user.restored' end,
    'profiles', _user_id::text,
    jsonb_build_object('status', _p.status), jsonb_build_object('status', _status), _why);
end;
$$;

-- =============================================================================
-- Listings
-- =============================================================================
create or replace function public.admin_remove_listing(_listing_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _l public.listings;
  _why text;
begin
  perform public.require_admin();
  _why := public.admin_require_text(_reason, 5, 'Reason');

  select * into _l from public.listings where id = _listing_id for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0001';
  end if;
  if _l.status not in ('active', 'reserved', 'sold', 'archived') then
    raise exception 'A % listing can''t be removed', _l.status using errcode = 'P0001';
  end if;
  if exists (select 1 from public.transactions
              where listing_id = _listing_id and status in ('reserved', 'arrangement_pending', 'disputed')) then
    raise exception 'This listing has an open deal. Resolve or cancel the deal first.' using errcode = 'P0001';
  end if;

  update public.listings
     set status = 'removed', removed_reason = _why, is_featured = false
   where id = _listing_id;
  perform public.cancel_pending_offers(_listing_id);

  perform public.notify_user(_l.seller_id, 'system', 'Listing removed',
    '"' || left(_l.title, 60) || '" was removed by Pickle Hub. Reason: ' || left(_why, 150),
    jsonb_build_object('href', '/listing/' || _listing_id, 'listing_id', _listing_id));

  perform public.write_audit_log('listing.removed', 'listings', _listing_id::text,
    jsonb_build_object('status', _l.status, 'is_featured', _l.is_featured),
    jsonb_build_object('status', 'removed'), _why);
end;
$$;

-- Puts a removed listing back in the state it was in before removal.
create or replace function public.admin_restore_listing(_listing_id uuid, _note text)
returns public.listing_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  _l public.listings;
  _why text;
  _previous public.listing_status;
begin
  perform public.require_admin();
  _why := public.admin_require_text(_note, 3, 'Note');

  select * into _l from public.listings where id = _listing_id for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0001';
  end if;
  if _l.status <> 'removed' then
    raise exception 'Only removed listings can be restored' using errcode = 'P0001';
  end if;

  select (a.before ->> 'status')::public.listing_status into _previous
    from public.audit_logs a
   where a.target_table = 'listings' and a.target_id = _listing_id::text and a.action = 'listing.removed'
   order by a.created_at desc, a.id desc
   limit 1;
  -- Without a record of the earlier state, hand it back archived; the seller can relist it.
  _previous := coalesce(_previous, 'archived');
  if _previous not in ('active', 'reserved', 'sold', 'archived') then
    _previous := 'archived';
  end if;

  update public.listings set status = _previous, removed_reason = null where id = _listing_id;

  perform public.notify_user(_l.seller_id, 'system', 'Listing restored',
    '"' || left(_l.title, 60) || '" was restored by Pickle Hub.',
    jsonb_build_object('href', '/listing/' || _listing_id, 'listing_id', _listing_id));

  perform public.write_audit_log('listing.restored', 'listings', _listing_id::text,
    jsonb_build_object('status', 'removed'), jsonb_build_object('status', _previous), _why);
  return _previous;
end;
$$;

create or replace function public.admin_set_listing_featured(_listing_id uuid, _featured boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _l public.listings;
begin
  perform public.require_admin();

  select * into _l from public.listings where id = _listing_id for update;
  if not found then
    raise exception 'Listing not found' using errcode = 'P0001';
  end if;
  if _featured then
    if _l.status <> 'active' then
      raise exception 'Only active listings can be featured' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.profiles where id = _l.seller_id and status = 'active') then
      raise exception 'Listings from suspended or deleted accounts can''t be featured' using errcode = 'P0001';
    end if;
  end if;
  if _l.is_featured = coalesce(_featured, false) then
    return;
  end if;

  update public.listings set is_featured = coalesce(_featured, false) where id = _listing_id;

  perform public.write_audit_log(
    case when _featured then 'listing.featured' else 'listing.unfeatured' end,
    'listings', _listing_id::text,
    jsonb_build_object('is_featured', _l.is_featured), jsonb_build_object('is_featured', coalesce(_featured, false)));
end;
$$;

-- =============================================================================
-- Catalog: categories, attributes, brands
-- =============================================================================

-- Creates (null _id) or updates a category. Returns its id.
create or replace function public.admin_save_category(
  _id uuid, _slug text, _name text, _icon text, _sort_order integer, _is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _before public.categories;
  _after public.categories;
begin
  perform public.require_admin();
  if coalesce(btrim(_icon), '') !~ '^[a-z][a-z0-9-]{0,29}$' then
    raise exception 'Choose an icon' using errcode = 'P0001';
  end if;

  begin
    if _id is null then
      insert into public.categories (slug, name, icon, sort_order, is_active)
      values (lower(btrim(_slug)), btrim(_name), btrim(_icon), coalesce(_sort_order, 0), coalesce(_is_active, true))
      returning * into _after;
    else
      select * into _before from public.categories where id = _id for update;
      if not found then
        raise exception 'Category not found' using errcode = 'P0001';
      end if;
      update public.categories
         set slug = lower(btrim(_slug)), name = btrim(_name), icon = btrim(_icon),
             sort_order = coalesce(_sort_order, 0), is_active = coalesce(_is_active, true)
       where id = _id
      returning * into _after;
    end if;
  exception
    when unique_violation then
      raise exception 'Another category already uses the slug "%"', lower(btrim(_slug)) using errcode = 'P0001';
    when check_violation then
      raise exception 'Use a slug of 2–40 lowercase letters, numbers or dashes and a name of 2–40 characters' using errcode = 'P0001';
  end;

  perform public.write_audit_log(
    case when _id is null then 'category.created' else 'category.updated' end,
    'categories', _after.id::text,
    case when _before.id is null then null else to_jsonb(_before) end, to_jsonb(_after));
  return _after.id;
end;
$$;

-- Creates (null _id) or updates a category attribute. The key and type can't
-- change after creation, because existing listings store values under that key.
create or replace function public.admin_save_category_attribute(
  _id uuid,
  _category_id uuid,
  _key text,
  _label text,
  _type public.attribute_type,
  _options jsonb,
  _unit text,
  _min_value numeric,
  _max_value numeric,
  _is_required boolean,
  _is_filterable boolean,
  _sort_order integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _before public.category_attributes;
  _after public.category_attributes;
  _opts jsonb := case when _type = 'select' then _options else null end;
begin
  perform public.require_admin();

  if _type = 'select' and (
       jsonb_typeof(_opts) is distinct from 'array'
       or jsonb_array_length(_opts) = 0
       or exists (select 1 from jsonb_array_elements(_opts) e where jsonb_typeof(e) <> 'string' or btrim(e #>> '{}') = '')
     ) then
    raise exception 'A choice list needs at least one option' using errcode = 'P0001';
  end if;

  begin
    if _id is null then
      if not exists (select 1 from public.categories where id = _category_id) then
        raise exception 'Category not found' using errcode = 'P0001';
      end if;
      insert into public.category_attributes
        (category_id, key, label, type, options, unit, min_value, max_value, is_required, is_filterable, sort_order)
      values
        (_category_id, lower(btrim(_key)), btrim(_label), _type, _opts, nullif(btrim(coalesce(_unit, '')), ''),
         case when _type = 'number' then _min_value end, case when _type = 'number' then _max_value end,
         coalesce(_is_required, false), coalesce(_is_filterable, false), coalesce(_sort_order, 0))
      returning * into _after;
    else
      select * into _before from public.category_attributes where id = _id for update;
      if not found then
        raise exception 'Attribute not found' using errcode = 'P0001';
      end if;
      if _before.type <> _type or _before.key <> lower(btrim(_key)) then
        raise exception 'The key and type of an attribute can''t change. Add a new attribute instead.' using errcode = 'P0001';
      end if;
      update public.category_attributes
         set label = btrim(_label), options = _opts, unit = nullif(btrim(coalesce(_unit, '')), ''),
             min_value = case when _type = 'number' then _min_value end,
             max_value = case when _type = 'number' then _max_value end,
             is_required = coalesce(_is_required, false), is_filterable = coalesce(_is_filterable, false),
             sort_order = coalesce(_sort_order, 0)
       where id = _id
      returning * into _after;
    end if;
  exception
    when unique_violation then
      raise exception 'This category already has an attribute with the key "%"', lower(btrim(_key)) using errcode = 'P0001';
    when check_violation then
      raise exception 'Use a key of lowercase letters, numbers and underscores (starting with a letter), a label of 1–60 characters, and a minimum no larger than the maximum' using errcode = 'P0001';
  end;

  perform public.write_audit_log(
    case when _id is null then 'attribute.created' else 'attribute.updated' end,
    'category_attributes', _after.id::text,
    case when _before.id is null then null else to_jsonb(_before) end, to_jsonb(_after));
  return _after.id;
end;
$$;

-- Deletes an attribute that no listing has a value for.
create or replace function public.admin_delete_category_attribute(_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _a public.category_attributes;
  _used bigint;
begin
  perform public.require_admin();

  select * into _a from public.category_attributes where id = _id for update;
  if not found then
    raise exception 'Attribute not found' using errcode = 'P0001';
  end if;
  select count(*) into _used from public.listings
   where category_id = _a.category_id and attributes ? _a.key;
  if _used > 0 then
    raise exception '% listing(s) use this attribute, so it can''t be deleted. Make it optional instead.', _used using errcode = 'P0001';
  end if;

  delete from public.category_attributes where id = _id;
  perform public.write_audit_log('attribute.deleted', 'category_attributes', _id::text, to_jsonb(_a), null);
end;
$$;

create or replace function public.admin_save_brand(_id uuid, _name text, _is_active boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _before public.brands;
  _after public.brands;
begin
  perform public.require_admin();

  begin
    if _id is null then
      insert into public.brands (name, is_active) values (btrim(_name), coalesce(_is_active, true))
      returning * into _after;
    else
      select * into _before from public.brands where id = _id for update;
      if not found then
        raise exception 'Brand not found' using errcode = 'P0001';
      end if;
      update public.brands set name = btrim(_name), is_active = coalesce(_is_active, true)
       where id = _id
      returning * into _after;
    end if;
  exception
    when unique_violation then
      raise exception 'The brand "%" already exists', btrim(_name) using errcode = 'P0001';
    when check_violation then
      raise exception 'A brand name must be 1–50 characters' using errcode = 'P0001';
  end;

  perform public.write_audit_log(
    case when _id is null then 'brand.created' else 'brand.updated' end,
    'brands', _after.id::text,
    case when _before.id is null then null else to_jsonb(_before) end, to_jsonb(_after));
  return _after.id;
end;
$$;

-- =============================================================================
-- Reports
-- =============================================================================

-- Moves a report through the queue. Resolving or dismissing needs a note, and
-- the reporter gets a generic "we've reviewed your report" notification.
create or replace function public.admin_update_report(_report_id uuid, _status public.report_status, _note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _admin uuid := public.require_admin();
  _r public.reports;
  _why text;
begin
  select * into _r from public.reports where id = _report_id for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0001';
  end if;
  if _r.status = _status then
    raise exception 'This report is already %', _status using errcode = 'P0001';
  end if;

  if _status in ('resolved', 'dismissed') then
    _why := public.admin_require_text(_note, 3, 'Note');
  else
    _why := nullif(left(btrim(coalesce(_note, '')), 500), '');
  end if;

  begin
    update public.reports
       set status = _status,
           resolution_note = case when _status in ('resolved', 'dismissed') then _why else resolution_note end,
           resolved_by = case when _status in ('resolved', 'dismissed') then _admin end,
           resolved_at = case when _status in ('resolved', 'dismissed') then now() end
     where id = _report_id;
  exception when unique_violation then
    raise exception 'The same person has a newer open report on this. Work on that one instead.' using errcode = 'P0001';
  end;

  if _status in ('resolved', 'dismissed') and _r.status not in ('resolved', 'dismissed') then
    perform public.notify_user(_r.reporter_id, 'system', 'Report reviewed',
      'Thanks for your report. The Pickle Hub team has reviewed it.', '{}'::jsonb);
  end if;

  perform public.write_audit_log('report.' || _status::text, 'reports', _report_id::text,
    jsonb_build_object('status', _r.status), jsonb_build_object('status', _status), _why);
end;
$$;

-- Messages of a conversation that someone reported. Admins can't read private
-- chats otherwise; every read is audited. Photos are listed but not shown.
create or replace function public.admin_reported_conversation(_report_id uuid)
returns table (
  id uuid,
  sender_id uuid,
  sender_name text,
  kind public.message_kind,
  body text,
  has_image boolean,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  _conversation uuid;
begin
  perform public.require_admin();

  select r.conversation_id into _conversation from public.reports r where r.id = _report_id;
  if _conversation is null then
    raise exception 'This report isn''t about a conversation' using errcode = 'P0001';
  end if;

  perform public.write_audit_log('conversation.viewed', 'conversations', _conversation::text,
    null, null, 'Opened from report ' || _report_id::text);

  return query
  select m.id, m.sender_id, case when m.sender_id is null then 'Pickle Hub' else public.display_name_of(m.sender_id) end,
         m.kind, m.body, m.image_path is not null, m.created_at
    from public.messages m
   where m.conversation_id = _conversation
   order by m.created_at
   limit 500;
end;
$$;

-- =============================================================================
-- Reviews
-- =============================================================================
create or replace function public.admin_set_review_status(_review_id uuid, _status public.review_status, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _r public.reviews;
  _why text;
begin
  perform public.require_admin();

  select * into _r from public.reviews where id = _review_id for update;
  if not found then
    raise exception 'Review not found' using errcode = 'P0001';
  end if;
  if _r.status = _status then
    raise exception 'This review is already %', _status using errcode = 'P0001';
  end if;
  _why := public.admin_require_text(_reason, case when _status = 'hidden' then 5 else 3 end, 'Reason');

  -- The rating trigger recomputes the reviewee's average from published reviews.
  update public.reviews
     set status = _status, hidden_reason = case when _status = 'hidden' then _why end
   where id = _review_id;

  if _status = 'hidden' then
    perform public.notify_user(_r.reviewer_id, 'reviews', 'Review hidden',
      'Your review for "' || left(_r.listing_title, 60) || '" was hidden by Pickle Hub. Reason: ' || left(_why, 150),
      '{}'::jsonb);
  end if;

  perform public.write_audit_log('review.' || _status::text, 'reviews', _review_id::text,
    jsonb_build_object('status', _r.status), jsonb_build_object('status', _status), _why);
end;
$$;

-- =============================================================================
-- Deals and disputes
-- =============================================================================

-- Closes an open or disputed deal. 'completed' marks the listing sold (both
-- parties can then review); 'cancelled' puts a reserved listing back on sale.
create or replace function public.admin_resolve_transaction(_transaction_id uuid, _outcome public.transaction_status, _note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _t public.transactions;
  _why text;
  _message text;
begin
  perform public.require_admin();
  _why := public.admin_require_text(_note, 5, 'Note');
  if _outcome not in ('completed', 'cancelled') then
    raise exception 'A deal can only be closed as completed or cancelled' using errcode = 'P0001';
  end if;

  -- Listing first, then the transaction (same lock order as the app RPCs).
  perform 1 from public.listings l join public.transactions t on t.listing_id = l.id where t.id = _transaction_id for update of l;
  select * into _t from public.transactions where id = _transaction_id for update;
  if not found then
    raise exception 'Deal not found' using errcode = 'P0001';
  end if;
  if _t.status not in ('reserved', 'arrangement_pending', 'disputed') then
    raise exception 'This deal is already %', _t.status using errcode = 'P0001';
  end if;

  if _outcome = 'completed' then
    update public.transactions
       set status = 'completed', completed_at = now(),
           buyer_confirmed_at = coalesce(buyer_confirmed_at, now()),
           seller_confirmed_at = coalesce(seller_confirmed_at, now())
     where id = _transaction_id;
    update public.listings set status = 'sold', is_featured = false where id = _t.listing_id;
    _message := 'Pickle Hub closed this deal as completed. Note: ' || left(_why, 200);
  else
    update public.transactions
       set status = 'cancelled', cancelled_by = null, cancel_reason = left('Closed by Pickle Hub: ' || _why, 500)
     where id = _transaction_id;
    update public.offers set status = 'cancelled', responded_at = now() where id = _t.offer_id and status = 'accepted';
    update public.listings set status = 'active' where id = _t.listing_id and status = 'reserved';
    _message := 'Pickle Hub cancelled this deal. Note: ' || left(_why, 200);
  end if;

  if _t.conversation_id is not null then
    perform public.append_message(_t.conversation_id, null, 'system', _message);
  end if;
  perform public.notify_user(_t.buyer_id, 'transactions',
    case when _outcome = 'completed' then 'Deal completed' else 'Deal cancelled' end, _message,
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
  perform public.notify_user(_t.seller_id, 'transactions',
    case when _outcome = 'completed' then 'Deal completed' else 'Deal cancelled' end, _message,
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));

  perform public.write_audit_log(
    case when _t.status = 'disputed' then 'dispute.resolved' else 'deal.closed' end,
    'transactions', _transaction_id::text,
    jsonb_build_object('status', _t.status), jsonb_build_object('status', _outcome), _why);
end;
$$;

-- =============================================================================
-- Privileges: admin RPCs are callable by signed-in users and check is_admin()
-- themselves; require_admin and admin_require_text stay internal.
-- =============================================================================
revoke execute on function public.require_admin(), public.admin_require_text(text, integer, text) from public, anon, authenticated;

grant execute on function
  public.admin_overview(),
  public.admin_list_users(text, public.account_status, integer, integer),
  public.admin_user_detail(uuid),
  public.admin_set_user_status(uuid, public.account_status, text),
  public.admin_remove_listing(uuid, text),
  public.admin_restore_listing(uuid, text),
  public.admin_set_listing_featured(uuid, boolean),
  public.admin_save_category(uuid, text, text, text, integer, boolean),
  public.admin_save_category_attribute(uuid, uuid, text, text, public.attribute_type, jsonb, text, numeric, numeric, boolean, boolean, integer),
  public.admin_delete_category_attribute(uuid),
  public.admin_save_brand(uuid, text, boolean),
  public.admin_update_report(uuid, public.report_status, text),
  public.admin_reported_conversation(uuid),
  public.admin_set_review_status(uuid, public.review_status, text),
  public.admin_resolve_transaction(uuid, public.transaction_status, text)
to authenticated;

-- Dashboard list filters.
create index if not exists listings_created_idx on public.listings (created_at desc);
create index if not exists transactions_status_idx on public.transactions (status, updated_at desc);
create index if not exists reviews_created_idx on public.reviews (created_at desc);
