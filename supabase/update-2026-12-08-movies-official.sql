-- 8 December 2026. Safe to re-run.
-- 1. Official posters, trailers and runtimes for the films already listed (sources: TMDB, the distributors' YouTube channels).
-- 2. Watch free on Wanda: watch_url holds a full film its makers put out free on their own official YouTube channel.
--    It plays inside Wanda's own player (embedded, nothing to download). Only official uploads, never re-uploads.
-- 3. Eight such films, each checked on its maker's channel on 8 December 2026.

alter table public.movies add column if not exists watch_url text;

-- 1. the films already listed
update public.movies set poster = '/events/the-four-poster.jpg', focus = null, runtime_min = 135, updated_at = now() where slug = 'the-four-no-one-fights-alone';
update public.movies set poster = '/events/baba-segis-wives-poster.jpg', focus = null, runtime_min = 119, updated_at = now() where slug = 'the-secret-lives-of-baba-segis-wives';
update public.movies set poster = '/events/five-figurines-poster.jpg', focus = null, updated_at = now() where slug = 'five-figurines';
update public.movies set poster = '/events/dear-ajayi-poster.jpg', focus = null, runtime_min = 116, updated_at = now() where slug = 'dear-ajayi';
update public.movies set poster = '/events/loving-itohan-poster.jpg', focus = null, runtime_min = 99, updated_at = now() where slug = 'loving-itohan';
update public.movies set poster = '/events/tele-x-zikora-poster.jpg', focus = null, runtime_min = 129, updated_at = now() where slug = 'tele-x-zikora';
update public.movies set poster = '/events/agbara-nla-poster.jpg', focus = null, runtime_min = 155, updated_at = now() where slug = 'agbara-nla-the-return';
update public.movies set runtime_min = 145, updated_at = now() where slug = 'issakaba-returns';
update public.movies set poster = '/events/bestie-poster.jpg', focus = null, trailer_url = 'https://www.youtube.com/watch?v=2sebeLyXf_U',
       writers = '["Toyin Abraham"]', premiere = coalesce(premiere, '13 December 2026'), updated_at = now() where slug = 'bestie';
update public.movies set trailer_url = 'https://www.youtube.com/watch?v=Lu0QGZIRrvM', updated_at = now() where slug = 'the-perfect-spec';

-- 3. free on Wanda
insert into public.movies (slug, title, tagline, synopsis, poster, focus, trailer_url, watch_url, genres, runtime_min, release_date, release_type,
                           directors, writers, producers, studio, cast_list, source_urls)
values
('ajuwaya-2-ghost-of-selema', 'Ajuwaya 2: Ghost of Selema', null,
 E'Anu, a youth corps member, becomes the focus of a troubled young man. Set on unravelling the mystery of his past, she finds he has more than a few reasons to be haunting her.',
 '/events/ajuwaya-2-ghost-of-selema.jpg', '45% 50%', 'https://www.youtube.com/watch?v=sxtObFB5mCY', 'https://www.youtube.com/watch?v=Du8tYLNZ3Oo',
 '["Horror", "Thriller"]', 77, '2026-02-06', 'streaming',
 '["Tolu LordTanner"]', '[]', '[]', 'LordTanner Studios',
 '[{"name":"Godspower Nwogwugwu"},{"name":"Damilola Onitilo"},{"name":"Ovy Godwin"},{"name":"Oyeyemi Adeoye"}]',
 '["https://www.youtube.com/watch?v=Du8tYLNZ3Oo", "https://www.youtube.com/watch?v=sxtObFB5mCY"]'),
('a-christmas-fairytale', 'A Christmas Fairytale', null,
 E'One TikTok challenge makes Moji realise she has never had the Christmas romance she always wanted. When the charming Chris Anthony asks her out, she lets Osaze coach her for the date. Then a practice kiss feels a little too real.',
 '/events/a-christmas-fairytale.jpg', '22% 50%', null, 'https://www.youtube.com/watch?v=D-eZz0IKrFk',
 '["Romance", "Comedy"]', 137, '2026-11-27', 'streaming',
 '[]', '[]', '[]', 'Omoni Oboli TV',
 '[{"name":"Toluwani George","role":"Moji"},{"name":"Vine Olugu"},{"name":"Paul Utomi"}]',
 '["https://www.youtube.com/watch?v=D-eZz0IKrFk"]'),
('my-mothers-christmas-guest', 'My Mother’s Christmas Guest', null,
 E'Amara brings her boyfriend home for Christmas, only to find her ex-fiancé waiting, invited by her mother. As the family revives a cherished Christmas tradition, old feelings return, and Amara is torn between the man she came home with and the man she almost married.',
 '/events/my-mothers-christmas-guest.jpg', '72% 50%', null, 'https://www.youtube.com/watch?v=VUzt40TJCKM',
 '["Romance", "Comedy"]', 124, '2026-11-13', 'streaming',
 '[]', '[]', '[]', 'Omoni Oboli TV',
 '[{"name":"Ekama Etim-Inyang","role":"Amara"},{"name":"Bobby Ekpe"},{"name":"Paul Utomi"},{"name":"Harriet Akinola"},{"name":"Desmond Bryce"},{"name":"Margaret Echeghe"},{"name":"Raymond Umenze (Kage)"}]',
 '["https://www.youtube.com/watch?v=VUzt40TJCKM"]'),
('a-secret-for-the-season', 'A Secret for the Season', 'She came to Lagos searching for her father',
 E'Benita Edet grew up believing her father was dead. In Lagos, chasing the truth, she ends up working closely with Kennedy Idahosa, her demanding boss’s charming son. Their clashes turn into chemistry, while his mother plans his future and her own family’s secrets threaten everything.',
 '/events/a-secret-for-the-season.jpg', '22% 50%', null, 'https://www.youtube.com/watch?v=lL4jB2KM514',
 '["Romance", "Drama"]', 133, '2026-11-20', 'streaming',
 '[]', '[]', '[]', 'Omoni Oboli TV',
 '[{"name":"John Ekanem"},{"name":"Chisom Agoawuike","role":"Benita Edet"},{"name":"Tina Mba"},{"name":"Paul Utomi"},{"name":"Peace Adegoke"}]',
 '["https://www.youtube.com/watch?v=lL4jB2KM514"]'),
('like-mother-like-scar', 'Like Mother Like Scar', null,
 E'When an unexpected encounter threatens the life Mary has carefully built, she is forced to face a past she thought she had left behind, and to question everything she knows about love, family and forgiveness.',
 '/events/like-mother-like-scar.jpg', '45% 50%', null, 'https://www.youtube.com/watch?v=oBkxgn-YoX4',
 '["Drama"]', 116, '2026-11-27', 'streaming',
 '[]', '[]', '[]', 'The Ogunmola Company',
 '[{"name":"Uche Jombo"},{"name":"Toyin Abraham"},{"name":"Bolaji Ogunmola"},{"name":"Odunlade Adekola"},{"name":"Taiye Arimoro"},{"name":"Blessing Onwukwe"}]',
 '["https://www.youtube.com/watch?v=oBkxgn-YoX4"]'),
('we-are-all-guilty', 'We Are All Guilty', 'How far would you go to protect the people you love?',
 E'Dumebi has built her career defending the accused, sure that everyone deserves a fair trial. Then a shocking crime hits close to home, and she is caught between family loyalty, an uncomfortable truth and the price of doing what is right.',
 '/events/we-are-all-guilty.jpg', '40% 50%', null, 'https://www.youtube.com/watch?v=Xnj-jqfIjiY',
 '["Drama", "Thriller"]', 92, '2026-11-27', 'streaming',
 '["Remi Ibinola"]', '["Onyinye Ifedozie"]', '["Vincent Nwachukwu"]', 'Only Good Films',
 '[{"name":"Lydia Lawrence-Nze"},{"name":"Bimbo Ademoye"},{"name":"Daniel Etim Effiong"},{"name":"Emeka Nwagbaraocha"},{"name":"Heavenly Dera Osadebe"}]',
 '["https://www.youtube.com/watch?v=Xnj-jqfIjiY"]'),
('when-silence-sings', 'When Silence Sings', 'Sometimes the loudest cries are the ones nobody hears',
 E'After years abroad, Tife comes home with a beautiful voice and a determination to pursue music. Her father, a respected pastor haunted by his past, has other plans. When an influential music executive offers her the chance of a lifetime, she must find her voice without losing herself.',
 '/events/when-silence-sings.jpg', '62% 50%', null, 'https://www.youtube.com/watch?v=uLqxNN-uJz4',
 '["Drama", "Faith", "Music"]', 141, '2026-11-26', 'streaming',
 '[]', '[]', '[]', 'Love Story Media',
 '[{"name":"Bambam Olawunmi","role":"Tife"},{"name":"Stan Nze"}]',
 '["https://www.youtube.com/watch?v=uLqxNN-uJz4"]'),
('the-rising', 'The Rising', null,
 E'When family becomes a source of pain and love brings unexpected trials, two women face choices that could change their lives. Bound by betrayal, friendship and the search for a fresh start, they must find the strength to rise.',
 '/events/the-rising.jpg', '20% 50%', null, 'https://www.youtube.com/watch?v=zBKQo1_eT78',
 '["Drama"]', 119, '2026-11-26', 'streaming',
 '[]', '[]', '[]', 'Premium Pictures Studio',
 '[{"name":"Sonia Uche"},{"name":"Teniola Aladese"},{"name":"Bryan Okwara"},{"name":"Anthony Woode"}]',
 '["https://www.youtube.com/watch?v=zBKQo1_eT78"]')
on conflict (slug) do update set
  title = excluded.title, tagline = excluded.tagline, synopsis = excluded.synopsis, poster = excluded.poster, focus = excluded.focus,
  trailer_url = excluded.trailer_url, watch_url = excluded.watch_url, genres = excluded.genres, runtime_min = excluded.runtime_min,
  release_date = excluded.release_date, release_type = excluded.release_type, directors = excluded.directors, writers = excluded.writers,
  producers = excluded.producers, studio = excluded.studio, cast_list = excluded.cast_list, source_urls = excluded.source_urls,
  status = 'published', updated_at = now();

select slug, title, poster, trailer_url, watch_url, runtime_min from public.movies order by watch_url nulls first, release_date;
