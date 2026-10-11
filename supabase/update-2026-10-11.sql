-- ═══════════════════════════════════════════════════════════════
-- Update for 11 October 2026. Run after business-plans.sql. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- 1. New prices: shop ₦5,000 a year, billboard ₦10,000 a week (verified stays ₦10,000 a month).
--    Prices can also be changed later in the CMS (Prices).
update public.wanda_prices set naira = 5000 where key = 'shop';
update public.wanda_prices set naira = 10000 where key = 'billboard';

-- 2. Admin check used below
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator'))
$$;

-- 3. Older game functions took a user id from the app, so anyone could add or spend coins on
--    any account. Coins are now only credited by server functions that check who is signed in.
do $$
declare f text;
begin
  -- only other server functions may call these
  foreach f in array array[
    'public.award_coins(uuid, text, text, integer, text)', 'public.spend_coins(uuid, integer, text)',
    'public.use_life(uuid)', 'public.purchase_store_item(uuid, text)', 'public.ensure_game_profile(uuid)'
  ] loop
    if to_regprocedure(f) is not null then execute format('revoke execute on function %s from public, anon, authenticated', f); end if;
  end loop;

  -- the ones the app calls keep their names, behind a check that you act on your own account
  if to_regprocedure('public.complete_level(uuid, text, integer, integer, integer, jsonb)') is not null
     and to_regprocedure('public.complete_level_inner(uuid, text, integer, integer, integer, jsonb)') is null then
    alter function public.complete_level(uuid, text, integer, integer, integer, jsonb) rename to complete_level_inner;
  end if;
  if to_regprocedure('public.regenerate_lives(uuid)') is not null and to_regprocedure('public.regenerate_lives_inner(uuid)') is null then
    alter function public.regenerate_lives(uuid) rename to regenerate_lives_inner;
  end if;
  if to_regprocedure('public.buy_lives(uuid)') is not null and to_regprocedure('public.buy_lives_inner(uuid)') is null then
    alter function public.buy_lives(uuid) rename to buy_lives_inner;
  end if;
  if to_regprocedure('public.process_daily_login(uuid)') is not null and to_regprocedure('public.process_daily_login_inner(uuid)') is null then
    alter function public.process_daily_login(uuid) rename to process_daily_login_inner;
  end if;
  foreach f in array array['public.complete_level_inner(uuid, text, integer, integer, integer, jsonb)', 'public.regenerate_lives_inner(uuid)',
                           'public.buy_lives_inner(uuid)', 'public.process_daily_login_inner(uuid)'] loop
    if to_regprocedure(f) is not null then execute format('revoke execute on function %s from public, anon, authenticated', f); end if;
  end loop;
end $$;

do $$
begin
  if to_regprocedure('public.complete_level_inner(uuid, text, integer, integer, integer, jsonb)') is not null then
    execute $f$
      create or replace function public.complete_level(p_user_id uuid, p_game_type text, p_level integer, p_correct integer, p_total integer, p_answers jsonb default null)
      returns jsonb language plpgsql security definer set search_path = public as $b$
      begin
        if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'not allowed' using errcode = '42501'; end if;
        if p_total is null or p_total < 1 or p_total > 100 or p_correct < 0 or p_correct > p_total or p_level < 1 or p_level > 500 then
          return jsonb_build_object('coins_earned', 0, 'reason', 'bad_input');
        end if;
        -- one level result per game every 20 seconds (stops replaying the call for coins)
        if exists (select 1 from user_game_progress where user_id = p_user_id and game_type = p_game_type and updated_at > now() - interval '20 seconds') then
          return jsonb_build_object('coins_earned', 0, 'reason', 'too_fast');
        end if;
        return to_jsonb(public.complete_level_inner(p_user_id, p_game_type, p_level, p_correct, p_total, p_answers));
      end $b$;
    $f$;
    grant execute on function public.complete_level(uuid, text, integer, integer, integer, jsonb) to authenticated;
  end if;
  if to_regprocedure('public.regenerate_lives_inner(uuid)') is not null then
    execute $f$
      create or replace function public.regenerate_lives(p_user_id uuid) returns jsonb language plpgsql security definer set search_path = public as $b$
      begin
        if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'not allowed' using errcode = '42501'; end if;
        return to_jsonb(public.regenerate_lives_inner(p_user_id));
      end $b$;
    $f$;
    grant execute on function public.regenerate_lives(uuid) to authenticated;
  end if;
  if to_regprocedure('public.buy_lives_inner(uuid)') is not null then
    execute $f$
      create or replace function public.buy_lives(p_user_id uuid) returns jsonb language plpgsql security definer set search_path = public as $b$
      begin
        if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'not allowed' using errcode = '42501'; end if;
        return to_jsonb(public.buy_lives_inner(p_user_id));
      end $b$;
    $f$;
    grant execute on function public.buy_lives(uuid) to authenticated;
  end if;
  if to_regprocedure('public.process_daily_login_inner(uuid)') is not null then
    execute $f$
      create or replace function public.process_daily_login(p_user_id uuid) returns jsonb language plpgsql security definer set search_path = public as $b$
      begin
        if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'not allowed' using errcode = '42501'; end if;
        return to_jsonb(public.process_daily_login_inner(p_user_id));
      end $b$;
    $f$;
    grant execute on function public.process_daily_login(uuid) to authenticated;
  end if;
