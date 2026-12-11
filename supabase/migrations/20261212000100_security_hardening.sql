-- Phase 6a: security hardening.
--   1. pg_net moves out of the public schema (Supabase advisor 0014).
--   2. Storage: guests can no longer list every file in the public buckets.
--   3. sync_listing_images refuses suspended accounts, like every other listing edit.
--   4. confirm_transaction returns a typed value (flagged by `supabase db lint`).
--   5. A daily job removes orphaned storage files through the cleanup-storage Edge Function.

-- =============================================================================
-- 1. pg_net in the extensions schema
-- =============================================================================
-- pg_net can't be moved with ALTER EXTENSION ... SET SCHEMA, so it is recreated. Its
-- functions live in the `net` schema either way, so dispatch_push_notification() (which
-- calls net.http_post at run time) is unaffected. Requests still queued are dropped,
-- which only means a push that was in flight at that moment isn't sent.
drop extension if exists pg_net;
create extension pg_net with schema extensions;

-- =============================================================================
-- 2. Storage: no listing of public buckets
-- =============================================================================
-- Public buckets serve files by URL without any SELECT policy. A SELECT policy open to
-- everyone also lets anyone list every path (including photos on unpublished drafts), so
-- reads through the API are limited to the owner's own folder. Owners still need this to
-- delete their files: Storage checks SELECT as well as DELETE on remove().
drop policy if exists "Avatar images are publicly readable" on storage.objects;
drop policy if exists "Listing images are publicly readable" on storage.objects;

create policy "Users read their own avatar files"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Sellers read their own listing image files"
  on storage.objects for select to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =============================================================================
-- 3. sync_listing_images: suspended accounts can't change listing photos
-- =============================================================================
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
  if not public.is_active_user() then
    raise exception 'Your account is suspended, so you can''t do this right now.' using errcode = 'P0001';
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
-- 4. confirm_transaction: typed return value
-- =============================================================================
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
    return 'completed'::public.transaction_status;
  end if;

  perform public.notify_user(_other, 'transactions', 'Waiting for your confirmation',
    public.display_name_of(_uid) || ' confirmed the deal is done. Confirm once you''ve completed the handover.',
    jsonb_build_object('href', '/transaction/' || _transaction_id, 'transaction_id', _transaction_id));
  return _t.status;
end;
$$;

-- =============================================================================
-- 5. Orphaned storage files
-- =============================================================================
-- A file is orphaned when nothing points at it: the app closed between uploading a photo
-- and saving the listing or sending the message, a replaced avatar failed to delete, or
-- a listing photo was removed (its thumbnail goes with it).
-- Files younger than the grace period are left alone, since they may be mid-save.
-- Storage refuses DELETE from SQL, so the cleanup-storage Edge Function removes them
-- through the Storage API; this function only lists them.
create or replace function public.orphaned_storage_files(_bucket text, _older_than interval default interval '24 hours', _limit integer default 500)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
    from storage.objects o
   where o.bucket_id = _bucket
     and o.created_at < now() - _older_than
     and case _bucket
           -- A thumbnail (<seller>/<listing>/thumbs/<file>) is in use while its photo is.
           when 'listing-images' then not exists (
             select 1 from public.listing_images i
              where i.storage_path = o.name or i.storage_path = replace(o.name, '/thumbs/', '/'))
           when 'avatars'        then not exists (select 1 from public.profiles p where p.avatar_path = o.name)
           when 'message-images' then not exists (select 1 from public.messages m where m.image_path = o.name)
           else false
         end
   order by o.created_at
   limit least(greatest(_limit, 1), 1000);
$$;

revoke all on function public.orphaned_storage_files(text, interval, integer) from public, anon, authenticated;
grant execute on function public.orphaned_storage_files(text, interval, integer) to service_role;

-- Calls the cleanup-storage Edge Function. Same pattern as push: the URL and a shared
-- secret come from Vault (cleanup_function_url, cleanup_function_secret); if either is
-- missing the job does nothing.
create or replace function public.dispatch_storage_cleanup()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  _url text;
  _secret text;
begin
  select decrypted_secret into _url from vault.decrypted_secrets where name = 'cleanup_function_url';
  select decrypted_secret into _secret from vault.decrypted_secrets where name = 'cleanup_function_secret';
  if _url is null or _secret is null then
    return;
  end if;
  perform net.http_post(
    url := _url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cleanup-secret', _secret),
    timeout_milliseconds := 30000
  );
end;
$$;

revoke all on function public.dispatch_storage_cleanup() from public, anon, authenticated;

-- 19:00 UTC is 3:00 AM in the Philippines, a quiet hour.
select cron.schedule('cleanup-orphaned-storage', '0 19 * * *', $$select public.dispatch_storage_cleanup()$$);
