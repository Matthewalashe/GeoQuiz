import { Link } from 'react-router-dom'
import './privacy.css'

const UPDATED = '1 December 2026'
const MAIL = 'hello@visitnaija.online'

/** /privacy: what Wanda collects, why, who handles it, and how to get it changed or removed. */
export default function Privacy() {
  return (
    <article className="pv">
      <header>
        <h1>Privacy policy</h1>
        <p className="pv-date">Last updated {UPDATED}</p>
        <p className="pv-lead">Wanda (visitnaija.online) is run by WhiteArts Technologies in Lagos, Nigeria. This page says what we collect when you use Wanda, why, and what you can do about it.</p>
      </header>

      <section>
        <h2>What we collect</h2>
        <dl>
          <div><dt>Your account</dt><dd>Your email address and password (the password is stored scrambled; we can’t read it), or your name, email and picture from Google if you sign in with Google.</dd></div>
          <div><dt>Your profile</dt><dd>What you choose to add: name, username, photo, cover, bio, location and website. These are public. Your phone number and birthday are private: only you see them.</dd></div>
          <div><dt>What you post</dt><dd>Updates, comments, likes, business listings, products, events you create, and photos you upload. These are public unless the page says otherwise.</dd></div>
          <div><dt>Events and bookings</dt><dd>When you RSVP, buy a ticket or book a time, the name, email, phone number and answers you give go to that event’s organiser or that host, so they can run it.</dd></div>
          <div><dt>Messages</dt><dd>Chats are stored so you and the person you’re talking to can read them. Other people on Wanda can’t.</dd></div>
          <div><dt>Payments</dt><dd>Payments are handled by Flutterwave. We never see or store your card number, PIN or bank password. We keep the amount, what it was for, the payment reference and whether it succeeded. If you receive payments, we keep the bank account you connect, so Flutterwave can pay you.</dd></div>
          <div><dt>How Wanda is used</dt><dd>Which pages are opened, for how long, the kind of device, a random ID for the device, the city and country your network reports, and where the visit came from (the name of the site or app that sent you, such as Google or Instagram, never the full address). We do not store your IP address. We run this ourselves; it is not shared with advertisers.</dd></div>
          <div><dt>Your location</dt><dd>If you tap “Near me”, your phone’s location is used on your device to sort places by distance. It is not saved to your account.</dd></div>
          <div><dt>Notifications</dt><dd>If you turn on phone notifications, we keep the address your browser gives us for sending them to that device.</dd></div>
          <div><dt>Games</dt><dd>Your scores, XP and streak, which show on leaderboards with your name and photo.</dd></div>
        </dl>
      </section>

      <section>
        <h2>Why we use it</h2>
        <ul>
          <li>To run your account and show your profile, posts, shops and events.</li>
          <li>To deliver tickets, passes, bookings, receipts and messages.</li>
          <li>To take and pay out money safely, and to stop fraud and abuse.</li>
          <li>To send emails and notifications about your account and what you’ve signed up for, and now and then news about Wanda (every newsletter has an unsubscribe link).</li>
          <li>To see what’s working and fix what isn’t.</li>
        </ul>
        <p>We don’t sell your information.</p>
      </section>

      <section>
        <h2>Who handles it for us</h2>
        <p>We use a few companies to run Wanda. They only get what they need for their part:</p>
        <ul>
          <li><b>Supabase</b>: our database, sign-in and file storage.</li>
          <li><b>Vercel</b>: hosting for the website and app.</li>
          <li><b>Flutterwave</b>: payments and payouts.</li>
          <li><b>Resend</b>: sending email.</li>
          <li><b>Google</b>: sign-in with Google, if you use it, and the map on event pages.</li>
          <li>Your browser’s push service (Google, Apple or Mozilla) delivers phone notifications.</li>
        </ul>
        <p>Some of these store data outside Nigeria. We may also share information when the law requires it.</p>
      </section>

      <section>
        <h2>On your device</h2>
        <p>Wanda keeps you signed in and remembers your settings, game progress and drafts using your browser’s storage. We don’t use advertising cookies.</p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li><b>See and correct</b> your details in <Link to="/dashboard?tab=account">Settings</Link>.</li>
          <li><b>Delete your account</b> and what’s tied to it: ask from Settings, or email <a href={`mailto:${MAIL}`}>{MAIL}</a>. Records we must keep by law, such as payment records, stay for as long as the law requires.</li>
          <li><b>Stop newsletters</b> with the link in any of them. <b>Turn off notifications</b> in your phone or browser settings.</li>
          <li><b>Ask for a copy</b> of your information, or ask us a question, at <a href={`mailto:${MAIL}`}>{MAIL}</a>.</li>
        </ul>
        <p>You also have rights under the Nigeria Data Protection Act, including complaining to the Nigeria Data Protection Commission.</p>
      </section>

      <section>
        <h2>Keeping it safe</h2>
        <p>Connections to Wanda are encrypted, the database only lets each person read what they’re allowed to, and payments are confirmed with Flutterwave before anything is marked paid. No system is perfect; if something goes wrong that affects you, we’ll tell you.</p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>If we change this policy we’ll update the date at the top, and tell you in the app if the change is a big one.</p>
        <p>Contact: WhiteArts Technologies, Lagos · <a href={`mailto:${MAIL}`}>{MAIL}</a></p>
      </section>
    </article>
  )
}
