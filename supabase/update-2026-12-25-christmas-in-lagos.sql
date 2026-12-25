-- 25 December 2026. Safe to re-run. Christmas in Lagos (2024), Jade Osiberu's Detty December romcom, now on Prime Video.
-- Sources: Wikipedia (credits, cast, 124 min, cinemas 20 Dec 2024 then Prime Video); BellaNaija (trailer, 20 Nov 2024).
-- A Very Dirty Christmas (Ini Edo, cinemas 16 Dec 2025) is not added: no official streaming home yet.

insert into public.movies (slug, title, tagline, synopsis, poster, trailer_url, genres, release_date, release_type, platform,
                           directors, writers, producers, studio, distributor, cast_list, source_urls, runtime_min, status)
select 'christmas-in-lagos', 'Christmas in Lagos', null,
       E'Fiyin has loved her best friend Elozonam for years, and this Christmas he announces his engagement to a woman he met eight months ago. Her cousin Ivie flies in from London for a carefree Detty December and falls for Ajani, a guitarist chasing his break. Fiyin''s mother has her own choice to make between an old flame and the man who stood by her.',
       '/events/christmas-in-lagos-poster.jpg', 'https://www.instagram.com/reel/DClfcPyMBym/',
       '["Romance", "Comedy", "Drama"]'::jsonb, date '2024-12-20', 'streaming', 'Prime Video',
       '["Jade Osiberu"]'::jsonb, '["Jade Osiberu"]'::jsonb, '[]'::jsonb, 'Greoh Studios', 'Amazon MGM Studios',
       '[{"name":"Teniola Aladese","role":"Fiyin"},{"name":"Rayxia Ojo","role":"Ivie"},{"name":"Shalom C. Obiago","role":"Elozonam"},{"name":"Ladipoe","role":"Ajani"},{"name":"Shaffy Bello","role":"Gbemi"},{"name":"Richard Mofe-Damijo","role":"Chief Dozie"},{"name":"Wale Ojo","role":"Toye Prince"},{"name":"Waje","role":"Caroline"},{"name":"Ebele Okaro","role":"Agatha"},{"name":"Ayra Starr","role":"Herself"},{"name":"Adekunle Gold","role":"Himself"},{"name":"WurlD","role":"Himself"}]'::jsonb,
       '["https://en.wikipedia.org/wiki/Christmas_in_Lagos", "https://www.bellanaija.com/2024/11/christmas-in-lagos-trailer/"]'::jsonb,
       124, 'published'
 where not exists (select 1 from public.movies where slug = 'christmas-in-lagos');

select slug, title, release_date, platform, status from public.movies where slug = 'christmas-in-lagos';
