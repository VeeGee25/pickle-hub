-- =============================================================================
-- Pickle Hub — Phase 2: listings, images, favorites, search
-- =============================================================================

create type public.listing_condition as enum ('brand_new', 'like_new', 'good', 'fair', 'heavily_used');
create type public.listing_status as enum ('draft', 'active', 'reserved', 'sold', 'archived', 'removed');

-- -----------------------------------------------------------------------------
-- Listings
-- -----------------------------------------------------------------------------
create table public.listings (
  id                uuid primary key default gen_random_uuid(),
  seller_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category_id       uuid not null references public.categories (id),
  brand_id          uuid references public.brands (id),
  brand_other       text check (char_length(brand_other) between 1 and 50),
  model             text check (char_length(model) between 1 and 80),
  title             text not null check (char_length(title) between 5 and 80),
  description       text not null default '' check (char_length(description) <= 2000),
  price_php         numeric(10, 2) not null check (price_php between 1 and 1000000),
  is_negotiable     boolean not null default false,
  condition         public.listing_condition not null,
  attributes        jsonb not null default '{}' check (jsonb_typeof(attributes) = 'object'),
  location_id       uuid not null references public.locations (id),
  delivery_options  text[] not null default array['meetup']
                    check (cardinality(delivery_options) between 1 and 3
                           and delivery_options <@ array['meetup', 'pickup', 'courier']),
  status            public.listing_status not null default 'draft',
  is_featured       boolean not null default false,
  published_at      timestamptz,
  removed_reason    text,
  search_tsv        tsvector generated always as (
                      setweight(to_tsvector('simple'::regconfig, coalesce(title, '')), 'A')
                      || setweight(to_tsvector('simple'::regconfig, coalesce(model, '') || ' ' || coalesce(brand_other, '')), 'B')
                      || setweight(to_tsvector('simple'::regconfig, coalesce(description, '')), 'C')
                    ) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (brand_id is null or brand_other is null),
  check (status = 'draft' or published_at is not null)
);

create index listings_feed_idx on public.listings (status, published_at desc);
create index listings_seller_idx on public.listings (seller_id, status);
create index listings_category_idx on public.listings (category_id, status, published_at desc);
create index listings_brand_idx on public.listings (brand_id) where brand_id is not null;
create index listings_location_idx on public.listings (location_id, status);
create index listings_price_idx on public.listings (status, price_php);
create index listings_featured_idx on public.listings (published_at desc) where is_featured and status = 'active';
create index listings_search_idx on public.listings using gin (search_tsv);
create index listings_title_trgm_idx on public.listings using gin (title extensions.gin_trgm_ops);
create index listings_attributes_idx on public.listings using gin (attributes jsonb_path_ops);

create trigger listings_updated_at before update on public.listings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Category-specific attribute validation (against category_attributes)
-- -----------------------------------------------------------------------------
create or replace function public.validate_listing_attributes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _key text;
  _value jsonb;
  _def public.category_attributes;
