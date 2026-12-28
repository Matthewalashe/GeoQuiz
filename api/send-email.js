import https from 'https';
import crypto from 'crypto';
import qrcode from 'qrcode-generator';
import { userFromToken, serviceRest, serviceRpc, serviceUserEmail, serviceAllEmails, supabaseConfigured } from './_supabase.js';
import { birthdayEmail } from './_birthday.js';
import { NEWSLETTER, DEFAULT_LETTER, LIBRARY, cleanLetter, absolute, newsletterHtml, newsletterText } from './_newsletter.js';
import { sendMail, inboundMail } from './_mail.js';
import { xPost, xCallback } from './_x.js';
import { socialPost, socialCallback } from './_social.js';

var RESEND_API_KEY = process.env.RESEND_API_KEY || '';
var FROM_EMAIL = 'Wanda <hello@visitnaija.online>';
var SITE_URL = 'https://visitnaija.online';
// everyone with CMS → Mail: admins and moderators (the database's mail_is_staff says the same)
var MAIL_STAFF = ['admin', 'super_admin', 'moderator'];

function esc(s) {
  if (!s) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function postResend(payload) {
  return new Promise(function(resolve, reject) {
    var body = JSON.stringify(payload);
    var opts = {
      hostname: 'api.resend.com',
      port: 443,
      path: '/emails',
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    };
    var req = https.request(opts, function(res) {
      var chunks = [];
      res.on('data', function(c) { chunks.push(c); });
      res.on('end', function() {
        var raw = Buffer.concat(chunks).toString();
        try {
          var parsed = JSON.parse(raw);
          resolve({ ok: res.statusCode < 300, status: res.statusCode, data: parsed });
        } catch {
          resolve({ ok: false, status: res.statusCode, data: { raw: raw } });
        }
      });
    });
    req.on('error', function(e) { reject(e); });
    req.write(body);
    req.end();
  });
}

function buildWelcome(data) {
  var name = esc(data.username || 'Explorer');
  var subj = 'Welcome to Wanda, ' + (data.username || 'Explorer') + '!';
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f8f9fa;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:600px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06)">',
    // Header
    '<div style="text-align:center;padding:32px 24px 16px;background:linear-gradient(135deg,#FFF8ED,#ffffff)">',
    '<img src="' + SITE_URL + '/wanda-logo.png" alt="Wanda" style="height:48px;margin-bottom:12px">',
    '<h1 style="color:#B07C2E;font-size:22px;margin:0 0 4px">Welcome to Wanda!</h1>',
    '<p style="color:#6b7280;font-size:14px;margin:0">We\'re glad you\'re here, ' + name + '</p>',
    '</div>',
    // Body
    '<div style="padding:28px 24px;color:#374151;font-size:15px;line-height:1.7">',
    '<p style="margin:0 0 16px">Hello,</p>',
    '<p style="margin:0 0 16px">We built Wanda because we wanted a better way to discover Nigeria. A simple, fast, and beautiful way to explore places, find trusted vendors, shop local, and experience the culture, all in one app.</p>',
    '<p style="margin:0 0 16px">We\'re just getting started, and having you here means a lot.</p>',
    // Features table
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">',
    _fRow('Explore Lagos', 'Restaurants, hotels, beaches, parks & hidden gems'),
    _fRow('Play Geography Games', '8 game modes: quiz, trivia, word games, puzzles & more'),
    _fRow('Earn XP & Climb Leagues', 'Bronze, Silver, Gold, Diamond: compete on the leaderboard'),
    _fRow('List Your Business Free', 'Get discovered by thousands of users across Nigeria'),
    _fRow('Events & Wanda Pass', 'Discover events, RSVP, and access exclusive experiences'),
    '</table>',
    '<p style="margin:0 0 8px">Explore freely,</p>',
    '<div><div style="color:#B07C2E;font-weight:600">Matthew Alashe</div><div style="color:#6b7280;font-size:13px">Founder, Wanda</div></div>',
    '</div>',
    // CTA
    '<div style="text-align:center;padding:8px 24px 28px">',
    '<a href="' + SITE_URL + '/explore" style="display:inline-block;background:linear-gradient(135deg,#C8963E,#E8C97A);color:#ffffff;padding:14px 32px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px;box-shadow:0 2px 8px rgba(200,150,62,0.3)">Start Exploring &rarr;</a>',
    '</div>',
    '</div>',
    // Footer
    '<div style="text-align:center;padding:20px 24px">',
    '<p style="color:#9ca3af;font-size:12px;margin:0 0 4px">Wanda · Experience Nigeria</p>',
    '<p style="color:#9ca3af;font-size:12px;margin:0">Built with love by <a href="' + SITE_URL + '" style="color:#B07C2E;text-decoration:none">WhiteArts Technologies</a></p>',
    '</div>',
    '</div></body></html>'
  ].join('\n');
  return { subject: subj, html: html };
}

function buildApproval(data) {
  var name = esc(data.name || 'Your listing');
  // every listing is a business (trades are Services), so one wording for all
  var typeLabel = 'business listing';
  var typeIcon = 'Business';
  var subj = 'Your ' + typeLabel + ' "' + (data.name || '') + '" is now live on Wanda!';
  var listingUrl = SITE_URL + '/business/' + (data.listingId || '');

  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f8f9fa;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:600px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06)">',
    // Header
    '<div style="text-align:center;padding:32px 24px 16px;background:linear-gradient(135deg,#FFF8ED,#ffffff)">',
    '<img src="' + SITE_URL + '/wanda-logo.png" alt="Wanda" style="height:48px;margin-bottom:12px">',
    '<div style="display:inline-block;background:#FFF8ED;color:#B07C2E;padding:4px 12px;border-radius:100px;font-size:12px;font-weight:600;border:1px solid #F0DDB8;margin-bottom:12px">' + typeIcon + '</div>',
    '<h1 style="color:#B07C2E;font-size:22px;margin:0 0 4px">You\'re Live on Wanda!</h1>',
    '<p style="color:#6b7280;font-size:14px;margin:0">Your ' + typeLabel + ' has been approved</p>',
    '</div>',
    // Body
    '<div style="padding:28px 24px;color:#374151;font-size:15px;line-height:1.7">',
    '<p style="margin:0 0 16px">Great news! Your listing has been reviewed and approved by our team.</p>',
    '<div style="background:#FFFBF0;border:1px solid #F0DDB8;border-radius:12px;padding:16px;margin:16px 0;text-align:center">',
    '<h3 style="color:#B07C2E;font-size:18px;margin:0 0 4px">' + name + '</h3>',
    '<div style="color:#6b7280;font-size:13px">' + typeIcon + ' &middot; Now visible to all Wanda users</div>',
    '</div>',
    '<p style="margin:0 0 16px">People across Lagos can now find you when they search on Wanda. Here\'s what else you can do:</p>',
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">',
    _fRow('Add Photos', 'Upload photos of your work or business to attract more customers'),
    _fRow('Share Your Profile', 'Send your Wanda listing link to friends and customers'),
    _fRow('Play Games & Earn Rewards', 'Geography quizzes, trivia and puzzles: earn XP'),
    _fRow('Explore Lagos', 'Discover restaurants, hotels, beaches & hidden gems near you'),
    _fRow('Join the Community', 'Connect with fellow Nigerians: share tips, post reviews, chat'),
    '</table>',
    '<p style="margin:0 0 16px">Thank you for being part of Wanda. Together, we\'re building a better way to discover Nigeria.</p>',
    '<div><div style="color:#B07C2E;font-weight:600">Matthew Alashe</div><div style="color:#6b7280;font-size:13px">Founder, Wanda</div></div>',
    '</div>',
    // CTA
    '<div style="text-align:center;padding:8px 24px 28px">',
    '<a href="' + listingUrl + '" style="display:inline-block;background:linear-gradient(135deg,#C8963E,#E8C97A);color:#ffffff;padding:14px 32px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px;box-shadow:0 2px 8px rgba(200,150,62,0.3)">View Your Listing &rarr;</a>',
    '</div>',
    '</div>',
    // Footer
    '<div style="text-align:center;padding:20px 24px">',
    '<p style="color:#9ca3af;font-size:12px;margin:0 0 4px">Wanda · Experience Nigeria</p>',
    '<p style="color:#9ca3af;font-size:12px;margin:0">Built with love by <a href="' + SITE_URL + '" style="color:#B07C2E;text-decoration:none">WhiteArts Technologies</a></p>',
    '</div>',
    '</div></body></html>'
  ].join('\n');
  return { subject: subj, html: html };
}

