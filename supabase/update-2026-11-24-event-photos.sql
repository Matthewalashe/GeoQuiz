-- 24 November 2026. Safe to re-run. Events show their own artwork and the artists' photos (organisers' and press images), not our type posters.
-- Descriptions lose the old background-photo credit lines.
update public.events set image_url = '/images/events/davido-oriade-residency-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'davido-oriade-residency-2026';
update public.events set image_url = '/images/events/rhythm-unplugged-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'rhythm-unplugged-2026';
update public.events set image_url = '/images/events/elite-fest-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'elite-fest-2026';
update public.events set image_url = '/images/events/adekunle-gold-greatest-showman-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'adekunle-gold-greatest-showman-2026';
update public.events set image_url = '/images/events/dance-eko-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'dance-eko-2026';
update public.events set image_url = '/images/events/detty-december-fest-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'detty-december-fest-2026';
update public.events set image_url = '/images/events/house-of-rnb-brandy-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'house-of-rnb-brandy-2026';
update public.events set image_url = '/images/events/waje-unexpected-christmas-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'waje-unexpected-christmas-2026';
update public.events set image_url = '/images/events/asake-money-in-lagos-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'asake-money-in-lagos-2026';
update public.events set image_url = '/images/events/future-fest-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'future-fest-2026';
update public.events set image_url = '/images/events/spinall-eko-groove-2026-photo.jpg', description = regexp_replace(description, E'

Background photo: [^
]*$', '') where slug = 'spinall-eko-groove-2026';
