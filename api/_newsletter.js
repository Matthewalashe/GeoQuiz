// The current newsletter. CMS → Mail → Letters edits its words, headline picture and attachments (saved in
// newsletter_drafts); DEFAULT_LETTER is where an issue starts. For a new issue, change the key (an issue goes
// out once per person) and the defaults. Pressing Send queues it; the morning job sends it in daily batches.
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = { key: 'new-year-2027', label: 'New Year letter' };

var UTM = '?utm_source=email&utm_medium=' + NEWSLETTER.key;
var DIR = '/images/cards/new-year-2027/';

// pictures to choose from for the headline and the attachments (uploads in the editor are added to these)
export var LIBRARY = [
  DIR + 'Wanda-Thank-you-2026-Hello-2027.jpg',
  DIR + 'Wanda-Here-is-to-the-new-year.jpg',
  DIR + 'Wanda-Let-the-new-chapter-begin.jpg',
  DIR + 'Wanda-Big-steps-in-2027.jpg',
  DIR + 'Wanda-Happy-New-Year.jpg',
  DIR + 'Wanda-Look-what-we-built-in-2026.jpg',
  DIR + 'Wanda-You-gave-Wanda-a-home.jpg',
  DIR + 'Wanda-2027-opens-the-horizon.jpg',
  DIR + 'Wanda-Here-is-to-everyone-who-believed-early.jpg',
  DIR + 'Wanda-Our-2026-pin-by-pin.jpg',
  DIR + 'Wanda-A-brighter-page-begins.jpg',
];

export var DEFAULT_LETTER = {
  subject: 'Thank you for 2026. Here’s to 2027 🎉',
  preview: 'Our first year with you, and what’s coming next.',
  hero: DIR + 'Wanda-Thank-you-2026-Hello-2027.jpg',
  heroAlt: 'Thank you, 2026. Hello 2027. Grateful for every Nigerian who explored, built and walked with us this year.',
  opening: 'From all of us at Wanda, thank you.\n\n2026 was our first full year, and you made it special. Thank you for exploring Nigeria with us.',
  sections: [
    { title: 'What we built in 2026', style: 'list', items: [
      { title: 'Explore by state', text: 'Every state and the FCT, with the stories behind the places' },
      { title: 'Events and tickets', text: 'The best shows, bought in a few taps' },
      { title: 'Plan a getaway', text: 'Stays, travel and costs, split with friends' },
      { title: 'Movies', text: 'New Nollywood, free films and Throwback classics' },
      { title: 'Updates and Messages', text: 'Photos, polls, calls and voice notes' },
      { title: 'Shops on Wanda', text: 'Local businesses selling straight to you' },
    ] },
    { title: 'Coming in 2027', style: 'cards', items: [
      { title: 'More of Nigeria', text: 'More cities and deeper guides to every state.' },
      { title: 'More to book', text: 'More hotels, restaurants and shows to plan, book and pay for in one place.' },
      { title: 'More of you', text: 'Bring a friend. Nigeria is better explored together.' },
    ] },
  ],
  closing: 'We are just getting started.',
  button: 'Start your 2027 on Wanda',
  buttonUrl: '/',
  signoff: 'With love,',
  signature: 'Matthew and the Wanda team',
  attachments: [
    DIR + 'Wanda-Thank-you-2026-Hello-2027.jpg',
    DIR + 'Wanda-Here-is-to-the-new-year.jpg',
    DIR + 'Wanda-Let-the-new-chapter-begin.jpg',
    DIR + 'Wanda-Big-steps-in-2027.jpg',
    DIR + 'Wanda-Happy-New-Year.jpg',
    DIR + 'Wanda-Look-what-we-built-in-2026.jpg',
    DIR + 'Wanda-You-gave-Wanda-a-home.jpg',
    DIR + 'Wanda-2027-opens-the-horizon.jpg',
    DIR + 'Wanda-Here-is-to-everyone-who-believed-early.jpg',
  ],
};

// a picture may be one of Wanda's own (/images/...) or an upload to Wanda's public storage
var STORAGE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/media\/[\w\-./%]+\.(jpe?g|png|webp|gif)$/i;
export function okPicture(p) { return typeof p === 'string' && (/^\/images\/[\w\-./]+\.(jpe?g|png|webp|gif)$/i.test(p) || STORAGE.test(p)); }
export function absolute(p) { return /^https?:/i.test(p) ? p : SITE_URL + p; }

function str(v, max, fallback) { var s = typeof v === 'string' ? v.replace(/\r/g, '').trim() : ''; return (s || (fallback == null ? '' : fallback)).slice(0, max); }

