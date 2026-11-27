-- 27 November 2026. Safe to re-run. Heritage and crafts wave: 15 places across Osun, Edo, Kano, Niger, Kwara,
-- Anambra, Plateau and Adamawa (Ife, Benin, Igbo-Ukwu, Jos, Esie, Sukur, Bida glass beads, Ede weavers, Kano walls),
-- each with its story and sources, and photos from Wikimedia Commons (credits beside each place).
-- Run after update-2026-11-27-getaways-places.sql.

-- ── New places ──
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ngr-bida-glass', 'Bida Glass Bead Makers', 'culture', 'Glass bead makers', 'Bida', 'Niger', null, null, null, null,
  E'The Masaga, Bida’s guild of glassworkers, who melt glass over open furnaces and draw it into beads and bangles by hand.\n\nThe story\nThe Masaga are thought to have brought glassmaking to Bida from Egypt in the 18th century, and they still work as a guild with a master and teams. They once used bikini, a black, shiny glass of their own making; today most of their glass comes from recycled bottles, melted with sand, quartz and natron.\n\nWhat’s here\n• Glassworkers at their furnaces\n• Beads, bangles and strings to buy from the makers\n\nBefore you go\nAsk in Bida for the Masaga quarter, and greet the guild before taking photos.\n\nSources\n• African Archaeological Review: The making of bikini glass in Bida, Nigeria (2022)\n• Endangered Material Knowledge Programme: Glass bead making in Ile-Ife and Bida\n• Cantorbury Tales: The venerable beads of Bida (2021)',
  array['Beads', 'Glass', 'Crafts', 'Made in Nigeria', 'Niger State']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-ede-weavers', 'Ede Aso-oke Weavers', 'culture', 'Weaving town', 'Ede', 'Osun', null, null, null, null,
  E'Ede, one of the oldest aso-oke weaving towns in Yorubaland alongside Iseyin, where weavers still make the cloth by hand on narrow looms.\n\nWhat’s here\n• Weavers at work in family compounds\n• Aso-oke straight from the makers, for weddings and festivals\n\nBefore you go\nAsk in town for the weavers’ compounds; orders for big occasions take time.\n\nSources\n• Aso oke, Wikipedia\n• Guzangs: Aso-Oke, the cloth we inherit',
  array['Aso-oke', 'Weaving', 'Made in Nigeria', 'Osun']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-igbo-olokun', 'Igbo Olokun Grove', 'heritage', 'Sacred grove', 'Ile-Ife', 'Osun', null, null, null, null,
  E'A sacred grove in Ile-Ife that Yoruba tradition calls the workshop of Olokun, said to have begun glass bead making in Ife.\n\nThe story\nTradition says Olokun Senaide made glass beads here for the kings of Ife. Archaeologists working in Ife have since found remains of glass making in the city, which makes the grove one of the few places where a legend and the ground agree.\n\nBefore you go\nIt is a sacred site: go with a local guide and follow their lead.\n\nSources\n• Endangered Material Knowledge Programme: Glass bead making in Ile-Ife and Bida\n• Vanguard: Bead making and ornamentation in Nigeria',
  array['Grove', 'Beads', 'Heritage', 'Ile-Ife']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osn-ooni-palace: Tunde Akangbe (CC BY-SA 4.0), Wikimedia Commons: Ooni of Ife Palace.jpg
