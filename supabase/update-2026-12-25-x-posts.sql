-- 25 December 2026. Safe to re-run. Posts for Wanda's X account: drafted in the CMS (or by Claude), approved and sent by an
-- admin. Only admins can see or change them; the server sends a post and records the result. X login: OAuth 2.0.

create table if not exists public.x_posts (
  id          uuid primary key default gen_random_uuid(),
  text        text not null check (length(text) between 1 and 1000),
  image_url   text,
  status      text not null default 'draft' check (status in ('draft', 'sending', 'posted', 'failed')),
  tweet_id    text,
  error       text,
  note        text,                       -- what it's for ("New listing: Love in the Boulevard"), never posted
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  posted_at   timestamptz,
  posted_by   uuid references auth.users(id) on delete set null
);
create index if not exists x_posts_status_idx on public.x_posts (status, created_at desc);

alter table public.x_posts enable row level security;

drop policy if exists "x posts admin read" on public.x_posts;
create policy "x posts admin read" on public.x_posts for select to authenticated using (public.is_admin());

-- admins write drafts; only the server (service role) marks a post as sending, posted or failed
drop policy if exists "x posts admin draft" on public.x_posts;
create policy "x posts admin draft" on public.x_posts for insert to authenticated with check (public.is_admin() and status = 'draft');

drop policy if exists "x posts admin edit" on public.x_posts;
create policy "x posts admin edit" on public.x_posts for update to authenticated
  using (public.is_admin() and status in ('draft', 'failed')) with check (public.is_admin() and status in ('draft', 'failed'));

drop policy if exists "x posts admin delete" on public.x_posts;
create policy "x posts admin delete" on public.x_posts for delete to authenticated using (public.is_admin() and status in ('draft', 'failed'));

-- The X login (one row) and sign-in attempts in progress. Server only: row level security on, no policies, so the
-- browser can't read them; the service role can.
create table if not exists public.x_auth (
  id            int primary key default 1 check (id = 1),
  access_token  text,
  refresh_token text,
  expires_at    timestamptz,
  username      text,
  connected_by  uuid references auth.users(id) on delete set null,
  updated_at    timestamptz not null default now()
);
alter table public.x_auth enable row level security;

create table if not exists public.x_auth_state (
  state      text primary key,
  verifier   text not null,
  admin_id   uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.x_auth_state enable row level security;
delete from public.x_auth_state where created_at < now() - interval '1 day';

-- First drafts, for today's updates. Edit or delete them in the CMS before posting.
insert into public.x_posts (text, image_url, note)
select v.text, v.image_url, v.note
  from (values
    ('Book your Lagos–Ibadan or Abuja–Kaduna train seat on Wanda: pick your stations, train, class and seats, see the total, then pay on NRC’s site. Standard class is half price till 18 January. https://visitnaija.online/explore?tab=map',
     null, 'Feature: rail booking'),
    ('Love in the Boulevard turns two. R&B on the sand at Sol Beach, 29 December, 4pm to 4am. Afrocentric dress. https://visitnaija.online/pass/love-in-the-boulevard-2nd-anniversary-2026',
     'https://visitnaija.online/images/events/litb-2nd-anniversary-2026.jpg', 'New listing: Love in the Boulevard'),
    ('Throwback: Saworoide, Agogo Èèwọ̀, Maami, Living in Bondage, Osuofia in London and more classic Nigerian films, free to watch in full on Wanda. https://visitnaija.online/movies',
     'https://visitnaija.online/events/saworoide.jpg', 'Feature: Throwback movies'),
    ('Christmas week pick: A Very Dirty Christmas, with Ini Edo, Lateef Adedimeji and Nancy Isime. Free to watch on Wanda. https://visitnaija.online/movies/a-very-dirty-christmas',
     'https://visitnaija.online/events/a-very-dirty-christmas-poster.jpg', 'Movie: A Very Dirty Christmas'),
    ('Merry Christmas from all of us at Wanda 🎄 Nigeria’s Christmas began under one tree in Badagry in 1842. The surprising story: https://visitnaija.online/things-to-do/surprising-truths-christmas-nigeria',
     'https://visitnaija.online/images/cards/christmas-2026.jpg', 'Christmas: greeting and story'),
    ('Meet Wanda: places, events, films, football and Nigerian-made shops across Nigeria, in one place. Find what’s good near you. https://visitnaija.online',
     'https://visitnaija.online/ads/wanda-story/slide-01.jpg', 'Intro: Meet Wanda')
  ) as v(text, image_url, note)
 where not exists (select 1 from public.x_posts x where x.note = v.note);

select id, status, note, length(text) as chars from public.x_posts order by created_at desc;
