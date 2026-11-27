-- 27 November 2026. Safe to re-run. "Why you should visit" for places: the sights, the photos worth taking and
-- what you get from going, drawn from each place's researched listing. Added right after the intro, once.
-- Run after the other 27 November place SQL files.

update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Stand where Nigeria became independent at midnight on 1 October 1960\n• The stone horses, the grandstands and the Independence Obelisk, restored in 2025\n• Lagos’s biggest stage: Eyo, the New Year countdown and big concerts\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Stand where Nigeria became independent at midnight on 1 October 1960\n• The stone horses, the grandstands and the Independence Obelisk, restored in 2025\n• Lagos’s biggest stage: Eyo, the New Year countdown and big concerts' end
where id = 'lag-tbs';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A colonial prison turned into a park: old walls and cell blocks you can walk through\n• Concerts, art fairs and the Lagos Book and Art Festival\n• A calm green space in the middle of busy Lagos Island\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A colonial prison turned into a park: old walls and cell blocks you can walk through\n• Concerts, art fairs and the Lagos Book and Art Festival\n• A calm green space in the middle of busy Lagos Island' end
where id = 'freedom-park';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• One of the oldest cathedrals in Nigeria, with soaring Gothic Revival arches\n• The memorial to Samuel Ajayi Crowther, the first African Anglican bishop\n• An organ that was once the largest in the country\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• One of the oldest cathedrals in Nigeria, with soaring Gothic Revival arches\n• The memorial to Samuel Ajayi Crowther, the first African Anglican bishop\n• An organ that was once the largest in the country' end
where id = 'see-cathedral-marina';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Nigeria’s most famous building, shaped like a military cap\n• The home of FESTAC ’77, now beautifully restored\n• Shows, films and exhibitions in a landmark named after Wole Soyinka\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Nigeria’s most famous building, shaped like a military cap\n• The home of FESTAC ’77, now beautifully restored\n• Shows, films and exhibitions in a landmark named after Wole Soyinka' end
where id = 'national-theatre';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Walk the slave route to the Point of No Return at Gberefu\n• Chains, shackles and records that tell a story every Nigerian should know\n• Nigeria’s first storey building and the Seriki Abass barracoon nearby\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Walk the slave route to the Point of No Return at Gberefu\n• Chains, shackles and records that tell a story every Nigerian should know\n• Nigeria’s first storey building and the Seriki Abass barracoon nearby' end
where id = 'badagry-heritage';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Fela’s own home: his bedroom, his clothes and his saxophones\n• His grave in the compound\n• The story of Afrobeat and the Kalakuta Republic, where it happened\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Fela’s own home: his bedroom, his clothes and his saxophones\n• His grave in the compound\n• The story of Afrobeat and the Kalakuta Republic, where it happened' end
where id = 'kalakuta-museum';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Live Afrobeat from Femi Kuti and The Positive Force\n• Felabration every October, the week of Fela’s birthday\n• The most famous music venue in Lagos, and free most nights\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Live Afrobeat from Femi Kuti and The Positive Force\n• Felabration every October, the week of Fela’s birthday\n• The most famous music venue in Lagos, and free most nights' end
where id = 'new-afrika-shrine';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• About 8,000 works over five floors, the largest gallery of its kind in West Africa\n• Adire, paintings, beads and sculpture by Nigerian artists\n• Free to walk in, and everything is for sale\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• About 8,000 works over five floors, the largest gallery of its kind in West Africa\n• Adire, paintings, beads and sculpture by Nigerian artists\n• Free to walk in, and everything is for sale' end
where id = 'nike-art';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The Jemaa Head, Nok terracottas and bronzes from Igbo-Ukwu and Benin\n• The bullet-scarred car of General Murtala Mohammed\n• Nigeria’s history in one building on Lagos Island\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The Jemaa Head, Nok terracottas and bronzes from Igbo-Ukwu and Benin\n• The bullet-scarred car of General Murtala Mohammed\n• Nigeria’s history in one building on Lagos Island' end
where id = 'national-museum';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A 401-metre canopy walkway through the treetops, said to be Africa’s longest\n• Monkeys, monitor lizards and hundreds of kinds of bird\n• Lagos as it looked before the city: swamp forest and savanna\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A 401-metre canopy walkway through the treetops, said to be Africa’s longest\n• Monkeys, monitor lizards and hundreds of kinds of bird\n• Lagos as it looked before the city: swamp forest and savanna' end
where id = 'lekki-conservation';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Afro-Brazilian houses with carved balconies and pastel walls\n• The Water House and the old streets of Campos and Popo Aguda\n• Stories of the families who came home from Brazil and Cuba\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Afro-Brazilian houses with carved balconies and pastel walls\n• The Water House and the old streets of Campos and Popo Aguda\n• Stories of the families who came home from Brazil and Cuba' end
where id = 'see-old-lagos-walk';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• One of the calmest beaches in Lagos for a swim\n• A boat ride across the harbour to get there\n• Sand, sea and a day away from the city\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• One of the calmest beaches in Lagos for a swim\n• A boat ride across the harbour to get there\n• Sand, sea and a day away from the city' end
where id = 'tarkwa-bay';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Nigeria’s oldest stadium, rebuilt and renamed in 2019\n• NPFL football in the heart of Lagos Island\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Nigeria’s oldest stadium, rebuilt and renamed in 2019\n• NPFL football in the heart of Lagos Island' end
where id = 'osm-w560546942';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Abuja’s great granite landmark, glowing at sunset\n• The best photos are from Millennium Park and the IBB golf course\n• The rock that gave its name to the seat of power\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Abuja’s great granite landmark, glowing at sunset\n• The best photos are from Millennium Park and the IBB golf course\n• The rock that gave its name to the seat of power' end
where id = 'abj-aso-rock';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Abuja’s largest park, opened by Queen Elizabeth II in 2003\n• Gardens, fountains and a stream, with Aso Rock behind\n• Picnics, long walks and the city’s favourite photo spot\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Abuja’s largest park, opened by Queen Elizabeth II in 2003\n• Gardens, fountains and a stream, with Aso Rock behind\n• Picnics, long walks and the city’s favourite photo spot' end
where id = 'abj-millennium-park';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Boat rides and horse rides by the water\n• Sunsets over the lake\n• Fresh fish, and the mall next door\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Boat rides and horse rides by the water\n• Sunsets over the lake\n• Fresh fish, and the mall next door' end
where id = 'abj-jabi-lake';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The golden dome and four minarets, Abuja’s most photographed building\n• Open to visitors outside prayer times\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The golden dome and four minarets, Abuja’s most photographed building\n• Open to visitors outside prayer times' end
where id = 'abj-national-mosque';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Tall spires and stained glass in the heart of the capital\n• A short walk from the National Mosque\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Tall spires and stained glass in the heart of the capital\n• A short walk from the National Mosque' end
where id = 'abj-national-christian-centre';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The names of all 36 states around a fountain of unity\n• An easy evening stroll near the Transcorp Hilton\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The names of all 36 states around a fountain of unity\n• An easy evening stroll near the Transcorp Hilton' end
where id = 'abj-unity-fountain';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The arch that welcomes everyone to Abuja\n• A must-have photo on the way into the capital\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The arch that welcomes everyone to Abuja\n• A must-have photo on the way into the capital' end
where id = 'abj-city-gate';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Some of the best contemporary Nigerian art in Abuja\n• Paintings and sculpture you can buy straight from the gallery\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Some of the best contemporary Nigerian art in Abuja\n• Paintings and sculpture you can buy straight from the gallery' end
where id = 'abj-thought-pyramid';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Wide views over the water and the granite domes\n• Hikes on the hills, and sunsets\n• A quiet escape just outside the city\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Wide views over the water and the granite domes\n• Hikes on the hills, and sunsets\n• A quiet escape just outside the city' end
where id = 'abj-usuma-dam';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Watch Gbagyi women shape and fire pots by hand\n• Buy pottery straight from the women who made it\n• The village a US president once came to see\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Watch Gbagyi women shape and fire pots by hand\n• Buy pottery straight from the women who made it\n• The village a US president once came to see' end
where id = 'abj-ushafa-pottery';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Animals, shaded lawns and space for children\n• Views of Aso Rock from the park\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Animals, shaded lawns and space for children\n• Views of Aso Rock from the park' end
where id = 'abj-zoo';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Abuja’s best-known hotel, with pools, bars and restaurants\n• Close to Unity Fountain, Millennium Park and the city centre\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Abuja’s best-known hotel, with pools, bars and restaurants\n• Close to Unity Fountain, Millennium Park and the city centre' end
where id = 'abj-transcorp-hilton';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Climb (or ride the lift) to a view over all of Abeokuta\n• Caves and hiding places from the wars of the 1830s\n• The rock that gave Abeokuta its name and its founding story\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Climb (or ride the lift) to a view over all of Abeokuta\n• Caves and hiding places from the wars of the 1830s\n• The rock that gave Abeokuta its name and its founding story' end
where id = 'ogn-olumo-rock';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Where Funmilayo Ransome-Kuti’s market women brought down a king\n• Wole Soyinka’s childhood world, from his memoir “Aké”\n• Royal history, with Centenary Hall next door\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Where Funmilayo Ransome-Kuti’s market women brought down a king\n• Wole Soyinka’s childhood world, from his memoir “Aké”\n• Royal history, with Centenary Hall next door' end
where id = 'ogn-ake-palace';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A grand yellow hall built for Abeokuta’s first hundred years\n• Beautiful colonial-era arches for photos\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A grand yellow hall built for Abeokuta’s first hundred years\n• Beautiful colonial-era arches for photos' end
where id = 'ogn-centenary-hall';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Streets of hand-dyed indigo adire\n• Watch dyers tie, wax and dip the cloth\n• Buy real adire straight from the makers\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Streets of hand-dyed indigo adire\n• Watch dyers tie, wax and dip the cloth\n• Buy real adire straight from the makers' end
where id = 'ogn-itoku-adire';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Africa’s first presidential library, and Obasanjo’s life story\n• A wildlife park, a bamboo grove and a resort on one hill\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Africa’s first presidential library, and Obasanjo’s life story\n• A wildlife park, a bamboo grove and a resort on one hill' end
where id = 'ogn-oopl';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Earthworks about 160 km long, among the largest monuments in Africa\n• The legend of Bilikisu Sungbo and the Queen of Sheba\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Earthworks about 160 km long, among the largest monuments in Africa\n• The legend of Bilikisu Sungbo and the Queen of Sheba' end
where id = 'ogn-sungbo-eredo';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• One of Nigeria’s most colourful festivals\n• Horsemen in full regalia and families in matching aso-oke\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• One of Nigeria’s most colourful festivals\n• Horsemen in full regalia and families in matching aso-oke' end
where id = 'ogn-ojude-oba';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The life of Chief Obafemi Awolowo, told in his home town\n• His books, papers and personal belongings\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The life of Chief Obafemi Awolowo, told in his home town\n• His books, papers and personal belongings' end
where id = 'ogn-awolowo-ikenne';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• West Africa’s first skyscraper, built with cocoa money\n• The Odua Museum and Hall of Fame inside\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• West Africa’s first skyscraper, built with cocoa money\n• The Odua Museum and Hall of Fame inside' end
where id = 'oyo-cocoa-house';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Lawns, a swimming pool and a small zoo in the middle of Ibadan\n• Horse riding and picnics at weekends\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Lawns, a swimming pool and a small zoo in the middle of Ibadan\n• Horse riding and picnics at weekends' end
where id = 'oyo-agodi-gardens';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Climb the spiral stairs for the best view over Ibadan\n• A 1936 landmark on one of the city’s highest hills\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Climb the spiral stairs for the best view over Ibadan\n• A 1936 landmark on one of the city’s highest hills' end
where id = 'oyo-bowers-tower';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Ibadan’s grand colonial town hall\n• Views over a sea of brown roofs\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Ibadan’s grand colonial town hall\n• Views over a sea of brown roofs' end
where id = 'oyo-mapo-hall';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Forest trails and a lake on the edge of Ibadan\n• One of the best places in the south-west for birds and butterflies\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Forest trails and a lake on the edge of Ibadan\n• One of the best places in the south-west for birds and butterflies' end
where id = 'oyo-iita-forest';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Art, drums, masks and Egungun costumes from across Nigeria\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Art, drums, masks and Egungun costumes from across Nigeria' end
where id = 'oyo-museum-unity';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Iyake, a lake on top of a hill, said to be one of only two in the world\n• About 600 steps to wide views over the Oyo countryside\n• Legends of the lake told by local guides\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Iyake, a lake on top of a hill, said to be one of only two in the world\n• About 600 steps to wide views over the Oyo countryside\n• Legends of the lake told by local guides' end
where id = 'oyo-ado-awaye';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The ruins of Oyo-Ile, capital of the old Oyo Empire\n• Savanna, rock outcrops and rivers\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The ruins of Oyo-Ile, capital of the old Oyo Empire\n• Savanna, rock outcrops and rivers' end
where id = 'oyo-old-oyo-park';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The seat of the Alaafin, one of the great Yoruba kings\n• Walls painted and carved with Yoruba symbols\n• The World Sango Festival every August\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The seat of the Alaafin, one of the great Yoruba kings\n• Walls painted and carved with Yoruba symbols\n• The World Sango Festival every August' end
where id = 'oyo-alaafin-palace';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Watch aso-oke woven by hand on traditional looms\n• Buy straight from the weavers, for weddings and festivals\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Watch aso-oke woven by hand on traditional looms\n• Buy straight from the weavers, for weddings and festivals' end
where id = 'oyo-iseyin-aso-oke';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Sunsets over the water\n• Fishing boats on a quiet lake in Ibadan\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Sunsets over the water\n• Fishing boats on a quiet lake in Ibadan' end
where id = 'oyo-eleyele-lake';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The palace of the Soun of Ogbomoso, and some of the town’s oldest trees\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The palace of the Soun of Ogbomoso, and some of the town’s oldest trees' end
where id = 'oyo-soun-palace';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• One of the coolest places in Nigeria, sometimes below 10°C\n• Rolling green hills, tea plantations and eucalyptus forest\n• A side of Nigeria most people have never seen\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• One of the coolest places in Nigeria, sometimes below 10°C\n• Rolling green hills, tea plantations and eucalyptus forest\n• A side of Nigeria most people have never seen' end
where id = 'tar-mambilla';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Bright green tea fields rolling over the hills\n• Walks between the tea rows and views over the plateau\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Bright green tea fields rolling over the hills\n• Walks between the tea rows and views over the plateau' end
where id = 'tar-kakara-tea';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Climb Nigeria’s highest mountain\n• A multi-day adventure on the Cameroon border\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Climb Nigeria’s highest mountain\n• A multi-day adventure on the Cameroon border' end
where id = 'tar-chappal-waddi';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Nigeria’s largest national park\n• Chimpanzees and more than 500 kinds of bird\n• Forest, savanna and mountains in one park\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Nigeria’s largest national park\n• Chimpanzees and more than 500 kinds of bird\n• Forest, savanna and mountains in one park' end
where id = 'tar-gashaka-gumti';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A mountain forest with chimpanzees, monkeys and rare birds\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A mountain forest with chimpanzees, monkeys and rare birds' end
where id = 'tar-ngel-nyaki';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Hundreds of fishermen racing on the lake at the Nwonyo festival\n• Music and dancing on the shore\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Hundreds of fishermen racing on the lake at the Nwonyo festival\n• Music and dancing on the shore' end
where id = 'tar-nwonyo';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The great dam on the River Niger and its huge lake\n• The story of drowned old Bussa and Mungo Park\n• Boat trips and fishing on Kainji Lake\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The great dam on the River Niger and its huge lake\n• The story of drowned old Bussa and Mungo Park\n• Boat trips and fishing on Kainji Lake' end
where id = 'ngr-kainji-dam';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Kob, roan antelope, baboons and hippos along the Oli River\n• Nigeria’s first park managed for visitors\n• Best from December to April\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Kob, roan antelope, baboons and hippos along the Oli River\n• Nigeria’s first park managed for visitors\n• Best from December to April' end
where id = 'ngr-kainji-park';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The rock on the ₦100 note, 300 metres of granite\n• A must-see on the road from Abuja\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The rock on the ₦100 note, 300 metres of granite\n• A must-see on the road from Abuja' end
where id = 'ngr-zuma-rock';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Cool mountain air, rare in Nigeria\n• Rolling grassland, waterfalls and the old cattle ranch\n• A water park and a hotel in the hills\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Cool mountain air, rare in Nigeria\n• Rolling grassland, waterfalls and the old cattle ranch\n• A water park and a hotel in the hills' end
where id = 'crs-obudu';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Watch bronze cast by the same method as the Benin Bronzes\n• A royal guild of casters, among the oldest in Africa\n• Buy bronze straight from the makers\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Watch bronze cast by the same method as the Benin Bronzes\n• A royal guild of casters, among the oldest in Africa\n• Buy bronze straight from the makers' end
where id = 'edo-igun-street';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Bronzes, ivories and regalia of the ancient Benin Kingdom\n• The story of 1897 and the treasures now coming home\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Bronzes, ivories and regalia of the ancient Benin Kingdom\n• The story of 1897 and the treasures now coming home' end
where id = 'edo-benin-museum';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The seat of one of Africa’s oldest kingdoms\n• The Igue festival in December\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The seat of one of Africa’s oldest kingdoms\n• The Igue festival in December' end
where id = 'edo-oba-palace';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Dye pits worked since 1498, said to be the oldest still working in Africa\n• Watch indigo dyeing done the old way\n• Buy indigo cloth straight from the dyers\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Dye pits worked since 1498, said to be the oldest still working in Africa\n• Watch indigo dyeing done the old way\n• Buy indigo cloth straight from the dyers' end
where id = 'kno-kofar-mata';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Red mud walls carved with Hausa patterns\n• The story of Kano and its rulers\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Red mud walls carved with Hausa patterns\n• The story of Kano and its rulers' end
where id = 'kno-gidan-makama';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Earthen walls and gates from Kano’s trading glory\n• On Nigeria’s tentative list for UNESCO World Heritage\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Earthen walls and gates from Kano’s trading glory\n• On Nigeria’s tentative list for UNESCO World Heritage' end
where id = 'kno-city-walls';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A UNESCO World Heritage Site and one of the last old forests in the south\n• Sculptures and shrines by Susanne Wenger and the New Sacred Art artists\n• The Osun-Osogbo festival every August\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A UNESCO World Heritage Site and one of the last old forests in the south\n• Sculptures and shrines by Susanne Wenger and the New Sacred Art artists\n• The Osun-Osogbo festival every August' end
where id = 'osn-osun-grove';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• The palace of the Ooni in Ile-Ife, the cradle of the Yoruba\n• The Ife Museum next door\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• The palace of the Ooni in Ile-Ife, the cradle of the Yoruba\n• The Ife Museum next door' end
where id = 'osn-ooni-palace';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Some of the famous Ife heads in bronze and terracotta\n• Art from the 12th to 15th centuries, counted among the world’s great works\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Some of the famous Ife heads in bronze and terracotta\n• Art from the 12th to 15th centuries, counted among the world’s great works' end
where id = 'osn-ife-museum';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A granite staff about 18 feet tall, studded with iron nails\n• The legend of Oranmiyan, founder of royal lines in Oyo and Benin\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A granite staff about 18 feet tall, studded with iron nails\n• The legend of Oranmiyan, founder of royal lines in Oyo and Benin' end
where id = 'osn-opa-oranmiyan';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A waterfall of about seven levels in the forest\n• Cool pools for a dip, and a climb for the brave\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A waterfall of about seven levels in the forest\n• Cool pools for a dip, and a climb for the brave' end
where id = 'osn-olumirin';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Where some of the oldest bronzes in West Africa were found\n• Objects from about the 9th century, cast long before Europeans arrived\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Where some of the oldest bronzes in West Africa were found\n• Objects from about the 9th century, cast long before Europeans arrived' end
where id = 'ana-igbo-ukwu';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Nok terracottas, some more than 2,000 years old\n• Full-size traditional buildings from across Nigeria in the grounds\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Nok terracottas, some more than 2,000 years old\n• Full-size traditional buildings from across Nigeria in the grounds' end
where id = 'plt-jos-museum';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• More than a thousand soapstone figures no one can explain\n• Nigeria’s first museum, opened in 1945\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• More than a thousand soapstone figures no one can explain\n• Nigeria’s first museum, opened in 1945' end
where id = 'kwr-esie';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Yards full of hand-shaped pots, jars and burners\n• Watch women potters shape and fire them in the open\n• Buy pottery straight from the makers\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Yards full of hand-shaped pots, jars and burners\n• Watch women potters shape and fire them in the open\n• Buy pottery straight from the makers' end
where id = 'kwr-dada-pottery';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• A UNESCO World Heritage Site: stone terraces, paths and the Hidi’s palace\n• Centuries of iron working on a hilltop\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• A UNESCO World Heritage Site: stone terraces, paths and the Hidi’s palace\n• Centuries of iron working on a hilltop' end
where id = 'adm-sukur';
update public.cms_listings set description = case when position('Why you should visit' in coalesce(description, '')) > 0 then description
  when position(E'\n\n' in coalesce(description, '')) > 0 then regexp_replace(description, E'\n\n', E'\n\nWhy you should visit\n• Sunsets over the wide Benue and the long Makurdi bridges\n• Boat rides in the dry season\n\n')
  else coalesce(description, '') || E'\n\nWhy you should visit\n• Sunsets over the wide Benue and the long Makurdi bridges\n• Boat rides in the dry season' end
where id = 'ben-river-benue';

notify pgrst, 'reload schema';
