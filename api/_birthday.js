// The birthday email: one warm note on the day, from Matthew and the team. Sent by the daily cron
// (api/cron.js) and by the admin "Send birthday wishes" button (send-email type "birthday").
var SITE = 'https://visitnaija.online';
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

export function birthdayEmail(name) {
  var n = esc(name || 'there');
  var cta = SITE + '/explore?utm_source=email&utm_medium=birthday';
  var confetti = ['#F5C518', '#FF5A36', '#00B86B', '#2F5BFF', '#FF4FA3', '#F5C518', '#00B86B', '#FF5A36'].map(function(c, i) {
    return '<span style="display:inline-block;width:' + (i % 2 ? 8 : 12) + 'px;height:' + (i % 2 ? 8 : 12) + 'px;border-radius:' + (i % 3 ? '50%' : '3px') + ';background:' + c + ';margin:0 7px"></span>';
  }).join('');
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="display:none;max-height:0;overflow:hidden">Today is all about you. Happy birthday from everyone at Wanda.</div>',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:22px;overflow:hidden;color:#0f1419">',
    '<div style="background:#0f1419;padding:34px 26px 30px;text-align:center">',
    '<div style="margin:0 0 22px">' + confetti + '</div>',
    '<div style="font-size:54px;line-height:1;margin:0 0 14px">🎂</div>',
    '<h1 style="margin:0;color:#ffffff;font-size:30px;line-height:1.2;font-weight:700">Happy birthday,<br><span style="color:#F5C518">' + n + '</span></h1>',
    '</div>',
    '<div style="padding:26px 24px 28px">',
    '<p style="margin:0 0 14px;font-size:16px;line-height:1.65">Today is all about you. Everyone at Wanda is celebrating with you, and we hope this new year brings good health, big wins and plenty of reasons to smile.</p>',
    '<p style="margin:0 0 22px;font-size:16px;line-height:1.65">Treat yourself today. Find a lovely spot to celebrate, a cake from a local baker or something special from a Nigerian brand.</p>',
    '<a href="' + cta + '" style="display:inline-block;background:#F5C518;color:#0f1419;padding:14px 26px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px">Find a place to celebrate</a>',
    '<p style="margin:26px 0 0;font-size:15px;line-height:1.6;color:#374151">Have a beautiful day,<br><b style="color:#0f1419">Matthew and the Wanda team</b></p>',
    '</div></div>',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;line-height:1.5;margin:18px 0 0">Wanda · Experience Nigeria<br>You can add or change your birthday any time in Edit profile.</p>',
    '</div></body></html>',
  ].join('\n');
  var text = 'Happy birthday, ' + (name || 'there') + '!\n\nToday is all about you. Everyone at Wanda is celebrating with you, and we hope this new year brings good health, big wins and plenty of reasons to smile.\n\nTreat yourself today. Find a lovely spot to celebrate, a cake from a local baker or something special from a Nigerian brand: ' + cta + '\n\nHave a beautiful day,\nMatthew and the Wanda team';
  return { subject: 'Happy birthday, ' + (name || 'there') + ' 🎂', html: html, text: text };
}
