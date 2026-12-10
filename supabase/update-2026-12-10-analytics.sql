-- 10 December 2026. Safe to re-run. CMS analytics, part 1:
--  1. "engaged": the app now records the first tap, key or scroll in a visit (and how soon), and how the first
--     page loaded (load time, connection, screen). Robots (search crawlers, previews, automated browsers) are no
--     longer recorded at all. analytics_track accepts the new event.
--  2. analytics_person(device): everything one person did, across all their devices, with what interests them.
--  3. analytics_first_visits(days): why guests leave: per landing page and per source, how many left without doing
--     anything, how long they stayed and how long the page took to load.

create or replace function public.analytics_track(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  clean jsonb := '[]'::jsonb;
  v_user uuid := auth.uid();
  v_at timestamptz;
  v_dur bigint;
  v_used integer;
  v_device text;
begin
  if jsonb_typeof(p_rows) <> 'array' then return 0; end if;
  for r in select * from jsonb_array_elements(p_rows) limit 60 loop
    continue when jsonb_typeof(r) <> 'object';
    continue when coalesce(r->>'event', '') not in ('session_start', 'page_view', 'page_time', 'feature', 'install_prompt', 'install', 'launch', 'error', 'engaged');
    continue when coalesce(r->>'device_id', '') !~ '^[A-Za-z0-9_-]{8,64}$' or coalesce(r->>'session_id', '') !~ '^[A-Za-z0-9_-]{8,64}$';
    begin v_at := (r->>'at')::timestamptz; exception when others then v_at := null; end;
    if v_at is null or v_at < now() - interval '7 days' or v_at > now() + interval '1 minute' then v_at := now(); end if;
    begin v_dur := round((r->>'duration_ms')::numeric); exception when others then v_dur := null; end;
    clean := clean || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'at', v_at, 'device_id', r->>'device_id', 'session_id', r->>'session_id', 'user_id', v_user, 'event', r->>'event',
      'path', left(r->>'path', 200), 'feature', left(r->>'feature', 80),
      'vertical', case when r->>'vertical' in ('home', 'explore', 'events', 'games', 'world', 'artisans', 'business', 'messages', 'deals', 'account', 'admin', 'other') then r->>'vertical' end,
      'duration_ms', case when v_dur is not null then greatest(0, least(v_dur, 3600000)) end,
      'standalone', case when jsonb_typeof(r->'standalone') = 'boolean' then r->'standalone' end,
      'platform', left(r->>'platform', 20), 'app_version', left(r->>'app_version', 20),
      'country', left(r->>'country', 4), 'region', left(r->>'region', 60), 'city', left(r->>'city', 80),
      'props', case when jsonb_typeof(r->'props') = 'object' and length((r->'props')::text) <= 2000 then r->'props' end
    )));
  end loop;
  if jsonb_array_length(clean) = 0 then return 0; end if;

  v_device := clean->0->>'device_id';
  insert into analytics_rate as a (device_id, minute, n) values (v_device, date_trunc('minute', now()), jsonb_array_length(clean))
  on conflict (device_id, minute) do update set n = a.n + excluded.n
  returning n into v_used;
  if v_used > 300 then return 0; end if;
  if random() < 0.02 then delete from analytics_rate where minute < now() - interval '1 hour'; end if;

  return analytics_write(clean);
end;
$$;
grant execute on function public.analytics_track(jsonb) to anon, authenticated;

