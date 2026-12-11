-- Phase 6b: performance. Measured with EXPLAIN ANALYZE on a local load of 50,000 listings,
-- 20,000 chats, 800,000 messages and 100,000 notifications (docs/testing.md).
--
-- Why queries were slow: under Row Level Security, Postgres only uses "leakproof"
-- comparisons to choose an index. Comparisons on enums and numerics (status, condition,
-- price) aren't leakproof, so `status = 'active' order by published_at limit 10` read and
-- sorted every visible listing. Two fixes:
--   1. Partial indexes whose predicate matches the filter, which the planner can use.
--   2. Public read functions (search, suggestions, recommendations, inbox, badge counts)
--      run as SECURITY DEFINER and apply the same visibility rule explicitly, so the
--      planner sees plain filters. Each one returns only what the caller could already
--      read through RLS: active listings of active sellers, or the caller's own chats.

-- =============================================================================
-- 1. Indexes
-- =============================================================================
-- Home rails (recent, brand new, pre-owned) and search sorted by newest.
create index listings_active_published_idx on public.listings (published_at desc) where status = 'active';
-- "Similar items" and category browsing.
create index listings_active_category_idx on public.listings (category_id, published_at desc) where status = 'active';
-- Price sorts within the active catalogue.
create index listings_active_price_idx on public.listings (price_php) where status = 'active';

-- Foreign keys that are looked up (Supabase advisor 0001): the deal of a chat, the
-- admin's "other reports about this" counts, and a reviewer's reviews.
create index transactions_conversation_idx on public.transactions (conversation_id) where conversation_id is not null;
create index reports_listing_idx on public.reports (listing_id) where listing_id is not null;
create index reports_reported_user_idx on public.reports (reported_user_id) where reported_user_id is not null;
create index reports_review_idx on public.reports (review_id) where review_id is not null;
create index reports_conversation_idx on public.reports (conversation_id) where conversation_id is not null;
create index reviews_reviewer_idx on public.reviews (reviewer_id);
create index messages_offer_idx on public.messages (offer_id) where offer_id is not null;

-- =============================================================================
-- 2. Search: only the filters in use, explicit visibility
-- =============================================================================
-- Same signature, results and ordering as before. The query is built from the filters
-- actually given (values are always passed as parameters, never concatenated), so each
-- search gets a plan for its own filters instead of one generic plan for all of them.
create or replace function public.search_listings(
  _query text default null,
  _category_id uuid default null,
  _brand_ids uuid[] default null,
  _conditions public.listing_condition[] default null,
  _min_price numeric default null,
  _max_price numeric default null,
  _location_id uuid default null,
  _province text default null,
  _attributes jsonb default null,
  _sort text default 'newest',
  _limit integer default 20,
  _offset integer default 0
)
returns setof public.listing_cards
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _q text := nullif(btrim(_query), '');
  _brand_match uuid[];
  _sql text;
  _order text;
