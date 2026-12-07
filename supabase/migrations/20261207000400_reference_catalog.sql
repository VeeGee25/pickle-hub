-- =============================================================================
-- Reference data: categories, category-specific attributes and brands.
-- Production-safe and idempotent. Admins manage these afterwards via the dashboard.
-- =============================================================================

insert into public.categories (slug, name, icon, sort_order) values
  ('paddles',            'Paddles',               'paddle',      10),
  ('balls',              'Balls',                 'ball',        20),
  ('shoes',              'Pickleball Shoes',      'shoe',        30),
  ('bags',               'Bags',                  'bag',         40),
  ('apparel',            'Apparel',               'shirt',       50),
  ('grips',              'Grips & Overgrips',     'grip',        60),
  ('edge-guards',        'Edge Guards',           'shield',      70),
  ('paddle-covers',      'Paddle Covers',         'cover',       80),
  ('nets',               'Nets',                  'net',         90),
  ('court-equipment',    'Court Equipment',       'court',      100),
  ('training-equipment', 'Training Equipment',    'target',     110),
  ('other-accessories',  'Other Accessories',     'more',       120)
on conflict (slug) do update set name = excluded.name, icon = excluded.icon, sort_order = excluded.sort_order;

-- Helper CTE pattern: attributes are keyed by (category slug, attribute key).
with attrs (slug, key, label, type, options, unit, min_value, max_value, is_required, is_filterable, sort_order) as (
  values
    -- Paddles
    ('paddles', 'core_thickness', 'Core thickness', 'number', null::jsonb, 'mm', 8::numeric, 25::numeric, false, true, 10),
    ('paddles', 'face_material', 'Face material', 'select',
      '["Carbon fiber","Fiberglass","Graphite","Kevlar / Aramid","Hybrid","Composite","Wood","Other"]'::jsonb, null, null, null, false, true, 20),
    ('paddles', 'weight', 'Weight', 'number', null, 'oz', 5, 12, false, true, 30),
    ('paddles', 'grip_size', 'Grip size', 'select',
      '["4\"","4 1/8\"","4 1/4\"","4 3/8\"","4 1/2\"","4 5/8\"","Other"]'::jsonb, null, null, null, false, true, 40),
    ('paddles', 'shape', 'Shape', 'select', '["Standard","Hybrid","Elongated","Widebody"]'::jsonb, null, null, null, false, true, 50),
    -- Balls
    ('balls', 'ball_type', 'Indoor / outdoor', 'select', '["Indoor","Outdoor"]'::jsonb, null, null, null, true, true, 10),
    ('balls', 'quantity', 'Quantity', 'number', null, 'pcs', 1, 500, true, false, 20),
    ('balls', 'color', 'Color', 'text', null, null, null, null, false, false, 30),
    -- Shoes
    ('shoes', 'shoe_size', 'Size (US)', 'number', null, 'US', 3, 16, true, true, 10),
    ('shoes', 'fit', 'Fit', 'select', '["Men''s","Women''s","Unisex","Kids"]'::jsonb, null, null, null, false, true, 20),
    ('shoes', 'court_type', 'Court type', 'select', '["Indoor","Outdoor","All-court"]'::jsonb, null, null, null, false, true, 30),
    -- Bags
    ('bags', 'bag_type', 'Bag type', 'select', '["Backpack","Sling","Duffel","Tote","Tournament bag","Other"]'::jsonb, null, null, null, false, true, 10),
    ('bags', 'paddle_capacity', 'Paddle capacity', 'number', null, 'paddles', 1, 12, false, false, 20),
    -- Apparel
    ('apparel', 'apparel_size', 'Size', 'select', '["XS","S","M","L","XL","2XL","3XL"]'::jsonb, null, null, null, true, true, 10),
    ('apparel', 'fit', 'Fit', 'select', '["Men''s","Women''s","Unisex","Kids"]'::jsonb, null, null, null, false, true, 20),
    ('apparel', 'apparel_type', 'Type', 'select', '["Shirt","Shorts","Skirt / Skort","Dress","Jacket","Hat / Visor","Socks","Wristband","Other"]'::jsonb, null, null, null, false, true, 30),
    -- Grips & overgrips
    ('grips', 'grip_type', 'Type', 'select', '["Overgrip","Replacement grip"]'::jsonb, null, null, null, true, true, 10),
    ('grips', 'quantity', 'Quantity', 'number', null, 'pcs', 1, 100, false, false, 20),
    -- Nets
    ('nets', 'net_type', 'Type', 'select', '["Portable","Permanent"]'::jsonb, null, null, null, false, true, 10),
    ('nets', 'regulation_size', 'Regulation size', 'boolean', null, null, null, null, false, false, 20)
)
insert into public.category_attributes
  (category_id, key, label, type, options, unit, min_value, max_value, is_required, is_filterable, sort_order)
select c.id, a.key, a.label, a.type::public.attribute_type, a.options, a.unit, a.min_value, a.max_value,
       a.is_required, a.is_filterable, a.sort_order
from attrs a
join public.categories c on c.slug = a.slug
on conflict (category_id, key) do update
  set label = excluded.label, type = excluded.type, options = excluded.options, unit = excluded.unit,
      min_value = excluded.min_value, max_value = excluded.max_value, is_required = excluded.is_required,
      is_filterable = excluded.is_filterable, sort_order = excluded.sort_order;

-- Common pickleball equipment and footwear brands. Sellers can enter any other
-- brand as free text (listings.brand_other); admins can promote it to this list.
insert into public.brands (name) values
  ('Selkirk'), ('JOOLA'), ('Paddletek'), ('Franklin'), ('Onix'), ('Gamma'), ('HEAD'),
  ('Engage'), ('CRBN'), ('Six Zero'), ('Gearbox'), ('ProKennex'), ('Vatic Pro'), ('Diadem'),
  ('Babolat'), ('Wilson'), ('Electrum'), ('ProLite'), ('Dura'), ('Bread & Butter'),
  ('Yonex'), ('Adidas'), ('ASICS'), ('K-Swiss'), ('Skechers'), ('New Balance'), ('Nike'),
  ('Niupipo'), ('Recess'), ('Ronbus'), ('11SIX24'), ('Volair')
on conflict (name) do nothing;
