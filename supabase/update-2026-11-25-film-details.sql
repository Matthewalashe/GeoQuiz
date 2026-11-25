-- 25 November 2026. Safe to re-run. Fuller film pages (like IMDb): official trailers, plots, runtimes,
-- studios and distributors, more cast with their characters. Film events show the studio or distributor
-- as organiser, never a credit line. Researched; anything not confirmed stays empty.
-- Trailers are the official uploads: FilmOne NG (No Fury, Dear Ajayi, Loving Itohan) and FAAN TV (The Four teaser).

update public.movies set
  synopsis = 'Esosa and three fiercely loyal women see their friendship tested when the stakes become painfully personal. Funke Akindele’s new drama about friendship, motherhood and resilience.',
  trailer_url = 'https://www.youtube.com/watch?v=weS3mH3BZ1Y',
  studio = 'FAAN TV (Funke Akindele Network)',
  distributor = 'FilmOne Entertainment',
  cast_list = '[{"name":"Funke Akindele","role":"Labake"},{"name":"Waje","role":"Esosa"},{"name":"Bisola Aiyeola","role":"Todun"},{"name":"Chioma Chukwuka","role":"Somto"},{"name":"Richard Mofe-Damijo","role":"Chief Osusuowo"},{"name":"Timini Egbuson","role":"Sossick"},{"name":"Lateef Adedimeji","role":"Rotimi"},{"name":"Ali Nuhu","role":"Bala"},{"name":"Uzor Arukwe","role":"Calistus"}]'::jsonb,
  source_urls = '["https://culturecustodian.com/funke-akindele-announces-new-feature-film-the-four-set-for-global-release-on-december-11/","https://www.premiumtimesng.com/entertainment/nollywood/901882-funke-akindele-sets-another-december-box-office-test-with-the-four.html","https://shockng.com/december-blockbuster-funke-akindele-cast-members-the-four-no-one-fights-alone/","https://www.youtube.com/watch?v=weS3mH3BZ1Y"]'::jsonb,
  updated_at = now()
where slug = 'the-four-no-one-fights-alone';

update public.movies set
  title = 'Jagun Jagun 2: War of Warriors',
  tagline = 'The sequel to Femi Adebayo’s 2023 Yoruba epic',
  synopsis = 'Jagun Jagun followed Gbotija, a young man who joins the army of the feared warlord Ogundiji. War of Warriors returns to that world in a story of vengeance, political turmoil and war, with Femi Adebayo, Funke Akindele, Kwam 1 and Pasuma among the cast.',
  directors = '["Tope Adebayo Salami","Adebayo Tijani"]'::jsonb,
  studio = 'Euphoria360 Media',
  distributor = 'Netflix',
  source_urls = '["https://von.gov.ng/femi-adebayo-to-premier-jagun-jagun-2-on-netflix/","https://premiumtimesng.com/entertainment/nollywood/917662-femi-adebayo-unveils-funke-akindele-kwam-1-pasuma-late-ogogo-others-for-jagun-jagun-2.html","https://tribuneonlineng.com/jagun-jagun-2-set-for-december-release/","https://shockng.com/jagun-jagun-2-war-of-warriors-netflix-nigerian-movie-2026/"]'::jsonb,
  updated_at = now()
where slug = 'jagun-jagun-2';

update public.movies set
  synopsis = 'In 1990s south-west Nigeria, estranged sisters Ade and Titi Ajayi are forced to live under one roof while caring for their paralysed mother. Ade is devout and the family’s only breadwinner; Titi wants to be a singer. Living in their late father’s shadow, old resentments come back.',
  trailer_url = 'https://www.youtube.com/watch?v=t3WoajNaHbw',
  runtime_min = 115,
  distributor = 'FilmOne Entertainment',
  cast_list = '[{"name":"Bimbo Akintola"},{"name":"Uzoamaka Power"},{"name":"Tosin Adeyemi"},{"name":"Lanre Hassan"},{"name":"William Benson"}]'::jsonb,
  source_urls = '["https://www.screendaily.com/news/dear-ajayi-first-nigerian-film-in-giornate-degli-autori-boarded-for-sales/5218815.article","https://premiumtimesng.com/entertainment/nollywood/914465-oscars-2027-nigeria-submits-dear-ajayi-for-international-feature-category.html","https://deadline.com/2026/08/dear-ajayi-venice-giornate-damilola-orimogunje-1237061884/","https://mayana.film/dear-ajayi-2/","https://www.youtube.com/watch?v=t3WoajNaHbw"]'::jsonb,
  updated_at = now()
where slug = 'dear-ajayi';

update public.movies set
  trailer_url = 'https://www.youtube.com/watch?v=f1d7xpuNeVI',
  distributor = 'FilmOne Entertainment',
  source_urls = '["https://businessday.ng/arts-and-life/article/nancy-isime-makes-executive-producer-debut-with-loving-itohan/","https://www.bellanaija.com/2026/10/nancy-isime-loving-itohan-movie-trailer/","https://www.youtube.com/watch?v=f1d7xpuNeVI"]'::jsonb,
  updated_at = now()
where slug = 'loving-itohan';

update public.movies set
  synopsis = 'A marriage that looks perfect hides a betrayal. When it comes out, the wife sets out on a relentless path of revenge, and the confrontation that follows threatens to tear two families apart.',
  trailer_url = 'https://www.youtube.com/watch?v=hihBo8tMKYw',
  runtime_min = 115,
  genres = '["Thriller","Drama"]'::jsonb,
  studio = 'Inkblot Productions',
  distributor = 'FilmOne Entertainment',
  cast_list = '[{"name":"Jim Iyke"},{"name":"Nse Ikpe-Etim"},{"name":"Lilian Esoro"},{"name":"Tina Mba"},{"name":"Jide Awobona"},{"name":"Prisca Okeke"},{"name":"Nosa Rex"},{"name":"Kameel Audu"}]'::jsonb,
  source_urls = '["https://www.bellanaija.com/2026/10/nollywood-movies-cinemas-october-2026/","https://www.bellanaija.com/2026/11/nollywood-movies-cinemas-november-2026/","https://nollywood.com/movies/no-fury","https://www.youtube.com/watch?v=hihBo8tMKYw"]'::jsonb,
  updated_at = now()
where slug = 'no-fury';

-- film events: the studio (or the distributor), not a credit line
update public.events e set organizer_name = v.org, title = coalesce(v.title, e.title), updated_at = now()
from (values
  ('the-four-in-cinemas-2026', 'FAAN TV (Funke Akindele Network)', null),
  ('jagun-jagun-2-netflix-2026', 'Euphoria360 Media', 'Jagun Jagun 2: War of Warriors (on Netflix)'),
  ('loving-itohan-in-cinemas-2026', 'FilmOne Entertainment', null),
  ('no-fury-in-cinemas-2026', 'Inkblot Productions', null),
  ('dear-ajayi-in-cinemas-2026', 'FilmOne Entertainment', null)
) as v(slug, org, title)
where e.slug = v.slug;

notify pgrst, 'reload schema';
