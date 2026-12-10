-- 10 December 2026. Safe to re-run. Growtech West Africa 2027, checked on the official site
-- (informaconnect.com/growtech-west-africa) on 10 December 2026: 27 to 29 April 2027 at Landmark Centre (moved from the
-- 26 to 28 January dates in earlier press reports). Free visitor registration.

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links)
select p.id, 'Growtech West Africa 2027', 'growtech-west-africa-2027',
  E'A new agriculture and agri-tech trade show in Lagos: farms, agribusinesses, distributors and investors meet the suppliers of seeds, irrigation, machinery, feed and farm technology.\n\nWhen\nTuesday 27 to Thursday 29 April 2027.\n\nWhere\nLandmark Centre, Victoria Island, Lagos\n\nWhat''s on\n• 100+ exhibitors, local and international\n• 20+ seminar sessions with 50+ speakers, with free certified points\n• Product launches and live demonstrations\n\nThree sectors\n• Crops and horticulture: seeds, crop protection, fertilisers, greenhouses, hydroponics, storage\n• Aquaculture and fisheries: hatcheries, feed, pond systems, cold chain\n• Livestock, poultry and animal health: feed, breeding, veterinary and farm equipment\n\nEntry\nFree for visitors. Register online before you go.',
  'Exhibition', 'physical', 'Landmark Centre', 'Plot 2 & 3, Water Corporation Drive, Victoria Island, Lagos', date '2027-04-27', date '2027-04-29', null::time, null::time,
  true, 0, 'NGN', '/images/events/growtech-west-africa-2027-official.jpg', '/images/organisers/growtech-west-africa.jpg', 'public', 'published', 'event',
  'Informa Connect', true, 'https://informaconnect.com/growtech-west-africa/',
  '{"register": "https://register.visitcloud.com/survey/2t9upkzafvm4v/?actioncode=WEB1", "website": "https://informaconnect.com/growtech-west-africa/"}'::jsonb
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'growtech-west-africa-2027');

select slug, category, start_date, end_date, is_free, status from public.events where slug = 'growtech-west-africa-2027';
