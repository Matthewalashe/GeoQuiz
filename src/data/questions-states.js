// Questions generated from fixed facts about Nigeria's 36 states and Lagos's 20 LGAs: capitals,
// geopolitical zones, which states newer ones were carved from and when, and which state an LGA
// is in. Every fact here is settled (the 1996 creations were the last); each id is permanent.

const STATES = [
  // [state, capital, zone]
  ['Abia', 'Umuahia', 'South East'], ['Adamawa', 'Yola', 'North East'], ['Akwa Ibom', 'Uyo', 'South South'],
  ['Anambra', 'Awka', 'South East'], ['Bauchi', 'Bauchi', 'North East'], ['Bayelsa', 'Yenagoa', 'South South'],
  ['Benue', 'Makurdi', 'North Central'], ['Borno', 'Maiduguri', 'North East'], ['Cross River', 'Calabar', 'South South'],
  ['Delta', 'Asaba', 'South South'], ['Ebonyi', 'Abakaliki', 'South East'], ['Edo', 'Benin City', 'South South'],
  ['Ekiti', 'Ado-Ekiti', 'South West'], ['Enugu', 'Enugu', 'South East'], ['Gombe', 'Gombe', 'North East'],
  ['Imo', 'Owerri', 'South East'], ['Jigawa', 'Dutse', 'North West'], ['Kaduna', 'Kaduna', 'North West'],
  ['Kano', 'Kano', 'North West'], ['Katsina', 'Katsina', 'North West'], ['Kebbi', 'Birnin Kebbi', 'North West'],
  ['Kogi', 'Lokoja', 'North Central'], ['Kwara', 'Ilorin', 'North Central'], ['Lagos', 'Ikeja', 'South West'],
  ['Nasarawa', 'Lafia', 'North Central'], ['Niger', 'Minna', 'North Central'], ['Ogun', 'Abeokuta', 'South West'],
  ['Ondo', 'Akure', 'South West'], ['Osun', 'Osogbo', 'South West'], ['Oyo', 'Ibadan', 'South West'],
  ['Plateau', 'Jos', 'North Central'], ['Rivers', 'Port Harcourt', 'South South'], ['Sokoto', 'Sokoto', 'North West'],
  ['Taraba', 'Jalingo', 'North East'], ['Yobe', 'Damaturu', 'North East'], ['Zamfara', 'Gusau', 'North West'],
]
const ZONES = ['North Central', 'North East', 'North West', 'South East', 'South South', 'South West']

// states created in 1987, 1991 and 1996, and the state each came from (single-parent cases only)
const CREATED = [
  ['Akwa Ibom', 1987, 'Cross River'], ['Katsina', 1987, 'Kaduna'],
  ['Abia', 1991, 'Imo'], ['Enugu', 1991, 'Anambra'], ['Delta', 1991, 'Bendel'], ['Edo', 1991, 'Bendel'],
  ['Jigawa', 1991, 'Kano'], ['Kebbi', 1991, 'Sokoto'], ['Osun', 1991, 'Oyo'], ['Yobe', 1991, 'Borno'],
  ['Taraba', 1991, 'Gongola'], ['Adamawa', 1991, 'Gongola'], ['Kogi', 1991, null],
  ['Ekiti', 1996, 'Ondo'], ['Bayelsa', 1996, 'Rivers'], ['Gombe', 1996, 'Bauchi'], ['Nasarawa', 1996, 'Plateau'],
  ['Zamfara', 1996, 'Sokoto'], ['Ebonyi', 1996, null],
]
const PARENTS = ['Cross River', 'Kaduna', 'Imo', 'Anambra', 'Bendel', 'Kano', 'Sokoto', 'Oyo', 'Borno', 'Gongola', 'Ondo', 'Rivers', 'Bauchi', 'Plateau']

const LAGOS_LGAS = ['Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa', 'Badagry', 'Epe', 'Eti-Osa', 'Ibeju-Lekki', 'Ifako-Ijaiye',
  'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island', 'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere']
