-- 30 November 2026. Safe to re-run. Official flyers and details from the organisers' own Instagram posts for nine
-- December events: Simi Live, Ayo Maff, Pressure Haus, the Aso-Oke Festival, Shoday Experience II, Retro December
-- (details only; its flyer is a video), Kenny Blaq's Reckless Musicomedy Festival 4.0, Africa Fashion Week Nigeria
-- and Badagry to the World 3.0. Each links to the organiser's ticket page where they sell tickets.

update public.events set image_url = '/images/events/simi-live-2026-official.jpg', curated = true, organizer_name = 'Simi (Studio Brat)',
  venue_name = 'Livespot Entertarium', venue_address = '4 Oba Elegushi Road, Ikate, Lekki, Lagos', start_time = '18:00', price = 30000,
  links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.iamsimi.com", "instagram": "symplysimi", "tickets": "https://www.iamsimi.com"}'::jsonb,
  source_url = 'https://www.instagram.com/symplysimi/reel/Df67aHNs7Iq/',
  description = E'Simi live in Lagos, featuring Adeifemi, at the Livespot Entertarium in Ikate. It is on the Lagos State Government’s December 2026 calendar.\n\nWhen\nSaturday 5 December 2026. Doors open at 6pm, the show starts at 8pm.\n\nWhere\nLivespot Entertarium, 4 Oba Elegushi Road, Ikate, Lekki, Lagos\n\nTickets\n• ₦30,000, limited\n• Tables: call 0703 359 9441\nOn iamsimi.com.\n\nDress code\nFun, with a touch of pink and blue.'
 where slug = 'simi-live-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/ayo-maff-highstar-2026-official.jpg', curated = true, organizer_name = 'Ayo Maff',
  links = coalesce(links, '{}'::jsonb) || '{"instagram": "ayomaff"}'::jsonb
 where slug = 'ayo-maff-highstar-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/pressure-haus-2026-official.jpg', curated = true, organizer_name = 'Ear’s Management and Ace Entertainment',
  start_time = '17:00', links = coalesce(links, '{}'::jsonb) || '{"instagram": "pressure_haus"}'::jsonb,
  source_url = 'https://www.instagram.com/pressure_haus/p/Df2Y4rAsxsF/',
  description = E'An afro-house night at Edmark Food Court in Ikeja, headlined by Niniola, the Queen of Afrohouse, with Zinoleesky and DJ Chelar on the decks.\n\nWhen\nSaturday 5 December 2026, from 5pm.\n\nWhere\nEdmark Food Court, Ikeja, Lagos\n\nTickets\nThrough the link on @pressure_haus on Instagram. Prices: To be announced. Check back here soon.'
 where slug = 'pressure-haus-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/aso-oke-festival-2026-official.jpg', curated = true, organizer_name = 'Aso-Òkè Fest',
  links = coalesce(links, '{}'::jsonb) || '{"instagram": "asookefest"}'::jsonb, source_url = 'https://www.instagram.com/asookefest/p/DgVLC-7Rc_4/',
  description = E'Two days celebrating aso-oke, the hand-woven cloth of the Yoruba, at the J. Randle Centre, with an Asooke Owambe Party: rich culture, great food, music and pure owambe energy. Get your gele tied and your agbada pressed. It is on the Lagos State Government’s December 2026 calendar.\n\nWhen\nFriday 4 to Saturday 5 December 2026.\n\nWhere\nJ. Randle Centre for Yoruba Culture and History, Onikan, Lagos Island\n\nTickets\nTicket prices: To be announced. Check back here soon.'
 where slug = 'aso-oke-festival-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/shoday-experience-2026-official.jpg', curated = true, organizer_name = 'Canny Consults and Vibes Music Festival',
  start_time = '20:00', price = 20000,
  links = coalesce(links, '{}'::jsonb) || '{"instagram": "official_shoday", "tickets": "https://tikkets.io"}'::jsonb,
  source_url = 'https://www.instagram.com/tikkets.io/p/Df7IFEONQod/',
  description = E'The Billion Boy brings The Shoday Experience 2.0 to the Balmoral Convention Centre: bigger energy and louder moments than the first, with Shoday and friends.\n\nWhen\nSunday 6 December 2026, 8pm.\n\nWhere\nBalmoral Convention Centre, Federal Palace Hotel, Victoria Island, Lagos\n\nTickets\n₦20,000, ₦30,000, ₦54,000 and ₦84,000, with tables at ₦1,000,000 and ₦2,000,000. On tikkets.io.'
 where slug = 'shoday-experience-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set curated = true, organizer_name = 'Àjọyọ̀ (A Seem6 Production)', price = 30000,
  links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.ajoyo.org", "instagram": "ajoyo.ng", "tickets": "https://www.ajoyo.org"}'::jsonb,
  source_url = 'https://www.instagram.com/ajoyo.ng/reel/DgR3zDmoTea/',
  description = E'Retro December, where generations meet: a night of timeless Nigerian music with Lagbaja, 2Face, 9ice, Chike and FOLA at the Lagos Polo Club.\n\nWhen\nFriday 11 December 2026.\n\nWhere\nLagos Polo Club, Ikoyi\n\nTickets\n• Early bird ₦30,000, regular ₦50,000, VIP ₦100,000\n• Tables from ₦5,000,000: call +234 803 245 5100 or +234 912 531 5749\nOn ajoyo.org.'
 where slug = 'retro-december-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/kenny-blaq-reckless-2026-official.jpg', curated = true, organizer_name = 'Kenny Blaq',
  title = 'Kenny Blaq: Reckless Musicomedy Festival 4.0', start_time = '15:00',
  links = coalesce(links, '{}'::jsonb) || '{"instagram": "recklessfestival"}'::jsonb, source_url = 'https://www.instagram.com/kennyblaqmcfr_/p/DgC50QUooH4/',
  description = E'The fourth Reckless Musicomedy Festival, Kenny Blaq’s homecoming for “the reckless ones”: a big line-up of comedians and live music, from the afternoon till dawn.\n\nWhen\nSaturday 12 December 2026, 3pm till dawn.\n\nWhere\nOnikan Stadium (Mobolaji Johnson Arena), Lagos Island\n\nTickets\nOn Ariiya Tickets (@ariiyatickets). Prices: To be announced. Check back here soon.'
 where slug = 'kenny-blaq-reckless-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/african-fashion-week-2026-official.jpg', curated = true, organizer_name = 'Africa Fashion Week Nigeria',
  title = 'Africa Fashion Week Nigeria 2026', is_free = true,
  links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.africafashionweeknigeria.com", "instagram": "afwlondon", "tickets": "https://www.africafashionweeknigeria.com"}'::jsonb,
  source_url = 'https://www.instagram.com/afwlondon/p/DgL-44ruHl2/',
  description = E'The 12th Africa Fashion Week Nigeria, the platform for emerging designers, at the J. Randle Centre: runway shows, fresh designers and fashion beyond the runway.\n\nWhen\nSaturday 12 to Sunday 13 December 2026.\n\nWhere\nJ. Randle Centre for Yoruba Culture and History, Onikan, Lagos Island\n\nTickets\nFree entry. Register on africafashionweeknigeria.com.'
 where slug = 'african-fashion-week-2026' and organizer_id in (select id from public.profiles where role = 'admin');

update public.events set image_url = '/images/events/badagry-to-the-world-2026-official.jpg', curated = true, organizer_name = 'Scopers Entertainment',
  title = 'Badagry to the World Concert 3.0', start_time = '16:00', venue_name = 'BGS Stadium (Badagry Grammar School)', venue_address = 'Badagry, Lagos',
  links = coalesce(links, '{}'::jsonb) || '{"website": "https://www.badagrytotheworld.com", "instagram": "badagrytotheworld", "tickets": "https://www.badagrytotheworld.com"}'::jsonb,
  source_url = 'https://www.instagram.com/badagrytotheworld/p/Dfjb5b_MP7-/',
  description = E'The third Badagry to the World Concert, Scope and Friends: a homecoming for Badagry to reconnect, celebrate its heritage and party till dawn. It is on the Lagos State Government’s December 2026 calendar.\n\nWhen\nSunday 20 December 2026, 4pm till dawn.\n\nWhere\nBGS Stadium (Badagry Grammar School), Badagry, Lagos\n\nTickets\nOn badagrytotheworld.com. Prices: To be announced. Check back here soon.'
 where slug = 'badagry-to-the-world-2026' and organizer_id in (select id from public.profiles where role = 'admin');

notify pgrst, 'reload schema';
