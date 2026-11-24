// Guide pages (/guide/:slug): answers to what people search for ("things to do in Lagos this
// weekend", "Detty December Lagos"), built from live events and experiences so they stay current.
// The words here are ours and general; every fact (dates, prices, places) comes from the listings,
// which carry their own sources. Ranges are computed when the page opens.

const day = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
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
    description: 'Lagos beaches and things to do on the water: how to get there, what it costs as reported, and what to bring.',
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
    intro: 'Lagos doesn’t have to be expensive. These are free to enter, or cost little, as reported.',
    range: () => ({ from: day(new Date()), to: add(day(new Date()), 30) }),
    sections: [
      { title: 'Free to enter', experiences: (x) => /^free/i.test(x.price_note || '') },
      { title: 'Low cost', experiences: (x) => !/^free/i.test(x.price_note || '') && /₦(500|1,000|1,500|2,000)\b/.test(x.price_note || '') },
      { title: 'Free events in the next month', events: (e) => e.is_free },
    ],
  },
]

export const guideBySlug = (slug) => GUIDES.find((g) => g.slug === slug) || null
