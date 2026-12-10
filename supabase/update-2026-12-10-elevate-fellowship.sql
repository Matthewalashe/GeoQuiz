-- 10 December 2026. Safe to re-run. Learning: Elevate Africa Fellowship 2027, checked on the official page
-- (weelevateafrica.org/fellowship) on 10 December 2026. First convening in Nigeria, March 2027. Closes 3 January 2027, 11:59pm WAT.

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, currency, image_url, organizer_logo_url, visibility, status, kind, organizer_name, curated, source_url, links)
select p.id, 'Elevate Africa Fellowship 2027', 'elevate-africa-fellowship-2027',
  E'A year-long, pan-African leadership fellowship for mid-career professionals, with faculty including Prof. Yemi Osinbajo, Fela Durotoye and Vusi Thembekwayo. The first in-person convening is in Nigeria.\n\nWhat you get\n• Leadership learning, mentorship and coaching from sector experts\n• A capstone project and published thought-leadership articles\n• A pan-African network across governance, business, media, health and climate\n• Lifelong membership of the alumni network\n• Elevate Africa covers the programme, local travel, airport logistics, hotel and meals; fellows pay their own international travel\n\nThe year\n• March 2027: virtual onboarding, then the first convening in Nigeria\n• May to June 2027: mentorship, coaching and virtual village meetings\n• May 2027: second convening, location to be announced\n• November 2027: third convening in Sierra Leone\n\nWho can apply\n• African descent, living in Africa or abroad\n• At least 10 years of full-time work, paid or unpaid, with a record of leadership and impact\n• Reliable internet and time for the full programme\n\nTo apply\nTwo professional referees, a one-page reference letter on letterhead, a CV of one to two pages, and a landscape YouTube video of up to 90 seconds. No application fee.\n\nApply by\nSunday 3 January 2027, 11:59pm.',
  'Fellowship', 'both', 'First convening in Nigeria', 'Nigeria', date '2027-01-03', date '2027-01-03', time '23:59', null::time,
  true, 'NGN', '/images/events/elevate-africa-fellowship-2027-official.jpg', '/images/organisers/elevate-africa.jpg', 'public', 'published', 'event',
  'Elevate Africa', true, 'https://www.weelevateafrica.org/fellowship',
  jsonb_build_object('apply', jsonb_build_array(jsonb_build_object('label', 'Apply now', 'url', 'https://www.weelevateafrica.org/apply')),
                     'register', 'https://www.weelevateafrica.org/apply', 'website', 'https://www.weelevateafrica.org/fellowship')
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'elevate-africa-fellowship-2027');

select slug, category, venue_type, start_date, start_time, status from public.events where slug = 'elevate-africa-fellowship-2027';
