-- 26 November 2026. Safe to re-run.
-- Cactus (Lekki Phase 1) had two photos of Cactus Club Cafe, a different restaurant chain in Canada.
-- They come off the listing; its own Lagos photos stay.
update public.cms_listings
   set photos = array_remove(array_remove(photos,
         'https://xyfqpnveymkpizltwsdo.supabase.co/storage/v1/object/public/media/images/1780495460921_o9me7k.jpg'),
         'https://xyfqpnveymkpizltwsdo.supabase.co/storage/v1/object/public/media/images/1780495515438_c97npg.jpg')
 where id = 'cactus-restaurant';

notify pgrst, 'reload schema';