end $$;

-- 4. One XP total for every game, counted on the server. Each gain is logged with its time,
--    so the leaderboard can show this week and this season as well as all time.
create table if not exists public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount > 0),
  source text,
  created_at timestamptz not null default now()
);
create index if not exists xp_events_time on public.xp_events (created_at desc);
create index if not exists xp_events_user on public.xp_events (user_id, created_at desc);
alter table public.xp_events enable row level security;
drop policy if exists "read own xp" on public.xp_events;
create policy "read own xp" on public.xp_events for select to authenticated using (user_id = auth.uid());

-- add XP earned in the app (at most 2,000 per call and 20,000 a day); returns the new total
create or replace function public.add_xp(p_amount integer, p_source text default 'game')
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_today integer; v_pay integer; v_total integer;
begin
  if v_user is null then return jsonb_build_object('added', 0, 'reason', 'not_signed_in'); end if;
  select coalesce(sum(amount), 0) into v_today from xp_events where user_id = v_user and created_at >= date_trunc('day', now());
  v_pay := least(greatest(coalesce(p_amount, 0), 0), 2000, greatest(0, 20000 - v_today));
  perform set_config('wanda.trusted', '1', true);
  if v_pay > 0 then
    insert into xp_events (user_id, amount, source) values (v_user, v_pay, left(coalesce(p_source, 'game'), 40));
    update profiles set total_xp = coalesce(total_xp, 0) + v_pay, level = least(50, (coalesce(total_xp, 0) + v_pay) / 500 + 1), updated_at = now()
     where id = v_user returning total_xp into v_total;
  else
    select total_xp into v_total from profiles where id = v_user;
  end if;
  return jsonb_build_object('added', v_pay, 'total_xp', coalesce(v_total, 0), 'capped', v_pay < coalesce(p_amount, 0));
end $$;
grant execute on function public.add_xp(integer, text) to authenticated;

-- people can no longer write their own XP or level directly (the leaderboard depends on it)
create or replace function public.guard_profile_xp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then new.total_xp := 0; new.level := 1; return new; end if;
  new.total_xp := old.total_xp; new.level := old.level;
  return new;
end $$;
drop trigger if exists trg_guard_profile_xp on public.profiles;
create trigger trg_guard_profile_xp before insert or update of total_xp, level on public.profiles
  for each row execute function public.guard_profile_xp();

-- 5. Every finished game (Map Quiz, PostCards, Trivia, PinPoint, Wanda World rounds) logs its score here
create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game text not null,
  score integer not null check (score >= 0),
  max_score integer,
  correct integer,
  total integer,
  created_at timestamptz not null default now()
);
create index if not exists game_scores_game on public.game_scores (game, created_at desc);
create index if not exists game_scores_user on public.game_scores (user_id, created_at desc);
alter table public.game_scores enable row level security;
drop policy if exists "anyone reads scores" on public.game_scores;
create policy "anyone reads scores" on public.game_scores for select using (true);

