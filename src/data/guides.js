// Guide pages (/guide/:slug): answers to what people search for ("things to do in Lagos this
// weekend", "Detty December Lagos"), built from live events and experiences so they stay current.
// The words here are ours and general; every fact (dates, prices, places) comes from the listings,
// which carry their own sources. Ranges are computed when the page opens.

import { stateOf } from '../lib/states.js'

const day = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }

// places (Explore's listings): what counts as a sight, and simple filters the guides share
const SEE = ['attraction', 'culture', 'park', 'beach', 'experience', 'heritage', 'art', 'entertainment', 'sports', 'farm']
const words = (l) => `${l.name || ''} ${l.subcategory || ''} ${l.category || ''} ${(Array.isArray(l.tags) ? l.tags : []).join(' ')}`
const see = (l) => SEE.includes(l.category)
const inState = (...ids) => (l) => ids.includes(stateOf(l))
const has = (re) => (l) => re.test(words(l))
/** An event in Lagos: Wanda lists shows in Abuja, Port Harcourt and elsewhere too. */
const inLagos = (e) => !/abuja|port.?harcourt|\bph\b|calabar|ibadan|enugu|kano|\bjos\b|benin city|uyo|owerri|ilesa|osogbo|abeokuta/i.test(`${e.slug || ''} ${e.venue_name || ''} ${e.venue_address || ''}`)
/** "A, B and C" from the first few items of a guide (names for places, titles for the rest). */
export const nameList = (items, n = 5) => {
  const xs = [...new Set(items.map((x) => x.name || x.title).filter(Boolean))].slice(0, n)
  return xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] || ''
}
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** This weekend: Friday to Sunday (on a weekend, the one we're in). */
function weekend() {
  const t = day(new Date())
  const dow = t.getDay() // 0 Sun … 6 Sat
  const fri = dow === 0 ? add(t, -2) : dow === 6 ? add(t, -1) : add(t, 5 - dow)
  return { from: fri, to: add(fri, 3) }
}

export const GUIDES = [
  {
    slug: 'detty-december-lagos',
    title: 'Detty December in Lagos',
    seoTitle: 'Detty December 2026 in Lagos: Concerts, Festivals, Films & Things to Do',
    description: 'Concerts, festivals, films in cinemas and things to do in Lagos this December, with dates, prices and where to get tickets.',
    intro: 'December is Lagos at its busiest: concerts, festivals, beach days and family visits, all at once. Here is what’s on, kept up to date as events are announced, and the places worth a visit between parties.',
    range: () => { const y = new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear(); return { from: new Date(y, 11, 1), to: new Date(y + 1, 0, 6) } },
    sections: [
      { title: 'Concerts and festivals', events: (e) => /music|festival|concert|party|comedy/i.test(`${e.category} ${e.title}`) },
      // films out in the run-up to December or during it (they run in cinemas for weeks)
      { title: 'In cinemas and on screen', movies: (m, r) => !!m.release_date && new Date(`${m.release_date}T12:00:00`) >= new Date(r.from.getTime() - 42 * 864e5) && new Date(`${m.release_date}T12:00:00`) < r.to },
      // NPFL matches with a Lagos club, in the guide's dates
      { title: 'Football in Lagos', matches: (f, r, teams) => (teams[f.home]?.lagos || teams[f.away]?.lagos) && new Date(f.kickoff) >= r.from && new Date(f.kickoff) < r.to },
      { title: 'More events', events: (e) => !/music|festival|concert|party|comedy|movie|film|cinema/i.test(`${e.category} ${e.title}`) },
      { title: 'Between the parties', experiences: () => true, limit: 8 },
    ],
    tips: [
      'Buy tickets only from the organiser’s official site or the ticket partner they name. Wanda shows you where.',
      'Traffic peaks in the evenings and on event nights. Leave early, especially for the Island.',
      'Prices and opening times change often in December. We keep them up to date here.',
    ],
  },
  {
    slug: 'things-to-do-in-lagos-this-weekend',
    title: 'Things to do in Lagos this weekend',
    seoTitle: 'Things to Do in Lagos This Weekend: Events, Beaches, Art & More',
    description: 'What’s on in Lagos this weekend, plus beaches, galleries, nature and live music you can do any weekend.',
    intro: 'What’s on in Lagos from Friday to Sunday, and the places that make a good weekend any time.',
    range: weekend,
    sections: [
      { title: 'On this weekend', events: () => true, empty: 'Nothing listed for this weekend yet. Try the ideas below.' },
      { title: 'Any weekend', experiences: (x) => x.category !== 'culture' || /shrine|market/i.test(x.title), limit: 8 },
      { title: 'Art, history and culture', experiences: (x) => x.category === 'culture', limit: 6 },
    ],
  },
  {
    slug: 'beaches-and-the-water-in-lagos',
    title: 'Beaches and the water in Lagos',
    seoTitle: 'Beaches in Lagos and Things to Do on the Water | Wanda',
    description: 'Lagos beaches and things to do on the water: how to get there, what it costs and what to bring.',
    intro: 'Lagos sits on the Atlantic and a lagoon, so there’s always water nearby. Some beaches are a drive away; others you can only reach by boat.',
    sections: [
      { title: 'Beaches and the water', experiences: (x) => ['beach', 'boat'].includes(x.category) || /kayak|leisure lake|water/i.test(x.title) },
    ],
    tips: ['Swim only where it’s calm and others are swimming: Atlantic currents in Lagos can be strong.', 'On boats, wear the life jacket.'],
  },
  {
    slug: 'culture-and-history-in-lagos',
    title: 'Art, culture and history in Lagos',
    seoTitle: 'Museums, Galleries and History in Lagos | Wanda',
    description: 'Museums, galleries, theatre and history in Lagos: Nike Art Gallery, the National Museum, the John Randle Centre, Kalakuta, Badagry and more.',
    intro: 'Galleries, museums, theatre and the history of the city, from Fela’s Kalakuta to the slave route at Badagry.',
    sections: [
      { title: 'Museums, galleries and history', experiences: (x) => ['culture', 'tour'].includes(x.category) },
    ],
  },
  {
    slug: 'free-and-cheap-things-to-do-in-lagos',
    title: 'Free and cheap things to do in Lagos',
    seoTitle: 'Free and Cheap Things to Do in Lagos | Wanda',
    description: 'Free events and low-cost places to visit in Lagos: galleries, markets, parks and more.',
    intro: 'Lagos doesn’t have to be expensive. These are free to enter, or cost little.',
    range: () => ({ from: day(new Date()), to: add(day(new Date()), 30) }),
    sections: [
      { title: 'Free to enter', experiences: (x) => /^free/i.test(x.price_note || '') },
      { title: 'Low cost', experiences: (x) => !/^free/i.test(x.price_note || '') && /₦(500|1,000|1,500|2,000)\b/.test(x.price_note || '') },
      { title: 'Free events in the next month', events: (e) => e.is_free },
    ],
  },

  // ── Nigeria-wide: places to visit, by city and by kind (built from Explore's listings) ──
  {
    slug: 'tourist-attractions-in-nigeria',
    title: 'Tourist attractions in Nigeria',
    seoTitle: 'Tourist Attractions in Nigeria: Places to Visit in Every State',
    description: 'The best places to visit in Nigeria: waterfalls, palaces, museums, national parks, beaches and old cities, from Lagos and Abuja to Calabar, Kano and Jos.',
    intro: 'Nigeria has 36 states and the FCT, and every one has somewhere worth the trip: sacred groves and palaces, waterfalls and highlands, ancient city walls and Atlantic beaches. These are the places Wanda’s explorers visit most, with what each offers and how to plan the trip.',
    sections: [
      { title: 'Places to visit outside Lagos', places: (l) => see(l) && stateOf(l) !== 'Lagos', limit: 30 },
      { title: 'And in Lagos', places: (l) => see(l) && stateOf(l) === 'Lagos', limit: 12 },
    ],
    faq: [
      { q: 'What are the top tourist attractions in Nigeria?', a: (items) => `Popular choices on Wanda include ${nameList(items, 6)}. Each place has its own page with what it offers, opening times, prices and how to get there.` },
      { q: 'When is the best time to visit Nigeria?', a: 'The dry season, from about November to March, is the easiest time to travel, and December is the liveliest month, with festivals, concerts and homecomings. Waterfalls are fullest in or just after the rainy season, roughly June to October.' },
      { q: 'Which festivals are worth travelling for?', a: 'The Osun-Osogbo Festival in August, Ojude Oba in Ijebu-Ode after Eid al-Adha, the Argungu Fishing Festival in Kebbi and the Calabar Carnival in December are among the best known. Wanda’s Getaways page has the dates for each year.' },
    ],
  },
  {
    slug: 'things-to-do-in-lagos',
    title: 'Things to do in Lagos',
    seoTitle: 'Things to Do in Lagos: Places to Visit, Experiences and What’s On',
    description: 'The best things to do in Lagos: beaches, galleries, museums, nature parks, live music and what’s on this month, with prices and how to get there.',
    intro: 'Lagos is Nigeria’s biggest city and never really slows down. Here are the places worth your time, the experiences to book and what’s on in the next month, kept up to date.',
    range: () => ({ from: day(new Date()), to: add(day(new Date()), 30) }),
    sections: [
      { title: 'Places to visit', places: (l) => see(l) && stateOf(l) === 'Lagos', limit: 24 },
      { title: 'Experiences', experiences: () => true, limit: 8 },
      { title: 'What’s on in the next month', events: inLagos },
    ],
    faq: [
      { q: 'What are the best things to do in Lagos?', a: (items) => `Favourites include ${nameList(items, 6)}, plus beach days, art galleries and live music most nights.` },
      { q: 'When is the best time to visit Lagos?', a: 'December is the busiest and liveliest month, with Detty December concerts and festivals. The dry season, from about November to March, is the most comfortable for beaches and day trips; the rains run roughly from April to October.' },
      { q: 'What can I do in Lagos this weekend?', a: 'Wanda’s guide to things to do in Lagos this weekend lists what’s on from Friday to Sunday, plus beaches, galleries and nature you can visit any weekend.' },
    ],
  },
  {
    slug: 'things-to-do-in-abuja',
    title: 'Things to do in Abuja',
    seoTitle: 'Things to Do in Abuja: Places to Visit in Nigeria’s Capital',
    description: 'Places to visit in Abuja: parks, landmarks, museums and day trips from the FCT, with what each offers and how to go.',
    intro: 'Abuja, Nigeria’s capital since 1991, is a planned city of wide roads and green parks set among granite hills. Here’s what to see in the FCT and close by.',
    sections: [
      { title: 'Places to visit in Abuja', places: inState('FCT'), limit: 24 },
      { title: 'Day trips from Abuja', places: (l) => see(l) && ['Niger', 'Nasarawa', 'Kogi'].includes(stateOf(l)), limit: 8 },
    ],
    faq: [
      { q: 'What are the best things to do in Abuja?', a: (items) => `Places to start with include ${nameList(items, 6)}.` },
      { q: 'What is Abuja known for?', a: 'Abuja has been Nigeria’s capital since 1991. It is known for Aso Rock, the National Mosque and the National Christian Centre, Millennium Park, and Zuma Rock on the road in from the north.' },
    ],
  },
  {
    slug: 'things-to-do-in-ibadan',
    title: 'Things to do in Ibadan and Oyo State',
    seoTitle: 'Things to Do in Ibadan and Oyo State: Places to Visit',
    description: 'Places to visit in Ibadan and Oyo State: Cocoa House, Bower’s Tower, the University of Ibadan zoo, Agodi Gardens, Old Oyo National Park and more.',
    intro: 'Ibadan, one of the largest cities in Africa by area, is full of history: Cocoa House, Mapo Hall and Bower’s Tower look over its brown roofs. Beyond it, Oyo State has Old Oyo National Park and the ruins of the old Oyo capital.',
    sections: [
      { title: 'Places to visit in Oyo State', places: inState('Oyo'), limit: 24 },
    ],
    faq: [
      { q: 'What are the best things to do in Ibadan?', a: (items) => `Places to visit include ${nameList(items, 6)}.` },
      { q: 'What is Ibadan known for?', a: 'Cocoa House, finished in 1965, was the first skyscraper in tropical Africa. Ibadan is also home to the University of Ibadan, Nigeria’s first university, founded in 1948, and to Mapo Hall and Bower’s Tower.' },
    ],
  },
  {
    slug: 'things-to-do-in-ogun-state',
    title: 'Things to do in Abeokuta and Ogun State',
    seoTitle: 'Things to Do in Abeokuta and Ogun State: Olumo Rock and More',
    description: 'Places to visit in Abeokuta and Ogun State: Olumo Rock, the Ake Palace, Ijebu-Ode, Bilikisu Sungbo and more, an easy trip from Lagos.',
    intro: 'Ogun State is next door to Lagos and an easy day trip: climb Olumo Rock in Abeokuta, visit the Alake’s palace and see where the adire cloth is dyed.',
    sections: [
      { title: 'Places to visit in Ogun State', places: inState('Ogun'), limit: 24 },
    ],
    faq: [
      { q: 'What are the best things to do in Ogun State?', a: (items) => `Places to visit include ${nameList(items, 6)}.` },
      { q: 'What is Olumo Rock?', a: 'Olumo Rock is a granite outcrop in Abeokuta that sheltered the Egba people during the wars of the 19th century. Visitors climb to the top by steps or a lift for views across the city.' },
    ],
  },
  {
    slug: 'waterfalls-in-nigeria',
    title: 'Waterfalls in Nigeria',
    seoTitle: 'Waterfalls in Nigeria: The Best Falls to Visit and When to Go',
    description: 'The best waterfalls in Nigeria, from Gurara and Farin Ruwa to Kwa Falls and Assop, with how to get there and when they are fullest.',
    intro: 'Nigeria’s waterfalls are at their most dramatic in or just after the rains. Here are the falls worth the journey, with what to expect when you get there.',
    sections: [
      { title: 'Waterfalls to visit', places: has(/waterfall|falls\b/i), limit: 24 },
    ],
    faq: [
      { q: 'What are the best waterfalls in Nigeria?', a: (items) => `Falls to visit include ${nameList(items, 6)}.` },
      { q: 'When is the best time to visit waterfalls in Nigeria?', a: 'In or just after the rainy season, roughly June to October, when the falls are fullest. Paths are drier and easier in the dry season, but the water is lower.' },
      { q: 'Is it safe to swim at waterfalls?', a: 'Only where the local guides say it is calm. Rocks are slippery and pools can be deep, especially after rain.' },
    ],
  },
  {
    slug: 'beaches-in-nigeria',
    title: 'Beaches in Nigeria',
    seoTitle: 'Beaches in Nigeria: Lagos Beaches, Akwa Ibom and More',
    description: 'The best beaches in Nigeria, from Tarkwa Bay, Elegushi and Eleko in Lagos to Ibeno in Akwa Ibom, with how to get there and what to bring.',
    intro: 'Nigeria has hundreds of kilometres of Atlantic coast. Here are the beaches worth the trip, and the boat rides and water sports around them.',
    sections: [
      { title: 'Beaches', places: (l) => l.category === 'beach' || has(/\bbeach|island\b/i)(l), limit: 24 },
      { title: 'On the water in Lagos', experiences: (x) => ['beach', 'boat'].includes(x.category) || /kayak|leisure lake|water/i.test(x.title) },
    ],
    faq: [
      { q: 'What are the best beaches in Nigeria?', a: (items) => `Beaches to visit include ${nameList(items, 6)}.` },
      { q: 'Can you swim at Lagos beaches?', a: 'Atlantic currents in Lagos can be strong. Swim only where it is calm and others are swimming, and wear a life jacket on boats.' },
    ],
  },
  {
    slug: 'museums-and-history-in-nigeria',
    title: 'Museums, palaces and history in Nigeria',
    seoTitle: 'Museums, Palaces and Historic Sites in Nigeria',
    description: 'Historic places to visit in Nigeria: museums, royal palaces, ancient city walls, sacred groves, rock paintings and slave route sites.',
    intro: 'From the walls of old Kano to the Oba’s palace in Benin City and the slave route at Badagry, these are the places where Nigeria’s history is told, each with its story and sources.',
    sections: [
      { title: 'Historic places and museums', places: (l) => ['heritage', 'culture'].includes(l.category) || has(/museum|palace|heritage|history|slave|shrine|grove|walls?\b/i)(l), limit: 36 },
    ],
    faq: [
      { q: 'What are the most important historical sites in Nigeria?', a: (items) => `Places to visit include ${nameList(items, 6)}.` },
      { q: 'Which places in Nigeria are UNESCO World Heritage Sites?', a: 'Nigeria has two: the Sukur Cultural Landscape in Adamawa State, listed in 1999, and the Osun-Osogbo Sacred Grove in Osun State, listed in 2005.' },
    ],
  },
  {
    slug: 'nature-and-national-parks-in-nigeria',
    title: 'Nature and national parks in Nigeria',
    seoTitle: 'National Parks, Hills and Nature Reserves in Nigeria',
    description: 'Nature in Nigeria: national parks, forest reserves, hills, lakes and highlands, from Yankari and Gashaka-Gumti to the Obudu and Mambilla plateaus.',
    intro: 'Rainforest, savannah, highlands and lakes: Nigeria’s wild places are some of West Africa’s best. Here is where to go, and what you might see.',
    sections: [
      { title: 'National parks and nature', places: (l) => l.category === 'park' && stateOf(l) !== 'Lagos' || has(/national park|forest|reserve|hills?\b|plateau|lake|ranch|cave|mountain|game/i)(l) && !/hotel|restaurant|steak/i.test(words(l)), limit: 30 },
      { title: 'Nature in Lagos', places: (l) => l.category === 'park' && stateOf(l) === 'Lagos', limit: 8 },
    ],
    faq: [
      { q: 'What are the best national parks and nature spots in Nigeria?', a: (items) => `Places to visit include ${nameList(items, 6)}.` },
      { q: 'When is the best time to see wildlife?', a: 'In the dry season, roughly November to April, animals gather near water and roads into the parks are easier.' },
    ],
  },
  {
    slug: 'where-to-stay-in-lagos',
    title: 'Where to stay in Lagos',
    seoTitle: 'Hotels in Lagos: Where to Stay on the Island, in Lekki and in Ikeja',
    description: 'Hotels in Lagos by area: Victoria Island, Ikoyi, Lekki and Ikeja near the airport, with what each offers.',
    intro: 'Where you stay in Lagos decides how much of your trip is spent in traffic. Victoria Island and Ikoyi are close to most events and restaurants; Ikeja is close to the airport; Lekki is near the beaches.',
    sections: [
      { title: 'Hotels in Lagos', places: (l) => l.category === 'hotel' && stateOf(l) === 'Lagos', limit: 30 },
    ],
    faq: [
      { q: 'Which area of Lagos is best to stay in?', a: 'Victoria Island and Ikoyi for events, restaurants and business; Ikeja for the airport and the mainland; Lekki for the beaches and newer restaurants.' },
      { q: 'Which hotels in Lagos are on Wanda?', a: (items) => `Hotels include ${nameList(items, 6)}.` },
    ],
  },
  {
    slug: 'restaurants-in-lagos',
    title: 'Restaurants and nightlife in Lagos',
    seoTitle: 'Restaurants and Nightlife in Lagos: Where to Eat and Go Out',
    description: 'Where to eat and go out in Lagos: suya spots, fine dining, cafés, waterfront bars and live music, with addresses and what to order.',
    intro: 'Lagos eats late and goes out later. From suya by the roadside to waterfront dining on Victoria Island, here is where to eat and where to go after.',
    sections: [
      { title: 'Where to eat', places: (l) => l.category === 'restaurant' && stateOf(l) === 'Lagos', limit: 24 },
      { title: 'Bars and nightlife', places: (l) => l.category === 'nightlife' && stateOf(l) === 'Lagos', limit: 12 },
    ],
    faq: [
      { q: 'What are the best restaurants in Lagos?', a: (items) => `Places to try include ${nameList(items, 6)}.` },
      { q: 'What food should I try in Lagos?', a: 'Suya, jollof rice, pounded yam with egusi or efo riro, amala with ewedu, boli and roasted plantain, and small chops at any party.' },
    ],
  },
  {
    slug: 'nollywood-movies-in-cinemas',
    title: 'Nollywood movies in cinemas',
    seoTitle: 'Nollywood Movies in Cinemas Now and Coming Soon',
    description: 'New Nigerian films in cinemas now and coming soon, with release dates, cast, trailers and where to watch.',
    intro: 'The newest Nollywood films in Nigerian cinemas, and the ones coming next. Each has its trailer, cast and reviews on Wanda.',
    range: () => ({ from: add(day(new Date()), -42), to: add(day(new Date()), 60) }),
    sections: [
      { title: 'In cinemas now and coming soon', movies: (m, r) => !!m.release_date && new Date(`${m.release_date}T12:00:00`) >= r.from && new Date(`${m.release_date}T12:00:00`) < r.to },
    ],
    faq: [
      { q: 'What Nollywood movies are in cinemas now?', a: (items) => `New and upcoming releases include ${nameList(items, 6)}.` },
      { q: 'Where can I watch Nollywood films in Nigeria?', a: 'New Nigerian releases show at cinemas such as Filmhouse, Genesis, EbonyLife and Silverbird, and many later stream on Netflix and Prime Video. Each film’s page on Wanda says where it’s showing.' },
    ],
  },
  {
    slug: 'concerts-in-lagos',
    title: 'Concerts in Lagos',
    seoTitle: 'Concerts in Lagos: Upcoming Shows, Dates and Tickets',
    description: 'Upcoming concerts and music festivals in Lagos, with dates, venues, prices and where to buy official tickets.',
    intro: 'Who’s playing in Lagos in the next three months, with the organiser’s official ticket link for each show.',
    range: () => ({ from: day(new Date()), to: add(day(new Date()), 92) }),
    sections: [
      { title: 'Upcoming concerts and festivals', events: (e) => (/music|concert/i.test(e.category || '') || /concert|festival|\bfest\b|live\b/i.test(e.title || '')) && inLagos(e) },
    ],
    faq: [
      { q: 'What concerts are coming up in Lagos?', a: (items) => `Coming up: ${nameList(items, 6)}.` },
      { q: 'Where do I buy concert tickets in Lagos?', a: 'Only from the organiser’s official site or the ticket partner they name. Each event on Wanda links to its official tickets.' },
    ],
  },
]

export const guideBySlug = (slug) => GUIDES.find((g) => g.slug === slug) || null
