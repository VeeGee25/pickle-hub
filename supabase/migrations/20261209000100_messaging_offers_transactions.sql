-- =============================================================================
-- Phase 3: messaging, offers, transactions, notifications, push tokens.
--
-- Rules live here, not in the app:
--   * Clients can read their own rows but never write these tables directly.
--     Every change goes through a SECURITY DEFINER function below, which checks
--     participation, account status, blocking, rate limits and state transitions.
--   * Accepting an offer locks the listing row, so two concurrent accepts can't
--     both reserve the same item (partial unique indexes back this up).
-- =============================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

create type public.offer_status as enum ('pending', 'accepted', 'declined', 'countered', 'withdrawn', 'expired', 'cancelled');
create type public.offer_party as enum ('buyer', 'seller');
create type public.transaction_status as enum ('reserved', 'arrangement_pending', 'completed', 'cancelled', 'disputed');
create type public.transaction_method as enum ('meetup', 'pickup', 'courier', 'direct');
create type public.message_kind as enum ('text', 'image', 'offer', 'system');
create type public.notification_category as enum ('messages', 'offers', 'transactions', 'reviews', 'system');

-- -----------------------------------------------------------------------------
-- Blocking (management screens arrive in Phase 4; enforcement starts now)
-- -----------------------------------------------------------------------------
create table public.blocked_users (
  blocker_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocked_users_not_self check (blocker_id <> blocked_id)
);
create index blocked_users_blocked_idx on public.blocked_users (blocked_id);

create or replace function public.is_blocked_between(_a uuid, _b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocked_users
    where (blocker_id = _a and blocked_id = _b) or (blocker_id = _b and blocked_id = _a)
  );
$$;

-- -----------------------------------------------------------------------------
-- Conversations: one thread per (listing, buyer, seller).
-- Read state is a per-participant timestamp: unread = messages from the other
-- side newer than my last_read_at. The other side's timestamp gives "Seen".
-- -----------------------------------------------------------------------------
create table public.conversations (
  id                      uuid primary key default gen_random_uuid(),
  listing_id              uuid references public.listings (id) on delete set null,
  buyer_id                uuid not null references public.profiles (id) on delete cascade,
  seller_id               uuid not null references public.profiles (id) on delete cascade,
  last_message_at         timestamptz,
  last_message_preview    text,
  last_message_sender_id  uuid,
  buyer_last_read_at      timestamptz not null default '-infinity',
  seller_last_read_at     timestamptz not null default '-infinity',
  created_at              timestamptz not null default now(),
  constraint conversations_distinct_parties check (buyer_id <> seller_id)
);
create unique index conversations_thread_key on public.conversations (listing_id, buyer_id, seller_id) nulls not distinct;
create index conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller_idx on public.conversations (seller_id, last_message_at desc);

create or replace function public.is_conversation_participant(_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations
    where id = _conversation_id and (select auth.uid()) in (buyer_id, seller_id)
  );
$$;

-- -----------------------------------------------------------------------------
-- Offers. A counteroffer is a new row (parent_offer_id) and the parent becomes
-- 'countered', so the negotiation history stays auditable.
-- -----------------------------------------------------------------------------
create table public.offers (
  id               uuid primary key default gen_random_uuid(),
  listing_id       uuid not null references public.listings (id) on delete cascade,
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  buyer_id         uuid not null references public.profiles (id) on delete cascade,
  seller_id        uuid not null references public.profiles (id) on delete cascade,
  parent_offer_id  uuid references public.offers (id) on delete set null,
  made_by          public.offer_party not null,
  amount_php       numeric(10, 2) not null check (amount_php between 1 and 1000000),
  status           public.offer_status not null default 'pending',
  expires_at       timestamptz not null default now() + interval '48 hours',
  responded_at     timestamptz,
  created_at       timestamptz not null default now(),
  constraint offers_distinct_parties check (buyer_id <> seller_id)
);
-- At most one open negotiation per buyer per listing, and one accepted offer per listing.
create unique index offers_one_pending_per_buyer on public.offers (listing_id, buyer_id) where status = 'pending';
create unique index offers_one_accepted_per_listing on public.offers (listing_id) where status = 'accepted';
create index offers_buyer_idx on public.offers (buyer_id, created_at desc);
create index offers_seller_idx on public.offers (seller_id, created_at desc);
create index offers_conversation_idx on public.offers (conversation_id, created_at);
create index offers_expiry_idx on public.offers (expires_at) where status = 'pending';

