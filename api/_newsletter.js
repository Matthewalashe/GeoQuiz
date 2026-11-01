// The current newsletter. For a new issue, change the key (an issue can only go out once) and the text.
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = {
  key: 'new-month-2026-11',
  subject: 'Happy New Month from Wanda',
  preview: 'New places to learn, work and have fun this November.',
};

export function newsletterHtml(unsubscribeUrl) {
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f1;font-family:Arial,Helvetica,sans-serif;color:#11161A">',
    '<div style="display:none;max-height:0;overflow:hidden">' + NEWSLETTER.preview + '</div>',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff">',
    '<img src="' + SITE_URL + '/images/newsletter/new-month-november-2026.png?v=2" alt="Happy New Month, November. Discover something new near you on Wanda." width="560" style="display:block;width:100%;height:auto">',
    '<div style="padding:28px 24px 32px;font-size:16px;line-height:1.6">',
    '<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25">Happy New Month!</h1>',
    '<p style="margin:0 0 16px">May this November bring you new places, new people and new opportunities.</p>',
    '<p style="margin:0 0 10px">Here’s what you can discover on Wanda this month:</p>',
    '<ul style="margin:0 0 22px;padding-left:20px">',
    '<li style="margin-bottom:8px"><b>Learn and work:</b> libraries, innovation hubs and coworking spaces.</li>',
    '<li style="margin-bottom:8px"><b>Have fun:</b> parks, cinemas, games and days out.</li>',
    '<li><b>Buy Nigerian:</b> local shops, brands and artisans.</li>',
    '</ul>',
    '<p style="margin:0 0 24px"><a href="' + SITE_URL + '/explore" style="display:inline-block;background:#11161A;color:#ffffff;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:700">Explore Wanda</a></p>',
    '<p style="margin:0">Have a wonderful month,<br>Matthew and the Wanda team</p>',
    '</div></div>',
    '<p style="max-width:560px;margin:0 auto;padding:16px 24px 28px;font-size:12px;line-height:1.5;color:#6b7075;text-align:center">You’re getting this because you have a Wanda account. <a href="' + unsubscribeUrl + '" style="color:#6b7075">Unsubscribe</a></p>',
    '</body></html>'
  ].join('');
}
