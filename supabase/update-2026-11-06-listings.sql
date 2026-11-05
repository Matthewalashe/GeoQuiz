-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-06: Labule, Airoyal Hotel and Suru Express Hotels (a member's request).
-- Researched on 6 November 2026:
--   Labule: Guardian, ThisDay (July 2024) and Foodie in Lagos (Aug 2023) coverage; Instagram @labule.ng.
--   Airoyal: FineLib directory listing and airoyalhotel.com contact details.
--   Suru Express: the hotel's own site (suruexpress.com, Contact Us) for addresses and phones;
--   Ikeja facilities from booking listings.
-- Prices aren't listed: the only published ones are years old. Each listing says to check.
-- Pins are street-level (OpenStreetMap), so "near me" can find them. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

insert into public.cms_listings (id, name, category, subcategory, area, address, phone, website, instagram, lat, lng, description, tags, photos, status)
values
  ('food-labule-lekki', 'Labule, Lekki', 'restaurant', 'Nigerian', 'Lekki Phase 1', '3A Admiralty Road, Lekki Phase 1', '08133036958', null, 'labule.ng', 6.4538, 3.4701,
   E'Labule is a Lagos chain of Nigerian restaurants, best known for amala with ewedu and gbegiri. It has served local dishes for over ten years, and this is its Lekki Phase 1 outlet on Admiralty Road.\n\nWhat’s here\n• Amala, with ewedu and gbegiri (ordered as extras)\n• Soups and swallows, with beef, assorted meat and other proteins\n• Combo meals and small chops\n• Eat in or take away; parking on site\n\nBefore you go\nPrices and opening hours change: call or check @labule.ng on Instagram before you go.',
   array['Nigerian food', 'Amala', 'Restaurant', 'Local dishes']::text[], array[]::text[], 'published'),

  ('food-labule-ogudu', 'Labule, Ogudu', 'restaurant', 'Nigerian', 'Ogudu', '42A Ogudu Road, Ogudu GRA', null, null, 'labule.ng', 6.5801, 3.3863,
   E'Labule’s first restaurant, on Ogudu Road in Ogudu GRA. The chain is known across Lagos for amala and other Nigerian dishes.\n\nWhat’s here\n• Amala, with ewedu and gbegiri\n• Soups and swallows, with beef, assorted meat and other proteins\n• Combo meals and small chops\n• Eat in or take away\n\nBefore you go\nCheck @labule.ng on Instagram for today’s opening hours and prices.',
   array['Nigerian food', 'Amala', 'Restaurant', 'Local dishes']::text[], array[]::text[], 'published'),

  ('stay-airoyal-ikorodu', 'Airoyal Hotel', 'hotel', 'Hotel', 'Ikorodu', '36 Shamsideen Jaiyesimi Street, Aga, Ikorodu', '08134217925', 'https://airoyalhotel.com', null, 6.6120, 3.5052,
   E'A hotel in Aga, Ikorodu, with rooms and suites, a pool and space for meetings and parties.\n\nWhat’s here\n• Rooms and suites\n• Swimming pool and gym\n• The Royal Lounge\n• A conference room and a banquet hall for events\n• Front desk open all day and night\n\nBefore you go\nCall 0813 421 7925 or 0816 924 3934, or email info@airoyalhotel.com, for room rates and to book.',
   array['Hotel', 'Pool', 'Gym', 'Conference', 'Banquet hall', 'Ikorodu']::text[], array[]::text[], 'published'),

  ('stay-suru-express-ikeja', 'Suru Express Hotel, GRA Ikeja', 'hotel', 'Hotel', 'Ikeja', '49A Joel Ogunnaike Street, off Mobolaji Bank Anthony Way, GRA Ikeja', '07058022261', 'https://www.suruexpress.com', null, 6.5855, 3.3523,
   E'A Suru Express hotel in GRA Ikeja, just off Mobolaji Bank Anthony Way.\n\nWhat’s here\n• Rooms from Standard and Express Gold to Deluxe and Suites\n• Air conditioning, TV, free Wi-Fi and a private bathroom in every room\n• Swimming pool, gym, bar and restaurant\n• 24-hour front desk and housekeeping\n\nBefore you go\nCall 0705 802 2261 or 0703 398 8703, or email reservations@suruexpress.com, for rates and to book.',
   array['Hotel', 'Pool', 'Gym', 'Ikeja', 'Near the airport']::text[], array[]::text[], 'published'),

  ('stay-suru-express-surulere', 'Suru Express Hotel, Surulere', 'hotel', 'Hotel', 'Surulere', 'Plot 104 Muritala Animashaun Close, off Adelabu Street, Surulere', '07053890432', 'https://www.suruexpress.com', null, 6.4972, 3.3494,
   E'A Suru Express hotel in Surulere, on a close off Adelabu Street.\n\nWhat’s here\n• Rooms for short stays and business trips\n• A restaurant and bar\n• Free parking\n\nBefore you go\nCall 0705 389 0432 or 0817 864 5185, or email reservations@suruexpress.com, for rates and to book.',
   array['Hotel', 'Surulere', 'Budget stay']::text[], array[]::text[], 'published')
on conflict (id) do update set
  name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, address = excluded.address,
  phone = excluded.phone, website = excluded.website, instagram = excluded.instagram, lat = excluded.lat, lng = excluded.lng,
  description = excluded.description, tags = excluded.tags, status = excluded.status;