-- one person: this device, and if it's signed in, every device that account has used
create or replace function public.analytics_person(p_device text, p_limit integer default 400, p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid;
  v_devices text[];
begin
  if not analytics_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select user_id into v_user from analytics_devices where device_id = p_device;
  if v_user is null then
    select user_id into v_user from analytics_events where device_id = p_device and user_id is not null order by at desc limit 1;
  end if;
  select array_agg(distinct d) into v_devices from (
    select p_device as d
    union select device_id from analytics_devices where v_user is not null and user_id = v_user
    union select distinct device_id from analytics_events where v_user is not null and user_id = v_user
  ) x;

  return jsonb_build_object(
    'person', (select jsonb_build_object('user_id', p.id, 'username', p.username, 'full_name', p.full_name, 'joined', p.created_at)
                 from profiles p where p.id = v_user),
    'devices', (select coalesce(jsonb_agg(d order by d.last_seen desc), '[]') from analytics_devices d where d.device_id = any(v_devices)),
    'summary', (select jsonb_build_object(
        'first_seen', min(at), 'last_seen', max(at),
        'sessions', count(distinct session_id),
        'page_views', count(*) filter (where event = 'page_view'),
        'active_ms', coalesce(sum(duration_ms) filter (where event = 'page_time'), 0),
        'features', count(*) filter (where event = 'feature'))
      from analytics_events where device_id = any(v_devices) or (v_user is not null and user_id = v_user)),
    -- what they spend time on: sections, pages and things they used, most first
    'sections', (select coalesce(jsonb_agg(x order by x.ms desc), '[]') from (
        select coalesce(vertical, 'other') as vertical, sum(coalesce(duration_ms, 0)) filter (where event = 'page_time') as ms,
               count(*) filter (where event = 'page_view') as views
          from analytics_events where device_id = any(v_devices) or (v_user is not null and user_id = v_user)
         group by 1) x),
    'pages', (select coalesce(jsonb_agg(x order by x.views desc, x.ms desc), '[]') from (
        select path, count(*) filter (where event = 'page_view') as views, coalesce(sum(duration_ms) filter (where event = 'page_time'), 0) as ms
          from analytics_events where (device_id = any(v_devices) or (v_user is not null and user_id = v_user)) and path is not null
         group by path order by 2 desc, 3 desc limit 25) x),
    'used', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select feature, count(*) as n, max(at) as last
          from analytics_events where (device_id = any(v_devices) or (v_user is not null and user_id = v_user)) and event = 'feature' and feature is not null
         group by feature order by 2 desc limit 30) x),
    'events', (select coalesce(jsonb_agg(e order by e.at desc), '[]') from (
        select id, at, device_id, session_id, event, path, feature, vertical, duration_ms, standalone, platform, city, country, props
          from analytics_events
         where (device_id = any(v_devices) or (v_user is not null and user_id = v_user))
           and (p_before is null or at < p_before)
         order by at desc limit greatest(1, least(p_limit, 1000))) e)
  );
end;
$$;
grant execute on function public.analytics_person(text, integer, timestamptz) to authenticated;