/** What the editor sent, made safe: plain text only, sane lengths, Wanda's own pictures. */
export function cleanLetter(input) {
  var d = DEFAULT_LETTER, x = input && typeof input === 'object' ? input : {};
  var sections = Array.isArray(x.sections) ? x.sections : d.sections;
  var link = str(x.buttonUrl, 300, d.buttonUrl);
  return {
    subject: str(x.subject, 150, d.subject),
    preview: str(x.preview, 200, ''),
    hero: okPicture(x.hero) ? x.hero : (x.hero === '' ? '' : d.hero),
    heroAlt: str(x.heroAlt, 300, ''),
    opening: str(x.opening, 4000, ''),
    sections: sections.slice(0, 6).map(function(s) {
      return {
        title: str(s && s.title, 80, ''),
        style: s && s.style === 'cards' ? 'cards' : 'list',
        items: (Array.isArray(s && s.items) ? s.items : []).slice(0, 12).map(function(it) { return { title: str(it && it.title, 80, ''), text: str(it && it.text, 300, '') }; })
          .filter(function(it) { return it.title || it.text; }),
      };
    }).filter(function(s) { return s.title || s.items.length; }),
    closing: str(x.closing, 3000, ''),
    button: str(x.button, 60, ''),
    buttonUrl: /^\/[\w\-./?=&#%]*$/.test(link) || /^https:\/\/visitnaija\.online(\/|$)/.test(link) ? link : '/',
    signoff: str(x.signoff, 60, ''),
    signature: str(x.signature, 120, ''),
    attachments: (Array.isArray(x.attachments) ? x.attachments : d.attachments).filter(okPicture).slice(0, 10),
  };
}

function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function paras(text, style) {
  return String(text || '').split(/\n\s*\n/).map(function(p) { return p.trim(); }).filter(Boolean)
    .map(function(p) { return '<p style="' + style + '">' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
}
function tracked(url) { var u = absolute(url || '/'); return u + (u.indexOf('?') < 0 ? UTM : '&' + UTM.slice(1)); }

export function newsletterHtml(letter, unsubscribeUrl) {
  var L = letter || DEFAULT_LETTER;
  var h2 = 'margin:30px 0 14px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#1f6b47;font-weight:700';
  var sections = (L.sections || []).map(function(s) {
    var items = s.items.map(function(it) {
      if (s.style === 'cards') return '<div style="background:#ffffff;border:1px solid #e7e1d2;border-radius:14px;padding:14px 16px;margin:0 0 10px">' + (it.title ? '<b style="color:#11161A">' + esc(it.title) + '</b>' : '') + (it.text ? '<div style="color:#4B5157;margin-top:2px">' + esc(it.text) + '</div>' : '') + '</div>';
      return '<p style="margin:0 0 10px">' + (it.title ? '<b style="color:#11161A">' + esc(it.title) + '.</b> ' : '') + '<span style="color:#4B5157">' + esc(it.text) + '</span></p>';
    }).join('');
    return (s.title ? '<h2 style="' + h2 + '">' + esc(s.title) + '</h2>' : '') + items;
  }).join('');
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>',
    '<body style="margin:0;padding:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:#11161A">',
    L.preview ? '<div style="display:none;max-height:0;overflow:hidden">' + esc(L.preview) + '</div>' : '',
    '<div style="max-width:560px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#FAF8F1;border:1px solid #e7e1d2;border-radius:22px;overflow:hidden">',
    L.hero ? '<img src="' + esc(absolute(L.hero)) + '" alt="' + esc(L.heroAlt) + '" width="560" style="display:block;width:100%;height:auto;border:0">' : '',
    '<div style="padding:' + (L.hero ? '6px' : '28px') + ' 28px 32px;font-size:16px;line-height:1.65">',
    paras(L.opening, 'margin:0 0 16px'),
    sections,
    paras(L.closing, 'margin:22px 0 16px'),
    L.button ? '<p style="margin:6px 0 28px"><a href="' + esc(tracked(L.buttonUrl)) + '" style="display:inline-block;background:#11161A;color:#FAF8F1;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">' + esc(L.button) + '</a></p>' : '',
    L.signoff || L.signature ? '<p style="margin:0;color:#4B5157">' + esc(L.signoff) + (L.signoff && L.signature ? '<br>' : '') + (L.signature ? '<b style="color:#11161A">' + esc(L.signature) + '</b>' : '') + '</p>' : '',
    '</div></div>',
    '<p style="margin:0 auto;padding:18px 24px 8px;font-size:12px;line-height:1.5;color:#6b7075;text-align:center">You’re getting this because you have a Wanda account. <a href="' + esc(tracked('/invite')) + '" style="color:#6b7075">Invite a friend</a> · <a href="' + esc(unsubscribeUrl) + '" style="color:#6b7075">Unsubscribe</a></p>',
    '</div></body></html>'
  ].join('');
}

export function newsletterText(letter, unsubscribeUrl) {
  var L = letter || DEFAULT_LETTER;
  return [
    L.opening,
    (L.sections || []).map(function(s) { return (s.title ? s.title.toUpperCase() + '\n' : '') + s.items.map(function(it) { return it.title && it.text ? it.title + ': ' + it.text : it.title || it.text; }).join('\n'); }).join('\n\n'),
    L.closing,
    L.button ? L.button + ': ' + tracked(L.buttonUrl) : '',
    [L.signoff, L.signature].filter(Boolean).join('\n'),
    'You’re getting this because you have a Wanda account. Unsubscribe: ' + unsubscribeUrl
  ].filter(Boolean).join('\n\n');
}
