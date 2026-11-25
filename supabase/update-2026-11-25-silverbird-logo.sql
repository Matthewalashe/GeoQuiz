-- 25 November 2026. Safe to re-run. Silverbird Cinemas Ikeja and Festac show the Silverbird logo.
update public.cms_listings set photos = array_prepend('/images/places/silverbird-cinemas.jpg', coalesce(photos, array[]::text[]))
where id in ('fun-silverbird-ikeja', 'fun-silverbird-festac') and not ('/images/places/silverbird-cinemas.jpg' = any(coalesce(photos, array[]::text[])));