-- first visits by guests: what happened in the first visit of each new device
create or replace function public.analytics_first_visits(p_days integer default 14)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 90)));
begin
  if not analytics_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (
    with firsts as (            -- each device's first session in the window, if it started in the window
      select distinct on (s.device_id) s.device_id, s.session_id, s.at, s.path as landing, s.props
        from analytics_events s
       where s.event = 'session_start' and s.at >= since and s.user_id is null
         and not exists (select 1 from analytics_events o where o.device_id = s.device_id and o.event = 'session_start' and o.at < s.at)
       order by s.device_id, s.at
    ), v as (
      select f.*,
             coalesce(f.props->>'channel', 'direct') as channel, coalesce(f.props->>'source', 'direct') as source,
             nullif(f.props->>'load_ms', '')::int as load_ms, f.props->>'net' as net, nullif(f.props->>'w', '')::int as w,
             (select count(*) from analytics_events e where e.session_id = f.session_id and e.event = 'page_view') as pages,
             (select coalesce(sum(duration_ms), 0) from analytics_events e where e.session_id = f.session_id and e.event = 'page_time') as ms,
             (select min(duration_ms) from analytics_events e where e.session_id = f.session_id and e.event = 'engaged') as engaged_ms,
             (select count(*) from analytics_events e where e.session_id = f.session_id and e.event = 'feature') as used,
             (select count(*) from analytics_events e where e.session_id = f.session_id and e.event = 'error') as errors,
             exists (select 1 from analytics_events e where e.device_id = f.device_id and e.event = 'session_start' and e.at > f.at) as came_back
        from firsts f
    ), tagged as (
      select v.*, (pages <= 1 and engaged_ms is null and used = 0) as left_at_once,
             -- the "engaged" event exists from 10 Dec 2026; before that, a tap can't be told apart
             (at >= timestamptz '2026-12-10') as measured
        from v
    )
    select jsonb_build_object(
      'days', p_days,
      'overall', (select jsonb_build_object(
          'visits', count(*), 'left_at_once', count(*) filter (where left_at_once),
          'one_page', count(*) filter (where pages <= 1),
          'engaged', count(*) filter (where engaged_ms is not null), 'measured', count(*) filter (where measured),
          'came_back', count(*) filter (where came_back), 'with_errors', count(*) filter (where errors > 0),
          'median_s', round(coalesce(percentile_cont(0.5) within group (order by ms), 0) / 1000.0, 1),
          'median_load_ms', round(percentile_cont(0.5) within group (order by load_ms)),
          'slow_loads', count(*) filter (where load_ms > 4000),
          'median_engage_s', round(coalesce(percentile_cont(0.5) within group (order by engaged_ms), 0) / 1000.0, 1)) from tagged),
      'stayed', (select jsonb_build_object(
          'under_5s', count(*) filter (where ms < 5000), 's5_15', count(*) filter (where ms >= 5000 and ms < 15000),
          's15_60', count(*) filter (where ms >= 15000 and ms < 60000), 'm1_3', count(*) filter (where ms >= 60000 and ms < 180000),
          'over_3m', count(*) filter (where ms >= 180000)) from tagged),
      'landing', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
          select regexp_replace(coalesce(landing, '/'), '^(/[^/]+)/.+$', '\1/…') as page, count(*) as visits,
                 count(*) filter (where left_at_once) as left_at_once, count(*) filter (where engaged_ms is not null) as engaged,
                 round(coalesce(percentile_cont(0.5) within group (order by ms), 0) / 1000.0, 1) as median_s,
                 round(percentile_cont(0.5) within group (order by load_ms)) as median_load_ms
            from tagged group by 1 order by 2 desc limit 20) x),
      'sources', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
          select channel, source, count(*) as visits, count(*) filter (where left_at_once) as left_at_once,
                 round(coalesce(percentile_cont(0.5) within group (order by ms), 0) / 1000.0, 1) as median_s
            from tagged group by 1, 2 order by 3 desc limit 20) x),
      'networks', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
          select coalesce(net, 'unknown') as net, count(*) as visits, count(*) filter (where left_at_once) as left_at_once,
                 round(percentile_cont(0.5) within group (order by load_ms)) as median_load_ms
            from tagged group by 1) x),
      'screens', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
          select case when w is null then 'unknown' when w < 768 then 'phone' when w < 1100 then 'tablet' else 'computer' end as screen,
                 count(*) as visits, count(*) filter (where left_at_once) as left_at_once,
                 round(coalesce(percentile_cont(0.5) within group (order by ms), 0) / 1000.0, 1) as median_s
            from tagged group by 1) x)
    )
  );
end;
$$;
grant execute on function public.analytics_first_visits(integer) to authenticated;

-- the device list was capped at 100: allow paging back through everyone
create or replace function public.analytics_devices_page(p_limit integer default 100, p_before timestamptz default null, p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (
    select d.*, p.username, p.full_name from analytics_devices d left join profiles p on p.id = d.user_id
     where (p_before is null or d.last_seen < p_before)
       and (p_q is null or p_q = '' or p.username ilike '%' || p_q || '%' or p.full_name ilike '%' || p_q || '%' or d.city ilike '%' || p_q || '%')
     order by d.last_seen desc limit greatest(1, least(p_limit, 500))) x);
end;
$$;
grant execute on function public.analytics_devices_page(integer, timestamptz, text) to authenticated;

create index if not exists analytics_events_session on public.analytics_events (session_id);
create index if not exists analytics_events_user_at on public.analytics_events (user_id, at desc) where user_id is not null;