function _fRow(title, desc) {
  return '<tr><td style="padding:10px 0;border-bottom:1px solid #f3f4f6">'
    + '<table cellpadding="0" cellspacing="0" border="0"><tr>'
    + '<td style="width:8px;vertical-align:top;padding-right:12px;color:#C8963E;font-weight:bold">&bull;</td>'
    + '<td style="color:#374151;font-size:14px"><strong style="color:#111827;display:block;margin-bottom:2px">' + esc(title) + '</strong>'
    + '<span style="color:#6b7280;font-size:13px">' + esc(desc) + '</span></td>'
    + '</tr></table></td></tr>';
}

function buildBusinessUpdate(data) {
  var name = esc(data.businessName || 'your business');
  var subj = '🏪 Update your profile on Wanda, new features available!';
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f8f9fa;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:600px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.06)">',
    '<div style="text-align:center;padding:32px 24px 16px;background:linear-gradient(135deg,#FFF8ED,#ffffff)">',
    '<img src="' + SITE_URL + '/wanda-logo.png" alt="Wanda" style="height:48px;margin-bottom:12px">',
    '<h1 style="color:#B07C2E;font-size:22px;margin:0 0 4px">New Features for ' + name + '!</h1>',
    '<p style="color:#6b7280;font-size:14px;margin:0">Your Wanda business profile just got an upgrade</p>',
    '</div>',
    '<div style="padding:28px 24px;color:#374151;font-size:15px;line-height:1.7">',
    '<p style="margin:0 0 16px">Hello!</p>',
    '<p style="margin:0 0 16px">We\'ve added exciting new features to help your business stand out on Wanda. Here\'s what you can do now:</p>',
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">',
    _fRow('Create a Portfolio', 'Showcase your best work with photos and descriptions'),
    _fRow('Add a Cover Image', 'Make your profile visually stunning with a banner image'),
    _fRow('Update Your Bio', 'Tell customers what makes your business special'),
    _fRow('Add Contact Details', 'Phone, website, and social media links'),
    _fRow('Get Verified', 'Build trust with a verification badge'),
    '</table>',
    '<p style="margin:0 0 16px">These updates help customers find and trust your business. The more complete your profile, the more visibility you get!</p>',
    '<div><div style="color:#B07C2E;font-weight:600">Matthew Alashe</div><div style="color:#6b7280;font-size:13px">Founder, Wanda</div></div>',
    '</div>',
    '<div style="text-align:center;padding:8px 24px 28px">',
    '<a href="' + SITE_URL + '/dashboard" style="display:inline-block;background:linear-gradient(135deg,#C8963E,#E8C97A);color:#ffffff;padding:14px 32px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px;box-shadow:0 2px 8px rgba(200,150,62,0.3)">Update Your Profile &rarr;</a>',
    '</div>',
    '</div>',
    '<div style="text-align:center;padding:20px 24px">',
    '<p style="color:#9ca3af;font-size:12px;margin:0 0 4px">Wanda · Experience Nigeria</p>',
    '<p style="color:#9ca3af;font-size:12px;margin:0">Built with love by <a href="' + SITE_URL + '" style="color:#B07C2E;text-decoration:none">WhiteArts Technologies</a></p>',
    '</div>',
    '</div></body></html>'
  ].join('\n');
  return { subject: subj, html: html };
}


// ─── Shop check-up (staff): tells a shop owner what their page is missing ───
// The client sends only the listing id with a staff session. What's missing, and the owner's
// address, come from the database here, so this can't be pointed at anyone else.
export function shopGaps(l) {
  var gaps = [];
  var photos = Array.isArray(l.photos) ? l.photos.filter(Boolean) : [];
  if (l.verified_brand && !l.cover_url) gaps.push(['A cover photo', 'The wide picture at the top of your brand page. A bright photo of your shop, your products or your team.']);
  if (photos.length < 3) gaps.push(['Photos of your products or space', photos.length ? 'You have ' + photos.length + '. Add a few more so people see what you offer.' : 'Add at least three clear, well-lit photos of what you sell or do. The first one is the cover of your page.']);
  if (!l.logo_url) gaps.push(['Your logo', 'It shows next to your name everywhere on Wanda.']);
  if (!l.description || String(l.description).trim().length < 60) gaps.push(['A short description', 'Two or three lines on what you offer and what makes you different.']);
  var catalog = Array.isArray(l.catalog) ? l.catalog : [];
  if (!catalog.length) gaps.push(['Your products and prices', 'List what you sell with prices, so customers can order and pay on Wanda.']);
  return gaps;
}
function buildShopNudge(l, gaps) {
  var name = esc(l.name || 'your shop');
  var link = SITE_URL + '/dashboard?tab=seller';
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:560px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border-radius:18px;overflow:hidden">',
    '<div style="background:#0f1419;padding:28px 24px"><img src="' + SITE_URL + '/wanda-logo.png" alt="Wanda" style="height:36px"><h1 style="color:#ffffff;font-size:22px;line-height:1.25;margin:18px 0 0">Let’s make ' + name + ' look its best</h1></div>',
    '<div style="padding:24px;color:#0f1419;font-size:15px;line-height:1.65">',
    '<p style="margin:0 0 14px">Hello,</p>',
    '<p style="margin:0 0 14px">Thank you for being on Wanda. People decide in a second whether to tap on a shop, and pictures do most of the work. Your page is live, but a few things would help it stand out:</p>',
    '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px">',
    gaps.map(function (g) { return _fRow(g[0], g[1]); }).join(''),
    '</table>',
    '<p style="margin:0 0 20px">It takes about five minutes. Shops with a cover photo and product pictures get far more visits and messages.</p>',
    '<div style="text-align:center;margin:0 0 22px"><a href="' + link + '" style="display:inline-block;background:#F5C518;color:#0f1419;padding:14px 30px;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px">Update my shop</a></div>',
    '<p style="margin:0">Reply to this email if you need a hand.</p>',
    '<p style="margin:16px 0 0"><strong>Matthew Alashe</strong><br><span style="color:#536471;font-size:13px">Founder, Wanda</span></p>',
    '</div></div>',
    '<p style="text-align:center;color:#8b98a5;font-size:12px;margin:16px 0 0">Wanda · Find what’s good near you</p>',
    '</div></body></html>'
  ].join('\n');
  return { subject: 'A few photos will make ' + (l.name || 'your shop') + ' stand out on Wanda', html: html };
}
async function sendShopNudge(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!who) { res.status(401).json({ error: 'Sign in again' }); return; }
  var me = await serviceRest('profiles?id=eq.' + who.id + '&select=role');
  if (!me || !me[0] || ['admin', 'super_admin'].indexOf(String(me[0].role || '').toLowerCase()) < 0) { res.status(403).json({ error: 'Admins only' }); return; }
  var id = String((body.data && body.data.listingId) || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Missing shop' }); return; }
  var rows = await serviceRest('business_listings?id=eq.' + id + '&select=id,name,submitted_by,photos,cover_url,logo_url,description,catalog,verified_brand');
  var l = rows && rows[0];
  if (!l || !l.submitted_by) { res.status(404).json({ error: 'No owner on this shop' }); return; }
  var gaps = shopGaps(l);
  if (!gaps.length) { res.status(200).json({ success: true, skipped: 'complete' }); return; }
  var to = await serviceUserEmail(l.submitted_by);
  if (!to) { res.status(404).json({ error: 'The owner has no email' }); return; }
  var email = buildShopNudge(l, gaps);
  var result = await postResend({ from: FROM_EMAIL, to: [to], reply_to: 'hello@visitnaija.online', subject: email.subject, html: email.html });
  if (!result.ok) { res.status(result.status || 500).json({ error: (result.data && result.data.message) || 'Failed' }); return; }
  await serviceRest('notifications', { method: 'POST', body: { user_id: l.submitted_by, type: 'business_update', title: 'Make your shop stand out', body: 'Add ' + gaps.map(function (g) { return g[0].toLowerCase(); }).slice(0, 2).join(' and ') + ' so more people tap on ' + (l.name || 'your shop') + '.', icon: '📸', link: '/dashboard?tab=seller' } }).catch(function () {});
  res.status(200).json({ success: true, gaps: gaps.length });
}

// ─── Access card when a host approves a guest ───────────────
// The client sends only the RSVP id with the host's session: who it goes to and what it says
// come from the database, so this can't be used to email anyone else.
function fmtWhen(ev) {
  var d = new Date(ev.start_date);
  var day = d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
  var time = ev.start_time ? ev.start_time.slice(0, 5) : d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' });
  return day + ' · ' + time;
}

