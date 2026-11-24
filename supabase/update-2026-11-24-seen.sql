-- ═══════════════════════════════════════════════════════════════
-- Never the same question twice, 24 November 2026. Safe to re-run.
-- Every question a signed-in player is shown is remembered against their account, so a new
-- phone or a cleared browser never brings old questions back. Trivia, the daily question and
-- Fast Facts all pick unseen questions first.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.question_seen (
  user_id  uuid not null references auth.users(id) on delete cascade,
  qid      text not null,
  seen_at  timestamptz not null default now(),
  primary key (user_id, qid)
);
alter table public.question_seen enable row level security;
drop policy if exists "question_seen_own" on public.question_seen;
create policy "question_seen_own" on public.question_seen for select to authenticated using (user_id = auth.uid());

-- remember questions as seen (up to 50 per call; ids are short strings)
create or replace function public.mark_questions_seen(p_ids text[])
returns integer language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_n integer;
begin
  if v_user is null or p_ids is null then return 0; end if;
  insert into question_seen (user_id, qid)
  select v_user, left(x, 120) from unnest(p_ids[1:50]) as x where coalesce(x, '') <> ''
  on conflict (user_id, qid) do update set seen_at = now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.mark_questions_seen(text[]) from public, anon;
grant execute on function public.mark_questions_seen(text[]) to authenticated;

-- every question this player has seen, oldest first
create or replace function public.my_seen_questions()
returns table (qid text, seen_at timestamptz) language sql stable security definer set search_path = public as $$
  select qid, seen_at from question_seen where user_id = auth.uid() order by seen_at
$$;
revoke execute on function public.my_seen_questions() from public, anon;
grant execute on function public.my_seen_questions() to authenticated;

-- for the admin: how close the keenest players are to running out (questions seen per player)
create or replace function public.question_seen_top(p_limit integer default 20)
returns table (user_id uuid, seen bigint) language sql stable security definer set search_path = public as $$
  select user_id, count(*) from question_seen where analytics_is_admin()
   group by user_id order by count(*) desc limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;
revoke execute on function public.question_seen_top(integer) from public, anon;
grant execute on function public.question_seen_top(integer) to authenticated;

notify pgrst, 'reload schema';
