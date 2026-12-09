-- Bestie opens in cinemas on 18 December 2026 (FilmOne).
update public.movies set release_date = '2026-12-18', updated_at = now() where slug = 'bestie';
select slug, release_date from public.movies where slug = 'bestie';
