-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-03: real promo codes. Safe to re-run.
--   Before this, invites were never recorded (the counting function didn't exist and people
--   can't update someone else's profile), so everyone's count stayed at 0, and codes were
--   random letters like 5bfd97e8 that nobody could remember.
--   Now:
--   • every user gets a readable code from their name (TOLU25), and can choose their own;
--   • old codes and links keep working (referral_codes keeps every code a person has had);
--   • a new account claims a code once, through claim_referral;
--   • counts can't be edited by users, and fake referral rows can't be inserted.
-- ═══════════════════════════════════════════════════════════════

alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by text;
alter table public.profiles add column if not exists referral_count integer default 0;

create table if not exists public.referral_codes (
  code text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists referral_codes_user on public.referral_codes (user_id);
alter table public.referral_codes enable row level security;
drop policy if exists "codes are public" on public.referral_codes;
create policy "codes are public" on public.referral_codes for select using (true);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique (referred_id)
);
alter table public.referrals enable row level security;
drop policy if exists "System can insert referrals" on public.referrals;
drop policy if exists "Users can view their own referrals" on public.referrals;
create policy "Users can view their own referrals" on public.referrals for select
  using (referrer_id = auth.uid() or referred_id = auth.uid());

-- a readable code from a name: up to 8 letters and two digits (TOLU25), unique
create or replace function public.make_referral_code(p_name text) returns text
language plpgsql volatile set search_path = public as $$
declare base text := upper(left(regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9]', '', 'g'), 8)); v text; i int := 0;
begin
  if length(base) < 3 then base := 'WANDA'; end if;
  loop
    v := base || lpad((floor(random() * 90) + 10)::int::text, 2, '0');
    if i > 40 then v := base || upper(substr(md5(random()::text), 1, 4)); end if;
    exit when not exists (select 1 from referral_codes where code = v);
    i := i + 1;
  end loop;
  return v;
end $$;

-- new accounts get a code straight away
create or replace function public.profile_referral_code() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.referral_code is null or new.referral_code !~ '^[A-Z0-9]{4,12}$' then
    new.referral_code := make_referral_code(coalesce(new.username, new.full_name));
  end if;
  return new;
end $$;
drop trigger if exists ensure_referral_code on public.profiles;
drop trigger if exists trg_profile_referral_code on public.profiles;
create trigger trg_profile_referral_code before insert on public.profiles
  for each row execute function public.profile_referral_code();
create or replace function public.profile_referral_code_saved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into referral_codes (code, user_id) values (new.referral_code, new.id) on conflict (code) do nothing;
  return new;
end $$;
drop trigger if exists trg_profile_referral_code_saved on public.profiles;
create trigger trg_profile_referral_code_saved after insert on public.profiles
  for each row execute function public.profile_referral_code_saved();

-- existing users: keep any old code as a working alias, then give them a readable one
do $$
declare r record; v text;
begin
  perform set_config('wanda.trusted', '1', true);
  for r in select id, username, full_name, referral_code from profiles loop
    if r.referral_code is not null and r.referral_code <> '' then
      insert into referral_codes (code, user_id) values (upper(r.referral_code), r.id) on conflict (code) do nothing;
    end if;
    if r.referral_code is null or r.referral_code !~ '^[A-Z0-9]{4,12}$' or r.referral_code ~ '^[0-9A-F]{8}$' then
      v := make_referral_code(coalesce(r.username, r.full_name));
      insert into referral_codes (code, user_id) values (v, r.id);
      update profiles set referral_code = v where id = r.id;
    end if;
  end loop;
end $$;
update public.profiles set referred_by = upper(referred_by) where referred_by is not null and referred_by <> upper(referred_by);

-- people can't change their own count, code or who invited them except through the functions below
create or replace function public.guard_referral_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role = 'admin') then
    return new;
  end if;
  new.referral_count := old.referral_count;
  new.referred_by := old.referred_by;
  new.referral_code := old.referral_code;
  return new;