// local government areas of Ogun State, used as wrong answers
const OGUN_LGAS = ['Ado-Odo/Ota', 'Ifo', 'Sagamu', 'Ikenne', 'Ijebu Ode', 'Abeokuta South', 'Abeokuta North', 'Obafemi Owode', 'Yewa South', 'Ewekoro', 'Odeda', 'Remo North']

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const h = (s) => [...s].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7)
/** three wrong answers from `from`, picked the same way every time */
function wrong(from, correct, seed) {
  const pool = [...new Set(from)].filter((x) => x !== correct).sort((a, b) => h(seed + a) - h(seed + b))
  return pool.slice(0, 3)
}
const sameName = (st, cap) => cap === st || cap.startsWith(st + ' ')
const capitals = STATES.map((s) => s[1])
const names = STATES.map((s) => s[0])
const out = []
const add = (id, category, difficulty, question, correct, w, learn) =>
  out.push({ id, type: 'trivia', category, categoryLabel: 'Places in Nigeria', difficulty, question, correct, options: [correct, ...w], funFact: learn, region: 'nigeria' })

for (const [st, cap, zone] of STATES) {
  const others = STATES.filter((s) => s[2] === zone && s[0] !== st).map((s) => s[0]).join(', ')
  const zoneLine = `${st} is in the ${zone} zone, with ${others}.`
  if (!sameName(st, cap)) {
    add(`st-${slug(st)}-capital`, 'places', zone === 'South West' ? 'easy' : 'medium', `What is the capital of ${st} State?`, cap,
      wrong(capitals.filter((c) => !names.includes(c)), cap, st), `${cap} is the capital of ${st} State. ${zoneLine}`)
    add(`st-${slug(st)}-of`, 'places', 'medium', `${cap} is the capital of which state?`, st,
      wrong(names, st, cap), `${cap} is the capital of ${st} State. ${zoneLine}`)
  }
  add(`st-${slug(st)}-zone`, 'places', 'medium', `${st} State is in which geopolitical zone?`, zone,
    wrong(ZONES, zone, st), `Nigeria's 36 states and the FCT are grouped into six geopolitical zones. ${zoneLine}`)
}

for (const [st, year, parent] of CREATED) {
  add(`st-${slug(st)}-year`, 'history', 'hard', `${st} State was created in which year?`, String(year),
    wrong(['1967', '1976', '1987', '1991', '1996'], String(year), st),
    `Nigeria grew from 12 states in 1967 to 19 in 1976, 21 in 1987, 30 in 1991 and 36 in 1996. ${st} was one of the states created in ${year}.`)
  if (parent) {
    const was = parent === 'Bendel' ? 'Bendel State, which was split into Edo and Delta'
      : parent === 'Gongola' ? 'Gongola State, which was split into Adamawa and Taraba' : `${parent} State`
    add(`st-${slug(st)}-parent`, 'history', 'hard', `${st} State was carved out of which state in ${year}?`, parent,
      wrong(PARENTS, parent, st + 'p'), `${st} was created in ${year} from ${was}.`)
  }
}

// "Which state is this LGA in?", for Lagos's 20 and twelve of neighbouring Ogun's
for (const [list, home] of [[LAGOS_LGAS, 'Lagos'], [OGUN_LGAS, 'Ogun']]) {
  for (const lga of list) {
    add(`lga-${slug(lga)}`, 'places', 'medium', `${lga} local government area is in which state?`, home,
      wrong(['Lagos', 'Ogun', 'Oyo', 'Osun', 'Ondo'], home, lga),
      home === 'Lagos' ? `${lga} is one of Lagos State's 20 local government areas. Lagos also has 37 local council development areas.`
        : `${lga} is in Ogun State, Lagos's neighbour to the north and east. Ogun has 20 local government areas, the same number as Lagos.`)
  }
}

export const STATE_TRIVIA = out
