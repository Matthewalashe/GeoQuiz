// The inaugural members' thank you email: one note with their gift, from Matthew and the team.
// Sent by the daily cron (api/cron.js), 40 a day (see supabase/update-2026-12-16c-inaugural-gift.sql).
var SITE = 'https://visitnaija.online';
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

export function giftEmail(name, naira) {
  var n = esc(name || 'there');
  var amount = '₦' + Number(naira || 0).toLocaleString('en-NG');
  var cta = SITE + '/dashboard?tab=wallet&utm_source=email&utm_medium=inaugural-gift';
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="display:none;max-height:0;overflow:hidden">' + amount + ' is in your Wanda wallet. Thank you for being here from the start.</div>',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:22px;overflow:hidden;color:#0f1419">',
    '<div style="background:#0f1419;padding:34px 26px 30px;text-align:center">',
    '<p style="margin:0 0 14px;color:#F5C518;font-size:12px;letter-spacing:0.14em;font-weight:700">INAUGURAL MEMBER · 2025</p>',
    '<h1 style="margin:0;color:#ffffff;font-size:28px;line-height:1.25;font-weight:700">Thank you, ' + n + '</h1>',
    '<p style="margin:18px 0 0;color:#ffffff;font-size:40px;line-height:1;font-weight:700">' + amount + '</p>',
    '<p style="margin:8px 0 0;color:#d1d5db;font-size:14px">is in your Wanda wallet</p>',
    '</div>',
    '<div style="padding:26px 24px 28px">',
    '<p style="margin:0 0 14px;font-size:16px;line-height:1.65">You were one of the very first people on Wanda. In 2025 you played our games, explored Lagos with us and helped shape what Wanda is becoming. We haven’t forgotten.</p>',
    '<p style="margin:0 0 22px;font-size:16px;line-height:1.65">As a thank you, we’ve put ' + amount + ' in your wallet. It’s our gift to you as one of our inaugural members, ready to use on Wanda.</p>',
    '<a href="' + cta + '" style="display:inline-block;background:#F5C518;color:#0f1419;padding:14px 26px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px">See your wallet</a>',
    '<p style="margin:26px 0 0;font-size:15px;line-height:1.6;color:#374151">Thank you for being here from the start,<br><b style="color:#0f1419">Matthew and the Wanda team</b></p>',
    '</div></div>',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;line-height:1.5;margin:18px 0 0">Wanda · Experience Nigeria</p>',
    '</div></body></html>',
  ].join('\n');
  var text = 'Thank you, ' + (name || 'there') + '\n\n' + amount + ' is in your Wanda wallet.\n\n'
    + 'You were one of the very first people on Wanda. In 2025 you played our games, explored Lagos with us and helped shape what Wanda is becoming. We haven’t forgotten.\n\n'
    + 'As a thank you, we’ve put ' + amount + ' in your wallet. It’s our gift to you as one of our inaugural members, ready to use on Wanda.\n\n'
    + 'See your wallet: ' + cta + '\n\nThank you for being here from the start,\nMatthew and the Wanda team';
  return { subject: 'A thank you gift from Wanda 🎁', html: html, text: text };
}
