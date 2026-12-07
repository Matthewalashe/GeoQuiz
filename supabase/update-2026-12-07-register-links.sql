-- 7 December 2026 (second update). Safe to re-run. Registration links so people can register from Wanda, and free
-- December events with their own registration pages. links.register holds a registration page (Eventbrite, Google
-- Forms, Tally...); Wanda opens Eventbrite checkouts and forms inside the app. Details and posters come from each
-- event's own page (Eventbrite, Jaiye Tracker), found through Pulse Nigeria's guide to free December events (3 Dec 2026).

-- Amala and Palmwine Festival 2.0: free with RSVP on Eventbrite, the organiser's flyer, times and address
update public.events set is_free = true, price = null, start_time = '12:00', end_time = '20:00',
  title = 'The Amala and Palmwine Festival 2.0', venue_name = 'The Stable', venue_address = '41 Bode Thomas Street, Surulere, Lagos',
  image_url = '/images/events/amala-palm-wine-festival-2026.jpg', organizer_name = 'Black Boy Afrika',
  links = coalesce(links, '{}'::jsonb) || '{"register": "https://www.eventbrite.com/e/the-amala-and-palmwine-festival-20-tickets-2002313797469"}'::jsonb,
  source_url = 'https://www.eventbrite.com/e/the-amala-and-palmwine-festival-20-tickets-2002313797469',
  description = E'The Amala and Palmwine Festival is back for another day celebrating the food of the South West: amala with ewedu, gbegiri and assorted meat, fresh palm wine, and music and culture, at The Stable in Surulere.\n\nWhen\nSunday 13 December 2026, 12pm to 8pm.\n\nWhere\nThe Stable, 41 Bode Thomas Street, Surulere, Lagos\n\nEntry\nFree. Register on Eventbrite to get your free ticket; food and drinks are paid for there.'
 where slug = 'amala-palm-wine-festival-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- registration pages for events already listed
update public.events set links = coalesce(links, '{}'::jsonb) || '{"register": "https://www.africafashionweeknigeria.com"}'::jsonb
 where slug = 'african-fashion-week-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set links = coalesce(links, '{}'::jsonb) || '{"register": "https://www.eventbrite.com/e/made-in-nigeria-export-exhibition-2026-tickets-1988544195218"}'::jsonb
 where slug = 'made-in-nigeria-exhibition-2026' and organizer_id in (select id from public.profiles where role = 'admin');
update public.events set description = replace(description, 'Prices: To be announced. Check back here soon.', 'No entrance fee.'), is_free = true
 where slug = 'pop-up-market-2026' and organizer_id in (select id from public.profiles where role = 'admin') and description like '%Prices: To be announced. Check back here soon.%';

insert into public.event_categories (name) values ('Festival'), ('Concert'), ('Hangout') on conflict (name) do nothing;

