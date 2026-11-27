-- 27 November 2026. Safe to re-run. Newer photos for the Lagos stadiums, replacing old or wrong ones.
-- Other people's photos, used to promote the venues (owner's call):
--   Teslim Balogun Stadium: Gregori International (the pitch builder), after the 2026 refit, natural grass and new seats
--   Mobolaji Johnson Arena: Google Maps contributor, the refurbished main stand (the old photo showed the tennis courts next door)
--   National Stadium, Surulere: The Gleamer, September 2023, after the pitch and track were redone (the old photo showed the derelict bowl)

update public.cms_listings set photos = array['/images/places/spt-teslim.jpg', '/images/places/spt-teslim-2.jpg'] where id = 'spt-teslim';
update public.cms_listings set photos = array['/images/places/mobolaji-johnson-arena.jpg'] where id = 'osm-w560546942';
update public.cms_listings set photos = array['/images/places/national-stadium-lagos.jpg'] where id = 'osm-w215667109';

notify pgrst, 'reload schema';
