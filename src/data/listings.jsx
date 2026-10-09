// Wanda - Lagos Seed Listings (50 real places)


const LISTING_IMAGES = {} // was in siteAssets.js, no longer needed
import {
  SearchRegular, FoodPizzaRegular, BuildingMultipleRegular,
  LocationRegular, DrinkMargaritaRegular, TreeDeciduousRegular,
  TicketDiagonalRegular, StarRegular, ShoppingBagRegular
} from '@fluentui/react-icons'
const L = (id,name,cat,sub,area,price,rating,phone,wa,web,ig,hours,lat,lng,desc,tags,extra={}) =>
  ({id,name,category:cat,subcategory:sub,area,priceRange:price,rating,phone,whatsapp:wa,website:web,instagram:ig,hours,lat,lng,description:desc,tags,photos: LISTING_IMAGES[id]?.length ? LISTING_IMAGES[id] : [`/images/listings/${id}.jpg`],status:'approved',...extra})

const N1 = '\u20A6'
const N2 = '\u20A6\u20A6'
const N3 = '\u20A6\u20A6\u20A6'
const N4 = '\u20A6\u20A6\u20A6\u20A6'

export const CATEGORIES = [
  { id: 'all', label: 'All', icon: <SearchRegular fontSize={24} /> },
  { id: 'restaurant', label: 'Restaurants', icon: <FoodPizzaRegular fontSize={24} /> },
  { id: 'hotel', label: 'Hotels', icon: <BuildingMultipleRegular fontSize={24} /> },
  { id: 'attraction', label: 'Attractions', icon: <LocationRegular fontSize={24} /> },
  { id: 'nightlife', label: 'Nightlife', icon: <DrinkMargaritaRegular fontSize={24} /> },
  { id: 'park', label: 'Parks', icon: <TreeDeciduousRegular fontSize={24} /> },
  { id: 'culture', label: 'Culture', icon: <TicketDiagonalRegular fontSize={24} /> },
  { id: 'experience', label: 'Experiences', icon: <StarRegular fontSize={24} /> },
  { id: 'shopping', label: 'Shopping', icon: <ShoppingBagRegular fontSize={24} /> },
  { id: 'arts-crafts', label: 'Arts & Crafts', icon: <StarRegular fontSize={24} /> },
]

export const HOME_CATEGORIES = [
  { id: 'places', label: 'Places', icon: <LocationRegular fontSize={18} />, path: '/explore?category=attraction', color: '#0F1419' },
  { id: 'events', label: 'Events', icon: <TicketDiagonalRegular fontSize={18} />, path: '/explore?category=experience', color: '#3D348B' },
  { id: 'food', label: 'Food', icon: <FoodPizzaRegular fontSize={18} />, path: '/explore?category=restaurant', color: '#E05A3A' },
  { id: 'hotels', label: 'Hotels', icon: <BuildingMultipleRegular fontSize={18} />, path: '/explore?category=hotel', color: '#0D9488' },
  { id: 'artisans', label: 'Artisans', icon: <StarRegular fontSize={18} />, path: '/handymen', color: '#8B5CF6' },
  { id: 'deals', label: 'Deals', icon: <ShoppingBagRegular fontSize={18} />, path: '/deals', color: '#f59e0b' },
  { id: 'explore', label: 'Explore', icon: <SearchRegular fontSize={18} />, path: '/explore', color: '#0ea5e9' },
]

export const PRICE_LABELS = { [N1]: 'Budget', [N2]: 'Mid-range', [N3]: 'Premium', [N4]: 'Luxury' }
