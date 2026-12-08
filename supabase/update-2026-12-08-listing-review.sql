-- 8 December 2026. Safe to re-run.
-- CMS listing review: the team's comments on a listing, each tied to a part of it (photos, about,
-- location, contact, catalogue, registration, general). Only staff (admin, moderator, editor) read
-- and write them. shared = also sent to the owner as a notification.

create table if not exists public.listing_review_notes (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.business_listings(id) on delete cascade,
  author_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  section    text not null default 'general',
  body       text not null check (length(trim(body)) between 1 and 1000),
  shared     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists listing_review_notes_listing on public.listing_review_notes (listing_id, created_at);

alter table public.listing_review_notes enable row level security;
drop policy if exists "staff read listing notes" on public.listing_review_notes;
create policy "staff read listing notes" on public.listing_review_notes for select to authenticated
  using (public.analytics_is_admin());
drop policy if exists "staff write listing notes" on public.listing_review_notes;
create policy "staff write listing notes" on public.listing_review_notes for insert to authenticated
  with check (public.analytics_is_admin() and author_id = auth.uid());
drop policy if exists "authors remove listing notes" on public.listing_review_notes;
create policy "authors remove listing notes" on public.listing_review_notes for delete to authenticated
  using (author_id = auth.uid());

grant select, insert, delete on public.listing_review_notes to authenticated;

select count(*) as listing_review_notes from public.listing_review_notes;
