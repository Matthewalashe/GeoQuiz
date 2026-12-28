-- Photos and reviews on places, with XP, in the same CMS queue as events.
-- Anyone signed in can rate a published place (1 to 5 stars and a few lines; a second time replaces it) and add
-- up to 10 photos. First review of a place: 100 XP, first photo: 50 XP, once each (deleting and adding again
-- pays nothing), and XP from places is paid at most 10 times a day per person.
-- CMS → Photos and reviews now lists event and place items together.
-- Needs update-2026-12-28-event-moments.sql and update-2026-12-28b-moments-queue.sql. Safe to run twice.

create table if not exists public.place_photos (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.cms_listings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  caption text check (caption is null or char_length(caption) <= 140),
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  checked_by uuid references auth.users (id) on delete set null
);
create index if not exists place_photos_place on public.place_photos (place_id, created_at desc);
create index if not exists place_photos_user on public.place_photos (user_id, place_id);
alter table public.place_photos enable row level security;
drop policy if exists "place_photos own read" on public.place_photos;
create policy "place_photos own read" on public.place_photos for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "place_photos own delete" on public.place_photos;
create policy "place_photos own delete" on public.place_photos for delete to authenticated using (user_id = auth.uid() or public.is_admin());
grant select, delete on public.place_photos to authenticated;

alter table public.place_reviews add column if not exists checked_at timestamptz;
alter table public.place_reviews add column if not exists checked_by uuid references auth.users (id) on delete set null;
-- staff can remove reviews too (the earlier rule only knew admins)
drop policy if exists "place_reviews_delete_own" on public.place_reviews;
create policy "place_reviews_delete_own" on public.place_reviews for delete to authenticated using (user_id = auth.uid() or public.is_admin());
-- a changed review goes back into the queue (same rule as events)
drop trigger if exists trg_place_review_rechecked on public.place_reviews;
create trigger trg_place_review_rechecked before update on public.place_reviews for each row execute function public.event_review_rechecked();

-- a place people can add to: a published listing
create or replace function public.place_moments_open(p_place text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from cms_listings c where c.id = p_place and c.status = 'published');
$$;
revoke execute on function public.place_moments_open(text) from public, anon, authenticated;

