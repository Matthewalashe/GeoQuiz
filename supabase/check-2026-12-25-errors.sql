-- 25 December 2026: what went wrong for people since 17 December. Read only: changes nothing.
-- Run in the Supabase SQL editor and paste both results back. No names, emails or device ids.

-- 1. Each error: how often, on how many devices, when, which pages and browsers.
select coalesce(nullif(props->>'message', ''), '(no message)')                 as message,
       count(*)                                                                as times,
       count(distinct device_id)                                               as devices,
       min(at) at time zone 'Africa/Lagos'                                     as first_seen_lagos,
       max(at) at time zone 'Africa/Lagos'                                     as last_seen_lagos,
       (array_agg(distinct path) filter (where path is not null))[1:6]         as pages,
       (array_agg(distinct coalesce(nullif(props->>'browser', ''), platform))
          filter (where coalesce(nullif(props->>'browser', ''), platform) is not null))[1:6] as browsers
  from public.analytics_events
 where event = 'error'
   and at >= timestamptz '2026-12-17 00:00+01'
 group by 1
 order by count(*) desc
 limit 60;

-- 2. Per day: devices that hit an error against all devices that opened Wanda.
select (at at time zone 'Africa/Lagos')::date                                  as day_lagos,
       count(distinct device_id) filter (where event = 'error')                as devices_with_errors,
       count(*) filter (where event = 'error')                                 as errors,
       count(distinct device_id)                                               as devices_active
  from public.analytics_events
 where at >= timestamptz '2026-12-17 00:00+01'
 group by 1
 order by 1;
