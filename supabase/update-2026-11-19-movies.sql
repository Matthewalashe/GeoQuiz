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

-- where the faces are in each picture, so a tall poster crop keeps them (CSS object-position)
alter table public.movies add column if not exists focus text;
update public.movies set focus = '39% 50%' where slug = 'dear-ajayi';
update public.movies set focus = '55% 30%' where slug = 'jagun-jagun-2';
update public.movies set focus = '50% 40%' where slug = 'the-four-no-one-fights-alone';
update public.movies set focus = '50% 30%' where slug = 'loving-itohan';
update public.movies set focus = '50% 35%' where slug = 'no-fury';

-- ── People: a page each for the cast and crew ──
-- The photo is only ever a freely licensed one (Wikimedia Commons), credited as its licence asks.
-- "about" is the one-line description from the person's Wikipedia article, which is linked.
create table if not exists public.movie_people (
  slug          text primary key check (slug ~ '^[a-z0-9-]{2,80}$'),
  name          text not null,
  about         text,
  photo         text,
  photo_credit  text,
  photo_source  text,
  wiki_url      text,
  updated_at    timestamptz not null default now()
);
alter table public.movie_people enable row level security;
drop policy if exists "movie_people_read" on public.movie_people;
create policy "movie_people_read" on public.movie_people for select using (true);
drop policy if exists "movie_people_staff_write" on public.movie_people;
create policy "movie_people_staff_write" on public.movie_people for all to authenticated using (public.analytics_is_admin()) with check (public.analytics_is_admin());

