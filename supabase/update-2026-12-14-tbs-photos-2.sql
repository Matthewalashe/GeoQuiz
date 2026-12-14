-- 14 December 2026. Safe to re-run. TBS gets a sharp new lead photo (the horses entrance and the stands, from above),
-- and the Greater Lagos Countdown poster is rebuilt on it. The aerial view goes back in second.

update public.events set image_url = '/images/events/greater-lagos-countdown-2026-tbs.jpg', updated_at = now()
 where slug = 'greater-lagos-countdown-2026';

update public.cms_listings
   set photos = array['/images/places/lag-tbs-p5.jpg', '/images/places/lag-tbs.jpg', '/images/places/lag-tbs-p1.jpg',
                      '/images/places/lag-tbs-p3.jpg', '/images/sites/ext_tbs_image_1.jpg']
 where id = 'lag-tbs';

select (select image_url from public.events where slug = 'greater-lagos-countdown-2026') as countdown,
       (select photos from public.cms_listings where id = 'lag-tbs') as tbs_photos;
