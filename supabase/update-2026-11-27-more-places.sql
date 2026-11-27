-- 27 November 2026. Safe to re-run. More places: Farin Ruwa and Kwa falls, Riyom Rock, Ngwo Pine Forest, Ibeno Beach,
-- Oguta Lake, Gobarau Minaret and the Emir's Palace in Kano, each with why to visit and sources.

-- ── New places ──
-- photo nas-farin-ruwa: Talesbyprisca (CC BY-SA 4.0), Wikimedia Commons: Farin Ruwa Falls.jpg
-- photo nas-farin-ruwa-2: Jeremy Weate (CC BY 2.0), Wikimedia Commons: Farin Ruwa (5174524384).jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('nas-farin-ruwa', 'Farin Ruwa Falls', 'attraction', 'Waterfall', 'Wamba', 'Nasarawa', null, null, null, null,
  E'One of the highest waterfalls in Nigeria, about 150 metres, where water from the Jos Plateau drops into the Massange area of Nasarawa. “Farin Ruwa” means white water in Hausa.\n\nWhy you should visit\n• A 150-metre fall of white water off the edge of the plateau\n• Wild hills and forest far from any crowd\n• At its most powerful from March to November\n\nBefore you go\nIt is about two hours on rough dirt roads after Wamba: hire a local guide, and go in a sturdy car.\n\nSources\n• Farin Ruwa Falls, Wikipedia\n• The News Chronicle: Things you probably didn’t know about Farin Ruwa Falls',
  array['Waterfall', 'Adventure', 'Nature', 'Nasarawa']::text[], array['/images/places/nas-farin-ruwa.jpg', '/images/places/nas-farin-ruwa-2.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo crs-kwa-falls: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Kwa Falls Calabar 22.jpg
-- photo crs-kwa-falls-2: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Kwa Falls Calabar 32.jpg
-- photo crs-kwa-falls-3: MediaMOF (CC BY-SA 4.0), Wikimedia Commons: Kwa Falls Calabar 18.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('crs-kwa-falls', 'Kwa Falls', 'attraction', 'Waterfall', 'Cross River National Park', 'Cross River', null, null, null, null,
  E'A waterfall of about 20 to 25 metres in the rainforest of the Cross River National Park, reached by more than 200 steps down through the trees.\n\nWhy you should visit\n• Rainforest all around and a fall into a deep gorge\n• About 234 steps down to the water\n• An easy trip from Calabar\n\nSources\n• Wander with Wonder: Natural wonders of Nigeria\n• Cross River State, Wikipedia',
  array['Waterfall', 'Rainforest', 'Nature', 'Cross River']::text[], array['/images/places/crs-kwa-falls.jpg', '/images/places/crs-kwa-falls-2.jpg', '/images/places/crs-kwa-falls-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo plt-riyom: Kabiru123 (CC BY-SA 4.0), Wikimedia Commons: Riyom rock formation, Nigeria.jpg
-- photo plt-riyom-2: Hamzabash (CC BY-SA 4.0), Wikimedia Commons: Riyom rock formation, Jos.jpg
-- photo plt-riyom-3: Kabiru123 (CC BY-SA 4.0), Wikimedia Commons: Riyom rock formation.jpg
-- photo plt-riyom-4: Dotun55 (CC BY-SA 4.0), Wikimedia Commons: Riyom Rock.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('plt-riyom', 'Riyom Rock', 'attraction', 'Rock formation', 'Riyom', 'Plateau', null, null, null, null,
  E'Giant granite boulders stacked against the sky near Jos, one of the most photographed sights on the Plateau.\n\nWhy you should visit\n• Huge boulders balanced on top of each other\n• Sunsets and wide views over the Jos Plateau\n\nSources\n• Wander with Wonder: Natural wonders of Nigeria\n• Plateau State, Wikipedia',
  array['Rocks', 'Views', 'Photos', 'Plateau']::text[], array['/images/places/plt-riyom.jpg', '/images/places/plt-riyom-2.jpg', '/images/places/plt-riyom-3.jpg', '/images/places/plt-riyom-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo enu-ngwo: Gloria Ukata A. (CC BY-SA 4.0), Wikimedia Commons: Unlonely Trees1.jpg
-- photo enu-ngwo-2: Cyril Okeke (CC BY-SA 4.0), Wikimedia Commons: Ngwo Pine Forest Enugu.jpg
-- photo enu-ngwo-3: Cyril Okeke (CC BY-SA 4.0), Wikimedia Commons: Ngwo Pine Forest Ngwo Enugu.jpg
-- photo enu-ngwo-4: Dotun55 (CC BY-SA 4.0), Wikimedia Commons: Ngwo pine forest.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('enu-ngwo', 'Ngwo Pine Forest', 'park', 'Forest', 'Ngwo', 'Enugu', null, null, null, null,
  E'Tall pines and patches of rainforest on the Ngwo Hills above Enugu, with a cave and a waterfall hidden in the woods.\n\nWhy you should visit\n• Rows of tall pines, rare in Nigeria\n• A cave and a waterfall to find in the forest\n• Cool shade and quiet minutes from Enugu\n\nSources\n• Ngwo Pine forest, Wikipedia',
  array['Forest', 'Cave', 'Nature', 'Enugu']::text[], array['/images/places/enu-ngwo.jpg', '/images/places/enu-ngwo-2.jpg', '/images/places/enu-ngwo-3.jpg', '/images/places/enu-ngwo-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo akw-ibeno: Sosoconnect (CC BY-SA 4.0), Wikimedia Commons: IBENO BEACH 03.jpg
-- photo akw-ibeno-2: Ogooluwa Emmanuel (CC BY-SA 4.0), Wikimedia Commons: Ibeno Sunset.jpg
-- photo akw-ibeno-3: GodswillSE (CC BY 4.0), Wikimedia Commons: Endless Horizon at Ibeno Beach – Wiki Loves Earth.jpg
-- photo akw-ibeno-4: Sosoconnect (CC BY-SA 4.0), Wikimedia Commons: IBENO BEACH 02.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('akw-ibeno', 'Ibeno Beach', 'beach', 'Beach', 'Ibeno', 'Akwa Ibom', null, null, null, null,
  E'Described as the longest sandy beach in West Africa, stretching for tens of kilometres (sources give 30 to 45) from Ibeno towards James Town on the Atlantic.\n\nWhy you should visit\n• Kilometres of wide, open sand\n• Atlantic sunsets\n• Room to walk for hours without the crowds\n\nSources\n• Ibeno Beach, Wikipedia\n• Trendsenstylez: 30 most popular beaches in Nigeria',
  array['Beach', 'Sunset', 'Nature', 'Akwa Ibom']::text[], array['/images/places/akw-ibeno.jpg', '/images/places/akw-ibeno-2.jpg', '/images/places/akw-ibeno-3.jpg', '/images/places/akw-ibeno-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo imo-oguta: Iwuala Lucy (CC BY-SA 4.0), Wikimedia Commons: A panoramic view of the Oguta Lake.jpg
-- photo imo-oguta-2: Dolphyb (CC BY-SA 4.0), Wikimedia Commons: Oguta Lake 01.jpg
-- photo imo-oguta-3: Dolphyb (CC BY-SA 4.0), Wikimedia Commons: Oguta Lake 15.jpg
-- photo imo-oguta-4: Dolphyb (CC BY-SA 4.0), Wikimedia Commons: Oguta Lake (2).jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('imo-oguta', 'Oguta Lake', 'park', 'Lake', 'Oguta', 'Imo', null, null, null, null,
  E'A long lake in Oguta, formed where the lower Njaba River was dammed, the largest natural lake in the state and a place of boats, fishing and quiet water.\n\nWhy you should visit\n• Boat rides on the lake\n• Fishing canoes and lakeside life\n• Calm water and wide skies for photos\n\nSources\n• Oguta Lake, Wikipedia',
  array['Lake', 'Boat rides', 'Nature', 'Imo']::text[], array['/images/places/imo-oguta.jpg', '/images/places/imo-oguta-2.jpg', '/images/places/imo-oguta-3.jpg', '/images/places/imo-oguta-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo kat-gobarau: Derric Evans (Public domain), Wikimedia Commons: Gobarau Minaret Katsina.JPG
-- photo kat-gobarau-2: WeirdmaskmanNG (CC BY-SA 4.0), Wikimedia Commons: Gobarau Minaret, Katsina city.jpg
-- photo kat-gobarau-3: WeirdmaskmanNG (CC BY-SA 4.0), Wikimedia Commons: Gobarau Minaret, katsina II.jpg
-- photo kat-gobarau-4: WeirdmaskmanNG (CC BY-SA 4.0), Wikimedia Commons: Gobarau Minaret stairs.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kat-gobarau', 'Gobarau Minaret', 'heritage', 'Historic minaret', 'Katsina', 'Katsina', null, null, null, null,
  E'A 15-metre mud-brick minaret in the centre of Katsina, part of a mosque dated to between the 15th and 19th centuries, and a symbol of the city’s long history of learning.\n\nWhy you should visit\n• A tower of traditional Hausa mud architecture\n• A landmark of old Katsina, once a great centre of trade and scholarship\n\nSources\n• Gobarau Minaret, Wikipedia',
  array['Heritage', 'Architecture', 'History', 'Katsina']::text[], array['/images/places/kat-gobarau.jpg', '/images/places/kat-gobarau-2.jpg', '/images/places/kat-gobarau-3.jpg', '/images/places/kat-gobarau-4.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
-- photo kno-gidan-rumfa: Ikeme Uchechukwu Sixtus (CC BY-SA 4.0), Wikimedia Commons: Gidan Rumfa- Emir Palace Kano.jpg
-- photo kno-gidan-rumfa-2: Muktee1494 (CC BY 4.0), Wikimedia Commons: Emires palace Kano 11.jpg
-- photo kno-gidan-rumfa-3: Jonathan Riddell; Flickr User: jriddell; https://www.flickr. (CC BY-SA 2.0), Wikimedia Commons: Gate to the Gidan Rumfa (2009) in Kano, Nigeria..jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kno-gidan-rumfa', 'Emir’s Palace, Kano (Gidan Rumfa)', 'culture', 'Palace', 'Kano', 'Kano', null, null, null, null,
  E'The palace of the Emir of Kano, first built in the late 15th century and added to over the centuries, with grand gates in the old city.\n\nWhy you should visit\n• Grand Hausa gates and walls in the heart of old Kano\n• More than 500 years of royal history\n• Near Gidan Makama Museum and the Kofar Mata dye pits\n\nBefore you go\nIt is a working palace: visits inside are by permission.\n\nSources\n• Gidan Rumfa, Wikipedia',
  array['Palace', 'Architecture', 'History', 'Kano']::text[], array['/images/places/kno-gidan-rumfa.jpg', '/images/places/kno-gidan-rumfa-2.jpg', '/images/places/kno-gidan-rumfa-3.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

notify pgrst, 'reload schema';