create or replace function public.record_score(p_game text, p_score integer, p_max integer default null, p_correct integer default null, p_total integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then return jsonb_build_object('saved', false, 'reason', 'not_signed_in'); end if;
  if p_game !~ '^[a-z0-9_]{2,30}$' or p_score is null or p_score < 0 or p_score > 1000000 then return jsonb_build_object('saved', false, 'reason', 'bad_input'); end if;
  if exists (select 1 from game_scores where user_id = v_user and game = p_game and created_at > now() - interval '10 seconds') then
    return jsonb_build_object('saved', false, 'reason', 'too_fast');
  end if;
  insert into game_scores (user_id, game, score, max_score, correct, total) values (v_user, p_game, p_score, p_max, p_correct, p_total);
  return jsonb_build_object('saved', true);
end $$;
grant execute on function public.record_score(text, integer, integer, integer, integer) to authenticated;

-- 6. Leaderboard: all time (total XP), this week, or this season (last 90 days); optionally one game
create or replace function public.leaderboard(p_period text default 'all', p_game text default null, p_limit integer default 50)
returns table (id uuid, username text, full_name text, avatar_url text, score bigint, level integer, streak_days integer)
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := case p_period when 'week' then date_trunc('week', now()) when 'season' then now() - interval '90 days' else null end;
        lim integer := least(greatest(coalesce(p_limit, 50), 1), 200);
begin
  if p_game is not null then
    return query select p.id, p.username, p.full_name, p.avatar_url, max(s.score)::bigint, p.level, p.streak_days
      from game_scores s join profiles p on p.id = s.user_id
     where s.game = p_game and (since is null or s.created_at >= since)
     group by p.id order by 5 desc limit lim;
  elsif since is not null then
    return query select p.id, p.username, p.full_name, p.avatar_url, sum(x.amount)::bigint, p.level, p.streak_days
      from xp_events x join profiles p on p.id = x.user_id
     where x.created_at >= since
     group by p.id order by 5 desc limit lim;
  else
    return query select p.id, p.username, p.full_name, p.avatar_url, coalesce(p.total_xp, 0)::bigint, p.level, p.streak_days
      from profiles p where coalesce(p.total_xp, 0) > 0 order by 5 desc limit lim;
  end if;
end $$;
grant execute on function public.leaderboard(text, text, integer) to anon, authenticated;

-- 7. CMS → Activity: what's happening across Wanda (admins only). Each part is skipped if
--    this database doesn't have that table yet.
create or replace function public.admin_activity(p_limit integer default 150)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 150), 1), 500);
  acc jsonb := '[]';
  part jsonb;
  q text;
  parts text[] := array[
    $q$select created_at, 'signup', 'people', coalesce(nullif(full_name, ''), username, 'New user'), 'joined Wanda', null::int, '/profile/' || id from profiles$q$,
    $q$select t.created_at, 'money', 'money', (select coalesce(nullif(full_name, ''), username, 'Someone') from profiles where id = t.user_id),
       case t.kind when 'topup' then 'added money to their wallet' when 'buy_coins' then 'bought Wanda Coins' when 'shop' then 'paid for a shop year'
         when 'verified' then 'paid for verification' when 'ad' then 'booked a billboard' else coalesce(t.description, t.kind) end, t.amount, null from naira_transactions t$q$,
    $q$select coalesce(o.paid_at, o.created_at), 'order', 'money', (select coalesce(nullif(full_name, ''), username, 'Someone') from profiles where id = o.buyer_id),
       'paid ' || coalesce((select name from business_listings where id = o.listing_id), 'a shop') || ' (' || o.status || ')', o.amount, '/business/' || o.listing_id
       from business_orders o where o.status in ('paid', 'fulfilled', 'failed')$q$,
    $q$select created_at, 'shop', 'shops', name, case status when 'approved' then 'shop approved' when 'pending' then 'shop waiting for review' else 'shop ' || status end, null::int, '/business/' || id from business_listings$q$,
    $q$select coalesce(updated_at, created_at), 'brand', 'shops', name, 'brand verification: ' || brand_status, null::int, '/business/' || id from business_listings where brand_status in ('pending', 'approved', 'rejected')$q$,
    $q$select s.created_at, 'update', 'community', (select coalesce(nullif(full_name, ''), username, 'Someone') from profiles where id = s.user_id), 'posted: ' || left(coalesce(nullif(s.body, ''), 'a photo'), 80), null::int, '/updates/' || s.id from seller_posts s$q$,
    $q$select c.created_at, 'comment', 'community', (select coalesce(nullif(full_name, ''), username, 'Someone') from profiles where id = c.user_id), 'commented: ' || left(c.body, 80), null::int, '/updates/' || c.post_id from post_comments c$q$,
    $q$select created_at, 'event', 'events', title, 'event created', null::int, '/pass/' || slug from events$q$,
    $q$select r.created_at, 'rsvp', 'events', coalesce(r.guest_name, (select coalesce(nullif(full_name, ''), username, 'Someone') from profiles where id = r.user_id)),
       r.status || ' for ' || coalesce((select title from events where id = r.event_id), 'an event'), null::int, '/pass/' || (select slug from events where id = r.event_id) from event_rsvps r$q$,
    $q$select g.created_at, 'game', 'games', (select coalesce(nullif(full_name, ''), username, 'Someone') from profiles where id = g.user_id), 'scored ' || g.score || coalesce('/' || g.max_score, '') || ' in ' || g.game, null::int, null from game_scores g$q$,
    $q$select created_at, 'billboard', 'money', coalesce(title, 'Billboard'), 'billboard ' || status, paid_naira, null from cms_world_ads where booked_by is not null$q$
  ];
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  foreach q in array parts loop
    begin
      execute format('select coalesce(jsonb_agg(row_to_json(x)), %L::jsonb) from (select * from (%s) s(at, kind, grp, who, text, amount, link) where at is not null order by at desc limit %s) x', '[]', q, lim) into part;
      acc := acc || part;
    exception when others then null;
    end;
  end loop;
  return (select coalesce(jsonb_agg(e order by (e->>'at')::timestamptz desc), '[]'::jsonb)
            from (select e from jsonb_array_elements(acc) e order by (e->>'at')::timestamptz desc limit lim) z);