-- XP once per person, place and kind, and at most 10 place awards a day
create or replace function public.place_moment_xp(p_user uuid, p_place text, p_kind text, p_amount integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_src text := 'place_' || p_kind || ':' || left(md5(p_place), 24);
        v_day timestamptz := ((now() at time zone 'Africa/Lagos')::date)::timestamp at time zone 'Africa/Lagos';
begin
  if exists (select 1 from xp_events where user_id = p_user and source = v_src) then return 0; end if;
  if (select count(*) from xp_events where user_id = p_user and source like 'place\_%' and created_at >= v_day) >= 10 then return 0; end if;
  perform set_config('wanda.trusted', '1', true);
  insert into xp_events (user_id, amount, source) values (p_user, p_amount, v_src);
  update profiles set total_xp = coalesce(total_xp, 0) + p_amount,
                      level = least(50, (coalesce(total_xp, 0) + p_amount) / 500 + 1), updated_at = now()
   where id = p_user;
  return p_amount;
end $$;
revoke execute on function public.place_moment_xp(uuid, text, text, integer) from public, anon, authenticated;

create or replace function public.place_review_save(p_place text, p_rating integer, p_body text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_xp integer;
begin
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then return jsonb_build_object('success', false, 'reason', 'rating'); end if;
  if not public.place_moments_open(p_place) then return jsonb_build_object('success', false, 'reason', 'not_open'); end if;
  insert into place_reviews (place_id, user_id, rating, body)
  values (p_place, v_user, p_rating, nullif(left(btrim(coalesce(p_body, '')), 1000), ''))
  on conflict (place_id, user_id) do update set rating = excluded.rating, body = excluded.body, updated_at = now();
  v_xp := public.place_moment_xp(v_user, p_place, 'review', 100);
  return jsonb_build_object('success', true, 'xp', v_xp);
end $$;
grant execute on function public.place_review_save(text, integer, text) to authenticated;

create or replace function public.place_photo_add(p_place text, p_url text, p_caption text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_id uuid; v_xp integer;
begin
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_url is null or p_url !~ ('/storage/v1/object/public/media/posts/' || v_user::text || '/') then
    return jsonb_build_object('success', false, 'reason', 'bad_photo');
  end if;
  if not public.place_moments_open(p_place) then return jsonb_build_object('success', false, 'reason', 'not_open'); end if;
  if (select count(*) from place_photos where place_id = p_place and user_id = v_user) >= 10 then
    return jsonb_build_object('success', false, 'reason', 'limit');
  end if;
  insert into place_photos (place_id, user_id, url, caption)
  values (p_place, v_user, p_url, nullif(left(btrim(coalesce(p_caption, '')), 140), ''))
  returning id into v_id;
  v_xp := public.place_moment_xp(v_user, p_place, 'photo', 50);
  return jsonb_build_object('success', true, 'id', v_id, 'xp', v_xp);
end $$;
grant execute on function public.place_photo_add(text, text, text) to authenticated;

-- everything on a place, for its page (same shape as event_moments)
create or replace function public.place_moments(p_place text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_user uuid := auth.uid();
begin
  if not exists (select 1 from cms_listings c where c.id = p_place and (c.status = 'published' or public.is_admin())) then
    return jsonb_build_object('open', false, 'reviews', '[]'::jsonb, 'photos', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'open', public.place_moments_open(p_place),
    'rating', (select round(avg(rating)::numeric, 1) from place_reviews where place_id = p_place),
    'count', (select count(*) from place_reviews where place_id = p_place),
    'reviews', coalesce((select jsonb_agg(x order by x.mine desc, x.at desc) from (
        select r.id, r.user_id, r.rating, r.body, r.created_at as at, (r.user_id = v_user) as mine,
               coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username, p.avatar_url
          from place_reviews r left join profiles p on p.id = r.user_id
         where r.place_id = p_place
         order by r.created_at desc limit 100) x), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(x order by x.at desc) from (
        select ph.id, ph.url, ph.caption, ph.created_at as at, ph.user_id, (ph.user_id = v_user) as mine,
               coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username
          from place_photos ph left join profiles p on p.id = ph.user_id
         where ph.place_id = p_place
         order by ph.created_at desc limit 200) x), '[]'::jsonb)
  );
end $$;
grant execute on function public.place_moments(text) to anon, authenticated;

-- CMS queue: events and places together, newest first. Each item has where (the event or place name) and link.
-- Ids: event photo "<uuid>", event review "<event>:<user>", place photo or review "place:<uuid>".
create or replace function public.event_moments_queue(p_kind text, p_checked boolean default false, p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_lim integer := greatest(1, least(coalesce(p_limit, 100), 300)); v_chk boolean := coalesce(p_checked, false);
        v_pw bigint; v_rw bigint;
begin
  if not public.is_admin() then raise exception 'Only Wanda staff can see this' using errcode = '42501'; end if;
  v_pw := (select count(*) from event_photos where checked_at is null) + (select count(*) from place_photos where checked_at is null);
  v_rw := (select count(*) from event_reviews where checked_at is null) + (select count(*) from place_reviews where checked_at is null);
  if p_kind = 'photos' then
    return jsonb_build_object('waiting', v_pw, 'reviews_waiting', v_rw,
      'items', coalesce((select jsonb_agg(x order by x.at desc) from (
        (select ph.id::text as id, ph.url, ph.caption, ph.created_at as at, ph.checked_at, ph.user_id,
                coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username,
                e.title as "where", '/pass/' || coalesce(nullif(e.slug, ''), e.id::text) || '#moments' as link,
                public.event_went(e.id, ph.user_id) as went
           from event_photos ph join events e on e.id = ph.event_id left join profiles p on p.id = ph.user_id
          where (ph.checked_at is not null) = v_chk order by ph.created_at desc limit v_lim)
        union all
        (select 'place:' || ph.id, ph.url, ph.caption, ph.created_at, ph.checked_at, ph.user_id,
                coalesce(nullif(p.full_name, ''), p.username, 'Someone'), p.username,
                c.name, '/explore/' || c.id || '#moments', false
           from place_photos ph join cms_listings c on c.id = ph.place_id left join profiles p on p.id = ph.user_id
          where (ph.checked_at is not null) = v_chk order by ph.created_at desc limit v_lim)
        order by at desc limit v_lim) x), '[]'::jsonb));
  end if;
  return jsonb_build_object('waiting', v_rw, 'photos_waiting', v_pw,
    'items', coalesce((select jsonb_agg(x order by x.at desc) from (
      (select r.event_id || ':' || r.user_id as id, r.rating, r.body, greatest(r.created_at, r.updated_at) as at, r.checked_at, r.user_id,
              coalesce(nullif(p.full_name, ''), p.username, 'Someone') as name, p.username,
              e.title as "where", '/pass/' || coalesce(nullif(e.slug, ''), e.id::text) || '#moments' as link,
              public.event_went(e.id, r.user_id) as went
         from event_reviews r join events e on e.id = r.event_id left join profiles p on p.id = r.user_id
        where (r.checked_at is not null) = v_chk order by greatest(r.created_at, r.updated_at) desc limit v_lim)
      union all
      (select 'place:' || r.id, r.rating, r.body, greatest(r.created_at, r.updated_at), r.checked_at, r.user_id,
              coalesce(nullif(p.full_name, ''), p.username, 'Someone'), p.username,
              c.name, '/explore/' || c.id || '#moments', false
         from place_reviews r join cms_listings c on c.id = r.place_id left join profiles p on p.id = r.user_id
        where (r.checked_at is not null) = v_chk order by greatest(r.created_at, r.updated_at) desc limit v_lim)
      order by at desc limit v_lim) x), '[]'::jsonb));
end $$;
grant execute on function public.event_moments_queue(text, boolean, integer) to authenticated;

-- "Looks fine" (p_ok) or remove; works for event and place items (ids as above)
create or replace function public.event_moment_moderate(p_kind text, p_id text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_event uuid; v_place text; v_user uuid; v_title text; v_pid uuid;
begin
  if not public.is_admin() then raise exception 'Only Wanda staff can do this' using errcode = '42501'; end if;
  if p_id like 'place:%' then
    v_pid := substr(p_id, 7)::uuid;
    if p_kind = 'photos' then
      select ph.place_id, ph.user_id into v_place, v_user from place_photos ph where ph.id = v_pid;
      if v_place is null then return jsonb_build_object('success', false, 'reason', 'gone'); end if;
      if p_ok then update place_photos set checked_at = now(), checked_by = auth.uid() where id = v_pid;
      else delete from place_photos where id = v_pid; end if;
    else
      select r.place_id, r.user_id into v_place, v_user from place_reviews r where r.id = v_pid;
      if v_place is null then return jsonb_build_object('success', false, 'reason', 'gone'); end if;
      if p_ok then update place_reviews set checked_at = now(), checked_by = auth.uid() where id = v_pid;
      else delete from place_reviews where id = v_pid; end if;
    end if;
    select c.name into v_title from cms_listings c where c.id = v_place;
  elsif p_kind = 'photos' then
    select ph.event_id, ph.user_id into v_event, v_user from event_photos ph where ph.id = p_id::uuid;
    if v_event is null then return jsonb_build_object('success', false, 'reason', 'gone'); end if;
    if p_ok then update event_photos set checked_at = now(), checked_by = auth.uid() where id = p_id::uuid;
    else delete from event_photos where id = p_id::uuid; end if;
    select e.title into v_title from events e where e.id = v_event;
  else
    v_event := split_part(p_id, ':', 1)::uuid; v_user := split_part(p_id, ':', 2)::uuid;
    if not exists (select 1 from event_reviews where event_id = v_event and user_id = v_user) then
      return jsonb_build_object('success', false, 'reason', 'gone');
    end if;
    if p_ok then update event_reviews set checked_at = now(), checked_by = auth.uid() where event_id = v_event and user_id = v_user;
    else delete from event_reviews where event_id = v_event and user_id = v_user; end if;
    select e.title into v_title from events e where e.id = v_event;
  end if;
  if not p_ok then
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'info',
            left(case when p_kind = 'photos' then 'Your photo of ' else 'Your review of ' end || coalesce(v_title, 'a place') || ' was removed', 120),
            'It didn’t follow Wanda’s community guidelines.', '/guidelines');
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_moment_moderate(text, text, boolean) to authenticated;

notify pgrst, 'reload schema';

select (select count(*) from public.place_reviews) as place_reviews, (select count(*) from public.place_photos) as place_photos;
