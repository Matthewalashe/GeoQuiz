-- ═══════════════════════════════════════════════════════════════
-- First-party usage analytics (no third party, no IP addresses stored).
-- Written by /api/track with the service role; read by admins through the RPCs below.
-- Run once in the Supabase SQL editor. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.analytics_events (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  device_id   text not null,                 -- random id kept in the browser, not a fingerprint
  session_id  text not null,
  user_id     uuid references auth.users(id) on delete set null,
  event       text not null,                 -- page_view | page_time | feature | install_prompt | install | launch | error
  path        text,
  feature     text,                          -- e.g. world.flying_car, explore.search
  vertical    text,                          -- explore | events | games | world | artisans | business | messages | deals | account | other
  duration_ms integer,
  standalone  boolean,                       -- running as the installed PWA
  platform    text,                          -- android | ios | windows | mac | linux | other
  country     text,
  region      text,
  city        text,
  app_version text,
  props       jsonb
);
create index if not exists analytics_events_at on public.analytics_events (at desc);
create index if not exists analytics_events_device on public.analytics_events (device_id, at desc);
create index if not exists analytics_events_event_at on public.analytics_events (event, at desc);
alter table public.analytics_events enable row level security; -- no policies: only the service role and the RPCs touch it

create table if not exists public.analytics_devices (
  device_id     text primary key,
  user_id       uuid references auth.users(id) on delete set null,
  first_seen    timestamptz not null default now(),
  last_seen     timestamptz not null default now(),
  sessions      integer not null default 0,
  page_views    integer not null default 0,
  active_ms     bigint not null default 0,
  installed     boolean not null default false,
  installed_at  timestamptz,
  platform      text,
  country       text,
  region        text,
  city          text,
  last_path     text
);
create index if not exists analytics_devices_last_seen on public.analytics_devices (last_seen desc);
alter table public.analytics_devices enable row level security;

