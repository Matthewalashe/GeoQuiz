-- 14 December 2026. Safe to re-run. New and updated events, each read from the organiser's or seller's own pages on
-- 14 December 2026 (prices are the seller's ticket prices, before booking fees):
--   • Waje: The Unexpected Christmas: tix.africa/discover/theunexpectedchristmas (public tiers only; the ₦0 rows
--     there are sponsor and partner allocations, not tickets on sale)
--   • CULTUR ALWAYS WINS Lagos, the Cultur FM festival with Hennessy and Pepsi (12 to 23 December):
--     cultur.fm/cawlagos2026 and its event pages, tix.africa/discover/cfmvsmbp and tix.africa/discover/cfmlagosdec2026.
--     Earlier releases for the closing night are marked sold out: the organiser's page lists tickets from the 3rd release.

-- 1. Waje: The Unexpected Christmas (was "To be announced")
update public.events set price = 40000, is_free = false, start_time = '18:00', end_time = '23:59',
  venue_name = 'National Theatre (Wole Soyinka Centre)', venue_address = 'National Theatre, Iganmu, Lagos',
  links = coalesce(links, '{}'::jsonb) || '{"tickets": "https://tix.africa/discover/theunexpectedchristmas", "website": "https://www.bookwaje.com"}'::jsonb,
  description = E'Waje''s Christmas concert at the National Theatre: music, theatre and festive cheer, with the Unexpected 100 Children''s Choir, 100 young singers aged 12 to 17, on stage with her.\n\nWhen\nSunday 20 December 2026. Red carpet from 4pm, doors at 5:30pm, show at 6pm.\n\nWhere\nNational Theatre (Wole Soyinka Centre), Iganmu, Lagos\n\nTickets\n• The Joy Seat ₦40,000\n• The Celebration Seat ₦60,000\n• Family Christmas ₦120,000\n• Front Row Experience ₦200,000\n• Presidential Experience ₦500,000',
  ticket_types = '[{"id": "joy", "url": "https://tix.africa/discover/theunexpectedchristmas", "name": "The Joy Seat", "price": 40000},
                   {"id": "celebration", "url": "https://tix.africa/discover/theunexpectedchristmas", "name": "The Celebration Seat", "price": 60000},
                   {"id": "family", "url": "https://tix.africa/discover/theunexpectedchristmas", "name": "Family Christmas", "about": "For the family", "price": 120000},
                   {"id": "front", "tag": "gold", "url": "https://tix.africa/discover/theunexpectedchristmas", "name": "Front Row Experience", "price": 200000},
                   {"id": "presidential", "tag": "gold", "url": "https://tix.africa/discover/theunexpectedchristmas", "name": "Presidential Experience", "price": 500000}]'::jsonb
 where slug = 'waje-unexpected-christmas-2026';

