// Vercel Routing Middleware: link-preview bots (WhatsApp, X, Facebook, LinkedIn, Telegram…)
// can't run the app, so they get /api/og's page-specific title, description and image.
// Search engines (Google, Bing) are NOT intercepted: they render the real app and its content.
// Everyone else passes straight through to the app.
export const config = {
  matcher: ['/', '/explore/:path*', '/business/:path*', '/brand/:path*', '/profile/:path*', '/pass/:path*',
    '/updates/:path*', '/auth', '/play', '/world', '/handymen', '/about', '/list-your-business', '/leaderboard'],
}

const BOTS = /facebookexternalhit|facebot|twitterbot|whatsapp|linkedinbot|slackbot|telegrambot|discordbot|pinterest|redditbot|embedly|skypeuripreview|snapchat|iframely|vkshare|quora link preview|outbrain|w3c_validator/i

export default async function middleware(request) {
  if (!BOTS.test(request.headers.get('user-agent') || '')) return undefined
  const url = new URL(request.url)
  try {
    const og = await fetch(new URL(`/api/og?path=${encodeURIComponent(url.pathname + url.search)}`, url.origin))
    if (!og.ok) return undefined
    return new Response(og.body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } })
  } catch {
    return undefined
  }
}
