-- 10 December 2026. Safe to re-run. New listings, each checked on its official page on 10 December 2026.
-- Events (every ticket tier and price from the seller's own checkout page; sold-out tiers marked):
--   • Seyi Vibez Live in Abuja, 19 Dec: apitix.com/product/seyi-vibez-live-in-abuja (Apitainment Music Festival)
--   • Traffic Club II, Altecation Edition, 24 Dec: mainlandblockparty.com/event/traffic-club-ii-altecation-edition
--   • Mainland BlockParty: Mission 27k, 1 Jan 2027: mainlandblockparty.com/event/mainland-blockparty-mission-27k
-- Learning:
--   • Google Play x Unity Game Developer Training, closes 13 Dec: gameupacademy.com/google-play-unity-program (and unity.com/blog)
-- Films:
--   • Everything Is New Again (Inkblot, dir. Chinaza Onuzo): in cinemas from 30 Jan 2026 (FilmOne's official trailer),
--     on Netflix from 18 Dec 2026 (Legit.ng, 7 Dec 2026; BellaNaija, 1 Dec 2026). Poster from Nollycritic's review.
-- Deadlines re-checked on the official pages, unchanged: Mono Fellowship (30 Dec 2026), Femi Bewaji (8 Jan 2027),
-- iDICE bootcamp cohort 1 (10 Jan 2027).

with admin as (
  select id from public.profiles where role = 'admin'
  order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (title, slug, description, category, venue_name, venue_address, sd, ed, st, et, price, image_url, logo, organizer_name, links, ticket_types, source_url) as (values
('Seyi Vibez Live in Abuja', 'seyi-vibez-abuja-2026',
 E'Seyi Vibez brings his street-pop to the Abuja Velodrome for one night, presented by the Apitainment Music Festival.\n\nWhen\nSaturday 19 December 2026, from 7pm.\n\nWhere\nAbuja Velodrome, Abuja. Three entrances: VIP, tables and the Box; standing; seating.\n\nTickets\n• Regular standing ₦30,000 (sold out)\n• Regular seating ₦50,000\n• VIP with refreshments ₦150,000, limited seats\n• Table for 8 with drinks and chops ₦3,000,000\n• Table for 10 with drinks and chops ₦5,000,000\n• The Billion Dollar Box: ₦1,000,000 a seat, or ₦20,000,000 for the whole room of 20. A private air-conditioned room with its own bartender, waiter and toilets, drinks included, and the best view of the stage.\nYour QR ticket is emailed after payment.\n\nQuestions\ncontact@apitainment.com',
 'Concert', 'Abuja Velodrome', 'Abuja', date '2026-12-19', null::date, time '19:00', null::time, 50000,
 '/images/events/seyi-vibez-abuja-2026-official.jpg', '/images/organisers/apitainment.jpg', 'Apitainment Music Festival',
 '{"tickets": "https://www.apitix.com/product/seyi-vibez-live-in-abuja/", "website": "https://www.apitix.com/product/seyi-vibez-live-in-abuja/"}'::jsonb,
 '[{"id": "standing", "name": "Regular standing", "price": 30000, "sold_out": true},
   {"id": "seating", "name": "Regular seating", "price": 50000},
   {"id": "vip", "tag": "gold", "name": "VIP", "about": "With refreshments. Limited seats", "price": 150000},
   {"id": "table8", "tag": "black", "name": "Table for 8", "about": "Drinks and chops included", "price": 3000000},
   {"id": "table10", "tag": "black", "name": "Table for 10", "about": "Drinks and chops included", "price": 5000000},
   {"id": "box-seat", "tag": "black", "name": "Billion Dollar Box, one seat", "about": "Private room, drinks included", "price": 1000000},
   {"id": "box-room", "tag": "black", "name": "Billion Dollar Box, whole room", "about": "20 seats, drinks included", "price": 20000000}]'::jsonb,
 'https://www.apitix.com/product/seyi-vibez-live-in-abuja/'),

('Traffic Club II: Altecation Edition', 'traffic-club-ii-2026',
 E'Traffic Club, the underground night for Nigeria''s alternative music, returns to Lagos on Christmas Eve. Odunsi (The Engine) and Cruel Santino headline, with SSSOUNDGAWD as special guest. A night for new sounds and the artists who shaped them, presented by Mainland BlockParty and QuackTails.\n\nWhen\nThursday 24 December 2026, 8pm to 4am.\n\nWhere\nLagos Island. Venue: To be announced. Check back here soon.\n\nTickets\n• Speed ticket, general entry ₦15,000',
 'Concert', 'To be announced', 'Lagos Island, Lagos', date '2026-12-24', date '2026-12-25', time '20:00', time '04:00', 15000,
 '/images/events/traffic-club-ii-2026-official.jpg', '/images/organisers/mainland-blockparty.jpg', 'Mainland BlockParty x QuackTails',
 '{"tickets": "https://mainlandblockparty.com/event/traffic-club-ii-altecation-edition/", "website": "https://mainlandblockparty.com/event/traffic-club-ii-altecation-edition/", "instagram": "mainlandblockparty"}'::jsonb,
 '[{"id": "speed", "name": "Speed ticket", "about": "General entry", "price": 15000}]'::jsonb,
 'https://mainlandblockparty.com/event/traffic-club-ii-altecation-edition/'),

('Mainland BlockParty: Mission 27k', 'mainland-blockparty-2027',
 E'Mainland BlockParty starts 2027 the way it starts every year: a New Year''s Day festival in Ikeja with music, DJs and the whole Mainland in one place. Running since 2018, it has become a fixture of the Lagos calendar, with past editions headlined by Adekunle Gold and Seyi Vibez.\n\nWhen\nFriday 1 January 2027, from 8pm.\n\nWhere\nIkeja, Lagos. Venue: To be announced. Check back here soon.\n\nTickets\n• Rockstar, general entry: early bird ₦7,500, wave 1 ₦10,000 and wave 2 ₦12,500 (all sold out); wave 3 ₦15,000\n• Legend early bird ₦50,000: vantage view on the platform, private entry, free merch and a cocktail shot\n• District 6 ₦1,000,000: standing section for 6, two premium bottles, chasers and a shisha pot\n• District 9 ₦2,000,000: seated section for 8, four premium bottles, chasers and a shisha pot\n• District 12 ₦3,000,000: seated section for 10, a ₦1,500,000 drink spend, a shisha pot and a food platter\nEvery section includes free merch.',
 'Festival', 'To be announced', 'Ikeja, Lagos', date '2027-01-01', null::date, time '20:00', null::time, 15000,
 '/images/events/mainland-blockparty-2027-official.jpg', '/images/organisers/mainland-blockparty.jpg', 'Mainland BlockParty',
 '{"tickets": "https://mainlandblockparty.com/event/mainland-blockparty-mission-27k/", "website": "https://mainlandblockparty.com/event/mainland-blockparty-mission-27k/", "instagram": "mainlandblockparty"}'::jsonb,
 '[{"id": "rockstar-early", "name": "Rockstar early bird", "about": "General entry", "price": 7500, "sold_out": true},
   {"id": "rockstar-w1", "name": "Rockstar wave 1", "about": "General entry", "price": 10000, "sold_out": true},
   {"id": "rockstar-w2", "name": "Rockstar wave 2", "about": "General entry", "price": 12500, "sold_out": true},
   {"id": "rockstar-w3", "name": "Rockstar wave 3", "about": "General entry", "price": 15000},
   {"id": "legend", "tag": "gold", "name": "Legend early bird", "about": "Platform view, private entry, merch and a cocktail shot", "price": 50000},
   {"id": "district6", "tag": "black", "name": "District 6", "about": "Standing section for 6, two bottles", "price": 1000000},
   {"id": "district9", "tag": "black", "name": "District 9", "about": "Seated section for 8, four bottles", "price": 2000000},
   {"id": "district12", "tag": "black", "name": "District 12", "about": "Seated section for 10, ₦1.5m drink spend", "price": 3000000}]'::jsonb,
 'https://mainlandblockparty.com/event/mainland-blockparty-mission-27k/')
)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types)
select admin.id, r.title, r.slug, r.description, r.category, 'physical', r.venue_name, r.venue_address, r.sd, r.ed, r.st, r.et,
       false, r.price, 'NGN', r.image_url, r.logo, 'public', 'published', 'event', r.organizer_name, true, r.source_url, r.links, r.ticket_types
  from rows r cross join admin
 where not exists (select 1 from public.events e where e.slug = r.slug);

