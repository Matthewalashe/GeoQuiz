-- ═══════════════════════════════════════════════════════════════
-- Photos for imported places (seed-places-osm.sql) from Wikimedia Commons, free licence.
-- Each was matched by name and location, then checked by hand: 17 places.
-- Only fills places that still have no photo, so photos added in the CMS are kept. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

update public.cms_listings l
set photos = array[v.url]::text[],
    tags = case when 'Wikimedia Commons' = any(coalesce(l.tags, '{}')) then l.tags else coalesce(l.tags, '{}') || array['Wikimedia Commons'] end
from (values
  ('osm-n4755886706', 'https://commons.wikimedia.org/wiki/Special:FilePath/2009_LighthouseBeach_shipdeck_Lagos_Nigeria_4203765490.png?width=1200'), -- Lighthouse Beach
  ('osm-n5325724303', 'https://commons.wikimedia.org/wiki/Special:FilePath/(Photo-walk_Nigeria)_sweet_sensation%2CIkeja_along_road%2C_Lagos_State.jpg?width=1200'), -- Sweet Sensation
  ('osm-n5649292321', 'https://commons.wikimedia.org/wiki/Special:FilePath/Silverbird_cinema_building%2C_Lagos.jpeg?width=1200'), -- Silverbird
  ('osm-n6121114159', 'https://commons.wikimedia.org/wiki/Special:FilePath/The_Lagoon_Front_in_Unilag.jpg?width=1200'), -- Lagoon Front Resort
  ('osm-n6716346185', 'https://commons.wikimedia.org/wiki/Special:FilePath/Eric_Kayser_Artisan_Boulanger_in_Lagos%2C_Nigeria.jpg?width=1200'), -- Eric Kayser Artisan Boulanger
  ('osm-n13954520359', 'https://commons.wikimedia.org/wiki/Special:FilePath/Side_view_of_the_monument_in_honour_of_Oshodi_Tapa.jpg?width=1200'), -- Monument in honour of Oshodi Tapa
  ('osm-n14054780479', 'https://commons.wikimedia.org/wiki/Special:FilePath/Interior_of_the_badagry_theatre.jpg?width=1200'), -- The Badagry Theatre
  ('osm-w361511051', 'https://commons.wikimedia.org/wiki/Special:FilePath/A_woman_cutting_fish.jpg?width=1200'), -- Epe Fish Market
  ('osm-w521865195', 'https://commons.wikimedia.org/wiki/Special:FilePath/Gani_Fawehinmi_Park%2C_Ojota%2C_Lagos-Nigeria.jpg?width=1200'), -- Gani Fawehinmi Park
  ('osm-w657977417', 'https://commons.wikimedia.org/wiki/Special:FilePath/Wawu_Palace%2C_Badagry.jpg?width=1200'), -- Wawu Palace
  ('osm-w704783397', 'https://commons.wikimedia.org/wiki/Special:FilePath/Oluwole_Urban_Mall.jpg?width=1200'), -- Oluwole Urban Mall
  ('osm-w707733146', 'https://commons.wikimedia.org/wiki/Special:FilePath/Onion_market_in_Mile_12%2C_lagos_Nigeria.jpg?width=1200'), -- Mile 12 Market
  ('osm-w738682065', 'https://commons.wikimedia.org/wiki/Special:FilePath/Igando_Market.jpg?width=1200'), -- Igando Market
  ('osm-w783301346', 'https://commons.wikimedia.org/wiki/Special:FilePath/Badagry_Market.jpg?width=1200'), -- Badagry Market
  ('osm-w785409189', 'https://commons.wikimedia.org/wiki/Special:FilePath/Lufasi_Nature_Park%2C_Lagos.jpg?width=1200'), -- Lufasi Nature Park
  ('osm-w1373911826', 'https://commons.wikimedia.org/wiki/Special:FilePath/Lagos_Polo_Tournament_2020.jpg?width=1200'), -- Lagos Polo Club
  ('osm-w1482805449', 'https://commons.wikimedia.org/wiki/Special:FilePath/La_Campagne_Tropicana_Beach_Resort_001.jpg?width=1200') -- La Campagne Tropicana
) as v(id, url)
where l.id = v.id and coalesce(cardinality(l.photos), 0) = 0;
