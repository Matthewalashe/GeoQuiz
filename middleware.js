// Vercel Routing Middleware: link previews on every social app.
// Preview robots (WhatsApp, X, Facebook, Instagram, LinkedIn, Telegram, iMessage, Signal, Google
// Messages…) can't run the app, so they get /api/og's page-specific title, description and image.
// Search engines (Google, Bing…) are NOT intercepted: they render the real app and its content.
// Everyone else passes straight through to the app.
export const config = {
  matcher: ['/', '/explore/:path*', '/business/:path*', '/brand/:path*', '/profile/:path*', '/pass/:path*', '/experiences/:path*', '/guide/:path*', '/movies/:path*', '/sports/:path*', '/e/:path*', '/i/:path*', '/invite',
    '/updates/:path*', '/book/:path*', '/auth', '/play', '/world', '/handymen', '/about', '/privacy', '/list-your-business', '/leaderboard', '/flyer', '/journey'],
}

// named preview robots (not in-app browsers: Instagram, Snapchat, LINE, Pinterest users must still get the app)
const BOTS = /facebookexternalhit|facebot|meta-externalagent|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|pinterestbot|redditbot|embedly|skypeuripreview|iframely|vkshare|quora link preview|outbrain|w3c_validator|applebot|google-pagerenderer|googleother|bingpreview|mastodon|bitlybot|nuzzel|microlink|metainspector|curl\/|wget|python-requests|okhttp|go-http-client|node-fetch|axios|headlesschrome|crawler|spider/i
// search engines render the real app (and its content), so they're left alone
const SEARCH = /googlebot|bingbot|duckduckbot|yandex|baiduspider|slurp|petalbot|seznambot/i

/** A preview robot: named, or anything that doesn't behave like a browser (no fetch metadata and no language). */
function wantsPreview(request) {
  const ua = request.headers.get('user-agent') || ''
  if (SEARCH.test(ua)) return false
  if (BOTS.test(ua)) return true
  const h = request.headers
  // every real browser sends a language (and modern ones fetch metadata); preview robots usually send neither
  return !ua || (!h.get('sec-fetch-mode') && !h.get('accept-language'))
}

export default async function middleware(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return undefined
  if (!wantsPreview(request)) return undefined
  const url = new URL(request.url)
  // files (/brand/ajala-wave.png) are never pages: let them through, or a preview page gets cached in their place
  if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return undefined
  try {
    const og = await fetch(new URL(`/api/og?path=${encodeURIComponent(url.pathname + url.search)}`, url.origin))
    if (!og.ok) return undefined
    return new Response(request.method === 'HEAD' ? null : og.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600', 'x-wanda-preview': '1' } })
  } catch {
    return undefined
  }
}
