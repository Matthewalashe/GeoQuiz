-- 25 December 2026. Safe to re-run. A Very Dirty Christmas (Ini Edo, cinemas 16 Dec 2025).
-- Sources: The Nollywood Reporter (3 Dec 2025), Nollycritic review (23 Dec 2025), BBFC. Key art from the film's poster.
-- No official trailer was published. The full film is on YouTube (FIRE NOLLY TV, uploaded 13 Dec 2025; same key art, director
-- and 1h54m runtime as the cinema release), so it's listed free to watch: a film needs a trailer or the full film to show.

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'a-very-dirty-christmas', 'A Very Dirty Christmas',
       E'Lulu''s marriage to Caleb is in trouble under the surface. Then the family gathers for Christmas, old tensions come back, and when her youngest sister Jade disappears, Lulu and her sister Lala go looking, and the secrets start coming out.',
       '/events/a-very-dirty-christmas-poster.jpg', '55% 50%',
       '["Comedy", "Drama"]'::jsonb, date '2025-12-16', 'cinema',
       '["Akay Mason"]'::jsonb, '[]'::jsonb, '["Ini Edo"]'::jsonb, 'Minini Empire',
       '[{"name":"Ini Edo","role":"Lulu"},{"name":"Lateef Adedimeji","role":"Caleb"},{"name":"Nancy Isime","role":"Jade"},{"name":"Waje","role":"Lala"},{"name":"Wumi Toriola","role":"Vivian"},{"name":"IK Ogbonna"},{"name":"Eucharia Anunobi"},{"name":"Femi Branch"},{"name":"Taye Arimoro"}]'::jsonb,
       '["https://thenollywoodreporter.com/film/a-very-dirty-christmas-nollywood-release/", "https://nollycritic.com/a-very-dirty-christmas-a-festive-tale-that-delivers-comfort/"]'::jsonb,
       114, 'https://www.youtube.com/watch?v=W1JMhMlEcFE', 'published'
 where not exists (select 1 from public.movies where slug = 'a-very-dirty-christmas');

update public.movies set watch_url = 'https://www.youtube.com/watch?v=W1JMhMlEcFE' where slug = 'a-very-dirty-christmas' and watch_url is null;

select slug, title, release_date, watch_url, status from public.movies where slug = 'a-very-dirty-christmas';
