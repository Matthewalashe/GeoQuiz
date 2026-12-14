-- 14 December 2026. Safe to re-run. Nollywood's first films of 2027.
-- 1. release_window: for a film announced for a month or a season but no day yet ('March 2027'). Its release_date
--    stays empty, so it sits in Coming soon, can't be rated and sends no reminders until the day is set. When the
--    day is confirmed, set release_date and clear release_window.
-- 2. Four films. Sources: Afrocritik and QED (The Doctor, 5 and 10 Dec 2026); WhatKeptMeUp (Agba Nanny, 6 Dec 2026);
--    ShockNG on Cinemax's slate (19 Oct 2026); BusinessDay and The Guardian (Somewhere Near Love, Eégúnlétí).

alter table public.movies add column if not exists release_window text;

insert into public.movies (slug, title, tagline, synopsis, poster, focus, trailer_url, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, distributor, cast_list, source_urls)
select v.slug, v.title, null, v.synopsis, v.poster, v.focus, v.trailer_url, v.genres::jsonb, v.release_date, v.release_window, 'cinema',
       v.directors::jsonb, v.writers::jsonb, v.producers::jsonb, v.studio, v.distributor, v.cast_list::jsonb, v.source_urls::jsonb
  from (values
    ('the-doctor', 'The Doctor',
     E'Lagos, the late 1960s. A young criminal breaks out of prison, takes the name The Doctor and pulls off bank robbery after bank robbery across the city, until his own legend becomes the thing that could end him. Inspired by the armed robber Ishola Oyenusi; not a biopic.',
     '/events/the-doctor-key-art.jpg', '80% 50%', 'https://www.instagram.com/reel/Dgh0QdLoew4/',
     '["Crime", "Thriller"]', null::date, 'March 2027',
     '["Taiwo Egunjobi"]', '["Jade Osiberu", "Lani Aisida"]', '["Jade Osiberu"]', 'Greoh Studios', 'FilmOne Entertainment',
     '[{"name":"Akorede Ajayi","role":"The Doctor"},{"name":"Tobi Bakre"},{"name":"Kunle Remi"},{"name":"Toni Tones"},{"name":"Jemima Osunde"},{"name":"Ini Dima-Okojie"},{"name":"Blessing Obasi-Nze"},{"name":"Mide Martins"},{"name":"Yemi Sodimu"},{"name":"Yemi Blaq"},{"name":"Dele Odule"},{"name":"Fausat Balogun"},{"name":"Kareem Adepoju"}]',
     '["https://afrocritik.com/greoh-studios-taiwo-egunjobi-period-action-thriller-the-doctor/", "https://www.qed.ng/jade-osiberu-sets-march-2027-cinema-release-for-the-doctor/"]'),

    ('somewhere-near-love', 'Somewhere Near Love',
     E'A Lagos story of grief and healing, love, addiction and the family you choose.',
     null, null, null,
     '["Drama", "Romance"]', date '2027-01-29', null,
     '["Gbolahan Gafar"]', '[]', '["Olayemi Oshodi", "Bolanle Onifade"]', null, 'Cinemax',
     '[{"name":"Scarlet Gomez"},{"name":"Tomi Ojo"},{"name":"Shamz Garuba"},{"name":"Bimbo Akintola"}]',
     '["https://shockng.com/cinemax-tele-x-zikora-five-figurines-ray-of-hope-2026/", "https://businessday.ng/bd-weekender/article/somewhere-near-love-explores-grief-in-lagos/"]'),

    ('agba-nanny', 'Agba Nanny',
     E'Biodun Stephen''s new comedy drama, with Kemi Apesin, Deyemi Okanlawon, Stan Nze, Eniola Ajao, Efe Irele and Richard Mofe-Damijo.',
     null, null, null,
     '["Comedy", "Drama"]', date '2027-02-26', null,
     '["Biodun Stephen"]', '[]', '["Biodun Stephen", "Bolaji Ogunmola", "Blessing Obasi-Nze"]', null, 'Cinemax',
     '[{"name":"Kemi Apesin"},{"name":"Deyemi Okanlawon"},{"name":"Stan Nze"},{"name":"Eniola Ajao"},{"name":"Efe Irele"},{"name":"Richard Mofe-Damijo"}]',
     '["https://whatkeptmeup.com/nigerian-film-news/nollywood-distilled-december-6-2026/", "https://www.qed.ng/mixed-reactions-trail-biodun-stephens-ai-generated-agba-nanny-cast-reveal/"]'),

    ('eegunleti', 'Eégúnlétí',
     E'A new telling of Eégúnlétí, the 1986 Yoruba classic, shot in Nigeria and the United Kingdom.',
     null, null, null,
     '["Epic", "Drama"]', null::date, 'January to March 2027',
     '["Oluyinka Omilani"]', '[]', '["Oluyinka Omilani", "Wale Muraina"]', 'Omilan Production', 'Cinemax',
     '[{"name":"Lateef Adedimeji"},{"name":"Omowunmi Dada"},{"name":"Uzor Arukwe"},{"name":"Dele Odule"},{"name":"Femi Branch"},{"name":"Yinka Quadri"},{"name":"Atlanta Bridget"}]',
     '["https://shockng.com/cinemax-tele-x-zikora-five-figurines-ray-of-hope-2026/", "https://businessday.ng/life/article/eegunleti-1986-yoruba-classic-movie-set-for-remake-in-cinemas/"]')
  ) as v(slug, title, synopsis, poster, focus, trailer_url, genres, release_date, release_window, directors, writers, producers, studio, distributor, cast_list, source_urls)
 where not exists (select 1 from public.movies m where m.slug = v.slug);

select slug, release_date, release_window, poster is not null as has_poster, trailer_url is not null as has_trailer
  from public.movies where slug in ('the-doctor', 'somewhere-near-love', 'agba-nanny', 'eegunleti');
