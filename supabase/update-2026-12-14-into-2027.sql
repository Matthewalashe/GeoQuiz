-- 14 December 2026. Safe to re-run. Into 2027.
--   1. Lagos Christmas Village, Teslim Balogun Stadium, 10 Dec to 10 Jan (every ticket from christmasinlagos.com, checked 14 Dec).
--   2. Àríyá Village, J. Randle Centre, 23 Dec to 3 Jan (Lagos State's December 2026 calendar; tickets not yet published).
--   3. African Travel Commission Tourism Summit 2027, Eko Hotel, 10 and 11 March (africantravelcommission.org/summit-2027).

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types)
select p.id, v.title, v.slug, v.description, v.category, 'physical', v.venue_name, v.venue_address, v.start_date, v.end_date, v.start_time, v.end_time,
       false, v.price, v.currency, v.image_url, v.logo, 'public', 'published', 'event', v.organizer_name, true, v.source_url, v.links, v.ticket_types
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p,
  (values
    ('Lagos Christmas Village', 'lagos-christmas-village-2026',
     E'A Christmas village in Surulere: a giant tree with a walk-through tunnel of light, a Christmas market and food, Father Christmas, live music on the Main Stage and sport in the Arena. Giant ludo, foosball, darts, table tennis, board games and bicycles come free with every ticket, with bouncing castles and toy cars for children.\n\nWhen\n10 December 2026 to 10 January 2027. Tuesday to Sunday, 12pm to 8pm, and to 10pm on special nights. Closed Mondays. Open on Christmas Day and New Year''s Day.\n\nWhere\nTeslim Balogun Stadium, Alhaji Masha Road, Surulere, Lagos. In through the West Gate, opposite the National Stadium.\n\nWhat''s on\n• Fri 18 to Sun 20 Dec: VR Games Weekend\n• Sat 19 Dec, 7am: Santa Fun Run, 5km, free to sign up\n• Wed 23 Dec: 121 Selah Group live\n• Thu 24 Dec: Carols by Candlelight\n• Sat 26 Dec: Boxing Day Showdown\n• Sun 27 Dec: The Recurrence in concert\n• Thu 31 Dec: New Year Countdown\n• Sun 10 Jan: Champions'' Finale and closing night\n\nTickets\n• Weekdays: adult ₦5,000, child (4 to 12) ₦2,500, family of four ₦12,500\n• Weekends and holidays: adult ₦10,000, child ₦5,000\n• Special nights (23, 24, 27 and 31 Dec): adult ₦15,000, child ₦7,500\n• Under 4s free with a paying adult\nGroups of 10 or more get 15% off day passes.',
     'Festival', 'Teslim Balogun Stadium', 'Alhaji Masha Road, Surulere, Lagos', date '2026-12-10', date '2027-01-10', '12:00'::time, '20:00'::time,
     5000::numeric, 'NGN', '/images/events/lagos-christmas-village-2026-official.jpg', '/images/organisers/lagos-christmas-village.jpg',
     'Zen Archery with the Lagos State Sports Commission', 'https://christmasinlagos.com/',
     '{"tickets": "https://tickets.christmasinlagos.com/?src=website", "website": "https://christmasinlagos.com/"}'::jsonb,
     '[{"id": "weekday-adult", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Weekday adult", "about": "Tuesday to Friday", "price": 5000},
       {"id": "weekday-child", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Weekday child", "about": "Ages 4 to 12", "price": 2500},
       {"id": "weekday-family", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Weekday family of four", "price": 12500},
       {"id": "weekend-adult", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Weekend adult", "about": "Weekends and holidays", "price": 10000},
       {"id": "weekend-child", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Weekend child", "about": "Ages 4 to 12", "price": 5000},
       {"id": "special-adult", "tag": "gold", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Special night adult", "about": "23, 24, 27 and 31 Dec", "price": 15000},
       {"id": "special-child", "tag": "gold", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Special night child", "about": "23, 24, 27 and 31 Dec", "price": 7500},
       {"id": "under-4", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Under 4s", "about": "With a paying adult", "price": 0}]'::jsonb),

    ('Àríyá Village', 'ariya-village-2026',
     E'Twelve days of Yoruba culture at the J. Randle Centre over Christmas and New Year, on the Lagos State Government''s December 2026 calendar.\n\nWhen\nWednesday 23 December 2026 to Sunday 3 January 2027.\n\nWhere\nJ. Randle Centre for Yorùbá Culture and History, Onikan, Lagos Island\n\nProgramme and tickets\nTo be announced. Check back here soon.',
     'Festival', 'J. Randle Centre', 'Onikan, Lagos Island, Lagos', date '2026-12-23', date '2027-01-03', null::time, null::time,
     null::numeric, 'NGN', '/images/places/fun-john-randle.jpg', null, 'J. Randle Centre', 'https://lagosstate.gov.ng/',
     '{}'::jsonb, '[]'::jsonb),

    ('African Travel Commission Tourism Summit 2027', 'atc-tourism-summit-2027',
     E'Two days for Africa''s tourism leaders, businesses and professionals to meet and shape what comes next for African travel. The African Travel Commission''s annual summit and exhibition comes to Lagos.\n\nWhen\nWednesday 10 and Thursday 11 March 2027.\n\nWhere\nEko Hotel & Suites, Victoria Island, Lagos\n\nTickets\n• Participant pass US$100, with a certificate of participation. Payable in naira.',
     'Conference', 'Eko Hotel & Suites', 'Adetokunbo Ademola Street, Victoria Island, Lagos', date '2027-03-10', date '2027-03-11', null::time, null::time,
     100::numeric, 'USD', '/images/events/atc-tourism-summit-2027-official.jpg', '/images/organisers/african-travel-commission.jpg',
     'African Travel Commission', 'https://www.africantravelcommission.org/summit-2027',
     '{"tickets": "https://www.africantravelcommission.org/summit-2027", "website": "https://www.africantravelcommission.org/summit-2027"}'::jsonb, '[]'::jsonb)
  ) as v(title, slug, description, category, venue_name, venue_address, start_date, end_date, start_time, end_time, price, currency,
         image_url, logo, organizer_name, source_url, links, ticket_types)
 where not exists (select 1 from public.events e where e.slug = v.slug);

select slug, start_date, end_date, price, currency, jsonb_array_length(ticket_types) as tiers from public.events
 where slug in ('lagos-christmas-village-2026', 'ariya-village-2026', 'atc-tourism-summit-2027');
