/**
 * Wanda Magazine (/magazine): everything to read, newest first. Things to do holds what you can book and plan;
 * the articles live here, with a row of them on Home and a few in Things to do.
 */
import { STORIES } from '../data/stories.js'
import { PageHeader } from './ui/index.jsx'
import { StoryLead, StoryRow } from './Story.jsx'
import SEO from './SEO.jsx'
import './stories.css'

const SITE = 'https://visitnaija.online'

export default function Magazine() {
  const [lead, ...rest] = STORIES
  return (
    <div className="st-mag">
      <SEO fullTitle="Wanda Magazine: Stories on Travel, Culture and Leisure in Nigeria" description="Stories on travel, culture and leisure in Nigeria: day trips, city walks, waterfalls, festivals, history and how to enjoy your time off."
        jsonLd={{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Wanda Magazine', itemListElement: STORIES.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.title, url: `${SITE}/things-to-do/${s.slug}` })) }} />
      <PageHeader title="Magazine" subtitle="Travel, culture and leisure in Nigeria." />
      <div className="st-index">
        <StoryLead s={lead} />
        <section className="st-list" aria-label="Stories">{rest.map((s) => <StoryRow key={s.slug} s={s} />)}</section>
      </div>
    </div>
  )
}
