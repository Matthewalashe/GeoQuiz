-- ═══════════════════════════════════════════════════════════════
-- 24 November 2026. Safe to re-run. The event inbox.
-- Every Monday a research agent finds upcoming events across Nigeria (concerts, culture, tech, comedy,
-- food, sport, festivals), checks each on the organiser's page or a recent news report, and sends them
-- here. Nothing goes live by itself: the Wanda team approves or dismisses each in CMS > Event inbox.
-- Submitting can only add pending suggestions (capped at 80 a day, each with a source link), so the
-- public key the agent uses can't publish anything.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.event_suggestions (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  category      text,
  venue_name    text,
  venue_address text,
  city          text,
  start_date    date not null,
  end_date      date,
  start_time    text,
  is_free       boolean not null default false,
  price         numeric,
  description   text not null,
  source_url    text not null,
  source_name   text,
  organizer_name text,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  event_id      uuid,
  created_at    timestamptz not null default now(),
  decided_at    timestamptz
);
alter table public.event_suggestions add column if not exists organizer_name text; -- added 25 Nov: approved events show their organiser
create index if not exists event_suggestions_pending on public.event_suggestions (start_date) where status = 'pending';
alter table public.event_suggestions enable row level security; -- no policies: only the functions below

-- the agent sends a batch; only new, future, sourced events are kept, and only as pending
create or replace function public.suggest_events(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room integer; v_added integer;
begin
  select greatest(0, 80 - count(*)) into v_room from event_suggestions where created_at > now() - interval '1 day';
  if v_room = 0 or jsonb_typeof(p_rows) <> 'array' then return jsonb_build_object('added', 0, 'reason', 'full'); end if;
  insert into event_suggestions (slug, title, category, venue_name, venue_address, city, start_date, end_date, start_time, is_free, price, description, source_url, source_name, organizer_name)
  select r->>'slug', left(r->>'title', 120), left(r->>'category', 40), left(r->>'venue_name', 160), left(r->>'venue_address', 200), left(r->>'city', 60),
         (r->>'start_date')::date, nullif(r->>'end_date', '')::date, left(nullif(r->>'start_time', ''), 5),
         coalesce((r->>'is_free')::boolean, false), nullif(r->>'price', '')::numeric, left(r->>'description', 2000), left(r->>'source_url', 400), left(r->>'source_name', 80), nullif(left(trim(coalesce(r->>'organizer_name', '')), 80), '')
    from jsonb_array_elements(p_rows) r
   where coalesce(r->>'slug', '') ~ '^[a-z0-9][a-z0-9-]{3,80}$'
     and length(coalesce(r->>'title', '')) between 3 and 120
     and length(coalesce(r->>'description', '')) between 20 and 2000
     and coalesce(r->>'source_url', '') ~ '^https://'
     and (r->>'start_date') ~ '^\d{4}-\d{2}-\d{2}$'
     and (r->>'start_date')::date between current_date and current_date + 200
     and not exists (select 1 from events e where e.slug = r->>'slug')
   limit v_room
  on conflict (slug) do nothing;
  get diagnostics v_added = row_count;
  if v_added > 0 then
    insert into notifications (user_id, type, title, body, link)
    select id, 'info', 'New events to review', v_added || ' upcoming ' || case when v_added = 1 then 'event is' else 'events are' end || ' waiting in the Event inbox.', '/admin'
      from profiles where role = 'admin';
  end if;
  return jsonb_build_object('added', v_added);
end $$;
grant execute on function public.suggest_events(jsonb) to anon, authenticated;

-- what is already listed or suggested, so the agent doesn't send the same event twice
create or replace function public.known_event_slugs()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(s), '[]'::jsonb) from (
    select slug as s from events where start_date >= current_date - 7
    union select slug from event_suggestions where created_at > now() - interval '120 days'
    union select lower(title) from events where start_date >= current_date - 7 and visibility = 'public'
  ) x
$$;
grant execute on function public.known_event_slugs() to anon, authenticated;

create or replace function public.list_event_suggestions()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(s) order by s.status <> 'pending', s.start_date) from event_suggestions s
    where s.status = 'pending' or s.decided_at > now() - interval '14 days'), '[]'::jsonb);
end $$;
grant execute on function public.list_event_suggestions() to authenticated;

-- approve: it becomes a public event under its own organiser (the card draws a poster until a picture is added)
create or replace function public.review_event_suggestion(p_id uuid, p_approve boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s event_suggestions; v_event uuid;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from event_suggestions where id = p_id for update;
  if s.id is null or s.status <> 'pending' then return jsonb_build_object('success', false); end if;
  if p_approve then
    insert into event_categories (name) select s.category where s.category is not null on conflict (name) do nothing;
    insert into events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time,
                        is_free, price, currency, visibility, status, kind, organizer_name, curated, source_url)
    values (auth.uid(), s.title, s.slug, s.description, s.category, 'physical', s.venue_name, coalesce(s.venue_address, s.city), s.start_date, s.end_date, s.start_time,
            s.is_free, s.price, 'NGN', 'public', 'published', 'event', s.organizer_name, true, s.source_url)
    returning id into v_event;
  end if;
  update event_suggestions set status = case when p_approve then 'approved' else 'dismissed' end, event_id = v_event, decided_at = now() where id = s.id;
  return jsonb_build_object('success', true, 'event_id', v_event);
end $$;
grant execute on function public.review_event_suggestion(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