-- Learning: Google Play x Unity, free, online, for Nigeria (also South Africa and Kenya)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links)
select p.id, 'Google Play x Unity Game Developer Training', 'google-play-unity-2027',
  E'Free online training in game development from Google Play and Unity, run by GameUp Academy, for people in Nigeria, South Africa and Kenya. Pick a track, learn at your own pace, and work towards the Unity Certified Associate certification.\n\nTracks\n• Game Developer: for computer science, programming, game development, interactive media, film, architecture and related fields\n• Programmer: coding knowledge, such as C#, is required\n• Artist: for people who use 3D content tools\n\nWhat you get\n• 30+ hours of self-paced learning on Unity Academy\n• Weekly live sessions with Unity instructors, and sessions with Google and Unity specialists\n• About 20 exam-preparation sessions\n• A free voucher for the Unity Certified Associate exam, for eligible participants\n• A capstone Game Jam to build and show your work\n\nWho can apply\n• Aged 18 or over, living in or a national of Nigeria, South Africa or Kenya\n• A laptop that can run Unity, and an internet connection\n• No Unity experience needed\n\nTimeline\n• Training: 15 January to 30 April 2027\n• Certification exam: May 2027\n• Game Jam: June 2027\n\nApply by\nSunday 13 December 2026.',
  'Course', 'virtual', 'Online', null, date '2026-12-13', date '2026-12-13', null::time, null::time,
  true, 'NGN', '/images/events/google-play-unity-2027-official.jpg', '/images/organisers/gameup-academy.jpg', 'public', 'published', 'event',
  'GameUp Academy, with Google Play and Unity', true, 'https://gameupacademy.com/google-play-unity-program',
  jsonb_build_object('apply', jsonb_build_array(jsonb_build_object('label', 'Apply now', 'url', 'https://gameupacademy.com/google-play-unity-program/apply')),
                     'register', 'https://gameupacademy.com/google-play-unity-program/apply', 'website', 'https://gameupacademy.com/google-play-unity-program')
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'google-play-unity-2027');

