// The current newsletter. For a new issue, change the key (an issue goes out once per person), the picture and the text.
// Pressing Send in the CMS queues it; the morning job sends it in daily batches (the email service allows 100 a day).
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = {
  key: 'new-year-2027',
  label: 'New Year letter',
  subject: 'Thank you for 2026. Here’s to 2027 🎉',
  preview: 'Our first year with you, and what’s coming next.',
  // files attached to every copy (full size, to save and share); paths under the site
  attachments: [
    '/images/cards/new-year-2027/Wanda-Thank-you-2026-Hello-2027.jpg',
    '/images/cards/new-year-2027/Wanda-Let-the-new-chapter-begin.jpg',
    '/images/cards/new-year-2027/Wanda-Big-steps-in-2027.jpg',
    '/images/cards/new-year-2027/Wanda-Happy-New-Year.jpg',
    '/images/cards/new-year-2027/Wanda-Look-what-we-built-in-2026.jpg',
  ],
};

var CARD = SITE_URL + '/images/cards/new-year-2027-walk.jpg';
var UTM = '?utm_source=email&utm_medium=new-year-2027';
var CTA = SITE_URL + '/' + UTM;

var SHIPPED = [
  ['Explore by state', 'Every state and the FCT, with the stories behind the places'],
  ['Events and tickets', 'The best shows, bought in a few taps'],
  ['Plan a getaway', 'Stays, travel and costs, split with friends'],
  ['Movies', 'New Nollywood, free films and Throwback classics'],
  ['Updates and Messages', 'Photos, polls, calls and voice notes'],
  ['Shops on Wanda', 'Local businesses selling straight to you'],
];

var NEXT = [
  ['More of Nigeria', 'More cities and deeper guides to every state.'],
  ['More to book', 'More hotels, restaurants and shows to plan, book and pay for in one place.'],
  ['More of you', 'Bring a friend. Nigeria is better explored together.'],
];

function link(path) { return SITE_URL + path + UTM; }

export function newsletterHtml(unsubscribeUrl) {
  var h2 = 'margin:30px 0 14px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#1f6b47;font-weight:700';
  var shipped = SHIPPED.map(function(s) {
    return '<p style="margin:0 0 10px"><b style="color:#11161A">' + s[0] + '.</b> <span style="color:#4B5157">' + s[1] + '</span></p>';
  }).join('');
  var next = NEXT.map(function(s) {
    return '<div style="background:#ffffff;border:1px solid #e7e1d2;border-radius:14px;padding:14px 16px;margin:0 0 10px"><b style="color:#11161A">' + s[0] + '</b><div style="color:#4B5157;margin-top:2px">' + s[1] + '</div></div>';
  }).join('');
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>',
    '<body style="margin:0;padding:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:#11161A">',
    '<div style="display:none;max-height:0;overflow:hidden">' + NEWSLETTER.preview + '</div>',
    '<div style="max-width:560px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#FAF8F1;border:1px solid #e7e1d2;border-radius:22px;overflow:hidden">',
    '<img src="' + CARD + '" alt="Thank you, 2026. Hello 2027. Grateful for every Nigerian who explored, built and walked with us this year." width="560" style="display:block;width:100%;height:auto;border:0">',
    '<div style="padding:6px 28px 32px;font-size:16px;line-height:1.65">',
    '<p style="margin:0 0 16px">From all of us at Wanda, thank you.</p>',
    '<p style="margin:0 0 16px">2026 was our first full year, and you made it special. Thank you for exploring Nigeria with us.</p>',
    '<h2 style="' + h2 + '">What we built in 2026</h2>',
    shipped,
    '<h2 style="' + h2 + '">Coming in 2027</h2>',
    next,
    '<p style="margin:22px 0 16px">We are just getting started.</p>',
    '<p style="margin:0 0 28px"><a href="' + CTA + '" style="display:inline-block;background:#11161A;color:#FAF8F1;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">Start your 2027 on Wanda</a></p>',
    '<p style="margin:0;color:#4B5157">With love,<br><b style="color:#11161A">Matthew and the Wanda team</b></p>',
    '</div></div>',
    '<p style="margin:0 auto;padding:18px 24px 8px;font-size:12px;line-height:1.5;color:#6b7075;text-align:center">You’re getting this because you have a Wanda account. <a href="' + link('/invite') + '" style="color:#6b7075">Invite a friend</a> · <a href="' + unsubscribeUrl + '" style="color:#6b7075">Unsubscribe</a></p>',
    '</div></body></html>'
  ].join('');
}

export function newsletterText(unsubscribeUrl) {
  return [
    'From all of us at Wanda, thank you.',
    '2026 was our first full year, and you made it special. Thank you for exploring Nigeria with us.',
    'WHAT WE BUILT IN 2026\n' + SHIPPED.map(function(s) { return s[0] + ': ' + s[1]; }).join('\n'),
    'COMING IN 2027\n' + NEXT.map(function(s) { return s[0] + ': ' + s[1]; }).join('\n'),
    'We are just getting started.',
    'Start your 2027 on Wanda: ' + CTA,
    'With love,\nMatthew and the Wanda team',
    'You’re getting this because you have a Wanda account. Unsubscribe: ' + unsubscribeUrl
  ].join('\n\n');
}
