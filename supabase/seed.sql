-- =============================================================================
-- DEVELOPMENT-ONLY SEED DATA — applied by `supabase db reset` on the LOCAL stack.
-- NEVER run against a hosted/production project (`supabase db push` does not
-- apply this file). Reference data (locations, categories, brands) lives in
-- migrations instead, because production needs it too.
--
-- Test accounts (password for all: PickleHub123):
--   admin@picklehub.test   — administrator
--   seller@picklehub.test  — regular user (Quezon City)
--   buyer@picklehub.test   — regular user (City of Makati)
-- =============================================================================

do $$
declare
  _users constant jsonb := '[
    {"id":"00000000-0000-4000-8000-000000000001","email":"admin@picklehub.test","username":"ph_admin","name":"Pickle Hub Admin","place":"City of Pasig"},
    {"id":"00000000-0000-4000-8000-000000000002","email":"seller@picklehub.test","username":"dink_master","name":"Dev Seller","place":"Quezon City"},
    {"id":"00000000-0000-4000-8000-000000000003","email":"buyer@picklehub.test","username":"kitchen_queen","name":"Dev Buyer","place":"City of Makati"}
  ]';
  _u jsonb;
begin
  for _u in select * from jsonb_array_elements(_users) loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', (_u->>'id')::uuid, 'authenticated', 'authenticated',
      _u->>'email', extensions.crypt('PickleHub123', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), (_u->>'id')::uuid, _u->>'id',
      jsonb_build_object('sub', _u->>'id', 'email', _u->>'email', 'email_verified', true),
      'email', now(), now(), now()
    );

    -- handle_new_user() already created the profile row; complete it.
    update public.profiles
       set username = _u->>'username',
           display_name = _u->>'name',
           location_id = (select id from public.locations where name = _u->>'place' limit 1)
     where id = (_u->>'id')::uuid;
  end loop;

  insert into public.user_roles (user_id, role) values ('00000000-0000-4000-8000-000000000001', 'admin');
end;
$$;

-- -----------------------------------------------------------------------------
-- DEV listings (no photos — cards show a placeholder). Inserted as postgres,
-- so they bypass publish_listing()'s photo requirement. Local testing only.
-- -----------------------------------------------------------------------------
insert into public.listings
  (seller_id, category_id, brand_id, model, title, description, price_php, is_negotiable, condition,
   attributes, location_id, delivery_options, status, is_featured, published_at)
select '00000000-0000-4000-8000-000000000002'::uuid, c.id, b.id, v.model, v.title, v.descr, v.price, v.nego,
       v.cond::public.listing_condition, v.attrs::jsonb,
       (select id from public.locations where name = v.place limit 1),
       v.delivery, 'active', v.featured, now() - (v.age || ' hours')::interval
from (values
  ('paddles', 'Selkirk', 'Vanguard Power Air', 'DEV · Selkirk Vanguard Power Air paddle', 'Used for one season, no edge damage.', 9500, true, 'good',
   '{"core_thickness":16,"face_material":"Carbon fiber","weight":7.9,"grip_size":"4 1/4\""}', 'Quezon City', array['meetup','courier'], true, 2),
  ('paddles', 'JOOLA', 'Perseus 16mm', 'DEV · JOOLA Perseus 16mm', 'Like new, comes with cover.', 11800, false, 'like_new',
   '{"core_thickness":16,"face_material":"Carbon fiber","shape":"Elongated"}', 'City of Makati', array['meetup','pickup'], false, 5),
  ('balls', 'Franklin', 'X-40', 'DEV · Franklin X-40 outdoor balls (6 pcs)', 'Sealed pack.', 950, false, 'brand_new',
   '{"ball_type":"Outdoor","quantity":6}', 'Quezon City', array['meetup','courier'], false, 8),
  ('shoes', 'ASICS', 'Gel-Renma', 'DEV · ASICS Gel-Renma court shoes', 'Worn 5 times, US 9.', 3200, true, 'like_new',
   '{"shoe_size":9,"fit":"Men''s","court_type":"All-court"}', 'City of Pasig', array['meetup'], true, 20),
  ('bags', 'HEAD', 'Pro Backpack', 'DEV · HEAD tournament backpack', 'Fits 4 paddles.', 2100, true, 'good',
   '{"bag_type":"Backpack","paddle_capacity":4}', 'Quezon City', array['meetup','courier'], false, 30),
  ('paddles', 'Gearbox', 'Pro Power Elongated', 'DEV · Gearbox Pro Power Elongated', 'Some cosmetic scuffs.', 6500, true, 'fair',
   '{"core_thickness":14,"face_material":"Graphite"}', 'City of Cebu', array['courier'], false, 48)
) as v(cat, brand, model, title, descr, price, nego, cond, attrs, place, delivery, featured, age)
join public.categories c on c.slug = v.cat
join public.brands b on b.name = v.brand;

-- -----------------------------------------------------------------------------
-- Local push wiring: the notifications trigger calls the send-push function via
-- the local API gateway. The secret matches supabase/functions/.env.example.
-- Hosted projects set their own values (docs/push-notifications.md).
-- -----------------------------------------------------------------------------
select vault.create_secret('http://supabase_kong_pickle-hub:8000/functions/v1/send-push', 'push_function_url');
select vault.create_secret('local-dev-push-secret', 'push_function_secret');

-- Local storage cleanup wiring (cleanup-orphaned-storage cron job → cleanup-storage).
select vault.create_secret('http://supabase_kong_pickle-hub:8000/functions/v1/cleanup-storage', 'cleanup_function_url');
select vault.create_secret('local-dev-cleanup-secret', 'cleanup_function_secret');
