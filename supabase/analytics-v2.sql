-- ═══════════════════════════════════════════════════════════════
-- Usage analytics, version 2 (15 October 2026). Run after analytics.sql. Safe to re-run.
-- Events were being recorded, but the CMS couldn't read them. The dashboard numbers now come
-- from "core" functions that only the server (service role) and Wanda staff can call, and the
-- CMS reads them through /api/admin-analytics, which checks the caller's role itself.
-- ═══════════════════════════════════════════════════════════════

-- Staff who may see usage: admins, moderators and editors
create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

create index if not exists analytics_events_at_device on public.analytics_events (at desc, device_id);

create or replace function public.analytics_summary(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return jsonb_build_object(
    'totals', jsonb_build_object(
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
      'errors',         (select count(*) from analytics_events where at >= since and event = 'error')),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'devices', d.devices, 'views', d.views, 'minutes', d.minutes, 'installs', d.installs) order by d.day)
      from (select to_char(date_trunc('day', at), 'YYYY-MM-DD') as day, count(distinct device_id) as devices,
                   count(*) filter (where event = 'page_view') as views,
                   coalesce(sum(duration_ms) filter (where event = 'page_time'), 0) / 60000 as minutes,
                   count(*) filter (where event = 'install') as installs
              from analytics_events where at >= since group by 1) d), '[]'::jsonb),
    'verticals', coalesce((
      select jsonb_agg(jsonb_build_object('name', v.name, 'views', v.views, 'minutes', v.minutes, 'devices', v.devices) order by v.views desc)
      from (select coalesce(vertical, 'other') as name, count(*) filter (where event = 'page_view') as views,
                   coalesce(sum(duration_ms) filter (where event = 'page_time'), 0) / 60000 as minutes, count(distinct device_id) as devices
              from analytics_events where at >= since group by 1) v), '[]'::jsonb),
    'features', coalesce((
      select jsonb_agg(jsonb_build_object('name', f.name, 'uses', f.uses, 'devices', f.devices) order by f.uses desc)
      from (select feature as name, count(*) as uses, count(distinct device_id) as devices
              from analytics_events where at >= since and event = 'feature' and feature is not null
             group by feature order by count(*) desc limit 30) f), '[]'::jsonb),
    'pages', coalesce((
      select jsonb_agg(jsonb_build_object('path', p.path, 'views', p.views, 'devices', p.devices) order by p.views desc)
      from (select path, count(*) as views, count(distinct device_id) as devices
              from analytics_events where at >= since and event = 'page_view' group by path order by count(*) desc limit 20) p), '[]'::jsonb),
    'regions', coalesce((
      select jsonb_agg(jsonb_build_object('country', r.country, 'region', r.region, 'city', r.city, 'devices', r.devices) order by r.devices desc)
      from (select coalesce(country, '?') as country, coalesce(region, '?') as region, coalesce(city, '?') as city, count(distinct device_id) as devices
              from analytics_events where at >= since group by 1, 2, 3 order by count(distinct device_id) desc limit 25) r), '[]'::jsonb),
    'platforms', coalesce((
      select jsonb_agg(jsonb_build_object('name', pl.name, 'devices', pl.devices, 'installed', pl.installed) order by pl.devices desc)
      from (select coalesce(platform, 'other') as name, count(*) as devices, count(*) filter (where installed) as installed
              from analytics_devices where last_seen >= since group by 1) pl), '[]'::jsonb),
    'hours', coalesce((
      select jsonb_agg(jsonb_build_object('hour', h.hour, 'views', h.views) order by h.hour)
      from (select extract(hour from at at time zone 'Africa/Lagos')::int as hour, count(*) as views
              from analytics_events where at >= since and event = 'page_view' group by 1) h), '[]'::jsonb)
  );
end;
$$;

create or replace function public.analytics_recent(p_limit integer default 100, p_device text default null)
returns setof analytics_events language plpgsql stable security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return query select * from analytics_events
    where p_device is null or device_id = p_device
    order by at desc limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$$;

create or replace function public.analytics_devices_list(p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select d.*, p.username, p.full_name from analytics_devices d left join profiles p on p.id = d.user_id
    order by d.last_seen desc limit greatest(1, least(coalesce(p_limit, 100), 500))) x), '[]'::jsonb);
end;
$$;

grant execute on function public.analytics_summary(integer) to authenticated, service_role;
grant execute on function public.analytics_recent(integer, text) to authenticated, service_role;
grant execute on function public.analytics_devices_list(integer) to authenticated, service_role;
