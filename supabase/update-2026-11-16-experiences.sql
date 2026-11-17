-- ═══════════════════════════════════════════════════════════════
-- Experiences, 16 November 2026. Safe to re-run. Run after the earlier updates.
-- Bookable things to do: boat cruises, beach days, tours, classes, food tours.
--  * An experience is the page people see (photos, what's included, the price per person).
--  * Each date it runs is an ordinary ticketed event linked to it (events.experience_id), kept off
--    the Events lists (visibility 'private': its link works, it isn't listed). So booking a date is
--    buying a ticket: the same payment, pass, check-in and guest list as every other event.
--  * A new experience waits for the Wanda team ('pending') before it shows to the public.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

create table if not exists public.experiences (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  operator_id   uuid not null references auth.users(id) on delete cascade,
  title         text not null check (char_length(title) between 4 and 80),
  summary       text check (char_length(summary) <= 140),
  description   text check (char_length(description) <= 4000),
  category      text not null default 'tour' check (category in ('boat', 'beach', 'tour', 'food', 'class', 'nightlife', 'wellness', 'adventure', 'culture', 'other')),
  photos        jsonb not null default '[]'::jsonb,
  duration_min  integer check (duration_min between 15 and 2880),
  area          text check (char_length(area) <= 60),
  meeting_point text check (char_length(meeting_point) <= 200),
  lat           double precision,
  lng           double precision,
  includes      jsonb not null default '[]'::jsonb,
  bring         jsonb not null default '[]'::jsonb,
  price         integer not null check (price between 500 and 5000000),
  group_size    integer not null default 10 check (group_size between 1 and 500),
  status        text not null default 'pending' check (status in ('pending', 'published', 'paused', 'rejected')),
  review_note   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists experiences_status on public.experiences (status, created_at desc);
create index if not exists experiences_operator on public.experiences (operator_id);

alter table public.experiences enable row level security;
drop policy if exists "experiences_read" on public.experiences;
create policy "experiences_read" on public.experiences for select
  using (status = 'published' or operator_id = auth.uid() or public.analytics_is_admin());
drop policy if exists "experiences_insert_own" on public.experiences;
create policy "experiences_insert_own" on public.experiences for insert to authenticated
  with check (operator_id = auth.uid());
drop policy if exists "experiences_update_own" on public.experiences;
create policy "experiences_update_own" on public.experiences for update to authenticated
  using (operator_id = auth.uid() or public.analytics_is_admin())
  with check (operator_id = auth.uid() or public.analytics_is_admin());
drop policy if exists "experiences_delete_own" on public.experiences;
create policy "experiences_delete_own" on public.experiences for delete to authenticated
  using (operator_id = auth.uid() or public.analytics_is_admin());

-- Only the Wanda team approves. The operator can pause and resume one that's been approved; they
-- can't publish their own or change who owns it. A declined one can be fixed and sent again.
create or replace function public.guard_experience() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon') or public.analytics_is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.review_note := null;
    return new;
  end if;
  new.operator_id := old.operator_id;
  new.review_note := old.review_note;
  if new.status is distinct from old.status
     and not (old.status in ('published', 'paused') and new.status in ('published', 'paused'))
     and not (old.status = 'rejected' and new.status = 'pending') then -- fixed and sent again
    new.status := old.status;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_experience on public.experiences;
create trigger trg_guard_experience before insert or update on public.experiences
  for each row execute function public.guard_experience();

-- ── dates: events linked to an experience ──
alter table public.events add column if not exists experience_id uuid references public.experiences(id) on delete set null;
create index if not exists events_experience on public.events (experience_id, start_date) where experience_id is not null;

-- a date can only be added to your own experience (and stays with it)
create or replace function public.guard_event_experience() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.experience_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.experience_id is not distinct from old.experience_id then return new; end if;
  if not exists (select 1 from experiences x where x.id = new.experience_id and x.operator_id = new.organizer_id) then
    raise exception 'This experience belongs to someone else' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_event_experience on public.events;
create trigger trg_guard_event_experience before insert or update of experience_id on public.events
  for each row execute function public.guard_event_experience();

-- The dates people can book, with the places left on each (for the experience page).
create or replace function public.experience_sessions(p_experience uuid)
returns table (id uuid, slug text, start_date timestamptz, start_time text, price numeric, max_capacity integer, places_left integer)
language sql stable security definer set search_path = public as $$
  select e.id, e.slug, e.start_date, e.start_time::text, e.price::numeric, e.max_capacity,
         case when e.max_capacity is null then null else greatest(0, e.max_capacity - event_places_taken(e.id))::integer end
    from events e
    join experiences x on x.id = e.experience_id
   where e.experience_id = p_experience
     and e.status = 'published' and e.kind = 'event'
     and e.start_date > now() - interval '2 hours'
     and (x.status = 'published' or x.operator_id = auth.uid() or public.analytics_is_admin())
   order by e.start_date
   limit 120
$$;
grant execute on function public.experience_sessions(uuid) to anon, authenticated;

-- The list page: published experiences with their next date and how many dates are open.
create or replace function public.experiences_list(p_category text default null, p_limit integer default 60)
returns table (id uuid, slug text, title text, summary text, category text, photos jsonb, duration_min integer, area text, price integer, next_date timestamptz, open_dates integer)
language sql stable security definer set search_path = public as $$
  select x.id, x.slug, x.title, x.summary, x.category, x.photos, x.duration_min, x.area, x.price,
         s.next_date, coalesce(s.open_dates, 0)::integer
    from experiences x
    left join lateral (
      select min(e.start_date) next_date, count(*) open_dates
        from events e
       where e.experience_id = x.id and e.status = 'published' and e.start_date > now()
         and (e.max_capacity is null or e.max_capacity > event_places_taken(e.id))
    ) s on true
   where x.status = 'published' and (p_category is null or x.category = p_category)
   order by (s.next_date is null), s.next_date, x.created_at desc
   limit least(greatest(coalesce(p_limit, 60), 1), 200)
$$;
grant execute on function public.experiences_list(text, integer) to anon, authenticated;

-- The Wanda team hears about a new experience to review; the operator hears the decision.
create or replace function public.notify_experience() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or (new.status = 'pending' and old.status = 'rejected') then
    insert into notifications (user_id, type, title, body, icon, link)
    select p.id, 'listing', left('Experience to review · ' || new.title, 120), 'Open the CMS to approve or decline it.', '', '/admin'
      from profiles p where lower(coalesce(p.role, '')) in ('admin', 'super_admin', 'moderator');
  elsif new.status is distinct from old.status and ((new.status = 'published' and old.status in ('pending', 'rejected')) or new.status = 'rejected') then
    insert into notifications (user_id, type, title, body, icon, link)
    values (new.operator_id, 'listing',
      case when new.status = 'published' then left('Your experience is live · ' || new.title, 120) else left('Your experience needs changes · ' || new.title, 120) end,
      case when new.status = 'published' then 'People can book it now. Share the link to get your first guests.' else coalesce(nullif(new.review_note, ''), 'Open it to see what to change, then send it again.') end,
      '', '/experiences/' || new.slug);
  end if;
  return new;
exception when others then return new; -- a notification problem never blocks the save
end $$;
drop trigger if exists trg_notify_experience on public.experiences;
create trigger trg_notify_experience after insert or update of status on public.experiences
  for each row execute function public.notify_experience();

notify pgrst, 'reload schema';
