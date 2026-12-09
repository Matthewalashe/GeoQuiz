-- 25 November 2026. Safe to re-run. Four more Nollywood films: two in cinemas now, two for December.
-- Researched; where sources disagree (a distributor, a runtime) the field stays empty.
-- Posters: Silverbird Cinemas' listings (Issakaba Returns, The Perfect Spec), the official teaser poster
-- (Bestie) and an official still (Baba Segi's Wives). Trailer: TIFF's official upload.

insert into public.movies (slug, title, tagline, synopsis, poster, trailer_url, genres, release_date, release_type, directors, writers, producers, studio, distributor, cast_list, premiere, source_urls, focus)
values
('the-secret-lives-of-baba-segis-wives', 'The Secret Lives of Baba Segi’s Wives', 'Lola Shoneyin’s bestselling novel, on the big screen',
 'Baba Segi takes Bolanle, a university graduate, as his fourth wife. When she fails to give him a child, the hospital visits that follow threaten to expose the secrets his other wives have kept. EbonyLife’s film of Lola Shoneyin’s novel.',
 '/events/baba-segis-wives.jpg', 'https://www.youtube.com/watch?v=he-8lGWptak',
 '["Drama"]', '2026-12-04', 'cinema',
 '["Daniel Oriahi"]', '[]', '["Mo Abudu"]', 'EbonyLife Films', null,
 '[{"name":"Odunlade Adekola","role":"Baba Segi"},{"name":"Iyabo Ojo"},{"name":"Mercy Aigbe"},{"name":"Bimbo Ademoye"},{"name":"Omowunmi Dada"},{"name":"Shaffy Bello"},{"name":"Bisola Aiyeola"}]',
 'Toronto International Film Festival 2026, Centrepiece programme',
 '["https://babasegiswives.com/","https://www.bellanaija.com/2026/01/secret-lives-baba-segi-film/","https://thebounce.net/b-side/mo-abudus-the-secret-lives-of-baba-segis-wives-selected-for-tiff-2026-ahead-of-december-release/","https://silverbirdcinemas.com/movie/the-secret-lives-of-baba-segis-wives/","https://www.youtube.com/watch?v=he-8lGWptak"]',
 '40% 50%'),

('bestie', 'Bestie', 'Besties by choice. Strangers by betrayal.',
 null,
 '/events/bestie.jpg', null,
 '[]', '2026-12-18', 'cinema',
 '["Toyin Abraham"]', '[]', '["Toyin Abraham"]', null, null,
 '[{"name":"Toyin Abraham"},{"name":"Pete Edochie","role":"Papa Ngozi"},{"name":"Sola Sobowale","role":"Mama Ngozi"},{"name":"Reminisce","role":"Kazeem"},{"name":"Maurice Sam","role":"Peter"},{"name":"Imisi","role":"Suzy Baby"},{"name":"Yakubu Mohammed","role":"Hassan"},{"name":"Sandra Okunzuwa","role":"Juliet"},{"name":"Okon Lagos","role":"Chibuzor"},{"name":"Lizzy Jay"},{"name":"Zubby Michael"}]',
 null,
 '["https://www.vanguardngr.com/2026/09/toyin-abraham-returns-to-cinema-with-bestie-december-16/","https://www.legit.ng/entertainment/movies/1743013-4-nollywood-movies-watch-december-2026-trailers-cast-plot-more/","https://von.gov.ng/toyin-abraham-reveals-high-profile-cast-for-bestie/","https://www.vanguardngr.com/2026/11/3-nigerian-movies-to-look-forward-to-in-cinemas-this-detty-december/"]',
 '50% 40%'),

('the-perfect-spec', 'The Perfect Spec', null,
 'A faith-based romantic comedy about a woman determined to find the ideal husband before the year ends. BamBam’s first lead role in cinemas, with gospel singer Limoblaze in his acting debut.',
 '/events/the-perfect-spec.jpg', null,
 '["Romance","Comedy"]', '2026-11-06', 'cinema',
 '["Michelle Bello"]', '["Ololade Okedare","Ayobola Eniola"]', '["Gbolahan Gafar","Ololade Okedare","Ayobola Eniola"]', 'Kinsman Studios', 'Cinemax',
 '[{"name":"Bamike Olawunmi (BamBam)","role":"Oye"},{"name":"Vine Olugu"},{"name":"Samuel Onwubiko (Limoblaze)"},{"name":"Segilola Ogidan"},{"name":"Seun Ajayi"},{"name":"Ifeanyi Kalu"}]',
 'Lagos premiere, 1 November 2026',
 '["https://guardian.ng/life/film/the-perfect-spec-brings-faith-love-to-big-screen/","https://www.qed.ng/bambam-makes-cinema-debut-with-the-perfect-spec/","https://whatkeptmeup.com/nigerian-film-news/limoblaze-the-perfect-spec-romcom-trailer/","https://silverbirdcinemas.com/movie/the-perfect-spec/"]',
 '50% 30%'),

('issakaba-returns', 'Issakaba Returns', 'The Issakaba Boys are back, 25 years later',
 'Twenty-five years after Issakaba, Ebube and the Issakaba Boys return to face a new wave of crime and insecurity in present-day Nigeria. Lancelot Oduwa Imasuen, who made the original, directs.',
 '/events/issakaba-the-return.jpg', null,
 '["Action"]', '2026-11-13', 'cinema',
 '["Lancelot Oduwa Imasuen"]', '[]', '["Lancelot Oduwa Imasuen"]', null, 'Blue Pictures',
 '[{"name":"Sam Dede","role":"Ebube"},{"name":"Chidi Mokeme"},{"name":"Iyabo Ojo"},{"name":"Regina Daniels"},{"name":"Nosa Rex"},{"name":"Alex Osifo"}]',
 null,
 '["https://www.vanguardngr.com/2026/11/nollywood-sequel-issakaba-the-return-hits-cinemas-after-25-years/","https://uhurutimes.com/nollywood-sequel-issakaba-the-return-hits-cinemas-after-25-years/","https://www.legit.ng/entertainment/movies/1734545-issakaba-returns-25-years-regina-daniels-iyabo-ojo-feature-nollywood-hit-movie-trailer/","https://silverbirdcinemas.com/movie/issakaba-returns/"]',
 '50% 30%')
on conflict (slug) do update set
  title = excluded.title, tagline = excluded.tagline, synopsis = excluded.synopsis, poster = excluded.poster, trailer_url = excluded.trailer_url,
  genres = excluded.genres, release_date = excluded.release_date, release_type = excluded.release_type,
  directors = excluded.directors, writers = excluded.writers, producers = excluded.producers, studio = excluded.studio, distributor = excluded.distributor,
  cast_list = excluded.cast_list, premiere = excluded.premiere, source_urls = excluded.source_urls, focus = excluded.focus, updated_at = now();

notify pgrst, 'reload schema';
