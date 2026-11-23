-- ═══════════════════════════════════════════════════════════════
-- Play in the everyday app, 23 November 2026. Safe to re-run.
--  1. The Login Drop: one Lagos question a day on Home. Answering counts today's streak and gives
--     10 XP for a right answer, 5 for trying. Once per Lagos day per person.
--  2. Fast Facts in search: a question about what you searched for. A right answer pays 50 Wanda
--     Coins, once per question per person, at most five a day.
--  3. Top explorers this week: the five people who earned the most XP in the last seven days.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. The Login Drop ──
create table if not exists public.daily_drops (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  question   text,
  correct    boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_drops enable row level security;
drop policy if exists "daily_drops_own" on public.daily_drops;
create policy "daily_drops_own" on public.daily_drops for select to authenticated using (user_id = auth.uid());

create or replace function public.daily_drop(p_question text, p_correct boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_xp integer := case when p_correct then 10 else 5 end;
  v_streak jsonb;
  v_total integer;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;
  insert into daily_drops (user_id, day, question, correct) values (v_user, v_today, left(p_question, 60), coalesce(p_correct, false))
  on conflict (user_id, day) do nothing;
  if not found then return jsonb_build_object('ok', false, 'reason', 'already_today'); end if;
  -- the streak (the same rule as the daily login: one visit a day, a shield covers a missed day)
  begin v_streak := process_daily_login(v_user); exception when others then v_streak := null; end;
  -- XP, written the trusted way so the profile guard lets it through
  perform set_config('wanda.trusted', '1', true);
  insert into xp_events (user_id, amount, source) values (v_user, v_xp, 'daily_drop');
  update profiles set total_xp = coalesce(total_xp, 0) + v_xp, level = least(50, (coalesce(total_xp, 0) + v_xp) / 500 + 1), updated_at = now()
   where id = v_user returning total_xp into v_total;
  return jsonb_build_object('ok', true, 'xp', v_xp, 'total_xp', coalesce(v_total, 0),
    'streak', coalesce((v_streak->>'current_streak')::int, (select current_streak from user_streaks where user_id = v_user), 1));
end $$;
revoke execute on function public.daily_drop(text, boolean) from public, anon;
grant execute on function public.daily_drop(text, boolean) to authenticated;

-- has this person done today's drop? (so the card doesn't show twice on different phones)
create or replace function public.daily_drop_done()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from daily_drops where user_id = auth.uid() and day = (now() at time zone 'Africa/Lagos')::date)
$$;
grant execute on function public.daily_drop_done() to authenticated;

-- ── 2. Fast Facts in search ──
create table if not exists public.fact_answers (
  user_id    uuid not null references auth.users(id) on delete cascade,
  question   text not null,
  correct    boolean not null default false,
  coins      integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, question)
);
alter table public.fact_answers enable row level security;
drop policy if exists "fact_answers_own" on public.fact_answers;
create policy "fact_answers_own" on public.fact_answers for select to authenticated using (user_id = auth.uid());

create or replace function public.fast_fact_answer(p_question text, p_correct boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today integer;
  v_pay integer := 0;
  v_balance integer;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'not_signed_in'); end if;
  if exists (select 1 from fact_answers where user_id = v_user and question = left(p_question, 60)) then
    return jsonb_build_object('ok', false, 'reason', 'already_answered');
  end if;
  select count(*) into v_today from fact_answers where user_id = v_user and coins > 0 and created_at >= now() - interval '1 day';
  if coalesce(p_correct, false) and v_today < 5 then v_pay := 50; end if;
  insert into fact_answers (user_id, question, correct, coins) values (v_user, left(p_question, 60), coalesce(p_correct, false), v_pay);
  if v_pay > 0 then
    insert into coin_transactions (user_id, amount, type, source, description) values (v_user, v_pay, 'earned', 'fast_fact', 'Fast Fact in search');
    insert into wallets (user_id, coins, xp, lifetime_coins, updated_at) values (v_user, v_pay, 0, v_pay, now())
    on conflict (user_id) do update set coins = wallets.coins + v_pay, lifetime_coins = wallets.lifetime_coins + v_pay, updated_at = now()
    returning coins into v_balance;
  end if;
  return jsonb_build_object('ok', true, 'coins', v_pay, 'new_balance', v_balance, 'daily_limit', v_today >= 5);
end $$;
revoke execute on function public.fast_fact_answer(text, boolean) from public, anon;
grant execute on function public.fast_fact_answer(text, boolean) to authenticated;

-- ── 3. Top explorers this week ──
create or replace function public.weekly_explorers(p_limit integer default 5)
returns table (user_id uuid, name text, username text, avatar_url text, xp bigint)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.full_name, ''), p.username), p.username, p.avatar_url, sum(e.amount)::bigint
    from xp_events e join profiles p on p.id = e.user_id
   where e.created_at >= now() - interval '7 days'
   group by p.id, p.full_name, p.username, p.avatar_url
   order by sum(e.amount) desc
   limit least(greatest(coalesce(p_limit, 5), 1), 20)
$$;
grant execute on function public.weekly_explorers(integer) to anon, authenticated;

notify pgrst, 'reload schema';