begin
  for _key, _value in select * from jsonb_each(new.attributes) loop
    select * into _def from public.category_attributes
     where category_id = new.category_id and key = _key;
    if not found then
      raise exception 'Unknown specification "%" for this category', _key using errcode = 'P0001';
    end if;

    if _def.type = 'number' then
      if jsonb_typeof(_value) <> 'number' then
        raise exception '% must be a number', _def.label using errcode = 'P0001';
      end if;
      if (_def.min_value is not null and _value::numeric < _def.min_value)
         or (_def.max_value is not null and _value::numeric > _def.max_value) then
        raise exception '% must be between % and %', _def.label, _def.min_value, _def.max_value using errcode = 'P0001';
      end if;
    elsif _def.type = 'boolean' then
      if jsonb_typeof(_value) <> 'boolean' then
        raise exception '% must be yes or no', _def.label using errcode = 'P0001';
      end if;
    elsif _def.type = 'select' then
      if jsonb_typeof(_value) <> 'string' or not (_def.options ? (_value #>> '{}')) then
        raise exception 'Choose a valid option for %', _def.label using errcode = 'P0001';
      end if;
    else -- text
      if jsonb_typeof(_value) <> 'string' or char_length(_value #>> '{}') not between 1 and 100 then
        raise exception '% must be 1–100 characters', _def.label using errcode = 'P0001';
      end if;
    end if;
  end loop;

  -- Required specifications must be present before a listing goes live.
  if new.status <> 'draft' then
    select * into _def from public.category_attributes a
     where a.category_id = new.category_id and a.is_required and not (new.attributes ? a.key)
     order by a.sort_order limit 1;
    if found then
      raise exception '% is required for this category', _def.label using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

create trigger listings_validate_attributes
  before insert or update of attributes, category_id, status on public.listings
  for each row execute function public.validate_listing_attributes();

-- Anti-spam: at most 30 new listings per seller per 24 hours.
create or replace function public.enforce_listing_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.listings
       where seller_id = new.seller_id and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'You have created too many listings today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger listings_rate_limit before insert on public.listings
  for each row execute function public.enforce_listing_rate_limit();

-- -----------------------------------------------------------------------------
-- Listing images (ordered). Written only through sync_listing_images().
-- -----------------------------------------------------------------------------
create table public.listing_images (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.listings (id) on delete cascade,
  storage_path  text not null unique,
  position      smallint not null check (position between 0 and 9),
  width         integer check (width > 0),
  height        integer check (height > 0),
  created_at    timestamptz not null default now(),
  unique (listing_id, position)
);

-- -----------------------------------------------------------------------------
-- Favorites
-- -----------------------------------------------------------------------------
create table public.favorites (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index favorites_listing_idx on public.favorites (listing_id);
create index favorites_user_created_idx on public.favorites (user_id, created_at desc);

-- =============================================================================
-- Privileges
-- =============================================================================
grant select on public.listings to anon, authenticated;
grant insert (category_id, brand_id, brand_other, model, title, description, price_php, is_negotiable,
              condition, attributes, location_id, delivery_options)
  on public.listings to authenticated;
grant update (category_id, brand_id, brand_other, model, title, description, price_php, is_negotiable,
              condition, attributes, location_id, delivery_options)
  on public.listings to authenticated;
grant delete on public.listings to authenticated;

grant select on public.listing_images to anon, authenticated;

grant select, delete on public.favorites to authenticated;
grant insert (listing_id) on public.favorites to authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.favorites enable row level security;

-- Public listings are visible unless the seller is suspended/deleted; owners
-- always see their own; moderators see everything.
create policy "Visible listings are public"
  on public.listings for select to anon, authenticated
  using (
    seller_id = (select auth.uid())
    or (select public.is_moderator())
    or (
      status in ('active', 'reserved', 'sold')
      and exists (select 1 from public.profiles p where p.id = seller_id and p.status = 'active')
    )
  );

create policy "Active users create their own draft listings"
  on public.listings for insert to authenticated
  with check (seller_id = (select auth.uid()) and (select public.is_active_user()));

create policy "Owners edit their own editable listings"
  on public.listings for update to authenticated
  using (seller_id = (select auth.uid()) and status in ('draft', 'active', 'archived'))
  with check (seller_id = (select auth.uid()) and (select public.is_active_user()));

create policy "Owners delete their own drafts"
  on public.listings for delete to authenticated
  using (seller_id = (select auth.uid()) and status = 'draft');

create policy "Images of visible listings are public"
  on public.listing_images for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));

create policy "Users read their own favorites"
  on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users favorite visible listings they don't own"
  on public.favorites for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id <> (select auth.uid()) and l.status in ('active', 'reserved', 'sold')
    )
  );

create policy "Users remove their own favorites"
  on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));

