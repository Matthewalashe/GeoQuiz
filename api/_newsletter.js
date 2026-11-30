// The current newsletter. For a new issue, change the key (an issue can only go out once), the flyer and the text.
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = {
  key: 'new-month-2026-12',
  subject: 'Happy New Month! Detty December is here 🎉',
  preview: 'Concerts, getaways, Christmas at the cinema and places to visit across Nigeria this December.',
};

var SECTIONS = [
  ['Detty December, all in one place', 'Wizkid, Davido, Asake, Simi, The Experience, Flytime, ICONIQ and more, with the organisers’ own flyers, times and ticket links, and the Lagos State December calendar.', '/pass', 'See what’s on'],
  ['Getaways for the holidays', 'The Calabar Carnival, the Lagos countdown, beaches, waterfalls and hills across every state. Plan a trip with family or friends and pay for it little by little.', '/getaways', 'Plan a getaway'],
  ['Christmas at the cinema', 'The Four, Bestie, The Secret Lives of Baba Segi’s Wives and more new Nollywood films, with trailers and reviews.', '/movies', 'See the films'],
  ['Go somewhere new', 'Places to eat, stay and visit across all 36 states and the FCT, each with why to visit and what to know before you go.', '/explore', 'Explore Nigeria'],
];

export function newsletterHtml(unsubscribeUrl) {
  var section = function(s) {
    return '<div style="padding:18px 0;border-top:1px solid #e5e3da">'
      + '<h2 style="margin:0 0 4px;font-size:18px;line-height:1.3;color:#11161A">' + s[0] + '</h2>'
      + '<p style="margin:0 0 8px">' + s[1] + '</p>'
      + '<a href="' + SITE_URL + s[2] + '" style="color:#11161A;font-weight:700">' + s[3] + ' &rarr;</a></div>';
  };
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f1;font-family:Arial,Helvetica,sans-serif;color:#11161A">',
    '<div style="display:none;max-height:0;overflow:hidden">' + NEWSLETTER.preview + '</div>',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff">',
    '<a href="' + SITE_URL + '/pass"><img src="' + SITE_URL + '/images/newsletter/new-month-december-2026.jpg" alt="Happy New Month, December. Detty December is here. Let’s make memories. visitnaija.online" width="560" style="display:block;width:100%;height:auto;border:0"></a>',
    '<div style="padding:28px 24px 32px;font-size:16px;line-height:1.6">',
    '<h1 style="margin:0 0 14px;font-size:26px;line-height:1.2">Happy New Month!</h1>',
    '<p style="margin:0 0 16px">May this December bring you joy, family, good food and memories that last into the new year.</p>',
    '<p style="margin:0 0 20px">It’s the best month of the year in Nigeria. Here’s how to make the most of it with Wanda:</p>',
    SECTIONS.map(section).join(''),
    '<p style="margin:24px 0 28px;text-align:center"><a href="' + SITE_URL + '/pass" style="display:inline-block;background:#F5C518;color:#11161A;padding:15px 32px;border-radius:999px;text-decoration:none;font-weight:700;font-size:17px">See what’s on this December</a></p>',
    '<div style="padding:20px;background:#11161A;color:#FAF8F1;border-radius:12px">',
    '<h2 style="margin:0 0 6px;font-size:18px;line-height:1.3;color:#F5C518">Got a business or an event?</h2>',
    '<p style="margin:0 0 10px">Put it in front of people looking for what you offer.</p>',
    '<a href="' + SITE_URL + '/list-your-business" style="color:#FAF8F1;font-weight:700">List your business</a> &nbsp;·&nbsp; <a href="' + SITE_URL + '/pass/create" style="color:#FAF8F1;font-weight:700">Create an event</a>',
    '</div>',
    '<p style="margin:26px 0 0">Have a wonderful December, a merry Christmas and a happy new year,<br>Matthew and the Wanda team</p>',
    '</div></div>',
    '<p style="max-width:560px;margin:0 auto;padding:16px 24px 28px;font-size:12px;line-height:1.5;color:#6b7075;text-align:center">You’re getting this because you have a Wanda account. <a href="' + unsubscribeUrl + '" style="color:#6b7075">Unsubscribe</a></p>',
    '</body></html>'
  ].join('');
}

export function newsletterText(unsubscribeUrl) {
  return [
    'Happy New Month!',
    'May this December bring you joy, family, good food and memories that last into the new year. It’s the best month of the year in Nigeria. Here’s how to make the most of it with Wanda:',
    SECTIONS.map(function(s) { return s[0] + ': ' + s[1] + '\n' + SITE_URL + s[2]; }).join('\n\n'),
    'Got a business or an event? Put it in front of people looking for what you offer.\nList your business: ' + SITE_URL + '/list-your-business\nCreate an event: ' + SITE_URL + '/pass/create',
    'Have a wonderful December, a merry Christmas and a happy new year,\nMatthew and the Wanda team',
    'You’re getting this because you have a Wanda account. Unsubscribe: ' + unsubscribeUrl
  ].join('\n\n');
}
