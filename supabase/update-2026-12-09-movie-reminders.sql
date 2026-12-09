-- 9 December 2026. Safe to re-run. "Remind me" on films that aren't out yet: on release day (Lagos time) the
-- daily job (api/cron.js) calls movie_release_reminders(), which drops a notification for each person who asked.
-- The notification row sends the phone alert by itself, like every other Wanda notification.

create table if not exists public.movie_reminders (
  user_id uuid not null references auth.users (id) on delete cascade,
  movie_slug text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (user_id, movie_slug)
);
alter table public.movie_reminders enable row level security;

drop policy if exists "movie_reminders own read" on public.movie_reminders;
create policy "movie_reminders own read" on public.movie_reminders for select to authenticated using (user_id = auth.uid());
drop policy if exists "movie_reminders own add" on public.movie_reminders;
create policy "movie_reminders own add" on public.movie_reminders for insert to authenticated with check (user_id = auth.uid() and sent_at is null);
drop policy if exists "movie_reminders own remove" on public.movie_reminders;
create policy "movie_reminders own remove" on public.movie_reminders for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.movie_reminders to authenticated;

-- Release day: one notification per reminder, once. A film that came out in the last three days still sends
-- (in case a day's job was missed); older reminders are closed quietly rather than arriving late.
create or replace function public.movie_release_reminders()
returns integer
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Africa/Lagos')::date;
  n integer := 0;
  r record;
begin
  for r in
    select mr.user_id, m.slug, m.title, m.release_type, m.platform, m.release_date
      from movie_reminders mr
      join movies m on m.slug = mr.movie_slug and m.status = 'published'
     where mr.sent_at is null and m.release_date is not null and m.release_date <= d and m.release_date >= d - 3
  loop
    insert into notifications (user_id, type, title, body, link)
    values (r.user_id, 'reminder',
            case when r.release_date = d then r.title || ' is out today' else r.title || ' is out now' end,
            case when r.release_type = 'streaming' then 'Streaming now on ' || coalesce(r.platform, 'streaming') || '.'
                 else 'In cinemas now. See where it’s showing.' end,
            '/movies/' || r.slug);
    update movie_reminders set sent_at = now() where user_id = r.user_id and movie_slug = r.slug;
    n := n + 1;
  end loop;
  update movie_reminders mr set sent_at = now()
    from movies m
   where m.slug = mr.movie_slug and mr.sent_at is null and m.release_date < d - 3;
  return n;
end $$;

revoke execute on function public.movie_release_reminders() from public, anon, authenticated;

select count(*) as reminders from public.movie_reminders;