end $$;
grant execute on function public.admin_activity(integer) to authenticated;

create or replace function public.admin_summary()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '{}';
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  r := r || jsonb_build_object('users', (select count(*) from profiles), 'users_7d', (select count(*) from profiles where created_at > now() - interval '7 days'));
  begin
    r := r || jsonb_build_object(
      'topups', (select coalesce(sum(amount), 0) from naira_transactions where kind = 'topup'),
      'topups_30d', (select coalesce(sum(amount), 0) from naira_transactions where kind = 'topup' and created_at > now() - interval '30 days'),
      'plans', (select coalesce(-sum(amount), 0) from naira_transactions where kind in ('shop', 'verified', 'ad')),
      'coins_sold', (select coalesce(-sum(amount), 0) from naira_transactions where kind = 'buy_coins'));
  exception when others then null; end;
  begin
    r := r || jsonb_build_object(
      'orders', (select count(*) from business_orders where status in ('paid', 'fulfilled')),
      'order_value', (select coalesce(sum(amount), 0) from business_orders where status in ('paid', 'fulfilled')),
      'commission', (select coalesce(sum(commission), 0) from business_orders where status in ('paid', 'fulfilled')));
  exception when others then null; end;
  begin
    r := r || jsonb_build_object('games_today', (select count(*) from game_scores where created_at >= date_trunc('day', now())),
      'xp_today', (select coalesce(sum(amount), 0) from xp_events where created_at >= date_trunc('day', now())));
  exception when others then null; end;
  begin
    r := r || jsonb_build_object('shops_live', (select count(*) from business_listings l where listing_is_live(l)),
      'shops_pending', (select count(*) from business_listings where status = 'pending'),
      'brands_pending', (select count(*) from business_listings where brand_status = 'pending'));
  exception when others then null; end;
  return r;
end $$;
grant execute on function public.admin_summary() to authenticated;
