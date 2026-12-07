-- =============================================================================
-- Pickle Hub — Phase 1: avatar storage + profile helpers
-- =============================================================================

-- Public-read avatar bucket. Size and MIME restrictions are enforced by Storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Objects are stored as "<user_id>/<file>"; users may only write inside their own folder.
create policy "Avatar images are publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');

create policy "Users upload avatars to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_active_user())
  );

create policy "Users update their own avatars"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and owner_id = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users delete their own avatars"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and owner_id = (select auth.uid())::text);

-- -----------------------------------------------------------------------------
-- Username availability (used live during profile setup). Returns false for
-- invalid formats so the client cannot probe with junk input.
-- -----------------------------------------------------------------------------
create or replace function public.is_username_available(_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select _username ~ '^[a-z0-9_]{3,24}$'
     and not exists (
       select 1 from public.profiles
       where username = _username::extensions.citext
         and id <> coalesce((select auth.uid()), '00000000-0000-0000-0000-000000000000'::uuid)
     );
$$;

grant execute on function public.is_username_available(text) to authenticated;
