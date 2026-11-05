-- Polls on Updates, like X: 2 to 4 choices (25 characters each), open for 5 minutes to 7 days.
-- One vote per person, no changing it. Results show after you vote, when the poll ends, or to its author.
-- Run once in the Supabase SQL editor. Safe to run again.

create table if not exists public.post_polls (
  post_id uuid primary key references public.seller_posts(id) on delete cascade,
  options text[] not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint post_polls_options check (array_length(options, 1) between 2 and 4)
);
alter table public.post_polls enable row level security;
drop policy if exists "polls are public" on public.post_polls;
create policy "polls are public" on public.post_polls for select to anon, authenticated using (true);
drop policy if exists "authors add a poll to their update" on public.post_polls;
create policy "authors add a poll to their update" on public.post_polls for insert to authenticated with check (
  exists (select 1 from public.seller_posts p where p.id = post_polls.post_id and p.user_id = auth.uid())
  and post_polls.ends_at >= now() + interval '4 minutes'
  and post_polls.ends_at <= now() + interval '7 days 5 minutes'
  and not exists (select 1 from unnest(post_polls.options) o where length(trim(o)) = 0 or length(o) > 25)
);

create table if not exists public.post_poll_votes (
  post_id uuid not null references public.post_polls(post_id) on delete cascade,
  user_id uuid not null default auth.uid(),
  choice smallint not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.post_poll_votes enable row level security;
drop policy if exists "see your own vote" on public.post_poll_votes;
create policy "see your own vote" on public.post_poll_votes for select to authenticated using (post_poll_votes.user_id = auth.uid());
drop policy if exists "vote once while open" on public.post_poll_votes;
create policy "vote once while open" on public.post_poll_votes for insert to authenticated with check (
  post_poll_votes.user_id = auth.uid()
  and exists (select 1 from public.post_polls q where q.post_id = post_poll_votes.post_id and q.ends_at > now()
              and post_poll_votes.choice >= 0 and post_poll_votes.choice < array_length(q.options, 1))
);

-- counts for each choice, the total, and your own choice (null if you haven't voted)
create or replace function public.poll_results(p_posts uuid[])
returns table (post_id uuid, counts int[], total int, mine smallint)
language sql stable security definer set search_path = public as $$
  select q.post_id,
         array(select count(v.user_id)::int from generate_series(0, array_length(q.options, 1) - 1) as g(i)
               left join post_poll_votes v on v.post_id = q.post_id and v.choice = g.i
               group by g.i order by g.i),
         (select count(*)::int from post_poll_votes v where v.post_id = q.post_id),
         (select v.choice from post_poll_votes v where v.post_id = q.post_id and v.user_id = auth.uid())
  from post_polls q
  where q.post_id = any(p_posts)
$$;
grant execute on function public.poll_results(uuid[]) to anon, authenticated;
