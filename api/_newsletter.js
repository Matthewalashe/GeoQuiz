// The current newsletter. For a new issue, change the key (an issue can only go out once), the picture and the text.
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = {
  key: 'christmas-2026',
  label: 'Christmas card',
  subject: 'Merry Christmas from Wanda 🎄',
  preview: 'Thank you for exploring Nigeria with us this year. Here’s to more good times together in 2027.',
};

var CARD = SITE_URL + '/images/cards/christmas-2026.jpg';
var CTA = SITE_URL + '/pass?utm_source=email&utm_medium=christmas-2026';

export function newsletterHtml(unsubscribeUrl) {
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>',
    '<body style="margin:0;padding:0;background:#f4f2ec;font-family:Arial,Helvetica,sans-serif;color:#11161A">',
    '<div style="display:none;max-height:0;overflow:hidden">' + NEWSLETTER.preview + '</div>',
    '<div style="max-width:560px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#FAF8F1;border:1px solid #e7e1d2;border-radius:22px;overflow:hidden">',
    '<img src="' + CARD + '" alt="Merry Christmas from Wanda. Ẹ kú ọdún, Barka da Kirsimeti, Ekeresimesi ọma. Thank you for exploring Nigeria with us this year." width="560" style="display:block;width:100%;height:auto;border:0">',
    '<div style="padding:6px 28px 32px;font-size:16px;line-height:1.65">',
    '<p style="margin:0 0 16px">From all of us at Wanda, merry Christmas.</p>',
    '<p style="margin:0 0 16px">This year you helped us find Nigeria’s best concerts, places to eat, getaways and quiet corners, and you shared them with the people you love. Thank you for being part of it.</p>',
    '<p style="margin:0 0 24px">We hope today is full of good food, family and friends. The countdown to 2027 is on, and there’s still plenty to enjoy before the year ends.</p>',
    '<p style="margin:0 0 28px"><a href="' + CTA + '" style="display:inline-block;background:#11161A;color:#FAF8F1;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">See what’s on this week</a></p>',
    '<p style="margin:0;color:#4B5157">Warm wishes,<br><b style="color:#11161A">Matthew and the Wanda team</b></p>',
    '</div></div>',
    '<p style="margin:0 auto;padding:18px 24px 8px;font-size:12px;line-height:1.5;color:#6b7075;text-align:center">You’re getting this because you have a Wanda account. <a href="' + unsubscribeUrl + '" style="color:#6b7075">Unsubscribe</a></p>',
    '</div></body></html>'
  ].join('');
}

export function newsletterText(unsubscribeUrl) {
  return [
    'Merry Christmas from Wanda',
    'Ẹ kú ọdún · Barka da Kirsimeti · Ekeresimesi ọma',
    'This year you helped us find Nigeria’s best concerts, places to eat, getaways and quiet corners, and you shared them with the people you love. Thank you for being part of it.',
    'We hope today is full of good food, family and friends. The countdown to 2027 is on, and there’s still plenty to enjoy before the year ends.',
    'See what’s on this week: ' + CTA,
    'Warm wishes,\nMatthew and the Wanda team',
    'You’re getting this because you have a Wanda account. Unsubscribe: ' + unsubscribeUrl
  ].join('\n\n');
}