-- =============================================================================
-- Card view used by feeds and search (RLS of the base tables still applies)
-- =============================================================================
create view public.listing_cards
with (security_invoker = true)
as
select
  l.id, l.seller_id, l.title, l.price_php, l.is_negotiable, l.condition, l.status, l.is_featured,
  l.published_at, l.created_at, l.category_id, l.brand_id, l.location_id,
  loc.name as location_name, loc.province as location_province,
  (select i.storage_path from public.listing_images i
    where i.listing_id = l.id order by i.position limit 1) as cover_path
from public.listings l
join public.locations loc on loc.id = l.location_id;

grant select on public.listing_cards to anon, authenticated;

-- =============================================================================
-- Status management (the only way status changes for sellers)
-- =============================================================================
create or replace function public.publish_listing(_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _l public.listings;
begin
  select * into _l from public.listings where id = _listing_id for update;
  if not found or _l.seller_id <> (select auth.uid()) then
    raise exception 'Listing not found' using errcode = 'P0001';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account cannot publish listings' using errcode = 'P0001';
  end if;
  if _l.status not in ('draft', 'archived') then
    raise exception 'Only drafts and archived listings can be published' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.listing_images where listing_id = _listing_id) then
    raise exception 'Add at least one photo before publishing' using errcode = 'P0001';
  end if;

  -- The listing date is the first publication; re-publishing doesn't bump it.
  update public.listings
     set status = 'active', published_at = coalesce(published_at, now())
   where id = _listing_id;
end;
$$;

