-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-31: Ikorodu places, and SAIL (Senator Abiru Innovation Lab).
-- Pins are from OpenStreetMap (© OpenStreetMap contributors, ODbL). Photos are from Wikimedia Commons.
-- SAIL has no pin yet: Directions searches Google Maps by its address. Set lat and lng in the CMS once confirmed.
-- Safe to re-run: places already edited in the CMS are left alone.
-- ═══════════════════════════════════════════════════════════════

insert into public.cms_listings (id, name, category, subcategory, area, address, website, instagram, lat, lng, description, tags, photos, status)
values
  ('sail-innovation-lab', 'SAIL: Senator Abiru Innovation Lab', 'experience', 'Innovation hub', 'Ikorodu', 'No. 1, Muba Abiru Street, Ebute', 'https://sailab.ng', 'sailnigeria', null, null,
   E'A technology and innovation hub for young people, teachers and founders in Lagos East, run in partnership with Co-Creation Hub (CcHub).\n\nWhat you can do here\n• Learn tech, business and digital skills\n• Work from the coworking space\n• Join community events and meetups\n• Grow a startup through incubation\n\nProgrammes\n• Tech Talent Development: 3 months online, from complete beginner to entry-level software engineer\n• Data Science: SQL, Python and more\n• STEM for senior secondary students: 4 months of Arduino-based physical computing\n• Lagos East Teachers’ Fellowship: 3 months on inquiry-based learning and using technology in class\n• Startup Accelerator: 2 months for tech-powered ideas and prototypes\n\nThe lab was set up to train youths, teenagers and teachers free of charge. Check the current terms and apply through Indicate Interest on the SAIL website.\n\nGetting there\nGet to Ikorodu by BRT from Mile 12 to Ikorodu Bus Terminal, or by ferry to Ikorodu Terminal. From there, take a keke or a short ride to Ebute and ask for Muba Abiru Street. Driving? Tap Directions. Opening hours aren’t published, so message SAIL before you visit.',
   array['Coworking', 'Tech training', 'Startups', 'STEM']::text[], array[]::text[], 'published'),

  ('ik-ferry-terminal', 'Ikorodu Ferry Terminal', 'experience', 'Ferry terminal', 'Ikorodu', null, null, null, 6.602260, 3.486170,
   E'Ikorodu’s main ferry terminal on the Lagos Lagoon, and a way to skip the road traffic to the Island.\n\nWhat you can do here\n• Take a ferry across the lagoon\n• Enjoy the view over the water\n\nGood to know\nTimes and fares change, so confirm them at the terminal before you plan around a trip.',
   array['Ferry', 'Transport', 'Lagoon', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-bus-terminal', 'Ikorodu Bus Terminal', 'experience', 'Bus terminal', 'Ikorodu', null, null, null, 6.621180, 3.501990,
   E'The bus terminal in the centre of Ikorodu, on the BRT corridor from Mile 12.\n\nWhat you can do here\n• Catch a BRT toward Mile 12 and the rest of Lagos\n• Connect to keke and local rides around Ikorodu\n\nGood to know\nFares change, so check the current fare before you travel. Rush hours get busy.',
   array['BRT', 'Transport', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-town-hall', 'Ikorodu Town Hall', 'culture', 'Town hall', 'Ikorodu', null, null, null, 6.614020, 3.503140,
   E'A civic and community venue in the centre of Ikorodu, a short distance from the Ayangbure’s palace.\n\nWhat you can do here\n• Attend community meetings and public events\n• Start a walk around old Ikorodu\n\nGood to know\nIt opens for events, so check what’s on before you go.',
   array['Community', 'Events', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-lasustech', 'Lagos State University of Science and Technology (LASUSTECH)', 'culture', 'University', 'Ikorodu', null, 'https://mylaspotech.edu.ng/', null, 6.640590, 3.527500,
   E'The state science and technology university, formerly Lagos State Polytechnic (LASPOTECH).\n\nWhat you can do here\n• Enquire about admission and courses\n• Attend public lectures and campus events\n\nGood to know\nVisitors may be asked to state their purpose at the gate.',
   array['Education', 'University', 'OpenStreetMap', 'Wikimedia Commons']::text[], array['https://commons.wikimedia.org/wiki/Special:FilePath/School_of_environmental_studies,_Laspotech.jpg?width=1200']::text[], 'published'),

  ('ik-epic-events', 'The Epic Events and Conference Centre', 'experience', 'Event venue', 'Ikorodu', null, null, null, 6.626630, 3.546560,
   E'An events and conference venue in Ikorodu.\n\nServices\n• Weddings and parties\n• Conferences and meetings\n\nGood to know\nContact the venue for availability and prices.',
   array['Events', 'Conference', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-sky-club', 'The Sky Club Events Hall', 'experience', 'Event venue', 'Ikorodu', null, null, null, 6.620060, 3.559530,
   E'An events hall in Ikorodu.\n\nServices\n• Weddings, parties and ceremonies\n\nGood to know\nContact the venue for availability and prices.',
   array['Events', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-alaka-events', 'Alaka Events Centre', 'experience', 'Event venue', 'Ikorodu', null, null, null, 6.627060, 3.510120,
   E'An events centre close to Sabo Market in Ikorodu.\n\nServices\n• Weddings, parties and ceremonies\n\nGood to know\nContact the venue for availability and prices.',
   array['Events', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-domino', 'Domino Supermarket', 'shopping', 'Supermarket', 'Ikorodu', null, 'http://thedominogroup.com/', null, 6.615370, 3.501910,
   E'A supermarket in central Ikorodu, close to the Ayangbure’s palace.\n\nWhat you can do here\n• Shop for groceries and household items',
   array['Supermarket', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-lakers-hotel', 'Lakers Hotel', 'hotel', 'Hotel', 'Ikorodu', '28 Ebute Igbogbo Road', null, null, null, null,
   E'A hotel on Ebute Igbogbo Road, Ikorodu.\n\nServices\n• Rooms for overnight stays\n\nGood to know\nConfirm rates and availability before you travel.',
   array['Hotel']::text[], array[]::text[], 'published')
on conflict (id) do nothing;

-- places already imported: real details, and on the map if they were still drafts
update public.cms_listings l
set description = v.description,
    name = coalesce(v.name, l.name),
    status = case when l.status = 'draft' then 'published' else l.status end,
    photos = case when coalesce(array_length(l.photos, 1), 0) = 0 and v.photo is not null then array[v.photo]::text[] else l.photos end
from (values
  ('osm-w742039109', 'Palace of the Ayangbure of Ikorodu', E'The palace of the Ayangbure, the traditional ruler of Ikorodu, and the heart of the town’s history.\n\nWhat you can do here\n• See the palace from outside\n• Learn about Ikorodu’s royal history and festivals\n\nGood to know\nIt’s a working palace. Ask permission before you enter or take photos.', 'https://commons.wikimedia.org/wiki/Special:FilePath/Palace_of_the_Ayangbure_palace,_Ikorodu.jpg?width=1200'),
  ('osm-w707767054', null, E'A busy everyday market in Ikorodu town.\n\nWhat you can do here\n• Buy food, provisions and household goods\n\nGood to know\nCarry cash and small notes, and bargain politely.', null),
  ('osm-w745484009', null, E'Ikorodu’s timber market.\n\nWhat you can do here\n• Buy planks and wood for building and furniture\n\nGood to know\nConfirm the size and quality, and arrange transport for big loads.', null),
  ('osm-w855991596', 'Ikorodu Cattle Market', E'A livestock market on the north side of Ikorodu.\n\nWhat you can do here\n• Buy cattle and other livestock for ceremonies and festive seasons\n\nGood to know\nPrices rise before festive seasons, so go early.', null),
  ('osm-w745484000', 'Ikorodu Fun Park', E'A family fun park in Ikorodu.\n\nWhat you can do here\n• Bring the children to play\n• Spend a relaxed day out with family\n\nGood to know\nConfirm opening times and prices before you go.', null),
  ('osm-w776523033', null, E'A hotel in the Ikorodu area.\n\nServices\n• Rooms for overnight stays\n\nGood to know\nConfirm rates and availability before you travel.', null),
  ('osm-w997858316', null, E'An events centre in Ikorodu.\n\nServices\n• Weddings, parties and ceremonies\n\nGood to know\nContact the venue for availability and prices.', null),
  ('osm-w1088946157', null, E'A local restaurant east of Ikorodu town.\n\nWhat you can do here\n• Sit down for a home-style Nigerian meal\n\nGood to know\nConfirm opening times before you make the trip.', null)
) as v(id, name, description, photo)
where l.id = v.id and l.description like '% in Ikorodu, Lagos.%';