-- 2. CULTUR ALWAYS WINS Lagos: the festival, and its two ticketed nights on their own pages
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types)
select p.id, v.title, v.slug, v.description, v.category, 'physical', v.venue_name, v.venue_address, v.start_date, v.end_date, v.start_time, v.end_time,
       false, v.price, 'NGN', v.image_url, '/images/organisers/cultur-fm.jpg', 'public', 'published', 'event', 'Cultur FM', true, v.source_url, v.links, v.ticket_types
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p,
  (values
    ('CULTUR ALWAYS WINS Lagos 2026', 'cultur-always-wins-lagos-2026',
     E'Cultur FM''s first Lagos festival, with Hennessy and Pepsi: seven events over twelve days of DJs, parties and football, ending with the Cultur FM Lagos closing night at Livespot.\n\nWhen\nSaturday 12 to Wednesday 23 December 2026.\n\nThe programme\n• Fri 18 Dec: Cultur FM x DJ Shawn, 6:30pm to 11pm. Free, sign up for a place\n• Sat 19 Dec: Pitch Invasion, community football and music. Free, sign up for a place\n• Mon 21 Dec: Cultur FM vs Mainland Block Party, Diaspora vs Lagos DJ battle, SpaceHub Lekki, 6pm. Presale ₦12,000\n• Wed 23 Dec: Cultur FM Lagos, the closing night, Livespot Entertarium, 9pm to 5am. From ₦14,000\n\nAlready held: Open Decks (12 Dec) and Cultur FM x DJ CasperSandra (13 Dec) at Red Bar. Cultur & Friends (17 Dec) is invite only.\n\nGood to know\n18 and over, with a valid ID.',
     'Festival', 'Across Lagos', 'Lekki and Victoria Island, Lagos', date '2026-12-12', date '2026-12-23', '18:00'::time, null::time, 12000::numeric,
     '/images/events/cultur-always-wins-lagos-2026-official.jpg', 'https://cultur.fm/cawlagos2026/',
     '{"tickets": "https://cultur.fm/cawlagos2026/", "website": "https://cultur.fm/cawlagos2026/", "instagram": "culturfm"}'::jsonb,
     '[{"id": "shawn", "url": "https://cultur.fm/cawlagos2026/culturfmxdjshawndec18/", "name": "Fri 18 Dec: Cultur FM x DJ Shawn", "about": "Free. Sign up for a place", "price": 0},
       {"id": "pitch", "url": "https://cultur.fm/cawlagos2026/pitchinvasiondec19/", "name": "Sat 19 Dec: Pitch Invasion", "about": "Community football. Free, sign up for a place", "price": 0},
       {"id": "mbp", "url": "https://tix.africa/discover/cfmvsmbp", "name": "Mon 21 Dec: Cultur FM vs Mainland Block Party", "about": "Presale, SpaceHub Lekki", "price": 12000},
       {"id": "closing", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Wed 23 Dec: Cultur FM Lagos closing night", "about": "3rd release, Livespot Entertarium", "price": 14000},
       {"id": "closing-stage", "tag": "gold", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Wed 23 Dec: Stage access", "price": 80000}]'::jsonb),
    ('Cultur FM vs Mainland Block Party: Diaspora vs Lagos', 'cultur-fm-vs-mainland-block-party-2026',
     E'Part of CULTUR ALWAYS WINS Lagos: Cultur FM''s diaspora DJs face Mainland Block Party''s Lagos DJs, round after round and back to back, and the crowd crowns the winner. With Hennessy and Pepsi.\n\nWhen\nMonday 21 December 2026, 6pm to midnight.\n\nWhere\nSpaceHub Lekki, 6 General Ogomudia Road, Lekki Phase 1, Lagos\n\nTickets\n• Presale ₦12,000\n\nGood to know\n18 and over, with a valid ID.',
     'Hangout', 'SpaceHub Lekki', '6 General Ogomudia Road, Lekki Phase 1, Lagos', date '2026-12-21', date '2026-12-21', '18:00'::time, '23:59'::time, 12000::numeric,
     '/images/events/cultur-fm-vs-mainland-block-party-2026-official.jpg', 'https://cultur.fm/cawlagos2026/culturfmvsmainlandblockpartydec21/',
     '{"tickets": "https://tix.africa/discover/cfmvsmbp", "website": "https://cultur.fm/cawlagos2026/culturfmvsmainlandblockpartydec21/", "instagram": "culturfm"}'::jsonb,
     '[{"id": "presale", "url": "https://tix.africa/discover/cfmvsmbp", "name": "Presale", "price": 12000}]'),
    ('Cultur FM Lagos 2026: the closing night', 'cultur-fm-lagos-closing-2026',
     E'The closing night of CULTUR ALWAYS WINS Lagos and Cultur FM''s third December show in Lagos, after two sold-out years: Lagos selectors to warm up, then Cultur FM''s DJs till morning. With Hennessy and Pepsi. Line-up to be announced.\n\nWhen\nWednesday 23 December 2026, 9pm to 5am.\n\nWhere\nLivespot Entertarium, 4 Oba Elegushi Beach Road, Lekki Phase 1, Lagos\n\nTickets\n• Lagosians presale ₦10,000 (sold out)\n• Extra presale ₦12,000 (sold out)\n• 2nd release ₦13,000 (sold out)\n• 3rd release ₦14,000\n• Stage access ₦80,000\n• Tables: Kinda Happy ₦750,000, Happy ₦1,400,000, Extremely Happy ₦2,500,000\n\nGood to know\n18 and over, with a valid ID. Free parking, first come, first served.',
     'Hangout', 'Livespot Entertarium', '4 Oba Elegushi Beach Road, Lekki Phase 1, Lagos', date '2026-12-23', date '2026-12-24', '21:00'::time, '05:00'::time, 14000::numeric,
     '/images/events/cultur-fm-lagos-closing-2026-official.jpg', 'https://cultur.fm/cawlagos2026/culturfmlagosdec23/',
     '{"tickets": "https://tix.africa/discover/cfmlagosdec2026", "website": "https://cultur.fm/cawlagos2026/culturfmlagosdec23/", "instagram": "culturfm"}'::jsonb,
     '[{"id": "presale", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Lagosians presale", "price": 10000, "sold_out": true},
       {"id": "extra-presale", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Extra presale", "price": 12000, "sold_out": true},
       {"id": "release-2", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "2nd release", "price": 13000, "sold_out": true},
       {"id": "release-3", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "3rd release", "price": 14000},
       {"id": "stage", "tag": "gold", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Stage access", "price": 80000},
       {"id": "table-1", "tag": "gold", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Table: Kinda Happy", "price": 750000},
       {"id": "table-2", "tag": "gold", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Table: Happy", "price": 1400000},
       {"id": "table-3", "tag": "gold", "url": "https://tix.africa/discover/cfmlagosdec2026", "name": "Table: Extremely Happy", "price": 2500000}]')
  ) as v(title, slug, description, category, venue_name, venue_address, start_date, end_date, start_time, end_time, price, image_url, source_url, links, ticket_types)
 where not exists (select 1 from public.events e where e.slug = v.slug);

select slug, start_date, price, jsonb_array_length(ticket_types) as tiers from public.events
 where slug in ('waje-unexpected-christmas-2026', 'cultur-always-wins-lagos-2026', 'cultur-fm-vs-mainland-block-party-2026', 'cultur-fm-lagos-closing-2026');
