-- 25 December 2026. Safe to re-run. December events: no more 'To be announced', and every About rewritten.
-- About now sells the event in two or three sentences (headliner, venue, city) and keeps only a line-up or dress code:
-- when, where and tickets already show on the page as tiles and ticket cards.
-- Facts checked on the sellers' pages on 25 Dec. Greater Lagos Countdown is free. New: Make E No Cause Fight with BOJ, 30 Dec.

update public.events
   set is_free = true,
       price = 0,
       ticket_types = '[]'::jsonb,
       updated_at = now()
 where slug = 'greater-lagos-countdown-2026';

update public.events
   set venue_name = 'Ajido, Badagry',
       updated_at = now()
 where slug = 'ajido-campfire-2026';

update public.events
   set description = E'The 21st Calabar Carnival fills the streets of Calabar for five days.\n\nThe days\n• 26 December: Cultural Carnival, then the Night of Kings and Queens\n• 27 December: Junior Carnival\n• 28 December: Parade of the Bands, from 10am. The bands leave Millennium Park and end at U.J. Esuene Stadium, where the Feather Concert starts at 7pm\n• 29 December: Bikers Carnival\n• 30 December: Street Party and Colour Runs\n\nGood to know\nWatching from the street is free. Grandstand seats are sold by the Cross River State Tourism Bureau.',
       links = '{"website": "https://carnival.crossriverstate.gov.ng/"}'::jsonb,
       updated_at = now()
 where slug = 'calabar-carnival-2026';

update public.events
   set description = E'Obi’s House, the late-night party, brings its Lagos festival experience to the Hakuna Matata Theme Park at Eko Atlantic, presented with Eko Hotels and Suites. It is on the Lagos State Government’s December 2026 calendar.\n\nWhen\nMonday nights: 7, 14, 21 and 28 December 2026 and 4 January 2027. Doors open at 9pm.\n\nWhere\nHakuna Matata Theme Park, Eko Atlantic City, Victoria Island\n\nTickets\nFrom ₦80,000 on obishouseglobal.com. Sales open night by night.',
       updated_at = now()
 where slug = 'obis-house-2026';

update public.events
   set links = '{"tickets": "https://www.ariiyatickets.com/event/ariya-village/"}'::jsonb,
       updated_at = now()
 where slug = 'ariya-village-2026';

update public.events
   set venue_name = 'Motherland Grounds',
       venue_address = 'Foreshore Road, Victoria Island, Lagos',
       price = 22500,
       end_time = '00:00'::time,
       ticket_types = '[{"id": "rockstar-eb", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Rockstar early bird", "price": 10000, "about": "General entry", "sold_out": true}, {"id": "rockstar-w1", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Rockstar wave 1", "price": 18500, "about": "General entry", "sold_out": true}, {"id": "rockstar-w2", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Rockstar wave 2", "price": 22500, "about": "General entry"}, {"id": "legend", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Legend", "price": 100000, "about": "Deck, view, a cocktail and merch", "tag": "gold", "sold_out": true}, {"id": "section-6", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Section for 6", "price": 1000000, "about": "Champagne, tequila, whiskey, mixers", "tag": "gold"}, {"id": "section-8", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Section for 8", "price": 2000000, "about": "Priority entry, drinks included", "tag": "gold"}, {"id": "section-10", "url": "https://mainlandblockparty.com/event/island-blockparty-the-bonfire-experience/", "name": "Section for 10", "price": 3000000, "about": "Stage section, drinks included", "tag": "gold"}]'::jsonb,
       updated_at = now()
 where slug = 'victony-island-blockparty-2026';

update public.events
   set price = 35000,
       ticket_types = '[{"id": "rockstar-sold", "url": "https://mainlandblockparty.com/event/swaguu-live/", "name": "Rockstar early bird to wave 5", "price": 32500, "about": "General access, ₦15,000 to ₦32,500", "sold_out": true}, {"id": "rockstar-w6", "url": "https://mainlandblockparty.com/event/swaguu-live/", "name": "Rockstar wave 6", "price": 35000, "about": "General access"}, {"id": "legend-w5", "url": "https://mainlandblockparty.com/event/swaguu-live/", "name": "Legend wave 5", "price": 150000, "about": "Deck, view, a cocktail and merch", "tag": "gold"}, {"id": "gta", "url": "https://mainlandblockparty.com/event/swaguu-live/", "name": "GTA section", "price": 1500000, "about": "Admits 6, drinks included, priority entry", "tag": "gold"}, {"id": "back2u", "url": "https://mainlandblockparty.com/event/swaguu-live/", "name": "Back 2 U section", "price": 2500000, "about": "Admits 8, drinks included, priority entry", "tag": "gold"}, {"id": "diamonds", "url": "https://mainlandblockparty.com/event/swaguu-live/", "name": "Diamonds section", "price": 3500000, "about": "Admits 10, stage section, drinks included", "tag": "gold"}]'::jsonb,
       updated_at = now()
 where slug = 'seyi-vibez-swaguu-2026';

