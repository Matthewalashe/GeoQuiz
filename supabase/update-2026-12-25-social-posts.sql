-- 25 December 2026. Safe to re-run. Run update-2026-12-25-x-posts.sql first (it makes the drafts table).
-- The CMS drafts now go to Instagram, Facebook and Threads too: each draft has up to 10 photos, the networks it
-- goes to, and what each network returned. Logins live in social_auth, server only.

alter table public.x_posts add column if not exists image_urls jsonb not null default '[]'::jsonb;
alter table public.x_posts add column if not exists targets jsonb not null default '["instagram", "facebook", "threads"]'::jsonb;
alter table public.x_posts add column if not exists results jsonb not null default '{}'::jsonb;
alter table public.x_posts alter column text type text;
alter table public.x_posts drop constraint if exists x_posts_text_check;
alter table public.x_posts add constraint x_posts_text_check check (length(text) between 1 and 2200);

-- drafts made before today keep their one photo as the first of the list
update public.x_posts set image_urls = jsonb_build_array(image_url)
 where image_url is not null and image_urls = '[]'::jsonb;

-- Facebook Page (with its Instagram) and Threads logins. Row level security on, no policies: the browser can't read them.
create table if not exists public.social_auth (
  provider      text primary key check (provider in ('meta', 'threads')),
  access_token  text,
  expires_at    timestamptz,
  page_id       text,
  page_name     text,
  ig_id         text,
  ig_username   text,
  account_id    text,
  account_name  text,
  connected_by  uuid references auth.users(id) on delete set null,
  updated_at    timestamptz not null default now()
);
alter table public.social_auth enable row level security;

create table if not exists public.social_auth_state (
  state      text primary key,
  provider   text not null,
  admin_id   uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.social_auth_state enable row level security;
delete from public.social_auth_state where created_at < now() - interval '1 day';

-- the Wanda intro uses the four story slides that are still current
update public.x_posts
   set image_urls = '["https://visitnaija.online/ads/wanda-story/slide-01.jpg", "https://visitnaija.online/ads/wanda-story/slide-02.jpg", "https://visitnaija.online/ads/wanda-story/slide-05.jpg", "https://visitnaija.online/ads/wanda-story/slide-06.jpg"]'::jsonb
 where note = 'Intro: Meet Wanda' and status in ('draft', 'failed');

-- Christmas goes out with the three WhatsApp flyers' story photos as well as the card
update public.x_posts
   set image_urls = '["https://visitnaija.online/images/cards/christmas-2026.jpg", "https://visitnaija.online/images/events/past/calabar-carnival-2.jpg", "https://visitnaija.online/images/stories/agia-tree-monument.jpg"]'::jsonb
 where note = 'Christmas: greeting and story' and status in ('draft', 'failed');

select note, status, jsonb_array_length(image_urls) as photos, targets from public.x_posts order by created_at;
