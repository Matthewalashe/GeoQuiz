-- 14 December 2026. Safe to re-run. No more old pictures of Tafawa Balewa Square.
--   1. The Greater Lagos Countdown gets a new poster with no photo of the square.
--   2. TBS keeps only its newer photos: the Remembrance fountain at night, the horses at the entrance, and the
--      Eyo masquerades at the square. The aerial shots of the empty parade ground and the 2008 bus terminus are gone.

update public.events set image_url = '/images/events/greater-lagos-countdown-2026-new.jpg', updated_at = now()
 where slug = 'greater-lagos-countdown-2026';

update public.cms_listings
   set photos = array['/images/places/lag-tbs-p1.jpg', '/images/places/lag-tbs-p3.jpg', '/images/sites/ext_tbs_image_1.jpg']
 where id = 'lag-tbs';

select (select image_url from public.events where slug = 'greater-lagos-countdown-2026') as countdown,
       (select photos from public.cms_listings where id = 'lag-tbs') as tbs_photos;
