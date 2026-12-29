/**
 * What people look for in Explore, and which listings belong where.
 * A listing can sit in several groups (a leather maker is Shopping, Fashion and Artisans): we read
 * its category, its type, its name, subcategory, description and tags, not just the one category the
 * owner picked (owners often pick the closest wrong one). Search uses the same words.
 */

// cats: categories (as stored) that always belong; words: whole words (or their plural) that put a
// listing in the group when they appear anywhere in it, and that also find the group in search
export const GROUPS = [
  { id: 'food', label: 'Food & drink', cats: ['restaurant', 'catering', 'food', 'cafe'],
    words: ['restaurant', 'catering', 'caterer', 'food', 'chef', 'kitchen', 'cake', 'pastry', 'pastries', 'bakery', 'baker', 'bread', 'jollof', 'suya', 'grill', 'eatery', 'buka', 'small chops', 'snack', 'juice', 'smoothie', 'cafe', 'coffee', 'pizza', 'shawarma', 'meal', 'dish', 'cuisine', 'drinks', 'zobo', 'parfait', 'dessert', 'icecream', 'ice cream'] },
  { id: 'stay', label: 'Stay', cats: ['hotel'],
    words: ['hotel', 'apartment', 'shortlet', 'short let', 'guest house', 'guesthouse', 'lodge', 'resort', 'suite', 'airbnb', 'inn', 'hostel', 'accommodation'] },
  { id: 'see', label: 'Things to do', cats: ['attraction', 'culture', 'park', 'beach', 'experience', 'heritage', 'art', 'entertainment', 'sports', 'farm', 'farming'],
    words: ['attraction', 'museum', 'gallery', 'park', 'beach', 'heritage', 'monument', 'cinema', 'tour', 'experience', 'zoo', 'amusement', 'theatre', 'theater', 'garden', 'lake', 'island', 'arcade', 'bowling', 'games', 'stadium', 'arena', 'sports'] },
  // cinemas, comedy, amusement and water parks, karting, paintball, spas: a member asked for one place for all of it
  { id: 'fun', label: 'Fun & relax', cats: ['entertainment', 'spa', 'cinema'],
    words: ['cinema', 'movie', 'film', 'imax', 'comedy', 'stand up', 'amusement', 'theme park', 'water park', 'waterpark', 'go kart', 'karting', 'bowling', 'paintball', 'trampoline', 'arcade', 'laser tag', 'jet ski', 'spa', 'massage', 'relaxation', 'recreation', 'resort', 'fun'] },
  { id: 'learn', label: 'Learn & work', cats: ['library', 'hub', 'coworking'],
    words: ['library', 'reading room', 'coworking', 'co-working', 'workspace', 'innovation hub', 'tech hub', 'incubator', 'incubation', 'accelerator', 'bootcamp'] },
  { id: 'night', label: 'Nightlife', cats: ['nightlife'],
    words: ['bar', 'lounge', 'club', 'nightclub', 'pub', 'rooftop', 'cocktail', 'party', 'karaoke'] },
  { id: 'shop', label: 'Shopping', cats: ['shopping', 'market', 'trader', 'fashion', 'shoemaker', 'dealership', 'arts-crafts'],
    words: ['shop', 'store', 'boutique', 'market', 'trader', 'vendor', 'mall', 'perfume', 'fragrance', 'shoe', 'footwear', 'bag', 'leather', 'jewelry', 'jewellery', 'accessories', 'gadget', 'phone', 'furniture', 'wholesale', 'retail', 'supermarket', 'provisions', 'deals', 'honey', 'wallet', 'belt', 'craft', 'crafts', 'handmade'] },
  { id: 'beauty', label: 'Fashion & beauty', cats: ['fashion', 'tailor', 'salon', 'wigs', 'spa', 'shoemaker'],
    words: ['fashion', 'tailor', 'seamstress', 'apparel', 'clothing', 'clothes', 'garment', 'abaya', 'ankara', 'aso ebi', 'fabric', 'fashion designer', 'salon', 'barber', 'hair', 'wig', 'braid', 'nail', 'makeup', 'make up', 'lash', 'spa', 'skincare', 'skin care', 'cosmetic', 'perfume', 'glamour', 'beauty', 'shoe', 'footwear', 'leather'] },
  { id: 'health', label: 'Health & wellness', cats: ['healthcare', 'fitness', 'spa', 'veterinary service'],
    words: ['health', 'healthcare', 'clinic', 'hospital', 'pharmacy', 'herbal', 'herb', 'wellness', 'fitness', 'gym', 'yoga', 'spa', 'veterinary', 'vet', 'dental', 'dentist', 'optical', 'therapy', 'massage', 'nutrition'] },
  { id: 'services', label: 'Services', cats: ['tech', 'insurance', 'logistics', 'transport', 'cleaning', 'photography', 'education', 'real-estate', 'coworking', 'services', 'veterinary service', 'event', 'tour-guide', 'handyman', 'artisan', 'plumber', 'electrician', 'carpenter', 'painter', 'welder', 'mechanic', 'bricklayer', 'tiler', 'ac-technician', 'generator-repairer', 'vulcanizer', 'phone-repairer', 'cobbler', 'furniture-maker', 'interior-decorator', 'pest-control'],
    // trades are services like any other: plumbers, electricians, mechanics and the rest
    trades: ['plumber', 'electrician', 'carpenter', 'painter', 'welder', 'mechanic', 'bricklayer', 'mason', 'tiler', 'refrigerator', 'fridge', 'generator', 'vulcanizer', 'cobbler', 'pest control', 'upholstery', 'aluminium', 'aluminum', 'repair', 'repairs', 'repairer'],
    words: ['service', 'tech', 'digital', 'graphics', 'graphic', 'design', 'printing', 'branding', 'insurance', 'logistics', 'delivery', 'dispatch', 'cleaning', 'laundry', 'photography', 'photographer', 'video', 'education', 'tutor', 'tutoring', 'lesson', 'school', 'real estate', 'property', 'event', 'events', 'event planning', 'decor', 'rental', 'consulting', 'legal', 'lawyer', 'accounting', 'transport', 'driver', 'coworking', 'agency', 'agro', 'agric', 'veterinary', 'repair', 'installation', 'web', 'website', 'software'] },
  { id: 'facilities', label: 'Community & facilities', cats: ['industry', 'datacentre', 'charity', 'headquarters', 'airport', 'port', 'tankfarm'],
    words: ['data centre', 'data center', 'abattoir', 'refinery', 'seaport', 'power station', 'industrial estate', 'free zone', 'headquarters', 'airport', 'tank farm', 'orphanage', 'children\'s home', 'teaching hospital'] },
  { id: 'brands', label: 'Brands', cats: [], words: ['brand', 'brands', 'verified'] },
]

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// whole word, or the word plus "s"/"es" ("cake" finds "cakes", "bar" doesn't find "barber")
const wordRe = (words) => new RegExp(`(^|[^a-z])(${words.map(esc).join('|')})(e?s)?(?![a-z])`)
const WORD_RE = Object.fromEntries(GROUPS.map((g) => [g.id, wordRe(g.words)]))
// trade words only count for people and businesses listed on Wanda: an imported place is never a plumber by its description
const TRADE_RE = Object.fromEntries(GROUPS.filter((g) => g.trades).map((g) => [g.id, wordRe(g.trades)]))

