-- ═══════════════════════════════════════════════════════════════
-- Streaks, 8 November 2026. Safe to re-run.
--  1. The day streak never counted: the live database had no process_daily_login function (the app
--     calls it on the Games page and quietly carried on when it was missing), so every streak sat
--     at 0. This adds it: one visit a day keeps the streak, a missed day starts again at 1 (a streak
--     shield saves one missed day). Days are Lagos days. The daily login coins are paid as before,
--     and a coin problem never stops the streak from counting.
--  2. Streaks could be read by anyone with the public key. Now only your own.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.process_daily_login(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_row user_streaks%rowtype;
  v_streak integer;
  v_longest integer;
  v_shield boolean;
  v_coins jsonb;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then raise exception 'not allowed' using errcode = '42501'; end if;

  if not exists (select 1 from user_streaks where user_id = p_user_id) then
    insert into user_streaks (user_id, current_streak, longest_streak, has_streak_shield) values (p_user_id, 0, 0, false);
  end if;
  select * into v_row from user_streaks where user_id = p_user_id for update;

  if v_row.last_played_date = v_today then
    return jsonb_build_object('already_logged_in', true, 'current_streak', v_row.current_streak, 'longest_streak', v_row.longest_streak);
  end if;

  v_shield := coalesce(v_row.has_streak_shield, false);
  if v_row.last_played_date = v_today - 1 then
    v_streak := coalesce(v_row.current_streak, 0) + 1;
  elsif v_row.last_played_date = v_today - 2 and v_shield then
    v_streak := coalesce(v_row.current_streak, 0) + 1; -- the shield covers the one missed day
    v_shield := false;
  else
    v_streak := 1;
  end if;
  v_longest := greatest(coalesce(v_row.longest_streak, 0), v_streak);

  update user_streaks
     set current_streak = v_streak, longest_streak = v_longest, last_played_date = v_today,
         has_streak_shield = v_shield, updated_at = now()
   where user_id = p_user_id;

  -- the profile's streak (shown on profiles and the leaderboard) follows
  begin
    update profiles set streak_days = v_streak where id = p_user_id;
  exception when others then null;
  end;

  -- daily login coins, and the 7, 30 and 100-day bonuses (never blocks the streak)
  begin
    v_coins := award_coins(p_user_id, 'daily_login', null, null, 'Daily login reward');
    if v_streak in (7, 30, 100) then
      perform award_coins(p_user_id, 'streak_' || v_streak, null, null, v_streak || '-day streak bonus');
    end if;
  exception when others then v_coins := jsonb_build_object('awarded', false, 'reason', 'coins_unavailable');
  end;

  return jsonb_build_object('already_logged_in', false, 'current_streak', v_streak, 'longest_streak', v_longest, 'daily_coins', v_coins);
end;
$$;
revoke execute on function public.process_daily_login(uuid) from public, anon;
grant execute on function public.process_daily_login(uuid) to authenticated;

-- ── 2. Only your own streak ──
alter table public.user_streaks enable row level security;
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'user_streaks' loop
    execute format('drop policy %I on public.user_streaks', p.policyname);
  end loop;
end $$;
create policy "user_streaks_read_own" on public.user_streaks for select to authenticated using (user_id = auth.uid());

notify pgrst, 'reload schema';
