-- 30 November 2026. Safe to re-run. December events Wanda didn't list yet: Lagos comedy and concerts, and nights in
-- Abuja and Port Harcourt. Researched from the organisers' pages and the Nigerian press (Arise, Pulse, notJustOk,
-- Detty & Co, iconiqfest.com, wizkid.tix.africa). Posted by the Wanda team; posters are Wanda's own.
insert into public.event_categories (name) values ('Comedy'), ('Concert'), ('Festival') on conflict (name) do nothing;

with team as (
  select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (slug, title, category, venue_name, venue_address, start_date, end_date, start_time, is_free, price, image_url, description) as (values
  ('victony-bonfire-abuja-2026', 'Victony: The Bonfire Experience', 'Concert', 'To be announced', 'Abuja', date '2026-12-04', null::date, null::text, false, null::numeric, '/images/events/victony-bonfire-abuja-2026.jpg', 'Victony brings The Bonfire Experience to Abuja, the first stop of his December run before Port Harcourt and Lagos.

When
Friday 4 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('victony-bonfire-ph-2026', 'Victony: The Bonfire Experience', 'Concert', 'To be announced', 'Port Harcourt, Rivers State', date '2026-12-05', null::date, null::text, false, null::numeric, '/images/events/victony-bonfire-ph-2026.jpg', 'Victony’s Bonfire Experience in Port Harcourt, the night after Abuja and before the Island BlockParty in Lagos on 26 December.

When
Saturday 5 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('pressure-haus-2026', 'Pressure Haus', 'Concert', 'Edmark Food Court', 'Ikeja, Lagos', date '2026-12-05', null::date, null::text, false, null::numeric, '/images/events/pressure-haus-2026.jpg', 'An Afro-house and street-pop night at Edmark Food Court in Ikeja, with Niniola and Zinoleesky, plus DJs and supporting acts.

When
Saturday 5 December 2026.

Where
Edmark Food Court, Ikeja, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('shoday-experience-2026', 'Shoday Experience II', 'Concert', 'Balmoral Convention Centre, Federal Palace Hotel', 'Victoria Island, Lagos', date '2026-12-06', null::date, null::text, false, null::numeric, '/images/events/shoday-experience-2026.jpg', 'The second edition of Shoday’s own concert: his Afrobeats songs live, with special guests.

When
Sunday 6 December 2026.

Where
Balmoral Convention Centre, Federal Palace Hotel, Victoria Island, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('retro-december-2026', 'Retro December', 'Concert', 'Lagos Polo Club', 'Ikoyi, Lagos', date '2026-12-11', null::date, null::text, false, null::numeric, '/images/events/retro-december-2026.jpg', 'Nigerian music across the generations at the Lagos Polo Club, with Lagbaja, 2Baba, 9ice, Chike and FOLA on the bill.

When
Friday 11 December 2026.

Where
Lagos Polo Club, Ikoyi, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('marlians-fest-2026', 'Marlians Fest 2026', 'Festival', 'Eagles Club Field', 'Surulere, Lagos', date '2026-12-12', null::date, null::text, false, null::numeric, '/images/events/marlians-fest-2026.jpg', 'The Marlian music festival at Eagles Club Field in Surulere, headlined by Naira Marley.

When
Saturday 12 December 2026.

Where
Eagles Club Field, Surulere, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('kenny-blaq-reckless-2026', 'Kenny Blaq: Reckless Musicomedy Festival', 'Comedy', 'Mobolaji Johnson Arena', 'Onikan, Lagos Island', date '2026-12-12', null::date, null::text, false, null::numeric, '/images/events/kenny-blaq-reckless-2026.jpg', 'Kenny Blaq’s mix of stand-up comedy and live music, at Mobolaji Johnson Arena by TBS.

When
Saturday 12 December 2026.

Where
Mobolaji Johnson Arena, Onikan, Lagos Island

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('punchline-live-2026', 'Punchline Live 5.0', 'Comedy', 'Alliance Française de Lagos (Mike Adenuga Centre)', 'Ikoyi, Lagos', date '2026-12-13', null::date, null::text, false, null::numeric, '/images/events/punchline-live-2026.jpg', 'The fifth edition of a night of comedy and live music, with Punchline Amund, Cobhams Asuquo, Kenny Blaq and Omobaba No. 1.

When
Sunday 13 December 2026.

Where
Alliance Française de Lagos (Mike Adenuga Centre), Ikoyi, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('wizkid-abuja-2026', 'Wizkid: Live in Abuja', 'Concert', 'Eagle Square', 'Central Business District, Abuja', date '2026-12-13', null::date, null::text, false, null::numeric, '/images/events/wizkid-abuja-2026.jpg', 'Wizkid headlines a night at Eagle Square in Abuja, five days before he opens Detty December Fest in Lagos.

When
Sunday 13 December 2026.

Where
Eagle Square, Central Business District, Abuja

Tickets
On sale on the official ticket site, wizkid.tix.africa.'),
  ('iconiq-fest-abuja-2026', 'ICONIQ Fest Abuja', 'Festival', 'To be announced', 'Abuja', date '2026-12-16', null::date, null::text, false, null::numeric, '/images/events/iconiq-fest-abuja-2026.jpg', 'ICONIQ Fest opens in Abuja before its five headline nights at The Lekki Coliseum in Lagos, from 19 to 23 December.

When
Wednesday 16 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
On iconiqfest.com when sales open.'),
  ('victony-island-blockparty-2026', 'Island BlockParty: Victony', 'Concert', 'To be announced', 'Lagos Island, Lagos', date '2026-12-26', null::date, null::text, false, null::numeric, '/images/events/victony-island-blockparty-2026.jpg', 'Victony closes his Bonfire Experience run in Lagos at the Island BlockParty, after Abuja and Port Harcourt.

When
Saturday 26 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Through Mainland BlockParty.'),
  ('live-forever-snazzyrogue-2026', 'L!ve Forever 26', 'Concert', 'Landmark Centre', 'Victoria Island, Lagos', date '2026-12-28', null::date, null::text, false, null::numeric, '/images/events/live-forever-snazzyrogue-2026.jpg', 'Snazzyrogue’s L!ve Forever concert at the Landmark Centre, Victoria Island.

When
Monday 28 December 2026.

Where
Landmark Centre, Victoria Island, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.'),
  ('seyi-vibez-swaguu-2026', 'Seyi Vibez: Swaguu Live in Concert', 'Concert', 'Tafawa Balewa Square', 'Lagos Island, Lagos', date '2026-12-29', null::date, null::text, false, null::numeric, '/images/events/seyi-vibez-swaguu-2026.jpg', 'Seyi Vibez brings his street-pop to Tafawa Balewa Square, one of Lagos’s biggest stages.

When
Tuesday 29 December 2026.

Where
Tafawa Balewa Square, Lagos Island, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.')
), ins as (
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, is_free, price, currency, image_url, visibility, status, kind, organizer_name)
select team.id, r.title, r.slug, r.description, r.category, 'physical', r.venue_name, r.venue_address, r.start_date, r.end_date, r.start_time, r.is_free, r.price, 'NGN', r.image_url, 'public', 'published', 'event', 'Wanda'
from rows r cross join team
where not exists (select 1 from public.events e where e.slug = r.slug)
returning slug
)
update public.events e set description = r.description from rows r
 where e.slug = r.slug and e.organizer_name = 'Wanda';

-- Detty December Fest: the line-up as announced now
update public.events set description = E'Thirteen days of music on two stages at the Detty December Village, Ilubirin, Lagos Island.\n\nLine-up so far\n• 18 December, opening night: Wizkid, with Juma Jux\n• 21 December: Lauryn Hill, Wyclef Jean, YG Marley and Zion Marley\n• 24 December: DJ Tunez and friends, a Christmas Eve special\n• 25 December: Tungba Christmas, and the Lagos Strings orchestra\n• 27 December: Summer Walker and Fridayy\n• 28 December: Young Thug\n• 30 December: the White Out Rave, closing night\nMore acts are still to be announced.\n\nTickets\nOpening night from ₦50,000, golden circle ₦150,000 and VIP standing ₦300,000, on the official site, dettydecfest.com.'
 where slug = 'detty-december-fest-2026' and organizer_name = 'Wanda';

-- Flytime Fest: the second night is announced
update public.events set description = E'Three nights of Flytime Fest at the Eko Convention Centre.\n\nLine-up so far\n• 22 December: Latto, A Boogie Wit da Hoodie, Sexyy Red\n• 23 December: Aṣa and Babyface\n• 24 December: to be announced\n\nTickets\nSold one night at a time on cene.xyz, in your name. Prices: To be announced. Check back here soon.'
 where slug = 'flytime-fest-2026' and organizer_name = 'Wanda';

-- ICONIQ Fest: it starts in Abuja
update public.events set description = replace(description, 'Five nights, one headliner a night, at The Lekki Coliseum.', 'Five nights, one headliner a night, at The Lekki Coliseum, after the festival opens in Abuja on 16 December.')
 where slug = 'iconiq-fest-2026' and organizer_name = 'Wanda' and description not like '%opens in Abuja%';

notify pgrst, 'reload schema';
