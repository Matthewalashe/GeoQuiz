import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRegular, ShareRegular, OpenRegular } from '@fluentui/react-icons'
import { getPerson, initials, personPhoto } from '../lib/movies.js'
import { shareLink } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { EmptyState } from './ui/index.jsx'
import { MovieCard } from './Movies.jsx'
import SEO from './SEO.jsx'
import JsonLd from './JsonLd.jsx'
import { absoluteUrl } from '../lib/jsonld.js'
import SourceNote from './SourceNote.jsx'
import './movies.css'

/** /movies/people/:slug: an actor or film-maker, and their films on Wanda. */
export default function MoviePerson() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [p, setP] = useState(undefined)
  useEffect(() => { let live = true; getPerson(slug).then((row) => live && setP(row)); return () => { live = false } }, [slug])

  if (p === undefined) return <div className="mvp"><div className="mvp-top mv-skel" /></div>
  if (!p) return <EmptyState mark title="We couldn’t find this person" action={<Link to="/movies" className="ui-btn ui-btn--primary">See Nollywood films</Link>} />

  const share = () => shareLink({ title: p.name, text: `${p.name} on Wanda:`, url: `https://visitnaija.online/movies/people/${p.slug}` })
  const films = p.credits.length

  return (
    <article className="mvp">
      <SEO title={`${p.name}: films, roles and where to watch`} description={`${p.name}${p.about ? `, ${p.about}` : ''}. Films on Wanda: ${p.credits.map((c) => c.movie.title).join(', ')}.`.slice(0, 160)} image={p.photo || undefined} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Person', name: p.name.replace(/\s*\(.*?\)/, ''), url: `https://visitnaija.online/movies/people/${p.slug}`,
        ...(p.about ? { description: p.about } : {}), ...(p.photo ? { image: absoluteUrl(p.photo) } : {}), ...(p.wiki_url ? { sameAs: [p.wiki_url] } : {}),
        nationality: { '@type': 'Country', name: 'Nigeria' },
        subjectOf: p.credits.slice(0, 30).map((c) => ({ '@type': 'Movie', name: c.movie.title, url: `https://visitnaija.online/movies/${c.movie.slug}` })),
      }} />
      <section className="mvp-top">
        {p.photo && <img className="mvd-bg" src={personPhoto(p.photo)} alt="" aria-hidden="true" />}
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/movies')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="mvp-in">
          {p.photo ? <img className="mvp-photo" src={personPhoto(p.photo)} alt={p.name} /> : <span className="mvp-photo mvd-mono" aria-hidden="true">{initials(p.name)}</span>}
          <h1>{p.name}</h1>
          {p.about && <p>{p.about}</p>}
          <span className="mvp-count">{films} {films === 1 ? 'film' : 'films'} on Wanda</span>
        </div>
      </section>

      <div className="mvp-body">
        <h2>Films</h2>
        <div className="mvp-films">
          {p.credits.map((c) => (
            <div key={c.movie.id} className="mvp-film">
              <MovieCard m={c.movie} />
              <span className="mvp-as">{c.as}</span>
            </div>
          ))}
        </div>
        {p.wiki_url && <a className="mvp-wiki" href={p.wiki_url} target="_blank" rel="noopener noreferrer">More about {p.name.replace(/\s*\(.*?\)/, '')} on Wikipedia <OpenRegular /></a>}
        {p.photo && p.photo_credit && <SourceNote label="Photo credit"><p>Photo: <a href={p.photo_source} target="_blank" rel="noopener noreferrer">{p.photo_credit}</a>.</p></SourceNote>}
      </div>
    </article>
  )
}
