-- ═══════════════════════════════════════════════════════════════
-- Wanda World: business locations + CMS-managed billboards/ads
-- Run once in the Supabase SQL editor. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Exact map locations for business listings ──
-- Wanda World pins a business at (lat, lng); the /map page also reads these columns.
alter table public.business_listings
  add column if not exists lat double precision,
  add column if not exists lng double precision;

alter table public.business_listings drop constraint if exists business_listings_lat_range;
alter table public.business_listings add constraint business_listings_lat_range check (lat is null or (lat between -90 and 90));
alter table public.business_listings drop constraint if exists business_listings_lng_range;
alter table public.business_listings add constraint business_listings_lng_range check (lng is null or (lng between -180 and 180));

-- ── 2. Billboards & adverts in Wanda World (managed from Admin → World Ads) ──
create table if not exists public.cms_world_ads (
  id            text primary key,                 -- slug, e.g. 'indomie-oct-2026'
  title         text not null,                    -- headline on the board
  subtitle      text,                             -- second line
  image         text,                             -- artwork / logo URL (media bucket)
  full_artwork  boolean not null default false,   -- true: image fills the whole board (2:1), no text drawn
  cta           text default 'Tap to visit',
  link          text,                             -- internal route (/pass/...) or https:// URL
  business_id   uuid references public.business_listings(id) on delete set null, -- opens the listing in-game
  color         text default '#0f1419',           -- board background
  placement     text not null default 'rotation' check (placement in ('rotation', 'fixed', 'storefront')),
  lat           double precision,                 -- fixed / storefront placements
  lng           double precision,
  heading       double precision,                 -- degrees the board faces (0 = north); empty = face the nearest road
  weight        integer not null default 1 check (weight between 1 and 10), -- share of rotation slots
  starts_at     date,
  ends_at       date,
  impressions   integer not null default 0,
  taps          integer not null default 0,
  active        boolean not null default true,
  status        text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id)
);

alter table public.cms_world_ads enable row level security;

drop policy if exists "public_read_world_ads" on public.cms_world_ads;
create policy "public_read_world_ads" on public.cms_world_ads
  for select to anon, authenticated
  using (status = 'published' and active = true);

drop policy if exists "admin_all_world_ads" on public.cms_world_ads;
create policy "admin_all_world_ads" on public.cms_world_ads
  for all to authenticated
  using (exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role in ('admin', 'editor')))
  with check (exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role in ('admin', 'editor')));

-- Players' taps/impressions are counted through this function so the table itself stays admin-only.
create or replace function public.world_ad_event(ad_id text, kind text)
returns void language sql security definer set search_path = public as $$
  update public.cms_world_ads
     set impressions = impressions + case when kind = 'impression' then 1 else 0 end,
         taps        = taps        + case when kind = 'tap' then 1 else 0 end
   where id = ad_id and status = 'published' and active = true;
$$;
grant execute on function public.world_ad_event(text, text) to anon, authenticated;
