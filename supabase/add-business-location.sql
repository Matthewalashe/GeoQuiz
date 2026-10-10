-- Exact map locations for business listings.
-- Wanda World pins a business at (lat, lng) when set; without them it can only guess from
-- the area text, and the /map page currently fails because it selects these columns.
alter table public.business_listings
  add column if not exists lat double precision,
  add column if not exists lng double precision;

alter table public.business_listings
  drop constraint if exists business_listings_lat_range,
  add constraint business_listings_lat_range check (lat is null or (lat between -90 and 90)),
  drop constraint if exists business_listings_lng_range,
  add constraint business_listings_lng_range check (lng is null or (lng between -180 and 180));
