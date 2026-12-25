-- 25 December 2026. Safe to re-run. Nike Art Gallery's pin sat about 5 km east of the gallery; it is on
-- Nike Art Gallery Road, Ikate, Lekki Phase 1 (OpenStreetMap way 363752678).
update public.cms_listings set lat = 6.43152, lng = 3.48189 where id = 'nike-art';
select id, name, lat, lng from public.cms_listings where id = 'nike-art';