update public.events
   set start_time = '19:00'::time,
       end_time = '23:00'::time,
       venue_address = 'Plot 2 and 3, Water Corporation Drive, Victoria Island, Lagos',
       price = 10000,
       is_free = false,
       links = '{"tickets": "https://tix.africa/discover/liveforever26"}'::jsonb,
       ticket_types = '[{"id": "entry", "url": "https://tix.africa/discover/liveforever26", "name": "Entry", "price": 10000, "from": true}]'::jsonb,
       updated_at = now()
 where slug = 'live-forever-snazzyrogue-2026';

update public.events
   set start_time = '12:00'::time,
       end_time = '04:00'::time,
       end_date = date '2026-12-31',
       venue_address = '54 Eti-Osa, Elegushi, Lekki, Lagos',
       price = 30000,
       is_free = false,
       links = '{"tickets": "https://eventickit.com/events/GLrtJ9vBJPH1gA6Ddkac"}'::jsonb,
       ticket_types = '[{"id": "entry", "url": "https://eventickit.com/events/GLrtJ9vBJPH1gA6Ddkac", "name": "Tickets", "price": 30000, "from": true, "about": "Day and night sessions sold separately. Tables and cabanas with the organisers"}]'::jsonb,
       updated_at = now()
 where slug = 'diaspora-fest-2026';

update public.events
   set price = 15000,
       ticket_types = '[{"id": "adult", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Adult", "price": 15000, "about": "All day, popcorn and 5 games"}, {"id": "adult-special", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Adult, special nights", "price": 20000, "about": "25, 26, 27 and 31 Dec, 1 and 2 Jan", "tag": "gold"}, {"id": "child", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Child, 4 to 12", "price": 10000, "about": "All day, popcorn and 5 games"}, {"id": "family", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Family", "price": 45000, "about": "2 adults and 2 children"}, {"id": "under-4", "url": "https://tickets.christmasinlagos.com/?src=website", "name": "Under 4", "price": 0, "about": "Free"}]'::jsonb,
       updated_at = now()
 where slug = 'lagos-christmas-village-2026';

update public.events
   set end_date = date '2026-12-27',
       updated_at = now()
 where slug = 'adekunle-gold-greatest-showman-2026';

update public.events
   set ticket_types = '[{"id": "night-26", "name": "Sat 26 Dec", "price": 350000, "from": true, "about": "Night one", "sold_out": true}, {"id": "coco-money", "url": "https://www.jetronticket.com/ag-2026", "name": "Coco Money, Sun 27 Dec", "price": 350000, "about": "Centre-floor seats. Gate B or D"}, {"id": "gold", "url": "https://www.jetronticket.com/ag-2026", "tag": "gold", "name": "Gold, Sun 27 Dec", "price": 1000000, "about": "Boxes and suites, VIP lounges, early entry, pre-show food, two drinks. Gate A"}]'::jsonb,
       updated_at = now()
 where slug = 'adekunle-gold-greatest-showman-2026';

update public.events
   set venue_name = 'Ikeja', venue_address = 'Ikeja, Lagos', end_time = '00:00'::time, updated_at = now()
 where slug = 'mainland-blockparty-2027';

