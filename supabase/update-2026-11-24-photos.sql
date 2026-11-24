-- ═══════════════════════════════════════════════════════════════
-- 24 November 2026. Safe to re-run.
-- Right photos for the Wanda-curated experiences that had none, each checked to be the actual
-- place (Wikimedia Commons, newest first; the credits sit in the collapsed note on the page).
-- Craft Gourmet loses a photo that was a restaurant in Mexico City.
-- ═══════════════════════════════════════════════════════════════
alter table public.experiences add column if not exists photo_credits jsonb not null default '[]'::jsonb;

update public.experiences set photos = '["/images/places/freedom-park-lagos-1.jpg", "/images/places/freedom-park-lagos-2.jpg"]'::jsonb, photo_credits = '[{"by": "ReoMartins", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Images_at_Freedom_Park_09.jpg"}, {"by": "ReoMartins", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Images_of_Freedom_Park_37.jpg"}]'::jsonb where slug = 'freedom-park-lagos';
update public.experiences set photos = '["/images/places/john-randle-centre-yoruba-culture-1.jpg"]'::jsonb, photo_credits = '[{"by": "Juganutt", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:John_Randle_Center_for_Yoruba_History_and_Culture.jpg"}]'::jsonb where slug = 'john-randle-centre-yoruba-culture';
update public.experiences set photos = '["/images/places/lekki-conservation-centre-canopy-walk-1.jpg", "/images/places/lekki-conservation-centre-canopy-walk-2.jpg"]'::jsonb, photo_credits = '[{"by": "FrankvEck", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Lagos-Nigeria-Canopy-Walkway-Aug-2026-IMG_6909.jpg"}, {"by": "Osazemen", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Lekki_Conservation_Centre_4.jpg"}]'::jsonb where slug = 'lekki-conservation-centre-canopy-walk';
update public.experiences set photos = '["/images/places/national-museum-lagos-1.jpg", "/images/places/national-museum-lagos-2.jpg"]'::jsonb, photo_credits = '[{"by": "Olusola David, Ayibiowu", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:National_Museum_Lagos,.jpg"}, {"by": "King ChristLike", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:National_Museum,_Lagos,_Nigeria_01.jpg"}]'::jsonb where slug = 'national-museum-lagos';
update public.experiences set photos = '["/images/places/tarkwa-bay-beach-day-1.jpg", "/images/places/tarkwa-bay-beach-day-2.jpg"]'::jsonb, photo_credits = '[{"by": "Liesel81", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Tarkwa_Bay_Beach_Front.jpg"}, {"by": "Dotun55", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:Speed_boat_operators_at_Tarkwa_Bay,_Lagos.jpg"}]'::jsonb where slug = 'tarkwa-bay-beach-day';
update public.experiences set photos = '["/images/places/lufasi-nature-park-1.jpg", "/images/places/lufasi-nature-park-2.jpg"]'::jsonb, photo_credits = '[{"by": "FrankvEck", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:LUFASI_park_Lagos_Nigeria_Aug_2026_IMG_6305b.jpg"}, {"by": "FrankvEck", "license": "CC BY-SA 4.0", "page": "https://commons.wikimedia.org/wiki/File:LUFASI_park_Lagos_Nigeria_Aug_2026_IMG_6354b.jpg"}]'::jsonb where slug = 'lufasi-nature-park';

-- Craft Gourmet: the photo was Quintonil, in Mexico City; the page shows its category tile until a real one is added
update public.cms_listings set photos = array_remove(photos, '/images/sites/craft-gourmet_image_2.jpg') where '/images/sites/craft-gourmet_image_2.jpg' = any(photos);

notify pgrst, 'reload schema';
