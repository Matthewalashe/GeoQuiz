-- 7 December 2026. Safe to re-run. December events: prices, line-ups and times from the organisers' own pages and the
-- press, plus two new events. Unknown prices stay "To be announced. Check back here soon."
-- Sources: dmwhq.com night pages (Davido), dettydecfest.com (Detty December Fest), Arise News 26 Nov 2026 (Flytime
-- Fest 24 Dec), Eventbrite (Eko Miami Beach Party, Padel & Pilates), streetsouk.com/ss-convention (Street Souk),
-- Legit.ng 3 Dec 2026 (Lagos Culture Village), Leadership (Amala and Palm Wine Festival).

-- Davido: the finale costs more than the first two nights
update public.events set description = replace(description,
  'From ₦80,000 to ₦2,000,000. VIP includes lounge and after-party access. On dmwhq.com, where the nights are close to selling out.',
  E'• Nights one and two (17 and 18 December): from ₦80,000 to ₦2,000,000\n• The finale (19 December): from ₦350,000 to ₦2,000,000\nEvery VIP ticket includes the VIP lounge and the after-party. On dmwhq.com, where the nights are close to selling out.')
 where slug = 'davido-oriade-residency-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- Detty December Fest: the Christmas Eve and Christmas Day nights, and the official ticket page
update public.events set
  description = replace(replace(description,
    '• 25 December: Lagos Strings orchestra', E'• 24 December: DJ Tunez and Friends, the Christmas Eve special\n• 25 December: Tungba Christmas, and the Lagos Strings orchestra'),
    'From ₦50,000 on the official site, dettydecfest.com.', 'From ₦50,000, sold night by night on the official site, dettydecfest.com.'),
  links = coalesce(links, '{}'::jsonb) || '{"tickets": "https://tix.dot360.co/org/livespot/detty-december", "website": "https://dettydecfest.com"}'::jsonb
 where slug = 'detty-december-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- Flytime Fest: Ayra Starr and Wizkid close it on 24 December
update public.events set description = replace(description,
  '• 23 and 24 December: to be announced',
  E'• 23 December: To be announced. Check back here soon.\n• 24 December, closing night: Ayra Starr and Wizkid'),
  links = coalesce(links, '{}'::jsonb) || '{"tickets": "https://cene.xyz"}'::jsonb
 where slug = 'flytime-fest-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- Eko Miami Beach Party: 10am to 7pm, adults only
update public.events set start_time = '10:00', end_time = '19:00',
  description = replace(description, 'Wednesday 23 December 2026, from 12pm.', 'Wednesday 23 December 2026, 10am to 7pm. Ages 18 and over.')
 where slug = 'eko-miami-beach-party-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- Padel & Pilates: the time and the address
update public.events set start_time = '09:00', end_time = '13:00', venue_address = '23AA Cooper Road, Ikoyi, Lagos',
  description = replace(replace(description,
    'Wednesday 30 December 2026, in the morning.', 'Wednesday 30 December 2026, 9am to 1pm. Ages 18 and over.'),
    E'Where\nPadel X, Ikoyi', E'Where\nPadel X, 23AA Cooper Road, Ikoyi')
 where slug = 'padel-and-pilates-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- Street Souk: the ticket page
update public.events set links = coalesce(links, '{}'::jsonb) || '{"tickets": "https://www.streetsouk.com/ss-convention"}'::jsonb
 where slug = 'street-souk-2026' and organizer_id in (select id from public.profiles where role = 'admin');

-- New events
insert into public.event_categories (name) values ('Festival') on conflict (name) do nothing;

-- photo: Eyo masquerade (Wanda World postcards)
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, source_url)
select p.id, 'Lagos Culture Village', 'lagos-culture-village-2026',
  E'Five days of Lagos culture in one place, from the Lagos State Ministry of Tourism, Arts and Culture: live music, dance, comedy, wellness sessions, nightlife and a night market, with Lagos food, fashion and art, and Lagos-made goods from artisans and designers to take home. Families by day, entertainment by night. It is part of the state’s Detty December programme.\n\nWhen\nWednesday 16 to Sunday 20 December 2026. Opening hours: To be announced. Check back here soon.\n\nWhere\nJuicyLagos, 32B Musa Yar’Adua Street, Victoria Island, Lagos\n\nEntry\nTo be announced. Check back here soon.',
  'Festival', 'physical', 'JuicyLagos', '32B Musa Yar’Adua Street, Victoria Island, Lagos', date '2026-12-16', date '2026-12-20', false, 'NGN',
  '/images/events/lagos-culture-village-2026.jpg', 'public', 'published', 'event', 'Lagos State Ministry of Tourism, Arts and Culture', true,
  'https://www.legit.ng/nigeria/1744747-detty-december-lagos-ignites-festivities-unveils-culture-village/'
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'lagos-culture-village-2026');

-- photo: Halima Waziri (CC BY-SA 4.0), Wikimedia Commons: Amala and Ewedu with fish and pomo stew and zobo.jpg
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, is_free, currency, image_url, visibility, status, kind, organizer_name, curated, source_url)
select p.id, 'Amala and Palm Wine Festival', 'amala-palm-wine-festival-2026',
  E'A day for two Yoruba favourites: amala with ewedu, gbegiri and assorted meat, and fresh palm wine, with music and Lagos culture. It returns to The Stables in Surulere, convened by Babatunde Afolabi of Black Boy Afrika Group.\n\nWhen\nSunday 13 December 2026. Times: To be announced. Check back here soon.\n\nWhere\nThe Stables, Surulere, Lagos\n\nTickets\nTo be announced. Check back here soon.',
  'Festival', 'physical', 'The Stables', 'Surulere, Lagos', date '2026-12-13', null, false, 'NGN',
  '/images/events/amala-palm-wine-festival-2026.jpg', 'public', 'published', 'event', 'Black Boy Afrika Group', true, null
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'amala-palm-wine-festival-2026');

notify pgrst, 'reload schema';
