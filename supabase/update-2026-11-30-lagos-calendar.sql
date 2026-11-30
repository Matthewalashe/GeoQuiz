-- 30 November 2026. Safe to re-run. The Lagos State Government's December 2026 calendar ("Experience Lagos.
-- Experience the Magic", released on 26 November by the Commissioner for Tourism, Arts and Culture): ten events
-- Wanda didn't list yet. The rest of the calendar (Davido, Wizkid, Asake, Brandy, Flytime, Rhythm Unplugged,
-- Adekunle Gold, Dance Eko, Seyi Vibez and more) is already on Wanda. Source: Nairametrics, 28 November 2026.
-- Also: the December events added today get photo posters (the artist, or the venue) instead of text ones.
insert into public.event_categories (name) values ('Concert'), ('Festival'), ('Exhibition') on conflict (name) do nothing;

with team as (
  select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1
), rows (slug, title, category, venue_name, venue_address, start_date, end_date, image_url, description) as (values
  ('the-experience-2026', 'The Experience 21', 'Concert', 'Tafawa Balewa Square', 'Lagos Island, Lagos', date '2026-12-04', null::date, '/images/events/the-experience-2026-poster.jpg', 'The 21st edition of The Experience, the gospel concert that fills Tafawa Balewa Square every December. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Friday 4 December 2026.

Where
Tafawa Balewa Square, Lagos Island, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Koutchika Lihouenou Gaspard (CC BY-SA 4.0), Wikimedia Commons: Process of Making The Experience Lagos Concert Stage.(9).jpg.'),
  ('aso-oke-festival-2026', 'Aso-Oke Festival', 'Festival', 'J. Randle Centre for Yoruba Culture and History', 'Onikan, Lagos Island', date '2026-12-04', date '2026-12-05', '/images/events/aso-oke-festival-2026-poster.jpg', 'Two days celebrating aso-oke, the hand-woven cloth of the Yoruba, at the J. Randle Centre. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Friday 4 December 2026 to Saturday 5 December 2026.

Where
J. Randle Centre for Yoruba Culture and History, Onikan, Lagos Island

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Damgeo lambert (CC BY-SA 4.0), Wikimedia Commons: Weaving Aso oke At Iseyin.jpg.'),
  ('simi-live-2026', 'Simi Live in Concert', 'Concert', 'To be announced', 'Lagos', date '2026-12-05', null::date, '/images/events/simi-live-2026-poster.jpg', 'Simi live in concert, with Livespot Entertainment. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Saturday 5 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Ndanitv (CC BY 3.0), Wikimedia Commons: Simi singer from Nigeria born 1988.png.'),
  ('ayo-maff-highstar-2026', 'Ayo Maff: The Highstar Concert', 'Concert', 'The Lekki Coliseum', 'Lekki, Lagos', date '2026-12-05', null::date, '/images/events/ayo-maff-highstar-2026-poster.jpg', 'Ayo Maff’s Highstar concert at The Lekki Coliseum. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Saturday 5 December 2026.

Where
The Lekki Coliseum, Lekki, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Clara Sanchiz (CC BY-SA 2.0), Wikimedia Commons: Lagos skyline.jpg.'),
  ('african-fashion-week-2026', 'African Fashion Week', 'Exhibition', 'J. Randle Centre for Yoruba Culture and History', 'Onikan, Lagos Island', date '2026-12-12', date '2026-12-13', '/images/events/african-fashion-week-2026-poster.jpg', 'Two days of runway shows and African designers at the J. Randle Centre. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Saturday 12 December 2026 to Sunday 13 December 2026.

Where
J. Randle Centre for Yoruba Culture and History, Onikan, Lagos Island

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Bárbara Jadeh (CC BY-SA 4.0), Wikimedia Commons: AFRICA FASHION WEEK (2023) - IMG 1962.jpg.'),
  ('pop-up-market-2026', 'The Pop-up Market', 'Festival', 'Lagos Marriott Hotel', 'Ikeja GRA, Lagos', date '2026-12-19', null::date, '/images/events/pop-up-market-2026-poster.jpg', 'A Christmas pop-up market at the Lagos Marriott Hotel in Ikeja. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Saturday 19 December 2026.

Where
Lagos Marriott Hotel, Ikeja GRA, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Toyinvisuals (CC BY-SA 4.0), Wikimedia Commons: Aso-Oke.jpg.'),
  ('badagry-to-the-world-2026', 'Badagry to the World Concert', 'Concert', 'To be announced', 'Badagry, Lagos', date '2026-12-20', null::date, '/images/events/badagry-to-the-world-2026-poster.jpg', 'A concert taking Badagry’s music to the world. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Sunday 20 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Ajisafe Victor (CC BY-SA 4.0), Wikimedia Commons: Beautiful Suntan Beach, Badagry.jpg.'),
  ('diaspora-fest-2026', 'Diaspora Fest 3.0', 'Festival', 'To be announced', 'Lagos', date '2026-12-30', null::date, '/images/events/diaspora-fest-2026-poster.jpg', 'The third Diaspora Fest, for Nigerians home for the holidays, featuring Shoday. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Wednesday 30 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Clara Sanchiz (CC BY-SA 2.0), Wikimedia Commons: Lagos skyline.jpg.'),
  ('greater-lagos-countdown-2026', 'Greater Lagos Countdown', 'Festival', 'Tafawa Balewa Square', 'Lagos Island, Lagos', date '2026-12-31', null::date, '/images/events/greater-lagos-countdown-2026-poster.jpg', 'Lagos sees in 2027 at Tafawa Balewa Square, with music and the countdown to midnight. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Thursday 31 December 2026.

Where
Tafawa Balewa Square, Lagos Island, Lagos

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: Isaacayodele32 (CC BY-SA 4.0), Wikimedia Commons: Tafawa Balewa Square Onikan Lagos - 2024.jpg.'),
  ('ajido-campfire-2026', 'Ajido Moohengoh Campfire Festival', 'Festival', 'To be announced', 'Ajido, Badagry, Lagos', date '2026-12-31', null::date, '/images/events/ajido-campfire-2026-poster.jpg', 'New Year’s Eve around the campfire at Ajido, by the sea in Badagry. It is on the Lagos State Government’s December 2026 calendar, “Experience Lagos. Experience the Magic.”

When
Thursday 31 December 2026.

Where
Venue: To be announced. Check back here soon.

Tickets
Ticket prices: To be announced. Check back here soon.

Poster photo: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Suntan beach resort Badagry 23.jpg.')
), ins as (
insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, is_free, currency, image_url, visibility, status, kind, organizer_name)
select team.id, r.title, r.slug, r.description, r.category, 'physical', r.venue_name, r.venue_address, r.start_date, r.end_date, false, 'NGN', r.image_url, 'public', 'published', 'event', 'Wanda'
from rows r cross join team
where not exists (select 1 from public.events e where e.slug = r.slug)
returning slug
)
update public.events e set description = r.description, image_url = r.image_url from rows r
 where e.slug = r.slug and e.organizer_name = 'Wanda';

-- photo posters for the December events added earlier today
update public.events set image_url = '/images/events/victony-bonfire-abuja-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Abbasheshe (CC0), Wikimedia Commons: Victony.jpg.' end where slug = 'victony-bonfire-abuja-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/victony-bonfire-ph-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Abbasheshe (CC0), Wikimedia Commons: Victony.jpg.' end where slug = 'victony-bonfire-ph-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/pressure-haus-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'NdaniTV (CC BY 3.0), Wikimedia Commons: Niniola on The Juice in 2019 on NdaniTV.png.' end where slug = 'pressure-haus-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/shoday-experience-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Godmyhelper (CC BY-SA 4.0), Wikimedia Commons: Federal palace hotel,Victoria island,Lagos.jpg.' end where slug = 'shoday-experience-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/retro-december-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'One Africa Music Fest (CC BY 3.0), Wikimedia Commons: 2baba.jpg.' end where slug = 'retro-december-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/marlians-fest-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || '41Savage (CC BY-SA 4.0), Wikimedia Commons: National stadium surulere Lagos Nigeria.jpg.' end where slug = 'marlians-fest-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/kenny-blaq-reckless-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Wanda place photo.' end where slug = 'kenny-blaq-reckless-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/punchline-live-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Teajayspot (CC BY-SA 4.0), Wikimedia Commons: Cobhams playing Piano.jpg.' end where slug = 'punchline-live-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/wizkid-abuja-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Muhammed amine benloulou (CC BY-SA 4.0), Wikimedia Commons: Wizkid in Canex - Algiers 2025.jpg.' end where slug = 'wizkid-abuja-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/iconiq-fest-abuja-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Tofibobo2 (CC BY-SA 4.0), Wikimedia Commons: The Overview of Eagle Square Abuja.jpg.' end where slug = 'iconiq-fest-abuja-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/victony-island-blockparty-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Abbasheshe (CC0), Wikimedia Commons: Victony.jpg.' end where slug = 'victony-island-blockparty-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/live-forever-snazzyrogue-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Kwadoskii (CC BY-SA 4.0), Wikimedia Commons: Sunset at Landmark Beach.jpg.' end where slug = 'live-forever-snazzyrogue-2026' and organizer_name = 'Wanda';
update public.events set image_url = '/images/events/seyi-vibez-swaguu-2026-poster.jpg', description = case when description like '%Poster photo:%' then description else description || E'\n\nPoster photo: ' || 'Seyi vibez (CC BY-SA 4.0), Wikimedia Commons: Seyi Vibez.jpg.' end where slug = 'seyi-vibez-swaguu-2026' and organizer_name = 'Wanda';

notify pgrst, 'reload schema';