/** The day-after invitation for a guest who still has no account (sent by /api/cron, once per email). */
export function buildJoinInvite(g) {
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:20px;padding:24px 22px;color:#0f1419">',
    '<img src="' + SITE_URL + '/wanda-logo.png" alt="Wanda" style="height:32px;margin-bottom:16px">',
    '<p style="margin:0 0 12px;font-size:15px;line-height:1.6">Hi ' + esc(g.name || 'there') + ',</p>',
    '<p style="margin:0 0 12px;font-size:15px;line-height:1.6">You’re on the list for <b>' + esc(g.title) + '</b>. Your pass is in your earlier email, and you can keep it safe in a free Wanda account.</p>',
    '<p style="margin:0;font-size:15px;line-height:1.6">On Wanda you can also find events, places to eat and stay, shops and services across Lagos, book appointments and host your own events.</p>',
    joinBlock(g.email, '/pass/' + g.slug + '/ticket?t=' + g.rsvp_id),
    '</div>',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;margin:18px 0 0">Wanda · Experience Nigeria. We send this once.</p>',
    '</div></body></html>'
  ].join('\n');
  return { subject: 'Keep your pass for ' + g.title + ' on Wanda', html: html };
}

/** "Keep your pass in Wanda": the sign-up invitation for guests, with their email filled in. */
export function joinBlock(email, back) {
  var link = SITE_URL + '/auth?mode=signup&email=' + encodeURIComponent(email) + '&redirect=' + encodeURIComponent(back);
  return [
    '<div style="margin:18px 0 0;padding:20px;border-radius:18px;background:#0f1419;color:#ffffff">',
    '<p style="margin:0 0 6px;font-size:17px;font-weight:700">Keep this pass safe on Wanda</p>',
    '<p style="margin:0 0 14px;color:#b9bcc0;font-size:14px;line-height:1.55">Create your free account with ' + esc(email) + ' and this pass moves in: all your passes on any phone, reminders before events, and one-tap RSVPs next time.</p>',
    '<a href="' + link + '" style="display:inline-block;background:#F5C518;color:#0f1419;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">Create my free account</a>',
    '</div>'
  ].join('\n');
}

// the rest of Wanda, linked from transactional emails as one plain line
var MORE_ON_WANDA = [['Explore places', '/explore'], ['Events', '/pass'], ['Create an event', '/pass/create'], ['Sell on Wanda', '/list-your-business'], ['Play', '/play']];

function buildAccessCard(ev, rsvp, name, mode) {
  var approved = mode === 'approved';
  var pass = SITE_URL + '/pass/' + ev.slug + '/ticket?t=' + rsvp.id;
  var where = ev.venue_type === 'virtual' ? 'Online (the link is on your pass)' : [ev.venue_name, ev.venue_address].filter(Boolean).join(', ') || 'Venue on the event page';
  var row = function(k, v) { return '<tr><td style="padding:6px 0;color:#6b7280;font-size:13px;width:90px;vertical-align:top">' + k + '</td><td style="padding:6px 0;color:#0f1419;font-size:14px;font-weight:600">' + v + '</td></tr>'; };
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<p style="margin:0 0 14px;color:#0f1419;font-size:15px;line-height:1.6">Hi ' + esc(name) + ',<br>' + (approved ? 'Good news: the host approved your request.' : mode === 'sent' ? 'The organisers have sent you a pass' + (rsvp.ticket_name ? ' (' + esc(rsvp.ticket_name) + ')' : '') + '.' : mode === 'paid' ? 'The organiser confirmed your payment.' : rsvp.payment_status === 'paid' ? 'Your ticket is confirmed.' : 'You’re on the list.') + ' Here is your access card. Show the code at the door.</p>',
    // the organiser's own design, when they uploaded one
    ev.pass_style && ev.pass_style.mode === 'custom' && ev.pass_style.image ? '<img src="' + esc(ev.pass_style.image) + '" alt="" width="520" style="display:block;width:100%;border-radius:20px;margin:0 0 14px">' : '',
    // the card
    '<div style="background:#0f1419;border-radius:20px;overflow:hidden;color:#ffffff">',
    ev.image_url ? '<img src="' + esc(ev.image_url) + '" alt="" width="520" style="display:block;width:100%;max-height:220px;object-fit:cover">' : '',
    '<div style="padding:20px 22px 8px">',
    '<div style="display:inline-block;background:#F5C518;color:#0f1419;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700">' + (rsvp.ticket_name ? esc(rsvp.ticket_name) + ' · ' : '') + (approved ? 'Approved' : mode === 'sent' ? 'Complimentary' : rsvp.payment_status === 'paid' && Number(rsvp.amount) === 0 ? 'Free' : mode === 'paid' || rsvp.payment_status === 'paid' ? 'Paid' : 'Pass') + ' · ' + (rsvp.qty > 1 ? 'Admits ' + rsvp.qty : 'Admit one') + '</div>',
    '<h1 style="margin:12px 0 4px;font-size:22px;line-height:1.25">' + esc(ev.title) + '</h1>',
    '<p style="margin:0;color:rgba(255,255,255,0.7);font-size:14px">' + esc(fmtWhen(ev)) + '</p>',
    '</div>',
    '<div style="margin:14px 22px 22px;background:#ffffff;border-radius:16px;padding:18px;text-align:center">',
    '<img src="cid:pass-qr" alt="Your entry code" width="200" height="200" style="display:block;margin:0 auto;width:200px;height:200px">',
    '<p style="margin:10px 0 0;color:#0f1419;font-size:15px;font-weight:700">' + esc(name) + '</p>',
    '<p style="margin:2px 0 0;color:#6b7280;font-size:12px">Pass ' + esc(rsvp.id.slice(0, 8).toUpperCase()) + '</p>',
    '</div></div>',
    // details
    '<div style="background:#ffffff;border-radius:16px;border:1px solid #e5e7eb;padding:16px 20px;margin-top:14px">',
    '<table width="100%" cellpadding="0" cellspacing="0" border="0">',
    row('When', esc(fmtWhen(ev))),
    row('Where', esc(where)),
    ev.description ? row('About', esc(String(ev.description).slice(0, 260)) + (String(ev.description).length > 260 ? '…' : '')) : '',
    '</table></div>',
    '<div style="text-align:center;padding:20px 0 6px">',
    '<a href="' + pass + '" style="display:inline-block;background:#F5C518;color:#0f1419;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">Open my pass</a>',
    '</div>',
    // what to do next, in three short lines
    '<div style="background:#ffffff;border-radius:16px;border:1px solid #e5e7eb;padding:14px 20px;margin-top:14px;font-size:14px;line-height:1.6;color:#374151">',
    '<p style="margin:0 0 6px;color:#0f1419;font-weight:700">What’s next</p>',
    '<p style="margin:0">1. At the door, show the code above (on your phone or printed).</p>',
    ev.premium ? '<p style="margin:0">2. <a href="' + SITE_URL + '/pass/' + ev.slug + '/dp" style="color:#0f1419;font-weight:700">Make your “I’m going” picture</a> and share it.</p>' : '',
    '<p style="margin:0">' + (ev.premium ? '3' : '2') + '. <a href="' + SITE_URL + '/pass/' + ev.slug + '" style="color:#0f1419;font-weight:700">Add it to your calendar or invite friends</a>.</p>',
    '</div>',
    // guests without an account: the one clear invitation to join (their pass moves into it)
    !rsvp.user_id && rsvp.guest_email ? joinBlock(rsvp.guest_email, '/pass/' + ev.slug + '/ticket?t=' + rsvp.id) :
      '<p style="text-align:center;margin:8px 0 0;font-size:13px"><a href="' + SITE_URL + '/dashboard?tab=events" style="color:#0f1419">See all my RSVPs</a> · <a href="' + SITE_URL + '/pass/' + ev.slug + '" style="color:#0f1419">Event page</a></p>',
    // the rest of Wanda: one quiet line of plain links (promo blocks would send this to Promotions)
    '<p style="text-align:center;margin:18px 0 0;font-size:13px;line-height:1.8;color:#6b7280">More on Wanda: ' + MORE_ON_WANDA.map(function (m) { return '<a href="' + SITE_URL + m[1] + '" style="color:#374151">' + m[0] + '</a>'; }).join(' · ') + '</p>',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;margin:10px 0 0">Wanda · Experience Nigeria</p>',
    '</div></body></html>'
  ].join('\n');
  // a plain-text copy too: personal mail has one, and mail without it looks like bulk mail
  var text = [
    'Hi ' + name + ',',
    '',
    (approved ? 'Good news: the host approved your request.' : mode === 'sent' ? 'The organisers have sent you a pass' + (rsvp.ticket_name ? ' (' + rsvp.ticket_name + ')' : '') + '.' : mode === 'paid' ? 'The organiser confirmed your payment.' : rsvp.payment_status === 'paid' ? 'Your ticket is confirmed.' : 'You’re on the list.') + ' Show the code on your pass at the door.',
    '',
    ev.title,
    'When: ' + fmtWhen(ev),
    'Where: ' + where,
    (rsvp.ticket_name ? rsvp.ticket_name + ' · ' : '') + (rsvp.qty > 1 ? 'Admits ' + rsvp.qty : 'Admit one') + ' · Pass ' + rsvp.id.slice(0, 8).toUpperCase(),
    '',
    'Your pass: ' + pass,
    ev.premium ? 'Make your “I’m going” picture: ' + SITE_URL + '/pass/' + ev.slug + '/dp' : '',
    '',
    'More on Wanda: ' + MORE_ON_WANDA.map(function (m) { return m[0] + ' ' + SITE_URL + m[1]; }).join(' | '),
    '',
    'Wanda · Experience Nigeria'
  ].join('\n').replace(/\n{3,}/g, '\n\n');
  var qr = qrcode(0, 'M');
  qr.addData(pass);
  qr.make();
  var gif = qr.createDataURL(8, 2).split(',')[1];
  return {
    subject: (mode === 'sent' ? 'Your pass for ' : 'You’re in: ') + ev.title,
    html: html,
    text: text,
    attachments: [{ filename: 'pass.gif', content: gif, content_id: 'pass-qr', content_type: 'image/gif' }]
  };
}

