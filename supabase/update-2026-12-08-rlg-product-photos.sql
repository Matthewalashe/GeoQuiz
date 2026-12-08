-- 8 December 2026. Safe to re-run. Every RLG product gets all its pictures from the RLG product brochure
-- (3 or 4 each: the product, close-ups, colours, in use), so people can swipe through them.
-- `image` stays the main picture; `images` holds them all. Names, prices and descriptions are untouched.
with pics(id, list) as (values
  ('rlg-e1',   '["/images/shops/rlg/rlg-e1-1.jpg","/images/shops/rlg/rlg-e1-2.jpg","/images/shops/rlg/rlg-e1-3.jpg"]'::jsonb),
  ('rlg-e2',   '["/images/shops/rlg/rlg-e2-1.jpg","/images/shops/rlg/rlg-e2-2.jpg","/images/shops/rlg/rlg-e2-3.jpg"]'::jsonb),
  ('rlg-e3',   '["/images/shops/rlg/rlg-e3-1.jpg","/images/shops/rlg/rlg-e3-2.jpg","/images/shops/rlg/rlg-e3-3.jpg"]'::jsonb),
  ('rlg-s1',   '["/images/shops/rlg/rlg-s1-1.jpg","/images/shops/rlg/rlg-s1-2.jpg","/images/shops/rlg/rlg-s1-3.jpg"]'::jsonb),
  ('rlg-s2',   '["/images/shops/rlg/rlg-s2-1.jpg","/images/shops/rlg/rlg-s2-2.jpg","/images/shops/rlg/rlg-s2-3.jpg"]'::jsonb),
  ('rlg-s3',   '["/images/shops/rlg/rlg-s3-1.jpg","/images/shops/rlg/rlg-s3-2.jpg","/images/shops/rlg/rlg-s3-3.jpg"]'::jsonb),
  ('rlg-pb1',  '["/images/shops/rlg/rlg-pb1-1.jpg","/images/shops/rlg/rlg-pb1-2.jpg","/images/shops/rlg/rlg-pb1-3.jpg"]'::jsonb),
  ('rlg-pb2',  '["/images/shops/rlg/rlg-pb2-1.jpg","/images/shops/rlg/rlg-pb2-2.jpg","/images/shops/rlg/rlg-pb2-3.jpg"]'::jsonb),
  ('rlg-pb3',  '["/images/shops/rlg/rlg-pb3-1.jpg","/images/shops/rlg/rlg-pb3-2.jpg","/images/shops/rlg/rlg-pb3-3.jpg"]'::jsonb),
  ('rlg-pb4',  '["/images/shops/rlg/rlg-pb4-1.jpg","/images/shops/rlg/rlg-pb4-2.jpg","/images/shops/rlg/rlg-pb4-3.jpg"]'::jsonb),
  ('rlg-nst1', '["/images/shops/rlg/rlg-nst1-1.jpg","/images/shops/rlg/rlg-nst1-2.jpg","/images/shops/rlg/rlg-nst1-3.jpg","/images/shops/rlg/rlg-nst1-4.jpg"]'::jsonb),
  ('rlg-nst2', '["/images/shops/rlg/rlg-nst2-1.jpg","/images/shops/rlg/rlg-nst2-2.jpg","/images/shops/rlg/rlg-nst2-3.jpg","/images/shops/rlg/rlg-nst2-4.jpg"]'::jsonb),
  ('rlg-nst3', '["/images/shops/rlg/rlg-nst3-1.jpg","/images/shops/rlg/rlg-nst3-2.jpg","/images/shops/rlg/rlg-nst3-3.jpg","/images/shops/rlg/rlg-nst3-4.jpg"]'::jsonb),
  ('rlg-nst4', '["/images/shops/rlg/rlg-nst4-1.jpg","/images/shops/rlg/rlg-nst4-2.jpg","/images/shops/rlg/rlg-nst4-3.jpg","/images/shops/rlg/rlg-nst4-4.jpg"]'::jsonb),
  ('rlg-nst5', '["/images/shops/rlg/rlg-nst5-1.jpg","/images/shops/rlg/rlg-nst5-2.jpg","/images/shops/rlg/rlg-nst5-3.jpg","/images/shops/rlg/rlg-nst5-4.jpg"]'::jsonb)
)
update public.business_listings b
   set catalog = (
     select jsonb_agg(case when p.list is not null then e || jsonb_build_object('image', p.list->>0, 'images', p.list) else e end order by t.ord)
       from jsonb_array_elements(b.catalog) with ordinality as t(e, ord)
       left join pics p on p.id = t.e->>'id'
   )
 where b.name in ('RLG Adulawo', 'RLG') and jsonb_typeof(b.catalog) = 'array';

-- each product and how many pictures it now has
select e->>'id' as product, e->>'name' as name, jsonb_array_length(coalesce(e->'images', '[]')) as pictures
  from public.business_listings b, jsonb_array_elements(b.catalog) e
 where b.name in ('RLG Adulawo', 'RLG');