begin
  -- Visibility: the public part of the listings RLS policy (active listing, active seller).
  _sql := $q$
    select l.id, l.seller_id, l.title, l.price_php, l.is_negotiable, l.condition, l.status, l.is_featured,
           l.published_at, l.created_at, l.category_id, l.brand_id, l.location_id,
           loc.name, loc.province,
           (select i.storage_path from public.listing_images i where i.listing_id = l.id order by i.position limit 1)
      from public.listings l
      join public.locations loc on loc.id = l.location_id
     where l.status = 'active'
       and exists (select 1 from public.profiles p where p.id = l.seller_id and p.status = 'active')
  $q$;

  if _category_id is not null then _sql := _sql || ' and l.category_id = $2'; end if;
  if _brand_ids is not null then _sql := _sql || ' and l.brand_id = any ($3)'; end if;
  if _conditions is not null then _sql := _sql || ' and l.condition = any ($4)'; end if;
  if _min_price is not null then _sql := _sql || ' and l.price_php >= $5'; end if;
  if _max_price is not null then _sql := _sql || ' and l.price_php <= $6'; end if;
  if _location_id is not null then _sql := _sql || ' and l.location_id = $7'; end if;
  if _province is not null then _sql := _sql || ' and loc.province = $8'; end if;
  if _attributes is not null then _sql := _sql || ' and l.attributes @> $9'; end if;
  if _q is not null then
    -- Brands are looked up first and passed as a list: a subquery inside the OR would stop
    -- Postgres from combining the full-text, title and brand indexes.
    select array_agg(b.id) into _brand_match
      from public.brands b where b.name::text ilike '%' || public.escape_like(_q) || '%';
    _sql := _sql || $q$
       and (l.search_tsv @@ websearch_to_tsquery('simple', $1)
            or l.title ilike '%' || public.escape_like($1) || '%'
    $q$;
    if _brand_match is not null then _sql := _sql || ' or l.brand_id = any ($12)'; end if;
    _sql := _sql || ')';
  end if;

  _order := case
    when _sort = 'relevance' and _q is not null then
      'ts_rank(l.search_tsv, websearch_to_tsquery(''simple'', $1)) + extensions.similarity(l.title, $1) desc, l.published_at desc, l.id'
    when _sort = 'price_asc' then 'l.price_php asc, l.published_at desc, l.id'
    when _sort = 'price_desc' then 'l.price_php desc, l.published_at desc, l.id'
    else 'l.published_at desc, l.id'
  end;

  return query execute _sql || ' order by ' || _order || ' limit $10 offset $11'
    using _q, _category_id, _brand_ids, _conditions, _min_price, _max_price, _location_id, _province, _attributes,
          least(greatest(_limit, 1), 50), least(greatest(_offset, 0), 1000), _brand_match;
end;
$$;

create or replace function public.search_suggestions(_query text)
returns table (kind text, label text, ref_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (select public.escape_like(btrim(_query)) as p where char_length(btrim(_query)) >= 2)
  (select 'brand', b.name::text, b.id from public.brands b, q
    where b.is_active and b.name::text ilike q.p || '%' order by b.name limit 3)
  union all
  (select 'category', c.name, c.id from public.categories c, q
    where c.is_active and c.name ilike '%' || q.p || '%' order by c.sort_order limit 2)
  union all
  (select distinct on (lower(l.title)) 'listing', l.title, null::uuid from public.listings l, q
    where l.status = 'active'
      and exists (select 1 from public.profiles p where p.id = l.seller_id and p.status = 'active')
      and l.title ilike '%' || q.p || '%'
    order by lower(l.title) limit 5);
$$;

-- Listings in the categories or brands of the caller's favorites, newest first. Written
-- as one ordered scan with a filter so it can stop after the first matches.
create or replace function public.recommended_listings(_limit integer default 10)
returns setof public.listing_cards
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  liked as (
    select array_agg(distinct l.category_id) as categories,
           array_remove(array_agg(distinct l.brand_id), null) as brands
      from public.favorites f join public.listings l on l.id = f.listing_id, me
     where f.user_id = me.id
  )
  select l.id, l.seller_id, l.title, l.price_php, l.is_negotiable, l.condition, l.status, l.is_featured,
         l.published_at, l.created_at, l.category_id, l.brand_id, l.location_id,
         loc.name, loc.province,
         (select i.storage_path from public.listing_images i where i.listing_id = l.id order by i.position limit 1)
    from public.listings l
    join public.locations loc on loc.id = l.location_id
    cross join me
    cross join liked
   where me.id is not null
     and l.status = 'active'
     and (l.category_id = any (liked.categories) or l.brand_id = any (liked.brands))
     and l.seller_id <> me.id
     and exists (select 1 from public.profiles p where p.id = l.seller_id and p.status = 'active')
     and not exists (select 1 from public.favorites f where f.user_id = me.id and f.listing_id = l.id)
   order by l.published_at desc
   limit least(greatest(_limit, 1), 30);
$$;

-- =============================================================================
-- 3. Inbox and badge counts: the caller's own chats only
-- =============================================================================
create or replace function public.list_my_conversations()
returns table (
  id uuid,
  listing_id uuid,
  listing_title text,
  listing_status public.listing_status,
  listing_price_php numeric,
  listing_cover_path text,
  my_role public.offer_party,
  other_user_id uuid,
  other_username extensions.citext,
  other_display_name text,
  other_avatar_path text,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_sender_id uuid,
  other_last_read_at timestamptz,
  unread_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select
    c.id,
    c.listing_id,
    l.title,
    l.status,
    l.price_php,
    (select li.storage_path from public.listing_images li where li.listing_id = l.id order by li.position limit 1),
    case when c.buyer_id = me.id then 'buyer'::public.offer_party else 'seller'::public.offer_party end,
    p.id,
    p.username,
    p.display_name,
    p.avatar_path,
    c.last_message_at,
    c.last_message_preview,
    c.last_message_sender_id,
    case when c.buyer_id = me.id then c.seller_last_read_at else c.buyer_last_read_at end,
    (select count(*)::int from public.messages m
      where m.conversation_id = c.id
        and m.sender_id is distinct from me.id
        and m.created_at > case when c.buyer_id = me.id then c.buyer_last_read_at else c.seller_last_read_at end)
  from me
  join public.conversations c on c.buyer_id = me.id or c.seller_id = me.id
  left join public.listings l on l.id = c.listing_id
  join public.profiles p on p.id = case when c.buyer_id = me.id then c.seller_id else c.buyer_id end
  where c.last_message_at is not null
  order by c.last_message_at desc
  limit 200;
$$;

create or replace function public.my_unread_counts()
returns table (messages integer, notifications integer)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select
    (select count(*)::int
       from me
       join public.conversations c on c.buyer_id = me.id or c.seller_id = me.id
       join public.messages m on m.conversation_id = c.id
      where m.sender_id is distinct from me.id
        and m.created_at > case when c.buyer_id = me.id then c.buyer_last_read_at else c.seller_last_read_at end),
    (select count(*)::int from public.notifications n, me
      where n.user_id = me.id and n.read_at is null and n.category <> 'messages');
$$;
