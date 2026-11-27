const BASE_URL = 'https://visitnaija.online'

/**
 * Pre-defined SEO configs for all major pages.
 * Import and spread: <SEO {...SEO_PAGES.explore} /> (import { SEO_PAGES } from '../data/seoPages.js')
 * 
 * Routes with specific user-defined titles use `fullTitle` so the
 * site name is not double-appended.
 */
export const SEO_PAGES = {
  home: {
    fullTitle: "Wanda (Visit Naija): Things to Do in Nigeria, Getaways, Events, Shops & Games",
    description: "Find things to do across Nigeria on Wanda: places to visit in every state, festivals and getaways, museums and waterfalls, events and tickets, Nollywood films, Nigerian-made shops, artisans and games. Free at visitnaija.online.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Wanda',
        alternateName: ['Visit Naija', 'Visit Nigeria', 'visitnaija', 'Wanda Nigeria', 'Wanda App', 'Wanda Travels', 'Wanda Visit', 'Wanda Lagos', 'Wanda Art', 'Wanda Game', 'detty december'],
        url: BASE_URL,
        description: "Wanda is Nigeria's all-in-one city experience app. Explore Lagos attractions, find artisans, sabilists, helpmeet services. Play Wanda geography games. Your sabi guide to Lagos and Nigeria.",
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' },
        author: { '@type': 'Organization', name: 'WhiteArts Technologies', url: BASE_URL },
        areaServed: { '@type': 'Country', name: 'Nigeria' },
        inLanguage: 'en',
        keywords: 'Wanda, Wanda Nigeria, Wanda Travels, Wanda artisans, sabilists, helpmeet, sabi, Wanda art, Wanda game, Wanda Pass, Visit Naija, Visit Nigeria, visitnaija, visit naija, detty december, detty december Lagos, Lagos restaurants, Nigeria hotels, Lagos events, Lagos attractions, explore Lagos, things to do in Lagos, artisans Lagos, handymen Lagos, fun places in Lagos, places to visit in Lagos, things to do in Lagos this weekend, cinemas in Lagos, movies showing in Lagos, Nollywood movies in cinemas, Jagun Jagun 2, The Four Funke Akindele, Dear Ajayi, comedy shows in Lagos, music festivals in Lagos, Detty December 2026, Detty December Fest, spa in Lagos, amusement parks in Lagos, go karting Lagos, made in Nigeria products, Nigerian brands, shops in Lagos, book appointment Lagos, Lagos events this week, Wanda app',
        potentialAction: [{ '@type': 'SearchAction', target: `${BASE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' }],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'SiteNavigationElement',
        name: ['Explore Lagos', 'Games', 'Events in Lagos', 'Open a shop', 'Artisans in Lagos', 'Marketplace', 'Search', 'Updates'],
        url: [
          `${BASE_URL}/explore`, `${BASE_URL}/play`, `${BASE_URL}/pass`, `${BASE_URL}/list-your-business`,
          `${BASE_URL}/handymen`, `${BASE_URL}/market`, `${BASE_URL}/search`, `${BASE_URL}/updates`,
        ],
      },
    ],
  },
  explore: {
    fullTitle: "Things to Do in Nigeria: Places to Visit, Museums, Waterfalls, Food & Stays | Wanda",
    description: "The best places to visit across Nigeria: sights, museums, waterfalls, parks, beaches, hotels, food and nightlife in every state, with what each offers, prices, opening hours, stories and directions.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Explore Lagos: Attractions, Restaurants, Hotels',
      description: 'Browse restaurants, hotels, nightlife, parks, beaches, and attractions across Lagos.',
      url: `${BASE_URL}/explore`,
      isPartOf: { '@type': 'WebSite', name: 'Wanda: Experience Nigeria', url: BASE_URL },
    },
  },
  play: {
    fullTitle: 'Games About Lagos and Nigeria: GeoQuiz, PostCards, Pin Drop, Trivia | Wanda',
    description: "Free games about real Lagos and Nigeria: find places on the map in GeoQuiz and Pin Drop, name landmarks in PostCards, answer Trivia, and explore Lagos in 3D in Wanda World. Earn XP and Wanda Coins as you play.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Play Nigerian Geography Games',
      description: 'Free games about real Lagos and Nigeria: GeoQuiz, PostCards, Pin Drop, Trivia and Wanda World.',
      url: `${BASE_URL}/play`,
      isPartOf: { '@type': 'WebSite', name: 'Wanda: Experience Nigeria', url: BASE_URL },
    },
  },
  pass: {
    fullTitle: "Events in Lagos: Concerts, Movies in Cinemas, Comedy & Detty December | Wanda",
    description: "What's on in Lagos this week: concerts, music festivals, Nollywood films in cinemas, comedy shows, parties, food fairs and meetups. RSVP, buy tickets and get your pass on Wanda.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Wanda Pass: Events & Experiences',
      description: 'Discover events in Lagos and Nigeria. RSVP, get tickets, and access exclusive experiences.',
      url: `${BASE_URL}/pass`,
      isPartOf: { '@type': 'WebSite', name: 'Wanda: Experience Nigeria', url: BASE_URL },
    },
  },
  listBusiness: {
    fullTitle: "Open a Shop on Wanda: List Your Business in Lagos Free",
    description: "List your business, shop or trade on Wanda for free. Get found by people exploring Lagos, chat with customers and get paid straight to your bank.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'List Your Business on Wanda',
      description: 'List your business, shop or trade on Wanda for free. Chat with customers and get paid on Wanda.',
      url: `${BASE_URL}/list-your-business`,
      isPartOf: { '@type': 'WebSite', name: 'Wanda: Experience Nigeria', url: BASE_URL },
    },
  },
  deals: {
    title: 'Deals & Offers',
    description: "Find the best deals and exclusive offers from restaurants, hotels, beaches, and entertainment venues across Lagos.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  discovery: {
    title: 'Discovery',
    description: "Places around you in Lagos: food, things to do, shops and more, on a list or a map. Visit one and check in for XP.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  handymen: {
    fullTitle: 'Artisans in Lagos: Plumbers, Electricians, Tailors, Hair & More | Wanda',
    description: "Find artisans across Lagos: plumbers, electricians, tailors, hair and make-up, bakers, AC repair and more. See their work, call them or message them on Wanda.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Find Trusted Handymen in Lagos',
      description: 'Find artisans across Lagos: plumbers, electricians, tailors, hair and make-up, bakers and more.',
      url: `${BASE_URL}/handymen`,
      isPartOf: { '@type': 'WebSite', name: 'Wanda: Experience Nigeria', url: BASE_URL },
    },
  },
  about: {
    title: 'About Wanda',
    description: "Learn about Wanda: Nigeria's all-in-one city experience platform built by WhiteArts Technologies. Our mission, team, and vision for Nigerian tourism.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'About Wanda',
      description: "Learn about Wanda: Nigeria's all-in-one city experience platform.",
      url: `${BASE_URL}/about`,
      isPartOf: { '@type': 'WebSite', name: 'Wanda: Experience Nigeria', url: BASE_URL },
    },
  },
  leaderboard: {
    title: 'Leaderboard',
    description: "Top players on Wanda this week, this season and all time, across GeoQuiz, PostCards, Pin Drop, Trivia and Wanda World.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  dashboard: {
    title: 'My Dashboard',
    description: "View your Wanda profile, game stats, XP progress, achievements, and rewards. Track your journey through Nigeria.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  rewards: {
    title: 'Rewards & Store',
    description: "Spend your earned coins on exclusive themes, map skins, and power-ups. Unlock rewards as you play and explore Nigeria.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  achievements: {
    title: 'Achievements',
    description: "Earn badges and trophies as you explore Nigeria. Track your progress across geography games, exploration, and community goals.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  community: {
    title: 'Community',
    description: "Join the Wanda community. Share discoveries, post reviews, connect with fellow Nigeria explorers, and earn social XP.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  wordGame: {
    title: 'Guess the Word',
    description: "Unscramble letters to guess Nigerian places, people, and cultural terms. Learn history and earn XP with every correct answer!",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  trivia: {
    title: 'Trivia Challenge',
    description: "Test your knowledge of Nigerian history, geography, culture, and more. Answer trivia questions and climb the leaderboard!",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  auth: {
    title: 'Sign In',
    description: "Sign in or create your Wanda account to save progress, earn rewards, and join the community.",
    noIndex: true,
  },
  admin: {
    title: 'Admin Dashboard',
    description: "Wanda admin panel.",
    noIndex: true,
  },
}
