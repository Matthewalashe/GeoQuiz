-- 25 December 2026. Safe to re-run. Throwback: classic Nigerian films, free to watch in full on YouTube.
-- Tunde Kelani's Mainframe films are the director's own remastered uploads (TK ÒPÓMÚLÉRÓ channel). Osuofia in London and
-- Living in Bondage are fan uploads (listed anyway; taken down if the owners object). Facts from Wikipedia; Ayọ̀ Ni Mo Fẹ́'s
-- cast from the film's own upload. Posters: the uploads' key art, Living in Bondage's original cover.
-- Year-only films carry release_window = the year (shown as the year) and 1 January as the sort date.

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'saworoide', 'Saworoide', 'In the kingdom of Jogbo, every new king must take an ancient oath tied to Saworoide, the sacred talking drum. A greedy king skips it, corruption takes over, and a soldier seizes the throne. Tunde Kelani’s Yoruba classic about power and the people, remastered.', '/events/saworoide.jpg', '25% 50%', '["Drama", "Political"]'::jsonb,
       date '1999-01-01', '1999', 'cinema', '["Tunde Kelani"]'::jsonb, '["Akinwunmi Isola"]'::jsonb, '["Tunde Kelani", "Yemi Shodimu"]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Kola Oyewo", "role": "Oba Lapite"}, {"name": "Bukky Wright", "role": "Olori Tinuola"}, {"name": "Lere Paimo", "role": "Balogun"}, {"name": "Larinde Akinleye", "role": "Seriki"}, {"name": "Peter Fatomilola", "role": "Amawomaro"}, {"name": "Kunle Bamtefa", "role": "Ogagun Lagata"}]'::jsonb, '["https://en.wikipedia.org/wiki/Saworoide"]'::jsonb, 105, 'https://www.youtube.com/watch?v=8_P5CbuYz-s', 'published'
 where not exists (select 1 from public.movies where slug = 'saworoide');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'agogo-eewo', 'Agogo Èèwọ̀', 'The sequel to Saworoide. Jogbo’s chiefs crown a retired policeman, sure he will cover their looting. He wants the truth instead, and before the taboo gong Agogo Èèwọ̀, every thief must confess.', '/events/agogo-eewo.jpg', '75% 50%', '["Drama", "Political"]'::jsonb,
       date '2002-01-01', '2002', 'cinema', '["Tunde Kelani"]'::jsonb, '["Akinwunmi Isola"]'::jsonb, '["Tunde Kelani"]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Dejumo Lewis", "role": "Adebosipo"}, {"name": "Kunle Afolayan", "role": "Arese"}, {"name": "Lere Paimo", "role": "Balogun"}, {"name": "Bukky Wright", "role": "Tinuola"}, {"name": "Larinde Akinleye", "role": "Serike"}, {"name": "Khabirat Kafidipe", "role": "Arapa"}]'::jsonb, '["https://en.wikipedia.org/wiki/Agogo_Eewo"]'::jsonb, 106, 'https://www.youtube.com/watch?v=CxvnI0fCKZI', 'published'
 where not exists (select 1 from public.movies where slug = 'agogo-eewo');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'the-narrow-path', 'The Narrow Path', 'Days before her wedding, Awero is attacked by a childhood friend. When the secret comes out on her wedding night, two villages head for war, until the women stand up. From Bayo Adebowale’s novel.', '/events/the-narrow-path.jpg', '50% 50%', '["Drama"]'::jsonb,
       date '2006-01-01', '2006', 'cinema', '["Tunde Kelani"]'::jsonb, '["Niji Akanni", "Tunde Kelani"]'::jsonb, '["Tunde Kelani"]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Sola Asedeko", "role": "Awero"}, {"name": "Segun Adefila", "role": "Dauda"}, {"name": "Ayo Badmus", "role": "Lapade"}, {"name": "Seyi Fasuyi", "role": "Odejimi"}, {"name": "Khabirat Kafidipe", "role": "Peju"}, {"name": "Funke Akindele", "role": "Wunmi"}]'::jsonb, '["https://en.wikipedia.org/wiki/The_Narrow_Path_(2006_film)"]'::jsonb, 95, 'https://www.youtube.com/watch?v=BlXk25UDg3c', 'published'
 where not exists (select 1 from public.movies where slug = 'the-narrow-path');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'maami', 'Maami', 'Two days before the World Cup, a star footballer looks back on a childhood with little money and a mother who gave him everything, and on the father he never knew. Funke Akindele is Maami.', '/events/maami.jpg', '50% 50%', '["Drama", "Family"]'::jsonb,
       date '2012-02-03', null, 'cinema', '["Tunde Kelani"]'::jsonb, '["Tunde Babalola"]'::jsonb, '["Tunde Kelani"]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Funke Akindele", "role": "Maami"}, {"name": "Wole Ojo", "role": "Kashimawo"}, {"name": "Ayomide Abatti", "role": "Young Kashimawo"}, {"name": "Tamilore Kuboye", "role": "Dolapo"}, {"name": "Olumide Bakare", "role": "Otunba Bamisaye"}, {"name": "Yinka Davies", "role": "Singer"}]'::jsonb, '["https://en.wikipedia.org/wiki/Maami"]'::jsonb, 93, 'https://www.youtube.com/watch?v=PMUH9tK28GM', 'published'
 where not exists (select 1 from public.movies where slug = 'maami');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'dazzling-mirage', 'Dazzling Mirage', 'Funmiwo is brilliant, ambitious and living with sickle cell. As her career soars, love falls apart, then finds her again. Kemi Lala Akindoju and Kunle Afolayan in Tunde Kelani’s tender drama.', '/events/dazzling-mirage.jpg', '20% 50%', '["Drama", "Romance"]'::jsonb,
       date '2015-02-20', null, 'cinema', '["Tunde Kelani"]'::jsonb, '["Ade Solanke"]'::jsonb, '["Tunde Kelani"]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Kemi Lala Akindoju", "role": "Funmiwo"}, {"name": "Kunle Afolayan", "role": "Dotun"}, {"name": "Seun Akindele", "role": "Sanya"}, {"name": "Taiwo Ajai-Lycett", "role": "Sanya’s mum"}, {"name": "Bimbo Manuel", "role": "Dr Femi"}, {"name": "Carol King", "role": "Lola"}]'::jsonb, '["https://en.wikipedia.org/wiki/Dazzling_Mirage"]'::jsonb, 90, 'https://www.youtube.com/watch?v=Piid8x2OcOM', 'published'
 where not exists (select 1 from public.movies where slug = 'dazzling-mirage');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'the-campus-queen', 'The Campus Queen', 'Student life as a musical: songs, dance, activism and a fierce fight for power between the campus clubs. Written by Akinwunmi Isola, with music by Sound Sultan.', '/events/the-campus-queen.jpg', '35% 50%', '["Musical", "Drama"]'::jsonb,
       date '2004-04-01', '2004', 'cinema', '["Tunde Kelani"]'::jsonb, '["Akinwunmi Isola"]'::jsonb, '[]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Jide Kosoko", "role": "Obente"}, {"name": "Lere Paimo", "role": "Chief Bongo"}, {"name": "Segun Adefila", "role": "Toks"}, {"name": "Khabirat Kafidipe", "role": "Tolu"}, {"name": "Afeez Oyetoro", "role": "Kendy"}, {"name": "Sound Sultan"}]'::jsonb, '["https://en.wikipedia.org/wiki/The_Campus_Queen"]'::jsonb, 100, 'https://www.youtube.com/watch?v=E4la1jZowNw', 'published'
 where not exists (select 1 from public.movies where slug = 'the-campus-queen');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'ayo-ni-mo-fe', 'Ayọ̀ Ni Mo Fẹ́', 'Jumoke turns down wealth to stand by her struggling fiancé, Ayo, then learns on the eve of his secret wedding that he has left her for his boss’s daughter. One of Yoruba cinema’s boldest classics, from Tunde Kelani.', '/events/ayo-ni-mo-fe.jpg', '50% 50%', '["Drama", "Romance"]'::jsonb,
       date '1994-01-01', '1994', 'cinema', '["Tunde Kelani"]'::jsonb, '["Bola Anike Obot"]'::jsonb, '["Bola Anike Obot"]'::jsonb, 'Mainframe Film and Television Productions',
       '[{"name": "Yinka Oyedijo", "role": "Jumoke"}, {"name": "Israel Ademisoye", "role": "Ayo"}, {"name": "Bola Anike Obot", "role": "Adunni"}, {"name": "Lere Paimo"}, {"name": "Kareem Adepoju"}, {"name": "Toyin Adegbola"}, {"name": "Kayode Olaiya"}]'::jsonb, '["https://en.wikipedia.org/wiki/Ay%E1%BB%8D_Ni_M%E1%BB%8D_F%E1%BA%B9"]'::jsonb, 100, 'https://www.youtube.com/watch?v=Eey9qjI_So8', 'published'
 where not exists (select 1 from public.movies where slug = 'ayo-ni-mo-fe');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'osuofia-in-london', 'Osuofia in London', 'Osuofia, a proud village man, inherits his late brother’s fortune in London and flies over to claim it, wife-to-be included. The comedy of errors that made Nkem Owoh a household name.', '/events/osuofia-in-london.jpg', '40% 50%', '["Comedy"]'::jsonb,
       date '2003-01-01', '2003', 'cinema', '["Kingsley Ogoro"]'::jsonb, '["Kola Munis", "Emeka Obiakonwa", "Kingsley Ogoro"]'::jsonb, '["Kingsley Ogoro", "Kola Munis"]'::jsonb, 'Kingsley Ogoro Production',
       '[{"name": "Nkem Owoh", "role": "Osuofia"}, {"name": "Mara Derwent", "role": "Samantha"}, {"name": "Charles Angiama", "role": "Mr Charles"}, {"name": "Cynthia Okereke", "role": "Uremma"}, {"name": "Sebastian Hall", "role": "Jeeves"}]'::jsonb, '["https://en.wikipedia.org/wiki/Osuofia_in_London"]'::jsonb, 105, 'https://www.youtube.com/watch?v=hvlsLCb-7lY', 'published'
 where not exists (select 1 from public.movies where slug = 'osuofia-in-london');