-- photo osn-ooni-palace-2: Modede123 (CC0), Wikimedia Commons: Main entrance to the Ooni of Ife Palace, Ile-Ife.jpg
-- photo osn-ooni-palace-3: Kofoshotit (CC BY-SA 4.0), Wikimedia Commons: The Watchtower in front of the Ooni of Ife Palace in Ile-Ife Osun.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-ooni-palace', 'Palace of the Ooni of Ife', 'culture', 'Palace', 'Enuwa, Ile-Ife', 'Osun', null, null, null, null,
  E'The palace of the Ooni of Ife at Enuwa, in the city Yoruba tradition calls the cradle of the Yoruba people. The Ife Museum is next door.\n\nWhat’s here\n• The palace gates, courtyards and watchtower\n• Royal ceremonies and festivals through the year\n• The Ife Museum beside it\n\nBefore you go\nIt is a working palace: ask at the gate before going in, and dress respectfully.\n\nSources\n• Ife Ooye North America: Visiting Ile-Ife\n• Take Your Backpack: Ife city guide (2026)',
  array['Palace', 'Yoruba', 'History', 'Ile-Ife']::text[], array['/images/places/osn-ooni-palace.jpg', '/images/places/osn-ooni-palace-2.jpg', '/images/places/osn-ooni-palace-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osn-ife-museum: CloudyMyst (CC BY-SA 4.0), Wikimedia Commons: Ife bronze head.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-ife-museum', 'National Museum, Ife', 'culture', 'Museum', 'Enuwa, Ile-Ife', 'Osun', null, null, null, null,
  E'The museum beside the Ooni’s palace, home to some of the famous Ife heads in bronze and terracotta, made between the 12th and 15th centuries.\n\nThe story\nIn 1938 workmen digging foundations in the Wunmonije compound of Ife found a set of brass heads so lifelike that European scholars at first refused to believe Africans had made them. They are now counted among the great works of world art.\n\nBefore you go\nThe museum is small: allow an hour, and pair it with the palace next door.\n\nSources\n• Visaliv: Ife Museum, artistic treasures in Osun State\n• Take Your Backpack: Ife city guide (2026)\n• Africa.com: Exploring the museums of Nigeria',
  array['Museum', 'Ife bronzes', 'Art', 'Ile-Ife']::text[], array['/images/places/osn-ife-museum.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osn-opa-oranmiyan: Abby's Lens (CC BY-SA 4.0), Wikimedia Commons: Opa Oranmiyan at Ile-Ife 01.jpg
-- photo osn-opa-oranmiyan-2: Abby's Lens (CC BY-SA 4.0), Wikimedia Commons: Opa Oranmiyan at Ile-Ife 05.jpg
-- photo osn-opa-oranmiyan-3: Abby's Lens (CC BY-SA 4.0), Wikimedia Commons: Opa Oranmiyan at Ile-Ife 07.jpg
-- photo osn-opa-oranmiyan-4: Abby's Lens (CC BY-SA 4.0), Wikimedia Commons: Opa Oranmiyan at Ile-Ife 04.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-opa-oranmiyan', 'Opa Oranmiyan', 'heritage', 'Monument', 'Mopa, Ile-Ife', 'Osun', null, null, null, null,
  E'A granite obelisk about 18 feet (5.5 metres) tall, studded with iron nails, said to be the staff of Oranmiyan.\n\nThe story\nTradition makes Oranmiyan a prince of Ife and the founder of the royal lines of Oyo and Benin. The staff is said to mark where he stood, and it has been venerated in Ife for centuries.\n\nBefore you go\nIt stands in its own small compound; ask the custodians before you go in.\n\nSources\n• Kurby: Ile-Ife attractions\n• Milehacker: Famous landmarks in Ile-Ife',
  array['Monument', 'Yoruba', 'History', 'Ile-Ife']::text[], array['/images/places/osn-opa-oranmiyan.jpg', '/images/places/osn-opa-oranmiyan-2.jpg', '/images/places/osn-opa-oranmiyan-3.jpg', '/images/places/osn-opa-oranmiyan-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo osn-olumirin: Coolambrose (CC BY-SA 4.0), Wikimedia Commons: Olumirin Waterfalls Erin Ijesa 8.jpg
-- photo osn-olumirin-2: Coolambrose (CC BY-SA 4.0), Wikimedia Commons: Olumirin Waterfalls Erin Ijesa 3.jpg
-- photo osn-olumirin-3: Tunde Akangbe (CC BY-SA 4.0), Wikimedia Commons: Olumirin Waterfalls, Erin Ijesha 05.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-olumirin', 'Olumirin Waterfalls, Erin-Ijesha', 'attraction', 'Waterfall', 'Erin-Ijesha', 'Osun', null, null, null, null,
  E'A waterfall of about seven levels tumbling through forest at Erin-Ijesha, on the Ilesa to Akure road.\n\nThe story\nTradition says the falls were found by Akinla, a granddaughter of Oduduwa, as her people moved through these hills, and the town has guarded them ever since.\n\nWhat’s here\n• The lower falls and pools, for a cool dip\n• A climb to the upper levels for the brave\n\nBefore you go\nMost visitors stop at the first or second level; the rocks higher up are steep and wet, so wear shoes with grip.\n\nSources\n• Come to Nigeria: Osun State history and tourist attractions\n• Glimpse Nigeria: Tourist centres in Osun State',
  array['Waterfall', 'Hiking', 'Outdoors', 'Osun']::text[], array['/images/places/osn-olumirin.jpg', '/images/places/osn-olumirin-2.jpg', '/images/places/osn-olumirin-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo edo-benin-museum: DipoTayo (CC BY-SA 4.0), Wikimedia Commons: Nat Museum, Benin.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('edo-benin-museum', 'National Museum, Benin City', 'culture', 'Museum', 'Benin City', 'Edo', null, null, null, null,
  E'The national museum at the heart of Benin City, opened in 1973, with bronzes, ivories and regalia of the ancient Benin Kingdom.\n\nThe story\nIn 1897 a British force sacked Benin City and carried thousands of bronzes and ivories to Europe, where many still sit in museums. Some have begun to come home in recent years, and the museum tells the kingdom’s story with what remained and what has returned.\n\nBefore you go\nAllow an hour or two; the Oba’s palace and Igun Street’s bronze casters are a short ride away.\n\nSources\n• Rex Clarke Adventures: Uncovering Nigeria’s heritage through its national museums\n• Benin Bronzes, Wikipedia',
  array['Museum', 'Benin Bronzes', 'History', 'Edo']::text[], array['/images/places/edo-benin-museum.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo edo-oba-palace: Kelechukwu Ajoku (CC BY-SA 4.0), Wikimedia Commons: Royal Palace of the Oba of Benin cropped.jpg
-- photo edo-oba-palace-2: Kelechukwu Ajoku (CC BY-SA 4.0), Wikimedia Commons: Royal Palace of the Oba of Benin.jpg
-- photo edo-oba-palace-3: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Gateway entrance to Oba palace.3.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('edo-oba-palace', 'Royal Palace of the Oba of Benin', 'culture', 'Palace', 'Benin City', 'Edo', null, null, null, null,
  E'The palace of the Oba of Benin, seat of one of Africa’s oldest kingdoms, rebuilt after the British burned the old palace in 1897.\n\nThe story\nThe Oba remains the spiritual and cultural head of the Edo people, and the palace is the centre of court ceremonies, above all the Igue festival in December, when the Oba blesses his people and the land.\n\nBefore you go\nIt is a working palace: visits and photos are by permission only.\n\nSources\n• Benin Bronzes, Wikipedia\n• Africa.com: Exploring the museums of Nigeria',
  array['Palace', 'Benin Kingdom', 'History', 'Edo']::text[], array['/images/places/edo-oba-palace.jpg', '/images/places/edo-oba-palace-2.jpg', '/images/places/edo-oba-palace-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo ana-igbo-ukwu: Ochiwar (CC BY-SA 3.0), Wikimedia Commons: 9th century bronze ceremonial pot, Igbo-Ukwu, Nigeria.JPG
-- photo ana-igbo-ukwu-2: Ochiwar (CC BY-SA 3.0), Wikimedia Commons: Bronze ceremonial vessel in form of a snail shell, 9th century, Igbo-Ukwu, Nigeria.JPG
-- photo ana-igbo-ukwu-3: Ochiwar (CC BY-SA 3.0), Wikimedia Commons: Bronze pot, Igbo-Ukwu, 9th century.JPG
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ana-igbo-ukwu', 'Igbo-Ukwu', 'heritage', 'Archaeological site', 'Igbo-Ukwu', 'Anambra', null, null, null, null,
  E'The town where some of the oldest bronzes in West Africa were found: astonishingly detailed vessels and ornaments from about the 9th century.\n\nThe story\nIn 1938 a man digging a cistern in his compound struck bronze. Excavations by the archaeologist Thurstan Shaw from 1959 uncovered a burial and a store of ritual objects cast by the lost-wax method, centuries before Europeans reached the coast. Igbo-Ukwu is on Nigeria’s tentative list for UNESCO World Heritage.\n\nBefore you go\nAsk in town for the local museum and the excavation sites; many of the finds are in the national museums in Lagos and elsewhere.\n\nSources\n• Rex Clarke Adventures: Uncovering Nigeria’s heritage through its national museums\n• Igbo-Ukwu, Wikipedia',
  array['Archaeology', 'Bronze', 'History', 'Anambra']::text[], array['/images/places/ana-igbo-ukwu.jpg', '/images/places/ana-igbo-ukwu-2.jpg', '/images/places/ana-igbo-ukwu-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo plt-jos-museum: Jiří Komárek (CC BY-SA 4.0), Wikimedia Commons: Museum, Jos (02).jpg
-- photo plt-jos-museum-2: Tee2emm (CC BY-SA 4.0), Wikimedia Commons: Anaboze Buji Compound at the Jos National Museum.jpg
-- photo plt-jos-museum-3: Jiří Komárek (CC BY-SA 4.0), Wikimedia Commons: Museum, Jos (18).jpg
-- photo plt-jos-museum-4: Tee2emm (CC BY-SA 4.0), Wikimedia Commons: Old Bedford At The Jos National Museum.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('plt-jos-museum', 'National Museum, Jos', 'culture', 'Museum', 'Jos', 'Plateau', null, null, null, null,
  E'One of Nigeria’s first public museums, founded in 1952, with Nok terracottas and an open-air museum of traditional Nigerian architecture.\n\nThe story\nThe museum grew out of the tin mines of the Plateau, where miners kept turning up Nok terracotta heads, some more than 2,000 years old. Its Museum of Traditional Nigerian Architecture rebuilds landmark buildings from across the country at full size, from mud mosques to compounds.\n\nWhat’s here\n• Nok terracottas\n• Full-size traditional buildings in the grounds\n• Old vehicles and railway relics\n\nSources\n• Rex Clarke Adventures: Uncovering Nigeria’s heritage through its national museums\n• List of museums in Nigeria, Wikipedia',
  array['Museum', 'Nok', 'Architecture', 'Plateau']::text[], array['/images/places/plt-jos-museum.jpg', '/images/places/plt-jos-museum-2.jpg', '/images/places/plt-jos-museum-3.jpg', '/images/places/plt-jos-museum-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo kno-gidan-makama: Bukky658 (CC0), Wikimedia Commons: Gidan Makama Museum Building Kano.jpg
-- photo kno-gidan-makama-2: Wikimedia Northern Nigeria (CC BY-SA 4.0), Wikimedia Commons: Another side of Gidan Makama Museum Kano.jpg
-- photo kno-gidan-makama-3: Inyor4mr (CC BY-SA 4.0), Wikimedia Commons: Front View of National Museum Kano Gidan Makama Mosque.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kno-gidan-makama', 'Gidan Makama Museum', 'culture', 'Museum', 'Kano', 'Kano', null, null, null, null,
  E'A museum in an old palace building of Kano, its red mud walls carved with Hausa patterns, telling the story of Kano and its rulers.\n\nWhat’s here\n• Traditional Hausa architecture\n• Galleries on Kano’s ruling houses, crafts and trade\n\nBefore you go\nPair it with the Emir’s palace and the Kofar Mata dye pits nearby.\n\nSources\n• Gidan Makama Museum Kano, Wikipedia\n• List of museums in Nigeria, Wikipedia',
  array['Museum', 'Hausa architecture', 'History', 'Kano']::text[], array['/images/places/kno-gidan-makama.jpg', '/images/places/kno-gidan-makama-2.jpg', '/images/places/kno-gidan-makama-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo kno-city-walls: Anasskoko (CC BY-SA 4.0), Wikimedia Commons: Ancient Walls of Kano Emirate 02.jpg
-- photo kno-city-walls-2: Anasskoko (CC BY-SA 4.0), Wikimedia Commons: Ancient Walls of Kano Emirate 05.jpg
-- photo kno-city-walls-3: The_AyeniPaul (CC BY-SA 4.0), Wikimedia Commons: Ancient wall of Kano.jpg
-- photo kno-city-walls-4: Suleiman Umar, Aminu Abdullahi, Abubakar Yusuf, www.kanostre (CC BY-SA 4.0), Wikimedia Commons: Ganuwa or Badala - Kano City Wall - Outside Sabuwar Kofa.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kno-city-walls', 'Ancient Kano City Walls', 'heritage', 'Ancient walls', 'Kano', 'Kano', null, null, null, null,
  E'The earthen walls and gates that once ringed old Kano, one of the great trading cities of the Sahel. They are on Nigeria’s tentative list for UNESCO World Heritage (2007).\n\nThe story\nTradition dates the first walls to the 11th and 12th centuries, and later rulers extended them as Kano grew rich on the trans-Saharan trade. Stretches of the walls and several of the old gates, among them Kofar Mata, still stand.\n\nBefore you go\nThe walls run through busy neighbourhoods; a local guide can show you the best-preserved stretches.\n\nSources\n• Rex Clarke Adventures: The role of cultural preservation in protecting Nigeria’s historic sites\n• Ancient Kano City Walls, Wikipedia',
  array['Ancient walls', 'UNESCO tentative list', 'History', 'Kano']::text[], array['/images/places/kno-city-walls.jpg', '/images/places/kno-city-walls-2.jpg', '/images/places/kno-city-walls-3.jpg', '/images/places/kno-city-walls-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo kwr-esie: CloudyMyst (CC BY-SA 4.0), Wikimedia Commons: Esie Soap stone.jpg
-- photo kwr-esie-2: Abdurrazaq A.F.O (CC BY-SA 4.0), Wikimedia Commons: Esie soapstone image of Queens sitting beside the King.jpg
-- photo kwr-esie-3: Abdurrazaq A.F.O (CC BY-SA 4.0), Wikimedia Commons: Peregun tree in Esie Museum.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kwr-esie', 'Esie Museum', 'culture', 'Museum', 'Esie', 'Kwara', null, null, null, null,
  E'Nigeria’s first museum, opened in 1945 to keep the soapstone figures of Esie: more than a thousand carved stone people whose makers no one knows.\n\nThe story\nThe people of Esie found the figures in the bush and have kept them as sacred ever since. Who carved them, and when, is still a mystery, and they remain one of the largest collections of stone sculpture in Africa.\n\nBefore you go\nAllow an hour; the grounds are shaded and quiet.\n\nSources\n• Rex Clarke Adventures: Uncovering Nigeria’s heritage through its national museums\n• Esie Museum, Wikipedia',
  array['Museum', 'Soapstone', 'Mystery', 'Kwara']::text[], array['/images/places/kwr-esie.jpg', '/images/places/kwr-esie-2.jpg', '/images/places/kwr-esie-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo adm-sukur: DipoTayo (CC BY-SA 4.0), Wikimedia Commons: Sukur Cultural Landscape (3).jpg
-- photo adm-sukur-2: DipoTayo (CC BY-SA 4.0), Wikimedia Commons: Sukur Cultural Landscape (2).jpg
-- photo adm-sukur-3: DipoTayo (CC BY-SA 4.0), Wikimedia Commons: Sukur Cultural Landscape (4).jpg
-- photo adm-sukur-4: Elcious (CC BY-SA 4.0), Wikimedia Commons: Sukur cultural landscape,Adamawa.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('adm-sukur', 'Sukur Cultural Landscape', 'heritage', 'UNESCO World Heritage Site', 'Madagali', 'Adamawa', null, null, null, null,
  E'A hilltop kingdom in the Mandara Mountains near the Cameroon border, with the Hidi’s palace, terraced fields, stone-paved paths and the remains of an old iron-smelting industry. In 1999 it became the first cultural landscape in Africa on the UNESCO World Heritage List.\n\nThe story\nFor centuries Sukur was a centre of iron working, trading iron across the region, and its people shaped the whole hillside into terraces, walls and sacred places around the Hidi, their ruler.\n\nBefore you go\nThe border area has had security problems: travel only with local guidance and current advice.\n\nSources\n• List of World Heritage Sites in Nigeria, Wikipedia\n• Sukur Cultural Landscape, Wikipedia',
  array['UNESCO', 'Iron working', 'Mountains', 'Adamawa']::text[], array['/images/places/adm-sukur.jpg', '/images/places/adm-sukur-2.jpg', '/images/places/adm-sukur-3.jpg', '/images/places/adm-sukur-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

notify pgrst, 'reload schema';
