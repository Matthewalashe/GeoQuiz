// Questions from Wikidata (free, CC0: no credit needed). Each template is one SPARQL query whose
// answers become multiple-choice questions with stable ids, so a question is never added twice and
// a player's history (question_seen) keeps working. Only facts Wikidata holds well are used:
// who directed a Nigerian film and when it came out, who wrote a book by a Nigerian author, which
// state a town is in, and what a well-known Nigerian is known for. Birth dates and birthplaces are
// left out on purpose: they are often disputed.

const ENDPOINT = 'https://query.wikidata.org/sparql'
const UA = 'WandaTrivia/1.0 (https://visitnaija.online) trivia question builder'

async function sparql(query) {
  const r = await fetch(`${ENDPOINT}?query=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
    signal: AbortSignal.timeout(45000),
  })
  if (!r.ok) throw new Error(`wikidata ${r.status}`)
  const j = await r.json()
  return j.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])))
}

const qid = (uri) => String(uri || '').split('/').pop()
const okLabel = (s) => !!s && !/^Q\d+$/.test(s) && s.length <= 90
const h = (s) => [...String(s)].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7)
/** Three wrong answers from `pool`, never one of `avoid`, picked the same way every time. */
function wrongs(pool, avoid, seed) {
  const bad = new Set(avoid)
  return [...new Set(pool)].filter((x) => okLabel(x) && !bad.has(x)).sort((a, b) => h(seed + a) - h(seed + b)).slice(0, 3)
}
const row = (id, kind, category, difficulty, question, correct, wrong, fun_fact, item) =>
  wrong.length === 3 ? { id, kind, category, difficulty, question, correct, options: [correct, ...wrong], fun_fact, source_url: `https://www.wikidata.org/wiki/${item}` } : null

const thisYear = () => new Date().getUTCFullYear()

export const TEMPLATES = {
  // Nigerian films: who directed them, and when they came out
  async films() {
    const rows = await sparql(`SELECT ?film ?filmLabel ?dir ?dirLabel ?y WHERE {
      { SELECT ?film (MIN(YEAR(?d)) AS ?y) WHERE { ?film wdt:P495 wd:Q1033; wdt:P31 wd:Q11424; wdt:P577 ?d } GROUP BY ?film }
      ?film wdt:P57 ?dir.
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`)
    const byFilm = new Map()
    for (const r of rows) {
      const f = byFilm.get(r.film) || { title: r.filmLabel, year: Number(r.y), dirs: new Set() }
      f.dirs.add(r.dirLabel); byFilm.set(r.film, f)
    }
    const directors = [...new Set(rows.map((r) => r.dirLabel))]
    const out = []
    for (const [uri, f] of byFilm) {
      const id = qid(uri)
      if (!okLabel(f.title) || !f.year || f.year > thisYear()) continue
      if (f.dirs.size === 1) {
        const [dir] = f.dirs
        if (okLabel(dir)) out.push(row(`wd-film-dir-${id}`, 'film-director', 'film', 'medium',
          `Who directed the Nigerian film "${f.title}" (${f.year})?`, dir, wrongs(directors, f.dirs, id),
          `"${f.title}" was directed by ${dir} and released in ${f.year}.`, id))
      }
      const near = [f.year - 3, f.year + 2, f.year - 6, f.year + 4, f.year + 7].filter((y) => y <= thisYear() && y > 1950).map(String)
      if (f.year >= 1970) out.push(row(`wd-film-year-${id}`, 'film-year', 'film', 'hard',
        `In which year was the Nollywood film "${f.title}" released?`, String(f.year), near.slice(0, 3),
        `"${f.title}" came out in ${f.year}${f.dirs.size ? `, directed by ${[...f.dirs].join(' and ')}` : ''}.`, id))
    }
    return out.filter(Boolean)
  },

  // books by Nigerian authors (one author only: anthologies list every contributor as an author)
  async books() {
    const rows = await sparql(`SELECT ?book ?bookLabel (SAMPLE(?authL) AS ?author) WHERE {
      ?book wdt:P50 ?auth; wikibase:sitelinks ?sl. ?auth wdt:P27 wd:Q1033; rdfs:label ?authL. FILTER(LANG(?authL) = "en")
      { ?book wdt:P31 wd:Q7725634 } UNION { ?book wdt:P31 wd:Q8261 } UNION { ?book wdt:P31 wd:Q25379 } UNION { ?book wdt:P31 wd:Q5185279 }
      FILTER(?sl >= 2) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } GROUP BY ?book ?bookLabel HAVING(COUNT(DISTINCT ?auth) = 1)`)
    const authors = [...new Set(rows.map((r) => r.author))]
    return rows.map((r) => {
      const id = qid(r.book)
      if (!okLabel(r.bookLabel) || !okLabel(r.author)) return null
      return row(`wd-book-${id}`, 'book-author', 'literature', 'medium', `Who wrote "${r.bookLabel}"?`, r.author,
        wrongs(authors, [r.author], id), `"${r.bookLabel}" is by the Nigerian writer ${r.author}.`, id)
    }).filter(Boolean)
  },

  // towns and the state they are in (through their local government area)
  async towns() {
    const rows = await sparql(`SELECT ?t ?tLabel ?stLabel WHERE {
      ?st wdt:P31 wd:Q465842. ?t wdt:P131 ?lga. ?lga wdt:P131 ?st. ?t wdt:P31/wdt:P279* wd:Q486972.
      ?t wikibase:sitelinks ?sl. FILTER(?sl >= 6)
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`)
    const states = [...new Set(rows.map((r) => r.stLabel))].filter((s) => / State$/.test(s))
    const seen = new Set()
    return rows.map((r) => {
      const id = qid(r.t)
      const state = String(r.stLabel || '').replace(/ State$/, '')
      // one state per town; skip towns that share their state's name (too easy)
      if (seen.has(id) || !okLabel(r.tLabel) || !/ State$/.test(r.stLabel || '') || r.tLabel.startsWith(state)) return null
      seen.add(id)
      const w = wrongs(states.map((s) => s.replace(/ State$/, '')), [state], id)
      return row(`wd-town-${id}`, 'town-state', 'places', 'hard', `${r.tLabel} is a town in which Nigerian state?`, state, w,
        `${r.tLabel} is in ${state} State.`, id)
    }).filter(Boolean)
  },

  // well-known Nigerians and what they are known for (only people with a single one of these)
  async people() {
    const rows = await sparql(`SELECT ?p ?pLabel (GROUP_CONCAT(DISTINCT ?k; separator=",") AS ?kinds) WHERE {
      ?p wdt:P27 wd:Q1033; wdt:P106 ?occ; wikibase:sitelinks ?sl.
      VALUES (?occ ?k) { (wd:Q937857 "Footballer") (wd:Q177220 "Musician") (wd:Q639669 "Musician") (wd:Q33999 "Actor")
        (wd:Q36180 "Writer") (wd:Q82955 "Politician") (wd:Q11513337 "Athlete") (wd:Q3665646 "Basketball player") (wd:Q11338576 "Boxer") }
      FILTER(?sl >= 12) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } GROUP BY ?p ?pLabel`)
    const KINDS = ['Footballer', 'Musician', 'Actor', 'Writer', 'Politician', 'Athlete', 'Basketball player', 'Boxer']
    const CAT = { Footballer: 'sport', Athlete: 'sport', 'Basketball player': 'sport', Boxer: 'sport', Musician: 'music', Actor: 'film', Writer: 'literature', Politician: 'politics' }
    return rows.map((r) => {
      const kinds = [...new Set(String(r.kinds).split(','))]
      if (kinds.length !== 1 || !okLabel(r.pLabel)) return null
      const id = qid(r.p), kind = kinds[0]
      const noun = kind === 'Actor' ? 'actor' : kind.toLowerCase()
      return row(`wd-person-${id}`, 'person-kind', CAT[kind], 'easy', `${r.pLabel} is best known as a…`, kind,
        wrongs(KINDS, [kind], id), `${r.pLabel} is a Nigerian ${noun}.`, id)
    }).filter(Boolean)
  },
}

/** Run every template (or the named ones). Returns { rows, report }. A failing template is skipped. */
export async function harvest(names = Object.keys(TEMPLATES)) {
  const report = {}
  const done = await Promise.allSettled(names.map(async (n) => {
    const rows = await TEMPLATES[n]()
    report[n] = rows.length
    return rows
  }))
  done.forEach((d, i) => { if (d.status === 'rejected') report[names[i]] = `error: ${d.reason?.message || d.reason}` })
  return { rows: done.flatMap((d) => (d.status === 'fulfilled' ? d.value : [])), report }
}
