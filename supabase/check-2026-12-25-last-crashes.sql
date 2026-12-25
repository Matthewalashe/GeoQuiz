-- 25 December 2026: every error from 24 Dec 18:00 to now, one row each. Read only: changes nothing.
-- Run in the Supabase SQL editor and paste the result back. No names, emails or device ids.

select at at time zone 'Africa/Lagos'                                   as at_lagos,
       left(coalesce(nullif(props->>'message', ''), '(no message)'), 140) as message,
       path,
       coalesce(nullif(props->>'browser', ''), platform)                as browser,
       left(md5(device_id::text), 6)                                    as device
  from public.analytics_events
 where event = 'error'
   and at >= timestamptz '2026-12-24 18:00+01'
 order by at;
