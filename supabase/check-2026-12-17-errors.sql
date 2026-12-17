-- 17 December 2026: what crashed for people in the last 3 days. Read only: changes nothing.
-- Run in the Supabase SQL editor and paste the result back. No names, emails or device ids:
-- just each error message, how often, on how many devices, which pages and which browsers.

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
   and at >= now() - interval '3 days'
 group by 1
 order by count(*) desc
 limit 60;
