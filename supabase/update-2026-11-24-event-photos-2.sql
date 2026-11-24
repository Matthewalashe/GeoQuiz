-- 24 November 2026. Safe to re-run. Three more events show their own artwork:
-- ICONIQ Fest's official 2026 flyer, Rhythm Unplugged's headliners (Lil Baby and Kehlani) and Olamide for the YBNL reunion.
update public.events set image_url = '/images/events/iconiq-fest-2026-photo.jpg', description = regexp_replace(description, E'\n\nBackground photo: [^\n]*$', '') where slug = 'iconiq-fest-2026';
update public.events set image_url = '/images/events/rhythm-unplugged-2026-headliners.jpg', description = regexp_replace(description, E'\n\nBackground photo: [^\n]*$', '') where slug = 'rhythm-unplugged-2026';
update public.events set image_url = '/images/events/ybnl-the-reunion-2026-photo.jpg', description = regexp_replace(description, E'\n\nBackground photo: [^\n]*$', '') where slug = 'ybnl-the-reunion-2026';