// mode 'approved': the host approved a request (needs the host's session).
// mode 'pass': right after someone RSVPs or buys a ticket. No session needed, but only for a fresh,
// confirmed RSVP, only to that RSVP's own email, and only once (pass_emailed_at).
async function sendAccessCard(req, res, body, mode) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var id = String(body.rsvpId || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Bad RSVP' }); return; }
  var cols = 'id,user_id,guest_name,guest_email,qty,status,approval_status,payment_status,created_at,updated_at,events(id,title,slug,start_date,start_time,venue_type,venue_name,venue_address,description,image_url,organizer_id,premium';
  // pass_style arrives with the 18 October update; before that, ask without it
  var rows = await serviceRest('event_rsvps?id=eq.' + id + '&select=' + cols + ',pass_style)').catch(function () { return serviceRest('event_rsvps?id=eq.' + id + '&select=' + cols + ')'); });
  var rsvp = rows && rows[0];
  var ev = rsvp && rsvp.events;
  if (!ev) { res.status(404).json({ error: 'Not found' }); return; }
  // the ticket type and free tickets (from the 25 November ticket-types update; skipped before it runs)
  var tk = await serviceRest('event_rsvps?id=eq.' + id + '&select=ticket_name,amount').catch(function () { return null; });
  if (tk && tk[0]) { rsvp.ticket_name = tk[0].ticket_name; rsvp.amount = tk[0].amount; }
  if (mode === 'approved' || mode === 'paid' || mode === 'sent') {
    var host = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
    var staff = host && (ev.organizer_id === host.id || ((await serviceRest('event_team?event_id=eq.' + ev.id + '&user_id=eq.' + host.id + '&status=eq.active&role=eq.admin&select=id').catch(function () { return []; })) || []).length > 0);
    if (!staff) { res.status(403).json({ error: 'Only the host can send this' }); return; }
  } else {
    var fresh = Date.now() - new Date(rsvp.updated_at || rsvp.created_at).getTime() < 30 * 60e3;
    if (!fresh || rsvp.status !== 'interested') { res.status(409).json({ error: 'Not a new pass' }); return; }
    // claim the one send (no row back means it was already emailed)
    var claimed = await serviceRest('event_rsvps?id=eq.' + id + '&pass_emailed_at=is.null', { method: 'PATCH', body: { pass_emailed_at: new Date().toISOString() } }).catch(function () { return [rsvp]; });
    if (Array.isArray(claimed) && !claimed.length) { res.status(200).json({ success: false, reason: 'already_sent' }); return; }
  }
  if (rsvp.approval_status && rsvp.approval_status !== 'approved') { res.status(409).json({ error: 'Not approved' }); return; }
  var to = rsvp.guest_email || (rsvp.user_id ? await serviceUserEmail(rsvp.user_id) : null);
  if (!to) { res.status(200).json({ success: false, reason: 'no_email' }); return; }
  var name = rsvp.guest_name;
  if (!name && rsvp.user_id) {
    var p = await serviceRest('profiles?id=eq.' + rsvp.user_id + '&select=full_name,username');
    name = p && p[0] && (p[0].full_name || p[0].username);
  }
  var email = buildAccessCard(ev, rsvp, name || 'there', mode);
  var result = await postResend({ from: FROM_EMAIL, to: [to], reply_to: 'hello@visitnaija.online', subject: email.subject, html: email.html, text: email.text, attachments: email.attachments });
  if (result.ok) res.status(200).json({ success: true });
  else res.status(result.status || 500).json({ error: (result.data && result.data.message) || 'Failed' });
}

// ─── Premium events: the organiser messages everyone going (the database checks who may) ───
var BROADCAST_ERRORS = { not_allowed: 'Only the organiser or a co-admin can message guests', not_premium: 'Messaging guests is part of Premium', empty: 'Write your message first', limit: 'You’ve sent the 5 messages this event includes', not_found: 'We couldn’t find this event' };
export function resendBatch(emails) {
  return fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(emails)
  }).then(function(r) { return r.ok; }, function() { return false; });
}
async function sendEventBroadcast(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var host = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!host) { res.status(401).json({ error: 'Sign in again' }); return; }
  var id = String(body.eventId || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Bad request' }); return; }
  var out = await serviceRest('rpc/event_broadcast', { method: 'POST', body: { p_event: id, p_user: host.id, p_message: String(body.message || '') } });
  if (!out || !out.success) { res.status(400).json({ error: (out && BROADCAST_ERRORS[out.reason]) || 'That didn’t send. Try again.' }); return; }
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#0f1419">',
    '<div style="max-width:520px;margin:0 auto;padding:28px 20px">',
    '<p style="margin:0 0 6px;color:#536471;font-size:14px">A message from the organiser of</p>',
    '<h1 style="margin:0 0 20px;font-size:22px;line-height:1.25">' + esc(out.title) + '</h1>',
    '<p style="margin:0 0 24px;font-size:16px;line-height:1.6;white-space:pre-line">' + esc(String(body.message || '').trim().slice(0, 1000)) + '</p>',
    '<a href="' + SITE_URL + '/pass/' + out.slug + '" style="color:#0f1419;font-weight:700;font-size:15px">Open the event</a>',
    '<p style="margin:28px 0 0;color:#9ca3af;font-size:12px">You’re getting this because you registered for this event on Wanda.</p>',
    '</div></body></html>'
  ].join('\n');
  // each guest gets their own email, so no one sees anyone else's address
  var sent = 0;
  for (var i = 0; i < out.emails.length; i += 100) {
    var part = out.emails.slice(i, i + 100);
    var ok = await resendBatch(part.map(function(to) { return { from: FROM_EMAIL, to: [to], subject: out.title, html: html }; }));
    if (ok) sent += part.length;
  }
  res.status(200).json({ success: true, sent: sent, total: out.emails.length, left: out.left });
}