-- new free events, each with its own registration page
with team as (
  select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (slug, title, category, venue_name, venue_address, start_date, end_date, start_time, end_time, organizer_name, register, description) as (values
  ('the-chace-2026', 'The chACE 2.0', 'Festival', 'Tafawa Balewa Square', 'Lagos Island, Lagos', date '2026-12-27', null::date, null, null, 'Ace Bikers Club',
   'https://www.eventbrite.co.uk/e/the-chace-20-tickets-2003874143506',
   E'A day of motorcycles and fast cars from the Ace Bikers Club: power bikes, exotic cars, drifts and bike culture, celebrating biking, brotherhood and freedom. All roads lead to TBS.\n\nWhen\nSunday 27 December 2026.\n\nWhere\nTafawa Balewa Square, Lagos Island\n\nEntry\nFree. Register on Eventbrite.'),
  ('silent-book-club-vi-december-2026', 'Silent Book Club VI: December Edition', 'Hangout', 'Alali Studio', '32 Musa Yar’Adua Street, Victoria Island, Lagos', date '2026-12-12', null, '14:00', '16:30', 'Silent Book Club VI',
   'https://www.eventbrite.com/e/silent-book-club-vi-victoria-island-lagos-dec-edition-tickets-1989632550518',
   E'The Christmas edition of Silent Book Club in Victoria Island: bring a book, read quietly together, then stay for the social hour, games and new friends.\n\nWhen\nSaturday 12 December 2026, 2pm to 4:30pm.\n\nWhere\nAlali Studio, 32 Musa Yar’Adua Street, Victoria Island\n\nEntry\nFree. Register on Eventbrite. Enquiries: 0904 000 0081.'),
  ('new-life-concert-2026', 'New Life Concert', 'Concert', 'The Lagos Theatre, Igando', 'By NYSC bus stop, LASU Road, Igando, Lagos', date '2026-12-13', null, '15:00', null, 'New Life Concert',
   'https://www.eventbrite.com/e/new-life-concert-tickets-2003270851042',
   E'A live recording concert of worship and praise with Psalming Trybe and guest ministers, on the Mainland.\n\nWhen\nSunday 13 December 2026, from 3pm.\n\nWhere\nThe Lagos Theatre, by the NYSC bus stop, LASU Road, Igando\n\nEntry\nFree. Register on Eventbrite.'),
  ('ogudu-run-rave-2026', 'Ogudu Run Rave', 'Hangout', 'Fish Farm Lagos', '1–3 Ogudu Road, Ogudu, Lagos', date '2026-12-19', null, '07:00', '12:00', 'Ogudu Run Club',
   'https://www.eventbrite.com/e/ogudu-run-rave-tickets-2004551849543',
   E'A 5K neighbourhood run from the Ogudu Run Club, then an after-party with music and good vibes.\n\nWhen\nSaturday 19 December 2026. Meet at 6:30am; the run starts at 7am.\n\nWhere\nFish Farm Lagos, Ogudu Road, Ogudu\n\nEntry\nFree. Register on Eventbrite.'),
  ('the-feast-festival-2026', 'The Feast Festival', 'Festival', 'Edidot College, Badore', 'Edidot bus stop, Badore Road, Addo, Ajah, Lagos', date '2026-12-12', date '2026-12-13', '10:00', '19:00', 'The Feast Experience',
   'https://www.jaiyetracker.com/event/the-feast-festival-1212',
   E'Two days of food and drink stalls, music, games and spin-and-win prizes in Ajah.\n\nWhen\nSaturday 12 and Sunday 13 December 2026, 10am to 7pm.\n\nWhere\nEdidot College, Badore Road, Addo, Ajah\n\nEntry\nFree.'),
  ('detty-fly-yard-party-2026', 'Detty Fly Yard Party and Pop-Up', 'Hangout', '364 D’Lords', '364 Ikorodu Road, Maryland, Lagos', date '2026-12-22', null, '12:00', null, 'FLYAALLO',
   'https://www.jaiyetracker.com/event/flyaallo-detty-yard-party-and-pop-up-1222',
   E'The streetwear brand FLYAALLO runs a daytime clothing pop-up that turns into a yard party till dawn.\n\nWhen\nTuesday 22 December 2026, from 12pm till dawn.\n\nWhere\n364 D’Lords, 364 Ikorodu Road, Maryland\n\nEntry\nFree before 8pm. Later: To be announced. Check back here soon.')
)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, links, source_url)
select team.id, r.title, r.slug, r.description, r.category, 'physical', r.venue_name, r.venue_address, r.start_date, r.end_date, r.start_time, r.end_time, true, 'NGN',
       '/images/events/' || r.slug || '.jpg', 'public', 'published', 'event', r.organizer_name, true,
       -- a listings site isn't the organiser's registration: those free walk-in events keep it as their source only
       case when r.register like '%jaiyetracker.com%' then '{}'::jsonb else jsonb_build_object('register', r.register) end, r.register
  from rows r cross join team
 where not exists (select 1 from public.events e where e.slug = r.slug);

notify pgrst, 'reload schema';
