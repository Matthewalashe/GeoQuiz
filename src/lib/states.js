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
  { id: 'Osun', label: 'Osun', center: [7.6, 4.55], zoom: 9, slogan: 'State of the Living Spring', photo: '/images/places/osn-osun-grove.jpg',
    intro: 'The UNESCO-listed Osun-Osogbo Sacred Grove and its August festival.' },
  { id: 'Niger', label: 'Niger', center: [9.9, 5.6], zoom: 7, slogan: 'Power State', photo: '/images/places/ngr-zuma-rock.jpg',
    intro: 'Zuma Rock, Kainji Lake and its national park, and the dam that drowned old Bussa.' },
  { id: 'Cross River', label: 'Cross River', center: [5.9, 8.6], zoom: 8, slogan: 'The People’s Paradise', photo: '/images/places/crs-obudu.jpg',
    intro: 'Obudu’s cool mountains and old cattle ranch, and the Calabar Carnival every December.' },
  { id: 'Benue', label: 'Benue', center: [7.4, 8.6], zoom: 8, slogan: 'Food Basket of the Nation', photo: '/images/places/ben-river-benue.jpg',
    intro: 'The wide River Benue at Makurdi, yam markets and the farms that feed the country.' },
  { id: 'Kano', label: 'Kano', center: [12.0, 8.52], zoom: 10, slogan: 'Centre of Commerce', photo: '/images/places/kno-kofar-mata.jpg',
    intro: 'Old Kano and its indigo dye pits, worked since 1498.' },
  { id: 'Edo', label: 'Edo', center: [6.34, 5.62], zoom: 11, slogan: 'Heartbeat of the Nation', photo: '/images/places/edo-oba-palace.jpg',
    intro: 'Benin City: the Oba’s palace, the national museum and the bronze casters of Igun Street.' },
  { id: 'Plateau', label: 'Plateau', center: [9.9, 8.9], zoom: 9, slogan: 'Home of Peace and Tourism', photo: '/images/places/plt-jos-museum.jpg',
    intro: 'Cool Jos and its museum of Nok terracottas and traditional architecture.' },
  { id: 'Kwara', label: 'Kwara', center: [8.5, 4.6], zoom: 8, slogan: 'State of Harmony', photo: '/images/places/kwr-esie.jpg',
    intro: 'Esie, Nigeria’s first museum, and its thousand mysterious soapstone figures.' },
  { id: 'Anambra', label: 'Anambra', center: [6.2, 6.95], zoom: 9, slogan: 'Light of the Nation', photo: '/images/places/ana-igbo-ukwu.jpg',
    intro: 'Igbo-Ukwu, where some of the oldest bronzes in West Africa were found.' },
  { id: 'Adamawa', label: 'Adamawa', center: [10.75, 13.55], zoom: 9, slogan: 'Land of Beauty', photo: '/images/places/adm-sukur.jpg',
    intro: 'Sukur, a hilltop kingdom of stone terraces and iron working, and a UNESCO World Heritage Site.' },
  { id: 'Abia', label: 'Abia', center: [5.53, 7.49], zoom: 9, slogan: 'God’s Own State', photo: '/images/places/abi-war-museum.jpg',
    intro: 'Umuahia’s National War Museum and the story of the Civil War.' },
  { id: 'Akwa Ibom', label: 'Akwa Ibom', center: [4.9, 7.85], zoom: 9, slogan: 'Land of Promise', photo: '/images/places/akw-ibeno.jpg',
    intro: 'Ibeno, said to be West Africa’s longest beach, and the Oron Museum’s carved ancestor figures.' },
  { id: 'Ondo', label: 'Ondo', center: [7.19, 5.59], zoom: 9, slogan: 'Sunshine State', photo: '/images/places/ond-owo-museum.jpg',
    intro: 'Owo and the antiquities of an ancient kingdom.' },
  { id: 'Kaduna', label: 'Kaduna', center: [10.52, 7.44], zoom: 9, slogan: 'Centre of Learning', photo: null,
    intro: 'The national museum in Kaduna and its ancient terracottas.' },
  { id: 'Kogi', label: 'Kogi', center: [7.8, 6.74], zoom: 10, slogan: 'Confluence State', photo: '/images/places/kgi-mount-patti.jpg',
    intro: 'Lokoja, where the Niger meets the Benue, and the hill linked to the naming of Nigeria.' },
  { id: 'Bauchi', label: 'Bauchi', center: [10.3, 9.84], zoom: 8, slogan: 'Pearl of Tourism', photo: '/images/places/bau-yankari.jpg',
    intro: 'Yankari’s elephants and the clear, warm water of Wikki Spring.' },
  { id: 'Ekiti', label: 'Ekiti', center: [7.72, 5.31], zoom: 9, slogan: 'Fountain of Knowledge', photo: '/images/places/ekt-ikogosi.jpg',
    intro: 'Ikogosi, where a warm spring and a cold spring meet.' },
  { id: 'Enugu', label: 'Enugu', center: [6.45, 7.5], zoom: 9, slogan: 'Coal City State', photo: '/images/places/enu-awhum.jpg',
    intro: 'The Awhum waterfall and cave, kept by the monastery in Udi.' },
  { id: 'Kebbi', label: 'Kebbi', center: [12.45, 4.2], zoom: 9, slogan: 'Land of Equity', photo: '/images/places/keb-argungu.jpg',
    intro: 'Argungu and its world-famous fishing festival every February.' },
  { id: 'Nasarawa', label: 'Nasarawa', center: [8.5, 8.4], zoom: 8, slogan: 'Home of Solid Minerals', photo: '/images/places/nas-farin-ruwa.jpg',
    intro: 'Farin Ruwa, one of the highest waterfalls in Nigeria.' },
  { id: 'Imo', label: 'Imo', center: [5.5, 7.03], zoom: 9, slogan: 'Eastern Heartland', photo: '/images/places/imo-oguta.jpg',
    intro: 'Oguta Lake and its boats and fishing canoes.' },
  { id: 'Katsina', label: 'Katsina', center: [12.99, 7.6], zoom: 10, slogan: 'Home of Hospitality', photo: '/images/places/kat-gobarau.jpg',
    intro: 'Old Katsina and the Gobarau Minaret.' },
  { id: 'Delta', label: 'Delta', center: [5.8, 6.1], zoom: 8, slogan: 'The Big Heart', photo: '/images/places/dlt-mungo-park-house.jpg',
    intro: 'Nana’s palace at Koko and the Mungo Park House in Asaba.' },
  { id: 'Rivers', label: 'Rivers', center: [4.82, 7.0], zoom: 9, slogan: 'Treasure Base of the Nation', photo: '/images/places/riv-pleasure-park.jpg',
    intro: 'Port Harcourt’s Pleasure Park and the beaches of Bonny Island.' },
  { id: 'Bayelsa', label: 'Bayelsa', center: [4.93, 6.27], zoom: 9, slogan: 'Glory of All Lands', photo: '/images/places/bay-oxbow-lake.jpg',
    intro: 'Oxbow Lake and the creeks of Yenagoa.' },
  { id: 'Ebonyi', label: 'Ebonyi', center: [6.2, 7.95], zoom: 9, slogan: 'Salt of the Nation', photo: '/images/places/ebo-okposi-salt-lake.jpg',
    intro: 'The Okposi and Uburu salt lakes, worked by hand for centuries.' },
  { id: 'Sokoto', label: 'Sokoto', center: [13.06, 5.24], zoom: 8, slogan: 'Seat of the Caliphate', photo: '/images/places/sok-surame.jpg',
    intro: 'The tomb of Usman dan Fodio and the walls of Surame.' },
  { id: 'Gombe', label: 'Gombe', center: [9.95, 11.35], zoom: 9, slogan: 'Jewel in the Savannah', photo: '/images/places/gom-tula.jpg',
    intro: 'The rocky hills of Tula and the Wure Titilo cave.' },
  { id: 'Borno', label: 'Borno', center: [11.85, 13.15], zoom: 9, slogan: 'Home of Peace', photo: '/images/places/bor-shehu-palace.jpg',
    intro: 'Maiduguri and the palace of the Shehu of Borno, heir to Kanem-Bornu.' },
  { id: 'Yobe', label: 'Yobe', center: [11.75, 11.96], zoom: 9, slogan: 'Pride of the Sahel', photo: '/images/places/yob-dufuna-canoe.jpg',
    intro: 'The Dufuna Canoe, Africa’s oldest known boat, about 8,000 years old.' },
  { id: 'Jigawa', label: 'Jigawa', center: [11.7, 9.35], zoom: 8, slogan: 'The New World', photo: '/images/places/jig-birnin-kudu.jpg',
    intro: 'The Birnin Kudu rock paintings and the birds of the Baturiya wetland.' },
  { id: 'Zamfara', label: 'Zamfara', center: [12.16, 6.66], zoom: 9, slogan: 'Farming is Our Pride', photo: '/images/places/zam-kwatarkwashi.jpg',
    intro: 'Kwatarkwashi Rock and its ever-flowing spring, near Gusau.' },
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