insert into public.movie_people (slug, name, about, photo, photo_credit, photo_source, wiki_url) values
('funke-akindele', 'Funke Akindele', 'Nigerian actress and producer (born 1977)', '/people/funke-akindele.jpg', 'Ameyaw Debrah, CC BY 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Funke_Akindele_(cropped).jpg', 'https://en.wikipedia.org/wiki/Funke_Akindele'),
('bisola-aiyeola', 'Bisola Aiyeola', 'Nigerian actress (born 1986)', '/people/bisola-aiyeola.jpg', 'Kaizenify, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Bisola_at_AMVCA_2020_02.jpg', 'https://en.wikipedia.org/wiki/Bisola_Aiyeola'),
('timini-egbuson', 'Timini Egbuson', 'Nigerian actor (born 1987)', '/people/timini-egbuson.jpg', 'Goldieiyamu, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Timini_Portrait.jpg', 'https://en.wikipedia.org/wiki/Timini_Egbuson'),
('richard-mofe-damijo', 'Richard Mofe-Damijo', 'Nigerian actor and politician (born 1961)', null, null, null, 'https://en.wikipedia.org/wiki/Richard_Mofe-Damijo'),
('lateef-adedimeji', 'Lateef Adedimeji', 'Nigerian actor', '/people/lateef-adedimeji.jpg', 'Kaizenify, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Lateef_Adedimeji_at_AMA_Award_30.jpg', 'https://en.wikipedia.org/wiki/Lateef_Adedimeji'),
('ali-nuhu', 'Ali Nuhu', 'Nigerian actor and director (born 1974)', '/people/ali-nuhu.jpg', 'Lokkyboy, CC BY-SA 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Nuhu_at_a_traditional_wedding_in_2024.jpg', 'https://en.wikipedia.org/wiki/Ali_Nuhu'),
('uzor-arukwe', 'Uzor Arukwe', 'Nigerian actor', '/people/uzor-arukwe.jpg', 'MediaMOF, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:AMVCA_111.jpg', 'https://en.wikipedia.org/wiki/Uzor_Arukwe'),
('waje', 'Waje', 'Nigerian singer (born 1981)', '/people/waje.jpg', 'NdaniTV, CC BY 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Waje_for_NdaniTV_Xmas_2018.png', 'https://en.wikipedia.org/wiki/Waje'),
('bimbo-akintola', 'Bimbo Akintola', 'Nigerian actress (born 1973)', '/people/bimbo-akintola.jpg', 'iOpenEye, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Bimbo_Akintola.png', 'https://en.wikipedia.org/wiki/Bimbo_Akintola'),
('lanre-hassan', 'Lanre Hassan', 'Nigerian actress (born 1950)', null, null, null, 'https://en.wikipedia.org/wiki/Lanre_Hassan'),
('nancy-isime', 'Nancy Isime', 'Nigerian actress, model and presenter (born 1991)', '/people/nancy-isime.jpg', 'Kaizenify, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Nancy_Isime_at_AMVCA_2020_24_(cropped).jpg', 'https://en.wikipedia.org/wiki/Nancy_Isime'),
('jim-iyke', 'Jim Iyke', 'Nigerian actor', '/people/jim-iyke.jpg', '3deffects, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Jim_Iyke_(cropped).jpg', 'https://en.wikipedia.org/wiki/Jim_Iyke'),
('nse-ikpe-etim', 'Nse Ikpe-Etim', 'Nigerian actress (born 1974)', '/people/nse-ikpe-etim.jpg', 'Matthisvalerie, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Nse_Ikpe-Etim_in_2016_(sq_cropped).jpg', 'https://en.wikipedia.org/wiki/Nse_Ikpe-Etim'),
('nosa-rex', 'Nosa Rex', 'Nigerian film actor and producer', null, null, null, 'https://en.wikipedia.org/wiki/Nosa_Rex'),
('femi-adebayo', 'Femi Adebayo', 'Nigerian actor and director (born 1976)', '/people/femi-adebayo.jpg', 'Tunesh247, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Portrait_of_Femi_Adebayo_3.jpg', 'https://en.wikipedia.org/wiki/Femi_Adebayo'),
('kwam-1', 'Kwam 1', 'Nigerian fuji musician, K1 De Ultimate', '/people/kwam-1.jpg', 'JohnsonSharon, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:K1_De_Ultimate.jpg', 'https://en.wikipedia.org/wiki/K1_De_Ultimate'),
('pasuma', 'Pasuma', 'Nigerian fuji musician, Wasiu Alabi Pasuma (born 1967)', null, null, null, 'https://en.wikipedia.org/wiki/Wasiu_Alabi_Pasuma'),
('cute-abiola', 'Cute Abiola', 'Nigerian comedian (born 1996)', '/people/cute-abiola.jpg', 'Isbae U, CC BY 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:ThecuteAbiola_on_curiosity_made_me_ask.png', 'https://en.wikipedia.org/wiki/Cute_Abiola'),
('taiwo-hassan', 'Taiwo Hassan (Ogogo)', 'Nigerian actor (1959 to 2026)', null, null, null, 'https://en.wikipedia.org/wiki/Taiwo_Hassan'),
('damilola-orimogunje', 'Damilola Orimogunje', 'Nigerian film director and screenwriter', null, null, null, 'https://en.wikipedia.org/wiki/Damilola_Orimogunje')
on conflict (slug) do update set name = excluded.name, about = excluded.about, photo = coalesce(excluded.photo, movie_people.photo),
  photo_credit = coalesce(excluded.photo_credit, movie_people.photo_credit), photo_source = coalesce(excluded.photo_source, movie_people.photo_source), wiki_url = excluded.wiki_url, updated_at = now();

-- films aren't events: showtimes vary by cinema, so a film lives on its own page (Events > Movies)
-- and its old event listing leaves the calendar; its link still opens the film's page
alter table public.events add column if not exists movie_slug text;
update public.events set movie_slug = 'the-four-no-one-fights-alone' where slug = 'the-four-in-cinemas-2026';
update public.events set movie_slug = 'dear-ajayi' where slug = 'dear-ajayi-in-cinemas-2026';
update public.events set movie_slug = 'loving-itohan' where slug = 'loving-itohan-in-cinemas-2026';
update public.events set movie_slug = 'no-fury' where slug = 'no-fury-in-cinemas-2026';
update public.events set movie_slug = 'jagun-jagun-2' where slug = 'jagun-jagun-2-netflix-2026';
update public.events set visibility = 'private' where movie_slug is not null and visibility = 'public';

notify pgrst, 'reload schema';
