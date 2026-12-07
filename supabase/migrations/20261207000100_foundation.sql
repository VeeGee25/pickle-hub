-- =============================================================================
-- Pickle Hub — Phase 1 foundation
-- Extensions, shared helpers, reference data tables, profiles, roles,
-- notification preferences and audit logs.
--
-- Conventions
--  * Every table has RLS enabled. Table privileges are granted explicitly
--    (config: auto_expose_new_tables = false) — nothing is exposed by default.
--  * SECURITY DEFINER functions always pin `search_path = ''` and use
--    fully-qualified names to prevent search-path hijacking.
-- =============================================================================

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Generic updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'moderator');
create type public.account_status as enum ('active', 'suspended', 'deleted');
create type public.location_kind as enum ('city', 'municipality');
create type public.attribute_type as enum ('text', 'number', 'select', 'boolean');

-- -----------------------------------------------------------------------------
-- Reference data: Philippine cities and municipalities (PSGC)
-- -----------------------------------------------------------------------------
create table public.locations (
  id          uuid primary key default gen_random_uuid(),
  psgc_code   text not null unique check (psgc_code ~ '^[0-9]{9,10}$'),
  name        text not null,
  province    text,            -- null for NCR / independent cities without a province
  region      text not null,
  kind        public.location_kind not null,
  created_at  timestamptz not null default now()
);
create index locations_name_trgm_idx on public.locations using gin (name extensions.gin_trgm_ops);
create index locations_province_idx on public.locations (province);

-- -----------------------------------------------------------------------------
-- Categories, category-specific attributes and brands (admin-configurable)
-- -----------------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name        text not null check (char_length(name) between 2 and 40),
  icon        text not null default 'tag',
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table public.category_attributes (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories (id) on delete cascade,
  key          text not null check (key ~ '^[a-z][a-z0-9_]{1,39}$'),
  label        text not null check (char_length(label) between 1 and 60),
  type         public.attribute_type not null,
  options      jsonb,          -- for 'select': JSON array of allowed strings
  unit         text,           -- e.g. 'mm', 'oz', 'in'
  min_value    numeric,        -- for 'number'
  max_value    numeric,        -- for 'number'
  is_required  boolean not null default false,
  is_filterable boolean not null default false,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (category_id, key),
  check (
    (type = 'select' and jsonb_typeof(options) = 'array' and jsonb_array_length(options) > 0)
    or (type <> 'select' and options is null)
  ),
  check (min_value is null or max_value is null or min_value <= max_value)
);
create trigger category_attributes_updated_at before update on public.category_attributes
  for each row execute function public.set_updated_at();

create table public.brands (
  id          uuid primary key default gen_random_uuid(),
  name        extensions.citext not null unique check (char_length(name) between 1 and 50),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger brands_updated_at before update on public.brands
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Profiles (1:1 with auth.users). Contains ONLY public-safe data:
-- email/phone stay in auth.users and are never exposed through this table.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      extensions.citext unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name  text check (char_length(display_name) between 2 and 50),
  bio           text check (char_length(bio) <= 300),
  avatar_path   text,
  location_id   uuid references public.locations (id) on delete set null,
  status        public.account_status not null default 'active',
  rating_avg    numeric(3, 2) not null default 0 check (rating_avg between 0 and 5),
  rating_count  integer not null default 0 check (rating_count >= 0),
  username_changed_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- An avatar must live in the owner's own storage folder.
  check (avatar_path is null or avatar_path like id::text || '/%')
);
create index profiles_location_idx on public.profiles (location_id);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

comment on column public.profiles.username is 'Null until the user completes profile setup.';

-- -----------------------------------------------------------------------------
-- Roles — kept OUT of profiles so a user can never grant themselves a role by
-- updating their own profile. No client write privileges exist on this table.
-- -----------------------------------------------------------------------------
create table public.user_roles (
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        public.app_role not null,
  granted_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.notification_preferences (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  messages      boolean not null default true,
  offers        boolean not null default true,
  transactions  boolean not null default true,
  reviews       boolean not null default true,
  marketing     boolean not null default false,
  updated_at    timestamptz not null default now()
);
create trigger notification_preferences_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Audit log — append-only, written only by trusted server-side functions.
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id            bigint generated always as identity primary key,
  actor_id      uuid references auth.users (id) on delete set null,
  action        text not null,
  target_table  text not null,
  target_id     text,
  before        jsonb,
  after         jsonb,
  reason        text,
  created_at    timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_target_idx on public.audit_logs (target_table, target_id);

-- -----------------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER so they can read user_roles/profiles
-- without granting clients direct access; STABLE so Postgres caches per query).
-- -----------------------------------------------------------------------------
create or replace function public.has_role(_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = _role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role('admin');
$$;

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role in ('admin', 'moderator')
  );
$$;

-- True when the caller is signed in, has an active (not suspended/deleted) account.
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and status = 'active'
  );
$$;

-- Writes an audit entry. Only callable from other SECURITY DEFINER functions.
create or replace function public.write_audit_log(
  _action text, _target_table text, _target_id text,
  _before jsonb default null, _after jsonb default null, _reason text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, target_table, target_id, before, after, reason)
  values ((select auth.uid()), _action, _target_table, _target_id, _before, _after, _reason);
$$;

-- -----------------------------------------------------------------------------
-- New-user bootstrap: create the profile and notification preferences row.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.notification_preferences (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Usernames may change at most once every 30 days (limits impersonation churn).
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.username is distinct from old.username then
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
create trigger profiles_guard_update before update on public.profiles
  for each row execute function public.guard_profile_update();

-- =============================================================================
-- Privileges (explicit, least privilege)
-- =============================================================================
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- Hosted projects grant new objects to API roles by default; turn that off so
-- every later migration must grant explicitly (matches local config).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

grant select on public.locations, public.categories, public.category_attributes, public.brands
  to anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant update (username, display_name, bio, avatar_path, location_id) on public.profiles to authenticated;

grant select on public.user_roles to authenticated;

grant select on public.notification_preferences to authenticated;
grant update (messages, offers, transactions, reviews, marketing) on public.notification_preferences to authenticated;

grant select on public.audit_logs to authenticated; -- filtered to admins by RLS

grant execute on function public.is_admin(), public.is_moderator(), public.is_active_user()
  to anon, authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.locations enable row level security;
alter table public.categories enable row level security;
alter table public.category_attributes enable row level security;
alter table public.brands enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.audit_logs enable row level security;

create policy "Locations are public"
  on public.locations for select to anon, authenticated using (true);

create policy "Active categories are public; admins see all"
  on public.categories for select to anon, authenticated
  using (is_active or (select public.is_admin()));

create policy "Attributes of active categories are public; admins see all"
  on public.category_attributes for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.categories c where c.id = category_id and c.is_active)
  );

create policy "Active brands are public; admins see all"
  on public.brands for select to anon, authenticated
  using (is_active or (select public.is_admin()));

create policy "Profiles are public, except deleted accounts"
  on public.profiles for select to anon, authenticated
  using (status <> 'deleted' or id = (select auth.uid()) or (select public.is_moderator()));

create policy "Users update their own active profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status = 'active')
  with check (id = (select auth.uid()) and status = 'active');

create policy "Users read their own roles; admins read all"
  on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "Users read their own notification preferences"
  on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users update their own notification preferences"
  on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Admins read audit logs"
  on public.audit_logs for select to authenticated
  using ((select public.is_admin()));