-- -----------------------------------------------------------------------------
-- Messages
-- -----------------------------------------------------------------------------
create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid references public.profiles (id) on delete set null, -- null = system message
  kind             public.message_kind not null default 'text',
  body             text check (char_length(body) <= 2000),
  image_path       text,
  offer_id         uuid references public.offers (id) on delete set null,
  -- clock_timestamp(): several messages written in one transaction (e.g. accept) keep their order.
  created_at       timestamptz not null default clock_timestamp(),
  constraint messages_content check (
    (kind = 'text' and body is not null and char_length(btrim(body)) > 0 and image_path is null)
    or (kind = 'image' and image_path is not null)
    or (kind = 'offer' and offer_id is not null)
    or (kind = 'system' and body is not null)
  )
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc, id desc);
create index messages_sender_recent_idx on public.messages (sender_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Transactions: created only by accepting an offer.
-- Completed only when BOTH parties confirm.
-- -----------------------------------------------------------------------------
create table public.transactions (
  id                   uuid primary key default gen_random_uuid(),
  listing_id           uuid not null references public.listings (id) on delete cascade,
  offer_id             uuid unique references public.offers (id) on delete set null,
  conversation_id      uuid references public.conversations (id) on delete set null,
  buyer_id             uuid not null references public.profiles (id) on delete cascade,
  seller_id            uuid not null references public.profiles (id) on delete cascade,
  agreed_price_php     numeric(10, 2) not null check (agreed_price_php between 1 and 1000000),
  status               public.transaction_status not null default 'reserved',
  method               public.transaction_method,
  meetup_details       text check (char_length(meetup_details) <= 500),
  meetup_at            timestamptz,
  buyer_confirmed_at   timestamptz,
  seller_confirmed_at  timestamptz,
  completed_at         timestamptz,
  cancelled_by         uuid references public.profiles (id) on delete set null,
  cancel_reason        text check (char_length(cancel_reason) <= 500),
  disputed_by          uuid references public.profiles (id) on delete set null,
  dispute_reason       text check (char_length(dispute_reason) <= 1000),
  payment_reference    text, -- reserved for a future payment integration; unused in v1
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint transactions_distinct_parties check (buyer_id <> seller_id),
  constraint transactions_completed_confirmed check (
    status <> 'completed' or (buyer_confirmed_at is not null and seller_confirmed_at is not null)
  )
);
create unique index transactions_one_open_per_listing on public.transactions (listing_id)
  where status in ('reserved', 'arrangement_pending', 'disputed');
create index transactions_buyer_idx on public.transactions (buyer_id, created_at desc);
create index transactions_seller_idx on public.transactions (seller_id, created_at desc);
create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Notifications and push tokens
-- -----------------------------------------------------------------------------
create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  category    public.notification_category not null,
  title       text not null check (char_length(title) <= 120),
  body        text not null check (char_length(body) <= 300),
  data        jsonb not null default '{}'::jsonb, -- {"href": "/chat/<id>"} etc.
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.push_tokens (
  token         text primary key check (char_length(token) <= 200),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  platform      text not null check (platform in ('ios', 'android')),
  last_seen_at  timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

-- =============================================================================
-- Internal helpers (not executable by clients)
-- =============================================================================

-- Creates a notification if the recipient's preferences allow that category.
create or replace function public.notify_user(
  _user_id uuid, _category public.notification_category, _title text, _body text, _data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _allowed boolean;
begin
  select case _category
           when 'messages' then p.messages
           when 'offers' then p.offers
           when 'transactions' then p.transactions
           when 'reviews' then p.reviews
           else true
         end
    into _allowed
    from public.notification_preferences p
   where p.user_id = _user_id;

  if coalesce(_allowed, true) then
    insert into public.notifications (user_id, category, title, body, data)
    values (_user_id, _category, left(_title, 120), left(_body, 300), _data);
  end if;
end;
$$;

-- Appends a message and updates the conversation summary. Callers check permissions.
create or replace function public.append_message(
  _conversation_id uuid, _sender_id uuid, _kind public.message_kind,
  _body text default null, _image_path text default null, _offer_id uuid default null
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  _m public.messages;
  _preview text;
begin
  insert into public.messages (conversation_id, sender_id, kind, body, image_path, offer_id)
  values (_conversation_id, _sender_id, _kind, _body, _image_path, _offer_id)
  returning * into _m;

  _preview := case _kind
                when 'image' then '📷 Photo'
                when 'offer' then coalesce(_body, 'Offer')
                else left(regexp_replace(_body, '\s+', ' ', 'g'), 120)
              end;

  update public.conversations c
     set last_message_at = _m.created_at,
         last_message_preview = _preview,
         last_message_sender_id = _sender_id,
         buyer_last_read_at = case when _sender_id = c.buyer_id then _m.created_at else c.buyer_last_read_at end,
         seller_last_read_at = case when _sender_id = c.seller_id then _m.created_at else c.seller_last_read_at end
   where c.id = _conversation_id;

  return _m;
end;
$$;

create or replace function public.display_name_of(_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(display_name, ''), '@' || username, 'A Pickle Hub user') from public.profiles where id = _user_id;
$$;

create or replace function public.format_php(_amount numeric)
returns text
language sql
stable
set search_path = ''
as $$
  select '₱' || btrim(to_char(_amount, 'FM999,999,990.' || case when _amount = trunc(_amount) then '' else '00' end), '.');
$$;

-- Ensures the caller is an active, signed-in user.
create or replace function public.require_active_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
begin
  if _uid is null then
    raise exception 'Please sign in to continue' using errcode = '42501';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account is suspended, so you can''t do this right now.' using errcode = 'P0001';
  end if;
  return _uid;
end;
$$;

-- =============================================================================
-- Conversations and messages
-- =============================================================================

-- Opens (or returns) the caller's thread with the seller about a listing.
create or replace function public.get_or_create_conversation(_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public.require_active_user();
  _l public.listings;
  _id uuid;
begin
  select * into _l from public.listings where id = _listing_id;
  if not found or _l.status not in ('active', 'reserved', 'sold')
     or not exists (select 1 from public.profiles where id = _l.seller_id and status = 'active') then
    raise exception 'This listing is no longer available' using errcode = 'P0001';
  end if;
  if _l.seller_id = _uid then
    raise exception 'You can''t message yourself about your own listing' using errcode = 'P0001';
  end if;
  if public.is_blocked_between(_uid, _l.seller_id) then
    raise exception 'You can''t message this user' using errcode = 'P0001';
  end if;

  select id into _id from public.conversations
   where listing_id = _listing_id and buyer_id = _uid and seller_id = _l.seller_id;
  if found then
    return _id;
  end if;

  if (select count(*) from public.conversations where buyer_id = _uid and created_at > now() - interval '24 hours') >= 50 then
    raise exception 'You have started too many conversations today. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  insert into public.conversations (listing_id, buyer_id, seller_id)
  values (_listing_id, _uid, _l.seller_id)
  on conflict do nothing
  returning id into _id;

  if _id is null then -- created concurrently
    select id into _id from public.conversations
     where listing_id = _listing_id and buyer_id = _uid and seller_id = _l.seller_id;
  end if;
  return _id;
end;
$$;

create or replace function public.send_message(_conversation_id uuid, _body text default null, _image_path text default null)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public.require_active_user();
  _c public.conversations;
  _other uuid;
  _body_clean text := nullif(btrim(coalesce(_body, '')), '');
  _m public.messages;
begin
  select * into _c from public.conversations where id = _conversation_id;
  if not found or _uid not in (_c.buyer_id, _c.seller_id) then
    raise exception 'Conversation not found' using errcode = 'P0001';
  end if;
  _other := case when _uid = _c.buyer_id then _c.seller_id else _c.buyer_id end;

  if public.is_blocked_between(_uid, _other) then
    raise exception 'You can''t message this user' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where id = _other and status = 'active') then
    raise exception 'This user can''t receive messages right now' using errcode = 'P0001';
  end if;

  if (_body_clean is null) = (_image_path is null) then
    raise exception 'Send either a message or a photo' using errcode = 'P0001';
  end if;
  if char_length(_body_clean) > 2000 then
    raise exception 'Messages can be up to 2000 characters' using errcode = 'P0001';
  end if;
  if _image_path is not null and (
       _image_path not like _conversation_id::text || '/' || _uid::text || '/%'
       or _image_path like '%..%'
       or not exists (select 1 from storage.objects o where o.bucket_id = 'message-images' and o.name = _image_path)
     ) then
    raise exception 'Invalid photo' using errcode = 'P0001';
  end if;

  if (select count(*) from public.messages where sender_id = _uid and created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.messages where sender_id = _uid and created_at > now() - interval '24 hours') >= 1000 then
    raise exception 'You are sending messages too quickly. Please wait a moment.' using errcode = 'P0001';
  end if;

  _m := public.append_message(
    _conversation_id, _uid,
    case when _image_path is null then 'text'::public.message_kind else 'image'::public.message_kind end,
    _body_clean, _image_path
  );

  perform public.notify_user(
    _other, 'messages', public.display_name_of(_uid),
    coalesce(left(_body_clean, 140), 'Sent you a photo'),
    jsonb_build_object('href', '/chat/' || _conversation_id, 'conversation_id', _conversation_id)
  );
  return _m;
end;
$$;

create or replace function public.mark_conversation_read(_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
begin
  update public.conversations
     set buyer_last_read_at = case when buyer_id = _uid then clock_timestamp() else buyer_last_read_at end,
         seller_last_read_at = case when seller_id = _uid then clock_timestamp() else seller_last_read_at end
   where id = _conversation_id and _uid in (buyer_id, seller_id);

  -- Message notifications for this thread are now read too.
  update public.notifications
     set read_at = now()
   where user_id = _uid and read_at is null and category = 'messages'
     and data ->> 'conversation_id' = _conversation_id::text;
end;
$$;

-- Inbox rows for the caller (security invoker: RLS applies).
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
security invoker
set search_path = ''
as $$
  select
    c.id,
    c.listing_id,
    l.title,
    l.status,
    l.price_php,
    (select li.storage_path from public.listing_images li where li.listing_id = l.id order by li.position limit 1),
    case when c.buyer_id = (select auth.uid()) then 'buyer'::public.offer_party else 'seller'::public.offer_party end,
    p.id,
    p.username,
    p.display_name,
    p.avatar_path,
    c.last_message_at,
    c.last_message_preview,
    c.last_message_sender_id,
    case when c.buyer_id = (select auth.uid()) then c.seller_last_read_at else c.buyer_last_read_at end,
    (select count(*)::int from public.messages m
      where m.conversation_id = c.id
        and m.sender_id is distinct from (select auth.uid())
        and m.created_at > case when c.buyer_id = (select auth.uid()) then c.buyer_last_read_at else c.seller_last_read_at end)
  from public.conversations c
  left join public.listings l on l.id = c.listing_id
  join public.profiles p on p.id = case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
  where c.last_message_at is not null
  order by c.last_message_at desc
  limit 200;
$$;

-- Badge counts: unread chat messages and unread (non-message) notifications.
create or replace function public.my_unread_counts()
returns table (messages integer, notifications integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select count(*)::int from public.messages m
       join public.conversations c on c.id = m.conversation_id
      where m.sender_id is distinct from (select auth.uid())
        and m.created_at > case when c.buyer_id = (select auth.uid()) then c.buyer_last_read_at else c.seller_last_read_at end),
    (select count(*)::int from public.notifications n
      where n.user_id = (select auth.uid()) and n.read_at is null and n.category <> 'messages');
$$;

-- =============================================================================
-- Offers
-- =============================================================================

create or replace function public.make_offer(_listing_id uuid, _amount numeric)
returns public.offers
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public.require_active_user();
  _l public.listings;
  _conversation_id uuid;
  _o public.offers;
begin
  select * into _l from public.listings where id = _listing_id;
  if not found or _l.status <> 'active'
     or not exists (select 1 from public.profiles where id = _l.seller_id and status = 'active') then
    raise exception 'This listing isn''t accepting offers' using errcode = 'P0001';
  end if;
  if _l.seller_id = _uid then
    raise exception 'You can''t make an offer on your own listing' using errcode = 'P0001';
  end if;
  if public.is_blocked_between(_uid, _l.seller_id) then
    raise exception 'You can''t make offers to this user' using errcode = 'P0001';
  end if;

  _amount := round(_amount, 2);
  if _amount is null or _amount < 1 then
    raise exception 'Minimum offer is ₱1' using errcode = 'P0001';
  end if;
  if _amount > _l.price_php then
    raise exception 'Your offer can''t be higher than the listed price' using errcode = 'P0001';
  end if;
  if not _l.is_negotiable and _amount <> _l.price_php then
    raise exception 'This seller only accepts the listed price' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.offers where listing_id = _listing_id and buyer_id = _uid and status = 'pending') then
    raise exception 'You already have an open offer on this listing' using errcode = 'P0001';
  end if;
  if (select count(*) from public.offers where buyer_id = _uid and made_by = 'buyer' and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You have made too many offers today. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  _conversation_id := public.get_or_create_conversation(_listing_id);

  insert into public.offers (listing_id, conversation_id, buyer_id, seller_id, made_by, amount_php)
  values (_listing_id, _conversation_id, _uid, _l.seller_id, 'buyer', _amount)
  returning * into _o;

  perform public.append_message(_conversation_id, _uid, 'offer', 'Offered ' || public.format_php(_amount), null, _o.id);
  perform public.notify_user(
    _l.seller_id, 'offers', 'New offer: ' || public.format_php(_amount),
    public.display_name_of(_uid) || ' made an offer on ' || _l.title,
    jsonb_build_object('href', '/chat/' || _conversation_id, 'offer_id', _o.id)
  );
  return _o;
end;
$$;

-- Cancels every pending offer on a listing (used when it becomes unavailable).
create or replace function public.cancel_pending_offers(_listing_id uuid, _except uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _o record;
begin
  for _o in
    update public.offers o
       set status = 'cancelled', responded_at = now()
      from public.listings l
     where o.listing_id = _listing_id and l.id = o.listing_id and o.status = 'pending'
       and o.id is distinct from _except
    returning o.id, o.buyer_id, o.conversation_id, l.title
  loop
    perform public.append_message(_o.conversation_id, null, 'system', 'This item is no longer available, so the open offer was cancelled.');
    perform public.notify_user(
      _o.buyer_id, 'offers', 'Offer cancelled',
      _o.title || ' is no longer available.',
      jsonb_build_object('href', '/chat/' || _o.conversation_id, 'offer_id', _o.id)
    );
  end loop;
end;
$$;

-- _action: accept | decline | counter | withdraw. Returns the transaction id when accepted.
create or replace function public.respond_to_offer(_offer_id uuid, _action text, _counter_amount numeric default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public.require_active_user();
  _o public.offers;
  _l public.listings;
  _role public.offer_party;
  _recipient uuid;
  _maker uuid;
  _tx_id uuid;
  _new public.offers;
  _href jsonb;
begin
  -- Lock the listing first (same order as every other writer), then the offer.
  select l.* into _l from public.listings l join public.offers o on o.listing_id = l.id where o.id = _offer_id for update of l;
  select * into _o from public.offers where id = _offer_id for update;
  if not found or _uid not in (_o.buyer_id, _o.seller_id) then
    raise exception 'Offer not found' using errcode = 'P0001';
  end if;

  _role := case when _uid = _o.buyer_id then 'buyer'::public.offer_party else 'seller'::public.offer_party end;
  _maker := case when _o.made_by = 'buyer' then _o.buyer_id else _o.seller_id end;
  _recipient := case when _o.made_by = 'buyer' then _o.seller_id else _o.buyer_id end;
  _href := jsonb_build_object('href', '/chat/' || _o.conversation_id, 'offer_id', _o.id);

  if _o.status = 'pending' and _o.expires_at <= now() then
    -- The scheduled job marks it expired and tells the maker.
    raise exception 'This offer has expired' using errcode = 'P0001';
  end if;
  if _o.status <> 'pending' then
    raise exception 'This offer is no longer open' using errcode = 'P0001';
  end if;
  if public.is_blocked_between(_o.buyer_id, _o.seller_id) then
    raise exception 'You can''t respond to this offer' using errcode = 'P0001';
  end if;

  if _action = 'withdraw' then
    if _uid <> _maker then
      raise exception 'Only the person who made the offer can withdraw it' using errcode = 'P0001';
    end if;
    update public.offers set status = 'withdrawn', responded_at = now() where id = _offer_id;
    perform public.append_message(_o.conversation_id, null, 'system', public.display_name_of(_uid) || ' withdrew the offer of ' || public.format_php(_o.amount_php) || '.');
    perform public.notify_user(_recipient, 'offers', 'Offer withdrawn', public.display_name_of(_uid) || ' withdrew their offer on ' || _l.title, _href);
    return null;
  end if;

  if _uid <> _recipient then
    raise exception 'You can''t respond to your own offer' using errcode = 'P0001';
  end if;

  if _action = 'decline' then
    update public.offers set status = 'declined', responded_at = now() where id = _offer_id;
    perform public.append_message(_o.conversation_id, null, 'system', public.display_name_of(_uid) || ' declined the offer of ' || public.format_php(_o.amount_php) || '.');
    perform public.notify_user(_maker, 'offers', 'Offer declined', 'Your offer of ' || public.format_php(_o.amount_php) || ' on ' || _l.title || ' was declined.', _href);
    return null;
  end if;

  if _action = 'counter' then
    if _role <> 'seller' then
      raise exception 'Only sellers can make counteroffers. Decline and make a new offer instead.' using errcode = 'P0001';
    end if;
    if _l.status <> 'active' then
      raise exception 'This listing isn''t accepting offers' using errcode = 'P0001';
    end if;
    _counter_amount := round(_counter_amount, 2);
    if _counter_amount is null or _counter_amount < 1 or _counter_amount > _l.price_php then
      raise exception 'Counteroffers must be between ₱1 and the listed price' using errcode = 'P0001';
    end if;
    if _counter_amount = _o.amount_php then
      raise exception 'To agree to this amount, accept the offer instead' using errcode = 'P0001';
    end if;

    update public.offers set status = 'countered', responded_at = now() where id = _offer_id;
    insert into public.offers (listing_id, conversation_id, buyer_id, seller_id, parent_offer_id, made_by, amount_php)
    values (_o.listing_id, _o.conversation_id, _o.buyer_id, _o.seller_id, _o.id, 'seller', _counter_amount)
    returning * into _new;
    perform public.append_message(_o.conversation_id, _uid, 'offer', 'Countered with ' || public.format_php(_counter_amount), null, _new.id);
    perform public.notify_user(
      _o.buyer_id, 'offers', 'Counteroffer: ' || public.format_php(_counter_amount),
      public.display_name_of(_uid) || ' countered your offer on ' || _l.title,
      jsonb_build_object('href', '/chat/' || _o.conversation_id, 'offer_id', _new.id)
    );
    return null;
  end if;

  if _action = 'accept' then
    if _l.status <> 'active' then
      raise exception 'This item is no longer available' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.profiles where id = _maker and status = 'active') then
      raise exception 'This user can''t complete a deal right now' using errcode = 'P0001';
    end if;

    update public.offers set status = 'accepted', responded_at = now() where id = _offer_id;
    insert into public.transactions (listing_id, offer_id, conversation_id, buyer_id, seller_id, agreed_price_php)
    values (_o.listing_id, _o.id, _o.conversation_id, _o.buyer_id, _o.seller_id, _o.amount_php)
    returning id into _tx_id;
    update public.listings set status = 'reserved' where id = _o.listing_id;
    perform public.cancel_pending_offers(_o.listing_id, _o.id);

    perform public.append_message(
      _o.conversation_id, null, 'system',
      'Offer of ' || public.format_php(_o.amount_php) || ' accepted. The item is reserved. Agree on a safe meetup or delivery, then both confirm once the deal is done.'
    );
    perform public.notify_user(
      _maker, 'transactions', 'Offer accepted!',
      'Your ' || public.format_php(_o.amount_php) || ' offer on ' || _l.title || ' was accepted. Arrange the handover.',
      jsonb_build_object('href', '/transaction/' || _tx_id, 'transaction_id', _tx_id)
    );
    return _tx_id;
  end if;

  raise exception 'Unknown action' using errcode = 'P0001';
end;
$$;

create or replace function public.expire_stale_offers()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  _o record;
  _n integer := 0;
begin
  for _o in
    update public.offers o
       set status = 'expired', responded_at = now()
      from public.listings l
     where o.status = 'pending' and o.expires_at <= now() and l.id = o.listing_id
    returning o.id, o.conversation_id, o.amount_php, l.title,
              case when o.made_by = 'buyer' then o.buyer_id else o.seller_id end as maker
  loop
    _n := _n + 1;
    perform public.append_message(_o.conversation_id, null, 'system', 'The offer of ' || public.format_php(_o.amount_php) || ' expired.');
    perform public.notify_user(
      _o.maker, 'offers', 'Offer expired',
      'Your offer of ' || public.format_php(_o.amount_php) || ' on ' || _o.title || ' expired without a response.',
      jsonb_build_object('href', '/chat/' || _o.conversation_id, 'offer_id', _o.id)
    );
  end loop;
  return _n;
end;
$$;

-- =============================================================================
-- Transactions
-- =============================================================================

create or replace function public.lock_my_transaction(_transaction_id uuid)
returns public.transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := public.require_active_user();
  _t public.transactions;
begin
  -- Listing first, then the transaction (consistent lock order).
  perform 1 from public.listings l join public.transactions t on t.listing_id = l.id where t.id = _transaction_id for update of l;
  select * into _t from public.transactions where id = _transaction_id for update;
  if not found or _uid not in (_t.buyer_id, _t.seller_id) then
    raise exception 'Deal not found' using errcode = 'P0001';
  end if;
  return _t;
end;
$$;

create or replace function public.update_transaction_arrangement(
  _transaction_id uuid, _method public.transaction_method, _details text default null, _meetup_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _t public.transactions := public.lock_my_transaction(_transaction_id);
  _uid uuid := (select auth.uid());
  _other uuid := case when _uid = _t.buyer_id then _t.seller_id else _t.buyer_id end;
begin
  if _t.status not in ('reserved', 'arrangement_pending') then
    raise exception 'This deal can no longer be changed' using errcode = 'P0001';
  end if;
  if _method is null then
    raise exception 'Choose how the item will be handed over' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(_details, ''))) > 500 then
    raise exception 'Details can be up to 500 characters' using errcode = 'P0001';
  end if;

  update public.transactions
     set status = 'arrangement_pending', method = _method,
         meetup_details = nullif(btrim(coalesce(_details, '')), ''), meetup_at = _meetup_at,
         -- Changing the plan resets confirmations so nobody confirms an outdated arrangement.
         buyer_confirmed_at = null, seller_confirmed_at = null
   where id = _transaction_id;

  if _t.conversation_id is not null then
    perform public.append_message(_t.conversation_id, null, 'system', public.display_name_of(_uid) || ' updated the handover details.');
  end if;
  perform public.notify_user(_other, 'transactions', 'Handover details updated',
    public.display_name_of(_uid) || ' updated the meetup or delivery details.',
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
end;
$$;

create or replace function public.confirm_transaction(_transaction_id uuid)
returns public.transaction_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  _t public.transactions := public.lock_my_transaction(_transaction_id);
  _uid uuid := (select auth.uid());
  _other uuid := case when _uid = _t.buyer_id then _t.seller_id else _t.buyer_id end;
begin
  if _t.status not in ('reserved', 'arrangement_pending') then
    raise exception 'This deal can no longer be confirmed' using errcode = 'P0001';
  end if;

  update public.transactions
     set buyer_confirmed_at = case when _uid = buyer_id then coalesce(buyer_confirmed_at, now()) else buyer_confirmed_at end,
         seller_confirmed_at = case when _uid = seller_id then coalesce(seller_confirmed_at, now()) else seller_confirmed_at end
   where id = _transaction_id
  returning * into _t;

  if _t.buyer_confirmed_at is not null and _t.seller_confirmed_at is not null then
    update public.transactions set status = 'completed', completed_at = now() where id = _transaction_id;
    update public.listings set status = 'sold' where id = _t.listing_id;
    if _t.conversation_id is not null then
      perform public.append_message(_t.conversation_id, null, 'system', 'Both of you confirmed the deal. It''s complete.');
    end if;
    perform public.notify_user(_t.buyer_id, 'transactions', 'Deal completed', 'Both of you confirmed. Thanks for using Pickle Hub!',
      jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
    perform public.notify_user(_t.seller_id, 'transactions', 'Deal completed', 'Both of you confirmed. The item is marked as sold.',
      jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
    return 'completed';
  end if;

  perform public.notify_user(_other, 'transactions', 'Waiting for your confirmation',
    public.display_name_of(_uid) || ' confirmed the deal is done. Confirm once you''ve completed the handover.',
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
  return _t.status;
end;
$$;

create or replace function public.cancel_transaction(_transaction_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _t public.transactions := public.lock_my_transaction(_transaction_id);
  _uid uuid := (select auth.uid());
  _other uuid := case when _uid = _t.buyer_id then _t.seller_id else _t.buyer_id end;
begin
  if _t.status not in ('reserved', 'arrangement_pending') then
    raise exception 'This deal can no longer be cancelled' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(_reason, ''))) < 3 then
    raise exception 'Tell the other person why you''re cancelling' using errcode = 'P0001';
  end if;

  update public.transactions
     set status = 'cancelled', cancelled_by = _uid, cancel_reason = left(btrim(_reason), 500)
   where id = _transaction_id;
  update public.offers set status = 'cancelled', responded_at = now() where id = _t.offer_id and status = 'accepted';
  update public.listings set status = 'active' where id = _t.listing_id and status = 'reserved';

  if _t.conversation_id is not null then
    perform public.append_message(_t.conversation_id, null, 'system',
      public.display_name_of(_uid) || ' cancelled the deal: ' || left(btrim(_reason), 200));
  end if;
  perform public.notify_user(_other, 'transactions', 'Deal cancelled',
    public.display_name_of(_uid) || ' cancelled the deal. Reason: ' || left(btrim(_reason), 150),
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
end;
$$;

create or replace function public.dispute_transaction(_transaction_id uuid, _reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _t public.transactions := public.lock_my_transaction(_transaction_id);
  _uid uuid := (select auth.uid());
  _other uuid := case when _uid = _t.buyer_id then _t.seller_id else _t.buyer_id end;
begin
  if _t.status not in ('reserved', 'arrangement_pending') then
    raise exception 'This deal can''t be disputed now' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(_reason, ''))) < 10 then
    raise exception 'Describe the problem in at least 10 characters' using errcode = 'P0001';
  end if;

  update public.transactions
     set status = 'disputed', disputed_by = _uid, dispute_reason = left(btrim(_reason), 1000)
   where id = _transaction_id;

  if _t.conversation_id is not null then
    perform public.append_message(_t.conversation_id, null, 'system',
      public.display_name_of(_uid) || ' reported a problem with this deal. It is on hold and flagged for the Pickle Hub team.');
  end if;
  perform public.notify_user(_other, 'transactions', 'Problem reported',
    public.display_name_of(_uid) || ' reported a problem with your deal. It is on hold and flagged for the Pickle Hub team.',
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
end;
$$;

-- Sellers can't change a listing's status by hand while a deal is open, and
-- taking a listing off the market cancels its pending offers.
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

  if exists (select 1 from public.transactions
              where listing_id = _listing_id and status in ('reserved', 'arrangement_pending', 'disputed')) then
    raise exception 'This listing has an open deal. Manage it from the deal screen.' using errcode = 'P0001';
  end if;

  if not (
    (_l.status = 'active' and _status in ('reserved', 'sold', 'archived'))
    or (_l.status = 'reserved' and _status in ('active', 'sold'))
  ) then
    raise exception 'A % listing cannot be marked %', _l.status, _status using errcode = 'P0001';
  end if;

  update public.listings set status = _status where id = _listing_id;
  if _status <> 'active' then
    perform public.cancel_pending_offers(_listing_id);
  end if;
end;
$$;

-- =============================================================================
-- Notifications and push tokens
-- =============================================================================

create or replace function public.mark_notifications_read(_ids uuid[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
     set read_at = now()
   where user_id = (select auth.uid()) and read_at is null
     and (_ids is null or id = any (_ids));
$$;

-- A device token belongs to whoever is signed in on that device now.
create or replace function public.register_push_token(_token text, _platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _uid uuid := (select auth.uid());
begin
  if _uid is null then
    raise exception 'Please sign in to continue' using errcode = '42501';
  end if;
  if _token is null or _token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$' then
    raise exception 'Invalid push token' using errcode = 'P0001';
  end if;
  if _platform not in ('ios', 'android') then
    raise exception 'Invalid platform' using errcode = 'P0001';
  end if;
  insert into public.push_tokens (token, user_id, platform, last_seen_at)
  values (_token, _uid, _platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
end;
$$;

create or replace function public.unregister_push_token(_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = _token and user_id = (select auth.uid());
$$;

-- Sends new notifications to the `send-push` Edge Function.
-- Configure per environment with Vault secrets (see docs/push-notifications.md):
--   push_function_url    e.g. https://<project>.supabase.co/functions/v1/send-push
--   push_function_secret shared secret the function checks
-- Without them, notifications are in-app only. Failures never block the insert.
create or replace function public.dispatch_push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  _url text;
  _secret text;
begin
  if not exists (select 1 from public.push_tokens where user_id = new.user_id) then
    return null;
  end if;
  select decrypted_secret into _url from vault.decrypted_secrets where name = 'push_function_url';
  select decrypted_secret into _secret from vault.decrypted_secrets where name = 'push_function_secret';
  if _url is null or _secret is null then
    return null;
  end if;
  perform net.http_post(
    url := _url,
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', _secret),
    timeout_milliseconds := 5000
  );
  return null;
exception when others then
  raise warning 'push dispatch failed: %', sqlerrm;
  return null;
end;
$$;

create trigger notifications_dispatch_push after insert on public.notifications
  for each row execute function public.dispatch_push_notification();

-- =============================================================================
-- Privileges: read-only tables for clients; all writes via functions.
-- =============================================================================
grant select on public.conversations, public.messages, public.offers, public.transactions,
                public.notifications, public.push_tokens, public.blocked_users to authenticated;
grant insert (blocked_id) on public.blocked_users to authenticated;
-- The send-push Edge Function (service role) only needs these.
grant select on public.notifications to service_role;
grant select, delete on public.push_tokens to service_role;
grant delete on public.blocked_users to authenticated;

grant execute on function
  public.is_blocked_between(uuid, uuid),
  public.is_conversation_participant(uuid),
  public.get_or_create_conversation(uuid),
  public.send_message(uuid, text, text),
  public.mark_conversation_read(uuid),
  public.list_my_conversations(),
  public.my_unread_counts(),
  public.make_offer(uuid, numeric),
  public.respond_to_offer(uuid, text, numeric),
  public.update_transaction_arrangement(uuid, public.transaction_method, text, timestamptz),
  public.confirm_transaction(uuid),
  public.cancel_transaction(uuid, text),
  public.dispute_transaction(uuid, text),
  public.mark_notifications_read(uuid[]),
  public.register_push_token(text, text),
  public.unregister_push_token(text),
  public.format_php(numeric)
to authenticated;
-- Internal: notify_user, append_message, display_name_of, require_active_user,
-- cancel_pending_offers, expire_stale_offers, lock_my_transaction,
-- dispatch_push_notification stay non-executable for clients.

-- =============================================================================
-- RLS
-- =============================================================================
alter table public.blocked_users enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.offers enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;

create policy "Users see their own blocks"
  on public.blocked_users for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "Users block others"
  on public.blocked_users for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "Users unblock"
  on public.blocked_users for delete to authenticated
  using (blocker_id = (select auth.uid()));

create policy "Participants read their conversations"
  on public.conversations for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

create policy "Participants read messages"
  on public.messages for select to authenticated
  using ((select public.is_conversation_participant(conversation_id)));

create policy "Parties read their offers"
  on public.offers for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));

create policy "Parties and moderators read transactions"
  on public.transactions for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id) or (select public.is_moderator()));

create policy "Users read their notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users read their push tokens"
  on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));

-- =============================================================================
-- Storage: private message images at <conversation_id>/<sender_id>/<file>
-- Served through signed URLs only.
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('message-images', 'message-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Parses the path safely (non-UUID folders simply don't match).
create or replace function public.can_access_message_image(_name text, _for_upload boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  _parts text[] := storage.foldername(_name);
  _conversation_id uuid;
begin
  if _parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  _conversation_id := _parts[1]::uuid;
  if not public.is_conversation_participant(_conversation_id) then
    return false;
  end if;
  if _for_upload then
    return _parts[2] = (select auth.uid())::text and public.is_active_user();
  end if;
  return true;
end;
$$;
grant execute on function public.can_access_message_image(text, boolean) to authenticated;

create policy "Participants read message images"
  on storage.objects for select to authenticated
  using (bucket_id = 'message-images' and public.can_access_message_image(name, false));

create policy "Participants upload message images into their own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'message-images' and public.can_access_message_image(name, true));

-- =============================================================================
-- Realtime: RLS-filtered change feeds for chat, inbox and badges.
-- =============================================================================
alter publication supabase_realtime add table public.messages, public.conversations, public.offers,
  public.transactions, public.notifications;

-- =============================================================================
-- Scheduled jobs (pg_cron)
-- =============================================================================
select cron.schedule('expire-stale-offers', '*/15 * * * *', $$select public.expire_stale_offers()$$);
select cron.schedule('prune-old-notifications', '30 3 * * *',
  $$delete from public.notifications where created_at < now() - interval '90 days'$$);
