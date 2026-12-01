-- 1 December 2026. Safe to re-run. Official flyers from the organisers for December events, and the ticket details
-- they give. Nine listed events swap their photo for the organiser's flyer; Davido's residency gets its prices
-- (from ₦80,000, on dmwhq.com). Fifteen events from the Lagos State December 2026 calendar join Wanda, each from its
-- own flyer. Left out: Àríyá Village (only last year's flyer is out) and Flytime Circle (no flyer with details yet).

update public.events set image_url = '/images/events/adekunle-gold-greatest-showman-2026-official.jpg', links = coalesce(links, '{}'::jsonb) || '{"website": "https://thegreatestshowman.co", "tickets": "https://www.jetronticket.com/ag-2026"}'::jsonb where slug = 'adekunle-gold-greatest-showman-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/asake-money-in-lagos-2026-official.jpg', description = case when description like '%0902 691 8845%' then description else description || '

Table bookings: 0902 691 8845.' end where slug = 'asake-money-in-lagos-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/dance-eko-2026-official.jpg', links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.danceeko.com", "tickets": "https://www.danceeko.com"}'::jsonb where slug = 'dance-eko-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/davido-oriade-residency-2026-official.jpg', start_time = '19:00', price = 80000, links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.dmwhq.com/residency", "tickets": "https://www.dmwhq.com/residency"}'::jsonb, description = replace(replace(description, 'Ticket prices: To be announced. Check back here soon.', 'From ₦80,000 to ₦2,000,000. VIP includes lounge and after-party access. On dmwhq.com, where the nights are close to selling out.'), 'Thursday 17 to Saturday 19 December 2026.', 'Thursday 17 to Saturday 19 December 2026, 7pm each night.') where slug = 'davido-oriade-residency-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/elite-fest-2026-official.jpg', links = coalesce(links, '{}'::jsonb) || '{"website": "https://elitefestival.org"}'::jsonb where slug = 'elite-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/future-fest-2026-official.jpg', links = coalesce(links, '{}'::jsonb) || '{"website": "https://app.futurefest.live", "tickets": "https://app.futurefest.live"}'::jsonb, description = replace(description, '• 18 December: YBNL, The Reunion', '• 13 December: Kaytranada
• 18 December: YBNL, The Reunion') where slug = 'future-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/house-of-rnb-brandy-2026-official.jpg', start_time = '19:00', links = coalesce(links, '{}'::jsonb) || '{"tickets": "https://cene.xyz"}'::jsonb, description = replace(description, 'Ticket prices: To be announced. Check back here soon.', 'When
Sunday 20 December 2026, 7pm.

Tickets and tables
On sale now on cene.xyz. Prices: To be announced. Check back here soon.') where slug = 'house-of-rnb-brandy-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/spinall-eko-groove-2026-official.jpg', start_time = '20:00', links = coalesce(links, '{}'::jsonb) || '{"website": "https://ekogroove.com", "tickets": "https://ekogroove.com", "instagram": "ekogroove"}'::jsonb, description = replace(description, 'Tickets and times: To be announced. Check back here soon.', 'When
Sunday 20 December 2026, 8pm.

Tickets
On ekogroove.com. Prices: To be announced. Check back here soon.') where slug = 'spinall-eko-groove-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set image_url = '/images/events/waje-unexpected-christmas-2026-official.jpg', start_time = '18:00', description = replace(description, 'Tickets and times: To be announced. Check back here soon.', 'When
Sunday 20 December 2026. Red carpet from 4pm, doors open at 5:30pm and the show starts at 6pm.

Tickets
Prices: To be announced. Check back here soon.') where slug = 'waje-unexpected-christmas-2026' and organizer_id in (select id from public.profiles where role = 'admin');

insert into public.event_categories (name) values ('Concert'), ('Festival'), ('Exhibition'), ('Conference'), ('Hangout'), ('Launch Party'), ('Beach Day') on conflict (name) do nothing;

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Art of Technology Lagos 8.0', 'art-of-technology-lagos-2026', 'The eighth Art of Technology Lagos, the tech and innovation gathering with the Lagos State Ministry of Innovation, Science and Technology: talks, exhibitions and demos on bridging policy and innovation. It is on the Lagos State Government’s December 2026 calendar.

When
Thursday 3 December 2026, from 9am.

Where
Landmark Event Centre, Oniru, Victoria Island, Lagos

Tickets
Register on aotlagos.com.', 'Conference', 'physical', 'Landmark Event Centre', 'Water Corporation Road, Oniru, Victoria Island, Lagos', date '2026-12-03', null, '09:00', null, false, 'NGN', '/images/events/art-of-technology-lagos-2026-official.jpg', 'public', 'published', 'event', 'Art of Technology Lagos', true, '{"website": "https://aotlagos.com", "tickets": "https://aotlagos.com", "instagram": "artoftechnologylagos"}'::jsonb, 'https://www.instagram.com/artoftechnologylagos/p/DgXvtuaiweE/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'art-of-technology-lagos-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Wear Nigeria', 'wear-nigeria-2026', 'Three days of Nigerian fashion, textiles and culture: a symposium, an exhibition, a pop-up shop and a runway show. It is on the Lagos State Government’s December 2026 calendar.

When and where
• 3 to 4 December: Alliance Française de Lagos, Mike Adenuga Centre, Ikoyi
• Saturday 5 December, 5pm to 8pm: the runway show in the Grand Ballroom, Lagos Oriental Hotel, Victoria Island

Tickets
Regular ₦5,000, VIP ₦25,000.', 'Exhibition', 'physical', 'Alliance Française de Lagos and Lagos Oriental Hotel', 'Ikoyi and Victoria Island, Lagos', date '2026-12-03', date '2026-12-05', '17:00', 5000, false, 'NGN', '/images/events/wear-nigeria-2026-official.jpg', 'public', 'published', 'event', 'Wear Nigeria', true, '{"instagram": "wearnigeria_"}'::jsonb, 'https://www.instagram.com/wearnigeria_/p/DgW9rcERwMl/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'wear-nigeria-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Last Woman Standing Naija', 'last-woman-standing-2026', 'A Detty December games day for women: sack races, skipping, hula hoops, the deep-hold challenge and more, for a ₦1 million grand prize, with ₦1 million more shared from 2nd to 59th place and over 140 consolation prizes, including flight tickets. It is on the Lagos State Government’s December 2026 calendar.

When
Saturday 5 December 2026, 8am prompt. Arriving late may affect your eligibility.

Where
JJT Park, by the Lagos State House of Assembly, Alausa, Ikeja

Entry
Register on kandaval.com.ng.', 'Festival', 'physical', 'JJT Park', 'By the Lagos State House of Assembly, Alausa, Ikeja, Lagos', date '2026-12-05', null, '08:00', null, true, 'NGN', '/images/events/last-woman-standing-2026-official.jpg', 'public', 'published', 'event', 'Kandaval Communications', true, '{"website": "https://www.kandaval.com.ng/events/lastwomanstandingnaija"}'::jsonb, 'https://www.kandaval.com.ng/events/lastwomanstandingnaija'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'last-woman-standing-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Obi’s House Lagos Festival Experience', 'obis-house-2026', 'Obi’s House, the late-night party, brings its Lagos festival experience to the Hakuna Matata Theme Park at Eko Atlantic, presented with Eko Hotels and Suites. It is on the Lagos State Government’s December 2026 calendar.

When
Monday nights: 7, 14, 21 and 28 December 2026 and 4 January 2027. Doors open at 9pm.

Where
Hakuna Matata Theme Park, Eko Atlantic City, Victoria Island

Tickets
Through @obis.house on Instagram. Prices: To be announced. Check back here soon.', 'Hangout', 'physical', 'Hakuna Matata Theme Park', 'Eko Atlantic City, Victoria Island, Lagos', date '2026-12-07', date '2027-01-04', '21:00', null, false, 'NGN', '/images/events/obis-house-2026-official.jpg', 'public', 'published', 'event', 'Obi’s House with Eko Hotels', true, '{"instagram": "obis.house"}'::jsonb, 'https://www.instagram.com/obis.house/p/DgKKyKljEAL/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'obis-house-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Before We Know Ourselves: Onome Olotu', 'before-we-know-ourselves-onome-olotu-2026', 'Before We Know Ourselves, a solo exhibition of paintings by Onome Olotu at SOTO Gallery in Ikoyi. It is on the Lagos State Government’s December 2026 calendar.

When
On now until Tuesday 15 December 2026 (it opened on 4 November).

Where
SOTO Gallery, 10 Omo Osagie Street, Ikoyi, Lagos

Entry
Free.', 'Exhibition', 'physical', 'SOTO Gallery', '10 Omo Osagie Street, Ikoyi, Lagos', date '2026-12-01', date '2026-12-15', null, null, true, 'NGN', '/images/events/before-we-know-ourselves-onome-olotu-2026-official.jpg', 'public', 'published', 'event', 'SOTO Gallery', true, '{"instagram": "sotogallery"}'::jsonb, 'https://www.instagram.com/sotogallery/p/DfRgbE5RPzL/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'before-we-know-ourselves-onome-olotu-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Lagos feat. Paris Festival: Adekunle Gold and Tayc', 'lagos-feat-paris-2026', 'Lagos meets Paris: Adekunle Gold and the French singer Tayc on one stage at the J. Randle Centre. It is on the Lagos State Government’s December 2026 calendar.

When
Friday 11 December 2026, 7pm.

Where
J. Randle Centre for Yoruba Culture and History, Onikan, Lagos Island

Tickets
From ₦35,000, on lagosfeatparis.com. Table reservations: +234 916 7000 030.', 'Concert', 'physical', 'J. Randle Centre for Yoruba Culture and History', 'Onikan, Lagos Island', date '2026-12-11', null, '19:00', 35000, false, 'NGN', '/images/events/lagos-feat-paris-2026-official.jpg', 'public', 'published', 'event', 'Lagos feat. Paris', true, '{"website": "https://www.jrandlecentre.com/event/lagos-feat-paris/", "tickets": "https://lagosfeatparis.com"}'::jsonb, 'https://www.jrandlecentre.com/event/lagos-feat-paris/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'lagos-feat-paris-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'STiiM Vol. 5: Overtime', 'stiim-gamma-2026', 'A daytime coffee rave: DJs, coffee and dancing from noon, with WeAreAllChemicals headlining this fifth edition. It is on the Lagos State Government’s December 2026 calendar.

When
Saturday 12 December 2026, 12pm to 10pm.

Where
Gamma, 16 Milverton Road, Ikoyi

Tickets
On stiim.online. Prices: To be announced. Check back here soon.', 'Hangout', 'physical', 'Gamma Lagos', '16 Milverton Road, Ikoyi, Lagos', date '2026-12-12', null, '12:00', null, false, 'NGN', '/images/events/stiim-gamma-2026-official.jpg', 'public', 'published', 'event', 'STiiM', true, '{"website": "https://stiim.online", "tickets": "https://stiim.online", "instagram": "stiimofficial"}'::jsonb, 'https://www.instagram.com/stiimofficial/p/Df9pR6yoWaX/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'stiim-gamma-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Kaytranada at Future Fest ’26', 'kaytranada-future-fest-2026', 'The Grammy-winning producer and DJ Kaytranada plays Future Fest ’26 at Oasis Ground on Coastal Road. It is on the Lagos State Government’s December 2026 calendar.

When
Sunday 13 December 2026.

Where
Oasis Ground, Coastal Road, Victoria Island

Tickets
On app.futurefest.live. Prices: To be announced. Check back here soon.', 'Concert', 'physical', 'Oasis Ground', 'Coastal Road, Victoria Island, Lagos', date '2026-12-13', null, null, null, false, 'NGN', '/images/events/kaytranada-future-fest-2026-official.jpg', 'public', 'published', 'event', 'Future Fest', true, '{"website": "https://app.futurefest.live", "tickets": "https://app.futurefest.live", "instagram": "futurefest.live"}'::jsonb, 'https://www.instagram.com/futurefest.live/p/Df5ZU4ZqtMF/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'kaytranada-future-fest-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Mayorkun: 10 Years, 1 Mayor', 'mayorkun-10-years-1-mayor-2026', 'Mayorkun celebrates ten years in music with a concert at the National Theatre. It is on the Lagos State Government’s December 2026 calendar.

When
Sunday 13 December 2026.

Where
Wole Soyinka Centre for Culture and Creative Arts (the National Theatre), Iganmu

Tickets
On mayorkun.com. Prices: To be announced. Check back here soon.', 'Concert', 'physical', 'Wole Soyinka Centre for Culture and Creative Arts', 'National Theatre, Iganmu, Lagos', date '2026-12-13', null, null, null, false, 'NGN', '/images/events/mayorkun-10-years-1-mayor-2026-official.jpg', 'public', 'published', 'event', 'Mayorkun', true, '{"website": "https://mayorkun.com", "tickets": "https://mayorkun.com", "instagram": "iammayorkun"}'::jsonb, 'https://www.instagram.com/iammayorkun/p/DfkR9XtsYXK/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'mayorkun-10-years-1-mayor-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Street Souk 2026', 'street-souk-2026', 'Street Souk, the streetwear and sneaker convention: Nigerian and international brands, sneaker trading, music and food over two days. It is on the Lagos State Government’s December 2026 calendar.

When
Saturday 19 to Sunday 20 December 2026.

Where
Harbour Point, Victoria Island

Tickets
On streetsouk.com. Prices: To be announced. Check back here soon.', 'Festival', 'physical', 'Harbour Point', 'Wilmot Point Road, Victoria Island, Lagos', date '2026-12-19', date '2026-12-20', null, null, false, 'NGN', '/images/events/street-souk-2026-official.jpg', 'public', 'published', 'event', 'Street Souk', true, '{"website": "https://www.streetsouk.com", "tickets": "https://www.streetsouk.com", "instagram": "streetsouk"}'::jsonb, 'https://www.instagram.com/streetsouk/p/Df2b9CZomo4/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'street-souk-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Made-in-Nigeria Export Exhibition: The Lagos Showdown', 'made-in-nigeria-exhibition-2026', 'Nigerian processed foods and local products, from farm to table, shown by their makers to buyers and exporters. It is on the Lagos State Government’s December 2026 calendar.

When
Saturday 19 to Sunday 20 December 2026.

Where
Bevent Centre III, Obafemi Awolowo Way, Ikeja

Tickets
Visitors register on Eventbrite. For makers, stands cost ₦150,000 to ₦200,000: call 0908 830 9830 or 0818 650 5333.', 'Exhibition', 'physical', 'Bevent Centre III', 'Obafemi Awolowo Way, Ikeja, Lagos', date '2026-12-19', date '2026-12-20', null, null, false, 'NGN', '/images/events/made-in-nigeria-exhibition-2026-official.jpg', 'public', 'published', 'event', 'Bevents Logistic Synergy', true, '{"tickets": "https://www.eventbrite.com/e/made-in-nigeria-export-exhibition-2026-tickets-1988544195218"}'::jsonb, 'https://www.eventbrite.com/e/made-in-nigeria-export-exhibition-2026-tickets-1988544195218'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'made-in-nigeria-exhibition-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Next Chapter Launch Party', 'next-chapter-launch-party-2026', 'The launch party for Next Chapter, a clothing brand and more, with artists and DJs at Zuma Lagos. It is on the Lagos State Government’s December 2026 calendar.

When
Sunday 20 December 2026, 9pm to 4am.

Where
Zuma Lagos, Victoria Island

Dress code
Shades of blue, pink and white.

Tickets
Artists, DJs and prices: To be announced. Check back here soon.', 'Launch Party', 'physical', 'Zuma Lagos', 'Victoria Island, Lagos', date '2026-12-20', null, '21:00', null, false, 'NGN', '/images/events/next-chapter-launch-party-2026-official.jpg', 'public', 'published', 'event', 'Next Chapter', true, '{"tickets": "https://www.jaiyetracker.com/event/next-chapter-launch-party-1220"}'::jsonb, 'https://www.jaiyetracker.com/event/next-chapter-launch-party-1220'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'next-chapter-launch-party-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Eko Miami Beach Party: Lagos Edition', 'eko-miami-beach-party-2026', 'A Miami-style beach party on Ilashe from Detty Tours, with music, a pool and the beach. It is on the Lagos State Government’s December 2026 calendar.

When
Wednesday 23 December 2026, from 12pm.

Where
Ilashe Beach, reached by boat from Lagos

Tickets
On sale now on Eventbrite. Prices: To be announced. Check back here soon.', 'Beach Day', 'physical', 'Ilashe Beach', 'Ilashe, Lagos (by boat)', date '2026-12-23', null, '12:00', null, false, 'NGN', '/images/events/eko-miami-beach-party-2026-official.jpg', 'public', 'published', 'event', 'Detty Tours', true, '{"tickets": "https://www.eventbrite.com/e/eko-miami-beach-party-lagos-edition-tickets-2004092347159"}'::jsonb, 'https://www.eventbrite.com/e/eko-miami-beach-party-lagos-edition-tickets-2004092347159'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'eko-miami-beach-party-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Drunch in the City: Made in Africa', 'drunch-in-the-city-2026', 'A brunch that runs into the night, from Detty Tours: a three-course meal, drinks, music and entertainment. It is on the Lagos State Government’s December 2026 calendar.

When
Monday 28 December 2026, 3pm to 10pm.

Where
Lekki Leisure Park Event Centre, Lekki

Dress code
High-fashion African attire.

Tickets
On Eventbrite. Prices: To be announced. Check back here soon.', 'Hangout', 'physical', 'Lekki Leisure Park Event Centre', 'Lekki, Lagos', date '2026-12-28', null, '15:00', null, false, 'NGN', '/images/events/drunch-in-the-city-2026-official.jpg', 'public', 'published', 'event', 'Detty Tours', true, '{"tickets": "https://www.eventbrite.com/e/drunch-in-the-city-lagos-edition-tickets-2004093431402"}'::jsonb, 'https://www.eventbrite.com/e/drunch-in-the-city-lagos-edition-tickets-2004093431402'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'drunch-in-the-city-2026');
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, price, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select p.id, 'Padel & Pilates: Soft Life Wellness Morning', 'padel-and-pilates-2026', 'A soft-life wellness morning from Detty Tours: padel, Pilates, brunch and time to connect. It is on the Lagos State Government’s December 2026 calendar.

When
Wednesday 30 December 2026, in the morning.

Where
Padel X, Ikoyi

Tickets
On Eventbrite. Prices: To be announced. Check back here soon.', 'Hangout', 'physical', 'Padel X Ikoyi', 'Ikoyi, Lagos', date '2026-12-30', null, null, null, false, 'NGN', '/images/events/padel-and-pilates-2026-official.jpg', 'public', 'published', 'event', 'Detty Tours', true, '{"tickets": "https://www.eventbrite.com/e/padels-pilates-softlife-wellness-morning-tickets-2004094820557"}'::jsonb, 'https://www.eventbrite.com/e/padels-pilates-softlife-wellness-morning-tickets-2004094820557'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'padel-and-pilates-2026');

notify pgrst, 'reload schema';