// ─── Wanda tells an event's ticket holders something (a new date, a change), from hello@ so they can reply ───
// Admins only. mode: 'count' (how many), 'test' (to the admin), 'send' (to everyone). {name} becomes each first name.
// Paid events reach paid ticket holders; free events reach approved guests. The server reads the list; it never leaves it.
function noticeHtml(ev, subject, message) {
  var paras = String(message).split(/\n{2,}/).map(function(p) { return '<p style="margin:0 0 16px;font-size:16px;line-height:1.6;white-space:pre-line">' + esc(p.trim()) + '</p>'; }).join('');
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#0f1419">',
    '<div style="max-width:540px;margin:0 auto;padding:28px 20px">',
    ev.image_url ? '<img src="' + esc(ev.image_url) + '" alt="" width="500" style="display:block;width:100%;max-width:500px;border-radius:14px;margin:0 0 22px">' : '',
    '<h1 style="margin:0 0 20px;font-size:22px;line-height:1.3">' + esc(subject) + '</h1>',
    paras,
    '<p style="margin:8px 0 0"><a href="' + SITE_URL + '/pass/' + esc(ev.slug) + '" style="display:inline-block;background:#0f1419;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">View the event</a></p>',
    '<p style="margin:28px 0 0;color:#9ca3af;font-size:12px">You’re getting this because you have a ticket for ' + esc(ev.title) + ' on Wanda. Reply to this email to reach our team.</p>',
    '</div></body></html>'
  ].join('\n');
}
async function noticeRecipients(ev) {
  var rows = await serviceRest('event_rsvps?event_id=eq.' + ev.id + '&status=eq.interested&select=user_id,guest_email,guest_name,payment_status,approval_status&limit=5000');
  rows = (rows || []).filter(function(r) { return ev.is_free ? (r.approval_status || 'approved') === 'approved' : r.payment_status === 'paid'; });
  var ids = rows.filter(function(r) { return r.user_id; }).map(function(r) { return r.user_id; });
  var names = {};
  for (var i = 0; i < ids.length; i += 100) {
    var ps = await serviceRest('profiles?id=in.(' + ids.slice(i, i + 100).join(',') + ')&select=id,first_name,full_name,username');
    (ps || []).forEach(function(p) { names[p.id] = p.first_name || String(p.full_name || '').split(' ')[0] || p.username; });
  }
  var seen = {}, out = [];
  for (var j = 0; j < rows.length; j++) {
    var r = rows[j];
    var email = r.guest_email || (r.user_id ? await serviceUserEmail(r.user_id) : null);
    if (!email) continue;
    email = String(email).trim().toLowerCase();
    if (seen[email]) continue;
    seen[email] = 1;
    out.push({ email: email, name: String(r.guest_name || '').split(' ')[0] || (r.user_id && names[r.user_id]) || 'there' });
  }
  return out;
}
async function sendEventNotice(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!who) { res.status(401).json({ error: 'Sign in again' }); return; }
  var me = await serviceRest('profiles?id=eq.' + who.id + '&select=role,first_name,full_name');
  if (!me || !me[0] || MAIL_STAFF.indexOf(String(me[0].role || '').toLowerCase()) < 0) { res.status(403).json({ error: 'Admins and moderators only' }); return; }
  var slug = String(body.event || '').trim().replace(/^.*\/pass\//, '').replace(/[/?#].*$/, '');
  if (!/^[a-z0-9-]{3,120}$/i.test(slug)) { res.status(400).json({ error: 'Paste the event’s link' }); return; }
  var evs = await serviceRest('events?slug=eq.' + encodeURIComponent(slug) + '&select=id,title,slug,image_url,is_free,organizer_name,start_date,start_time,venue_name');
  var ev = evs && evs[0];
  if (!ev) { res.status(404).json({ error: 'We couldn’t find that event' }); return; }
  var mode = body.mode;
  if (mode === 'count') { var c = await noticeRecipients(ev); res.status(200).json({ success: true, total: c.length, event: { title: ev.title, organizer: ev.organizer_name, start_date: ev.start_date, start_time: ev.start_time, venue: ev.venue_name, is_free: ev.is_free } }); return; }
  var subject = String(body.subject || '').trim().slice(0, 160);
  var message = String(body.message || '').trim().slice(0, 5000);
  if (subject.length < 3 || message.length < 10) { res.status(400).json({ error: 'Write the subject and the message' }); return; }
  var mail = function(to, name) {
    var msg = message.split('{name}').join(name);
    return { from: FROM_EMAIL, to: [to], reply_to: 'hello@visitnaija.online', subject: subject, html: noticeHtml(ev, subject, msg), text: msg + '\n\nView the event: ' + SITE_URL + '/pass/' + ev.slug + '\n\nReply to this email to reach our team.' };
  };
  if (mode === 'test') {
    var mine = await serviceUserEmail(who.id);
    var t = await postResend(mail(mine, me[0].first_name || String(me[0].full_name || '').split(' ')[0] || 'there'));
    if (!t.ok) { res.status(500).json({ error: 'The test didn’t send. Try again.' }); return; }
    res.status(200).json({ success: true, sentTo: mine });
    return;
  }
  if (mode !== 'send') { res.status(400).json({ error: 'Bad request' }); return; }
  var list = await noticeRecipients(ev);
  if (Number(body.expect) !== list.length) { res.status(409).json({ error: 'The guest list changed. Check the count and send again.' }); return; }
  var sent = 0;
  for (var i = 0; i < list.length; i += 100) {
    var part = list.slice(i, i + 100);
    var ok = await resendBatch(part.map(function(r) { return mail(r.email, r.name); }));
    if (ok) sent += part.length;
  }
  console.log('[send-email] event notice ' + ev.slug + ' by ' + who.id + ': ' + sent + '/' + list.length);
  res.status(200).json({ success: true, sent: sent, total: list.length });
}

// ─── Newsletter: an admin sends a test to themselves, then the issue to everyone, once ───
function unsubToken(email) {
  return crypto.createHmac('sha256', RESEND_API_KEY).update(email).digest('hex').slice(0, 32);
}
function unsubUrl(email) {
  return SITE_URL + '/api/send-email?unsub=' + encodeURIComponent(email) + '&t=' + unsubToken(email);
}
function newsletterEmail(to, L) {
  var url = unsubUrl(to);
  var mail = { from: FROM_EMAIL, to: [to], subject: L.subject, html: newsletterHtml(L, url), text: newsletterText(L, url), headers: { 'List-Unsubscribe': '<' + url + '>' } };
  if (L.attachments && L.attachments.length) {
    mail.attachments = L.attachments.map(function(p) { return { filename: decodeURIComponent(p.split('/').pop()), path: absolute(p) }; });
  }
  return mail;
}
// the letter as edited in CMS → Mail → Letters (newsletter_drafts), or as it started
async function currentLetter() {
  try {
    var rows = await serviceRest('newsletter_drafts?key=eq.' + NEWSLETTER.key + '&select=content,updated_at,updated_by');
    var r = rows && rows[0];
    if (r && r.content) return { letter: cleanLetter(r.content), saved: r.updated_at, by: r.updated_by, ready: true };
    return { letter: cleanLetter(DEFAULT_LETTER), saved: null, ready: true };
  } catch (e) {
    return { letter: cleanLetter(DEFAULT_LETTER), saved: null, ready: false }; // update-2026-12-28e-letters.sql not run yet
  }
}
async function letterStatus() {
  var cur = await currentLetter();
  var L = cur.letter;
  var by = null;
  if (cur.by) { var p = await serviceRest('profiles?id=eq.' + cur.by + '&select=full_name,username').catch(function() { return null; }); by = p && p[0] ? (p[0].full_name || p[0].username) : null; }
  var library = LIBRARY.slice();
  [L.hero].concat(L.attachments).forEach(function(x) { if (x && library.indexOf(x) < 0) library.push(x); });
  return Object.assign(await newsletterProgress(), {
    letter: L, library: library, subject: L.subject, attachments: L.attachments, saved: cur.saved, savedBy: by, canSave: cur.ready,
    html: newsletterHtml(L, SITE_URL + '/unsubscribe'),
  });
}
// Birthday wishes by hand (admins): the in-app notification and the email, once a year per person.
// mode "test" emails the admin a preview instead and records nothing.
async function sendBirthday(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!who) { res.status(401).json({ error: 'Sign in again' }); return; }
  var me = await serviceRest('profiles?id=eq.' + who.id + '&select=role,first_name,full_name');
  if (!me || !me[0] || me[0].role !== 'admin') { res.status(403).json({ error: 'Admins only' }); return; }
  if (body.mode === 'test') {
    var mine = await serviceUserEmail(who.id);
    var nm = me[0].first_name || String(me[0].full_name || '').split(' ')[0] || 'there';
    var m = birthdayEmail(nm);
    var t = await postResend({ from: FROM_EMAIL, to: [mine], subject: m.subject, html: m.html, text: m.text });
    if (!t.ok) { res.status(502).json({ error: (t.data && t.data.message) || 'The test didn’t send' }); return; }
    res.status(200).json({ to: mine }); return;
  }
  if (!/^[0-9a-f-]{36}$/i.test(String(body.user_id || ''))) { res.status(400).json({ error: 'Pick a person first' }); return; }
  var rows = await serviceRpc('greet_birthday', { p_user: body.user_id });
  var g = rows && rows[0];
  if (!g) { res.status(409).json({ error: 'They’ve already had their birthday wishes this year' }); return; }
  var mail = birthdayEmail(g.name);
  var r = g.email ? await postResend({ from: FROM_EMAIL, to: [g.email], subject: mail.subject, html: mail.html, text: mail.text }) : { ok: false };
  if (r.ok) await serviceRest('birthday_greetings?user_id=eq.' + g.user_id + '&year=eq.' + new Date().getFullYear(), { method: 'PATCH', body: { emailed: true } }).catch(function() {});
  res.status(200).json({ name: g.name, emailed: !!r.ok });
}

