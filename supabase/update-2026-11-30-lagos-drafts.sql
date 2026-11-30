-- 30 November 2026. Safe to re-run. 33 of Lagos's best-known draft places, researched and published: what each offers,
-- addresses, contacts and opening times where known, sources, and photos where there are good ones. Seven of the 40
-- checked stay drafts (Mr Bigg's Ikeja, Casa Lydia, Ice Cream Factory, Rhapsody's, Lagos Motor Boat Club, Pizza Hut VI,
-- Ketu Market): their locations or current status couldn't be confirmed.

-- ── New places ──
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n4946299659', 'Glover Court Suya', 'restaurant', 'Suya spot', 'Ikoyi', 'Lagos', '37 Glover Court, off Glover Road, Ikoyi', 'https://glovercourtsuya.com.ng', 6.4521, 3.4355,
  E'One of the best-loved suya spots in Lagos, grilling skewers of spiced beef, chicken and more in Ikoyi for decades.\n\nWhy you should visit\n• Tender, well-spiced beef suya, the one regulars order first\n• Guinea fowl suya and masa (rice cakes) on the side\n• Chicken, liver, kidney, gizzard and shaki suya too\n\nBefore you go\nGo in the evening, when the grills are busiest; they also deliver.\n\nSources\n• Kitchen Butterfly: The suya of Glover Court\n• Foodie in Lagos: Glover Court Suya review\n• Culture Trip: The best places to eat suya in Lagos',
  array['Suya', 'Nigerian food', 'Night food', 'Ikoyi']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n5218637316', 'SOHO', 'restaurant', 'Asian restaurant', 'Victoria Island', 'Lagos', 'Lagos Continental Hotel, Plot 52 Kofo Abayomi Street, Victoria Island', null, 6.4348, 3.4228,
  E'An Asian fusion restaurant at the Lagos Continental Hotel, known for Peking duck, Singapore noodles and spicy chicken wings.\n\nWhy you should visit\n• Peking duck, carved at its best\n• Singapore noodles and spicy wings\n• Fried ice cream for dessert\n\nSources\n• Legit: SOHO restaurant Lagos, what to order\n• BusinessDay: Chef Chua at Lagos Continental’s SOHO\n• Foodie in Lagos: SOHO Lagos review',
  array['Asian', 'Fine dining', 'Hotel restaurant', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w625815411', 'La Taverna', 'restaurant', 'Italian, Spanish and Chilean', 'Victoria Island', 'Lagos', '48 Balarabe Musa Crescent, off Samuel Manuwa, Victoria Island', null, 6.4380, 3.4371,
  E'A restaurant and wine bar serving Italian pizza and pasta alongside Spanish and Chilean dishes, with indoor, outdoor and rooftop seating.\n\nWhy you should visit\n• Wood-fired pizza and many kinds of pasta\n• A wine list of Spanish Riojas, Chilean Cabernets and Italian wines\n• Pizza deals on Wednesdays and Sundays, and ladies’ night on Thursdays\n\nSources\n• BusinessDay: La Taverna, a taste of Latin American cuisine in Lagos\n• Foodie in Lagos: La Taverna Lagos',
  array['Italian', 'Pizza', 'Wine', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n3476309985', 'Bogobiri House', 'restaurant', 'Boutique hotel, restaurant and live music', 'Ikoyi', 'Lagos', '9 Maitama Sule Street, off Awolowo Road, Ikoyi', 'https://bogobiri.com', 6.4434, 3.4242,
  E'An African-themed boutique hotel and restaurant off Awolowo Road, famous for its art, its Orishirishi Kitchen and nights of live jazz and poetry.\n\nWhy you should visit\n• Live music and spoken word nights\n• Nigerian food at Orishirishi Kitchen\n• Rooms and walls full of Nigerian art, and the Nimbus Art Centre\n\nBefore you go\nLive nights are usually once or twice a week: check their Instagram for what’s on.\n\nSources\n• Bogobiri House, Wikipedia\n• Fodor’s: How this Afrocentric hotel is preserving Nigerian heritage\n• Culture Trip: Lagos’s best boutique hotels',
  array['Live music', 'Art', 'Nigerian food', 'Ikoyi']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n5485527530', 'Hans & René, Lennox Mall', 'restaurant', 'Gelato', 'Lekki Phase 1', 'Lagos', 'Lennox Mall, Admiralty Way, Lekki Phase 1', 'https://hansandrene.com', 6.4394, 3.4713,
  E'Lagos’s favourite gelato shop, with more than 40 flavours, from salted caramel and pistachio to agbalumo and zobo sorbets.\n\nWhy you should visit\n• Over 40 flavours, many made with Nigerian fruit\n• Agbalumo and zobo sorbets you won’t find elsewhere\n• Dairy-free options\n\nSources\n• Eat Drink Lagos: The essential ice cream spots in Lagos\n• Pulse: Underrated ice cream spots in Lagos\n• Hans & René',
  array['Gelato', 'Dessert', 'Family', 'Lekki']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n5160398201', 'Café Neo, Landmark', 'restaurant', 'Coffee shop', 'Oniru', 'Lagos', 'Landmark Towers, Plots 3 and 4, Water Corporation Road, Oniru', 'https://mycafeneo.com', 6.4230, 3.4479,
  E'A branch of Café Neo, the Nigerian coffee chain, at Landmark Towers by the beach, with coffee, tea, pastries and good Wi-Fi for working.\n\nWhy you should visit\n• Coffee from a Nigerian-founded chain\n• Croissants, cakes and sandwiches\n• A good spot to work, near Landmark Beach\n\nSources\n• Café Neo, Wikipedia\n• Pulse: Coffee shops in Lagos\n• Finelib: Café Neo',
  array['Coffee', 'Work-friendly', 'Café', 'Oniru']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n6146218727', 'Pumpkin Leaf (Sheraton Lagos)', 'restaurant', 'All-day buffet', 'Ikeja GRA', 'Lagos', 'Sheraton Lagos Hotel, Ikeja', null, 6.5834, 3.3606,
  E'The all-day restaurant of the Sheraton Lagos Hotel in Ikeja, with West African and international dishes, live cooking stations and a big dessert table.\n\nWhy you should visit\n• A buffet of West African and international favourites\n• Live cooking stations\n• A generous dessert selection\n\nSources\n• Marriott: Dining at Sheraton Lagos Hotel\n• Waka Abuja: Best restaurants in Ikeja',
  array['Buffet', 'Hotel restaurant', 'Nigerian food', 'Ikeja']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w610029905', 'The Backyard Bar & Grill', 'restaurant', 'Bar and grill', 'Victoria Island', 'Lagos', '4B Musa Yar’Adua Street, Victoria Island', null, 6.4346, 3.4162,
  E'A bar and grill on Musa Yar’Adua Street with an outdoor garden feel, grills, cocktails and late nights, from the group behind Octo Lagos.\n\nWhy you should visit\n• Grilled food and cocktails in a garden setting\n• A favourite for after-work drinks and dates\n• Octo, a speakeasy, in the same complex\n\nSources\n• The Guardian (Nigeria): Review, Backyard Grill in Victoria Island\n• BusinessDay: Backyard Hospitality Group introduces Octo Lagos\n• Eat Drink Lagos: The Backyard cocktails',
  array['Grill', 'Cocktails', 'Outdoor', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n5142960822', 'Amazon Spur Steak Ranch', 'restaurant', 'Steakhouse', 'Oniru', 'Lagos', 'Landmark Tower 5B, Water Corporation Road, Oniru', null, 6.4228, 3.4479,
  E'A branch of Spur, the family steakhouse, at Landmark Towers, with steaks, ribs and burgers and space for children.\n\nWhy you should visit\n• Steaks, ribs and burgers in a family setting\n• A favourite for children’s parties\n\nBefore you go\nOpen Monday to Saturday 9am to 11pm, Sunday 9am to 7pm.\n\nSources\n• Finelib: Amazon Spur Steak Ranch\n• Spur Steak Ranches Nigeria menu',
  array['Steak', 'Family', 'Burgers', 'Oniru']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n4601458190', 'Cold Stone Creamery, Victoria Island', 'restaurant', 'Ice cream', 'Victoria Island', 'Lagos', '4 Saka Tinubu Street, Victoria Island', null, 6.4268, 3.4170,
  E'The ice cream chain where your choice of mix-ins is folded in on a frozen granite stone, in a busy Victoria Island branch shared with Domino’s.\n\nWhy you should visit\n• Ice cream mixed to order on the cold stone\n• Shakes and ice cream cakes\n\nSources\n• Legit: Victoria Island’s Domino’s and Cold Stone outlet is back\n• Nigerian Finder: Cold Stone locations in Nigeria',
  array['Ice cream', 'Dessert', 'Family', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w502455175: Yemi festus (CC BY-SA 4.0), Wikimedia Commons: Wide view of Eko Hotels and suites Lagos.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w502455175', 'Eko Signature', 'hotel', 'Hotel', 'Victoria Island', 'Lagos', 'Adetokunbo Ademola Street, Victoria Island', 'https://ekohotels.com/eko-signature.php', 6.4270, 3.4307,
  E'The newest wing of the Eko Hotels complex on Victoria Island, with 171 rooms, a pool, spa and the complex’s restaurants and bars a short walk away.\n\nWhy you should visit\n• Modern rooms in Lagos’s biggest hotel complex\n• Pool, spa and gym\n• Nine restaurants and seven bars across the complex, a few minutes from Kuramo Beach\n\nSources\n• Eko Hotels: Eko Signature\n• BusinessDay: Eko Hotels adds rooms\n• Eko Hotels and Suites, Wikipedia',
  array['Hotel', 'Pool', 'Business', 'Victoria Island']::text[], array['/images/places/osm-w502455175.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w534108655: Kaizenify (CC BY-SA 4.0), Wikimedia Commons: Eko Hotels & Suites Building.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w534108655', 'Eko Suites', 'hotel', 'Hotel suites', 'Victoria Island', 'Lagos', 'Adetokunbo Ademola Street, Victoria Island', 'https://ekohotels.com', 6.4292, 3.4303,
  E'One of the four hotels of the Eko complex, opened as the Èkó Holiday Inn in 1977, with suites, a pool and the complex’s restaurants and bars.\n\nWhy you should visit\n• Suites inside one of Lagos’s landmark hotels\n• Pool, terrace and café\n• The Eko complex’s restaurants, bars and events on the doorstep\n\nSources\n• Eko Hotels and Suites, Wikipedia\n• Eko Hotels',
  array['Hotel', 'Suites', 'Pool', 'Victoria Island']::text[], array['/images/places/osm-w534108655.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w625093257', 'Best Western Plus Lagos Ikeja', 'hotel', 'Business hotel', 'Ikeja', 'Lagos', '12 Allen Avenue, Ikeja', null, 6.5974, 3.3548,
  E'A four-star business hotel on Allen Avenue in Ikeja, about 112 rooms over five floors, close to the airport and the mainland’s offices.\n\nWhy you should visit\n• Easy for the airport and Ikeja’s business district\n• Business rooms and suites\n\nSources\n• Best Western: Best Western Plus Ambience Hotel Ikeja\n• Business Traveller Africa: Best Western Plus Lagos Ikeja',
  array['Hotel', 'Business', 'Airport', 'Ikeja']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w568367648', 'ibis Lagos Airport', 'hotel', 'Airport hotel', 'Ajao Estate', 'Lagos', '35/37 Murtala Muhammed International Airport Road, Ajao Estate', null, 6.5510, 3.3297,
  E'A simple, reliable hotel by Murtala Muhammed Airport, with buffet breakfast and a 24-hour front desk, for early flights and late arrivals.\n\nWhy you should visit\n• Minutes from the airport\n• Buffet breakfast every morning\n• 24-hour front desk\n\nSources\n• Booking.com: ibis Lagos Airport\n• Accor: ibis hotels in Lagos',
  array['Hotel', 'Airport', 'Budget', 'Ikeja']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w1313780616', 'Park Inn by Radisson Serviced Apartments, Victoria Island', 'hotel', 'Serviced apartments', 'Victoria Island', 'Lagos', '1700 Violet Yough Close, Victoria Island', 'https://www.radissonhotels.com/en-us/hotels/park-inn-apartments-lagos-victoria-island', 6.4305, 3.4293,
  E'Serviced apartments on a quiet close in Victoria Island, from the Radisson group, for longer stays with kitchens and hotel services.\n\nWhy you should visit\n• Apartments with kitchens, for longer stays\n• Hotel services in the heart of Victoria Island\n\nSources\n• Radisson Hotels: Park Inn by Radisson Serviced Apartments Lagos Victoria Island\n• Hospitality Net: Park Inn by Radisson opens in Lagos',
  array['Apartments', 'Hotel', 'Long stay', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n2987173862', 'Golden Tulip Festac', 'hotel', 'Hotel', 'Amuwo Odofin', 'Lagos', 'Janet Fajemigbesin Close, Amuwo Odofin, Festac', null, 6.4654, 3.3031,
  E'A large hotel in Festac with about 470 rooms, two outdoor pools, a children’s pool, tennis courts, a gym and a spa.\n\nWhy you should visit\n• Two outdoor pools and a children’s pool\n• Tennis courts, gym, sauna and spa\n• Big meeting and event halls\n\nSources\n• Hotels.com: Golden Tulip Festac Lagos\n• Northstar Meetings: Golden Tulip Festac Lagos',
  array['Hotel', 'Pool', 'Events', 'Festac']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w379367676', 'Epe Resort & Spa', 'hotel', 'Lagoon resort', 'Epe', 'Lagos', null, null, 6.5876, 3.9472,
  E'A resort of 20 chalet buildings among palms and gardens on the Lekki Lagoon at Epe, with pools, sports, a spa and a Turkish hammam.\n\nWhy you should visit\n• Chalets in green gardens by the lagoon\n• Pools, tennis, volleyball and bikes\n• A spa with a hammam, and games for children\n\nBefore you go\nIt is about one and a half to two hours from mainland Lagos, depending on traffic.\n\nSources\n• ThisDay: 5 reasons to holiday at Epe Resort and Spa\n• Cvent: Epe Resort & Spa',
  array['Resort', 'Spa', 'Lagoon', 'Epe']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n1802511419', 'Rita Lori Hotel', 'hotel', 'Hotel', 'Surulere', 'Lagos', '1 Taoridi Street, Surulere', null, 6.4907, 3.3485,
  E'A long-standing hotel in Surulere with a bar, a restaurant, an outdoor pool and a 24-hour gym, close to the National Stadium.\n\nWhy you should visit\n• A pool, bar and restaurant on the mainland\n• Close to the National Stadium and Surulere’s nightlife\n\nSources\n• Hotels.com: Rita Lori Hotel Lagos\n• Expedia: Rita Lori Hotel Lagos',
  array['Hotel', 'Pool', 'Bar', 'Surulere']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n5243385153', 'Calabash Bar (Eko Hotels)', 'nightlife', 'Open-air bar', 'Victoria Island', 'Lagos', 'Eko Hotels, Adetokunbo Ademola Street, Victoria Island', 'https://ekohotels.com/calabash-bar.php', 6.4261, 3.4305,
  E'An open-air bar at Eko Hotels with a resident band, cocktails and food from the Kuramo Sports Café and Lagoon Breeze, open late every day.\n\nWhy you should visit\n• Live band nights under the open sky\n• Cocktails and food from the hotel’s kitchens\n• Open from 8am to 2am, every day\n\nSources\n• Eko Hotels: Calabash Bar\n• Eko Hotels and Suites, Wikipedia',
  array['Bar', 'Live music', 'Cocktails', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w529219703', 'The Lagoon (Victoria Island)', 'nightlife', 'Waterfront restaurant and bar', 'Victoria Island', 'Lagos', '1C Ozumba Mbadiwe Avenue, Victoria Island', null, 6.4372, 3.4149,
  E'A waterfront restaurant and bar on Ozumba Mbadiwe looking across the lagoon to Lagos Island, known for grills, seafood and breakfasts.\n\nWhy you should visit\n• Lagoon views across to Lagos Island\n• Seafood night on Thursdays\n• Brunch and breakfast with a view\n\nSources\n• Eat Drink Lagos: The Lagoon VI\n• Foodie in Lagos: Lagos seafood experience, Lagoon Restaurant',
  array['Waterfront', 'Seafood', 'Views', 'Victoria Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w707733146: Ayorinde Ogundele (CC BY-SA 4.0), Wikimedia Commons: Onion market in Mile 12, lagos Nigeria.jpg
-- photo osm-w707733146-2: Jalol Pempeh (CC BY-SA 4.0), Wikimedia Commons: Mile 12 market Lagos Nigeria.jpg
-- photo osm-w707733146-3: ShoT88 Studios (CC BY-SA 4.0), Wikimedia Commons: A Busy Market in Mile 12, Lagos- Nigeria.jpg
-- photo osm-w707733146-4: Ayorinde Ogundele (CC BY-SA 4.0), Wikimedia Commons: Aerial view of a busy tomato market in Lagos Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w707733146', 'Mile 12 Market', 'market', 'Food market', 'Kosofe', 'Lagos', 'Ikorodu Road, Mile 12, Kosofe', null, 6.6090, 3.3933,
  E'Lagos’s biggest food market, where trucks from the north unload tomatoes, peppers, onions, yams and vegetables for traders and households across the city.\n\nWhy you should visit\n• Tomatoes, peppers and onions by the basket, often at the best prices in Lagos\n• Yams, plantain and vegetables straight from the farms\n• A taste of Lagos at its busiest\n\nBefore you go\nGo early, wear sturdy shoes and expect heavy trucks; buying in bulk gets the best prices.\n\nSources\n• The Guardian (Nigeria): Mile 12, the food basket of Lagos\n• BusinessDay: Mile 12 market, preferred destination for wholesalers\n• Nairametrics: The 10 largest markets for buying foodstuff in Lagos',
  array['Market', 'Food', 'Wholesale', 'Ikorodu Road']::text[], array['/images/places/osm-w707733146.jpg', '/images/places/osm-w707733146-2.jpg', '/images/places/osm-w707733146-3.jpg', '/images/places/osm-w707733146-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w361511051: Keyz abdulsalaam (CC0), Wikimedia Commons: A woman cutting fish.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w361511051', 'Epe Fish Market (Oluwo)', 'market', 'Fish market', 'Epe', 'Lagos', null, null, 6.5828, 3.9907,
  E'Lagos’s biggest fish market, on the lagoon at Epe, where fishermen land freshwater fish, prawns, crabs and crayfish, some still alive in baskets in the water.\n\nWhy you should visit\n• Live and fresh fish from the lagoon\n• Prawns, crabs, crayfish, and smoked and dried fish\n• The lagoon and its canoes right beside the stalls\n\nBefore you go\nGo early and walk past the first stalls to the fishermen for wholesale prices.\n\nSources\n• Oluwo fish market, Wikipedia\n• Google Arts & Culture: Epe town, livelihoods by the Lagos lagoon\n• Culture Trip: The best markets in Lagos',
  array['Market', 'Fish', 'Lagoon', 'Epe']::text[], array['/images/places/osm-w361511051.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w706083535', 'Ajah Market', 'market', 'Food market', 'Ajah', 'Lagos', null, null, 6.4681, 3.5642,
  E'The main food market of Ajah, on the Lekki corridor, for peppers, okra, onions, vegetables, chicken and everyday shopping.\n\nWhy you should visit\n• Fresh peppers, okra and vegetables for the Lekki side of Lagos\n• Everyday groceries at market prices\n\nSources\n• Google Arts & Culture: Step inside the colourful food markets of Nigeria\n• Nairametrics: The 10 largest markets for buying foodstuff in Lagos',
  array['Market', 'Food', 'Groceries', 'Ajah']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w247241475', 'Jankara Market', 'market', 'Traditional goods market', 'Lagos Island', 'Lagos', null, null, 6.4611, 3.3930,
  E'One of Lagos Island’s oldest markets, known for traditional goods: beads, aso-oke, kola nuts, tie-dye cloth, pottery and herbs and traditional medicines.\n\nWhy you should visit\n• Beads, aso-oke and fabrics for owambes and festivals\n• Kola nuts, pottery and traditional crafts\n• A herbs and traditional medicine section unlike anywhere else\n\nThe story\nAccounts differ on its age: one says traders built it in 1930, another that it goes back before colonial rule. Its main buildings burned in 2012, and parts were later cleared for Lagos Island’s renewal, but trading goes on around it.\n\nSources\n• Culture Trip: The essential guide to Lagos’ Jankara Market\n• Lonely Planet: Jankara Market\n• Trust Radio: Jankara traders after demolition',
  array['Market', 'Beads', 'Crafts', 'Lagos Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w247241474', 'Ebute Ero Market', 'market', 'Historic market', 'Lagos Island', 'Lagos', null, null, 6.4627, 3.3846,
  E'Said to be the oldest market on Lagos Island and the first organised one, from which the island’s other markets grew.\n\nWhy you should visit\n• One of the oldest trading places in Lagos\n• The bustle of old Lagos Island trade by the water\n\nThe story\nIts name is short for Ebute-Iwo-Ero, for the crowds who traded there. Visitors in the late 18th century already described its goods as abundant and cheap. Its market women formed their own registered union in 1961.\n\nSources\n• Ebute Ero Market, Wikipedia\n• CODESRIA: Market women in colonial Lagos\n• AllAfrica: The markets of Lagos',
  array['Market', 'History', 'Old Lagos', 'Lagos Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-n5197102959', 'Lekki Arts and Crafts Market (Jakande)', 'market', 'Arts and crafts market', 'Lekki', 'Lagos', 'Jakande Market, off Lekki-Epe Expressway, Lekki', null, 6.4349, 3.5080,
  E'Stall after stall of Nigerian crafts inside the Jakande market: carvings, masks, beads, paintings, leather bags and shoes, and fabrics.\n\nWhy you should visit\n• Wood carvings, masks and replicas of Nigerian artefacts\n• Beads, jewellery and paintings, some on Ankara cloth\n• Handmade leather bags and shoes, and tailors on site\n\nBefore you go\nGo early to beat the traffic and the crowds, bring cash and bargain politely: everything is negotiable.\n\nSources\n• Culture Trip: An essential guide to Lagos’ Lekki Market\n• Lonely Planet: Lekki Market\n• Africa.com: Inside Lagos’s Lekki arts and crafts market',
  array['Crafts', 'Art', 'Souvenirs', 'Lekki']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w783301346: Photogbeleyi (CC BY-SA 4.0), Wikimedia Commons: Badagry Market.jpg
-- photo osm-w783301346-2: Koutchika Lihouenou Gaspard (CC BY-SA 4.0), Wikimedia Commons: Fish market in Badagry, Lagos. Nigeria.jpg
-- photo osm-w783301346-3: Amboluwaseun (CC BY-SA 4.0), Wikimedia Commons: Panla fish seller, Badagry Market.jpg
-- photo osm-w783301346-4: Koutchika Lihouenou Gaspard (CC BY-SA 4.0), Wikimedia Commons: Fish business cutting a big fish in Badagry market, Lagos. Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w783301346', 'Badagry Market', 'market', 'Market', 'Badagry', 'Lagos', null, null, 6.4188, 2.8756,
  E'The market of Badagry near the Benin border, famous for its smoked and dried fish and for goods that come across from Benin.\n\nWhy you should visit\n• Badagry’s famous smoked fish\n• Fresh fish and seasonal fruit from across the border\n• Close to the town’s slave trade heritage sites\n\nSources\n• Culture Trip: The best markets in Lagos\n• Pulse: Prices of food items in Badagry markets\n• Badagry, Wikipedia',
  array['Market', 'Fish', 'Border town', 'Badagry']::text[], array['/images/places/osm-w783301346.jpg', '/images/places/osm-w783301346-2.jpg', '/images/places/osm-w783301346-3.jpg', '/images/places/osm-w783301346-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w746662239', 'Boundary Market (Ajegunle)', 'market', 'Market', 'Ajegunle', 'Lagos', null, null, 6.4539, 3.3522,
  E'Ajegunle’s big market, officially the Alayabiagba Model Market, for seafood, foodstuffs, clothes and livestock.\n\nWhy you should visit\n• Seafood and fish at market prices\n• Foodstuffs, clothes and everyday goods\n\nSources\n• List of markets in Lagos, Wikipedia\n• Daily Trust: Inside Lagos markets',
  array['Market', 'Seafood', 'Groceries', 'Ajegunle']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w1373911725: Musazubairu (CC BY-SA 4.0), Wikimedia Commons: MZ Ikoyi Club Golf Hole 1.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w1373911725', 'Ikoyi Club 1938', 'experience', 'Members’ club and golf', 'Ikoyi', 'Lagos', 'Ikoyi Club, Ikoyi', 'https://ikoyiclub1938.net', 6.4494, 3.4236,
  E'Lagos’s best-known members’ club, formed in 1938 from the European Club and the Lagos Golf Club, with an 18-hole golf course and eight sports sections.\n\nWhy you should visit\n• An 18-hole golf course in the middle of Ikoyi\n• Tennis, squash, swimming, badminton, table tennis, billiards and snooker\n• Restaurants and bars for members and their guests\n\nThe story\nThe club was formed on 29 September 1938. It began as a European-only club and opened up over the years to a membership from every background.\n\nBefore you go\nIt is a private members’ club: go as a member’s guest.\n\nSources\n• Ikoyi Club, Wikipedia\n• The Guardian (Nigeria): Ikoyi Club, wedlock made in 1938\n• Pulse: Social clubs to join in Lagos',
  array['Club', 'Golf', 'Sport', 'Ikoyi']::text[], array['/images/places/osm-w1373911725.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w591832831', 'Lagos Yacht Club', 'experience', 'Sailing club', 'Onikan', 'Lagos', 'Magazine Point, Onikan, Lagos Island', 'https://lagosyc.org', 6.4405, 3.4021,
  E'One of Nigeria’s oldest sports clubs, founded in 1932 at Magazine Point on Lagos Island, racing sailing boats on the lagoon ever since.\n\nWhy you should visit\n• Sailing races on the Lagos lagoon\n• The Whispering Palms regatta and other races through the year\n• A clubhouse by the water at Onikan\n\nThe story\nIt grew out of a regatta in 1931 and was founded by expatriate sailors in 1932. It celebrated 90 years in 2022.\n\nSources\n• Lagos Yacht Club, Wikipedia\n• Lagos Yacht Club: About\n• The Sun: Clubs partner to revive sailing in Nigeria',
  array['Sailing', 'Club', 'Lagoon', 'Lagos Island']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w136416564', 'Ikeja Golf Club', 'experience', 'Golf club', 'Ikeja GRA', 'Lagos', 'Oba Akinjobi Street, Ikeja GRA', 'https://ikejagolfclub.com', 6.5824, 3.3448,
  E'A golf club in the heart of Ikeja GRA, more than 50 years old, with an annual championship and plans for a driving range.\n\nWhy you should visit\n• Golf on the mainland, among the trees of the GRA\n• The club’s annual championship\n\nBefore you go\nSources differ on whether the course has 10 or 18 holes; ask the club.\n\nSources\n• The Guardian (Nigeria): Ikeja Golf Club unveils 50th anniversary plans\n• GolfPass: Ikeja Golf Club',
  array['Golf', 'Club', 'Sport', 'Ikeja']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w542661178', 'Novare Lekki Mall', 'shopping', 'Shopping mall', 'Sangotedo', 'Lagos', 'Lekki-Epe Expressway, Sangotedo', null, 6.4675, 3.6389,
  E'A big mall on the Lekki-Epe Expressway at Sangotedo, opened in August 2016, with Shoprite, Genesis cinemas and around 100 shops and restaurants.\n\nWhy you should visit\n• Shoprite, shops and restaurants in one place\n• Genesis Deluxe Cinemas, with five screens\n• Plenty of parking, with about 1,000 spaces\n\nSources\n• Estate Intel: Novare Lekki Mall opens\n• Nairametrics: Novare Lekki Mall clocks 6',
  array['Mall', 'Cinema', 'Shopping', 'Lekki']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osm-w704783397: Wikimedia Commons: Oluwole Urban Mall.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osm-w704783397', 'Oluwole Urban Mall', 'shopping', 'Shopping complex', 'Lagos Island', 'Lagos', 'Martin Street, Lagos Island', null, 6.4575, 3.3869,
  E'A modern shopping and commercial complex on the old Oluwole Market site in the busy heart of Lagos Island, with shops, stores and offices.\n\nWhy you should visit\n• Shopping in the middle of the Idumota and Lagos Island trading area\n\nBefore you go\nOpen Monday to Saturday, 7am to 6pm.\n\nSources\n• Finelib: Oluwole Urban Mall',
  array['Mall', 'Shopping', 'Lagos Island']::text[], array['/images/places/osm-w704783397.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';


-- phone numbers, only where the place has none yet
update public.cms_listings set phone = '+2348188886754' where id = 'osm-n4946299659' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2349042664096' where id = 'osm-w625815411' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2349060006655' where id = 'osm-n5160398201' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2349077002000' where id = 'osm-w610029905' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2348135343319' where id = 'osm-n4601458190' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2348133146229' where id = 'osm-w625093257' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2349084440666' where id = 'osm-w1313780616' and coalesce(phone, '') = '';
update public.cms_listings set phone = '+2348066663333' where id = 'osm-w529219703' and coalesce(phone, '') = '';

notify pgrst, 'reload schema';
