-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-27: Wanda goes beyond Lagos. Run this one file in Supabase. Safe to re-run.
--   1. Every place gets a state (Lagos unless set), so Explore can show one state at a time.
--   2. Adds Tafawa Balewa Square, which was missing from Explore.
--   3. Adds places across Abuja (FCT), Ogun, Oyo and Taraba: famous sights and hidden gems,
--      researched from Wikivoyage, Wikipedia, OpenStreetMap, state and press sources.
-- Photos are from Wikimedia Commons (credits beside each place) unless noted. Places without
-- a good photo of the real place have none yet; places without a precise pin have no map pin.
-- ═══════════════════════════════════════════════════════════════

alter table public.cms_listings add column if not exists state text not null default 'Lagos';
create index if not exists cms_listings_state_idx on public.cms_listings (state);
update public.cms_listings set state = 'Ogun' where state = 'Lagos' and area ilike '%abeokuta%';


-- ── Lagos ──
-- photo: Isaacayodele32 (CC BY-SA 4.0), Wikimedia Commons: Tafawa Balewa Square Onikan Lagos - 2024.jpg; second photo: Visit Lagos City, 2026
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('lag-tbs', 'Tafawa Balewa Square (TBS)', 'attraction', 'Historic square', 'Onikan', 'Lagos', 6.44790, 3.40050,
  E'The 14-acre ceremonial ground on Lagos Island where Nigeria’s independence was declared on 1 October 1960. Once the Lagos Race Course, it is now the city’s stage for parades, festivals and big concerts.\n\nThe story\nIn 1859 Oba Dosunmu granted this land to the British, who made it the Lagos Race Course. For a hundred years colonial Lagos raced horses here, held Empire Day parades and watched governors arrive in state.\nAt midnight on 30 September 1960 a huge crowd filled the course to watch the Union Jack come down and the green-white-green go up: Nigeria was independent. The race course was later rebuilt as a ceremonial square, opened in 1972 and named after Abubakar Tafawa Balewa, Nigeria’s first Prime Minister, who was killed in the 1966 coup.\nThe horses never left. Stone horses still guard the gates in memory of the race course, and the Remembrance Arcade honours Nigerians who died in the two World Wars and the Civil War.\n\nWhat’s here\n• The grandstands, with the horse statues and eagles at its gates\n• The Independence Obelisk, restored in 2025\n• The Remembrance Arcade, honouring Nigeria’s fallen soldiers\n• The Eyo festival, the Greater Lagos countdown and other big events\n• The TBS bus terminal next door\n\nBefore you go\nIt opens for events rather than daily visits, so see what’s on before you go.\n\nSources\n• Tafawa Balewa Square Management Board: About TBSMB (tbsmb.gov.ng)\n• Historical Nigeria: Equestrian sport and public life in colonial Lagos, the history of the Lagos Race Course\n• Discover Lagos: The iconic Tafawa Balewa Square was built on Lagos Race Course\n• Remembrance Arcade (Lagos), Wikipedia',
  array['Independence', 'History', 'Festivals', 'Lagos Island']::text[], array['/images/places/lag-tbs.jpg', '/images/places/lag-tbs-2.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

-- ── Abuja (FCT) ──
-- photo: Mark Fischer (CC BY-SA 2.0), Wikimedia Commons: Aso Rock as seen from the IBB golf course in Abuja, Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-aso-rock', 'Aso Rock', 'attraction', 'Landmark rock', 'Asokoro', 'FCT', 9.08333, 7.53611,
  E'A 400-metre granite rock on the eastern edge of Abuja and the city’s best-known landmark. The Presidential Villa, the National Assembly and the Supreme Court sit at its foot, which is why "Aso Rock" is also shorthand for the presidency.\n\nThe story\nLong before there was a capital, the Gbagyi (Gwari) and their neighbours lived at the foot of this rock, and tradition says it kept them safe: while they stayed beneath it, no enemy took them. “Aso” is usually said to mean victory, which is why the district at its foot is Asokoro, often translated as “people of victory” (another account credits the name to Ebira settlers).\nIn 1976 Nigeria decided to build a new capital near the centre of the country, and the planners set its most important buildings against the rock. Abuja officially replaced Lagos as the capital on 12 December 1991, and “Aso Rock” became the name of the seat of power itself.\n\nWhat’s here\n• Views of the rock from Millennium Park, the Three Arms Zone and the IBB golf course\n• Warm light on the rock face at sunset, best in the dry season\n\nBefore you go\nThe rock is inside a security zone, so it is seen, not climbed. Don’t photograph the Villa gates or soldiers.\n\nSources\n• Asokoro, Wikipedia\n• Edugist: 10 facts about Aso Rock, Nigeria’s seat of political power\n• Explore Abuja: All you should know about Nigeria’s capital city',
  array['Landmark', 'Views', 'Abuja']::text[], array['/images/places/abj-aso-rock.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Elenagiussani (talk) (Public domain), Wikimedia Commons: Millennium Park Abuja2.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-millennium-park', 'Millennium Park', 'park', 'Park', 'Maitama', 'FCT', 9.07050, 7.49890,
  E'Abuja’s largest public park, designed by the Italian architect Manfredi Nicoletti and opened by Queen Elizabeth II in December 2003. A stream runs through the middle, with gardens on each side laid out to suggest Nigeria’s different landscapes.\n\nWhat’s here\n• Lawns and shade for picnics\n• Fountains, the stream and planted terraces\n• Views across to Aso Rock\n• A favourite spot for wedding and graduation photos\n\nBefore you go\nWeekend afternoons get busy. Bring water for a long walk.',
  array['Picnics', 'Gardens', 'Photos', 'Abuja']::text[], array['/images/places/abj-millennium-park.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: David Nkwa (Nkwafilms) (CC BY-SA 4.0), Wikimedia Commons: An aerial view of Jabi Lake Abuja Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-jabi-lake', 'Jabi Lake', 'park', 'Lake', 'Jabi', 'FCT', 9.07400, 7.42100,
  E'A large lake on the west side of the city, with a waterfront park along the shore beside Jabi Lake Mall. People come to walk, ride and get out on the water.\n\nWhat’s here\n• Boat rides on the lake\n• Horse rides along the shore\n• Fresh fish from local fishermen\n• A quiet place to sit by the water, best at sunset\n\nBefore you go\nAgree the price of a boat or horse ride before you set off.',
  array['Boat rides', 'Sunset', 'Outdoors', 'Abuja']::text[], array['/images/places/abj-jabi-lake.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Fawaz.tairou (CC BY-SA 4.0), Wikimedia Commons: Jabi lake mall.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-jabi-lake-mall', 'Jabi Lake Mall', 'shopping', 'Shopping mall', 'Jabi', 'FCT', 9.07628, 7.42548,
  E'One of Abuja’s biggest shopping malls, on the shore of Jabi Lake.\n\nWhat’s here\n• Fashion, electronics and homeware shops\n• A supermarket\n• Restaurants and cafés, some looking over the lake\n\nBefore you go\nPair it with a walk or a boat ride on Jabi Lake next door.',
  array['Mall', 'Shopping', 'Food', 'Abuja']::text[], array['/images/places/abj-jabi-lake-mall.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Mark Fischer (CC BY-SA 2.0), Wikimedia Commons: Abuja National Mosque.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-national-mosque', 'Abuja National Mosque', 'culture', 'Mosque', 'Central Business District', 'FCT', 9.06020, 7.48979,
  E'Abuja’s National Mosque, with its golden dome and four minarets, finished in 1984 in the city centre. It is one of the most photographed buildings in Abuja.\n\nWhat’s here\n• The main prayer hall under the gold dome\n• A library and conference centre in the complex\n\nBefore you go\nNon-Muslim visitors can usually go in outside prayer times. Dress modestly; women should cover their hair.',
  array['Architecture', 'Landmark', 'Abuja']::text[], array['/images/places/abj-national-mosque.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-national-christian-centre', 'National Christian Centre', 'culture', 'Church', 'Central Business District', 'FCT', 9.05164, 7.49512,
  E'The National Christian Centre, also called the National Church of Nigeria: a large interdenominational church a short walk from the National Mosque, with tall spires and stained glass.\n\nWhat’s here\n• The main sanctuary, used for national services\n• Gardens around the church\n\nBefore you go\nIt is a working church: visit outside services and dress modestly.',
  array['Architecture', 'Landmark', 'Abuja']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Ovinuchi Prince Ejiohuo (CC BY-SA 4.0), Wikimedia Commons: Unity Fountain.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-unity-fountain', 'Unity Fountain', 'attraction', 'Monument', 'Maitama', 'FCT', 9.07300, 7.49620,
  E'A fountain and monument near the Transcorp Hilton, built as a symbol of Nigerian unity, with the names of the 36 states around it. It is also where Abuja gathers for vigils, rallies and marches.\n\nWhat’s here\n• The fountain and the ring of state names\n• Open space for an evening walk\n\nBefore you go\nOn days of public events it can be crowded or closed off.',
  array['Monument', 'Landmark', 'Abuja']::text[], array['/images/places/abj-unity-fountain.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Jummy001 (CC BY-SA 4.0), Wikimedia Commons: Abuja City Gate 02.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-city-gate', 'Abuja City Gate', 'attraction', 'Monument', 'Airport Road', 'FCT', 9.03539, 7.44825,
  E'The white arch that welcomes you to Abuja on the airport road, and a favourite photo stop on the way into the city.\n\nBefore you go\nIt sits beside a fast road: park only where it is safe and keep off the carriageway.',
  array['Landmark', 'Photos', 'Abuja']::text[], array['/images/places/abj-city-gate.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Kritzolina (CC BY-SA 4.0), Wikimedia Commons: Abuja Stadium 02.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-national-stadium', 'Moshood Abiola National Stadium', 'sports', 'Stadium', 'Central Area', 'FCT', 9.03792, 7.45339,
  E'Nigeria’s national stadium, built for the 2003 All-Africa Games with about 60,000 seats. Renamed after Moshood Abiola in 2019, it hosts Super Eagles matches, concerts and big events.\n\nWhat’s here\n• The main bowl and athletics track\n• Training pitches and sports facilities around it\n\nBefore you go\nIt opens for matches and events rather than daily visits.',
  array['Football', 'Super Eagles', 'Stadium', 'Abuja']::text[], array['/images/places/abj-national-stadium.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: EsthyR (CC BY-SA 4.0), Wikimedia Commons: Wuse Market Abuja Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-wuse-market', 'Wuse Market', 'market', 'Market', 'Wuse', 'FCT', 9.06856, 7.46594,
  E'Abuja’s main market, in Wuse Zone 5, where the city shops for food and almost everything else.\n\nWhat’s here\n• Fresh produce, meat, fish and spices\n• Fabrics, clothes and shoes\n• Phones, electronics and household goods\n\nBefore you go\nGo in the morning when it is cooler, bring cash for small sellers, and haggle.',
  array['Market', 'Fabrics', 'Food', 'Abuja']::text[], array['/images/places/abj-wuse-market.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Dappasolomon001 (CC BY-SA 4.0), Wikimedia Commons: Thought Pyramid Art Centre Abuja 10.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-thought-pyramid', 'Thought Pyramid Art Centre', 'art', 'Art gallery', 'Wuse 2', 'FCT', 9.07623, 7.46047,
  E'One of Abuja’s best-known art galleries, in Wuse 2, showing contemporary Nigerian and African painting, sculpture and woodwork.\n\nWhat’s here\n• Paintings and sculpture by Nigerian artists, many for sale\n• Changing exhibitions\n\nBefore you go\nPrices for works are on request.',
  array['Art', 'Gallery', 'Abuja']::text[], array['/images/places/abj-thought-pyramid.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Turizimpressions (CC BY-SA 4.0), Wikimedia Commons: Scenic view, Usman dam - Bwari, Abuja.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-usuma-dam', 'Usuma Dam', 'park', 'Dam and reservoir', 'Bwari', 'FCT', 9.19850, 7.41040,
  E'The dam and reservoir north of the city that supply much of Abuja’s water, set among granite hills. A quiet escape for a drive, a walk or sunset photos.\n\nWhat’s here\n• Wide views over the water and the rock domes\n• Hiking on the hills around the reservoir\n\nBefore you go\nIt is a waterworks, so some areas are fenced off. Go with a group or a guide for the hills, and bring water.',
  array['Hiking', 'Views', 'Outdoors', 'Abuja']::text[], array['/images/places/abj-usuma-dam.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Ayodeji Ogunro (CC BY-SA 4.0), Wikimedia Commons: Women of Ushafa pottery village 2.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-ushafa-pottery', 'Ushafa Pottery Village', 'culture', 'Pottery village', 'Bwari', 'FCT', 9.21077, 7.39511,
  E'A Gbagyi village near Bwari known for its pottery, shaped by hand the way the women of the area have worked clay for generations. US President Bill Clinton visited in 2000.\n\nThe story\nGbagyi women in Ushafa were making pots long before Abuja grew up around them, passing the craft from mother to daughter. In 1991 a pottery centre was set up here under the Better Life for Rural Women programme to give them a shared workshop and a market.\nIn 2000 US President Bill Clinton came to see them during his visit to Nigeria, and for a while people called Ushafa “Bill Clinton Village”. Fewer visitors come now, so a trip here, and a pot bought straight from the woman who made it, goes a long way.\n\nWhat’s here\n• Potters at work, shaping and firing clay\n• Pots, vases and decorative pieces to buy\n\nBefore you go\nAsk before taking photos of people at work. Prices are agreed with the potters.\n\nSources\n• BusinessDay: Beyond craft, Ushafa holds many tourism thrills\n• allAfrica (Daily Trust): Ushafa Pottery Centre, Abuja’s abandoned tourist destination (2011)\n• Eta Magazine: From ancient traditions to fading crafts, the story of pottery in Ushafa',
  array['Pottery', 'Crafts', 'Hidden gem', 'Abuja']::text[], array['/images/places/abj-ushafa-pottery.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Turizimpressions (CC BY-SA 4.0), Wikimedia Commons: National Children's Park and Zoo Abuja, Horses.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-zoo', 'National Children’s Park and Zoo', 'park', 'Zoo and park', 'Asokoro', 'FCT', 9.08076, 7.52568,
  E'A green park and zoo at the foot of Aso Rock, with animals, lawns and space for children to play.\n\nWhat’s here\n• Animals including horses and reptiles\n• Picnic lawns under the trees\n• Views of Aso Rock\n\nBefore you go\nUpkeep varies. Bring water and snacks.',
  array['Zoo', 'Family', 'Picnics', 'Abuja']::text[], array['/images/places/abj-zoo.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Jummy001 (CC BY-SA 4.0), Wikimedia Commons: Transcorp Hilton Abuja 15.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-transcorp-hilton', 'Transcorp Hilton Abuja', 'hotel', 'Hotel', 'Maitama', 'FCT', 9.07497, 7.49488,
  E'Abuja’s best-known hotel, opened in 1987 and a meeting place for business and government, a short walk from Unity Fountain.\n\nWhat’s here\n• Rooms and suites\n• Restaurants, bars and a pool\n• Conference and event halls\n\nBefore you go\nBook early around big conferences, when rooms fill up.',
  array['Hotel', 'Pool', 'Conferences', 'Abuja']::text[], array['/images/places/abj-transcorp-hilton.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('abj-ibb-golf', 'IBB International Golf and Country Club', 'sports', 'Golf club', 'Maitama', 'FCT', 9.08290, 7.50820,
  E'An 18-hole golf course in Maitama with Aso Rock as its backdrop, one of the best-known courses in Nigeria.\n\nWhat’s here\n• The 18-hole course\n• Clubhouse, restaurant and sports facilities\n\nBefore you go\nIt is a members’ club: visitors play as guests of members or by arrangement with the club.',
  array['Golf', 'Sports', 'Abuja']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

-- ── Ogun ──
-- photo: 'Yemi King (CC BY-SA 4.0), Wikimedia Commons: New Olumo Rock, Abeokuta.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-olumo-rock', 'Olumo Rock', 'attraction', 'Rock and viewpoint', 'Abeokuta', 'Ogun', 7.16655, 3.34175,
  E'The granite rock at the heart of Abeokuta, where the Egba people sheltered during the wars of the 1830s before founding the city. The climb takes you past caves, shrines and old hiding places to a view over the whole city.\n\nThe story\nIn the 1820s the old Oyo empire was falling apart and the Egba towns were being destroyed in the wars that followed. Around 1830 a hunter named Sodeke led the survivors to this granite outcrop. They hid in its caves and crevices, kept watch from its top, and built a new town below it: Abeokuta, “under the rock”.\nThe name Olumo is usually explained as “Oluwa fi mo”, God has ended our suffering, or as “moulded by God”. The versions differ, but every one is about refuge. In 1851 the Egba beat off an attack by the army of Dahomey, and the rock’s view over the plains is part of that story.\nOn the climb you pass the old hiding places and shrines, and the garden named after Lisabi, the Egba hero who led the uprising against Oyo.\n\nWhat’s here\n• A guided climb with steps and handrails, or a lift to the top\n• Caves and shrines from the war years\n• Views over Abeokuta and the Ogun River\n• A museum, a restaurant and craft stalls at the tourist complex\n\nBefore you go\nWear shoes with grip and go early, before the heat.\n\nSources\n• Encyclopaedia Britannica: Abeokuta\n• Oriire: The historic Olumo Rock, a symbol of Egba resilience\n• Xplorer.ng: Olumo Rock Abeokuta, history and visitor guide',
  array['Hiking', 'Views', 'History', 'Abeokuta']::text[], array['/images/places/ogn-olumo-rock.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Abolanle1612 (CC BY-SA 4.0), Wikimedia Commons: Ake Palace, Ake, Abeokuta, Ogun State, Nigeria. 02.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-ake-palace', 'Ake Palace (Alake’s Palace)', 'culture', 'Palace', 'Ake, Abeokuta', 'Ogun', 7.16470, 3.35260,
  E'The palace of the Alake of Egbaland, the traditional ruler of the Egba, in the old Ake quarter of Abeokuta.\n\nThe story\nAke is Abeokuta’s oldest quarter and the seat of the Alake, the paramount ruler of the Egba. These gates are the setting for one of the great stories of Nigerian women’s history.\nIn November 1947 thousands of market women of the Abeokuta Women’s Union, led by Funmilayo Ransome-Kuti, gathered here day and night to protest taxes on women and the rule of Alake Ladapo Ademola II. Taxes on women were suspended, four women joined the council that replaced his sole authority, and the Alake left the throne for a time.\nAke is also the childhood world of Wole Soyinka, Nigeria’s Nobel laureate, whose memoir “Aké: The Years of Childhood” is set in these streets. His mother, Eniola Soyinka, marched with the women.\n\nWhat’s here\n• The palace gate and grounds\n• Royal history, including what is said to be one of the oldest Bibles in Nigeria\n• Centenary Hall next door\n\nBefore you go\nIt is a working palace: ask at the gate before going in, and dress respectfully.\n\nSources\n• Abeokuta Women’s Revolt, Wikipedia\n• Encyclopaedia Africana: Ransome-Kuti, Funmilayo\n• The History Ville: How Funmilayo Ransome-Kuti sacked the Alake of Egbaland in 1949',
  array['Palace', 'History', 'Abeokuta']::text[], array['/images/places/ogn-ake-palace.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Yemi festus (CC BY-SA 4.0), Wikimedia Commons: The Centenary Hall Abeokuta Ogun state.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-centenary-hall', 'Centenary Hall', 'heritage', 'Historic hall', 'Ake, Abeokuta', 'Ogun', null, null,
  E'A grand yellow hall beside the Alake’s palace in Ake, built to mark Abeokuta’s first hundred years. It is one of the city’s best-known buildings and is still used for ceremonies.\n\nBefore you go\nIt opens for events rather than daily visits; the frontage is the main sight.',
  array['Architecture', 'History', 'Abeokuta']::text[], array['/images/places/ogn-centenary-hall.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: AVA MULTIMEDIA (CC BY-SA 4.0), Wikimedia Commons: Campala, Adire Market, Itoku Abeokuta 4.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-itoku-adire', 'Itoku Adire Market', 'market', 'Adire market', 'Itoku, Abeokuta', 'Ogun', null, null,
  E'Abeokuta’s home of adire, the indigo tie-dye cloth the city is famous for. Stalls of hand-dyed fabric line the streets around Itoku.\n\nThe story\nAdire means “tie and dye” in Yoruba, and Abeokuta is where it became an industry. Tradition credits Chief Miniya Jojolola Soetan, the second Iyalode of Egbaland, with making the first adire in her compound in Kemta in the early 1900s, dyeing locally woven cotton with indigo from elu leaves left to ferment in pots for days.\nThe patterns come from tying, stitching or painting the cloth with cassava paste (eleko) before it goes into the dye, so no two pieces are quite alike. Cheap printed copies, many imported, now undercut the dyers, so buying here keeps the real thing alive: ask to see the hand-made marks.\n\nWhat’s here\n• Adire in indigo and newer colours, by the yard or made into clothes\n• Dyers at work in workshops nearby\n\nBefore you go\nPrices drop when you buy more. Ask how a pattern was made: each one is tied or waxed by hand.\n\nSources\n• The Guardian (Nigeria): A short history of adire\n• Daily Trust: Adire, how Ogun women preserve handmade fabrics\n• Peoples Gazette: Influx of cheap, bogus Chinese adire threatens livelihoods and tradition',
  array['Adire', 'Fabrics', 'Made in Nigeria', 'Abeokuta']::text[], array['/images/places/ogn-itoku-adire.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Kaizenify (CC BY-SA 4.0), Wikimedia Commons: Front view of the Olusegun Obasanjo Presidential Library.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-oopl', 'Olusegun Obasanjo Presidential Library', 'culture', 'Presidential library', 'Oke-Mosan, Abeokuta', 'Ogun', 7.12554, 3.36380,
  E'Nigeria’s first presidential library, on a hill in Abeokuta, holding papers and memorabilia from Olusegun Obasanjo’s life and presidency. It is also a place to stay and spend the day.\n\nThe story\nOlusegun Obasanjo led Nigeria twice, as military head of state from 1976 to 1979 and as elected president from 1999 to 2007. He modelled this library on the presidential libraries of the United States, and when it was commissioned in March 2017 it was hailed as the first presidential library in Africa.\nHe meant it to be lived in, not just read in: beyond the archives and the museum, the hill holds a wildlife park, a bamboo grove, a “rock of inspiration”, a resort and a dam.\n\nWhat’s here\n• The library and museum on Obasanjo and Nigeria’s history\n• A wildlife park\n• A hotel and event spaces\n\nBefore you go\nAllow a few hours for the museum and the wildlife park.\n\nSources\n• Vanguard: OOPL, Africa’s first presidential library (2017)\n• The Guardian (Nigeria): Inside Olusegun Obasanjo Presidential Library\n• Ralph Appelbaum Associates: Olusegun Obasanjo Presidential Library',
  array['Museum', 'History', 'Wildlife', 'Abeokuta']::text[], array['/images/places/ogn-oopl.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Wikimedia Nigeria (CC BY-SA 4.0), Wikimedia Commons: Nigerian National Museums , Abeokuta.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-national-museum', 'National Museum, Abeokuta', 'culture', 'Museum', 'Abeokuta', 'Ogun', 7.14730, 3.36790,
  E'The National Museum in Abeokuta, with artefacts, carvings and relics of the Egba people and the story of the city.\n\nBefore you go\nThe gate fee is small. Allow about an hour.',
  array['Museum', 'History', 'Abeokuta']::text[], array['/images/places/ogn-national-museum.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Smilesnmore Digital Photography (CC BY-SA 4.0), Wikimedia Commons: BACK SHOT OF THE MKO ABIOLA STADIUM ABEOKUTA OGUN STATE.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-mko-stadium', 'MKO Abiola Stadium', 'sports', 'Stadium', 'Kuto, Abeokuta', 'Ogun', 7.13280, 3.35510,
  E'Abeokuta’s main stadium in Kuto, with about 10,000 seats, used mostly for football.\n\nBefore you go\nIt opens for matches and events.',
  array['Football', 'Stadium', 'Abeokuta']::text[], array['/images/places/ogn-mko-stadium.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Solasly (CC BY-SA 4.0), Wikimedia Commons: Oyan Dam.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-oyan-dam', 'Oyan River Dam', 'park', 'Dam and reservoir', 'Abeokuta North', 'Ogun', 7.25833, 3.25556,
  E'A dam about 20 km north of Abeokuta, built to supply water to Abeokuta and Lagos. Its wide reservoir is a quiet place for views and photos.\n\nBefore you go\nIt is a working waterworks, so some areas are closed to visitors.',
  array['Views', 'Outdoors', 'Abeokuta']::text[], array['/images/places/ogn-oyan-dam.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-bilikisu-sungbo', 'Bilikisu Sungbo Shrine', 'heritage', 'Shrine', 'Oke-Eri, Ijebu', 'Ogun', 6.77100, 3.85790,
  E'A shrine at Oke-Eri near Ijebu-Ode, said to be the burial place of Bilikisu Sungbo, a queen whom local tradition links with the Queen of Sheba. Pilgrims of different faiths come here.\n\nThe story\nTradition holds that Bilikisu Sungbo, the noblewoman credited with ordering the great earthwork of Sungbo’s Eredo, is buried here, and many people in Ijebu identify her with the Queen of Sheba.\nThere is no archaeological evidence for that link, and the dates don’t fit, but the shrine draws Christian and Muslim pilgrims alike, which makes it one of the most unusual holy places in Nigeria.\n\nBefore you go\nIt is a sacred site: dress modestly, take off your shoes where asked, and follow the custodians.\n\nSources\n• Yoruba Cultural Centre: Bilikisu Sungbo\n• HeritageDaily: Sungbo’s Eredo, the Queen of Sheba’s embankment (2021)',
  array['Heritage', 'Hidden gem', 'Ijebu']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: angiekake (CC BY-SA 4.0), Wikimedia Commons: Sungbo-eredo-photo.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-sungbo-eredo', 'Sungbo’s Eredo', 'heritage', 'Ancient earthworks', 'Ijebu', 'Ogun', 6.64810, 3.99366,
  E'A huge system of ditches and earth walls around the old Ijebu kingdom, dug more than a thousand years ago and said to be among the largest single monuments in Africa. It is on Nigeria’s tentative list for UNESCO World Heritage.\n\nThe story\nHidden in the forests around Ijebu runs a ditch and bank about 160 km long, enclosing an area larger than many modern cities. The British archaeologist Patrick Darling, who surveyed it, called it perhaps the largest single monument in Africa and dated it to around the 10th and 11th centuries, long before Europeans reached this coast.\nIjebu tradition says it was built by Oloye Bilikisu Sungbo, a wealthy, childless noblewoman, as her memorial. Some say she was the Queen of Sheba. Historians point out that the Queen of Sheba lived some two thousand years earlier, but the legend still draws pilgrims to her shrine at Oke-Eri.\n\nWhat’s here\n• Deep, forested ditches, up to 20 metres in places\n\nBefore you go\nThe earthworks run for many kilometres through forest: go with a local guide.\n\nSources\n• HeritageDaily: Sungbo’s Eredo, the Queen of Sheba’s embankment (2021)\n• Historic Mysteries: Sungbo’s Eredo, the walls of the real Queen of Sheba?\n• Sungbo’s Eredo, Wikipedia',
  array['Heritage', 'UNESCO tentative list', 'Hidden gem', 'Ijebu']::text[], array['/images/places/ogn-sungbo-eredo.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Ojude Oba 101.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-ojude-oba', 'Ojude Oba Festival Ground', 'culture', 'Festival ground', 'Ijebu-Ode', 'Ogun', 6.82199, 3.91046,
  E'The ground in Ijebu-Ode where Ojude Oba, one of Nigeria’s most colourful festivals, is held each year a few days after Eid al-Adha. Families and age groups parade in matching aso-oke before the Awujale, and horsemen ride in display.\n\nThe story\nThe festival began in the late 1800s, when Ijebu-Ode’s first Muslims came to the Awujale, the king of Ijebuland, to thank him for letting them practise their faith in peace. Accounts differ on who led them (Balogun Kuku and Imam Tunwatoba are both named), but the visit became a yearly homage on the third day after Eid al-Adha.\nToday it belongs to everyone, whatever their faith. Families and age groups (regberegbe) parade in matching aso-oke before the king, and the descendants of the old Balogun war chiefs ride decorated horses in a display of horsemanship. In 2026 it was held without a sitting Awujale, after the death of the long-reigning Oba Sikiru Adetona.\n\nBefore you go\nBook a room in Ijebu-Ode early for festival week.\n\nSources\n• The Conversation: Nigeria’s Ojude-Oba festival celebrates heritage with colourful parades and horsemanship (2024)\n• AbdulGafar Olawale Fahm, SAGE Open: Ijebu Ode’s Ojude Oba festival (2015)\n• Vanguard: Ojude Oba 2026, celebration of culture without a sitting Awujale',
  array['Festival', 'Aso-oke', 'Horses', 'Ijebu']::text[], array['/images/places/ogn-ojude-oba.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-omo-forest', 'Omo Forest Reserve', 'park', 'Forest reserve', 'Ijebu East', 'Ogun', 6.85000, 4.38000,
  E'Ogun State’s largest forest reserve, near the border with Ondo, part of a UNESCO biosphere reserve and one of the last homes of forest elephants in south-west Nigeria.\n\nWhat’s here\n• Rainforest with more than 200 kinds of tree\n• Birds, monkeys and, rarely seen, forest elephants\n\nBefore you go\nVisits are arranged through the conservation groups working there. Don’t go in without a guide.',
  array['Forest', 'Wildlife', 'Hidden gem', 'Ijebu']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Kaizen Photography (CC BY-SA 4.0), Wikimedia Commons: Obafemi Awolowo Museum 2.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-awolowo-ikenne', 'Obafemi Awolowo Museum', 'culture', 'Museum', 'Ikenne', 'Ogun', 6.90106, 3.69772,
  E'Chief Obafemi Awolowo’s home town of Ikenne, where a museum tells the story of his life beside his family house and resting place.\n\nWhat’s here\n• His books, papers and personal belongings\n• His tomb\n\nBefore you go\nThe family home is private: ask at the gate.',
  array['Museum', 'History', 'Remo']::text[], array['/images/places/ogn-awolowo-ikenne.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Okeile (CC BY-SA 4.0), Wikimedia Commons: Funaab zoo park 03.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('ogn-funaab-zoo', 'FUNAAB Zoo Park', 'park', 'Zoo', 'Alabata, Abeokuta', 'Ogun', 7.22115, 3.44671,
  E'A small zoo on the campus of the Federal University of Agriculture, Abeokuta (FUNAAB), on the Alabata road.\n\nWhat’s here\n• Monkeys, birds, reptiles and other animals\n• Shady campus grounds\n\nBefore you go\nIt is a short drive out of the city centre.',
  array['Zoo', 'Family', 'Abeokuta']::text[], array['/images/places/ogn-funaab-zoo.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

-- ── Oyo ──
-- photo: Ourlib (CC0), Wikimedia Commons: Cocoa House, Dugbe, Ibadan.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-cocoa-house', 'Cocoa House', 'attraction', 'Landmark building', 'Dugbe, Ibadan', 'Oyo', 7.38786, 3.87926,
  E'Finished in 1965 with money from the region’s cocoa trade, Cocoa House was the first skyscraper in West Africa. Its 26 storeys still rise over Dugbe in central Ibadan.\n\nThe story\nIn the 1950s cocoa made the Western Region rich, and Obafemi Awolowo’s government spent that money on free primary education, Africa’s first television station and this tower. Built by Cappa and D’Alberto and first called Ile Awon Agbe, the House of Farmers, it was ready in 1964 but, amid the political crisis in the West, was only commissioned on 10 July 1965.\nIn January 1985 an electrical fire tore through the top floors and the building closed; it reopened in 1992. Today it holds offices and the Odua Museum and Hall of Fame, which tells the story of the region and its leaders.\n\nWhat’s here\n• The tower, Ibadan’s best-known landmark\n• The Heritage Mall at its base\n\nBefore you go\nIt is an office building; the outside is the main sight.\n\nSources\n• BusinessDay: Iconic Cocoa House, celebrating an enduring legacy at 60\n• allAfrica: Cocoa House, Ibadan, enduring testament to an unrivalled past (2021)\n• Vanguard: Cocoa House Ibadan, mansion in the sky (2021)',
  array['Landmark', 'Architecture', 'Ibadan']::text[], array['/images/places/oyo-cocoa-house.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Oluseunbadejo (CC BY-SA 4.0), Wikimedia Commons: Agodi Gardens 6 Ibadan oyo state Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-agodi-gardens', 'Agodi Gardens', 'park', 'Gardens', 'Agodi, Ibadan', 'Oyo', 7.40694, 3.89917,
  E'A botanical park in the middle of Ibadan with lawns, a stream, a small zoo and a swimming pool.\n\nWhat’s here\n• Picnic lawns and shady trees\n• A swimming pool\n• A small zoo\n\nBefore you go\nThere is a gate fee, with a separate charge for the pool.',
  array['Gardens', 'Pool', 'Family', 'Ibadan']::text[], array['/images/places/oyo-agodi-gardens.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Effectzda Change (CC BY-SA 4.0), Wikimedia Commons: Bowers tower In ibadan.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-bowers-tower', 'Bower’s Tower', 'attraction', 'Viewpoint', 'Oke-Are, Ibadan', 'Oyo', 7.39190, 3.89680,
  E'A tower on Oke-Are, one of Ibadan’s highest hills, built in 1936 in memory of Captain Robert Lister Bower, the first British Resident in Ibadan. Climb the spiral stairs for a view over the city.\n\nThe story\nCaptain Robert Lister Bower was the first British Resident in Ibadan, from 1893 to 1897. The Ibadan Native Authority built this 60-foot tower on Oke Are in his memory, and it was unveiled on 15 December 1936 with Bower himself there to see it.\nIt was designed by Robert “Taffy” Jones, the engineer who also designed Mapo Hall, and served as a lookout over the city. Ibadan people call it Layipo, after the winding staircase you climb to reach the top.\n\nBefore you go\nThe stairs are narrow and steep. Mornings give the clearest view.\n\nSources\n• Pulse: Bower’s Tower, a historical monument in Ibadan (2024)\n• Layipo, Wikipedia\n• CCII: Bower’s Tower, Ibadan',
  array['Views', 'History', 'Ibadan']::text[], array['/images/places/oyo-bowers-tower.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Lightshot1 (CC BY-SA 4.0), Wikimedia Commons: MAPO HALL, Ibadan 3.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-mapo-hall', 'Mapo Hall', 'heritage', 'Historic hall', 'Mapo, Ibadan', 'Oyo', 7.37580, 3.89700,
  E'Ibadan’s colonial-era town hall on Mapo Hill, finished in 1929 and still used for big events. From the hill you see old Ibadan’s sea of brown roofs.\n\nThe story\nCaptain William Ross, the British Resident of Oyo Province, laid the foundation in 1925, and the hall was commissioned on 5 October 1929. Its engineer, Robert “Taffy” Jones, is said to have modelled its columns on St George’s Hall in Liverpool.\nIt was the seat of the Ibadan Native Authority and then a stage for the city’s politics: Obafemi Awolowo spoke here, and in 1955 it hosted the convention of the NCNC. It was restored in 2008.\n\nBefore you go\nIt opens for events; the hall’s frontage and the view are the main draw.\n\nSources\n• The Guardian (Nigeria): Down memory lane, Mapo Hall\n• CCII: Mapo Hall, Ibadan\n• Rex Clarke Adventures: Mapo Hall, preserving Ibadan’s colonial heritage',
  array['Architecture', 'Views', 'Ibadan']::text[], array['/images/places/oyo-mapo-hall.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Paullite (CC BY-SA 4.0), Wikimedia Commons: Zoom Giraffe.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-ui-zoo', 'University of Ibadan Zoological Garden', 'park', 'Zoo', 'University of Ibadan', 'Oyo', null, null,
  E'The zoo at the University of Ibadan, Nigeria’s oldest university, and a favourite family day out in the city.\n\nWhat’s here\n• Giraffes, birds, reptiles and more\n• The rest of the leafy campus to walk\n\nBefore you go\nThere is a gate fee. Weekends and holidays are busiest.',
  array['Zoo', 'Family', 'Ibadan']::text[], array['/images/places/oyo-ui-zoo.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Jeremy Weate (CC BY 2.0), Wikimedia Commons: Fine tree, IITA (4211581280).jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-iita-forest', 'IITA Forest Reserve', 'park', 'Forest reserve', 'IITA, Ibadan', 'Oyo', 7.50147, 3.89036,
  E'The forest and lake on the campus of the International Institute of Tropical Agriculture (IITA), on the edge of Ibadan: one of the best places in the south-west to see birds and butterflies.\n\nWhat’s here\n• Forest trails and a lake\n• Hundreds of recorded kinds of bird, butterfly and plant\n\nBefore you go\nIITA is a research campus: arrange your visit or a guided walk in advance.',
  array['Forest', 'Birdwatching', 'Hidden gem', 'Ibadan']::text[], array['/images/places/oyo-iita-forest.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: DipoTayo (CC BY-SA 4.0), Wikimedia Commons: Nat Museum, Ibadan (4).jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-museum-unity', 'National Museum of Unity', 'culture', 'Museum', 'Aleshinloye, Ibadan', 'Oyo', 7.38593, 3.86881,
  E'A national museum in Aleshinloye that brings together the cultures of Nigeria, with art, drums, masks and Egungun costumes.\n\nBefore you go\nThe gate fee is small. Allow an hour or two.',
  array['Museum', 'Culture', 'Ibadan']::text[], array['/images/places/oyo-museum-unity.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Favouridowu (CC BY-SA 4.0), Wikimedia Commons: Iyake Suspended Lake, Ado hill, Ado awaye.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-ado-awaye', 'Iyake Suspended Lake, Ado-Awaye', 'attraction', 'Suspended lake', 'Ado-Awaye', 'Oyo', 7.83150, 3.43610,
  E'Iyake, a lake cupped in a hollow near the top of Oke Ado hill in Ado-Awaye, said to be one of only two suspended lakes in the world. About 600 steps lead up to the lake and wide views over the Oyo countryside.\n\nThe story\nAdo-Awaye grew from two towns, Ado and Awaye, that joined together; tradition dates the town to around 1500. Awaye is said to mean “we are still alive”.\nIyake lake has gathered stories ever since. One says a dyer named Iya Alaro, mocked by her neighbours, walked into the water and never came out, and that the lake bears her memory. Others say a world ruled by a goddess of fertility lies beneath it, and that no one who enters the water returns. Nearby is a hollow called Agbomofunyake, said to drag anyone who puts a leg in it down to the lake. People don’t swim here.\n\nWhat’s here\n• The lake on the rock\n• Views from the summit\n• Local stories about the hill and the lake\n\nBefore you go\nWear good shoes and bring water. Local guides take you up and explain the customs of the hill.\n\nSources\n• Atlas Obscura: Iyake Suspended Lake\n• Oriire: The seven wonders of Ado-Awaye town in Oyo State\n• Wikivoyage: Ado-Awaye (Oyo State)',
  array['Hiking', 'Views', 'Hidden gem', 'Oyo']::text[], array['/images/places/oyo-ado-awaye.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-old-oyo-park', 'Old Oyo National Park', 'park', 'National park', 'Oyo North', 'Oyo', 8.41667, 3.83333,
  E'A large savanna park in northern Oyo State that holds the ruins of Oyo-Ile, capital of the old Oyo Empire.\n\nThe story\nFor centuries Oyo-Ile, also called Katunga, was the capital of the Oyo Empire, one of the most powerful states in West Africa, whose cavalry ruled a wide stretch of the savanna. In the early 1800s the empire unravelled, starting with Afonja’s revolt at Ilorin in 1817, and by about 1835 the city was abandoned. The court moved south and founded the new Oyo, where the Alaafin still reigns.\nInside the park lie the ruins: the old palace (Afin), the Akesan market square, Agbaku cave, a Sango shrine and the Koso defensive wall.\n\nWhat’s here\n• Remains of the ancient city of Oyo-Ile\n• Savanna, rock outcrops and rivers\n\nBefore you go\nWildlife is now scarce. Visits are arranged through the park office; a 4x4 helps in the rainy season.\n\nSources\n• Old Oyo, Wikipedia\n• Wikivoyage: Old Oyo National Park\n• Vanguard: Old Oyo Park, where history blends with nature (2014)',
  array['National park', 'History', 'Oyo Empire']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Tijani Lukman (CC BY-SA 4.0), Wikimedia Commons: The outermost entrance to the palace of the Alaafin of Oyo with the ancient art design 01.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-alaafin-palace', 'Palace of the Alaafin of Oyo', 'culture', 'Palace', 'Oyo', 'Oyo', 7.84105, 3.93154,
  E'The palace of the Alaafin of Oyo, one of the great Yoruba kings, in the centre of Oyo town. Its walls are decorated with carved and painted Yoruba symbols.\n\nThe story\nWhen Oyo-Ile fell in the 1830s, Alaafin Atiba led the royal court south and built a new capital here, which became today’s Oyo. The Alaafin, once ruler of an empire, still reigns from this palace.\nIts walls carry painted and carved Yoruba symbols, among them those of Sango, the god of thunder, who tradition says was himself an Alaafin of Oyo.\n\nBefore you go\nIt is a working palace: ask at the gate before going in, and dress respectfully.\n\nSources\n• Oyo, Oyo State, Wikipedia\n• Old Oyo, Wikipedia',
  array['Palace', 'History', 'Oyo']::text[], array['/images/places/oyo-alaafin-palace.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Damgeo lambert (CC BY-SA 4.0), Wikimedia Commons: Weaving Aso oke At Iseyin.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-iseyin-aso-oke', 'Iseyin Aso-oke Weavers', 'culture', 'Weaving town', 'Iseyin', 'Oyo', 7.97101, 3.59561,
  E'Iseyin, the home of aso-oke, the hand-woven cloth worn at Yoruba weddings and festivals. Weavers work on narrow looms across the town.\n\nThe story\nResearchers trace weaving in Iseyin to at least the early 1600s, and the town is often called the home of aso-oke. Weavers still make it by hand on traditional looms, in long narrow strips that are then sewn together into wrappers, agbada and the gele worn at weddings.\nAttempts to mechanise the craft have largely failed, and as demand grows around the world, young people, graduates among them, have been coming home to learn the loom.\n\nWhat’s here\n• Weavers at work on traditional looms\n• Aso-oke straight from the makers\n\nBefore you go\nWedding orders take time, so place them early.\n\nSources\n• Al Jazeera: Nigerian artisans preserve handwoven fabric amid rising global demand (2026)\n• University of Nebraska (Textile Society of America): Aso Oke weaving techniques and perception in Iseyin\n• Milli Chronicle: Nigeria’s aso-oke weavers resist mechanisation (2026)',
  array['Aso-oke', 'Made in Nigeria', 'Crafts', 'Iseyin']::text[], array['/images/places/oyo-iseyin-aso-oke.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Oyo State Archives (CC0), Wikimedia Commons: Lekan Salami Stadium (Night).jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-lekan-salami', 'Lekan Salami Stadium', 'sports', 'Stadium', 'Adamasingba, Ibadan', 'Oyo', 7.39639, 3.88583,
  E'The stadium in Adamasingba, home of Shooting Stars (3SC), one of Nigeria’s oldest and best-supported clubs.\n\nBefore you go\nIt opens for matches and events.',
  array['Football', 'Shooting Stars', 'NPFL', 'Ibadan']::text[], array['/images/places/oyo-lekan-salami.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Kematography (CC BY-SA 4.0), Wikimedia Commons: Frontal view of Obafemi Awolowo(Liberty Stadium),Ibadan.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-liberty-stadium', 'Obafemi Awolowo Stadium (Liberty Stadium)', 'sports', 'Stadium', 'Ibadan', 'Oyo', 7.36603, 3.87415,
  E'Long known as Liberty Stadium, it opened in 1960 as one of the first modern stadiums in Africa.\n\nThe story\nThe Western Region government planned it in 1957 and opened it on 30 September 1960, the eve of independence, which is how it got the name Liberty. It was one of the first modern stadiums in Africa.\nIn 1963 Dick Tiger defended his world middleweight title here against Gene Fullmer. The stadium later hosted games at the 1980 Africa Cup of Nations and the 1999 FIFA World Youth Championship, and in November 2010 it was renamed after Obafemi Awolowo.\n\nBefore you go\nIt opens for matches and events.\n\nSources\n• Obafemi Awolowo Stadium, Wikipedia\n• Sports Village Square: Sixty-six years after foundation laying, Liberty Stadium lives on glorious past (2024)\n• The Guardian (Nigeria): Liberty Stadium Ibadan, an African pride abandoned',
  array['Football', 'Stadium', 'History', 'Ibadan']::text[], array['/images/places/oyo-liberty-stadium.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Afolly (CC BY-SA 4.0), Wikimedia Commons: Bodija market, Ibadan.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-bodija-market', 'Bodija Market', 'market', 'Market', 'Bodija, Ibadan', 'Oyo', 7.43590, 3.91574,
  E'One of Ibadan’s biggest food markets.\n\nWhat’s here\n• Fresh produce, grains, meat and spices\n• Cheap and cheerful places to eat\n\nBefore you go\nGo early, bring cash, and haggle.',
  array['Market', 'Food', 'Ibadan']::text[], array['/images/places/oyo-bodija-market.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: ExploreWithTunde (CC BY-SA 4.0), Wikimedia Commons: Eleyele lake, Eleyele, Ibadan. 02.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-eleyele-lake', 'Eleyele Lake', 'park', 'Lake', 'Eleyele, Ibadan', 'Oyo', null, null,
  E'A reservoir on the west side of Ibadan, loved for its sunsets and quiet water.\n\nWhat’s here\n• Views across the water, best at sunset\n• Fishing boats on the lake\n\nBefore you go\nIt is a reservoir, so swimming isn’t safe.',
  array['Sunset', 'Views', 'Ibadan']::text[], array['/images/places/oyo-eleyele-lake.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Kaizenify (CC BY-SA 4.0), Wikimedia Commons: Oldest tree in Soun of Ogbomoso palace, Oyo state.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('oyo-soun-palace', 'Palace of the Soun of Ogbomoso', 'culture', 'Palace', 'Ogbomoso', 'Oyo', 8.13303, 4.25232,
  E'The palace of the Soun of Ogbomoso, the town’s traditional ruler, with grounds that hold some of the oldest trees in Ogbomoso.\n\nThe story\nOgbomoso was founded in the mid-1600s by Ogunlola, a hunter. Tradition says the Alaafin asked him to stay at Oyo-Ile, and his answer, roughly “let me tend to my own land yonder”, gave the Soun his title. His compound beside the Ajagbon tree became the palace.\nThe town’s name is usually traced to “Ogbori Elemoso”, he who beheaded Elemoso, after a warrior’s victory, though there are other versions.\n\nBefore you go\nIt is a working palace: ask at the gate before going in.\n\nSources\n• Soun of Ogbomosho, Wikipedia\n• Ogbomoso Empowerment: Ogbori Elemoso, the history of Ogbomoso\n• Wai Digbenro: The legend of Soun Ogunlola (2026)',
  array['Palace', 'History', 'Ogbomoso']::text[], array['/images/places/oyo-soun-palace.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

-- ── Taraba ──
-- photo: Big Daddy Osh (CC BY-SA 4.0), Wikimedia Commons: Highland Tea Farm, Gembu.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-mambilla', 'Mambilla Plateau', 'attraction', 'Plateau', 'Gembu', 'Taraba', 6.71635, 11.25352,
  E'High country on the border with Cameroon, 1,300 to 1,800 metres up and one of the coolest places in Nigeria, with rolling green hills, tea estates and cattle country around the town of Gembu.\n\nThe story\nThe plateau was part of German Kamerun until the First World War, then run by Britain as part of the Northern Cameroons. In a UN plebiscite on 11 February 1961 the Northern Cameroons voted to join Nigeria, and the Mambilla Plateau became Nigerian. The area was named Sardauna, after the Sardauna of Sokoto, Sir Ahmadu Bello.\nGembu, its main town, takes its name from a monarch of the old Mambilla town of Bommi.\n\nWhat’s here\n• Cool weather, sometimes below 10°C\n• Tea plantations and eucalyptus forest\n• Views over green hills and valleys\n\nBefore you go\nThe road up has many bends: travel by day, and pack warm clothes.\n\nSources\n• Mambilla Plateau, Wikipedia\n• Gembu, Nigeria, Wikipedia\n• African Identities: Ethnic groups across Nigeria–Cameroon border territories, Mambilla Plateau (2021)',
  array['Mountains', 'Cool weather', 'Tea', 'Gembu']::text[], array['/images/places/tar-mambilla.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Abubakar Oshomah Abdulwahab (CC BY-SA 4.0), Wikimedia Commons: Kakara tea farm.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-kakara-tea', 'Kakara Tea Estate', 'attraction', 'Tea estate', 'Kakara, Mambilla', 'Taraba', 6.82637, 11.12153,
  E'Tea fields on the Mambilla Plateau, Nigeria’s main tea-growing area, rolling bright green over the hills.\n\nWhat’s here\n• Walks between the tea rows\n• Views over the plateau\n\nBefore you go\nAsk at the estate before walking the fields.',
  array['Tea', 'Views', 'Hidden gem', 'Mambilla']::text[], array['/images/places/tar-kakara-tea.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Dotun55 (CC BY-SA 4.0), Wikimedia Commons: Funmi Oyatogun jubilates on Chappal Wadi.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-chappal-waddi', 'Chappal Waddi', 'attraction', 'Mountain', 'Gashaka', 'Taraba', 7.03611, 11.71500,
  E'Also called Gangirwal, the highest mountain in Nigeria at about 2,419 metres, on the border with Cameroon at the edge of Gashaka-Gumti National Park.\n\nBefore you go\nThe climb takes several days through remote country. Go only with experienced guides and park permission.',
  array['Mountains', 'Hiking', 'Adventure', 'Taraba']::text[], array['/images/places/tar-chappal-waddi.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Dotun55 (CC BY-SA 4.0), Wikimedia Commons: Gashaka-Gumti National Park, Taraba, Nigeria.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-gashaka-gumti', 'Gashaka-Gumti National Park', 'park', 'National park', 'Serti', 'Taraba', 7.35000, 11.52000,
  E'Nigeria’s largest national park, reaching from lowland forest and savanna up to the mountains on the Cameroon border.\n\nWhat’s here\n• Chimpanzees and other primates\n• More than 500 kinds of bird\n• Forest, savanna and mountain scenery\n\nBefore you go\nVisits are arranged through the park office in Serti. Roads are rough, above all in the rainy season.',
  array['National park', 'Wildlife', 'Chimpanzees', 'Taraba']::text[], array['/images/places/tar-gashaka-gumti.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Matt-W NZ (CC BY-SA 4.0), Wikimedia Commons: Nigeria, Taraba State, Mambilla Plateau, Ngel Nyaki Forest Reserve, 2012.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-ngel-nyaki', 'Ngel Nyaki Forest Reserve', 'park', 'Forest reserve', 'Mambilla', 'Taraba', 7.08333, 11.06667,
  E'A mountain forest on the western edge of the Mambilla Plateau, home to chimpanzees, monkeys and rare birds, with a field station for forest research.\n\nBefore you go\nVisits are arranged through the research station. Go with a guide.',
  array['Forest', 'Wildlife', 'Hidden gem', 'Mambilla']::text[], array['/images/places/tar-ngel-nyaki.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-barup-falls', 'Barup Waterfall', 'attraction', 'Waterfall', 'Gembu', 'Taraba', null, null,
  E'A waterfall near Gembu on the Mambilla Plateau, clear water falling over sharp rocks, close to the tea estates.\n\nBefore you go\nAsk in Gembu for a local guide to the falls.',
  array['Waterfall', 'Hidden gem', 'Mambilla']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-mamara-crocodile', 'Mamara Crocodile Pond', 'heritage', 'Sacred pond', 'Wukari', 'Taraba', null, null,
  E'A sacred crocodile pond in Wukari, near the palace of the Aku Uka, the Jukun king. The crocodiles are part of local tradition and are said to come out most on Fridays.\n\nThe story\nThe Jukun tell that giant crocodiles guided their ancestors, and even carried them, on the migration that founded the kingdom of Kwararafa, whose capital later moved to Wukari. The pond is said to date from that move, about 400 years ago.\nFive crocodiles live in it, protected as sacred. Elders say that in the old days they walked about 1.5 km to the Aku Uka’s palace every Friday to pay homage. They no longer make the trip, but they still roam near the pond and live peacefully with the people around it.\n\nBefore you go\nIt is a sacred site: go with someone from the community and follow their lead.\n\nSources\n• Daily Trust: How legendary Wukari crocodiles live peacefully with humans\n• allAfrica: How giant crocodiles guided Jukun to Kwararafa (2009)\n• Attama Kuza on X: Marmara Crocodile Pond in Wukari (2024)',
  array['Heritage', 'Hidden gem', 'Wukari']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Danmakai4u (CC BY-SA 4.0), Wikimedia Commons: Ibi; Nwonyo Fishing Festival.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-nwonyo', 'Nwonyo Lake, Ibi', 'culture', 'Fishing festival', 'Ibi', 'Taraba', 8.18216, 9.74728,
  E'A lake by the Benue River at Ibi, home of the Nwonyo Fishing Festival, one of the biggest fishing festivals in Nigeria, when hundreds of fishermen race to land the largest catch.\n\nThe story\nTradition says Buba Wurbo, founder of Ibi, discovered the lake in 1816 (other accounts give 1826 or 1861). Nwonyo is said to mean a hiding place, for the crocodiles and hippos once believed to live in its deep water.\nThe first public fishing festival was held in the reign of Agbumanu II (1903 to 1915), and in 1943 the chief of Ibi appointed a Sarkin Ruwa as custodian of the lake. Insecurity stopped the festival in 2010; it came back in 2024 after 14 years, and in 2026 it was held on 17 and 18 April.\n\nBefore you go\nIt is usually held in spring. Next festival date: To be announced. Check back here soon.\n\nSources\n• The Guardian (Nigeria): How Taraba fishing festival found life again after 14 years\n• National Institute for Cultural Orientation (NICO): Nwonyo fishing festival\n• Leadership: Nwonyo fishing festival, a centrepiece of Taraba’s cultural reawakening',
  array['Festival', 'Fishing', 'Benue River', 'Ibi']::text[], array['/images/places/tar-nwonyo.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo: Rbutso (CC BY-SA 4.0), Wikimedia Commons: Jolly Nyame stadium.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, lat, lng, description, tags, photos, status)
values ('tar-jolly-nyame', 'Jolly Nyame Stadium', 'sports', 'Stadium', 'Jalingo', 'Taraba', 8.95109, 11.35449,
  E'The main stadium in Jalingo, the state capital, with about 30,000 seats.\n\nBefore you go\nIt opens for matches and events.',
  array['Football', 'Stadium', 'Jalingo']::text[], array['/images/places/tar-jolly-nyame.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

notify pgrst, 'reload schema';
