-- 1 December 2026. Safe to re-run. Fixes the CMS error report (Usage > Errors), which showed
-- "subquery uses ungrouped column e.props from outer query" instead of the errors.
create or replace function public.analytics_errors(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.times desc, x.last_at desc) from (
    select m.message,
           count(*) as times,
           count(distinct m.device_id) as devices,
           max(m.at) as last_at, min(m.at) as first_at,
           to_jsonb((array_agg(distinct m.path) filter (where m.path is not null))[1:8]) as paths,
           to_jsonb((array_agg(distinct m.browser) filter (where m.browser is not null))[1:8]) as browsers
    from (
      select coalesce(nullif(props->>'message', ''), '(no message)') as message, device_id, at, path,
             coalesce(nullif(props->>'browser', ''), platform) as browser
      from analytics_events
      where event = 'error' and at >= since
    ) m
    group by m.message
    order by count(*) desc
    limit 200) x), '[]'::jsonb);
end;
$$;
revoke all on function public.analytics_errors(integer) from public, anon;
grant execute on function public.analytics_errors(integer) to authenticated, service_role;

notify pgrst, 'reload schema';
