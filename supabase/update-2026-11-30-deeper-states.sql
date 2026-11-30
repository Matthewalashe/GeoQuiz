-- 30 November 2026. Safe to re-run. More in the thinner states: Kajuru Castle (Kaduna), Arinta Waterfall (Ekiti),
-- the Kanta Museum (Kebbi), Agulu Lake (Anambra), Ikot Ekpene, the Raffia City (Akwa Ibom) and Nike Lake Resort (Enugu).

-- ── New places ──
-- photo kad-kajuru-castle: Bela Becker (CC BY-SA 4.0), Wikimedia Commons: Kajuru Castle.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kad-kajuru-castle', 'Kajuru Castle', 'attraction', 'Castle and resort', 'Kajuru', 'Kaduna', null, null, null, null,
  E'A medieval-style castle of granite on a hilltop in southern Kaduna, built in the 1980s by a German who lived in Kaduna, with turrets, an armoury and a dungeon, and now a place to stay.\n\nWhy you should visit\n• A European-style castle in the hills of Kaduna, unlike anything else in Nigeria\n• Wide views over the rocks and valleys from the towers\n• A pool and rooms, for a night in the castle\n\nThe story\nAccounts differ on the dates: Wikipedia gives 1981 to 1989, others 1978 to 1983. Its walls are about a metre thick, built in a Romanesque style, and it has been called an African Bavarian castle. Tours tell its history through the “castle ghost”.\n\nBefore you go\nIt is about 40 to 45 km from Kaduna city. Check the latest security advice for the area before you travel.\n\nSources\n• Kajuru Castle, Wikipedia\n• Pulse: All you need to know about planning a day trip to Kajuru Castle\n• Legit: Kajuru Castle, Kaduna, history',
  array['Castle', 'Views', 'Stay', 'Kaduna']::text[], array['/images/places/kad-kajuru-castle.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ekt-arinta: Prosper (CC BY-SA 4.0), Wikimedia Commons: Arinta Waterfall.jpg
-- photo ekt-arinta-2: Okimi Raphael (CC BY-SA 4.0), Wikimedia Commons: Arinta Waterfall, Ipole-Ilero Ekiti.jpg
-- photo ekt-arinta-4: Jesu-loba (CC BY-SA 4.0), Wikimedia Commons: Arinta Waterfall, Ipole Iloro5.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ekt-arinta', 'Arinta Waterfall', 'attraction', 'Waterfall', 'Ipole-Iloro', 'Ekiti', null, null, null, null,
  E'A waterfall that tumbles down rocky hills into pools in the forest at Ipole-Iloro, a few kilometres from Ikogosi Warm Springs, protected as a Ramsar wetland.\n\nWhy you should visit\n• Water cascading down the rocks, about four or five storeys high\n• Cool pools and forest, a few minutes’ walk from the gate\n• Easy to pair with Ikogosi Warm Springs the same day\n\nThe story\nThe falls are also Ipole-Iloro’s water supply, and the town’s king, the Olupole, says the water helps with skin troubles. Ekiti State hosted its 2026 World Tourism Day celebration here and calls Arinta its tourism laboratory.\n\nSources\n• Ramsar: Arinta Waterfall\n• The Sun: Miracles of Arinta Waterfall\n• ICIR: Ekiti monarch appeals for development of Arinta Waterfalls',
  array['Waterfall', 'Forest', 'Nature', 'Ekiti']::text[], array['/images/places/ekt-arinta.jpg', '/images/places/ekt-arinta-2.jpg', '/images/places/ekt-arinta-3.jpg', '/images/places/ekt-arinta-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('keb-kanta-museum', 'Kanta Museum, Argungu', 'culture', 'Museum', 'Argungu', 'Kebbi', null, null, null, null,
  E'The old palace of the emirs of Argungu, built in 1831 and opened as a museum in 1958, named after Muhammad Kanta, who founded the Kebbi Kingdom in the early 16th century.\n\nWhy you should visit\n• A 19th-century Hausa palace of mud, beside the main market\n• Galleries on the Kanta dynasty, Hausa culture and the Argungu festival\n• The royal tombs of the emirs, inside the old palace\n\nThe story\nThe palace, also called Gidan Nabame, was built by Yakubu Nabame and served as the emir’s home until 1942, when a new palace was built. Every emir since Kanta has been buried within its walls. Sources give 1515 or about 1523 for Kanta’s rise.\n\nSources\n• Kanta Museum, Wikipedia\n• National Commission for Museums and Monuments: National Museum Kanta, Argungu\n• Daily Trust: Gidan Nabame, where Argungu emirs must be buried',
  array['Museum', 'Palace', 'History', 'Kebbi']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ana-agulu-lake: Okechukwu4u (CC BY-SA 4.0), Wikimedia Commons: Agulu Lake.jpg
-- photo ana-agulu-lake-2: Okechukwu4u (CC BY-SA 4.0), Wikimedia Commons: Agulu Lake 1.jpg
-- photo ana-agulu-lake-3: Okechukwu4u (CC BY-SA 4.0), Wikimedia Commons: Agulu Lake 6.jpg
-- photo ana-agulu-lake-4: Okechukwu4u (CC BY-SA 4.0), Wikimedia Commons: Agulu Lake 3.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ana-agulu-lake', 'Agulu Lake', 'park', 'Sacred lake', 'Agulu', 'Anambra', null, null, null, null,
  E'A wide lake in Agulu, Anambra, home to hundreds of crocodiles and turtles that the town holds sacred: no one may harm them, and fishing is not allowed.\n\nWhy you should visit\n• Crocodiles basking on the banks around midday\n• A calm, green lake that belongs, by tradition, to the water deity Ndemili\n• Legends that go back to the Civil War\n\nThe story\nEstimates of the crocodile and turtle population range from about 300 to 400. Local tradition says only the chief priest can call the crocodiles out, and one legend tells that they took the form of women to lure soldiers into the lake during the war. The state has planned boat rides and a leisure park around it.\n\nSources\n• The Guardian (Nigeria): Agulu Lake, an emerging paradise\n• Anambra State Government: Agulu Lake\n• Pulse: Things to note when visiting Agulu Lake',
  array['Lake', 'Crocodiles', 'Sacred site', 'Anambra']::text[], array['/images/places/ana-agulu-lake.jpg', '/images/places/ana-agulu-lake-2.jpg', '/images/places/ana-agulu-lake-3.jpg', '/images/places/ana-agulu-lake-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo akw-ikot-ekpene: Utibe Noah Silas (CC BY-SA 4.0), Wikimedia Commons: Cross section of shops at the Raffia City Ikot Ekpene.jpg
-- photo akw-ikot-ekpene-2: Utibe Noah Silas (CC BY-SA 4.0), Wikimedia Commons: Royal Beads from Raffia City Ikot Ekpene.jpg
-- photo akw-ikot-ekpene-3: Utibe Noah Silas (CC BY-SA 4.0), Wikimedia Commons: Raffia Hats.jpg
-- photo akw-ikot-ekpene-4: Utibe Noah Silas (CC BY-SA 4.0), Wikimedia Commons: Raffia Art.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('akw-ikot-ekpene', 'Ikot Ekpene, the Raffia City', 'shopping', 'Crafts market', 'Ikot Ekpene', 'Akwa Ibom', null, null, null, null,
  E'The town known across Nigeria as the Raffia City, where craftspeople weave raffia palm into hats, bags, mats, chairs and art, sold from rows of shops.\n\nWhy you should visit\n• Raffia hats, baskets, furniture and art made by hand\n• Beads and crafts to take home, straight from the makers\n• Masks and carvings from nearby Nto Edet\n\nSources\n• Ikot Ekpene, Wikipedia\n• The Guardian (Nigeria): Akwa Ibom to build an international raffia mall for Ikot Ekpene crafts\n• Nigeria Galleria: History of Ikot Ekpene',
  array['Crafts', 'Raffia', 'Shopping', 'Akwa Ibom']::text[], array['/images/places/akw-ikot-ekpene.jpg', '/images/places/akw-ikot-ekpene-2.jpg', '/images/places/akw-ikot-ekpene-3.jpg', '/images/places/akw-ikot-ekpene-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo enu-nike-lake: Aduragbemio Oladapo (CC BY-SA 4.0), Wikimedia Commons: Nike Lake, Enugu State.jpg
-- photo enu-nike-lake-2: Cyril Okeke (CC BY-SA 4.0), Wikimedia Commons: Nike Lake Nike Enugu State.jpg
-- photo enu-nike-lake-3: Cyril Okeke (CC BY-SA 4.0), Wikimedia Commons: Nike Lake Nike Lake Resort Enugu.jpg
-- photo enu-nike-lake-4: Cyril Okeke (CC BY-SA 4.0), Wikimedia Commons: Nike Lake Enugu Nike 01.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('enu-nike-lake', 'Nike Lake Resort', 'hotel', 'Lakeside resort', 'Nike, Enugu', 'Enugu', null, null, null, null,
  E'A large resort on the shore of Nike Lake, minutes from Enugu’s airport and city centre, once one of the best-known hotels in Nigeria and now being renovated.\n\nWhy you should visit\n• Lakeside lawns and walks on Nike Lake\n• Rooms, suites and villas in green grounds\n• A landmark of Enugu’s history\n\nThe story\nAccounts of its founding differ, from the late 1970s to 1988. In January 2025 Enugu State and Landmark Africa agreed a 35-year joint venture, with ₦10 billion for the first phase of renovation, which began in July 2025.\n\nSources\n• ThisDay: Extensive remake brings back Nike Lake Resort’s groove\n• Nairametrics: Landmark Africa takes over management of Nike Lake Resort\n• Things Nigeria: Enugu’s Nike Resort, comfort by a lake',
  array['Resort', 'Lake', 'Stay', 'Enugu']::text[], array['/images/places/enu-nike-lake.jpg', '/images/places/enu-nike-lake-2.jpg', '/images/places/enu-nike-lake-3.jpg', '/images/places/enu-nike-lake-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

notify pgrst, 'reload schema';
