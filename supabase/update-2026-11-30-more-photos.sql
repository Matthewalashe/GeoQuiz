-- 30 November 2026. Safe to re-run. More of the photos you added to Wanda Place Photos Needed, checked by eye:
-- Arochukwu and the Afi Drill Ranch get their first photos; eleven places across the new states get more.
-- Left out: a repeat of the same Arochukwu photo and a dark, blurred one at Awhum. Credits are in the comments.

-- Arochukwu Long Juju (Ibini Ukpabi): abi-arochukwu-q1.jpg: Goodymeraj; abi-arochukwu-q3.jpg: Realzinks
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/abi-arochukwu-q1.jpg', '/images/places/abi-arochukwu-q3.jpg'])[1:6] where id = 'abi-arochukwu' and not ('/images/places/abi-arochukwu-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Afi Mountain Drill Ranch: crs-afi-q1.jpg: Dotun55; crs-afi-q2.jpg: Charles Emogor; crs-afi-q3.jpg: Imanueljnr
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/crs-afi-q1.jpg', '/images/places/crs-afi-q2.jpg', '/images/places/crs-afi-q3.jpg'])[1:6] where id = 'crs-afi' and not ('/images/places/crs-afi-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Oxbow Lake, Yenagoa: bay-oxbow-lake-q1.jpg: Google Maps User Photos; bay-oxbow-lake-q2.jpg: Web (9jaflaver.com); bay-oxbow-lake-q3.jpg: Web (nigerianheritage.ng)
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/bay-oxbow-lake-q1.jpg', '/images/places/bay-oxbow-lake-q2.jpg', '/images/places/bay-oxbow-lake-q3.jpg'])[1:6] where id = 'bay-oxbow-lake' and not ('/images/places/bay-oxbow-lake-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Kwa Falls: crs-kwa-falls-q1.jpg: Google Maps User Photos; crs-kwa-falls-q2.jpg: MediaMOF
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/crs-kwa-falls-q1.jpg', '/images/places/crs-kwa-falls-q2.jpg'])[1:6] where id = 'crs-kwa-falls' and not ('/images/places/crs-kwa-falls-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Nana Living History Museum: dlt-nana-museum-q1.jpg: Muyiwa OSIFUYE; dlt-nana-museum-q2.jpg: Web (nigerianheritage.ng); dlt-nana-museum-q3.jpg: Web (nigerianheritage.ng)
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/dlt-nana-museum-q1.jpg', '/images/places/dlt-nana-museum-q2.jpg', '/images/places/dlt-nana-museum-q3.jpg'])[1:6] where id = 'dlt-nana-museum' and not ('/images/places/dlt-nana-museum-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Okposi and Uburu Salt Lakes: ebo-okposi-salt-lake-q1.jpg: Google Maps User Photos; ebo-okposi-salt-lake-q2.jpg: Web (localguidesconnect.com)
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/ebo-okposi-salt-lake-q1.jpg', '/images/places/ebo-okposi-salt-lake-q2.jpg'])[1:6] where id = 'ebo-okposi-salt-lake' and not ('/images/places/ebo-okposi-salt-lake-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Awhum Waterfall and Cave: enu-awhum-q2.jpg: Dotun55
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/enu-awhum-q2.jpg'])[1:6] where id = 'enu-awhum' and not ('/images/places/enu-awhum-q2.jpg' = any(coalesce(photos, '{}'::text[])));
-- Emir's Palace, Kano: kno-gidan-rumfa-q1.jpg: Muktee1494; kno-gidan-rumfa-q2.jpg: Muktee1494
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/kno-gidan-rumfa-q1.jpg', '/images/places/kno-gidan-rumfa-q2.jpg'])[1:6] where id = 'kno-gidan-rumfa' and not ('/images/places/kno-gidan-rumfa-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Argungu Fishing Festival: keb-argungu-q1.jpg: Yemi festus; keb-argungu-q2.jpg: Yemi festus
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/keb-argungu-q1.jpg', '/images/places/keb-argungu-q2.jpg'])[1:6] where id = 'keb-argungu' and not ('/images/places/keb-argungu-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Farin Ruwa Falls: nas-farin-ruwa-q1.jpg: Google Maps User Photos; nas-farin-ruwa-q2.jpg: Mahmudtom7; nas-farin-ruwa-q3.jpg: Mahmudtom7
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/nas-farin-ruwa-q1.jpg', '/images/places/nas-farin-ruwa-q2.jpg', '/images/places/nas-farin-ruwa-q3.jpg'])[1:6] where id = 'nas-farin-ruwa' and not ('/images/places/nas-farin-ruwa-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Assop Falls: plt-assop-q1.jpg: Google Maps User Photos; plt-assop-q2.jpg: Yrookah; plt-assop-q3.jpg: Yrookah
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/plt-assop-q1.jpg', '/images/places/plt-assop-q2.jpg', '/images/places/plt-assop-q3.jpg'])[1:6] where id = 'plt-assop' and not ('/images/places/plt-assop-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Bonny Island: riv-bonny-island-q1.jpg: Iwai-Dialax; riv-bonny-island-q2.jpg: Andikan Efiok Eduok
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/riv-bonny-island-q1.jpg', '/images/places/riv-bonny-island-q2.jpg'])[1:6] where id = 'riv-bonny-island' and not ('/images/places/riv-bonny-island-q1.jpg' = any(coalesce(photos, '{}'::text[])));
-- Hubbaren Shehu: sok-hubbare-q1.jpg: Abdulmuddalib Iabrahim Salisu; sok-hubbare-q2.jpg: Mr. Snatch
update public.cms_listings set photos = (coalesce(photos, '{}'::text[]) || array['/images/places/sok-hubbare-q1.jpg', '/images/places/sok-hubbare-q2.jpg'])[1:6] where id = 'sok-hubbare' and not ('/images/places/sok-hubbare-q1.jpg' = any(coalesce(photos, '{}'::text[])));

notify pgrst, 'reload schema';