async function sendNewsletter(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!who) { res.status(401).json({ error: 'Sign in again' }); return; }
  var me = await serviceRest('profiles?id=eq.' + who.id + '&select=role');
  if (!me || !me[0] || MAIL_STAFF.indexOf(String(me[0].role || '').toLowerCase()) < 0) { res.status(403).json({ error: 'Admins and moderators only' }); return; }
  if (body.mode === 'test') {
    var mine = await serviceUserEmail(who.id);
    var t = await postResend(newsletterEmail(mine, (await currentLetter()).letter));
    if (!t.ok) { res.status(502).json({ error: (t.data && t.data.message) || 'The test didn’t send' }); return; }
    res.status(200).json({ success: true, test: true, to: mine });
    return;
  }
  // status also carries the letter itself, so CMS → Mail → Letters can show exactly what people get
  if (body.mode === 'status') { res.status(200).json(await letterStatus()); return; }
  // edit the letter (or go back to how it started); never once it has started going out, so everyone gets the same one
  if (body.mode === 'save' || body.mode === 'reset') {
    if ((await newsletterProgress()).started) { res.status(409).json({ error: 'This letter is already going out, so it can’t change now.' }); return; }
    try {
      if (body.mode === 'reset') await serviceRest('newsletter_drafts?key=eq.' + NEWSLETTER.key, { method: 'DELETE' });
      else await serviceRest('newsletter_drafts', { method: 'POST', body: { key: NEWSLETTER.key, content: cleanLetter(body.letter), updated_by: who.id, updated_at: new Date().toISOString() } });
    } catch (e) { res.status(500).json({ error: /newsletter_drafts/.test(e.message) ? 'Run supabase/update-2026-12-28e-letters.sql in Supabase first.' : 'That didn’t save. Try again.' }); return; }
    res.status(200).json(await letterStatus());
    return;
  }
  if (body.mode !== 'all') { res.status(400).json({ error: 'Bad request' }); return; }
  // the email service sends 100 a day on our plan, so an issue is queued and goes out a batch each morning
  var row = await newsletterProgress();
  if (!row.started) await serviceRest('newsletter_sends', { method: 'POST', body: { key: NEWSLETTER.key, sent_by: who.id, total: (await newsletterAudience()).length, sent: 0, active: true } });
  res.status(200).json(await newsletterProgress());
}
async function newsletterAudience() {
  var emails = await serviceAllEmails();
  var opted = await serviceRest('email_optouts?select=email');
  var skip = {};
  (opted || []).forEach(function(o) { skip[o.email] = true; });
  return emails.filter(function(e) { return !skip[e]; });
}
async function newsletterProgress() {
  var rows = await serviceRest('newsletter_sends?key=eq.' + NEWSLETTER.key + '&select=sent,total,active,last_batch_at,finished_at');
  var r = rows && rows[0];
  return { key: NEWSLETTER.key, label: NEWSLETTER.label, started: !!r, sent: r ? r.sent : 0, total: r ? r.total : 0, last: r ? r.last_batch_at : null, done: !!(r && r.finished_at) };
}
// The morning job: the next batch of the current issue, at most `budget` emails, never the same person twice.
export async function newsletterStep(budget) {
  var rows = await serviceRest('newsletter_sends?key=eq.' + NEWSLETTER.key + '&active=eq.true&select=sent,last_batch_at');
  var r = rows && rows[0];
  if (!r || budget < 1) return { sent: 0 };
  if (r.last_batch_at && Date.now() - new Date(r.last_batch_at).getTime() < 20 * 3600e3) return { sent: 0, waiting: true };
  var had = await serviceRest('newsletter_recipients?key=eq.' + NEWSLETTER.key + '&select=email&limit=100000');
  var got = {};
  (had || []).forEach(function(h) { got[h.email] = true; });
  var audience = await newsletterAudience();
  var left = audience.filter(function(e) { return !got[e]; });
  var part = left.slice(0, Math.min(budget, 100));
  var done = [];
  var L = (await currentLetter()).letter;
  if (L.attachments && L.attachments.length) {
    // the email service's batch sending can't carry attachments: send each copy on its own, two a second
    // (its rate limit), and stop after 30 seconds; whoever is left goes out the next morning
    var t0 = Date.now();
    for (var i = 0; i < part.length && Date.now() - t0 < 30000; i += 2) {
      var pair = part.slice(i, i + 2);
      var res2 = await Promise.all(pair.map(function(e) { return postResend(newsletterEmail(e, L)).then(function(x) { return x.ok; }, function() { return false; }); }));
      pair.forEach(function(e, j) { if (res2[j]) done.push(e); });
      if (i + 2 < part.length) await new Promise(function(r) { setTimeout(r, 1050); });
    }
  } else if (part.length && await resendBatch(part.map(function(e) { return newsletterEmail(e, L); }))) {
    done = part;
  }
  var ok = !part.length || done.length > 0;
  if (done.length) await serviceRest('newsletter_recipients', { method: 'POST', body: done.map(function(e) { return { key: NEWSLETTER.key, email: e }; }) });
  var sent = (had || []).length + done.length;
  var finished = left.length <= done.length;
  await serviceRest('newsletter_sends?key=eq.' + NEWSLETTER.key, { method: 'PATCH', body: Object.assign({ sent: sent, total: Math.max(sent, sent + left.length - done.length), last_batch_at: new Date().toISOString() }, finished ? { active: false, finished_at: new Date().toISOString() } : {}) });
  return { sent: done.length, left: left.length - done.length, failed: !ok };
}
async function unsubscribe(req, res) {
  var email = String(req.query.unsub || '').toLowerCase();
  var ok = email && RESEND_API_KEY && req.query.t === unsubToken(email);
  if (ok) await serviceRest('email_optouts', { method: 'POST', body: { email: email } });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(ok ? 200 : 400).send('<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wanda</title></head><body style="font-family:Arial,sans-serif;max-width:480px;margin:80px auto;padding:0 24px;color:#11161A"><h1 style="font-size:24px">' + (ok ? 'You’re unsubscribed' : 'That link isn’t valid') + '</h1><p>' + (ok ? 'We won’t send you any more newsletters or emails about likes and comments. You’ll still get emails about your tickets and account.' : 'Please use the link in your latest email.') + '</p></body></html>');
}