insert into public.movies (slug, title, synopsis, poster, focus, genres, release_date, release_window, release_type,
                           directors, writers, producers, studio, cast_list, source_urls, runtime_min, watch_url, status)
select 'living-in-bondage', 'Living in Bondage', 'Andy Okeke wants money at any cost, and joins a cult that asks for the one thing he can never take back. The film that launched Nollywood’s home-video boom.', '/events/living-in-bondage.jpg', '50% 30%', '["Drama", "Thriller"]'::jsonb,
       date '1992-01-01', '1992', 'cinema', '["Chris Obi Rapu"]'::jsonb, '["Kenneth Nnebue", "Okechukwu Ogunjiofor"]'::jsonb, '["Kenneth Nnebue"]'::jsonb, null,
       '[{"name": "Kenneth Okonkwo", "role": "Andy Okeke"}, {"name": "Nnenna Nwabueze", "role": "Merit"}, {"name": "Okechukwu Ogunjiofor", "role": "Paul"}, {"name": "Ngozi Nwaneto", "role": "Caro"}, {"name": "Kanayo O. Kanayo", "role": "Chief Omego"}, {"name": "Francis Agu", "role": "Ichie Million"}]'::jsonb, '["https://en.wikipedia.org/wiki/Living_in_Bondage"]'::jsonb, 163, 'https://www.youtube.com/watch?v=aIOl2zOngFk', 'published'
 where not exists (select 1 from public.movies where slug = 'living-in-bondage');

select slug, title, release_date, release_window, watch_url from public.movies where watch_url is not null and release_date < date '2018-01-01' order by release_date;
