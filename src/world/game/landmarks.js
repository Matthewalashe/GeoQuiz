/**
 * Curated Lagos landmarks for Wanda World.
 * Coordinates come from OpenStreetMap POIs in the baked world data.
 *
 * model   — custom low-poly model id (see engine/landmarkModels.js) or 'marker'
 * clear   — radius (m) in which OSM buildings are removed to make room for the custom model
 * hunter  — visually distinctive enough for Building Hunter
 * q       — station quiz questions; `a` is the index of the correct option
 */
export const DISTRICTS = {
  'Lagos Island': { color: '#e0475b' },
  Ikoyi: { color: '#3a6df0' },
  'Victoria Island': { color: '#14a3a6' },
  Lekki: { color: '#e0a526' },
  Mainland: { color: '#e07b2e' },
  Lagoon: { color: '#5fb3c9' },
}

const DISTRICT_ANCHORS = [
  ['Lagos Island', 6.4545, 3.392], ['Lagos Island', 6.4480, 3.405], ['Ikoyi', 6.452, 3.433], ['Ikoyi', 6.4642, 3.4529],
  ['Victoria Island', 6.429, 3.42], ['Victoria Island', 6.413, 3.418], ['Lekki', 6.44, 3.48], ['Lekki', 6.44, 3.53],
  ['Mainland', 6.507, 3.379], ['Mainland', 6.486, 3.385], ['Mainland', 6.48, 3.365], ['Mainland', 6.4469, 3.3622],
]

export function districtAt(lat, lng) {
  let best = 'Lagos Island', bd = Infinity
  for (const [name, la, ln] of DISTRICT_ANCHORS) {
    const d = (la - lat) ** 2 + (ln - lng) ** 2
    if (d < bd) { bd = d; best = name }
  }
  return best
}