end $$;
drop trigger if exists trg_guard_referral_fields on public.profiles;
create trigger trg_guard_referral_fields before update on public.profiles
  for each row execute function public.guard_referral_fields();

-- choose your own code: 4 to 12 letters or numbers. Old codes keep working.
create or replace function public.set_referral_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v text := upper(btrim(coalesce(p_code, ''))); v_owner uuid;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  if v !~ '^[A-Z0-9]{4,12}$' then return jsonb_build_object('success', false, 'reason', 'bad_code'); end if;
  if v in ('WANDA', 'ADMIN', 'FREE', 'PROMO', 'TEST', 'NAIJA', 'LAGOS', 'NIGERIA', 'SUPPORT', 'OFFICIAL', 'VISITNAIJA') then return jsonb_build_object('success', false, 'reason', 'reserved'); end if;
  select user_id into v_owner from referral_codes where code = v;
  if v_owner is not null and v_owner <> v_user then return jsonb_build_object('success', false, 'reason', 'taken'); end if;
  if v_owner is null and (select count(*) from referral_codes where user_id = v_user) >= 6 then return jsonb_build_object('success', false, 'reason', 'too_many'); end if;
  insert into referral_codes (code, user_id) values (v, v_user) on conflict (code) do nothing;
  update profiles set referral_code = v where id = v_user;
  return jsonb_build_object('success', true, 'code', v);
end $$;
grant execute on function public.set_referral_code(text) to authenticated;

