/**
 * The states Wanda covers, for Explore's state picker and its map. A place's state is stored on it
 * (cms_listings.state); shops and older rows without one are placed by their pin, else Lagos.
 */
export const STATES = [
  { id: 'Lagos', label: 'Lagos', center: [6.52, 3.4], zoom: 11, slogan: 'Centre of Excellence', photo: '/images/home/lagos-civic-centre.jpg',
    intro: 'Nigeria’s biggest city: beaches, art, history on Lagos Island and food and nightlife that run late.' },
  { id: 'FCT', label: 'Abuja', center: [9.06, 7.47], zoom: 11, slogan: 'Centre of Unity', photo: '/images/places/abj-aso-rock.jpg',
    intro: 'The capital, built among granite rocks: Aso Rock, Millennium Park, Jabi Lake and the potters of Ushafa.' },
  { id: 'Ogun', label: 'Ogun', center: [7.0, 3.55], zoom: 9, slogan: 'Gateway State', photo: '/images/places/ogn-olumo-rock.jpg',
    intro: 'Olumo Rock, Abeokuta’s adire cloth, the Ojude Oba festival and earthworks more than a thousand years old.' },
  { id: 'Oyo', label: 'Oyo', center: [7.9, 3.75], zoom: 8, slogan: 'Pace Setter State', photo: '/images/places/oyo-ado-awaye.jpg',
    intro: 'Ibadan’s landmarks, the seat of the old Oyo Empire, the aso-oke looms of Iseyin and a lake on a hilltop.' },
  { id: 'Taraba', label: 'Taraba', center: [7.9, 10.6], zoom: 7, slogan: 'Nature’s Gift to the Nation', photo: '/images/places/tar-kakara-tea.jpg',
    intro: 'Nigeria’s highest mountain, cool tea country on the Mambilla Plateau and the country’s largest national park.' },
]

const byId = Object.fromEntries(STATES.map((s) => [s.id.toLowerCase(), s]))
/** The state entry for an id ("fct", "Oyo"), or null. */
export const stateInfo = (id) => byId[String(id || '').toLowerCase()] || null

// rough boxes, only for rows without a state; checked in this order (Lagos first, as most places are there)
const BOXES = [
  ['Lagos', 6.35, 6.75, 2.7, 4.35],
  ['FCT', 8.4, 9.45, 6.75, 7.62],
  ['Taraba', 6.4, 9.6, 9.3, 11.9],
  ['Ogun', 6.3, 7.25, 2.7, 4.6],
  ['Oyo', 7.25, 9.15, 2.65, 4.6],
]

/** Which state a place is in: its own field, else its pin, else Lagos. */
export function stateOf(l) {
  const own = stateInfo(l?.state)
  if (own) return own.id
  const lat = Number(l?.lat), lng = Number(l?.lng)
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat && lng) {
    const hit = BOXES.find(([, a, b, c, d]) => lat >= a && lat <= b && lng >= c && lng <= d)
    if (hit) return hit[0]
  }
  return 'Lagos'
}

/** How a state reads at the end of an address: "Lagos", "Abuja", "Oyo State". */
export function addressState(l) {
  const id = stateOf(l)
  return id === 'Lagos' ? 'Lagos' : id === 'FCT' ? 'Abuja' : `${stateInfo(id)?.label || id} State`
}