export const LANDMARKS = [
  {
    id: 'national-theatre', name: 'National Arts Theatre', lat: 6.47648, lng: 3.36949, district: 'Mainland', model: 'theatre', clear: 75, height: 35, hunter: true,
    blurb: 'Iganmu\'s iconic "military cap" — built for FESTAC \'77.',
    q: [
      { q: 'The National Arts Theatre was built for which major 1977 event?', o: ['FESTAC \'77', 'The All-Africa Games', 'An ECOWAS summit', 'Independence Day'], a: 0, fact: 'FESTAC \'77 was the Second World Black and African Festival of Arts and Culture.' },
      { q: 'The shape of the National Theatre is famously compared to…', o: ['A military cap', 'A crown', 'A calabash', 'A talking drum'], a: 0, fact: 'Seen from above, the roof folds look like the brim of a general\'s cap.' },
    ],
  },
  {
    id: 'tbs', name: 'Tafawa Balewa Square', lat: 6.4479, lng: 3.4005, district: 'Lagos Island', model: 'tbs', clear: 0, height: 20, hunter: true,
    blurb: 'Where Nigeria\'s independence was celebrated in 1960.',
    q: [
      { q: 'Nigeria\'s independence ceremony on 1 October 1960 took place at the site of…', o: ['Tafawa Balewa Square', 'The National Stadium', 'Freedom Park', 'Onikan Stadium'], a: 0, fact: 'It was then known as the Lagos Race Course.' },
      { q: 'Before it was renamed, Tafawa Balewa Square was known as…', o: ['The Race Course', 'Broad Street Prison', 'Marina Gardens', 'King\'s Field'], a: 0, fact: 'Horse racing was held here during the colonial era — hence the horse statues.' },
    ],
  },
  {
    id: 'cathedral', name: 'Cathedral Church of Christ', lat: 6.45089, lng: 3.39021, district: 'Lagos Island', model: 'cathedral', clear: 32, height: 50, hunter: true,
    blurb: 'The Anglican cathedral on the Marina.',
    q: [
      { q: 'The Cathedral Church of Christ on the Marina belongs to which church?', o: ['Anglican', 'Catholic', 'Methodist', 'Baptist'], a: 0, fact: 'It is the cathedral of the Anglican Diocese of Lagos.' },
      { q: 'On which famous Lagos Island road does the Cathedral stand?', o: ['Marina', 'Awolowo Road', 'Herbert Macaulay Way', 'Admiralty Way'], a: 0, fact: 'The Marina runs along the southern waterfront of Lagos Island.' },
    ],
  },
  {
    id: 'central-mosque', name: 'Lagos Central Mosque', lat: 6.45738, lng: 3.38814, district: 'Lagos Island', model: 'mosque', clear: 32, height: 45, hunter: true,
    blurb: 'Domes and minarets rising over Lagos Island.',
    q: [
      { q: 'Lagos Central Mosque is located on…', o: ['Lagos Island', 'Victoria Island', 'Banana Island', 'Snake Island'], a: 0, fact: 'It stands in the heart of old Lagos, close to Idumota.' },
    ],
  },
  {
    id: 'freedom-park', name: 'Freedom Park', lat: 6.44882, lng: 3.39653, district: 'Lagos Island', model: 'marker', clear: 0, height: 15,
    blurb: 'A colonial prison turned arts and leisure park.',
    q: [
      { q: 'Before it became Freedom Park, the site was…', o: ['A colonial prison', 'A railway station', 'A market', 'A cemetery'], a: 0, fact: 'It was Her Majesty\'s Broad Street Prison.' },
      { q: 'Freedom Park sits on which street?', o: ['Broad Street', 'Allen Avenue', 'Adeola Odeku', 'Bode Thomas'], a: 0, fact: 'Broad Street is one of the oldest commercial streets in Lagos.' },
    ],
  },
  {
    id: 'national-museum', name: 'National Museum, Onikan', lat: 6.44439, lng: 3.40361, district: 'Lagos Island', model: 'marker', clear: 0, height: 12,
    blurb: 'Home to treasures of Nigerian art and history.',
    q: [
      { q: 'The National Museum, Lagos is in which neighbourhood?', o: ['Onikan', 'Yaba', 'Ikeja', 'Apapa'], a: 0, fact: 'It sits beside the Mobolaji Johnson Arena.' },
      { q: 'When was the National Museum, Lagos founded?', o: ['1957', '1977', '1990', '1999'], a: 0, fact: 'It opened in 1957, three years before independence.' },
    ],
  },
  {
    id: 'onikan', name: 'Mobolaji Johnson Arena', lat: 6.4427, lng: 3.40193, district: 'Lagos Island', model: 'arena', clear: 60, height: 20, hunter: true,
    blurb: 'The old Onikan Stadium, rebuilt.',
    q: [
      { q: 'Mobolaji Johnson Arena was previously known as…', o: ['Onikan Stadium', 'Teslim Balogun Stadium', 'Liberty Stadium', 'Agege Stadium'], a: 0, fact: 'It was rebuilt and renamed in 2018.' },
      { q: 'Mobolaji Johnson was the first…', o: ['Military Governor of Lagos State', 'President of Nigeria', 'Mayor of Lagos', 'Oba of Lagos'], a: 0, fact: 'He governed Lagos State from its creation in 1967.' },
    ],
  },
  {
    id: 'national-stadium', name: 'National Stadium, Surulere', lat: 6.49714, lng: 3.36499, district: 'Mainland', model: 'stadium', clear: 150, height: 30, hunter: true,
    blurb: 'The giant bowl where Nigerian football legends played.',
    q: [
      { q: 'The National Stadium in Surulere hosted which event in 1973?', o: ['The All-Africa Games', 'The Commonwealth Games', 'The Olympics', 'FESTAC'], a: 0, fact: 'The 2nd All-Africa Games were held in Lagos in 1973.' },
      { q: 'The National Stadium is in which part of Lagos?', o: ['Surulere', 'Lekki', 'Ikoyi', 'Epe'], a: 0, fact: 'Surulere is on the Lagos mainland.' },
    ],
  },
  {
    id: 'link-bridge', name: 'Lekki–Ikoyi Link Bridge', lat: 6.4505, lng: 3.4535, district: 'Ikoyi', model: 'linkbridge', clear: 0, height: 90, hunter: true,
    blurb: 'The cable-stayed bridge joining Ikoyi and Lekki.',
    q: [
      { q: 'What type of bridge is the Lekki–Ikoyi Link Bridge?', o: ['Cable-stayed', 'Suspension', 'Arch', 'Pontoon'], a: 0, fact: 'Its deck hangs from cables fanned out from a single tall pylon.' },
      { q: 'The Lekki–Ikoyi Link Bridge opened in…', o: ['2013', '1990', '2001', '2020'], a: 0, fact: 'It opened in May 2013.' },
    ],
  },
  {
    id: 'third-mainland', name: 'Third Mainland Bridge', lat: 6.4907, lng: 3.3975, district: 'Lagoon', model: 'marker', clear: 0, height: 15, hunter: true,
    blurb: 'The longest bridge in Nigeria, gliding across the lagoon.',
    q: [
      { q: 'Roughly how long is Third Mainland Bridge?', o: ['About 11.8 km', 'About 2 km', 'About 30 km', 'About 5 km'], a: 0, fact: 'It was the longest bridge in Africa when it opened.' },
      { q: 'Third Mainland Bridge opened in…', o: ['1990', '1965', '2005', '1977'], a: 0, fact: 'It links Lagos Island to Oworonshoki on the mainland.' },
    ],
  },
  {
    id: 'carter-bridge', name: 'Carter Bridge', lat: 6.4675, lng: 3.3847, district: 'Lagoon', model: 'marker', clear: 0, height: 12,
    blurb: 'The first bridge between Lagos Island and the mainland.',
    q: [
      { q: 'Which is the oldest of the bridges linking Lagos Island to the mainland?', o: ['Carter Bridge', 'Eko Bridge', 'Third Mainland Bridge', 'Lekki–Ikoyi Link Bridge'], a: 0, fact: 'The first Carter Bridge opened in 1901.' },
    ],
  },
  {
    id: 'falomo', name: 'Falomo Bridge', lat: 6.44335, lng: 3.42705, district: 'Ikoyi', model: 'marker', clear: 0, height: 12,
    blurb: 'The short hop between Ikoyi and Victoria Island.',
    q: [
      { q: 'Falomo Bridge connects Ikoyi to…', o: ['Victoria Island', 'Apapa', 'Yaba', 'Ajah'], a: 0, fact: 'It crosses Five Cowries Creek.' },
    ],
  },
  {
    id: 'eko-hotel', name: 'Eko Hotel & Suites', lat: 6.42707, lng: 3.43029, district: 'Victoria Island', model: 'marker', clear: 0, height: 60,
    blurb: 'Victoria Island\'s landmark hotel and events venue.',
    q: [
      { q: 'Eko Hotel & Suites is in which district?', o: ['Victoria Island', 'Ikeja', 'Surulere', 'Yaba'], a: 0, fact: 'It sits near Kuramo Waters on Adetokunbo Ademola Street.' },
    ],
  },
  {
    id: 'federal-palace', name: 'Federal Palace Hotel', lat: 6.43056, lng: 3.40737, district: 'Victoria Island', model: 'marker', clear: 0, height: 45,
    blurb: 'A Victoria Island classic since independence.',
    q: [
      { q: 'The Federal Palace Hotel opened in the year of Nigeria\'s independence. Which year?', o: ['1960', '1963', '1970', '1979'], a: 0, fact: 'It hosted guests for the independence celebrations.' },
    ],
  },
  {
    id: 'silverbird', name: 'Silverbird Galleria', lat: 6.42841, lng: 3.40848, district: 'Victoria Island', model: 'marker', clear: 0, height: 25,
    blurb: 'Cinema and shopping on Ahmadu Bello Way.',
    q: [
      { q: 'Silverbird Galleria on Ahmadu Bello Way is best known for its…', o: ['Cinema', 'Zoo', 'Stadium', 'Train station'], a: 0, fact: 'It was one of the first modern multiplex cinemas in Lagos.' },
    ],
  },
  {
    id: 'eko-atlantic', name: 'Eko Atlantic City', lat: 6.41305, lng: 3.41805, district: 'Victoria Island', model: 'marker', clear: 0, height: 60, hunter: true,
    blurb: 'A new city rising on land won back from the ocean.',
    q: [
      { q: 'Eko Atlantic is being built on land reclaimed from…', o: ['The Atlantic Ocean', 'Lagos Lagoon', 'Lekki Lagoon', 'The Ogun River'], a: 0, fact: 'Millions of tonnes of sand were dredged to create it.' },
      { q: 'What protects Eko Atlantic from ocean surges?', o: ['A huge sea wall', 'Mangrove forest', 'Sand dunes', 'Floating barriers'], a: 0, fact: 'The sea wall is nicknamed "the Great Wall of Lagos".' },
    ],
  },
  {
    id: 'admiralty-toll', name: 'Lekki Toll Gate', lat: 6.43593, lng: 3.44721, district: 'Lekki', model: 'marker', clear: 0, height: 12, hunter: true,
    blurb: 'The Admiralty Circle toll plaza on the Lekki–Epe Expressway.',
    q: [
      { q: 'The Admiralty toll plaza sits on which road?', o: ['Lekki–Epe Expressway', 'Lagos–Ibadan Expressway', 'Third Mainland Bridge', 'Apapa–Oworonshoki Expressway'], a: 0, fact: 'It is the gateway from Victoria Island into Lekki.' },
    ],
  },
  {
    id: 'lcc', name: 'Lekki Conservation Centre', lat: 6.43621, lng: 3.53558, district: 'Lekki', model: 'canopy', clear: 0, height: 20, hunter: true,
    blurb: 'Rainforest, monkeys and a record-breaking canopy walk.',
    q: [
      { q: 'Lekki Conservation Centre is famous for one of Africa\'s longest…', o: ['Canopy walkways', 'Zip lines', 'Suspension bridges', 'Water slides'], a: 0, fact: 'The canopy walkway is about 400 m long.' },
      { q: 'Which animals are commonly seen at LCC?', o: ['Mona monkeys', 'Elephants', 'Lions', 'Giraffes'], a: 0, fact: 'Look out for crocodiles and peacocks too.' },
    ],
  },
  {
    id: 'tinubu-square', name: 'Tinubu Square', lat: 6.45384, lng: 3.38944, district: 'Lagos Island', model: 'fountain', clear: 18, height: 10, hunter: true,
    blurb: 'Named for the great merchant Madam Efunroye Tinubu.',
    q: [
      { q: 'Madam Efunroye Tinubu, after whom the square is named, was…', o: ['A powerful 19th-century merchant', 'A colonial governor', 'A footballer', 'A highlife musician'], a: 0, fact: 'She was one of the most influential traders of her time.' },
      { q: 'Tinubu Square was once called…', o: ['Independence Square', 'Freedom Square', 'Glover Square', 'Marina Square'], a: 0, fact: 'The fountain in the square is a popular meeting point.' },
    ],
  },
  {
    id: 'jankara', name: 'Jankara Market', lat: 6.46105, lng: 3.39317, district: 'Lagos Island', model: 'marker', clear: 0, height: 10,
    blurb: 'One of Lagos Island\'s busiest markets.',
    q: [
      { q: 'Jankara Market is on which island?', o: ['Lagos Island', 'Victoria Island', 'Ikoyi', 'Snake Island'], a: 0, fact: 'Lagos Island\'s markets — Jankara, Balogun, Idumota — are packed together.' },
    ],
  },
  {
    id: 'balogun', name: 'Balogun Market', lat: 6.4568, lng: 3.3872, district: 'Lagos Island', model: 'marker', clear: 0, height: 10,
    blurb: 'One of the biggest markets in West Africa.',
    q: [
      { q: 'Balogun Market is on which island?', o: ['Lagos Island', 'Victoria Island', 'Ikoyi', 'Banana Island'], a: 0, fact: 'It spreads across the streets just north of Tinubu Square.' },
      { q: 'Balogun Market is especially famous for…', o: ['Fabrics and fashion', 'Cars', 'Livestock', 'Fresh fish'], a: 0, fact: 'Lace, ankara and aso-oke fill its stalls and plazas.' },
    ],
  },
  {
    id: 'iga-idunganran', name: 'Iga Idunganran', lat: 6.4625, lng: 3.389, district: 'Lagos Island', model: 'marker', clear: 0, height: 10,
    blurb: 'The palace of the Oba of Lagos.',
    q: [
      { q: 'Iga Idunganran is the palace of…', o: ['The Oba of Lagos', 'The Governor', 'The President', 'The Ooni of Ife'], a: 0, fact: 'It is one of the oldest royal sites in Lagos.' },
      { q: 'Which Lagos festival is closely linked to the Oba of Lagos?', o: ['Eyo Festival', 'Argungu', 'Osun-Osogbo', 'Durbar'], a: 0, fact: 'Eyo masquerades in white robes parade on Lagos Island.' },
    ],
  },
  {
    id: 'makoko', name: 'Makoko', lat: 6.4965, lng: 3.3955, district: 'Lagoon', model: 'makoko', clear: 0, height: 8, hunter: true,
    blurb: 'A whole community living on stilts over the lagoon.',
    q: [
      { q: 'Makoko is famous for homes built…', o: ['On stilts over the lagoon', 'Inside caves', 'On a hill', 'Underground'], a: 0, fact: 'Residents get around by canoe.' },
      { q: 'Makoko is often nicknamed…', o: ['The Venice of Africa', 'The Big Apple', 'City of Gold', 'The Rock'], a: 0, fact: 'Fishing and sawmilling are major livelihoods.' },
    ],
  },
  {
    id: 'unilag', name: 'University of Lagos', lat: 6.51203, lng: 3.39353, district: 'Mainland', model: 'marker', clear: 0, height: 20,
    blurb: 'Akoka campus on the edge of the lagoon.',
    q: [
      { q: 'UNILAG\'s popular nickname is…', o: ['University of First Choice', 'Great Ife', 'The Premier University', 'Unique'], a: 0, fact: 'Its full slogan is "University of First Choice and the Nation\'s Pride".' },
      { q: 'The University of Lagos was founded in…', o: ['1962', '1948', '1980', '1999'], a: 0, fact: 'It is one of Nigeria\'s first-generation universities.' },
    ],
  },
  {
    id: 'yabatech', name: 'Yaba College of Technology', lat: 6.51873, lng: 3.37414, district: 'Mainland', model: 'marker', clear: 0, height: 15,
    blurb: 'Nigeria\'s first higher educational institution.',
    q: [
      { q: 'Yaba College of Technology is widely regarded as Nigeria\'s first…', o: ['Higher educational institution', 'Airport', 'Bank', 'Newspaper'], a: 0, fact: 'Its roots go back to the Yaba Higher College of 1934.' },
    ],
  },
  {
    id: 'obalende', name: 'Obalende Bus Terminus', lat: 6.44957, lng: 3.40882, district: 'Lagos Island', model: 'marker', clear: 0, height: 8,
    blurb: '"Obalende! Obalende!" — danfo conductors calling.',
    q: [
      { q: 'Obalende is best known as…', o: ['A major transport hub', 'A beach resort', 'An airport', 'A golf club'], a: 0, fact: 'Danfos and BRT buses fan out from here across Lagos.' },
    ],
  },
  {
    id: 'cms', name: 'CMS & Marina Jetty', lat: 6.44915, lng: 3.3898, district: 'Lagos Island', model: 'marker', clear: 0, height: 10,
    blurb: 'Ferries and buses meet on the Marina.',
    q: [
      { q: '"CMS" in Lagos is named after the…', o: ['Church Missionary Society', 'Central Market Square', 'City Marina Station', 'Colonial Marine Service'], a: 0, fact: 'The CMS bookshop and grammar school share the same roots.' },
    ],
  },
  {
    id: 'ikoyi-club', name: 'Ikoyi Club 1938', lat: 6.4523, lng: 3.4284, district: 'Ikoyi', model: 'marker', clear: 0, height: 10,
    blurb: 'Golf, tennis and old-school Ikoyi society.',
    q: [
      { q: 'Ikoyi Club 1938 is a famous…', o: ['Sports and social club', 'Market', 'Prison', 'Museum'], a: 0, fact: 'Its golf course is one of the greenest spaces in Ikoyi.' },
    ],
  },
  {
    id: 'banana-island', name: 'Banana Island', lat: 6.46422, lng: 3.45287, district: 'Ikoyi', model: 'marker', clear: 0, height: 20,
    blurb: 'Reclaimed land, very expensive addresses.',
    q: [
      { q: 'Banana Island is…', o: ['An artificial island and one of Lagos\' priciest areas', 'A banana plantation', 'A national park', 'A fishing village'], a: 0, fact: 'It gets its name from its curved, banana-like shape.' },
    ],
  },
  {
    id: 'muson', name: 'MUSON Centre', lat: 6.4441, lng: 3.4023, district: 'Lagos Island', model: 'marker', clear: 0, height: 12,
    blurb: 'Concerts, weddings and music school in Onikan.',
    q: [
      { q: 'What does MUSON stand for?', o: ['Musical Society of Nigeria', 'Museum of Nigeria', 'Music Union of Nigeria', 'Municipal Society of Nigeria'], a: 0, fact: 'The centre hosts the MUSON School of Music.' },
    ],
  },
  {
    id: 'elegushi', name: 'Elegushi Beach', lat: 6.4219, lng: 3.4772, district: 'Lekki', model: 'marker', clear: 0, height: 8,
    blurb: 'Sand, music and suya on the Lekki coast.',
    q: [
      { q: 'Elegushi Beach is owned by…', o: ['The Elegushi royal family', 'The Federal Government', 'A bank', 'The Navy'], a: 0, fact: 'It is one of the most popular weekend spots in Lagos.' },
    ],
  },
  {
    id: 'tarkwa-bay', name: 'Tarkwa Bay', lat: 6.40106, lng: 3.39661, district: 'Lagoon', model: 'marker', clear: 0, height: 8,
    blurb: 'A sheltered beach reached by boat.',
    q: [
      { q: 'Tarkwa Bay beach is mainly reached by…', o: ['Boat', 'Train', 'Bus', 'Bicycle'], a: 0, fact: 'Boats leave from jetties in Victoria Island and Ikoyi.' },
    ],
  },
]
