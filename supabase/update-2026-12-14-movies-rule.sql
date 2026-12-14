-- 14 December 2026. Safe to re-run. A film shows on Wanda only with a release date or month, a poster, and a teaser
-- or trailer (or the full film free on Wanda). Films missing any of them stay as drafts until they have all three.
--   Hidden for now: Somewhere Near Love, Agba Nanny and Eégúnlétí (dates, but no poster or trailer yet).
--   Issakaba Returns gets its trailer, so it stays.

update public.movies set status = 'draft', updated_at = now()
 where slug in ('somewhere-near-love', 'agba-nanny', 'eegunleti');

update public.movies set trailer_url = 'https://www.youtube.com/watch?v=xXVK8MuzjOQ', updated_at = now()
 where slug = 'issakaba-returns' and trailer_url is null;

-- anything else published that breaks the rule
select slug, status,
       (release_date is not null or release_window is not null) as has_date,
       poster is not null as has_poster,
       (trailer_url is not null or watch_url is not null) as has_trailer
  from public.movies
 where status = 'published'
   and (poster is null or (trailer_url is null and watch_url is null) or (release_date is null and release_window is null));
