-- ═══════════════════════════════════════════════════════════════
-- Nollywood movies, 19 November 2026. Safe to re-run.
--  * movies: one page per Nigerian film: poster, starring, crew, release, premiere, awards, where
--    to watch. Every fact comes from a public source, kept with the film (source_urls).
--  * movie_reviews: Wanda members rate a film (1 to 5 stars) and may write a few lines. One review
--    per person per film, only once the film is out. Anyone can read them.
--  * movie_stats(): the average, how many ratings, and the share who liked it (4 or 5 stars).
-- ═══════════════════════════════════════════════════════════════

create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

create table if not exists public.movies (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  title         text not null,
  tagline       text,
  synopsis      text,
  poster        text,
  trailer_url   text,
  genres        jsonb not null default '[]'::jsonb,
  runtime_min   integer,
  age_rating    text,
  release_date  date,
  release_type  text not null default 'cinema' check (release_type in ('cinema', 'streaming', 'both')),
  platform      text,
  platform_url  text,
  directors     jsonb not null default '[]'::jsonb,
  writers       jsonb not null default '[]'::jsonb,
  producers     jsonb not null default '[]'::jsonb,
  studio        text,
  distributor   text,
  cast_list     jsonb not null default '[]'::jsonb,   -- [{ "name": "...", "role": "..." }]
  premiere      text,
  awards        jsonb not null default '[]'::jsonb,
  source_urls   jsonb not null default '[]'::jsonb,
  status        text not null default 'published' check (status in ('draft', 'published')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists movies_release on public.movies (release_date desc);
alter table public.movies enable row level security;
drop policy if exists "movies_read" on public.movies;
create policy "movies_read" on public.movies for select using (status = 'published' or public.analytics_is_admin());
drop policy if exists "movies_staff_write" on public.movies;
create policy "movies_staff_write" on public.movies for all to authenticated using (public.analytics_is_admin()) with check (public.analytics_is_admin());

create table if not exists public.movie_reviews (
  id         uuid primary key default gen_random_uuid(),
  movie_id   uuid not null references public.movies(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  rating     integer not null check (rating between 1 and 5),
  body       text check (char_length(body) <= 1000),
  spoiler    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (movie_id, user_id)
);
create index if not exists movie_reviews_movie on public.movie_reviews (movie_id, created_at desc);
alter table public.movie_reviews enable row level security;
drop policy if exists "movie_reviews_read" on public.movie_reviews;
create policy "movie_reviews_read" on public.movie_reviews for select using (true);
drop policy if exists "movie_reviews_write_own" on public.movie_reviews;
create policy "movie_reviews_write_own" on public.movie_reviews for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from movies m where m.id = movie_id and m.status = 'published' and m.release_date <= (now() at time zone 'Africa/Lagos')::date));
drop policy if exists "movie_reviews_update_own" on public.movie_reviews;
create policy "movie_reviews_update_own" on public.movie_reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "movie_reviews_delete_own" on public.movie_reviews;
create policy "movie_reviews_delete_own" on public.movie_reviews for delete to authenticated using (user_id = auth.uid() or public.analytics_is_admin());

create or replace function public.movie_stats(p_movie uuid default null)
returns table (movie_id uuid, ratings integer, average numeric, liked integer)
language sql stable security definer set search_path = public as $$
  select r.movie_id, count(*)::integer, round(avg(r.rating)::numeric, 1), round(100.0 * count(*) filter (where r.rating >= 4) / count(*))::integer
    from movie_reviews r
   where p_movie is null or r.movie_id = p_movie
   group by r.movie_id
$$;
grant execute on function public.movie_stats(uuid) to anon, authenticated;

-- ── The first films, checked by hand (19 November 2026) ──
-- Only what the sources say. Where sources disagree (a cast list, a director), the page names
-- only who they agree on. No plot is written where none has been published.
insert into public.movies (slug, title, tagline, synopsis, poster, genres, release_date, release_type, platform, platform_url, directors, writers, producers, studio, distributor, cast_list, premiere, awards, source_urls)
values
('the-four-no-one-fights-alone', 'The Four: No One Fights Alone', null,
 'Esosa and three fiercely loyal women see their friendship and devotion tested when the stakes become painfully personal. Funke Akindele’s new drama about friendship, motherhood and resilience.',
 '/events/the-four.jpg', '["Drama"]', '2026-12-11', 'cinema', null, null,
 '["Funke Akindele"]', '["Funke Akindele"]', '["Funke Akindele"]', 'Funke Akindele Network (FAAN TV)', 'FilmOne Entertainment',
 '[{"name":"Funke Akindele"},{"name":"Bisola Aiyeola"},{"name":"Timini Egbuson"},{"name":"Richard Mofe-Damijo"},{"name":"Lateef Adedimeji"},{"name":"Ali Nuhu"},{"name":"Uzor Arukwe"},{"name":"Waje"}]',
 null, '[]',
 '["https://culturecustodian.com/funke-akindele-announces-new-feature-film-the-four-set-for-global-release-on-december-11/", "https://www.premiumtimesng.com/entertainment/nollywood/901882-funke-akindele-sets-another-december-box-office-test-with-the-four.html"]'),

('dear-ajayi', 'Dear Ajayi', null, null,
 '/events/dear-ajayi.jpg', '["Drama"]', '2026-11-13', 'cinema', null, null,
 '["Damilola Orimogunje"]', '["Damilola Orimogunje"]', '["Damilola Orimogunje", "Ajah Enene-Orimogunje", "Bose Oshin"]', null, 'FilmOne (West Africa)',
 '[{"name":"Bimbo Akintola"},{"name":"Tosin Adeyemi"},{"name":"Lanre Hassan"},{"name":"William Benson"}]',
 'World premiere in competition at the Giornate degli Autori (Venice Days), Venice, 2026',
 '["Bisato d’Oro 2026, Best Cast and Performances", "Nigeria’s official submission for Best International Feature Film, 99th Academy Awards"]',
 '["https://www.screendaily.com/news/dear-ajayi-first-nigerian-film-in-giornate-degli-autori-boarded-for-sales/5218815.article", "https://premiumtimesng.com/entertainment/nollywood/914465-oscars-2027-nigeria-submits-dear-ajayi-for-international-feature-category.html", "https://cineuropa.org/en/film/494305/"]'),

('loving-itohan', 'Loving Itohan', null,
 'Itohan’s life is upended by a bereavement and by family secrets. It begins like a love story and becomes a film about grief, family and the kind of love that survives loss.',
 '/events/loving-itohan.jpg', '["Drama", "Romance"]', '2026-11-06', 'cinema', null, null,
 '["Orobosa Ikponmwen"]', '[]', '["Emmanuel Izuoba", "Nancy Isime (executive producer)"]', null, null,
 '[{"name":"Nancy Isime","role":"Itohan"},{"name":"Uzor Arukwe"},{"name":"Martha Ehinome Orhiere"},{"name":"Dorathy Bachor"},{"name":"Chioma Nwosu"},{"name":"Obehi Aburime"},{"name":"Grace Coker"}]',
 null, '[]',
 '["https://businessday.ng/?p=1216096", "https://www.bellanaija.com/2026/10/nancy-isime-loving-itohan-movie-trailer/"]'),

('no-fury', 'No Fury', null, null,
 '/events/no-fury.jpg', '["Thriller"]', '2026-10-23', 'cinema', null, null,
 '["Akay Mason"]', '[]', '[]', null, null,
 '[{"name":"Jim Iyke"},{"name":"Nse Ikpe-Etim"},{"name":"Nosa Rex"},{"name":"Kameel Audu"}]',
 null, '[]',
 '["https://www.bellanaija.com/2026/10/nollywood-movies-cinemas-october-2026/", "https://www.bellanaija.com/2026/11/nollywood-movies-cinemas-november-2026/"]'),

('jagun-jagun-2', 'Jagun Jagun 2', 'The sequel to Femi Adebayo’s 2023 Yoruba epic',
 null,
 '/events/jagun-jagun-2.jpg', '["Epic", "Action"]', '2026-12-04', 'streaming', 'Netflix', 'https://www.netflix.com',
 '[]', '[]', '["Femi Adebayo"]', null, null,
 '[{"name":"Femi Adebayo"},{"name":"Funke Akindele"},{"name":"Kwam 1"},{"name":"Pasuma"},{"name":"Muka Ray"},{"name":"Cute Abiola"},{"name":"Taiwo Hassan (Ogogo)"}]',
 null, '[]',
 '["https://von.gov.ng/femi-adebayo-to-premier-jagun-jagun-2-on-netflix/", "https://premiumtimesng.com/entertainment/nollywood/917662-femi-adebayo-unveils-funke-akindele-kwam-1-pasuma-late-ogogo-others-for-jagun-jagun-2.html"]')
on conflict (slug) do update set
  title = excluded.title, tagline = excluded.tagline, synopsis = excluded.synopsis, poster = excluded.poster, genres = excluded.genres,
  release_date = excluded.release_date, release_type = excluded.release_type, platform = excluded.platform, platform_url = excluded.platform_url,
  directors = excluded.directors, writers = excluded.writers, producers = excluded.producers, studio = excluded.studio, distributor = excluded.distributor,
  cast_list = excluded.cast_list, premiere = excluded.premiere, awards = excluded.awards, source_urls = excluded.source_urls, updated_at = now();

-- the films' event listings link to their pages
alter table public.events add column if not exists movie_slug text;
update public.events set movie_slug = 'the-four-no-one-fights-alone' where slug = 'the-four-in-cinemas-2026';
update public.events set movie_slug = 'dear-ajayi' where slug = 'dear-ajayi-in-cinemas-2026';
update public.events set movie_slug = 'loving-itohan' where slug = 'loving-itohan-in-cinemas-2026';
update public.events set movie_slug = 'no-fury' where slug = 'no-fury-in-cinemas-2026';
update public.events set movie_slug = 'jagun-jagun-2' where slug = 'jagun-jagun-2-netflix-2026';

notify pgrst, 'reload schema';
