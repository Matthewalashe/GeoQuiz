-- 27 November 2026. Safe to re-run. Crafts: Dada Pottery in Ilorin and Oyo's calabash carvers, with stories and sources.

-- ── New places ──
-- photo kwr-dada-pottery: Abdulmajeed Isiaq (CC BY-SA 4.0), Wikimedia Commons: Dada pottery 02.jpg
-- photo kwr-dada-pottery-2: Sulyman Abdussamad (CC BY-SA 4.0), Wikimedia Commons: .Potter at work at dada pottery, Ilorin, Kwara state.jpg
-- photo kwr-dada-pottery-3: Coinkwara (CC BY-SA 4.0), Wikimedia Commons: Dada Pottery Site, Kwara State.jpg
-- photo kwr-dada-pottery-4: Abdurrazaq A.F.O (CC BY-SA 4.0), Wikimedia Commons: Dada pottery Ilorin.jpg
-- photo kwr-dada-pottery-5: James Moore200 (CC BY-SA 4.0), Wikimedia Commons: Picture of moulded clay for cooking at Dada Pottery Ilorin.jpg
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('kwr-dada-pottery', 'Dada Pottery, Okelele', 'culture', 'Pottery village', 'Okelele, Ilorin', 'Kwara', null, null, null, null,
  E'A pottery village in the Okelele quarter of Ilorin, where more than a hundred women shape cooking pots, water jars and incense burners by hand and fire them in the open, a craft said to be as old as Ilorin itself.\n\nThe story\nThe women of Dada work as one community under an elder, the matriarch, and pass the craft from mother to daughter. They don’t use a wheel: each pot is shaped by hand over a mould, an older pot, then dried in the sun and fired in open bonfires.\n\nWhat’s here\n• Potters at work, shaping and firing\n• Yards full of pots, jars and burners to buy\n\nPrices\n• Visitors pay a small “Owo Iya”, the matriarch’s levy, on arrival\n\nBefore you go\nGreet the matriarch first: visits and questions go through her. The rainy season slows the work, as the pots need sun to dry.\n\nSources\n• Folu Oyefeso: Exploring the potentials of clay in Dada Pottery village, Ilorin\n• Ilorin.info: Dada Pottery, where women potters hold sway\n• Unravelling Nigeria: Pots of gold (2017)',
  array['Pottery', 'Crafts', 'Made in Nigeria', 'Ilorin']::text[], array['/images/places/kwr-dada-pottery.jpg', '/images/places/kwr-dada-pottery-2.jpg', '/images/places/kwr-dada-pottery-3.jpg', '/images/places/kwr-dada-pottery-4.jpg', '/images/places/kwr-dada-pottery-5.jpg']::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';
insert into public.cms_listings (id, name, category, subcategory, area, state, address, website, lat, lng, description, tags, photos, status)
values ('oyo-calabash-carvers', 'Oyo Calabash Carvers', 'culture', 'Calabash carvers', 'Oyo', 'Oyo', null, null, null, null,
  E'Oyo town’s calabash carvers, who scrape, carve and burn patterns into gourds by hand, and make sekere rattles, bata and talking drums too.\n\nThe story\nThe carvers trace their craft back to Oyo-Ile, the capital of the old Oyo Empire, and still keep an association of their own. Plastic bowls have taken the calabash out of most kitchens, so today the carvings are mostly made for decoration, music and ceremonies.\n\nWhat’s here\n• Carved and burned calabashes\n• Sekere rattles and drums from the makers\n\nBefore you go\nAsk in Oyo town for the carvers’ association; they work from family compounds rather than shops.\n\nSources\n• Funke Osae-Brown: The aesthetic in the craft of the Afingba (2008)\n• Horniman Museum: Scraping the calabash, Oyo\n• Iroko: The talking drum, the basics',
  array['Calabash', 'Drums', 'Crafts', 'Oyo']::text[], array[]::text[], 'published')
on conflict (id) do update set name = excluded.name, category = excluded.category, subcategory = excluded.subcategory, area = excluded.area, state = excluded.state,
  address = excluded.address, website = excluded.website, lat = excluded.lat, lng = excluded.lng, description = excluded.description, tags = excluded.tags, photos = excluded.photos, status = 'published';

notify pgrst, 'reload schema';