// ─── Reminders by email ───
// Most people who sign up never install the app, so a phone alert alone misses them: every reminder (an event
// you're going to, the day before and the hour before; a film's release day; your appointments) is emailed too.
// Guests who got a pass without an account get the same reminders by email (type "guest-reminder").
var absUrl = function(u) { return !u ? '' : /^https?:\/\//.test(u) ? u : SITE_URL + (u.charAt(0) === '/' ? '' : '/') + u; };
function reminderHtml(o) {
  var row = function(k, v) { return '<tr><td style="padding:6px 0;color:#6b7280;font-size:13px;width:70px;vertical-align:top">' + k + '</td><td style="padding:6px 0;color:#0f1419;font-size:14px;font-weight:600">' + v + '</td></tr>'; };
  return [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"></head>',
    '<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:20px;overflow:hidden;color:#0f1419">',
    o.image ? '<img src="' + esc(o.image) + '" alt="" width="520" style="display:block;width:100%;max-height:260px;object-fit:cover">' : '',
    '<div style="padding:22px 22px 24px">',
    '<p style="margin:0 0 6px;color:#b45309;font-size:13px;font-weight:700;letter-spacing:.02em">' + esc(o.eyebrow || 'Reminder') + '</p>',
    '<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3">' + esc(o.heading) + '</h1>',
    o.lead ? '<p style="margin:0 0 14px;color:#4b5563;font-size:15px;line-height:1.6">' + esc(o.lead) + '</p>' : '',
    o.rows && o.rows.length ? '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px">' + o.rows.map(function(r) { return row(r[0], esc(r[1])); }).join('') + '</table>' : '',
    '<a href="' + esc(o.button[1]) + '" style="display:inline-block;background:#0f1419;color:#ffffff;padding:13px 26px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">' + esc(o.button[0]) + '</a>',
    o.mapUrl ? ' <a href="' + esc(o.mapUrl) + '" style="display:inline-block;margin-left:8px;color:#0f1419;padding:13px 6px;text-decoration:underline;font-size:14px">Directions</a>' : '',
    '</div></div>',
    o.extra || '',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;margin:18px 0 0">Wanda · Experience Nigeria · <a href="' + SITE_URL + '/pass" style="color:#9ca3af">What’s on</a></p>',
    '</div></body></html>'
  ].join('\n');
}
function whereOf(ev) {
  if (ev.venue_type === 'virtual') return 'Online (the link is on your pass)';
  return [ev.venue_name, ev.venue_address].filter(Boolean).filter(function(x, i, a) { return a.indexOf(x) === i; }).join(', ');
}
var mapFor = function(ev) { var w = whereOf(ev); return ev.venue_type === 'virtual' || !w ? '' : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(w); };

/** The email for a reminder notification: the event (or film) with its picture, when and where, and a button. */
async function reminderEmail(n) {
  var link = absUrl(n.link && n.link.charAt(0) === '/' ? n.link : '/notifications');
  var m = /^\/pass\/([A-Za-z0-9_-]+)/.exec(n.link || '');
  if (m) {
    var evs = await serviceRest('events?slug=eq.' + encodeURIComponent(m[1]) + '&select=title,slug,image_url,venue_type,venue_name,venue_address,start_date,start_time').catch(function() { return []; });
    var ev = evs && evs[0];
    if (ev) {
      var soon = /^Starting soon/i.test(n.title || '');
      return { subject: n.title, html: reminderHtml({ eyebrow: soon ? 'Starting soon' : 'Tomorrow', heading: ev.title, lead: soon ? 'Your event starts within the hour. Have your pass ready at the door.' : 'See you tomorrow. Your pass is ready.',
        image: absUrl(ev.image_url), rows: [['When', fmtWhen(ev)], ['Where', whereOf(ev) || 'On the event page']], button: ['Show my pass', link], mapUrl: mapFor(ev) }) };
    }
  }
  m = /^\/movies\/([a-z0-9-]+)/.exec(n.link || '');
  if (m) {
    var fs = await serviceRest('movies?slug=eq.' + encodeURIComponent(m[1]) + '&select=title,poster,release_type,platform').catch(function() { return []; });
    var f = fs && fs[0];
    if (f) return { subject: n.title, html: reminderHtml({ eyebrow: 'Out now', heading: f.title, lead: n.body, image: absUrl(f.poster), button: [f.release_type === 'streaming' ? 'Where to watch' : 'See where it’s showing', link] }) };
  }
  return { subject: n.title || 'Reminder', html: reminderHtml({ heading: n.title || 'Reminder', lead: n.body, button: ['Open Wanda', link] }) };
}

/** A pass holder without an account: the reminder by email, once per reminder row the database made. */
async function sendGuestReminder(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var id = String(body.rsvp || ''), kind = String(body.kind || '');
  if (!/^[0-9a-f-]{36}$/i.test(id) || ['1d', '1h'].indexOf(kind) < 0) { res.status(400).json({ error: 'Bad reminder' }); return; }
  // claim it: only the database makes these rows, and each is emailed once, within the hour it was made
  var claimed = await serviceRest('event_guest_reminders?rsvp_id=eq.' + id + '&kind=eq.' + kind + '&emailed_at=is.null&created_at=gt.' + new Date(Date.now() - 60 * 60e3).toISOString(), { method: 'PATCH', body: { emailed_at: new Date().toISOString() } });
  if (!Array.isArray(claimed) || !claimed.length) { res.status(200).json({ sent: 0, reason: 'already_sent_or_unknown' }); return; }
  var rs = await serviceRest('event_rsvps?id=eq.' + id + '&select=id,event_id,guest_name,guest_email');
  var r = rs && rs[0];
  if (!r || !r.guest_email) { res.status(200).json({ sent: 0, reason: 'no_email' }); return; }
  var evs = await serviceRest('events?id=eq.' + r.event_id + '&select=title,slug,image_url,venue_type,venue_name,venue_address,start_date,start_time');
  var ev = evs && evs[0];
  if (!ev) { res.status(200).json({ sent: 0, reason: 'no_event' }); return; }
  var back = '/pass/' + ev.slug + '/ticket?t=' + r.id;
  var soon = kind === '1h';
  var html = reminderHtml({ eyebrow: soon ? 'Starting soon' : 'Tomorrow', heading: ev.title,
    lead: 'Hi ' + (r.guest_name || 'there') + '. ' + (soon ? 'It starts within the hour. Have your pass ready at the door.' : 'See you tomorrow. Your pass is ready.'),
    image: absUrl(ev.image_url), rows: [['When', fmtWhen(ev)], ['Where', whereOf(ev) || 'On the event page']], button: ['Show my pass', SITE_URL + back], mapUrl: mapFor(ev),
    extra: joinBlock(r.guest_email, back) });
  var result = await postResend({ from: FROM_EMAIL, to: [r.guest_email], subject: (soon ? 'Starting soon: ' : 'Tomorrow: ') + ev.title, html: html });
  if (result.ok) res.status(200).json({ sent: 1 });
  else res.status(result.status || 500).json({ error: (result.data && result.data.message) || 'Failed' });
}

// ─── A Wanda notification, also by email (billing and plan notices, reminders, and likes and comments on your updates) ───
// Only the notification id is sent (by the database): the text and the address come from the
// database, each notification is emailed once, and only these types can be emailed.
var EMAIL_TYPES = ['billing', 'brand', 'plan', 'like', 'comment', 'reminder'];
// likes and comments: people can turn these off, and a busy update emails at most once every half hour
var SOCIAL_TYPES = { like: true, comment: true };
var SOCIAL_GAP_MIN = 30;
async function sendNotificationEmail(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var id = String(body.id || '');
  if (!/^[0-9a-f-]{8,64}$/i.test(id)) { res.status(400).json({ error: 'Bad id' }); return; }
  var claimed = await serviceRest('notifications?id=eq.' + id + '&emailed_at=is.null&type=in.(' + EMAIL_TYPES.join(',') + ')', { method: 'PATCH', body: { emailed_at: new Date().toISOString() } });
  var n = Array.isArray(claimed) ? claimed[0] : null;
  if (!n) { res.status(200).json({ sent: 0, reason: 'already_emailed_or_not_emailable' }); return; }
  var to = await serviceUserEmail(n.user_id);
  if (!to) { res.status(200).json({ sent: 0, reason: 'no_email' }); return; }
  var social = !!SOCIAL_TYPES[n.type];
  if (social) {
    var since = new Date(Date.now() - SOCIAL_GAP_MIN * 60000).toISOString();
    var recent = await serviceRest('notifications?user_id=eq.' + n.user_id + '&link=eq.' + encodeURIComponent(n.link || '') + '&type=in.(like,comment)&emailed_at=gt.' + since + '&id=neq.' + n.id + '&select=id&limit=1').catch(function() { return []; });
    if (recent && recent.length) { res.status(200).json({ sent: 0, reason: 'emailed_recently' }); return; }
    var out = await serviceRest('email_optouts?email=eq.' + encodeURIComponent(String(to).toLowerCase()) + '&select=email').catch(function() { return []; });
    if (out && out.length) { res.status(200).json({ sent: 0, reason: 'opted_out' }); return; }
  }
  if (n.type === 'reminder') {
    var rm = await reminderEmail(n);
    var sent = await postResend({ from: FROM_EMAIL, to: [to], subject: rm.subject, html: rm.html });
    if (sent.ok) res.status(200).json({ sent: 1 });
    else res.status(sent.status || 500).json({ error: (sent.data && sent.data.message) || 'Failed' });
    return;
  }
  var link = SITE_URL + (n.link && n.link.charAt(0) === '/' ? n.link : '/notifications');
  var unsub = social ? SITE_URL + '/api/send-email?unsub=' + encodeURIComponent(String(to).toLowerCase()) + '&t=' + unsubToken(String(to).toLowerCase()) : '';
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:20px;padding:26px 22px;color:#0f1419">',
    '<img src="' + SITE_URL + '/wanda-logo.png" alt="Wanda" style="height:32px;margin-bottom:18px">',
    '<h1 style="margin:0 0 10px;font-size:21px;line-height:1.3">' + esc(n.title || 'Wanda') + '</h1>',
    '<p style="margin:0 0 20px;color:#4b5563;font-size:15px;line-height:1.6">' + esc(n.body || '') + '</p>',
    '<a href="' + esc(link) + '" style="display:inline-block;background:#0f1419;color:#ffffff;padding:13px 26px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">' + (social ? 'See your update' : 'Open Wanda') + '</a>',
    '</div>',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;margin:18px 0 0">Wanda · Experience Nigeria · <a href="' + SITE_URL + '/notifications" style="color:#9ca3af">Your notifications</a>' + (unsub ? ' · <a href="' + esc(unsub) + '" style="color:#9ca3af">Stop these emails</a>' : '') + '</p>',
    '</div></body></html>'
  ].join('\n');
  var result = await postResend({ from: FROM_EMAIL, to: [to], subject: n.title || 'Wanda', html: html });
  if (result.ok) res.status(200).json({ sent: 1 });
  else res.status(result.status || 500).json({ error: (result.data && result.data.message) || 'Failed' });
}