-- Seller-driven transitions. Offer/transaction-driven reservations come in Phase 3.
create or replace function public.set_listing_status(_listing_id uuid, _status public.listing_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _l public.listings;
begin
  select * into _l from public.listings where id = _listing_id for update;
  if not found or _l.seller_id <> (select auth.uid()) then
    raise exception 'Listing not found' using errcode = 'P0001';
  end if;

  if not (
    (_l.status = 'active' and _status in ('reserved', 'sold', 'archived'))
    or (_l.status = 'reserved' and _status in ('active', 'sold'))
  ) then
    raise exception 'A % listing cannot be marked %', _l.status, _status using errcode = 'P0001';
  end if;

  update public.listings set status = _status where id = _listing_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Replace a listing's ordered image set atomically.
-- _images: JSON array of {"path": text, "width": int, "height": int} in display order.
-- Returns the storage paths that were removed, so the client can delete the files.
-- -----------------------------------------------------------------------------
create or replace function public.sync_listing_images(_listing_id uuid, _images jsonb)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  _l public.listings;
  _removed text[];
  _prefix text;
begin
  select * into _l from public.listings where id = _listing_id for update;
  if not found or _l.seller_id <> (select auth.uid()) or _l.status not in ('draft', 'active', 'archived') then
    raise exception 'Listing not found' using errcode = 'P0001';
  end if;
  if jsonb_typeof(_images) <> 'array' or jsonb_array_length(_images) > 10 then
    raise exception 'A listing can have up to 10 photos' using errcode = 'P0001';
  end if;
  if jsonb_array_length(_images) = 0 and _l.status <> 'draft' then
    raise exception 'A published listing needs at least one photo' using errcode = 'P0001';
  end if;

  _prefix := _l.seller_id::text || '/' || _listing_id::text || '/';
  if exists (select 1 from jsonb_array_elements(_images) e where not ((e ->> 'path') like _prefix || '%')) then
    raise exception 'Invalid image path' using errcode = 'P0001';
  end if;

  select coalesce(array_agg(storage_path), '{}') into _removed
    from public.listing_images
   where listing_id = _listing_id
     and storage_path not in (select e ->> 'path' from jsonb_array_elements(_images) e);

  delete from public.listing_images where listing_id = _listing_id;
  insert into public.listing_images (listing_id, storage_path, position, width, height)
  select _listing_id, e.value ->> 'path', (e.ordinality - 1)::smallint,
         nullif(e.value ->> 'width', '')::integer, nullif(e.value ->> 'height', '')::integer
    from jsonb_array_elements(_images) with ordinality as e(value, ordinality);

  return _removed;
end;
$$;

-- =============================================================================
-- Search, suggestions and recommendations (SECURITY INVOKER: RLS applies)
-- =============================================================================
create or replace function public.escape_like(_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(_value, '\', '\\'), '%', '\%'), '_', '\_');
$$;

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
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select nullif(btrim(_query), '') as text
  )
  select c.*
  from public.listing_cards c
  join public.listings l on l.id = c.id
  left join public.brands b on b.id = l.brand_id
  cross join q
  where l.status = 'active'
    and (_category_id is null or l.category_id = _category_id)
    and (_brand_ids is null or l.brand_id = any (_brand_ids))
    and (_conditions is null or l.condition = any (_conditions))
    and (_min_price is null or l.price_php >= _min_price)
    and (_max_price is null or l.price_php <= _max_price)
    and (_location_id is null or l.location_id = _location_id)
    and (_province is null or c.location_province = _province)
    and (_attributes is null or l.attributes @> _attributes)
    and (
      q.text is null
      or l.search_tsv @@ websearch_to_tsquery('simple', q.text)
      or l.title ilike '%' || public.escape_like(q.text) || '%'
      or b.name::text ilike '%' || public.escape_like(q.text) || '%'
    )
  order by
    case when _sort = 'relevance' and q.text is not null then
      ts_rank(l.search_tsv, websearch_to_tsquery('simple', q.text))
      + extensions.similarity(l.title, q.text)
    end desc nulls last,
    case when _sort = 'price_asc' then l.price_php end asc,
    case when _sort = 'price_desc' then l.price_php end desc,
    l.published_at desc,
    l.id
  limit least(greatest(_limit, 1), 50)
  offset least(greatest(_offset, 0), 1000);
$$;

create or replace function public.search_suggestions(_query text)
returns table (kind text, label text, ref_id uuid)
language sql
stable
security invoker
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
    where l.status = 'active' and l.title ilike '%' || q.p || '%' order by lower(l.title) limit 5);
$$;

-- Listings in the categories/brands of the caller's favorites (no fabricated signals).
create or replace function public.recommended_listings(_limit integer default 10)
returns setof public.listing_cards
language sql
stable
security invoker
set search_path = ''
as $$
  with liked as (
    select l.category_id, l.brand_id
    from public.favorites f join public.listings l on l.id = f.listing_id
    where f.user_id = (select auth.uid())
  )
  select c.* from public.listing_cards c
  join public.listings l on l.id = c.id
  where (select auth.uid()) is not null
    and l.status = 'active'
    and l.seller_id <> (select auth.uid())
    and (l.category_id in (select category_id from liked)
         or l.brand_id in (select brand_id from liked where brand_id is not null))
    and not exists (select 1 from public.favorites f where f.user_id = (select auth.uid()) and f.listing_id = l.id)
  order by l.published_at desc
  limit least(greatest(_limit, 1), 30);
$$;

grant execute on function public.search_listings(text, uuid, uuid[], public.listing_condition[], numeric, numeric, uuid, text, jsonb, text, integer, integer)
  to anon, authenticated;
grant execute on function public.search_suggestions(text) to anon, authenticated;
grant execute on function public.recommended_listings(integer) to authenticated;
grant execute on function public.escape_like(text) to anon, authenticated;
grant execute on function public.publish_listing(uuid) to authenticated;
grant execute on function public.set_listing_status(uuid, public.listing_status) to authenticated;
grant execute on function public.sync_listing_images(uuid, jsonb) to authenticated;

-- =============================================================================
-- Storage: listing photos at "<seller_id>/<listing_id>/<file>"
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Listing images are publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'listing-images');

create policy "Sellers upload images into their own listing folders"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.listings l
      where l.id::text = (storage.foldername(name))[2] and l.seller_id = (select auth.uid())
    )
    and (select public.is_active_user())
  );

create policy "Sellers delete their own listing images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'listing-images' and owner_id = (select auth.uid())::text);
