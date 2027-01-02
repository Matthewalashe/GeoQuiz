-- 2 January 2027. Safe to re-run. Access Bank Lagos City Marathon 2027 (12th edition), Saturday 24 April 2027.
-- From the organiser's site (accessbanklagoscitymarathon.com), read 2 January 2027: entry is free, 2 January to 2 February.

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types)
select p.id, 'Access Bank Lagos City Marathon 2027', 'lagos-city-marathon-2027',
       E'Lagos closes its roads and runs. Take on the full 42km or the 10km, cross the finish line at Eko Atlantic City, then stay for the live concert. First marathon or fifth, this is the one to train for.\n\nEntries close on 2 February 2027.',
       'Marathon', 'physical', 'Eko Atlantic City', 'Victoria Island, Lagos',
       date '2027-04-24', null, '06:30'::time, '12:30'::time,
       true, 0, 'NGN', '/images/events/lagos-city-marathon-2027-official.jpg', 'public', 'published', 'event', 'Access Bank Lagos City Marathon', true,
       'https://accessbanklagoscitymarathon.com/race',
       '{"register": "https://accessbanklagoscitymarathon.com/register", "website": "https://accessbanklagoscitymarathon.com/"}'::jsonb,
       '[{"id": "42km", "url": "https://accessbanklagoscitymarathon.com/register", "name": "42km", "price": 0, "about": "6:30am · Orca Shopping Mall, Eko Atlantic City"}, {"id": "10km", "url": "https://accessbanklagoscitymarathon.com/register", "name": "10km", "price": 0, "about": "9:30am · Grace Garden Event Center, Lekki Phase 1"}]'::jsonb
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'lagos-city-marathon-2027');

select slug, title, start_date, start_time, is_free, jsonb_array_length(ticket_types) as races from public.events where slug = 'lagos-city-marathon-2027';
