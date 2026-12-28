-- Photos and reviews on events, from the people who were there.
-- Once an event has started, anyone signed in can add photos (up to 10 each) and one review (1-5 stars and a line).
-- People Wanda knows went (registered or checked in) get a "Went" mark. First review on an event: 100 XP,
-- first photo: 50 XP, once each (deleting and adding again pays nothing).
-- The morning after an event, everyone who was going gets a notification asking how it was (event_moment_prompts,
-- called by the daily job). Safe to run twice.

create table if not exists public.event_reviews (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text check (body is null or char_length(body) <= 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists event_reviews_event on public.event_reviews (event_id, created_at desc);

create table if not exists public.event_photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  caption text check (caption is null or char_length(caption) <= 140),
  created_at timestamptz not null default now()
);
create index if not exists event_photos_event on public.event_photos (event_id, created_at desc);
create index if not exists event_photos_user on public.event_photos (user_id, event_id);

alter table public.event_reviews enable row level security;
alter table public.event_photos enable row level security;
-- reads go through event_moments(); writes through the functions below. People can remove their own.
drop policy if exists "event_reviews own read" on public.event_reviews;
create policy "event_reviews own read" on public.event_reviews for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "event_reviews own delete" on public.event_reviews;
create policy "event_reviews own delete" on public.event_reviews for delete to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "event_photos own read" on public.event_photos;
create policy "event_photos own read" on public.event_photos for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "event_photos own delete" on public.event_photos;
create policy "event_photos own delete" on public.event_photos for delete to authenticated using (user_id = auth.uid() or public.is_admin());
grant select, delete on public.event_reviews, public.event_photos to authenticated;

alter table public.event_rsvps add column if not exists moments_prompted_at timestamptz;

-- someone Wanda knows was there: registered and approved (not on the waitlist), or checked in at the door
create or replace function public.event_went(p_event uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from event_rsvps r
                  where r.event_id = p_event and r.user_id = p_user
                    and (r.checked_in_at is not null
                         or (r.status = 'interested' and coalesce(r.approval_status, 'approved') = 'approved' and not coalesce(r.waitlist, false))));
$$;
revoke execute on function public.event_went(uuid, uuid) from public, anon, authenticated;

-- an event people can add to: published, already started, and public (or they were registered)
create or replace function public.event_moments_open(p_event uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from events e
                  where e.id = p_event and e.status = 'published'
                    and e.start_date::date <= (now() at time zone 'Africa/Lagos')::date
                    and (coalesce(e.visibility, 'public') <> 'private' or public.event_went(p_event, p_user)));
$$;
revoke execute on function public.event_moments_open(uuid, uuid) from public, anon, authenticated;

-- XP once per person, event and kind, through the same ledger as games (xp_events)
create or replace function public.event_moment_xp(p_user uuid, p_event uuid, p_kind text, p_amount integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_src text := left('event_' || p_kind || ':' || p_event::text, 40);
begin
  if exists (select 1 from xp_events where user_id = p_user and source = v_src) then return 0; end if;
  perform set_config('wanda.trusted', '1', true);
  insert into xp_events (user_id, amount, source) values (p_user, p_amount, v_src);
  update profiles set total_xp = coalesce(total_xp, 0) + p_amount,
                      level = least(50, (coalesce(total_xp, 0) + p_amount) / 500 + 1), updated_at = now()
   where id = p_user;
  return p_amount;
end $$;
revoke execute on function public.event_moment_xp(uuid, uuid, text, integer) from public, anon, authenticated;

-- add or change your review
create or replace function public.event_review_save(p_event uuid, p_rating integer, p_body text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_xp integer;
begin
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then return jsonb_build_object('success', false, 'reason', 'rating'); end if;
  if not public.event_moments_open(p_event, v_user) then return jsonb_build_object('success', false, 'reason', 'not_open'); end if;
  insert into event_reviews (event_id, user_id, rating, body)
  values (p_event, v_user, p_rating, nullif(left(btrim(coalesce(p_body, '')), 600), ''))
  on conflict (event_id, user_id) do update set rating = excluded.rating, body = excluded.body, updated_at = now();
  v_xp := public.event_moment_xp(v_user, p_event, 'review', 100);
  return jsonb_build_object('success', true, 'xp', v_xp);
end $$;
grant execute on function public.event_review_save(uuid, integer, text) to authenticated;

-- add a photo (already uploaded to Wanda's storage under the person's own folder)
create or replace function public.event_photo_add(p_event uuid, p_url text, p_caption text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_id uuid; v_xp integer;
begin
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_url is null or p_url !~ ('/storage/v1/object/public/media/posts/' || v_user::text || '/') then
    return jsonb_build_object('success', false, 'reason', 'bad_photo');
  end if;
  if not public.event_moments_open(p_event, v_user) then return jsonb_build_object('success', false, 'reason', 'not_open'); end if;
  if (select count(*) from event_photos where event_id = p_event and user_id = v_user) >= 10 then
    return jsonb_build_object('success', false, 'reason', 'limit');
  end if;
  insert into event_photos (event_id, user_id, url, caption)
  values (p_event, v_user, p_url, nullif(left(btrim(coalesce(p_caption, '')), 140), ''))
  returning id into v_id;
  v_xp := public.event_moment_xp(v_user, p_event, 'photo', 50);
  return jsonb_build_object('success', true, 'id', v_id, 'xp', v_xp);
end $$;
grant execute on function public.event_photo_add(uuid, text, text) to authenticated;

-- everything on an event, for its page: the average, reviews and photos with each person's public name and face
create or replace function public.event_moments(p_event uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_user uuid := auth.uid();
begin
  if not exists (select 1 from events e where e.id = p_event and e.status = 'published'
                  and (coalesce(e.visibility, 'public') <> 'private' or public.event_went(p_event, v_user) or public.is_admin())) then
    return jsonb_build_object('open', false, 'reviews', '[]'::jsonb, 'photos', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'open', public.event_moments_open(p_event, v_user),
    'rating', (select round(avg(rating)::numeric, 1) from event_reviews where event_id = p_event),
    'count', (select count(*) from event_reviews where event_id = p_event),
    'reviews', coalesce((select jsonb_agg(x order by x.mine desc, x.at desc) from (
        select r.user_id, r.rating, r.body, r.created_at as at, (r.user_id = v_user) as mine,
               coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username, p.avatar_url,
               public.event_went(p_event, r.user_id) as went
          from event_reviews r left join profiles p on p.id = r.user_id
         where r.event_id = p_event
         order by r.created_at desc limit 100) x), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(x order by x.at desc) from (
        select ph.id, ph.url, ph.caption, ph.created_at as at, ph.user_id, (ph.user_id = v_user) as mine,
               coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username
          from event_photos ph left join profiles p on p.id = ph.user_id
         where ph.event_id = p_event
         order by ph.created_at desc limit 200) x), '[]'::jsonb)
  );
end $$;
grant execute on function public.event_moments(uuid) to anon, authenticated;

-- daily: the morning after an event (up to 3 days late if a day was missed), ask the people who were going
-- how it was. Once per person and event. A notification row sends the phone alert by itself; no email.
create or replace function public.event_moment_prompts()
returns integer language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Africa/Lagos')::date; n integer := 0; r record;
begin
  for r in
    select distinct on (rs.user_id, e.id) rs.id as rsvp_id, rs.user_id, e.id as event_id, e.title, coalesce(nullif(e.slug, ''), e.id::text) as path
      from events e
      join event_rsvps rs on rs.event_id = e.id
     where e.status = 'published'
       and coalesce(e.end_date, e.start_date)::date between d - 3 and d - 1
       and rs.user_id is not null and rs.moments_prompted_at is null
       and (rs.checked_in_at is not null
            or (rs.status = 'interested' and coalesce(rs.approval_status, 'approved') = 'approved' and not coalesce(rs.waitlist, false)))
  loop
    insert into notifications (user_id, type, title, body, link)
    values (r.user_id, 'event', 'How was ' || r.title || '?', 'Add your photos and a quick review.', '/pass/' || r.path || '#moments');
    n := n + 1;
  end loop;
  update event_rsvps rs set moments_prompted_at = now()
    from events e
   where e.id = rs.event_id and rs.moments_prompted_at is null and rs.user_id is not null
     and coalesce(e.end_date, e.start_date)::date between d - 3 and d - 1;
  return n;
end $$;
revoke execute on function public.event_moment_prompts() from public, anon, authenticated;

notify pgrst, 'reload schema';

select (select count(*) from public.event_reviews) as reviews, (select count(*) from public.event_photos) as photos;
