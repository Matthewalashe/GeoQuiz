// Wanda - Lagos Seed Listings (50 real places)


import {
  SearchRegular, FoodPizzaRegular, BuildingMultipleRegular,
  LocationRegular, DrinkMargaritaRegular, TreeDeciduousRegular,
  TicketDiagonalRegular, StarRegular, ShoppingBagRegular
} from '@fluentui/react-icons'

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

export const PRICE_LABELS = { [N1]: 'Budget', [N2]: 'Mid-range', [N3]: 'Premium', [N4]: 'Luxury' }
