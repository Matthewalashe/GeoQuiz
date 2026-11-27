-- 27 November 2026. Safe to re-run. Getaways wave: ratings and reviews, new states and farms, photo galleries.
--   1. place_reviews: Wanda members rate a place (1 to 5 stars) and may comment; one per person per place.
--   2. New places in Niger, Cross River, Edo, Kano, Osun and Benue, and two Lagos fish farms, each with its story
--      and sources (Kainji Dam and Lake, Kainji Lake National Park, Zuma Rock, Obudu, Igun Street, Kofar Mata,
--      the Osun-Osogbo Sacred Grove, the River Benue, Zaki Biam, Atlantic Shrimpers, Dickem Farms).
--   3. Places across the states get photo galleries (up to five photos each, all from Wikimedia Commons).
-- Run after update-2026-11-27-contacts-prices.sql.

create table if not exists public.place_reviews (
  id         uuid primary key default gen_random_uuid(),
  place_id   text not null references public.cms_listings(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  rating     integer not null check (rating between 1 and 5),
  body       text check (char_length(body) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (place_id, user_id)
);
create index if not exists place_reviews_place on public.place_reviews (place_id, created_at desc);
alter table public.place_reviews enable row level security;
drop policy if exists "place_reviews_read" on public.place_reviews;
create policy "place_reviews_read" on public.place_reviews for select using (true);
drop policy if exists "place_reviews_write_own" on public.place_reviews;
create policy "place_reviews_write_own" on public.place_reviews for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "place_reviews_update_own" on public.place_reviews;
create policy "place_reviews_update_own" on public.place_reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "place_reviews_delete_own" on public.place_reviews;
create policy "place_reviews_delete_own" on public.place_reviews for delete to authenticated using (user_id = auth.uid() or public.analytics_is_admin());

-- ── New places ──
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ngr-kainji-dam', 'Kainji Dam and Lake', 'attraction', 'Dam and lake', 'New Bussa', 'Niger', null, null, 9.8640, 4.6130,
  E'The dam on the River Niger that made Kainji Lake, one of the largest reservoirs in Nigeria, and the country’s oldest working power station.\n\nThe story\nItalian engineers of the Impregilo consortium built the dam from 1964 to 1968, a flagship project of Nigeria’s First Republic. The rising lake drowned Foge Island and the old town of Bussa, and tens of thousands of people (accounts give 42,000 to 50,000) were moved to a new town, New Bussa.\nOld Bussa had its own place in history: it was at the Bussa rapids, in 1806, that the Scottish explorer Mungo Park died on his second journey down the Niger.\n\nWhat’s here\n• The dam wall and spillway on the Niger\n• The lake, for boat trips and fishing\n• Kainji Lake National Park nearby\n\nBefore you go\nIt is a working power station, so access and photos near the wall can be restricted.\n\nSources\n• Kainji Dam, Wikipedia\n• Institution of Civil Engineers: Kainji hydroelectric dam\n• Bussa, Nigeria, Wikipedia',
  array['Dam', 'River Niger', 'History', 'Niger State']::text[], array['/images/places/ngr-kainji-dam.jpg', '/images/places/ngr-kainji-dam-2.jpg', '/images/places/ngr-kainji-dam-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ngr-kainji-park', 'Kainji Lake National Park', 'park', 'National park', 'Borgu', 'Niger', null, null, null, null,
  E'Nigeria’s first attempt at managing wildlife for visitors, set up in the late 1970s on either side of Kainji Lake.\n\nWhat’s here\n• The Borgu sector, the part open to visitors, along the Oli River\n• Kob, roan antelope, baboons, hippos, buffalo and crocodiles; lions live here but are hard to find\n• Chalets at the Oli River base camp\n\nPrices\n• Park fees: set by the National Park Service; ask the park office before you go\n\nBefore you go\nThe best months are December to April, when the small water holes dry up and animals gather along the Oli River. The eastern Zugurma sector has no visitor roads.\n\nSources\n• Kainji National Park, Wikipedia\n• Key Biodiversity Areas: Kainji Lake National Park\n• National Parks of Africa: Kainji National Park',
  array['National park', 'Wildlife', 'Safari', 'Niger State']::text[], array['/images/places/ngr-kainji-park.jpg', '/images/places/ngr-kainji-park-2.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ngr-zuma-rock', 'Zuma Rock', 'attraction', 'Landmark rock', 'Madalla', 'Niger', null, null, 9.1315, 7.2330,
  E'A granite rock about 300 metres high beside the Abuja to Kaduna road at Madalla, pictured on the ₦100 note and known as the Gateway to Abuja from Suleja.\n\nThe story\nThe Gbagyi (Gwari) people once used the rock as a refuge from invaders, and it has gathered stories ever since: of faces in its grey streaks, and of the spirits said to live on it.\n\nBefore you go\nIt is best seen from the road and the villages around it. Climbing needs local permission and a guide.\n\nSources\n• Wikivoyage: Abuja (Zuma Rock)\n• Zuma Rock, Wikipedia',
  array['Landmark', 'Views', '₦100 note', 'Niger State']::text[], array['/images/places/ngr-zuma-rock.jpg', '/images/places/ngr-zuma-rock-2.jpg', '/images/places/ngr-zuma-rock-3.jpg', '/images/places/ngr-zuma-rock-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('crs-obudu', 'Obudu Mountain Resort', 'attraction', 'Mountain resort', 'Obudu', 'Cross River', null, null, 6.3667, 9.3667,
  E'A resort high in the Sankwala Mountains near the Cameroon border, with cool air, rolling grassland and the old Obudu Cattle Ranch at its heart.\n\nThe story\nIn 1949 a Scottish rancher, M. McCaughey, explored these mountains and camped for a month on the Oshie Ridge. In 1951 he came back with a fellow rancher, Hugh Jones, and set up a cattle ranch. Cross River State later turned the ranch into a resort, which is why many people still call it Obudu Cattle Ranch.\n\nWhat’s here\n• Cool mountain weather, rare in Nigeria\n• Walks over the grassland and down to the waterfalls\n• A water park and the resort’s hotel\n• The old ranch gate and herds\n\nBefore you go\nThe cable car has been out of action; the state says a new deal will bring it and the airstrip back. The road up has many bends, so travel by day.\n\nSources\n• Obudu Mountain Resort, Wikipedia\n• The Source: “Cloudy Europe” in Obudu, the story of Obudu Cattle Ranch\n• Arise TV: Obudu airport and cable car to return under new deal',
  array['Mountains', 'Cool weather', 'Ranch', 'Cross River']::text[], array['/images/places/crs-obudu.jpg', '/images/places/crs-obudu-2.jpg', '/images/places/crs-obudu-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('edo-igun-street', 'Igun Street Bronze Casters', 'art', 'Bronze casters’ street', 'Benin City', 'Edo', null, null, null, null,
  E'The street of the Igun-Eronmwon, the royal guild of bronze casters of the Benin Kingdom, still making bronze by the lost-wax method that produced the Benin Bronzes.\n\nThe story\nTradition traces the guild back to the old Benin Kingdom, many credit it to Oba Oguola, and it is among the oldest craft guilds in Africa. Only descendants of the original families may practise; about 120 casters work on the street today.\n\nWhat’s here\n• Workshops and furnaces where bronzes are cast\n• Bronze heads, plaques and figures to buy from the makers\n\nBefore you go\nCome in the morning when the furnaces are running. Greet first, and ask before you photograph or walk into a workshop.\n\nSources\n• Igun Street, Wikipedia\n• Taipei Times (AFP): Nigerian bronze artists cling to age-old techniques (2025)\n• Woya: Igun Street, Igun-Eronmwon bronze casters’ guild',
  array['Bronze', 'Crafts', 'Smiths', 'Made in Nigeria', 'Edo']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kno-kofar-mata', 'Kofar Mata Dye Pits', 'culture', 'Dye pits', 'Kano', 'Kano', null, null, null, null,
  E'Indigo dye pits in old Kano, started in 1498 and said to be the oldest still working in Africa.\n\nThe story\nThe pits were dug in a walled compound and handed down through families; accounts name the founder as Muhammadu Dabosa or Wali dan Marna. Dyers still brew natural indigo with ash and potash for at least a month before the cloth goes in.\nKano once had about 270 pits. Of the hundred or more here, only about 50 are still used, as demand for hand-dyed cloth has fallen.\n\nWhat’s here\n• Dyers at work in the pits\n• Indigo cloth to buy straight from them\n\nBefore you go\nAsk before taking photos, and buying a piece is the best thanks.\n\nSources\n• Kofar Mata Dye Pits, Wikipedia\n• Arab News: Nigeria’s 500-year-old dye pits survive despite threats\n• Daily Trust: Dyeing business dying as 525-year-old Kano pit faces extinction',
  array['Indigo', 'Crafts', 'History', 'Kano']::text[], array['/images/places/kno-kofar-mata.jpg', '/images/places/kno-kofar-mata-2.jpg', '/images/places/kno-kofar-mata-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('osn-osun-grove', 'Osun-Osogbo Sacred Grove', 'heritage', 'Sacred grove (UNESCO)', 'Osogbo', 'Osun', null, null, 7.7556, 4.5519,
  E'One of the last stretches of old high forest in southern Nigeria, along the Osun River on the edge of Osogbo, sacred to Osun, the Yoruba goddess of fertility. It has been a UNESCO World Heritage Site since 2005.\n\nThe story\nIn the 1950s the Austrian artist Susanne Wenger came to Osogbo, joined the priesthood of Osun and, with local artists of the New Sacred Art movement, filled the grove with sculptures and shrines while fighting to save it from logging. She lived in Osogbo until her death in 2009.\nEvery August the grove fills for the Osun-Osogbo festival, when the Arugba, a young maiden, carries the sacrifice to the river, followed by the Ataoja of Osogbo and thousands of worshippers and visitors.\n\nWhat’s here\n• Forest paths along the Osun River\n• Shrines, sculptures and the first palace of the Ataoja\n\nBefore you go\nIt is a sacred place: follow the guides, and ask before photographing shrines.\n\nSources\n• UNESCO World Heritage Centre: Osun-Osogbo Sacred Grove\n• Osun-Osogbo Sacred Grove, Wikipedia\n• The Culture Newspaper: Osun-Osogbo festival honours 600-year-old Yoruba heritage',
  array['UNESCO', 'Festival', 'Forest', 'Osun']::text[], array['/images/places/osn-osun-grove.jpg', '/images/places/osn-osun-grove-2.jpg', '/images/places/osn-osun-grove-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ben-river-benue', 'River Benue at Makurdi', 'park', 'River', 'Makurdi', 'Benue', null, null, 7.7310, 8.5300,
  E'The wide Benue River at Makurdi, crossed by the city’s long bridges, and the reason Benue is called the food basket of the nation.\n\nWhat’s here\n• Riverbanks for walks and sunsets, best in the dry season\n• Boat rides on the river\n• Views of the Makurdi bridges\n\nBefore you go\nThe river runs fast in the rainy season: only go out with licensed boatmen and life jackets.\n\nSources\n• Wikivoyage: Makurdi\n• Kupi: Makurdi travel guide',
  array['River', 'Sunset', 'Boat rides', 'Benue']::text[], array['/images/places/ben-river-benue.jpg', '/images/places/ben-river-benue-2.jpg', '/images/places/ben-river-benue-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('ben-zaki-biam', 'Zaki Biam Market', 'market', 'Yam and farm market', 'Zaki Biam', 'Benue', null, null, null, null,
  E'A farming town east of Makurdi, known for its large rice farms and a big regional market where yams from across Benue are traded.\n\nBefore you go\nMarket days are the busiest; go early and bring cash.\n\nSources\n• Kupi: Makurdi travel guide\n• Syticks: Top Benue tourist attractions (2025)',
  array['Market', 'Yams', 'Farms', 'Benue']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('lag-atlantic-shrimpers', 'Atlantic Shrimpers', 'farm', 'Shrimp farm', 'Badagry', 'Lagos', null, null, null, null,
  E'A 160-hectare shrimp farm in Badagry, described as the largest in sub-Saharan Africa. It raises tiger shrimp from hatchery to processing and exports them under the Ayaba brand to Europe and North America.\n\nBefore you go\nIt is a working farm: visits are by arrangement with the company only.\n\nSources\n• The Fish Site: Latest state-of-the-art shrimp farm a boost to Nigeria\n• Farmer Akin Alabi on X: Atlantic Shrimpers, Badagry',
  array['Farm', 'Shrimp', 'Industry', 'Badagry']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('lag-dickem-farms', 'Dickem Farms', 'farm', 'Fish farm', 'Isashi', 'Lagos', '19 Dickem Farm Close, Waterworks Road, Isashi', 'https://dickemfarms.com/', null, null,
  E'A catfish farm on Waterworks Road, Isashi, with 32 ponds and its own fish-feed mill, said to be the largest fish farm in Lagos.\n\nWhat’s here\n• Fresh catfish\n• Fish feed and pond equipment\n• Training for new fish farmers\n\nBefore you go\nIt is a working farm: call ahead to buy or to arrange a visit.\n\nSources\n• BusinessDay: Lessons from Dickem Fish Farms’ success story\n• Dickem Farms (dickemfarms.com)',
  array['Farm', 'Catfish', 'Training', 'Isashi']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

-- ── Photo galleries (Wikimedia Commons; credits in the states SQL and below) ──
update public.cms_listings set photos = array['/images/places/abj-aso-rock.jpg', '/images/places/abj-aso-rock-2.jpg']::text[] where id = 'abj-aso-rock';
update public.cms_listings set photos = array['/images/places/abj-millennium-park.jpg', '/images/places/abj-millennium-park-2.jpg', '/images/places/abj-millennium-park-3.jpg']::text[] where id = 'abj-millennium-park';
update public.cms_listings set photos = array['/images/places/abj-jabi-lake.jpg', '/images/places/abj-jabi-lake-2.jpg', '/images/places/abj-jabi-lake-3.jpg']::text[] where id = 'abj-jabi-lake';
update public.cms_listings set photos = array['/images/places/abj-national-mosque.jpg', '/images/places/abj-national-mosque-2.jpg', '/images/places/abj-national-mosque-3.jpg', '/images/places/abj-national-mosque-4.jpg']::text[] where id = 'abj-national-mosque';
update public.cms_listings set photos = array['/images/places/abj-unity-fountain.jpg', '/images/places/abj-unity-fountain-2.jpg', '/images/places/abj-unity-fountain-3.jpg']::text[] where id = 'abj-unity-fountain';
update public.cms_listings set photos = array['/images/places/abj-city-gate.jpg', '/images/places/abj-city-gate-2.jpg', '/images/places/abj-city-gate-3.jpg', '/images/places/abj-city-gate-4.jpg']::text[] where id = 'abj-city-gate';
update public.cms_listings set photos = array['/images/places/abj-national-stadium.jpg', '/images/places/abj-national-stadium-2.jpg', '/images/places/abj-national-stadium-3.jpg']::text[] where id = 'abj-national-stadium';
update public.cms_listings set photos = array['/images/places/abj-wuse-market.jpg', '/images/places/abj-wuse-market-2.jpg', '/images/places/abj-wuse-market-3.jpg']::text[] where id = 'abj-wuse-market';
update public.cms_listings set photos = array['/images/places/abj-thought-pyramid.jpg', '/images/places/abj-thought-pyramid-2.jpg', '/images/places/abj-thought-pyramid-3.jpg']::text[] where id = 'abj-thought-pyramid';
update public.cms_listings set photos = array['/images/places/abj-usuma-dam.jpg', '/images/places/abj-usuma-dam-2.jpg', '/images/places/abj-usuma-dam-3.jpg', '/images/places/abj-usuma-dam-4.jpg']::text[] where id = 'abj-usuma-dam';
update public.cms_listings set photos = array['/images/places/abj-ushafa-pottery.jpg', '/images/places/abj-ushafa-pottery-2.jpg', '/images/places/abj-ushafa-pottery-3.jpg', '/images/places/abj-ushafa-pottery-4.jpg']::text[] where id = 'abj-ushafa-pottery';
update public.cms_listings set photos = array['/images/places/abj-zoo.jpg', '/images/places/abj-zoo-2.jpg', '/images/places/abj-zoo-3.jpg', '/images/places/abj-zoo-4.jpg']::text[] where id = 'abj-zoo';
update public.cms_listings set photos = array['/images/places/abj-transcorp-hilton.jpg', '/images/places/abj-transcorp-hilton-2.jpg', '/images/places/abj-transcorp-hilton-3.jpg']::text[] where id = 'abj-transcorp-hilton';
update public.cms_listings set photos = array['/images/places/ogn-olumo-rock.jpg', '/images/places/ogn-olumo-rock-2.jpg', '/images/places/ogn-olumo-rock-3.jpg', '/images/places/ogn-olumo-rock-4.jpg']::text[] where id = 'ogn-olumo-rock';
update public.cms_listings set photos = array['/images/places/ogn-ake-palace.jpg', '/images/places/ogn-ake-palace-2.jpg', '/images/places/ogn-ake-palace-3.jpg', '/images/places/ogn-ake-palace-4.jpg']::text[] where id = 'ogn-ake-palace';
update public.cms_listings set photos = array['/images/places/ogn-centenary-hall.jpg', '/images/places/ogn-centenary-hall-2.jpg', '/images/places/ogn-centenary-hall-3.jpg']::text[] where id = 'ogn-centenary-hall';
update public.cms_listings set photos = array['/images/places/ogn-itoku-adire.jpg', '/images/places/ogn-itoku-adire-2.jpg', '/images/places/ogn-itoku-adire-3.jpg', '/images/places/ogn-itoku-adire-4.jpg']::text[] where id = 'ogn-itoku-adire';
update public.cms_listings set photos = array['/images/places/ogn-oopl.jpg', '/images/places/ogn-oopl-2.jpg', '/images/places/ogn-oopl-3.jpg']::text[] where id = 'ogn-oopl';
update public.cms_listings set photos = array['/images/places/ogn-mko-stadium.jpg', '/images/places/ogn-mko-stadium-2.jpg', '/images/places/ogn-mko-stadium-3.jpg']::text[] where id = 'ogn-mko-stadium';
update public.cms_listings set photos = array['/images/places/ogn-ojude-oba.jpg', '/images/places/ogn-ojude-oba-2.jpg', '/images/places/ogn-ojude-oba-3.jpg', '/images/places/ogn-ojude-oba-4.jpg']::text[] where id = 'ogn-ojude-oba';
update public.cms_listings set photos = array['/images/places/ogn-awolowo-ikenne.jpg', '/images/places/ogn-awolowo-ikenne-2.jpg', '/images/places/ogn-awolowo-ikenne-3.jpg']::text[] where id = 'ogn-awolowo-ikenne';
update public.cms_listings set photos = array['/images/places/ogn-funaab-zoo.jpg', '/images/places/ogn-funaab-zoo-2.jpg', '/images/places/ogn-funaab-zoo-3.jpg']::text[] where id = 'ogn-funaab-zoo';
update public.cms_listings set photos = array['/images/places/oyo-cocoa-house.jpg', '/images/places/oyo-cocoa-house-2.jpg', '/images/places/oyo-cocoa-house-3.jpg', '/images/places/oyo-cocoa-house-4.jpg']::text[] where id = 'oyo-cocoa-house';
update public.cms_listings set photos = array['/images/places/oyo-agodi-gardens.jpg', '/images/places/oyo-agodi-gardens-2.jpg', '/images/places/oyo-agodi-gardens-3.jpg', '/images/places/oyo-agodi-gardens-4.jpg']::text[] where id = 'oyo-agodi-gardens';
update public.cms_listings set photos = array['/images/places/oyo-bowers-tower.jpg', '/images/places/oyo-bowers-tower-2.jpg']::text[] where id = 'oyo-bowers-tower';
update public.cms_listings set photos = array['/images/places/oyo-mapo-hall.jpg', '/images/places/oyo-mapo-hall-2.jpg', '/images/places/oyo-mapo-hall-3.jpg']::text[] where id = 'oyo-mapo-hall';
update public.cms_listings set photos = array['/images/places/oyo-ui-zoo.jpg', '/images/places/oyo-ui-zoo-2.jpg']::text[] where id = 'oyo-ui-zoo';
update public.cms_listings set photos = array['/images/places/oyo-museum-unity.jpg', '/images/places/oyo-museum-unity-2.jpg', '/images/places/oyo-museum-unity-3.jpg', '/images/places/oyo-museum-unity-4.jpg']::text[] where id = 'oyo-museum-unity';
update public.cms_listings set photos = array['/images/places/oyo-ado-awaye.jpg', '/images/places/oyo-ado-awaye-2.jpg', '/images/places/oyo-ado-awaye-3.jpg', '/images/places/oyo-ado-awaye-4.jpg']::text[] where id = 'oyo-ado-awaye';
update public.cms_listings set photos = array['/images/places/oyo-alaafin-palace.jpg', '/images/places/oyo-alaafin-palace-2.jpg', '/images/places/oyo-alaafin-palace-3.jpg']::text[] where id = 'oyo-alaafin-palace';
update public.cms_listings set photos = array['/images/places/oyo-lekan-salami.jpg', '/images/places/oyo-lekan-salami-2.jpg', '/images/places/oyo-lekan-salami-3.jpg', '/images/places/oyo-lekan-salami-4.jpg']::text[] where id = 'oyo-lekan-salami';
update public.cms_listings set photos = array['/images/places/oyo-liberty-stadium.jpg', '/images/places/oyo-liberty-stadium-2.jpg']::text[] where id = 'oyo-liberty-stadium';
update public.cms_listings set photos = array['/images/places/oyo-bodija-market.jpg', '/images/places/oyo-bodija-market-2.jpg', '/images/places/oyo-bodija-market-3.jpg', '/images/places/oyo-bodija-market-4.jpg']::text[] where id = 'oyo-bodija-market';
update public.cms_listings set photos = array['/images/places/oyo-eleyele-lake.jpg', '/images/places/oyo-eleyele-lake-2.jpg']::text[] where id = 'oyo-eleyele-lake';
update public.cms_listings set photos = array['/images/places/oyo-soun-palace.jpg', '/images/places/oyo-soun-palace-2.jpg']::text[] where id = 'oyo-soun-palace';
update public.cms_listings set photos = array['/images/places/tar-mambilla.jpg', '/images/places/tar-mambilla-2.jpg']::text[] where id = 'tar-mambilla';
update public.cms_listings set photos = array['/images/places/tar-kakara-tea.jpg', '/images/places/tar-kakara-tea-2.jpg', '/images/places/tar-kakara-tea-3.jpg']::text[] where id = 'tar-kakara-tea';
update public.cms_listings set photos = array['/images/places/tar-chappal-waddi.jpg', '/images/places/tar-chappal-waddi-2.jpg', '/images/places/tar-chappal-waddi-3.jpg']::text[] where id = 'tar-chappal-waddi';
update public.cms_listings set photos = array['/images/places/tar-gashaka-gumti.jpg', '/images/places/tar-gashaka-gumti-2.jpg', '/images/places/tar-gashaka-gumti-3.jpg']::text[] where id = 'tar-gashaka-gumti';
update public.cms_listings set photos = array['/images/places/tar-ngel-nyaki.jpg', '/images/places/tar-ngel-nyaki-2.jpg']::text[] where id = 'tar-ngel-nyaki';
update public.cms_listings set photos = array['/images/places/tar-jolly-nyame.jpg', '/images/places/tar-jolly-nyame-2.jpg']::text[] where id = 'tar-jolly-nyame';

notify pgrst, 'reload schema';
