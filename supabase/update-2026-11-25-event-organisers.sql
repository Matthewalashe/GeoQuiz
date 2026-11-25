-- 25 November 2026. Safe to re-run. Events Wanda listed from public announcements show their real
-- organiser (or the artist or festival that announced them) with a logo or photo, never "Wanda".
-- They are marked curated, so the page shows the organiser card without a link to a Wanda profile.
update public.events e set organizer_name = v.name, organizer_logo_url = v.logo, curated = true
from (values
  ('lagos-biennial-2026',                  'Lagos Biennial',          null),
  ('future-fest-2026',                     'FutureFest',              null),
  ('asake-money-in-lagos-2026',            'FutureFest',              null),
  ('ybnl-the-reunion-2026',                'FutureFest',              null),
  ('alo-once-upon-a-song-2026',            'ÀLÓ',                     null),
  ('davido-oriade-residency-2026',         'Davido',                  '/images/organisers/davido.jpg'),
  ('dance-eko-2026',                       'Dance Èkó',               '/images/organisers/dance-eko.jpg'),
  ('iconiq-fest-2026',                     'ICONIQ Fest',             '/images/organisers/iconiq-fest.svg'),
  ('house-of-rnb-brandy-2026',             'Flytime Promotions',      null),
  ('rhythm-unplugged-2026',                'Flytime Promotions',      null),
  ('flytime-fest-2026',                    'Flytime Promotions',      null),
  ('waje-unexpected-christmas-2026',       'Waje',                    '/images/organisers/waje.jpg'),
  ('spinall-eko-groove-2026',              'SPINALL',                 '/images/organisers/spinall.jpg'),
  ('elite-fest-2026',                      'Elite Festival',          null),
  ('afrojazz-fest-2026',                   'AfroJazz Fest',           null),
  ('calabar-carnival-2026',                'Carnival Calabar Commission', null),
  ('adekunle-gold-greatest-showman-2026',  'Adekunle Gold',           '/images/organisers/adekunle-gold.jpg'),
  ('itoro-the-musical',                    'Terra Kulture',           '/images/organisers/terra-kulture.jpg'),
  ('laolu-gbenjo-gratitude-concert-2026',  'Laolu Gbenjo',            null),
  ('lagos-tech-fest-2027',                 'Eventhive',               null),
  ('tech-revolution-africa-2027',          'Tech Revolution Africa',  '/images/organisers/tech-revolution-africa.jpg'),
  ('detty-december-fest-2026',             'Livespot360',             null)
) as v(slug, name, logo)
where e.slug = v.slug;


-- old "Background photo: …" credit lines left in some descriptions
update public.events set description = regexp_replace(description, '\s*Background photo:[^\n]*', '', 'g') where description ~ 'Background photo:';