update public.events set description = E'Akwa Ibom does Christmas for 33 days. Unity Park in Uyo becomes the Ibom Christmas Village: afang, ekpang nkukwo and fresh seafood from all 31 local governments, carols under the lights, dances, crafts and a children''s park. Free for everyone.\n\nDon''t miss\nMbopo Akwa Ibom, the 31-LGA pageant. Ibom Kitchen. The Ibibio Museum.', updated_at = now() where slug = 'ibom-christmas-unplugged-2026';
update public.events set description = E'Monday nights belong to Obi''s House. The late-night party that took over Lagos moves its dance floor to Hakuna Matata Theme Park at Eko Atlantic, with Eko Hotels and Suites.\n\nEvery Monday\n7, 14, 21 and 28 December, 4 January.', updated_at = now() where slug = 'obis-house-2026';
update public.events set description = E'Christmas in Lagos lives in Surulere. Walk through a tunnel of light under a giant tree, meet Father Christmas, shop the Christmas market and catch live music on the Main Stage. Games come free with every ticket, with bouncing castles and toy cars for the kids.\n\nStill to come\n• Sat 26 Dec: Boxing Day Showdown\n• Sun 27 Dec: The Recurrence live\n• Thu 31 Dec: New Year Countdown\n• Sun 10 Jan: Champions'' Finale\n\nGetting in\nWest Gate, opposite the National Stadium. Closed Mondays.', updated_at = now() where slug = 'lagos-christmas-village-2026';
update public.events set description = E'Thirteen nights, one village and some of the biggest names in music. Detty December Fest brings Summer Walker and Young Thug to Ilubirin, Lagos Island, with a food village, a drinks district and a market between the sets.\n\nStill to come\n• 25 Dec: Tungba Christmas with Pasuma and Teni\n• 27 Dec: Summer Walker\n• 28 Dec: Young Thug\n• 29 Dec: Sub X with Mavo\n• 30 Dec: White Out Rave', updated_at = now() where slug = 'detty-december-fest-2026';
update public.events set description = E'Àríyá means celebration, and for twelve days the J. Randle Centre for Yorùbá Culture and History is the place to have one. Christmas and New Year in the heart of Lagos Island, the Yoruba way.', updated_at = now() where slug = 'ariya-village-2026';
update public.events set description = E'Christmas night goes full owambe. Pasuma and Teni lead Tungba Christmas at Detty December Fest, with Terry Apala and Rasheed Apala bringing fuji and apala to Ilubirin. Come in your best native and bring the whole family.\n\nLine-up\nPasuma, Teni, Terry Apala, Rasheed Apala, 11VN, Alternate Band, Veentage Band, Chris Cole, DJ YK Mule\n\nDress code\nNigerian native.', updated_at = now() where slug = 'tungba-christmas-detty-december-2026';
update public.events set description = E'Africa''s biggest street party is back for its 21st edition. For five days the carnival bands take over Calabar in feathers, colour and floats, and the Parade of the Bands closes with the Feather Concert at U.J. Esuene Stadium.\n\nThe days\n• 26 Dec: Cultural Carnival and the Night of Kings and Queens\n• 27 Dec: Junior Carnival\n• 28 Dec: Parade of the Bands, Millennium Park to U.J. Esuene Stadium from 10am. Feather Concert 7pm\n• 29 Dec: Bikers Carnival\n• 30 Dec: Street Party and Colour Runs\n\nWatching\nFree from the street. Grandstand seats from the Cross River State Tourism Bureau.', updated_at = now() where slug = 'calabar-carnival-2026';
update public.events set description = E'Itoro, a new Nigerian musical, takes the stage at Terra Kulture Arena through the holidays. Twenty shows from Boxing Day to 10 January, matinee or evening.\n\nShows\n26 to 30 Dec, 1 to 3 Jan, 9 and 10 Jan. 3pm and 7pm. Prices plus 7.5% VAT.', updated_at = now() where slug = 'itoro-the-musical';
update public.events set description = E'Adekunle Gold in black tie. The Greatest Showman returns to the National Theatre for its second edition, with the MUSON Orchestra and the 79th Element Band giving his biggest songs the full orchestral treatment. Night one sold out; night two is almost gone.\n\nDress code\nBlack tie.', updated_at = now() where slug = 'adekunle-gold-greatest-showman-2026';
update public.events set description = E'Victony lights The Bonfire Experience on Victoria Island. Island BlockParty, from The Plug and Mainland BlockParty, brings "Soweto", "Stubborn" and a full night of Victony to Motherland Grounds.', updated_at = now() where slug = 'victony-island-blockparty-2026';
update public.events set description = E'Summer Walker plays Lagos. The R&B star behind "Girls Need Love" and "Playing Games" headlines Detty December Fest, with Fridayy and Odeal as co-headliners and BNXN, Mia and Ms DSF on the bill.', updated_at = now() where slug = 'detty-december-fest-summer-walker-2026';
update public.events set description = E'Engines, chrome and the open road. The Ace Bikers Club takes over Tafawa Balewa Square for The chACE 2.0: power bikes, exotic cars and drifts in a day of biking, brotherhood and freedom. Free, just register.', updated_at = now() where slug = 'the-chace-2026';
update public.events set description = E'Snazzyrogue brings L!ve Forever ''26 to the Landmark Centre: a night of music, fashion and fandom, hosted by Godswill Henry.\n\nPoster photo: Kwadoskii (CC BY-SA 4.0), Wikimedia Commons: Sunset at Landmark Beach.jpg.', updated_at = now() where slug = 'live-forever-snazzyrogue-2026';
update public.events set description = E'Brunch that runs into the night. Detty Tours'' Drunch in the City brings a three-course meal, drinks, music and a well-dressed crowd to Lekki Leisure Park.\n\nDress code\nHigh-fashion African attire.', updated_at = now() where slug = 'drunch-in-the-city-2026';
update public.events set description = E'Close the year in worship. Laolu Gbenjo''s Gratitude 2026 is a night of praise and thanksgiving in Oniru, for everyone with something to be grateful for.\n\nEnquiries\nEnquiries: 0913 666 6691 or 0916 902 2000. Email info@laolugbenjo.com.', updated_at = now() where slug = 'laolu-gbenjo-gratitude-concert-2026';
update public.events set description = E'Young Thug live in Lagos. The Atlanta rapper behind "Lifestyle", "Best Friend" and "Hot" headlines Detty December Fest, with BlaqBonez, Ladipoe, DJ Six7even and Dope Caesar.', updated_at = now() where slug = 'detty-december-fest-young-thug-2026';
update public.events set description = E'Seyi Vibez takes over Tafawa Balewa Square for Swaguu Live: the street anthems, the energy and thousands of fans singing every word, from Mainland BlockParty.', updated_at = now() where slug = 'seyi-vibez-swaguu-2026';
update public.events set description = E'Heavy bass and the new sound of Lagos. Mavo leads Sub X at Detty December Fest with ten of the city''s sharpest young acts.\n\nLine-up\nMavo, Zaylevelten, Scotty Olorin, NO11, Taves, First Klaz, Solana, S1ordie, Tar1q, Dope Caesar, Aniko', updated_at = now() where slug = 'sub-x-mavo-detty-december-2026';
update public.events set description = E'A soft-life morning in Ikoyi: padel, Pilates, brunch and good company, from Detty Tours. Ages 18 and over.', updated_at = now() where slug = 'padel-and-pilates-2026';
update public.events set description = E'Wear white and close out Detty December Fest. The final night is an all-white rave with big sound and bright lights at the Detty December Village.\n\nDress code\nAll white.', updated_at = now() where slug = 'white-out-rave-detty-december-2026';
update public.events set description = E'Home for the holidays? This one''s yours. Diaspora Fest returns for its third edition at Voda Beach Club with Shoday live, a pool party by day and a night party till 4am.\n\nSessions\nPool party 12pm to 7pm. Night party 8pm to 4am. Sold separately.\n\nPoster photo: Clara Sanchiz (CC BY-SA 2.0), Wikimedia Commons: Lagos skyline.jpg.', updated_at = now() where slug = 'diaspora-fest-2026';
update public.events set description = E'Lagos counts down to 2027 at Tafawa Balewa Square. The Greater Lagos Countdown brings the music, the crowd and the midnight moment to Lagos Island, and entry is free.\n\nPoster photo: Isaacayodele32 (CC BY-SA 4.0), Wikimedia Commons: Tafawa Balewa Square Onikan Lagos - 2024.jpg.', updated_at = now() where slug = 'greater-lagos-countdown-2026';
update public.events set description = E'See in 2027 by the sea. New Year''s Eve around a campfire on the beach at Ajido, Badagry, under the stars.\n\nPoster photo: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Suntan beach resort Badagry 23.jpg.', updated_at = now() where slug = 'ajido-campfire-2026';
update public.events set description = E'Start 2027 where Lagos starts every year. Mainland BlockParty has owned New Year''s Day since 2018, with Adekunle Gold and Seyi Vibez among past headliners: music, DJs and the whole Mainland in one place in Ikeja.', updated_at = now() where slug = 'mainland-blockparty-2027';