const text = (l) => [l.name, l.category, l.subcategory, l.description, l.trade, ...(l.tags || [])]
  .filter(Boolean).join(' ').toLowerCase().replace(/[_/-]+/g, ' ')

/** Whether a listing belongs to one group, checking only that group. */
export const inGroup = (l, id) => groupsOf(l, id === 'services' ? GROUPS : GROUPS.filter((g) => g.id === id), id !== 'services').includes(id)

/** Every group a listing belongs to (at least one). */
export function groupsOf(l, among = GROUPS, onlyThese = false) {
  const cat = String(l.category || '').toLowerCase()
  // a place Wanda wrote up (no listing_type) is grouped by its name, kind and tags, not its long description,
  // where "wear good shoes" or "best-supported clubs" would put a hill under Fashion and a stadium under Nightlife
  const t = 'listing_type' in l ? text(l) : text({ ...l, description: '' })
  const out = among.filter((g) => {
    if (g.id === 'brands') return !!(l.verified_brand && l.brand_slug && l.verified_until && new Date(l.verified_until) > new Date())
    if (g.id === 'services' && l.listing_type === 'handyman') return true
    return g.cats.includes(cat) || WORD_RE[g.id].test(t) || (!!TRADE_RE[g.id] && 'listing_type' in l && TRADE_RE[g.id].test(t))
  }).map((g) => g.id)
  return out.length || onlyThese ? out : ['services']
}