-- Films: Everything Is New Again reaches Netflix
insert into public.movies (slug, title, tagline, synopsis, poster, focus, trailer_url, genres, release_date, release_type, platform,
                           directors, writers, producers, studio, distributor, cast_list, source_urls)
values
('everything-is-new-again', 'Everything Is New Again', 'Love doesn’t follow rules. It rewrites them.',
 E'An older woman and devoted mother finds unexpected love with a younger man. Their happiness meets harsh judgement and ridicule from his friends, and as feelings deepen and loyalties are tested, one question remains: who gets to decide what love should look like? In cinemas from 30 January 2026, and on Netflix from 18 December.',
 '/events/everything-is-new-again-poster.jpg', null, 'https://www.youtube.com/watch?v=7tFeJ_WIzyQ',
 '["Romance", "Drama"]', '2026-12-18', 'streaming', 'Netflix',
 '["Chinaza Onuzo"]', '["Nicole Chikwe"]', '[]', 'Inkblot Productions', 'Netflix',
 '[{"name":"Mercy Aigbe"},{"name":"Vine Olugu","role":"Ekene"},{"name":"Desmond Elliot"},{"name":"Nancy Isime"},{"name":"Olumide Oworu"},{"name":"Ngozi Nwosu"},{"name":"Aderonke Onuoha"},{"name":"Shammah Agah"},{"name":"Abayomi Alvin"},{"name":"Gbubemi Ejeye"},{"name":"Angel Unigwe"},{"name":"Gbemi Akinlade"}]',
 '["https://www.youtube.com/watch?v=7tFeJ_WIzyQ", "https://www.legit.ng/entertainment/movies/1745110-top-10-nollywood-movies-2026-5-december-blockbusters-watch/", "https://www.bellanaija.com/2026/12/nollywood-movies-december-2026-netflix-cinemas/", "https://www.stylevitae.com/article/nicole-chikwe-s-screenwriting-debut-is-better-than-you"]')
on conflict (slug) do nothing;

select slug, status, category, start_date, start_time, price from public.events
 where slug in ('seyi-vibez-abuja-2026', 'traffic-club-ii-2026', 'mainland-blockparty-2027', 'google-play-unity-2027') order by start_date;
select slug, release_date, release_type, platform from public.movies where slug = 'everything-is-new-again';
