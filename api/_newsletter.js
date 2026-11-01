// The current newsletter. For a new issue, change the key (an issue can only go out once) and the text.
// Written like a personal note on purpose: heavy designs and buttons push an email into Gmail's Promotions tab.
var SITE_URL = 'https://visitnaija.online';

export var NEWSLETTER = {
  key: 'new-month-2026-11',
  subject: 'Happy new month',
};

export function newsletterHtml(unsubscribeUrl) {
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222222">',
    '<p>Hi,</p>',
    '<p>Happy new month! I hope November brings you good health, new opportunities and plenty to smile about.</p>',
    '<p><img src="' + SITE_URL + '/images/newsletter/new-month-november-2026-v3.jpg" alt="Happy New Month, November. New places, new smiles. visitnaija.online" width="480" style="display:block;width:100%;max-width:480px;height:auto;border-radius:8px"></p>',
    '<p>We’ve been adding more places across Lagos to Wanda, including libraries, innovation hubs, coworking spaces and parks. If you’re looking for somewhere new to learn, work or relax this month, have a look: <a href="' + SITE_URL + '/explore">visitnaija.online/explore</a></p>',
    '<p>Matthew<br>Founder, Wanda</p>',
    '<p style="font-size:12px;color:#777777">You’re getting this because you have a Wanda account. <a href="' + unsubscribeUrl + '" style="color:#777777">Unsubscribe</a></p>',
    '</body></html>'
  ].join('');
}

export function newsletterText(unsubscribeUrl) {
  return [
    'Hi,',
    'Happy new month! I hope November brings you good health, new opportunities and plenty to smile about.',
    'We’ve been adding more places across Lagos to Wanda, including libraries, innovation hubs, coworking spaces and parks. If you’re looking for somewhere new to learn, work or relax this month, have a look: ' + SITE_URL + '/explore',
    'Matthew\nFounder, Wanda',
    'You’re getting this because you have a Wanda account. Unsubscribe: ' + unsubscribeUrl
  ].join('\n\n');
}