-- Ingest a batch (called by /api/track with the service role). Keeps the device rollup current.
create or replace function public.analytics_ingest(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  n integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into analytics_events (at, device_id, session_id, user_id, event, path, feature, vertical, duration_ms, standalone, platform, country, region, city, app_version, props)
    values (
      coalesce((r->>'at')::timestamptz, now()), r->>'device_id', r->>'session_id', nullif(r->>'user_id', '')::uuid, r->>'event',
      left(r->>'path', 200), left(r->>'feature', 80), left(r->>'vertical', 30), (r->>'duration_ms')::integer, (r->>'standalone')::boolean,
      left(r->>'platform', 20), left(r->>'country', 4), left(r->>'region', 60), left(r->>'city', 80), left(r->>'app_version', 20),
      case when r ? 'props' then r->'props' else null end
    );
    insert into analytics_devices as d (device_id, user_id, first_seen, last_seen, sessions, page_views, active_ms, installed, installed_at, platform, country, region, city, last_path)
    values (
      r->>'device_id', nullif(r->>'user_id', '')::uuid, now(), now(),
      case when r->>'event' = 'session_start' then 1 else 0 end,
      case when r->>'event' = 'page_view' then 1 else 0 end,
      case when r->>'event' = 'page_time' then greatest(0, least(coalesce((r->>'duration_ms')::bigint, 0), 3600000)) else 0 end,
      r->>'event' in ('install', 'launch') or coalesce((r->>'standalone')::boolean, false),
      case when r->>'event' in ('install', 'launch') or coalesce((r->>'standalone')::boolean, false) then now() end,
      r->>'platform', r->>'country', r->>'region', r->>'city', left(r->>'path', 200)
    )
    on conflict (device_id) do update set
      user_id      = coalesce(excluded.user_id, d.user_id),
      last_seen    = now(),
      sessions     = d.sessions + excluded.sessions,
      page_views   = d.page_views + excluded.page_views,
      active_ms    = d.active_ms + excluded.active_ms,
      installed    = d.installed or excluded.installed,
      installed_at = coalesce(d.installed_at, excluded.installed_at),
      platform     = coalesce(excluded.platform, d.platform),
      country      = coalesce(excluded.country, d.country),
      region       = coalesce(excluded.region, d.region),
      city         = coalesce(excluded.city, d.city),
      last_path    = coalesce(excluded.last_path, d.last_path);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.analytics_ingest(jsonb) from public, anon, authenticated;

create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- Dashboard numbers for the last p_days days.
create or replace function public.analytics_summary(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
  result jsonb;
begin
  if not analytics_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'totals', (select jsonb_build_object(
        'devices',        (select count(*) from analytics_devices where last_seen >= since),
        'new_devices',    (select count(*) from analytics_devices where first_seen >= since),
        'installs',       (select count(*) from analytics_devices where installed_at >= since),
        'installed_all',  (select count(*) from analytics_devices where installed),
        'signed_in',      (select count(distinct user_id) from analytics_events where at >= since and user_id is not null),
        'sessions',       (select count(*) from analytics_events where at >= since and event = 'session_start'),
        'page_views',     (select count(*) from analytics_events where at >= since and event = 'page_view'),
        'active_minutes', (select coalesce(sum(duration_ms), 0) / 60000 from analytics_events where at >= since and event = 'page_time'),
        'dau',            (select count(distinct device_id) from analytics_events where at >= now() - interval '1 day'),
        'wau',            (select count(distinct device_id) from analytics_events where at >= now() - interval '7 days'),
        'mau',            (select count(distinct device_id) from analytics_events where at >= now() - interval '30 days'),
        'errors',         (select count(*) from analytics_events where at >= since and event = 'error'))),
    'daily', (select coalesce(jsonb_agg(x order by x->>'day'), '[]') from (
        select jsonb_build_object('day', to_char(date_trunc('day', at), 'YYYY-MM-DD'),
          'devices', count(distinct device_id),
          'views', count(*) filter (where event = 'page_view'),
          'minutes', coalesce(sum(duration_ms) filter (where event = 'page_time'), 0) / 60000,
          'installs', count(*) filter (where event = 'install')) x
        from analytics_events where at >= since group by date_trunc('day', at)) d),
    'verticals', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('name', coalesce(vertical, 'other'), 'views', count(*) filter (where event = 'page_view'),
          'minutes', coalesce(sum(duration_ms) filter (where event = 'page_time'), 0) / 60000, 'devices', count(distinct device_id)) x
        from analytics_events where at >= since group by vertical order by count(*) desc) v),
    'features', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('name', feature, 'uses', count(*), 'devices', count(distinct device_id)) x
        from analytics_events where at >= since and event = 'feature' and feature is not null
        group by feature order by count(*) desc limit 30) f),
    'pages', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('path', path, 'views', count(*), 'devices', count(distinct device_id)) x
        from analytics_events where at >= since and event = 'page_view' group by path order by count(*) desc limit 20) p),
    'regions', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('country', coalesce(country, '?'), 'region', coalesce(region, '?'), 'city', coalesce(city, '?'), 'devices', count(distinct device_id)) x
        from analytics_events where at >= since group by country, region, city order by count(distinct device_id) desc limit 25) r),
    'platforms', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('name', coalesce(platform, 'other'), 'devices', count(*), 'installed', count(*) filter (where installed)) x
        from analytics_devices where last_seen >= since group by platform order by count(*) desc) pl),
    'hours', (select coalesce(jsonb_agg(x order by (x->>'hour')::int), '[]') from (
        select jsonb_build_object('hour', extract(hour from at at time zone 'Africa/Lagos')::int, 'views', count(*)) x
        from analytics_events where at >= since and event = 'page_view' group by 1) h)
  ) into result;
  return result;
end;
$$;

-- Recent activity log and per-device list for the dashboard.
create or replace function public.analytics_recent(p_limit integer default 100, p_device text default null)
returns setof analytics_events language plpgsql stable security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select * from analytics_events
    where p_device is null or device_id = p_device
    order by at desc limit greatest(1, least(p_limit, 500));
end;
$$;

create or replace function public.analytics_devices_list(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (
    select d.*, p.username, p.full_name from analytics_devices d left join profiles p on p.id = d.user_id
    order by d.last_seen desc limit greatest(1, least(p_limit, 500))) x);
end;
$$;

grant execute on function public.analytics_summary(integer) to authenticated;
grant execute on function public.analytics_recent(integer, text) to authenticated;
grant execute on function public.analytics_devices_list(integer) to authenticated;

-- Keep raw events for 13 months (run occasionally, or schedule with pg_cron):
-- delete from public.analytics_events where at < now() - interval '13 months';
