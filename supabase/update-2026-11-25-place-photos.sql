-- 25 November 2026. Safe to re-run. Photos for places that had none, from the place's own website,
-- government portals (LASPARK) or Wikimedia Commons. Each checked by eye to be the actual place.
-- Only fills places that still have no photo.

-- Airoyal Hotel (Ikorodu): Official website (airoyalhotel.com)
update public.cms_listings set photos = array['/images/places/stay-airoyal-ikorodu.jpg'] where id = 'stay-airoyal-ikorodu' and coalesce(array_length(photos, 1), 0) = 0;
-- Legend Hotel Lagos Airport (Oshodi): Curio Collection by Hilton (Lagos Airport)
update public.cms_listings set photos = array['/images/places/osm-w629564941.jpg'] where id = 'osm-w629564941' and coalesce(array_length(photos, 1), 0) = 0;
-- Radisson Hotel Ikeja: Official Radisson site (42/44 Isaac John St, Ikeja GRA)
update public.cms_listings set photos = array['/images/places/osm-w568367623.jpg'] where id = 'osm-w568367623' and coalesce(array_length(photos, 1), 0) = 0;
-- Ndubuisi Kanu Park: Official LASPARK portal (Alausa, Ikeja)
update public.cms_listings set photos = array['/images/places/park-ndubuisi.jpg'] where id = 'park-ndubuisi' and coalesce(array_length(photos, 1), 0) = 0;
-- Peace Park (Ketu): Wikimedia Commons 2024 (11808x5184, Ketu/Ojota)
update public.cms_listings set photos = array['/images/places/park-peace.jpg'] where id = 'park-peace' and coalesce(array_length(photos, 1), 0) = 0;
-- Rafiu Jafojo Park (Alimosho): Official LASPARK portal (Shasha, Alimosho)
update public.cms_listings set photos = array['/images/places/park-jafojo.jpg'] where id = 'park-jafojo' and coalesce(array_length(photos, 1), 0) = 0;
-- Hyundai Showroom (Victoria Island): Hyundai Nigeria showroom exterior
update public.cms_listings set photos = array['/images/places/car-hyundai-vi.jpg'] where id = 'car-hyundai-vi' and coalesce(array_length(photos, 1), 0) = 0;
-- Porsche Showroom (Victoria Island): Official Stallion Group 4.6K (180 Kofo Abayomi St, VI)
update public.cms_listings set photos = array['/images/places/car-porsche-vi.jpg'] where id = 'car-porsche-vi' and coalesce(array_length(photos, 1), 0) = 0;
-- Dream Park and Gardens: Official Dream Park & Cinemas facade (Itamaga, Ikorodu)
update public.cms_listings set photos = array['/images/places/ik-dream-park.jpg'] where id = 'ik-dream-park' and coalesce(array_length(photos, 1), 0) = 0;
-- Ouida Books: Official website (ouidalagos.com, 34 Ajanaku St, Opebi)
update public.cms_listings set photos = array['/images/places/book-ouida.jpg'] where id = 'book-ouida' and coalesce(array_length(photos, 1), 0) = 0;
-- Patabah Books: Official website (patabah.com, Adeniran Ogunsanya Mall)
update public.cms_listings set photos = array['/images/places/book-patabah.jpg'] where id = 'book-patabah' and coalesce(array_length(photos, 1), 0) = 0;
-- Cathedral Church of Christ, Marina: Wikimedia Commons full facade (Marina, Lagos Island)
update public.cms_listings set photos = array['/images/places/see-cathedral-marina.jpg'] where id = 'see-cathedral-marina' and coalesce(array_length(photos, 1), 0) = 0;
-- Laughtercave: Official @LaughterCave_ audience banner (Ikoyi Plaza)
update public.cms_listings set photos = array['/images/places/fun-laughtercave.jpg'] where id = 'fun-laughtercave' and coalesce(array_length(photos, 1), 0) = 0;

notify pgrst, 'reload schema';
