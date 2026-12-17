-- 17 December 2026. Safe to re-run.
-- The new Greater Lagos Countdown 2027 flyer (TBS at night, fireworks, QR to visitnaija.online/e/hcetk)
-- under a new file name, so phones that saw the old flyer load the new one instead of their saved copy.

update public.events
   set image_url = '/images/events/greater-lagos-countdown-2027-flyer.jpg',
       updated_at = now()
 where slug = 'greater-lagos-countdown-2026';

select slug, short_code, image_url, updated_at
  from public.events
 where slug = 'greater-lagos-countdown-2026';
