-- 10 December 2026. Safe to re-run. Ticket prices for events that showed "To be announced",
-- each read from the seller's own checkout on 10 December 2026 (sold-out tiers marked):
--   • Flytime (House of RnB, Rhythm Unplugged, Flytime Fest days 1 to 3): cene.xyz event pages
--   • FutureFest (Kaytranada, YBNL The Reunion, Asake M$NEY in Lagos): app.futurefest.live
--   • Next Chapter launch party: popouttickets.com/events/nxc
--   • Badagry to the World: tix.africa/discover/badagry-to-the-world-concert-2026
-- Prices are the seller's ticket prices, before the seller's own booking fees.

-- Flytime's House of RnB
update public.events set price = 400000, is_free = false, start_time = '19:00', end_date = '2026-12-21', end_time = '03:00',
  description = E'Brandy headlines House of R&B, from Flytime, at the Eko Convention Centre: one night for R&B, its voices, hits and nostalgia, to open Flytime''s December.\n\nWhen\nSunday 20 December 2026, 7pm. Ages 18 and over.\n\nWhere\nEko Convention Centre, Eko Hotel and Suites, Victoria Island\n\nTickets\n• Floor, standing (first wave) ₦400,000, right in front of the stage\nUp to 4 tickets each.',
  ticket_types = '[{"id": "floor", "name": "Floor, standing", "about": "First wave. Right in front of the stage", "price": 400000}]'::jsonb
 where slug = 'house-of-rnb-brandy-2026';

-- Coca-Cola Rhythm Unplugged
update public.events set price = 350000, is_free = false, start_time = '19:00', end_date = '2026-12-22', end_time = '03:00',
  ticket_types = '[{"id": "mezzanine", "name": "Mezzanine balcony, seated", "about": "First wave", "price": 350000},
                   {"id": "floor", "tag": "gold", "name": "Floor, standing", "about": "First wave. Right in front of the stage", "price": 400000}]'::jsonb
 where slug = 'rhythm-unplugged-2026';

-- Flytime Fest, three nights, each with its own checkout
update public.events set price = 250000, is_free = false,
  ticket_types = '[{"id": "d1-mezzanine", "url": "https://cene.xyz/event-details/003ddf-flytime-fest-2026-day-1-22-december", "name": "Tue 22 Dec: Mezzanine balcony, seated", "about": "Latto, A Boogie wit da Hoodie, Sexyy Red", "price": 250000},
                   {"id": "d1-floor", "url": "https://cene.xyz/event-details/003ddf-flytime-fest-2026-day-1-22-december", "name": "Tue 22 Dec: Floor, standing", "about": "Latto, A Boogie wit da Hoodie, Sexyy Red", "price": 350000},
                   {"id": "d2-floor-w1", "url": "https://cene.xyz/event-details/2df2f5-flytime-fest-day-2-5-december", "name": "Wed 23 Dec: Floor seats, first wave", "about": "Babyface and Aṣa", "price": 400000, "sold_out": true},
                   {"id": "d2-floor-w2", "url": "https://cene.xyz/event-details/2df2f5-flytime-fest-day-2-5-december", "name": "Wed 23 Dec: Floor seats, second wave", "about": "Babyface and Aṣa", "price": 400000},
                   {"id": "d3-mezzanine", "url": "https://cene.xyz/event-details/eabac0-flytime-fest-day-3-24-december", "name": "Thu 24 Dec: Mezzanine balcony, seated", "about": "Wizkid and Ayra Starr", "price": 250000},
                   {"id": "d3-floor", "url": "https://cene.xyz/event-details/eabac0-flytime-fest-day-3-24-december", "name": "Thu 24 Dec: Floor, standing", "about": "Wizkid and Ayra Starr. Second wave", "price": 300000}]'::jsonb
 where slug = 'flytime-fest-2026';

-- FutureFest nights
update public.events set price = 50000, is_free = false, start_time = '22:00', end_date = '2026-12-14', end_time = '06:00',
  description = replace(replace(description, E'Sunday 13 December 2026.', E'Sunday 13 December 2026, 10pm to 6am.'),
                        E'On app.futurefest.live.', E'• Blur Pass ₦50,000: standing on the main dancefloor'),
  ticket_types = '[{"id": "blur", "name": "Blur Pass", "about": "Standing on the main dancefloor", "price": 50000}]'::jsonb
 where slug = 'kaytranada-future-fest-2026';

