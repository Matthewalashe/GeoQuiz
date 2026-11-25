-- 25 November 2026. Safe to re-run. Photos for places that had none, from OTHER PEOPLE'S pictures:
-- Google Maps contributors, booking sites, travel blogs and the press. Each checked by eye to be the actual place,
-- but the photographers have not licensed them to Wanda. Run this only if you accept that, or replace them over time.
-- Only fills places that still have no photo.

-- Abvic Executive Hotel (Ikorodu): Google Maps verified (Bakery Bus Stop Oke-Eletu, Ijede Rd)
update public.cms_listings set photos = array['/images/places/osm-w776523033.jpg'] where id = 'osm-w776523033' and coalesce(array_length(photos, 1), 0) = 0;
-- Four Points by Sheraton (Oniru): Booking CDN 2026 exterior (Plot 9/10 Oniru)
update public.cms_listings set photos = array['/images/places/osm-w567150464.jpg'] where id = 'osm-w567150464' and coalesce(array_length(photos, 1), 0) = 0;
-- Golden Tulip Essential Airport Hotel (Oshodi): Google Maps verified (40/42 Airport Rd, Oshodi)
update public.cms_listings set photos = array['/images/places/osm-w560564784.jpg'] where id = 'osm-w560564784' and coalesce(array_length(photos, 1), 0) = 0;
-- Golden Tulip Suites (Oniru): Klook 2025 official property gallery (Golden Tulip Oniru Suites)
update public.cms_listings set photos = array['/images/places/osm-w625645028.jpg'] where id = 'osm-w625645028' and coalesce(array_length(photos, 1), 0) = 0;
-- Protea Hotel Ikeja Select (Oregun): Trip.com 2026 exterior (Assibifi Rd, Oregun)
update public.cms_listings set photos = array['/images/places/osm-w568367639.jpg'] where id = 'osm-w568367639' and coalesce(array_length(photos, 1), 0) = 0;
-- Protea Hotel Kuramo Waters (Oniru): TheVendry 4K exterior (Kuramo Waters Close, Oniru)
update public.cms_listings set photos = array['/images/places/osm-w567150467.jpg'] where id = 'osm-w567150467' and coalesce(array_length(photos, 1), 0) = 0;
-- Radisson Blu Ikeja: TortoisePath 2026 aerial (38/40 Isaac John St, Ikeja GRA)
update public.cms_listings set photos = array['/images/places/osm-w568367622.jpg'] where id = 'osm-w568367622' and coalesce(array_length(photos, 1), 0) = 0;
-- Sheraton Lagos (Ikeja GRA): ToHotel 2026 facade (30 Mobolaji Bank-Anthony Way)
update public.cms_listings set photos = array['/images/places/osm-w568367630.jpg'] where id = 'osm-w568367630' and coalesce(array_length(photos, 1), 0) = 0;
-- Suru Express Hotel, Surulere: Booking CDN 2026 interior (Plot 104 Muritala Animashaun Close)
update public.cms_listings set photos = array['/images/places/stay-suru-express-surulere.jpg'] where id = 'stay-suru-express-surulere' and coalesce(array_length(photos, 1), 0) = 0;
-- Africaworks: Devs.com.ng verified Lagos lounge (16 Idowu Martins St, VI)
update public.cms_listings set photos = array['/images/places/work-africaworks.jpg'] where id = 'work-africaworks' and coalesce(array_length(photos, 1), 0) = 0;
-- Cre8 Space: Coworker verified Lagos workspace (6 Agoro Odiyan, VI)
update public.cms_listings set photos = array['/images/places/work-cre8.jpg'] where id = 'work-cre8' and coalesce(array_length(photos, 1), 0) = 0;
-- Hub One (Yaba): CoworkBooking verified Hub One interior (Yaba)
update public.cms_listings set photos = array['/images/places/work-hub-one.jpg'] where id = 'work-hub-one' and coalesce(array_length(photos, 1), 0) = 0;
-- Impact Hub Lagos: Google Maps verified (Ikoyi)
update public.cms_listings set photos = array['/images/places/work-impact-hub.jpg'] where id = 'work-impact-hub' and coalesce(array_length(photos, 1), 0) = 0;
-- LeadSpace Yaba: Google Maps verified (366 Murtala Muhammed Way, Yaba)
update public.cms_listings set photos = array['/images/places/work-leadspace.jpg'] where id = 'work-leadspace' and coalesce(array_length(photos, 1), 0) = 0;
-- Regus Mansard Place: Google Maps verified (Mansard Place, Bishop Aboyade Cole, VI)
update public.cms_listings set photos = array['/images/places/work-regus-vi.jpg'] where id = 'work-regus-vi' and coalesce(array_length(photos, 1), 0) = 0;
-- The BUNKer (Lekki): Google Maps verified (24B Bashorun Okusanya, Lekki Phase 1)
update public.cms_listings set photos = array['/images/places/work-bunker.jpg'] where id = 'work-bunker' and coalesce(array_length(photos, 1), 0) = 0;
-- WorkBox: Google Maps verified (10 Ojora Close, VI)
update public.cms_listings set photos = array['/images/places/work-workbox.jpg'] where id = 'work-workbox' and coalesce(array_length(photos, 1), 0) = 0;
-- Dr. Oluyomi Abayomi Finnih Park: Google Maps verified gate signage (Oregun/Allen Link Rd, Ikeja)
update public.cms_listings set photos = array['/images/places/park-finnih.jpg'] where id = 'park-finnih' and coalesce(array_length(photos, 1), 0) = 0;
-- Encourage Park (Ikoyi): Placestotour 2026 skatepark daytime view (Osborne, Ikoyi)
update public.cms_listings set photos = array['/images/places/park-encourage.jpg'] where id = 'park-encourage' and coalesce(array_length(photos, 1), 0) = 0;
-- Ikorodu Recreational Park: Google Maps verified (Ikorodu)
update public.cms_listings set photos = array['/images/places/park-ikorodu.jpg'] where id = 'park-ikorodu' and coalesce(array_length(photos, 1), 0) = 0;
-- Infinity Park (Yaba): Google Maps verified LASPARK Jibowu Recreational Park
update public.cms_listings set photos = array['/images/places/park-infinity.jpg'] where id = 'park-infinity' and coalesce(array_length(photos, 1), 0) = 0;
-- JJT Park (Alausa): TortoisePath 2026 wide view (Alausa, Ikeja)
update public.cms_listings set photos = array['/images/places/park-jjt.jpg'] where id = 'park-jjt' and coalesce(array_length(photos, 1), 0) = 0;
-- Coscharis Motors: Google Maps verified signage (KM 32 Lekki-Epe Expy, Awoyaya)
update public.cms_listings set photos = array['/images/places/car-coscharis.jpg'] where id = 'car-coscharis' and coalesce(array_length(photos, 1), 0) = 0;
-- Elizade (Toyota): Google Maps verified (322A Ikorodu Rd, Maryland)
update public.cms_listings set photos = array['/images/places/car-elizade.jpg'] where id = 'car-elizade' and coalesce(array_length(photos, 1), 0) = 0;
-- Kia Showroom (Victoria Island): Google Maps verified (308 Adeola Odeku St, VI)
update public.cms_listings set photos = array['/images/places/car-kia-vi.jpg'] where id = 'car-kia-vi' and coalesce(array_length(photos, 1), 0) = 0;
-- Nissan Showroom (Victoria Island): Google Maps verified Nissan showroom (VI)
update public.cms_listings set photos = array['/images/places/car-nissan-vi.jpg'] where id = 'car-nissan-vi' and coalesce(array_length(photos, 1), 0) = 0;
-- Stallion Motors: Google Maps verified (270 Ajose Adeogun St, VI)
update public.cms_listings set photos = array['/images/places/car-stallion.jpg'] where id = 'car-stallion' and coalesce(array_length(photos, 1), 0) = 0;
-- Digital Realty LOS2: Nigerian Data Centre facility exterior
update public.cms_listings set photos = array['/images/places/dc-digital-realty.jpg'] where id = 'dc-digital-realty' and coalesce(array_length(photos, 1), 0) = 0;
-- Equinix MDXi Lekki: Google Maps verified Equinix Lagos (Chief Chuks Ikokwu St, Lekki)
update public.cms_listings set photos = array['/images/places/dc-mdxi.jpg'] where id = 'dc-mdxi' and coalesce(array_length(photos, 1), 0) = 0;
-- Kasi Cloud Lekki: TechCabal 2026 aerial campus (Lekki)
update public.cms_listings set photos = array['/images/places/dc-kasi.jpg'] where id = 'dc-kasi' and coalesce(array_length(photos, 1), 0) = 0;
-- OADC Lagos: Google Maps verified OADC LOS1 (Lekki Peninsula II)
update public.cms_listings set photos = array['/images/places/dc-oadc.jpg'] where id = 'dc-oadc' and coalesce(array_length(photos, 1), 0) = 0;
-- Rack Centre: 2026 aerial campus (18 Jagal Close, Oregun)
update public.cms_listings set photos = array['/images/places/dc-rack.jpg'] where id = 'dc-rack' and coalesce(array_length(photos, 1), 0) = 0;
-- Ikorodu BRT Terminal: Google Maps verified LAMATA Ikorodu BRT terminal
update public.cms_listings set photos = array['/images/places/ik-bus-terminal.jpg'] where id = 'ik-bus-terminal' and coalesce(array_length(photos, 1), 0) = 0;
-- Ikorodu Ferry Terminal: Google Maps verified gate signage (Ikorodu Ferry Terminal)
update public.cms_listings set photos = array['/images/places/ik-ferry-terminal.jpg'] where id = 'ik-ferry-terminal' and coalesce(array_length(photos, 1), 0) = 0;
-- Omu Resort: Omu Resort waterpark (Bogije, Ibeju-Lekki)
update public.cms_listings set photos = array['/images/places/fun-omu.jpg'] where id = 'fun-omu' and coalesce(array_length(photos, 1), 0) = 0;
-- Upbeat Recreation Centre: Upbeat trampoline hall (11 Admiralty Rd, Lekki Phase 1)
update public.cms_listings set photos = array['/images/places/fun-upbeat.jpg'] where id = 'fun-upbeat' and coalesce(array_length(photos, 1), 0) = 0;
-- Glendora Books: Google Maps verified storefront (Ikeja City Mall, Alausa)
update public.cms_listings set photos = array['/images/places/book-glendora.jpg'] where id = 'book-glendora' and coalesce(array_length(photos, 1), 0) = 0;
-- Jazzhole: NYTimes 2026 feature interior (168 Awolowo Rd, Ikoyi)
update public.cms_listings set photos = array['/images/places/book-jazzhole.jpg'] where id = 'book-jazzhole' and coalesce(array_length(photos, 1), 0) = 0;
-- Roving Heights: Google Maps verified storefront (28 Ogunlana Dr, Surulere)
update public.cms_listings set photos = array['/images/places/book-roving-heights.jpg'] where id = 'book-roving-heights' and coalesce(array_length(photos, 1), 0) = 0;
-- Alliance Française: Architectural exterior photo (Mike Adenuga Centre, Osborne Rd, Ikoyi)
update public.cms_listings set photos = array['/images/places/cul-alliance.jpg'] where id = 'cul-alliance' and coalesce(array_length(photos, 1), 0) = 0;
-- British Council: Google Maps verified interior (20 Thompson Ave, Ikoyi)
update public.cms_listings set photos = array['/images/places/cul-british-council.jpg'] where id = 'cul-british-council' and coalesce(array_length(photos, 1), 0) = 0;
-- John Randle Centre: Exterior facade (Onikan, Lagos Island)
update public.cms_listings set photos = array['/images/places/fun-john-randle.jpg'] where id = 'fun-john-randle' and coalesce(array_length(photos, 1), 0) = 0;
-- Eko Atlantic City: PropertyAccess 2026 aerial view (Victoria Island)
update public.cms_listings set photos = array['/images/places/fun-eko-atlantic.jpg'] where id = 'fun-eko-atlantic' and coalesce(array_length(photos, 1), 0) = 0;
-- Lekki-Ikoyi Link Bridge: Aerial twilight cable-stayed bridge (Lekki–Ikoyi)
update public.cms_listings set photos = array['/images/places/see-link-bridge.jpg'] where id = 'see-link-bridge' and coalesce(array_length(photos, 1), 0) = 0;
-- Old Lagos Island Walk: Google Maps verified Tinubu Square & Broad St heritage zone
update public.cms_listings set photos = array['/images/places/see-old-lagos-walk.jpg'] where id = 'see-old-lagos-walk' and coalesce(array_length(photos, 1), 0) = 0;
-- Hard Rock Cafe: Google Maps verified entrance (Landmark Village, Oniru)
update public.cms_listings set photos = array['/images/places/osm-w482055903.jpg'] where id = 'osm-w482055903' and coalesce(array_length(photos, 1), 0) = 0;
-- Labule Lekki: Google Maps verified exterior (3A Admiralty Rd, Lekki Phase 1)
update public.cms_listings set photos = array['/images/places/food-labule-lekki.jpg'] where id = 'food-labule-lekki' and coalesce(array_length(photos, 1), 0) = 0;
-- Labule Ogudu: Google Maps verified storefront signage (42A Ogudu Rd, Ogudu GRA)
update public.cms_listings set photos = array['/images/places/food-labule-ogudu.jpg'] where id = 'food-labule-ogudu' and coalesce(array_length(photos, 1), 0) = 0;
-- Leisure Sports Paintball: Google Maps verified arena & players (39 Kusenla Rd, Ikate)
update public.cms_listings set photos = array['/images/places/fun-leisure-paintball.jpg'] where id = 'fun-leisure-paintball' and coalesce(array_length(photos, 1), 0) = 0;
-- Gani Fawehinmi Library: Google Maps verified signage (15 Otunba Jobi Fele Way, Agidingbi)
update public.cms_listings set photos = array['/images/places/lib-gani.jpg'] where id = 'lib-gani' and coalesce(array_length(photos, 1), 0) = 0;
-- Ikeja Secretariat Library: Old Secretariat Ikeja Lagos State Library Board signage & shelves
update public.cms_listings set photos = array['/images/places/lib-ikeja-secretariat.jpg'] where id = 'lib-ikeja-secretariat' and coalesce(array_length(photos, 1), 0) = 0;
-- Guinness Nigeria: Guinness Ikeja headquarters entrance (Oba Akran Ave)
update public.cms_listings set photos = array['/images/places/hq-guinness.jpg'] where id = 'hq-guinness' and coalesce(array_length(photos, 1), 0) = 0;
-- Nestlé Nigeria: Google Maps verified HQ signage (22/24 Industrial Ave, Ilupeju)
update public.cms_listings set photos = array['/images/places/hq-nestle.jpg'] where id = 'hq-nestle' and coalesce(array_length(photos, 1), 0) = 0;
-- Little Saints Orphanage (Boys - Akowonjo): Google Maps verified gate signboard (10 Ayinde Bisi Close, Dopemu/Akowonjo)
update public.cms_listings set photos = array['/images/places/home-little-saints-boys.jpg'] where id = 'home-little-saints-boys' and coalesce(array_length(photos, 1), 0) = 0;
-- Little Saints Orphanage (Girls and Babies - Abule Egba): Google Maps verified building (149 Ekoro Rd, Abule Egba)
update public.cms_listings set photos = array['/images/places/home-little-saints-girls.jpg'] where id = 'home-little-saints-girls' and coalesce(array_length(photos, 1), 0) = 0;
-- Premier Hub: Google Maps verified exterior (1B Birrel Ave, Onike, Yaba)
update public.cms_listings set photos = array['/images/places/hub-premier.jpg'] where id = 'hub-premier' and coalesce(array_length(photos, 1), 0) = 0;
-- Fitness Factory: Google Maps verified gym floor (Ikoyi/Oniru)
update public.cms_listings set photos = array['/images/places/gym-fitness-factory.jpg'] where id = 'gym-fitness-factory' and coalesce(array_length(photos, 1), 0) = 0;
-- LUTH: LUTH monument entrance (Idi-Araba)
update public.cms_listings set photos = array['/images/places/fac-luth.jpg'] where id = 'fac-luth' and coalesce(array_length(photos, 1), 0) = 0;
-- Murtala Muhammed Airport: Google Maps verified international terminal & control tower (Ikeja)
update public.cms_listings set photos = array['/images/places/air-mmia.jpg'] where id = 'air-mmia' and coalesce(array_length(photos, 1), 0) = 0;
-- ÒRÍKÌ Spa, The Bloc Ikate: Google Maps verified reception & ORIKI wall (The Bloc, 70 Kusenla Rd, Ikate)
update public.cms_listings set photos = array['/images/places/fun-oriki-ikate.jpg'] where id = 'fun-oriki-ikate' and coalesce(array_length(photos, 1), 0) = 0;
-- Teslim Balogun Stadium: Google Maps verified full stadium bowl aerial (Surulere)
update public.cms_listings set photos = array['/images/places/spt-teslim.jpg'] where id = 'spt-teslim' and coalesce(array_length(photos, 1), 0) = 0;

notify pgrst, 'reload schema';
