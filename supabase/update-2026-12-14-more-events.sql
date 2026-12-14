-- 14 December 2026. Safe to re-run. Three more events, outside Lagos.
--   1. Johnny's Room Live 8 in Port Harcourt, 18 Dec (every tier from the official ticket page, checked 14 Dec).
--   2. Ibom Christmas Unplugged 4.0, Unity Park, Uyo, 30 Nov to 1 Jan (free; Akwa Ibom State's festival site).
--   3. The Akwa Ibom Christmas Carols Festival, 18 Dec, inside it (free).

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, lat, lng, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types)
select p.id, v.title, v.slug, v.description, v.category, 'physical', v.venue_name, v.venue_address, v.lat, v.lng, v.start_date, v.end_date, v.start_time, v.end_time,
       v.is_free, v.price, 'NGN', v.image_url, v.logo, 'public', 'published', 'event', v.organizer_name, true, v.source_url, v.links, v.ticket_types
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p,
  (values
    ('Johnny''s Room Live 8: Port Harcourt', 'johnnys-room-live-8-port-harcourt-2026',
     E'Johnny Drille brings the eighth Johnny''s Room Live to Port Harcourt: an intimate, full-band night of his songs, the last stop of the 2026 tour after Lagos, Abuja, Benin and Asaba.\n\nWhen\nFriday 18 December 2026, 6pm.\n\nWhere\nCelebr8 Event Center, Olu Obasanjo Road, Port Harcourt\n\nTickets\n• Early bird ₦10,000 (sold out)\n• Standard ₦15,000 (sold out)\n• Besties, for two ₦26,000 (sold out)\n• Standard, second wave ₦20,000 (sold out)\n• Standard, final wave ₦30,000\n• VIP ₦50,000\n• VVIP, a seat at a Gold Table ₦100,000\n• Couples, two seats at a Gold Table ₦200,000\n• Gold Table for 10, with drinks ₦1,000,000\n• Premium Table for 10, premium drinks, front row ₦2,000,000\n\nGood to know\nNo outside drinks.',
     'Concert', 'Celebr8 Event Center', 'Olu Obasanjo Road, Port Harcourt, Rivers', 4.8121586, 7.0030301,
     date '2026-12-18', date '2026-12-18', '18:00'::time, null::time, false, 30000::numeric,
     '/images/events/johnnys-room-live-8-port-harcourt-2026-official.jpg', null, 'Echoes in the Fields',
     'https://www.stayassist.com.ng/events/jrlph',
     '{"tickets": "https://www.stayassist.com.ng/events/jrlph", "website": "https://johnnydrille.tix.to/jrl8", "instagram": "johnnydrille"}'::jsonb,
     '[{"id": "early", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Early bird", "price": 10000, "sold_out": true},
       {"id": "standard", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Standard", "price": 15000, "sold_out": true},
       {"id": "besties", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Besties", "about": "Admits 2", "price": 26000, "sold_out": true},
       {"id": "wave-2", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Standard, second wave", "price": 20000, "sold_out": true},
       {"id": "wave-3", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Standard, final wave", "price": 30000},
       {"id": "vip", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "VIP", "about": "VIP area", "price": 50000},
       {"id": "vvip", "tag": "gold", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "VVIP", "about": "A seat at a Gold Table", "price": 100000},
       {"id": "couples", "tag": "gold", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Couples", "about": "Two seats at a Gold Table", "price": 200000},
       {"id": "gold-table", "tag": "gold", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Gold Table", "about": "Up to 10, with drinks", "price": 1000000},
       {"id": "premium-table", "tag": "gold", "url": "https://www.stayassist.com.ng/events/jrlph", "name": "Premium Table", "about": "Up to 10, premium drinks, front row", "price": 2000000}]'::jsonb),

    ('Ibom Christmas Unplugged 4.0', 'ibom-christmas-unplugged-2026',
     E'Akwa Ibom''s 33-day Christmas village at Unity Park, Uyo: the taste of Akwa Ibom, its food, culture and heritage. Each of the 31 local government areas takes a day to show off its dishes, dances and crafts.\n\nWhen\nMonday 30 November 2026 to Friday 1 January 2027.\n\nWhere\nThe Akwa Ibom Christmas Village, Unity Park, Uyo\n\nHighlights\n• Tue 15 Dec: Women''s Day\n• Wed 16 Dec: ALGON Night\n• Fri 18 Dec: the Akwa Ibom Christmas Carols Festival\n• Sat 19 Dec: Niger Delta Day\n• Mbopo Akwa Ibom, the 31-LGA pageant\n\nAlso there\nIbom Kitchen, with dishes from every LGA, from afang to ekpang nkukwo and seafood; the Ibibio Museum; a children''s park.\n\nEntry\nFree.',
     'Festival', 'Unity Park', 'Unity Park, Uyo, Akwa Ibom', null::numeric, null::numeric,
     date '2026-11-30', date '2027-01-01', null::time, null::time, true, 0::numeric,
     '/images/events/ibom-christmas-unplugged-2026-official.jpg', '/images/organisers/akwa-ibom-state.jpg', 'Akwa Ibom State Government',
     'https://ibomfest.akwaibomstate.gov.ng/',
     '{"website": "https://ibomfest.akwaibomstate.gov.ng/"}'::jsonb, '[]'::jsonb),

    ('Akwa Ibom Christmas Carols Festival 2026', 'akwa-ibom-christmas-carols-2026',
     E'Choirs from across the state fill the Unity Park amphitheatre for Akwa Ibom''s Christmas carols night, the gathering that once set a Guinness World Record for the largest assembly of choristers. Theme: Peace on Earth, Goodwill to Men.\n\nWhen\nFriday 18 December 2026.\n\nWhere\nThe Amphitheatre, Unity Park, Uyo\n\nGuest artistes\nTo be announced. Check back here soon.\n\nEntry\nFree. Part of Ibom Christmas Unplugged 4.0.',
     'Festival', 'Unity Park Amphitheatre', 'Unity Park, Uyo, Akwa Ibom', null::numeric, null::numeric,
     date '2026-12-18', date '2026-12-18', null::time, null::time, true, 0::numeric,
     '/images/events/akwa-ibom-christmas-carols-2026-official.jpg', '/images/organisers/akwa-ibom-state.jpg', 'Akwa Ibom State Government',
     'https://ibomfest.akwaibomstate.gov.ng/',
     '{"website": "https://ibomfest.akwaibomstate.gov.ng/"}'::jsonb, '[]'::jsonb)
  ) as v(title, slug, description, category, venue_name, venue_address, lat, lng, start_date, end_date, start_time, end_time, is_free, price,
         image_url, logo, organizer_name, source_url, links, ticket_types)
 where not exists (select 1 from public.events e where e.slug = v.slug);

select slug, start_date, is_free, price, jsonb_array_length(ticket_types) as tiers from public.events
 where slug in ('johnnys-room-live-8-port-harcourt-2026', 'ibom-christmas-unplugged-2026', 'akwa-ibom-christmas-carols-2026');
