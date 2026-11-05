-- ═══════════════════════════════════════════════════════════════
-- One-off (6 November 2026): tell shop owners how to get into the Marketplace.
-- The Marketplace was empty because owners hadn't added products (or confirmed made in Nigeria).
-- Each owner of an approved shop (not artisans) that isn't in the Marketplace yet gets one in-app
-- notification linking to their shop's product section. Run it once; running it again on the same
-- day sends nothing new (it skips owners who already got it today).
-- ═══════════════════════════════════════════════════════════════

with shops as (
  select b.id, b.name, b.submitted_by as owner, b.verified_brand, b.brand_slug,
         coalesce(b.made_in_nigeria, false) as nigerian,
         exists (
           select 1 from jsonb_array_elements(case when jsonb_typeof(b.catalog::jsonb) = 'array' then b.catalog::jsonb else '[]'::jsonb end) p
           where coalesce(p->>'image', '') <> '' and coalesce(nullif(regexp_replace(p->>'price', '[^0-9.]', '', 'g'), ''), '0')::numeric > 0
         ) as has_products
  from public.business_listings b
  where b.status = 'approved' and coalesce(b.listing_type, '') <> 'handyman' and b.submitted_by is not null
)
insert into public.notifications (user_id, type, title, body, link)
select s.owner, 'listing',
       'Put ' || s.name || ' in the Marketplace',
       case
         when not s.has_products and not s.nigerian then 'Add a product with a photo and price, and confirm it’s made in Nigeria. Shoppers will find it in the Marketplace.'
         when not s.has_products then 'Add a product with a photo and price, and it shows in the Marketplace for shoppers.'
         else 'Confirm what you sell is made in Nigeria, and your products show in the Marketplace.'
       end,
       case when s.verified_brand and s.brand_slug is not null then '/brand/' || s.brand_slug else '/business/' || s.id end || '#catalogue'
from shops s
where not (s.has_products and s.nigerian)
  and not exists (
    select 1 from public.notifications n
    where n.user_id = s.owner and n.title = 'Put ' || s.name || ' in the Marketplace' and n.created_at > now() - interval '1 day'
  );
