-- 25 December 2026. Safe to re-run. Photos from an event's past editions, shown on its page to sell this one.
-- past_photos: image paths, in order. past_label: the strip's heading ("Detty December Fest 2025", "Past carnivals").
-- Photo credits (for our records only, never shown): Wikimedia Commons, CC BY-SA 4.0. Detty December Fest 2025: Deola
-- Aromiwura. Akwa Ibom Christmas: Orokbest1, Mfon (regatta). Calabar Carnival 2014 and 2017: Otomeonoge.

alter table public.events add column if not exists past_photos jsonb not null default '[]'::jsonb;
alter table public.events add column if not exists past_label text;

update public.events
   set past_photos = '["/images/events/past/detty-december-fest-2025-1.jpg", "/images/events/past/detty-december-fest-2025-2.jpg"]'::jsonb,
       past_label = 'Detty December Fest 2025', updated_at = now()
 where slug in ('detty-december-fest-2026', 'tungba-christmas-detty-december-2026', 'detty-december-fest-summer-walker-2026',
                'detty-december-fest-young-thug-2026', 'sub-x-mavo-detty-december-2026', 'white-out-rave-detty-december-2026');

update public.events
   set past_photos = '["/images/events/past/ibom-christmas-unplugged-1.jpg", "/images/events/past/ibom-christmas-unplugged-2.jpg", "/images/events/past/ibom-christmas-unplugged-3.jpg", "/images/events/past/ibom-christmas-unplugged-4.jpg"]'::jsonb,
       past_label = 'Ibom Christmas', updated_at = now()
 where slug = 'ibom-christmas-unplugged-2026';

update public.events
   set past_photos = '["/images/events/past/calabar-carnival-1.jpg", "/images/events/past/calabar-carnival-2.jpg", "/images/events/past/calabar-carnival-3.jpg", "/images/events/past/calabar-carnival-4.jpg", "/images/events/past/calabar-carnival-5.jpg", "/images/events/past/calabar-carnival-6.jpg"]'::jsonb,
       past_label = 'Past carnivals', updated_at = now()
 where slug = 'calabar-carnival-2026';

select slug, past_label, jsonb_array_length(past_photos) as photos from public.events where jsonb_array_length(past_photos) > 0 order by slug;