update public.events set price = 100000, is_free = false, start_time = '19:00', end_date = '2026-12-19', end_time = '05:00',
  ticket_types = '[{"id": "general", "name": "General access", "about": "Standing", "price": 100000}]'::jsonb
 where slug = 'ybnl-the-reunion-2026';

update public.events set price = 100000, is_free = false, start_time = '19:00', end_date = '2026-12-21', end_time = '02:00',
  description = regexp_replace(description, E'Announced prices:[^\\n]*', E'• General access ₦100,000, standing'),
  ticket_types = '[{"id": "general", "name": "General access", "about": "Standing", "price": 100000}]'::jsonb
 where slug = 'asake-money-in-lagos-2026';

update public.events set price = 50000, is_free = false,
  description = replace(description, E'Day passes in the FutureFest app.', E'• 13 December, Kaytranada: Blur Pass ₦50,000\n• 18 December, YBNL: general access ₦100,000\n• 20 December, Asake: general access ₦100,000'),
  ticket_types = '[{"id": "kaytranada", "name": "Sun 13 Dec: Kaytranada, Blur Pass", "about": "Standing on the main dancefloor", "price": 50000},
                   {"id": "ybnl", "name": "Fri 18 Dec: YBNL The Reunion", "about": "General access, standing", "price": 100000},
                   {"id": "asake", "name": "Sun 20 Dec: Asake, M$NEY in Lagos", "about": "General access, standing", "price": 100000}]'::jsonb
 where slug = 'future-fest-2026';

-- Next Chapter launch party
update public.events set price = 12000, is_free = false,
  links = coalesce(links, '{}'::jsonb) || '{"tickets": "https://popouttickets.com/events/nxc"}'::jsonb,
  description = replace(description, E'Prices: To be announced. Check back here soon.', E'• Early bird ₦10,000 (sold out)\n• Regular ₦12,000\n• VIP ₦25,000 (sold out); VIP wave 2 ₦30,000: VIP area and free shots before midnight\n• Stage access ₦60,000: VIP area and the stage'),
  ticket_types = '[{"id": "early", "name": "Early bird", "price": 10000, "sold_out": true},
                   {"id": "regular", "name": "Regular", "about": "Phase 1", "price": 12000},
                   {"id": "vip", "tag": "gold", "name": "VIP", "about": "VIP area, free shots before midnight", "price": 25000, "sold_out": true},
                   {"id": "vip2", "tag": "gold", "name": "VIP wave 2", "about": "VIP area, free shots before midnight", "price": 30000},
                   {"id": "stage", "tag": "black", "name": "Stage access", "about": "VIP area and the stage", "price": 60000}]'::jsonb
 where slug = 'next-chapter-launch-party-2026';

-- Badagry to the World
update public.events set price = 3000, is_free = false,
  description = replace(description, E'On badagrytotheworld.com.', E'• Regular ₦2,000 (sold out); now ₦3,000\n• VIP ₦15,000\n• Table for 5 (Medaho) ₦200,000\n• Table for 10 (Aholu) ₦500,000'),
  ticket_types = '[{"id": "regular-early", "name": "Regular", "about": "First release", "price": 2000, "sold_out": true},
                   {"id": "regular", "name": "Regular", "price": 3000},
                   {"id": "vip", "tag": "gold", "name": "VIP", "price": 15000},
                   {"id": "table5", "tag": "black", "name": "Table for 5 (Medaho)", "price": 200000},
                   {"id": "table10", "tag": "black", "name": "Table for 10 (Aholu)", "price": 500000}]'::jsonb
 where slug = 'badagry-to-the-world-2026';

select slug, price, jsonb_array_length(ticket_types) tiers, start_time, end_time from public.events
 where slug in ('house-of-rnb-brandy-2026', 'rhythm-unplugged-2026', 'flytime-fest-2026', 'kaytranada-future-fest-2026', 'ybnl-the-reunion-2026',
                'asake-money-in-lagos-2026', 'future-fest-2026', 'next-chapter-launch-party-2026', 'badagry-to-the-world-2026') order by start_date;
