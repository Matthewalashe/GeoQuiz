-- 16 December 2026. Safe to re-run.
-- Publishes the full 4:5 Greater Lagos Countdown 2027 at TBS event flyer (with live Wanda QR link visitnaija.online/e/hcetk).

update public.events
   set image_url = '/images/events/greater-lagos-countdown-2026-flyer.jpg',
       updated_at = now()
 where slug = 'greater-lagos-countdown-2026';

select slug, short_code, image_url, updated_at
  from public.events
 where slug = 'greater-lagos-countdown-2026';