/** The main group for a raw category (old ?category= links). */
export const groupOfCategory = (category) => groupsOf({ category, name: '' })[0]

// broad words that mean "this group" in search ("food Lekki", "plumber Yaba")
const ALIASES = {
  food: ['food', 'eat', 'eating', 'drink', 'drinks', 'restaurant', 'restaurants'],
  stay: ['stay', 'hotel', 'hotels', 'sleep', 'accommodation', 'apartment', 'apartments', 'shortlet'],
  see: ['things', 'attraction', 'attractions', 'tourist', 'sightseeing', 'outing'],
  fun: ['fun', 'relax', 'relaxation', 'recreation', 'cinema', 'cinemas', 'movies', 'comedy', 'spa'],
  night: ['nightlife', 'night', 'party', 'bar', 'bars', 'club', 'clubs', 'lounge'],
  shop: ['shopping', 'shop', 'shops', 'store', 'stores', 'buy'],
  beauty: ['fashion', 'beauty', 'style'],
  health: ['health', 'wellness', 'medical'],
  services: ['services', 'service', 'handyman', 'handymen', 'repair', 'repairs', 'trades', 'artisan', 'artisans'],
  brands: ['brand', 'brands', 'verified'],
}
const stem = (w) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w)
// everyday words people type, and what listings say instead
const SYNONYMS = {
  hair: ['wig', 'braid', 'salon', 'barber', 'weave', 'hairstyl'], wig: ['hair'], barber: ['hair', 'salon'],
  shoe: ['footwear', 'cobbler', 'sneaker', 'sandal'], footwear: ['shoe'], cloth: ['apparel', 'fashion', 'garment', 'wear', 'tailor'],
  cake: ['pastr', 'baker', 'bake'], pastry: ['cake', 'baker'], chef: ['catering', 'caterer', 'cook', 'food'],
  caterer: ['catering', 'chef'], catering: ['caterer', 'chef'], makeup: ['make up', 'beauty', 'glam'],
  phone: ['gadget', 'mobile'], laptop: ['computer', 'gadget'], computer: ['laptop', 'tech'],
  doctor: ['clinic', 'hospital', 'health'], drug: ['pharmacy', 'chemist'], gym: ['fitness'], fitness: ['gym'],
  car: ['mechanic', 'auto', 'vulcaniz'], ac: ['air condition', 'fridge', 'refrigerat'], light: ['electric'],
  tailor: ['seamstress', 'fashion', 'sew'], design: ['graphic', 'designer'], print: ['printing', 'branding'],
}

/** The words search looks through for a listing: its own name, details, area and tags. */
export const searchText = (l) => `${text(l)} ${String(l.area || '').toLowerCase()}`

/**
 * True when every word typed matches: it appears in the listing (plurals ignored), or it's a broad
 * word for one of the listing's groups ("food" finds a caterer, "hair Ikeja" a salon in Ikeja).
 */
export function matches(haystack, query, groups = []) {
  const words = String(query || '').toLowerCase().split(/[^a-z0-9₦]+/).filter(Boolean)
  return words.every((w) => haystack.includes(stem(w)) || groups.some((g) => ALIASES[g]?.includes(w))
    || (SYNONYMS[stem(w)] || []).some((s) => haystack.includes(s)))
}
