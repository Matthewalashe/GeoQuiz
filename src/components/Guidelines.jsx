import { Link } from 'react-router-dom'
import './privacy.css'

const UPDATED = '28 December 2026'
const MAIL = 'hello@visitnaija.online'

/** /guidelines: what's welcome on Wanda, what isn't, and what happens when something breaks the rules. */
export default function Guidelines() {
  return (
    <article className="pv">
      <header>
        <h1>Community guidelines</h1>
        <p className="pv-date">Last updated {UPDATED}</p>
        <p className="pv-lead">Wanda is where people share the best of Nigeria: the places, the nights out, the food and the people. These rules keep it useful, honest and safe. They cover everything you post: updates, comments, photos, reviews, listings, products and events.</p>
      </header>

      <section>
        <h2>Be real</h2>
        <ul>
          <li>Post your own photos and your own experience.</li>
          <li>Photos on an event or place should be from that event or place.</li>
          <li>Don’t pretend to be someone else, a business or Wanda.</li>
        </ul>
      </section>

      <section>
        <h2>Be honest in reviews</h2>
        <ul>
          <li>Review what you actually experienced.</li>
          <li>No reviews of your own business or event, or of a rival’s.</li>
          <li>No reviews in exchange for money, gifts or discounts.</li>
          <li>Criticism is welcome. Keep it about the experience, not the person.</li>
        </ul>
      </section>

      <section>
        <h2>Be kind</h2>
        <ul>
          <li>No insults, bullying, threats or harassment.</li>
          <li>No hate against anyone for their tribe, religion, gender, disability or where they’re from.</li>
          <li>Disagree all you like, without attacking people.</li>
        </ul>
      </section>

      <section>
        <h2>Keep it safe</h2>
        <ul>
          <li>No nudity or sexual content.</li>
          <li>No graphic violence or gore.</li>
          <li>Nothing that puts children at risk.</li>
          <li>No selling or promoting drugs, weapons or anything illegal.</li>
          <li>No scams, fake giveaways or requests for money or passwords.</li>
        </ul>
      </section>

      <section>
        <h2>Respect people’s privacy</h2>
        <ul>
          <li>Don’t share anyone’s phone number, address or other private details.</li>
          <li>Think twice before posting close-ups of strangers. If someone asks you to take a photo of them down, do.</li>
        </ul>
      </section>

      <section>
        <h2>No spam</h2>
        <ul>
          <li>No repeated posts, chain messages or unrelated links.</li>
          <li>Promote your business from your shop, your events and your updates, not in reviews or other people’s comments.</li>
        </ul>
      </section>

      <section>
        <h2>Respect other people’s work</h2>
        <p>Only post photos, videos and music you made or have permission to use. Event flyers shared to promote the event are fine.</p>
      </section>

      <section>
        <h2>What happens when something breaks the rules</h2>
        <dl>
          <div><dt>It’s removed</dt><dd>We take it down and send you a notice saying what was removed.</dd></div>
          <div><dt>Repeated or serious</dt><dd>Your account can be limited or closed. Anything illegal can be reported to the authorities.</dd></div>
          <div><dt>Think we got it wrong?</dt><dd>Email <a href={`mailto:${MAIL}`}>{MAIL}</a> and we’ll look again.</dd></div>
        </dl>
      </section>

      <section>
        <h2>Seen something that breaks these rules?</h2>
        <p>Email <a href={`mailto:${MAIL}`}>{MAIL}</a> with a link to it. We read every report.</p>
        <p>See also our <Link to="/privacy">privacy policy</Link>.</p>
      </section>
    </article>
  )
}
