// The current newsletter. For a new issue, change the key (an issue can only go out once), the flyer and the text.
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = {
  key: 'new-month-2026-11',
  subject: 'Happy New Month from Wanda 🎉',
  preview: 'New places to learn, work and have fun this November.',
};

var SECTIONS = [
  ['Learn and work', 'Find libraries, innovation hubs and coworking spaces, with what they offer and how to get there.', '/explore?category=learn', 'Find a space'],
  ['Have fun', 'Plan your next outing with parks, cinemas, games and days out across Lagos.', '/explore?category=see', 'See what to do'],
  ['Buy Nigerian', 'Support local shops, brands and artisans, and discover something made here at home.', '/explore?category=shop', 'Shop local'],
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
    '<a href="' + SITE_URL + '/explore"><img src="' + SITE_URL + '/images/newsletter/new-month-november-2026-v3.jpg" alt="Happy New Month, November. New places, new smiles. visitnaija.online" width="560" style="display:block;width:100%;height:auto;border:0"></a>',
    '<div style="padding:28px 24px 32px;font-size:16px;line-height:1.6">',
    '<h1 style="margin:0 0 14px;font-size:26px;line-height:1.2">Happy New Month!</h1>',
    '<p style="margin:0 0 16px">May this November bring you new places, new people and new opportunities.</p>',
    '<p style="margin:0 0 20px">Make it a month to remember. Here’s what you can discover on Wanda:</p>',
    SECTIONS.map(section).join(''),
    '<p style="margin:24px 0 28px;text-align:center"><a href="' + SITE_URL + '/explore" style="display:inline-block;background:#F5C518;color:#11161A;padding:15px 32px;border-radius:999px;text-decoration:none;font-weight:700;font-size:17px">Start exploring Wanda</a></p>',
    '<div style="padding:20px;background:#11161A;color:#FAF8F1;border-radius:12px">',
    '<h2 style="margin:0 0 6px;font-size:18px;line-height:1.3;color:#F5C518">Got a business or an event?</h2>',
    '<p style="margin:0 0 10px">Put it in front of people looking for what you offer.</p>',
    '<a href="' + SITE_URL + '/list-your-business" style="color:#FAF8F1;font-weight:700">List your business</a> &nbsp;·&nbsp; <a href="' + SITE_URL + '/pass/create" style="color:#FAF8F1;font-weight:700">Create an event</a>',
    '</div>',
    '<p style="margin:26px 0 0">Have a wonderful month,<br>Matthew and the Wanda team</p>',
    '</div></div>',
    '<p style="max-width:560px;margin:0 auto;padding:16px 24px 28px;font-size:12px;line-height:1.5;color:#6b7075;text-align:center">You’re getting this because you have a Wanda account. <a href="' + unsubscribeUrl + '" style="color:#6b7075">Unsubscribe</a></p>',
    '</body></html>'
  ].join('');
}

export function newsletterText(unsubscribeUrl) {
  return [
    'Happy New Month!',
    'May this November bring you new places, new people and new opportunities. Make it a month to remember. Here’s what you can discover on Wanda:',
    SECTIONS.map(function(s) { return s[0] + ': ' + s[1] + '\n' + SITE_URL + s[2]; }).join('\n\n'),
    'Got a business or an event? Put it in front of people looking for what you offer.\nList your business: ' + SITE_URL + '/list-your-business\nCreate an event: ' + SITE_URL + '/pass/create',
    'Have a wonderful month,\nMatthew and the Wanda team',
    'You’re getting this because you have a Wanda account. Unsubscribe: ' + unsubscribeUrl
  ].join('\n\n');
}
