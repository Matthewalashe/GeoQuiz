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
    fullTitle: "Wanda (Visit Naija): Things to Do in Lagos, Events, Cinemas, Shops & Games",
    description: "Find things to do in Lagos on Wanda: places to visit, fun spots, cinemas and what's showing, comedy shows, music festivals and Detty December, Nigerian-made shops, artisans, bookings and games. Free at visitnaija.online.",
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
        name: ['Explore Lagos', 'Wanda Games', 'Wanda Pass Events', 'List Business', 'Find Artisans & Sabilists', 'Search Wanda', 'Wanda Rewards', 'Wanda Community'],
        url: [
          `${BASE_URL}/explore`, `${BASE_URL}/play`, `${BASE_URL}/pass`, `${BASE_URL}/list-your-business`,
          `${BASE_URL}/handymen`, `${BASE_URL}/search`, `${BASE_URL}/rewards`, `${BASE_URL}/community`,
        ],
      },
    ],
  },
  explore: {
    fullTitle: "Things to Do in Lagos: Places to Visit, Fun Spots, Cinemas, Spas & Food | Wanda",
    description: "The best places to visit in Lagos: beaches, parks, museums, cinemas, amusement parks, spas, restaurants, hotels and nightlife, with what each offers, prices, opening hours and directions.",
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
    fullTitle: 'Play Nigerian Geography Games, 8 Modes, 260+ Questions | Wanda',
    description: "Play fun geography quiz games about Nigeria. Guess locations on the map, unscramble words, solve trivia, earn XP and coins. Test your knowledge of Lagos and Nigeria!",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Play Nigerian Geography Games',
      description: 'Play fun geography quiz games about Nigeria with 8 game modes and 260+ questions.',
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
    fullTitle: "List Your Business Free on Wanda | Nigeria's Discovery App",
    description: "Get your Nigerian business discovered by thousands. List your restaurant, hotel, service, or experience on Wanda. Reach new customers today.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'List Your Business on Wanda',
      description: 'Get your Nigerian business discovered by thousands. Chat with customers and get paid on Wanda.',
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
    description: "Discover curated places, hidden gems, and sponsored experiences across Lagos. Handpicked recommendations from local experts.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
  },
  handymen: {
    fullTitle: 'Find Trusted Handymen in Lagos | Wanda',
    description: "Find trusted handymen, electricians, plumbers, painters, and service professionals in Lagos. Verified reviews and instant contact.",
    image: `${BASE_URL}/og/wanda-preview.jpg`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Find Trusted Handymen in Lagos',
      description: 'Find trusted handymen, electricians, plumbers, painters, and service professionals in Lagos.',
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
    description: "See who's the top geography champion! View global and weekly leaderboards for Wanda's Nigerian geography games.",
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
