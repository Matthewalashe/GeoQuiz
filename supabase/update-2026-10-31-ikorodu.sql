-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-31: Ikorodu places, and SAIL (Senator Abiru Innovation Lab).
-- Pins are from OpenStreetMap (© OpenStreetMap contributors, ODbL). Photos are from Wikimedia Commons.
-- Researched on 2026-10-31. Places with no pin: Directions searches Google Maps by the address.
-- Set lat and lng in the CMS once confirmed.
-- Safe to re-run: places already edited in the CMS are left alone.
-- ═══════════════════════════════════════════════════════════════

insert into public.cms_listings (id, name, category, subcategory, area, address, phone, website, instagram, lat, lng, description, tags, photos, status)
values
  ('sail-innovation-lab', 'SAIL: Senator Abiru Innovation Lab', 'experience', 'Innovation hub', 'Ikorodu', '1, Muba Abiru Street, Ebute', null, 'https://sailab.ng', 'sailnigeria', null, null,
   E'A technology and innovation hub for young people, teachers and founders in Lagos East, set up by the Tokunbo Abiru Constituency Team (TACT) Foundation with Co-Creation Hub (CcHub). Governor Sanwo-Olu commissioned it in May 2023. Worth a visit if you want free tech training, a place to work, or help with a startup.\n\nWhat’s here\n• Coworking space for about 30 people\n• Training rooms for in-person classes\n• Free power and internet support for young people in the neighbourhood\n• Community events and meetups\n• Startup incubation\n\nProgrammes\n• Tech Talent Development: takes complete beginners to entry-level software engineer. A 3-month online programme, then an assessment. Earlier classes covered HTML, CSS, JavaScript, React, Node.js and MongoDB\n• Data Science: Python, SQL, analysing and visualising data, and building machine learning models\n• STEM for senior secondary students: 4 months of Arduino-based physical computing\n• Lagos East Teachers’ Fellowship: 3 months on inquiry-based learning and using technology in class\n• Startup Accelerator: 2 months. Have a prototype? Work on product-market fit and funding readiness. Only an idea? Get guided to the testing phase\n\nWhat it costs\n• The founders say training is free of charge\n• An earlier in-person class also got free lunch and a transport allowance. Ask whether this still applies\n\nHow to join\n• Tap Website, open a programme and choose Indicate Interest\n• Applications run by cohort, so check which programme is open\n\nGetting there\n• BRT: ride to Ikorodu Bus Terminal, then take a keke or short ride to Ebute\n• Ferry: Ikorodu Terminal is on the Ebute Ipakodo side of town, so it’s the shorter way from the Island or Ikoyi\n• Ask for Muba Abiru Street\n\nBefore you go\nOpening hours, coworking prices and event hire aren’t published. Email contact@sailab.ng or message SAIL on Instagram or Facebook (SAILCommunity).',
   array['Free tech training', 'Coworking', 'Startups', 'STEM']::text[], array[]::text[], 'published'),

  ('ik-ferry-terminal', 'Ikorodu Ferry Terminal', 'experience', 'Ferry terminal', 'Ikorodu', null, null, 'https://lagferry.gov.ng/routes-schedules/', null, 6.602260, 3.486170,
   E'Ikorodu’s main ferry terminal on the Lagos Lagoon, and a way to skip the road traffic to the Island.\n\nRoutes and times (LAGFERRY)\n• Ikorodu to Falomo (Five Cowries), Ikoyi: morning boats from 6:30 am, afternoon boats from 3:30 pm. About 50 minutes\n• Ikorodu to CMS/Marina: leaves 8:30 am and 3:30 pm\n• CMS/Marina to Ikorodu: leaves 7:50 am and 4:50 pm\n\nFare\n• Ikorodu to Falomo: ₦2,200 on LAGFERRY’s published list. Other operators and routes may charge differently\n\nGood to know\n• Sailings cluster around rush hours, so don’t expect boats all day\n• Water hyacinth can disrupt the Falomo route in season\n• Confirm today’s times at the terminal or on the LAGFERRY site',
   array['Ferry', 'LAGFERRY', 'Beat the traffic', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-bus-terminal', 'Ikorodu BRT Bus Terminal', 'experience', 'Bus terminal', 'Ikorodu', null, null, 'https://www.lamata-ng.com/bus-services/', null, 6.621180, 3.501990,
   E'The start of the BRT corridor along Ikorodu Road, the cheapest way into central Lagos.\n\nRoutes\n• Ikorodu to Mile 12\n• Ikorodu to TBS and CMS, through Mile 12, Ojota, Maryland and Yaba\n\nFares (February 2026)\n• Ikorodu to Mile 12: ₦450\n• Ikorodu to TBS: ₦960\n\nHow to pay\n• No cash on board: you pay with a Cowry Card\n• Buy or top up your card before you queue\n\nHours\n• LAMATA gives about 6 am to 10 pm daily. Other guides differ slightly, so don’t leave your last bus too late\n\nGood to know\n• Queues build up in the morning rush\n• Keke and local rides connect you to the rest of Ikorodu',
   array['BRT', 'Cowry Card', 'Transport', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-town-hall', 'Ikorodu Town Hall', 'culture', 'Town hall', 'Ikorodu', null, null, null, null, 6.614020, 3.503140,
   E'A community hall in the centre of old Ikorodu, close to the Ayangburen’s palace.\n\nWhat’s here\n• Community meetings and public events\n• A good starting point for a walk to the palace\n\nBefore you go\nIt opens for events rather than daily visits. Hire prices and capacity aren’t published.',
   array['Community', 'Events', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-lasustech', 'Lagos State University of Science and Technology (LASUSTECH)', 'culture', 'University', 'Ikorodu', 'Km 4, Itoikin Road', '08033970027', 'https://lasustech.edu.ng', null, 6.640590, 3.527500,
   E'The Lagos State science and technology university, formerly Lagos State Polytechnic (LASPOTECH). Its main campus is in Ikorodu, with other campuses in Isolo and Surulere.\n\nWhat it offers\n• 37 approved programmes across five colleges, including engineering and technology\n• Undergraduate admission through JAMB and Post-UTME\n• A pre-degree programme\n\nWho to contact\n• Admissions enquiries: 08033970027\n• Pre-degree office: 08087412679\n\nBefore you go\nCheck the university website for current courses, cut-off marks and fees, because these change each session.',
   array['University', 'Admissions', 'Pre-degree', 'OpenStreetMap', 'Wikimedia Commons']::text[], array['https://commons.wikimedia.org/wiki/Special:FilePath/School_of_environmental_studies,_Laspotech.jpg?width=1200']::text[], 'published'),

  ('ik-dream-park', 'Dream Park and Gardens', 'experience', 'Family recreation', 'Ikorodu', '7 Adeboro Street, near Hilltop Estate, Itamaga', null, null, null, null, null,
   E'A family entertainment and recreation centre in Itamaga, one of the better-known days out in Ikorodu.\n\nWhat’s here\n• Gardens for relaxing with family and friends\n• Dream Park Cinemas, inside the park\n\nBefore you go\nEntry and cinema prices aren’t published, so confirm them before bringing a group.',
   array['Family', 'Cinema', 'Gardens']::text[], array[]::text[], 'published'),

  ('ik-epic-events', 'The Epic Events and Conference Centre', 'experience', 'Event venue', 'Ikorodu', null, null, null, null, 6.626630, 3.546560,
   E'An events and conference venue in Ikorodu.\n\nBefore you go\nCapacity, prices and facilities aren’t published. Ask about guest numbers, parking, power and what the hire includes.',
   array['Events', 'Conference', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-sky-club', 'The Sky Club Events Hall', 'experience', 'Event venue', 'Ikorodu', null, null, null, null, 6.620060, 3.559530,
   E'An events hall in Ikorodu.\n\nBefore you go\nCapacity, prices and facilities aren’t published. Ask about guest numbers, parking, power and what the hire includes.',
   array['Events', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-alaka-events', 'Alaka Events Centre', 'experience', 'Event venue', 'Ikorodu', null, null, null, null, 6.627060, 3.510120,
   E'An events centre close to Sabo Market in Ikorodu.\n\nBefore you go\nCapacity, prices and facilities aren’t published. Ask about guest numbers, parking, power and what the hire includes.',
   array['Events', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-domino', 'Domino Supermarket', 'shopping', 'Supermarket', 'Ikorodu', null, null, 'http://thedominogroup.com/', null, 6.615370, 3.501910,
   E'A supermarket from Domino Stores in central Ikorodu, a short walk from the Ayangburen’s palace.\n\nBefore you go\nThis branch’s departments and hours aren’t published.',
   array['Supermarket', 'OpenStreetMap']::text[], array[]::text[], 'published'),

  ('ik-lakers-hotel', 'Lakers Hotel', 'hotel', 'Hotel', 'Ikorodu', '28 Ebute Igbogbo Road', null, null, null, null, null,
   E'A hotel on Ebute Igbogbo Road, Ikorodu.\n\nBefore you go\nRoom rates and facilities aren’t reliably published. Ask about the rate, power, parking and whether food is available.',
   array['Hotel']::text[], array[]::text[], 'published')
on conflict (id) do nothing;

-- places already imported: real details, and on the map if they were still drafts
update public.cms_listings l
set description = v.description,
    name = coalesce(v.name, l.name),
    address = coalesce(l.address, v.address),
    status = case when l.status = 'draft' then 'published' else l.status end,
    photos = case when coalesce(array_length(l.photos, 1), 0) = 0 and v.photo is not null then array[v.photo]::text[] else l.photos end
from (values
  ('osm-w742039109', 'Palace of the Ayangburen of Ikorodu', null, E'The palace of the Ayangburen, the traditional ruler of Ikorodu, and the home of the town’s biggest royal occasions. Oba Kabiru Adewale Shotobi became Ayangburen in December 2014.\n\nWhat’s here\n• The palace and its pavilion\n• The grand finale of the Ikorodu Oga Festival, held at the pavilion\n• Odun-Osu, the first royal festival of the year, in January\n\nBest time to visit\nCome for a festival. The Ikorodu calendar also includes the Igunnuko masquerade festival in April. Dates change each year, so confirm them first.\n\nBefore you go\nIt’s a working palace, not a museum, and no visiting hours or tours are published. Ask permission before going in or taking photos.', 'https://commons.wikimedia.org/wiki/Special:FilePath/Palace_of_the_Ayangbure_palace,_Ikorodu.jpg?width=1200'),
  ('osm-w707767054', null, null, E'A large everyday market in Ikorodu town, where the local government has added shops and improved the structures.\n\nBefore you go\nNo stall list or market hours are published. Carry cash and small notes, as not every trader takes transfers.', null),
  ('osm-w745484009', null, null, E'A market in the Ikorodu area known by its name for planks.\n\nBefore you go\nNo trader list or prices are published. Bring your measurements, and arrange transport for long or heavy loads.', null),
  ('osm-w855991596', 'Ikorodu Cattle Market', null, E'A livestock market on the north side of Ikorodu.\n\nBefore you go\nPrices and market days aren’t published. Inspect the animal, and arrange transport before you pay.', null),
  ('osm-w745484000', 'Ikorodu Fun Park', null, E'A fun park mapped on the east side of Ikorodu.\n\nBefore you go\nWe couldn’t confirm its rides, prices or opening times. Check it’s open before bringing children.', null),
  ('osm-w776523033', null, '200, Ijede Road', E'A hotel on Ijede Road. A business directory lists an Abvic Hotel here offering rooms, hall rental, car hire and food.\n\nWhat’s here\n• Rooms for overnight stays\n• Halls for hire\n• Car hire\n• Food\n\nBefore you go\nRates aren’t published. Confirm the services you need.', null),
  ('osm-w997858316', null, null, E'An events centre in Ikorodu.\n\nBefore you go\nCapacity, prices and facilities aren’t published. Ask about guest numbers, parking, power and what the hire includes.', null),
  ('osm-w1088946157', null, null, E'A local restaurant well east of Ikorodu town, on the way toward Imota.\n\nBefore you go\nThe menu and hours aren’t published, so confirm before making the trip.', null)
) as v(id, name, address, description, photo)
where l.id = v.id and l.description like '% in Ikorodu, Lagos.%';
