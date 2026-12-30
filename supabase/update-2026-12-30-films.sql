-- 30 December 2026. Safe to re-run. Two Christmas films.
-- 1. A Child Called Stay: free, in full, on Bimbo Ademoye's own channel, so it plays on Wanda from there.
--    Director and writer from the crew list and IMDb (some reports name Bimbo Ademoye, who produced and leads).
-- 2. One Detty Night: on KAVA since 24 December. Writer and director from Pulse, The Nollywood Reporter and the crew list.

insert into public.movies (slug, title, synopsis, poster, focus, trailer_url, watch_url, genres, runtime_min, release_date, release_type,
                           platform, platform_url, directors, writers, producers, studio, cast_list, source_urls, status)
select v.slug, v.title, v.synopsis, v.poster, v.focus, v.trailer_url, v.watch_url, v.genres::jsonb, v.runtime_min, v.release_date, 'streaming',
       v.platform, v.platform_url, v.directors::jsonb, v.writers::jsonb, v.producers::jsonb, v.studio, v.cast_list::jsonb, v.source_urls::jsonb, 'published'
  from (values
    ('a-child-called-stay', 'A Child Called Stay',
     E'Ireoluwa and Durosimi have been married six years, and the child they pray for will not come. The doctors find no reason, the family will not stop asking, and the answers people offer reach back to abiku, the Yoruba belief in children who come only to leave. Faith, tradition and old family secrets meet in one home.',
     '/events/a-child-called-stay.jpg', '25% 50%', null, 'https://www.youtube.com/watch?v=2srDeu-HQxo',
     '["Drama", "Family"]', 153, date '2026-12-25', 'YouTube', 'https://www.youtube.com/@bimboademoyetv',
     '["Great-Valentine Edochie"]', '["Ukeme Ninedays"]', '["Bimbo Ademoye"]', 'A3 Studios',
     '[{"name":"Bimbo Ademoye","role":"Ireoluwa"},{"name":"John Ekanem","role":"Durosimi"},{"name":"Bambam Olawunmi","role":"Morenike"},{"name":"Ekama Etim-Inyang","role":"Enem"},{"name":"Remi Surutu","role":"Mama Ire"},{"name":"Keji Yusuf","role":"Iya Simi"},{"name":"Moc Madu","role":"Ben"},{"name":"Bimbo Olanrewaju","role":"Pastor Femi"}]',
     '["https://en.wikipedia.org/wiki/A_Child_Called_Stay", "https://nollywood.com/movies/a-child-called-stay-2026/crew", "https://thewillnews.com/5-things-to-know-about-bimbo-ademoyes-a-child-called-stay-film/"]'),

    ('one-detty-night', 'One Detty Night',
     E'It is Detty December and Dinma is turning 23. She heads out into Lagos with her best friends Sola, Nkoyo and Zahra for one good night. Lagos has other plans, and every detour is wilder than the last.',
     '/events/one-detty-night.jpg', null, 'https://www.youtube.com/watch?v=iIgTxN1HkA8', null,
     '["Comedy", "Drama"]', 92, date '2026-12-24', 'KAVA', 'https://www.kava.tv',
     '["Isioma Osaje"]', '["Isioma Osaje"]', '["Chinaza Onuzo", "Zulumoke Oyibo"]', 'Inkblot Productions and FilmOne Studios',
     '[{"name":"Genoveva Umeh"},{"name":"Efe Irele"},{"name":"Martha Ehinome"},{"name":"Amal Umar"},{"name":"Chuks Joseph"},{"name":"Uzor Arukwe"},{"name":"Bimbo Akintola"},{"name":"Nkechi Blessing Sunday"},{"name":"Ibrahim Suleiman"},{"name":"Eronini Osinachi"},{"name":"Nancy Isime"},{"name":"Blossom Chukwujekwu"}]',
     '["https://thenollywoodreporter.com/film/one-detty-night-kava-tv-nollywood-film/", "https://nollywood.com/movies/one-detty-night", "https://www.pulse.ng/story/kava-tv-and-lagos-life-partner-for-historic-one-night-only-in-game-premiere-of-one-detty-night-on-christmas-eve-2026122410073847771"]')
  ) as v(slug, title, synopsis, poster, focus, trailer_url, watch_url, genres, runtime_min, release_date, platform, platform_url, directors, writers, producers, studio, cast_list, source_urls)
 where not exists (select 1 from public.movies m where m.slug = v.slug);

select slug, release_date, platform, watch_url is not null as plays_on_wanda from public.movies where slug in ('a-child-called-stay', 'one-detty-night');