-- a new account (made in the last 14 days) claims a friend's code, once
create or replace function public.claim_referral(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v text := upper(btrim(coalesce(p_code, ''))); v_ref uuid; v_created timestamptz; v_count integer;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select user_id into v_ref from referral_codes where code = v;
  if v_ref is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if v_ref = v_user then return jsonb_build_object('success', false, 'reason', 'self'); end if;
  if exists (select 1 from referrals where referred_id = v_user) then return jsonb_build_object('success', false, 'reason', 'already'); end if;
  select created_at into v_created from auth.users where id = v_user;
  if v_created < now() - interval '14 days' then return jsonb_build_object('success', false, 'reason', 'not_new'); end if;
  insert into referrals (referrer_id, referred_id) values (v_ref, v_user) on conflict (referred_id) do nothing;
  select count(*) into v_count from referrals where referrer_id = v_ref;
  update profiles set referral_count = v_count where id = v_ref;
  update profiles set referred_by = v where id = v_user;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (v_ref, 'info', 'Someone joined with your code', 'You’ve invited ' || v_count || case when v_count = 1 then ' person' else ' people' end || ' to Wanda. Get 10 active friends to qualify, and earn more chances to win.', '/invite');
  exception when others then null; end;
  return jsonb_build_object('success', true, 'count', v_count, 'name', (select coalesce(full_name, username) from profiles where id = v_ref));
end $$;
grant execute on function public.claim_referral(text) to authenticated;

-- the people who joined with your code (names only)
create or replace function public.my_referrals() returns table (name text, avatar_url text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select coalesce(p.full_name, p.username, 'A friend'), p.avatar_url, r.created_at
  from referrals r join profiles p on p.id = r.referred_id
  where r.referrer_id = auth.uid()
  order by r.created_at desc
  limit 100
$$;
grant execute on function public.my_referrals() to authenticated;

-- counts rebuilt from the referral records
update public.profiles p set referral_count = (select count(*) from public.referrals r where r.referrer_id = p.id);

-- ═══ The invite campaign: who qualifies, and how many chances each person has ═══
-- Qualify: at least 10 friends who joined with your code AND used Wanda (any activity below).
-- Chances:
--   1 for each active friend you invited
--   1 for each active friend THEY invited (your "second level")
--   for each friend you invited: +2 if they created an event, +2 if they bought from a shop,
--     +1 if they planned a visit to a place (tapped Directions), +1 if they posted an Update, +1 if they played a game
--   +10 for every 5 days in a row that you, or a friend you invited, topped the daily game leaderboard
create or replace function public.campaign_activity(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'event', exists (select 1 from events where organizer_id = p_user),
    'purchase', exists (select 1 from business_orders where buyer_id = p_user and status = 'paid'),
    'visit', exists (select 1 from analytics_events where user_id = p_user and feature = 'place.directions'),
    'update', exists (select 1 from seller_posts where user_id = p_user),
    'game', exists (select 1 from game_scores where user_id = p_user),
    'rsvp', exists (select 1 from event_rsvps where user_id = p_user)
  )
$$;

-- each run of 5 days in a row as the day's top scorer (all games added up)
create or replace function public.leaderboard_streaks(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  with daily as (
    select (created_at at time zone 'Africa/Lagos')::date d, user_id, sum(score) total from game_scores group by 1, 2
  ), tops as (
    select d, user_id from (select d, user_id, rank() over (partition by d order by total desc) r from daily) x where r = 1
  ), mine as (
    select d, d - (row_number() over (order by d))::int grp from tops where user_id = p_user
  )
  select coalesce(sum(floor(n / 5.0)), 0)::int from (select count(*) n from mine group by grp) runs
$$;

create or replace function public.campaign_standing_of(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record; a jsonb; v_direct int := 0; v_active int := 0; v_second int := 0; v_bonus int := 0; v_streaks int; v_entries int;
  n_event int := 0; n_purchase int := 0; n_visit int := 0; n_update int := 0; n_game int := 0;
begin
  for r in select referred_id from referrals where referrer_id = p_user loop
    v_direct := v_direct + 1;
    a := campaign_activity(r.referred_id);
    if (a->>'event')::boolean or (a->>'purchase')::boolean or (a->>'visit')::boolean or (a->>'update')::boolean or (a->>'game')::boolean or (a->>'rsvp')::boolean then
      v_active := v_active + 1;
    end if;
    if (a->>'event')::boolean then n_event := n_event + 1; end if;
    if (a->>'purchase')::boolean then n_purchase := n_purchase + 1; end if;
    if (a->>'visit')::boolean then n_visit := n_visit + 1; end if;
    if (a->>'update')::boolean then n_update := n_update + 1; end if;
    if (a->>'game')::boolean then n_game := n_game + 1; end if;
  end loop;
  select count(*) into v_second from referrals r2
    where r2.referrer_id in (select referred_id from referrals where referrer_id = p_user);
  v_bonus := n_event * 2 + n_purchase * 2 + n_visit + n_update + n_game;
  select coalesce(sum(leaderboard_streaks(u)), 0) into v_streaks
    from (select p_user u union all select referred_id from referrals where referrer_id = p_user) people;
  v_entries := v_active + v_second + v_bonus + v_streaks * 10;
  return jsonb_build_object('invited', v_direct, 'active', v_active, 'second', v_second, 'qualified', v_active >= 10,
    'entries', v_entries, 'events', n_event, 'purchases', n_purchase, 'visits', n_visit, 'updates', n_update, 'games', n_game, 'streaks', v_streaks);
end $$;
revoke execute on function public.campaign_standing_of(uuid) from public, anon, authenticated;
revoke execute on function public.campaign_activity(uuid) from public, anon, authenticated;
revoke execute on function public.leaderboard_streaks(uuid) from public, anon, authenticated;

-- your own standing
create or replace function public.campaign_standing() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else campaign_standing_of(auth.uid()) end
$$;
grant execute on function public.campaign_standing() to authenticated;

-- admins: everyone with an invite, most chances first
create or replace function public.campaign_board() returns table (user_id uuid, name text, username text, standing jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'admins only' using errcode = '42501'; end if;
  return query
    select p.id, coalesce(p.full_name, p.username), p.username, campaign_standing_of(p.id)
    from profiles p where exists (select 1 from referrals r where r.referrer_id = p.id)
    order by (campaign_standing_of(p.id)->>'entries')::int desc limit 100;
end $$;
grant execute on function public.campaign_board() to authenticated;
