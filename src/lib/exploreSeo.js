// What each Explore category is called in search ("Restaurants, cafés and food in Lagos"): used by the app and by the
// page search engines get (api/_read.js), so the two always say the same.
const T = {
  food: ['Restaurants, cafés and food', 'Where to eat and drink in {w}: restaurants, cafés, suya spots, bakeries and caterers, with photos, areas and how to get there.'],
  stay: ['Hotels and places to stay', 'Hotels, apartments, guest houses and resorts in {w}, with photos, areas and what each one offers.'],
  see: ['Attractions and things to do', 'Attractions in {w}: beaches, museums, galleries, parks, landmarks and tours, with photos, prices and opening times where known.'],
  fun: ['Fun places to go', 'Fun places in {w}: cinemas, comedy, amusement and water parks, bowling, karting, arcades and spas.'],
  learn: ['Libraries, hubs and workspaces', 'Libraries, reading rooms, coworking spaces and tech hubs in {w}, with areas and opening times where known.'],
  night: ['Nightlife: bars, lounges and clubs', 'Bars, lounges, rooftops, clubs and karaoke in {w}, with photos and areas.'],
  shop: ['Shops, markets and malls', 'Where to shop in {w}: markets, malls, boutiques and makers, with areas and what each one sells.'],
  beauty: ['Fashion, tailors, salons and beauty', 'Tailors, fashion designers, salons, barbers, makeup artists and spas in {w}.'],
  health: ['Health, fitness and wellness', 'Clinics, pharmacies, gyms, spas and wellness places in {w}, with areas and contact details.'],
  services: ['Services: plumbers, electricians, repairs and more', 'Plumbers, electricians, mechanics, cleaners, photographers, designers and more in {w}. Message them on Wanda.'],
}

/** { title, description } for a category in a place, or null when it has none of its own. */
export function categorySeo(id, where = 'Nigeria') {
  const t = Object.hasOwn(T, id || '') ? T[id] : null
  return t && { title: `${t[0]} in ${where}`, description: t[1].replace('{w}', where) }
}