insert into public.events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time, end_time,
                           is_free, price, currency, image_url, visibility, status, kind, organizer_name, curated, source_url, links, ticket_types, max_capacity)
select p.id, 'Make E No Cause Fight with BOJ and Ajebutter22', 'make-e-no-cause-fight-boj-2026', E'Make E No Cause Fight opens a new chapter. BOJ and Ajebutter22 play their feel-good hits live on Victoria Island for just 500 real fans: close to the stage, all night, no wahala.', 'Concert', 'physical',
       'Victoria Island', 'Victoria Island, Lagos', date '2026-12-30', date '2026-12-31', '21:00'::time, '02:00'::time,
       false, 10000, 'NGN', '/images/events/make-e-no-cause-fight-boj-2026.jpg', 'public', 'published', 'event', 'The Plug', true,
       'https://mainlandblockparty.com/event/make-e-no-cause-fight-with-boj/', '{"tickets": "https://mainlandblockparty.com/event/make-e-no-cause-fight-with-boj/"}'::jsonb,
       '[{"id": "general", "url": "https://mainlandblockparty.com/event/make-e-no-cause-fight-with-boj/", "name": "General access", "price": 10000, "about": "Admits 1"}]'::jsonb, null
  from (select id from public.profiles where role = 'admin' order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1) p
 where not exists (select 1 from public.events e where e.slug = 'make-e-no-cause-fight-boj-2026');

select slug, venue_name, start_time, price, is_free, jsonb_array_length(ticket_types) as tiers, length(description) as about_chars
  from public.events
 where start_date <= date '2027-01-01' and coalesce(end_date, start_date) >= date '2026-12-25' and status = 'published'
 order by start_date, slug;
