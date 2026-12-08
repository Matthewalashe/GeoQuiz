-- 8 December 2026. Safe to re-run.
-- Jagun Jagun 2: War of Warriors: official poster, the official trailer (Femi Adebayo TV on YouTube), the full credits,
-- and "Watch on Netflix" going straight to the film. Jagun Jagun (2023), the first film, gets its own page.
-- Both are Netflix originals: they stream only on Netflix, so Wanda links to them there.
-- Sources: Netflix title pages 81907059 and 81681240, TMDB 1860352 and 1163045, Wikipedia, the official poster.

insert into public.movies (slug, title, tagline, synopsis, poster, trailer_url, genres, runtime_min, age_rating, release_date, release_type,
                           platform, platform_url, directors, writers, producers, studio, distributor, cast_list, premiere, source_urls)
values
('jagun-jagun-2', 'Jagun Jagun 2: War of Warriors', 'The war for power is far from over',
 E'Ogundiji is dead, and the balance of power falls with him. Old rivals and new factions move in: some want the warlord brought back, others will do anything to keep him in the ground. The sequel to Femi Adebayo’s 2023 Yoruba epic.',
 '/events/jagun-jagun-2-poster.jpg', 'https://www.youtube.com/watch?v=9j-NO0VFCH0',
 '["Epic", "Action", "Drama"]', 162, '16+', '2026-12-04', 'streaming', 'Netflix', 'https://www.netflix.com/title/81907059',
 '["Femi Adebayo", "Adebayo Tijani", "Tope Adebayo"]', '["Adebayo Tijani"]', '["Femi Adebayo"]', 'Euphoria360 Media', 'Netflix',
 '[{"name":"Femi Adebayo"},{"name":"Funke Akindele"},{"name":"Ibrahim Chatta"},{"name":"Odunlade Adekola"},{"name":"Gabriel Afolayan"},{"name":"Kaffy Shafau"},{"name":"Yinka Quadri"},{"name":"Kwam 1"},{"name":"Pasuma"},{"name":"Muka Ray"},{"name":"Taiwo Hassan (Ogogo)"}]',
 'Premiered on 2 December 2026 at the Euphoria360 Hub, Ikeja, Lagos',
 '["https://www.netflix.com/title/81907059", "https://www.themoviedb.org/movie/1860352", "https://en.wikipedia.org/wiki/Jagun_Jagun_2"]'),
('jagun-jagun', 'Jagun Jagun', 'The Warrior',
 E'A young man set on becoming a great warrior joins an elite army, and finds himself in the shadow of a ruthless warlord, and in love with a fierce woman. Femi Adebayo’s Yoruba epic, a Netflix original.',
 '/events/jagun-jagun.jpg', 'https://www.youtube.com/watch?v=InNrl2-tl58',
 '["Epic", "Action", "Drama"]', 134, null, '2023-08-10', 'streaming', 'Netflix', 'https://www.netflix.com/title/81681240',
 '["Adebayo Tijani", "Tope Adebayo"]', '["Adebayo Tijani", "Femi Adebayo"]', '["Femi Adebayo"]', 'Euphoria360 Media', 'Netflix',
 '[{"name":"Femi Adebayo","role":"Ogundiji"},{"name":"Lateef Adedimeji","role":"Gbotija"},{"name":"Odunlade Adekola","role":"Jigan"},{"name":"Ibrahim Yekini (Itele)","role":"Gbogunmi"},{"name":"Bukunmi Oluwasina","role":"Kiitan"},{"name":"Adebayo Salami","role":"Oba Alayaki"},{"name":"Fathia Balogun","role":"Erinfunto"},{"name":"Yinka Quadri"},{"name":"Kunle Afod"}]',
 null,
 '["https://www.netflix.com/title/81681240", "https://www.themoviedb.org/movie/1163045", "https://en.wikipedia.org/wiki/Jagun_Jagun"]')
on conflict (slug) do update set
  title = excluded.title, tagline = excluded.tagline, synopsis = excluded.synopsis, poster = excluded.poster, trailer_url = excluded.trailer_url,
  genres = excluded.genres, runtime_min = excluded.runtime_min, age_rating = excluded.age_rating, release_date = excluded.release_date,
  release_type = excluded.release_type, platform = excluded.platform, platform_url = excluded.platform_url, directors = excluded.directors,
  writers = excluded.writers, producers = excluded.producers, studio = excluded.studio, distributor = excluded.distributor,
  cast_list = excluded.cast_list, premiere = excluded.premiere, source_urls = excluded.source_urls, status = 'published', updated_at = now();

-- the "on Netflix" event card: the official poster and the way to watch
update public.events
   set image_url = '/events/jagun-jagun-2-poster.jpg',
       description = E'Femi Adebayo’s Yoruba epic returns. Jagun Jagun 2: War of Warriors, the sequel to the 2023 hit, is streaming on Netflix now.\n\nHow to watch\nStream it on Netflix: https://www.netflix.com/title/81907059',
       updated_at = now()
 where slug = 'jagun-jagun-2-netflix-2026';

select slug, title, poster, trailer_url, platform_url from public.movies where slug in ('jagun-jagun', 'jagun-jagun-2');
