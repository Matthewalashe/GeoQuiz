-- 27 November 2026. Safe to re-run. Nature and heritage across more states: Yankari and Wikki Warm Spring, Ikogosi,
-- Idanre Hills, Ogbunike Caves, Awhum, Arochukwu, Gurara, Owu and Assop falls, the Afi Mountain Drill Ranch and Argungu,
-- each with why to visit and sources.

-- ── New places ──
-- photo bau-yankari: Kambai Akau (CC BY-SA 4.0), Wikimedia Commons: Wikki Warm Spring Spring in Yankari Game Reserve 01.jpg
-- photo bau-yankari-2: Kambai Akau (CC BY-SA 4.0), Wikimedia Commons: Wikki Warm Spring Spring in Yankari Game Reserve 03.jpg
-- photo bau-yankari-3: Muhammad Taraba (CC BY-SA 4.0), Wikimedia Commons: Wikki Warm Spring, Yankari Game Reserve, Bauchi, Nigeria.jpg
-- photo bau-yankari-4: Kambai Akau (CC BY-SA 4.0), Wikimedia Commons: Wikki Warm Spring in Yankari Game Reserve 01.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('bau-yankari', 'Yankari Game Reserve and Wikki Warm Spring', 'park', 'Game reserve', 'Yankari', 'Bauchi', null, null, null, null,
  E'Nigeria’s best-known wildlife reserve, home to the country’s largest surviving herd of African elephants, and to Wikki Warm Spring, a clear blue pool that stays at about 31°C all year.\n\nWhy you should visit\n• Swim in Wikki Warm Spring’s crystal-clear water, day or night\n• Elephants, antelope, baboons and hundreds of kinds of bird\n• Chalets right above the spring, so you can stay in the reserve\n\nWhat’s here\n• Wikki Warm Spring, the largest of the reserve’s four warm springs\n• Game drives from the Wikki tourist camp\n• Chalets and a restaurant at the camp\n\nPrices\n• Wikki Warm Spring: a small entry fee, with reserve and drive fees on top\n\nBefore you go\nThe camp is about 42 km inside the main gate. Elephants are easiest to see in the dry season, when they come to the water.\n\nSources\n• Bauchi State, Wikipedia\n• Nigeria Galleria: Wikki Warm Springs\n• Google Arts & Culture: Wikki Warm Spring, Dayo Adedayo',
  array['Wildlife', 'Elephants', 'Warm spring', 'Bauchi']::text[], array['/images/places/bau-yankari.jpg', '/images/places/bau-yankari-2.jpg', '/images/places/bau-yankari-3.jpg', '/images/places/bau-yankari-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ekt-ikogosi: Hadassah Photostorie group (CC BY-SA 4.0), Wikimedia Commons: Ikogosi warm spring 05.jpg
-- photo ekt-ikogosi-2: Hadassah Photostorie group (CC BY-SA 4.0), Wikimedia Commons: Ikogosi-Ekiti warm spring 06.jpg
-- photo ekt-ikogosi-3: Hadassah Photostorie group (CC BY-SA 4.0), Wikimedia Commons: Ikogosi-Ekiti warm spring 05.jpg
-- photo ekt-ikogosi-4: Hadassah Photostorie group (CC BY-SA 4.0), Wikimedia Commons: Ikogosi-Ekiti warm spring 04.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ekt-ikogosi', 'Ikogosi Warm Springs', 'park', 'Warm and cold springs', 'Ikogosi', 'Ekiti', null, null, null, null,
  E'A wooded valley in Ekiti where a warm spring and a cold spring flow side by side and meet in one pool, each keeping its own temperature.\n\nWhy you should visit\n• Put one hand in the warm stream and the other in the cold\n• Waterfalls and pools in a green, shaded valley\n• A resort with places to stay, eat and swim\n\nThe story\nThe warm water rises at about 70°C and cools to about 37°C where it meets the cold spring. A Baptist mission camp has stood here since the 1950s, and the springs are now the centre of a resort.\n\nSources\n• Ikogosi Warm Springs, Wikipedia\n• Ekiti State Government: Ikogosi Spring, Ekiti’s untapped gold',
  array['Warm spring', 'Nature', 'Resort', 'Ekiti']::text[], array['/images/places/ekt-ikogosi.jpg', '/images/places/ekt-ikogosi-2.jpg', '/images/places/ekt-ikogosi-3.jpg', '/images/places/ekt-ikogosi-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ond-idanre: Sasu photography (CC0), Wikimedia Commons: IDANRE HILLS LANDSCAPE dzvsnmsbhzkdb.jpg
-- photo ond-idanre-2: Sasu photography (CC0), Wikimedia Commons: IDANRE HILLS AKURE opihj.jpg
-- photo ond-idanre-3: Don250 (CC BY-SA 4.0), Wikimedia Commons: Idanre hills 3.jpg
-- photo ond-idanre-4: Victor Akinfala (CC BY-SA 4.0), Wikimedia Commons: Idanre Hills (Oke Idanre).jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ond-idanre', 'Idanre Hills', 'attraction', 'Hills and old town', 'Idanre', 'Ondo', null, null, null, null,
  E'Great granite hills rising almost 3,000 feet above sea level, with the old hilltop town of Idanre, Oke Idanre, at the top of about 640 steps. The site has been put forward for UNESCO World Heritage.\n\nWhy you should visit\n• Climb about 640 steps, with five resting posts, to the old town on the hill\n• Huge views over domes of granite and the valley below\n• The old palace, shrines and stories of the Idanre people up top\n\nBefore you go\nStart early, before the heat, and bring water. Monkeys are often seen near the hills.\n\nSources\n• ResearchGate: Impacts of tourism on host communities of a proposed World Heritage Site, Idanre Hills\n• allAfrica: Nigeria’s top 10 heritage sites',
  array['Hiking', 'Views', 'Heritage', 'Ondo']::text[], array['/images/places/ond-idanre.jpg', '/images/places/ond-idanre-2.jpg', '/images/places/ond-idanre-3.jpg', '/images/places/ond-idanre-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ana-ogbunike: Daniel Nwana (CC BY-SA 4.0), Wikimedia Commons: Ogbunike cave, Ogbunike (cropped).jpg
-- photo ana-ogbunike-2: Dotun55 (CC BY-SA 4.0), Wikimedia Commons: Ogbunike Cave.jpg
-- photo ana-ogbunike-3: Edimehsam (CC BY-SA 4.0), Wikimedia Commons: Pics from Ogbunike Cave in Anambra state Nigeria 01.jpg
-- photo ana-ogbunike-4: Eroxzy (CC BY-SA 4.0), Wikimedia Commons: Ogbunike Landscape.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ana-ogbunike', 'Ogbunike Caves', 'attraction', 'Caves', 'Ogbunike', 'Anambra', null, null, null, null,
  E'A network of sandstone caves and tunnels in a valley behind the Ogba hills, home to colonies of bats and sacred to the people of Ogbunike.\n\nWhy you should visit\n• Walk down a long stairway into a valley of caves and tunnels\n• Chambers, streams and bat colonies deep in the rock\n• A sacred place with its own yearly festival\n\nBefore you go\nBy tradition you take off your shoes before entering. Wear clothes you don’t mind getting wet.\n\nSources\n• Ogbunike Caves, Wikipedia\n• Vanguard: Six tourist destinations to visit in eastern Nigeria',
  array['Caves', 'Nature', 'Sacred site', 'Anambra']::text[], array['/images/places/ana-ogbunike.jpg', '/images/places/ana-ogbunike-2.jpg', '/images/places/ana-ogbunike-3.jpg', '/images/places/ana-ogbunike-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo enu-awhum: Realrayza (CC BY-SA 4.0), Wikimedia Commons: Statue of Mary at the Cave on the path to Awhum waterfall.jpg
-- photo enu-awhum-2: Favouridowu (CC BY-SA 4.0), Wikimedia Commons: Awhum monastery cave and waterfall, Enugu, Nigeria 15.jpg
-- photo enu-awhum-3: Realrayza (CC BY-SA 4.0), Wikimedia Commons: Statues inside the cave on the path to Awhum waterfall.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('enu-awhum', 'Awhum Waterfall and Cave', 'attraction', 'Waterfall', 'Udi', 'Enugu', null, null, null, null,
  E'A 30-metre waterfall and cave near the Awhum Monastery in Udi, owned by Awhum village and kept by the monastery, a place of prayer and pilgrimage as well as nature.\n\nWhy you should visit\n• A 30-metre fall and a cave carved by water\n• Statues and quiet prayer spaces inside the cave\n• Water many believe has healing power\n\nPrices\n• Visitors from outside the village pay a small entry charge\n\nSources\n• Awhum Waterfall, Wikipedia\n• Vanguard: Six tourist destinations to visit in eastern Nigeria',
  array['Waterfall', 'Pilgrimage', 'Nature', 'Enugu']::text[], array['/images/places/enu-awhum.jpg', '/images/places/enu-awhum-2.jpg', '/images/places/enu-awhum-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('abi-arochukwu', 'Arochukwu Long Juju (Ibini Ukpabi)', 'heritage', 'Shrine and history', 'Arochukwu', 'Abia', null, null, null, null,
  E'The shrine of Ibini Ukpabi, the famed oracle of the Aro people, once feared across south-eastern Nigeria and now a heritage site.\n\nWhy you should visit\n• Walk the sacred tunnel to the oracle’s shrine\n• Cross the “stream of life” and see the whipping post\n• One of the most powerful stories in the history of the south-east\n\nThe story\nPeople came from far away to have murder, witchcraft and family disputes judged by the oracle. Its priests are said to have used some verdicts to send people into the slave trade. British forces destroyed its stronghold in the Anglo-Aro War of 1901 to 1902.\n\nSources\n• Ibini Ukpabi, Wikipedia\n• Rex Clarke Adventures: Top sacred forests and spiritual tourism sites in Nigeria',
  array['Heritage', 'Oracle', 'History', 'Abia']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ngr-gurara: Tytypicasso (CC BY-SA 4.0), Wikimedia Commons: The Gurara Falls, Niger State, Nigeria.jpg
-- photo ngr-gurara-2: Ayobami Macaulay (CC BY-SA 4.0), Wikimedia Commons: 3- The Gurara Falls By Ayobami Macaulay.jpg
-- photo ngr-gurara-3: Ahmeddizzy (CC BY-SA 4.0), Wikimedia Commons: Gurara Falls 2.jpg
-- photo ngr-gurara-4: Amoghale (CC BY-SA 4.0), Wikimedia Commons: Gurara Falls Niger State.jpg
-- photo ngr-gurara-5: Deeolak (CC BY-SA 4.0), Wikimedia Commons: Gurara falls.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ngr-gurara', 'Gurara Falls', 'attraction', 'Waterfall', 'Gurara', 'Niger', null, null, null, null,
  E'A wide waterfall about 30 metres high on the Gurara River, beside the Suleja to Minna road, an easy trip from Abuja.\n\nWhy you should visit\n• Water pouring over a wide shelf of rock, about 200 metres across\n• Pools and rocks to explore in the dry season\n• An easy day trip from Abuja\n\nBefore you go\nThe falls are at their fullest in the rainy season; in the dry season you can walk more of the rocks.\n\nSources\n• Gurara Waterfalls, Wikipedia\n• Naija Biography: List of waterfalls in Nigeria',
  array['Waterfall', 'Day trip', 'Nature', 'Niger State']::text[], array['/images/places/ngr-gurara.jpg', '/images/places/ngr-gurara-2.jpg', '/images/places/ngr-gurara-3.jpg', '/images/places/ngr-gurara-4.jpg', '/images/places/ngr-gurara-5.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo kwr-owu: Faexy (CC BY-SA 4.0), Wikimedia Commons: Owu Waterfalls 2024.jpg
-- photo kwr-owu-2: AYOOLA,B.F (CC BY-SA 4.0), Wikimedia Commons: Owu Waterfall. Owa-kajola, Kwara State.jpg
-- photo kwr-owu-3: Yetunde Ojatula (CC BY-SA 4.0), Wikimedia Commons: Yetty's Adventures Owu Waterfalls Kwara State 2.jpg
-- photo kwr-owu-4: Solasly (CC BY-SA 4.0), Wikimedia Commons: At the foot of Owu Waterfalls in Kwara State.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kwr-owu', 'Owu Falls', 'attraction', 'Waterfall', 'Owa-Kajola', 'Kwara', null, null, null, null,
  E'A tall, thin waterfall in the forest near Owa-Kajola, said to be the highest in West Africa (sources give 100 to 120 metres).\n\nWhy you should visit\n• A ribbon of water dropping into a cool pool deep in the forest\n• A forest walk to get there\n• One of the tallest waterfalls in West Africa\n\nBefore you go\nThe track can be rough after rain; go with a local guide from Owa-Kajola.\n\nSources\n• Owu Waterfalls, Wikipedia\n• TripXL: Nigeria waterfalls',
  array['Waterfall', 'Hiking', 'Nature', 'Kwara']::text[], array['/images/places/kwr-owu.jpg', '/images/places/kwr-owu-2.jpg', '/images/places/kwr-owu-3.jpg', '/images/places/kwr-owu-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo plt-assop: Hammed Rildwan (CC BY-SA 4.0), Wikimedia Commons: ASSOP waterfall 01.jpg
-- photo plt-assop-2: Hammed Rildwan (CC BY-SA 4.0), Wikimedia Commons: ASSOP waterfall 02.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('plt-assop', 'Assop Falls', 'attraction', 'Waterfall', 'Jos-Kagoro road', 'Plateau', null, null, null, null,
  E'A waterfall on the edge of the Jos Plateau, about 70 km from Jos on the road to Kagoro, and one of the easiest in Nigeria to reach.\n\nWhy you should visit\n• A waterfall right off the road, no long hike needed\n• Rocks and pools for photos and a picnic\n\nSources\n• Naija Biography: List of waterfalls in Nigeria\n• TripXL: Nigeria waterfalls',
  array['Waterfall', 'Day trip', 'Nature', 'Plateau']::text[], array['/images/places/plt-assop.jpg', '/images/places/plt-assop-2.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('crs-afi', 'Afi Mountain Drill Ranch', 'park', 'Wildlife sanctuary', 'Afi Mountain', 'Cross River', null, null, null, null,
  E'A wildlife sanctuary on Afi Mountain where the Drill Ranch cares for drill monkeys and chimpanzees, in forest set aside in 2000 to protect the Cross River gorilla, chimpanzees and drills.\n\nWhy you should visit\n• Drills and chimpanzees cared for in their own forest\n• Mountain rainforest walks from the ranch camp\n• What’s left of a canopy walkway once said to be Africa’s longest\n\nBefore you go\nThe canopy walkway was badly damaged by a landslide in 2012, so ask which parts are open. The ranch suggests flying to Enugu and driving via Abakaliki to Ikom.\n\nSources\n• Pandrillus: Drill Ranch Afi Mountain, visitor information\n• Afi Mountain Wildlife Sanctuary, Wikipedia',
  array['Wildlife', 'Primates', 'Ranch', 'Cross River']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo keb-argungu: Yemi festus (CC BY 4.0), Wikimedia Commons: Argungu fishing and cultural festival 26.jpg
-- photo keb-argungu-2: Yemi festus (CC BY 4.0), Wikimedia Commons: Argungu fishing and cultural festival 96.jpg
-- photo keb-argungu-3: Yemi festus (CC BY 4.0), Wikimedia Commons: Argungu fishing and cultural festival 101.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('keb-argungu', 'Argungu Fishing Festival', 'culture', 'Festival town', 'Argungu', 'Kebbi', null, null, null, null,
  E'The town of Argungu and its famous four-day fishing festival in February, when thousands of fishermen jump into the river at once to land the biggest fish.\n\nWhy you should visit\n• Thousands of fishermen with nets and gourds racing into the river\n• Camel and horse parades, durbars and music\n• A festival that came back in 2026 after six years\n\nThe story\nAt the 2026 festival, held from 11 to 14 February after a six-year break, the winner landed a fish of 59 kilograms.\n\nBefore you go\nThe dates are set by Kebbi State each year. Next festival date: To be announced. Check back here soon.\n\nSources\n• Argungu Fishing Festival, Wikipedia\n• Channels TV: Nets, gourds and triumph at Argungu fishing festival (2026)\n• ThisDay: Kebbi intensifies preparation for 2026 Argungu fishing festival',
  array['Festival', 'Fishing', 'Culture', 'Kebbi']::text[], array['/images/places/keb-argungu.jpg', '/images/places/keb-argungu-2.jpg', '/images/places/keb-argungu-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

notify pgrst, 'reload schema';