// ─── Booking confirmed: to the person who booked (fresh bookings only, once) ───
async function sendBooking(req, res, body) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var id = String(body.bookingId || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Bad booking' }); return; }
  var claimed = await serviceRest('bookings?id=eq.' + id + '&emailed_at=is.null&created_at=gt.' + new Date(Date.now() - 15 * 60e3).toISOString(), { method: 'PATCH', body: { emailed_at: new Date().toISOString() } });
  var b = Array.isArray(claimed) ? claimed[0] : null;
  if (!b) { res.status(200).json({ success: false, reason: 'already_sent_or_old' }); return; }
  var to = b.email || (b.user_id ? await serviceUserEmail(b.user_id) : null);
  if (!to) { res.status(200).json({ success: false, reason: 'no_email' }); return; }
  var pages = await serviceRest('booking_pages?id=eq.' + b.page_id + '&select=title,slug,location,location_type,owner_id');
  var p = pages && pages[0];
  var hp = await serviceRest('profiles?id=eq.' + p.owner_id + '&select=full_name,username');
  var host = (hp && hp[0] && (hp[0].full_name || hp[0].username)) || 'your host';
  var start = new Date(b.starts_at), end = new Date(b.ends_at);
  var day = start.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
  var tm = function (d) { return d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' }); };
  var link = SITE_URL + '/book/' + p.slug + '?b=' + b.id;
  var where = p.location_type === 'online' ? 'Online' + (p.location ? ': ' + p.location : '') : p.location_type === 'phone' ? 'Phone call' + (p.location ? ' · ' + p.location : '') : (p.location || 'Details from your host');
  var html = [
    '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">',
    '<div style="max-width:520px;margin:0 auto;padding:24px 16px">',
    '<div style="background:#0f1419;border-radius:20px;padding:24px;color:#fff">',
    '<div style="display:inline-block;background:#F5C518;color:#0f1419;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:700">Booked</div>',
    '<h1 style="margin:12px 0 4px;font-size:22px;line-height:1.25">' + esc(p.title) + ' with ' + esc(host) + '</h1>',
    '<p style="margin:0;color:#d1d5db;font-size:15px;line-height:1.6"><b style="color:#fff">' + esc(day) + '</b><br>' + esc(tm(start)) + ' to ' + esc(tm(end)) + ' (Lagos time)<br>' + esc(where) + '</p>',
    '</div>',
    '<div style="text-align:center;padding:20px 0 6px"><a href="' + link + '" style="display:inline-block;background:#F5C518;color:#0f1419;padding:13px 26px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px">Add to calendar or cancel</a></div>',
    '<p style="text-align:center;color:#9ca3af;font-size:12px;margin:14px 0 0">Wanda · Experience Nigeria</p>',
    '</div></body></html>'
  ].join('\n');
  var result = await postResend({ from: FROM_EMAIL, to: [to], subject: 'Booked: ' + p.title + ', ' + day, html: html });
  if (result.ok) res.status(200).json({ success: true });
  else res.status(result.status || 500).json({ error: (result.data && result.data.message) || 'Failed' });
}

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', SITE_URL);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-wanda-mail-secret');

  if (req.method === 'OPTIONS') { res.status(200).end(); return; }

  // X sends an admin back here (via the /api/x/callback rewrite) after they connect Wanda's account
  if (req.method === 'GET' && req.query && req.query.x_callback) {
    xCallback(req, res).catch(function(err) { console.error('[send-email] x_callback: ' + err.message); res.statusCode = 302; res.setHeader('Location', SITE_URL + '/admin?tab=x&x=failed'); res.end(); });
    return;
  }

  // Facebook (with Instagram) and Threads send an admin back here (/api/meta/callback, /api/threads/callback rewrites)
  if (req.method === 'GET' && req.query && req.query.social_callback) {
    var provider = req.query.social_callback === 'threads' ? 'threads' : 'meta';
    socialCallback(req, res, provider).catch(function(err) { console.error('[send-email] social_callback: ' + err.message); res.statusCode = 302; res.setHeader('Location', SITE_URL + '/admin?tab=x&' + provider + '=failed'); res.end(); });
    return;
  }

  if (req.method === 'GET' && req.query && req.query.unsub) {
    unsubscribe(req, res).catch(function(err) { console.error('[send-email] unsubscribe: ' + err.message); res.status(500).send('Something went wrong. Please try again.'); });
    return;
  }

  // Health check
  if (req.method === 'GET') {
    res.status(200).json({ ok: true, hasKey: !!RESEND_API_KEY });
    return;
  }

  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  var body = req.body || {};
  var type = body.type;
  var to = body.to;
  var data = body.data || {};

  // Mail in the CMS (hello@visitnaija.online): staff send their drafts; the Cloudflare Email Worker delivers incoming mail
  if (type === 'mail_send') {
    sendMail(req, res, body).catch(function(err) { console.error('[send-email] mail_send: ' + err.message); res.status(500).json({ error: 'Not sent. Try again.' }); });
    return;
  }
  // Wanda's X account: admins post approved drafts from the CMS
  if (type === 'x_post' || type === 'x_status' || type === 'x_connect') {
    xPost(req, res, body).catch(function(err) { console.error('[send-email] ' + type + ': ' + err.message); res.status(500).json({ error: 'Not posted. Try again.' }); });
    return;
  }
  // Instagram, Facebook and Threads: the same approved drafts, posted free through Meta's APIs
  if (type === 'social_post' || type === 'social_status' || type === 'social_connect') {
    socialPost(req, res, body).catch(function(err) { console.error('[send-email] ' + type + ': ' + err.message); res.status(500).json({ error: 'Not posted. Try again.' }); });
    return;
  }
  if (type === 'mail_inbound') {
    inboundMail(req, res, body).catch(function(err) { console.error('[send-email] mail_inbound: ' + err.message); res.status(500).json({ error: 'failed' }); });
    return;
  }
  if (type === 'shop_nudge') {
    sendShopNudge(req, res, body).catch(function(err) { console.error('[send-email] shop_nudge: ' + err.message); res.status(500).json({ error: 'Failed' }); });
    return;
  }
  if (type === 'notification') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendNotificationEmail(req, res, body).catch(function(err) { console.error('[send-email] notification: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }
  if (type === 'guest-reminder') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendGuestReminder(req, res, body).catch(function(err) { console.error('[send-email] guest-reminder: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }
  if (type === 'booking') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendBooking(req, res, body).catch(function(err) { console.error('[send-email] booking: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }
  if (type === 'birthday') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendBirthday(req, res, body).catch(function(err) { console.error('[send-email] birthday: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }
  if (type === 'newsletter') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendNewsletter(req, res, body).catch(function(err) { console.error('[send-email] newsletter: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }
  if (type === 'event_notice') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendEventNotice(req, res, body).catch(function(err) { console.error('[send-email] event notice: ' + err.message); res.status(500).json({ error: 'That didn’t send. Try again.' }); });
    return;
  }
  if (type === 'event_broadcast') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendEventBroadcast(req, res, body).catch(function(err) { console.error('[send-email] broadcast: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }
  if (type === 'rsvp_approved' || type === 'rsvp_pass' || type === 'rsvp_paid' || type === 'rsvp_sent') {
    if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
    sendAccessCard(req, res, body, type === 'rsvp_approved' ? 'approved' : type === 'rsvp_paid' ? 'paid' : type === 'rsvp_sent' ? 'sent' : 'pass').catch(function(err) { console.error('[send-email] access card: ' + err.message); res.status(500).json({ error: err.message }); });
    return;
  }

  if (!type) { res.status(400).json({ error: 'Missing: type' }); return; }
  if (!RESEND_API_KEY) { res.status(500).json({ error: 'RESEND_API_KEY not set' }); return; }
  if (type !== 'welcome' && type !== 'listing_approved' && type !== 'business_update') { res.status(400).json({ error: 'Unknown type' }); return; }
  sendSignedIn(req, res, type, to, data).catch(function(err) { console.error('[send-email] ' + type + ': ' + err.message); res.status(500).json({ error: 'Failed' }); });
}

// Emails anyone used to be able to send to any address (a spam and phishing relay in our name).
// Now: a welcome goes only to the signed-in new account itself, once, within 30 minutes of signing
// up; listing and business emails need a Wanda staff sign-in.
var STAFF = ['admin', 'super_admin', 'moderator', 'editor'];
async function sendSignedIn(req, res, type, to, data) {
  if (!supabaseConfigured()) { res.status(500).json({ error: 'Server not configured' }); return; }
  var who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (!who) { res.status(401).json({ error: 'Sign in again' }); return; }
  var email;
  if (type === 'welcome') {
    if (!who.email || Date.now() - new Date(who.created_at || 0).getTime() > 30 * 60e3) { res.status(409).json({ error: 'Not a new account' }); return; }
    to = who.email;
    var meta = who.user_metadata || {};
    email = buildWelcome({ username: meta.name || meta.full_name || meta.username || who.email.split('@')[0] });
  } else {
    var me = await serviceRest('profiles?id=eq.' + who.id + '&select=role');
    if (!me || !me[0] || STAFF.indexOf(String(me[0].role || '').toLowerCase()) < 0) { res.status(403).json({ error: 'Wanda staff only' }); return; }
    if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(to))) { res.status(400).json({ error: 'Missing email' }); return; }
    email = type === 'listing_approved' ? buildApproval(data) : buildBusinessUpdate(data);
  }

  var payload = {
    from: FROM_EMAIL,
    to: [to],
    subject: email.subject,
    html: email.html
  };


  var result = await postResend(payload);
  if (result.ok) res.status(200).json({ success: true, id: result.data.id });
  else res.status(result.status || 500).json({ error: (result.data && result.data.message) || 'Failed' });
}
