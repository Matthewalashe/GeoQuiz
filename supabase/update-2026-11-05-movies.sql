-- Wanda update 2026-11-05 (2): artwork for the films and the festival, two new Yoruba Nollywood titles,
-- and one listing taken down. Run after update-2026-11-05-fun.sql. Safe to re-run.
--   • Jagun Jagun 2: War of Warriors premieres on Netflix on 4 December 2026 (not in cinemas).
--   • The Four: No One Fights Alone, Funke Akindele's new film, is in cinemas from 11 December 2026 (FilmOne).
--   • The Beacon Man is hidden: only one cinema listing mentions it and nothing else confirms it.
-- Images are the films' official stills and posters, as used in their press coverage, served from visitnaija.online/events/.

update public.events set image_url = 'https://visitnaija.online/events/loving-itohan.jpg' where slug = 'loving-itohan-in-cinemas-2026';
update public.events set image_url = 'https://visitnaija.online/events/no-fury.jpg' where slug = 'no-fury-in-cinemas-2026';
update public.events set image_url = 'https://visitnaija.online/events/dear-ajayi.jpg',
  description = E'Damilola Orimogunje’s Dear Ajayi opens in cinemas across Nigeria on 13 November 2026. It was the first Nigerian film selected for the Giornate degli Autori at the Venice Film Festival, and it is Nigeria’s official entry for Best International Feature at the 99th Academy Awards. Distributed in West Africa by FilmOne.\n\nWhere to watch\nSilverbird, Filmhouse and Genesis cinemas in Lagos: check their websites or apps for showtimes near you.'
  where slug = 'dear-ajayi-in-cinemas-2026';
update public.events set image_url = 'https://visitnaija.online/events/detty-december-fest.jpg' where slug = 'detty-december-fest-2026';
update public.events set status = 'cancelled' where slug = 'the-beacon-man-in-cinemas-2026';

with team as (
  select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (slug, title, category, venue_type, venue_name, venue_address, start_date, end_date, image_url, description) as (values
  ('jagun-jagun-2-netflix-2026', 'Jagun Jagun 2: War of Warriors (on Netflix)', 'Movie', 'virtual', 'Netflix', 'Streaming on Netflix', date '2026-12-04', date '2026-12-31',
   'https://visitnaija.online/events/jagun-jagun-2.jpg',
   E'Femi Adebayo’s Yoruba epic returns. Jagun Jagun 2: War of Warriors, the sequel to the 2023 hit, premieres worldwide on Netflix on 4 December 2026.\n\nHow to watch\nStream it on Netflix from 4 December. The full cast and story haven’t been announced yet.'),
  ('the-four-in-cinemas-2026', 'The Four: No One Fights Alone (in cinemas)', 'Movie', 'physical', 'Cinemas across Nigeria', 'Showing nationwide', date '2026-12-11', date '2027-01-31',
   'https://visitnaija.online/events/the-four.jpg',
   E'Funke Akindele’s new film, which she directed, in cinemas nationwide from 11 December 2026. Four women whose friendship and loyalty are tested when they leave their community for the city.\n\nCast\nBisola Aiyeola, Richard Mofe-Damijo, Timini Egbuson, Lateef Adedimeji, Ali Nuhu, Uzor Arukwe and Waje, among others.\n\nWhere to watch\nDistributed by FilmOne: check Filmhouse, Silverbird and Genesis cinemas for showtimes.')
)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, image_url, is_free, currency, visibility, status, kind, organizer_name)
select team.id, r.title, r.slug, r.description, r.category, r.venue_type, r.venue_name, r.venue_address, r.start_date, r.end_date, r.image_url, false, 'NGN', 'public', 'published', 'event', 'Wanda'
from rows r cross join team
where not exists (select 1 from public.events e where e.slug = r.slug);
