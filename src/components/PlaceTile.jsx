import {
  FoodRegular, BedRegular, CameraRegular, DrinkMargaritaRegular, ShoppingBagRegular, BriefcaseRegular, TreeDeciduousRegular,
  BeachRegular, BuildingRegular, LibraryRegular, MoviesAndTvRegular, LocationRegular, WrenchRegular,
} from '@fluentui/react-icons'
import './placeTile.css'

const ICONS = {
  restaurant: FoodRegular, catering: FoodRegular, food: FoodRegular,
  hotel: BedRegular,
  nightlife: DrinkMargaritaRegular,
  shopping: ShoppingBagRegular, market: ShoppingBagRegular, trader: ShoppingBagRegular, fashion: ShoppingBagRegular,
  park: TreeDeciduousRegular, beach: BeachRegular,
  culture: LibraryRegular, 'arts-crafts': LibraryRegular,
  experience: MoviesAndTvRegular, attraction: CameraRegular, entertainment: MoviesAndTvRegular, cinema: MoviesAndTvRegular, spa: BuildingRegular,
  healthcare: BuildingRegular, tech: BriefcaseRegular, insurance: BriefcaseRegular,
  handyman: WrenchRegular, artisan: WrenchRegular,
  library: LibraryRegular, hub: BriefcaseRegular, coworking: BriefcaseRegular, sports: TreeDeciduousRegular,
  industry: BuildingRegular, datacentre: BuildingRegular, charity: BuildingRegular,
  headquarters: BuildingRegular, airport: BuildingRegular, port: BuildingRegular, tankfarm: BuildingRegular, dealership: ShoppingBagRegular,
}

/**
 * What a place shows while it has no photo (most imported places), or when its photo fails to load:
 * the category's icon and name, instead of a blank box or a letter. Sits behind the <img>, so a
 * broken photo (hidden by installImageFallback) reveals it.
 */
/** The icon for a category, for the map hero's pin. */
export function PlaceIcon({ category }) {
  const Icon = ICONS[String(category || '').toLowerCase()] || LocationRegular
  return <Icon />
}

export default function PlaceTile({ category, label, size = 'md' }) {
  const Icon = ICONS[String(category || '').toLowerCase()] || LocationRegular
  return (
    <span className={`pt pt--${size}`} aria-hidden="true">
      <b className="pt-ghost"><Icon /></b>
      <i><Icon /></i>
      {label && size !== 'sm' && <small>{label}</small>}
    </span>
  )
}
