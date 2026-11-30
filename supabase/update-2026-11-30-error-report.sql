-- 30 November 2026. Safe to re-run. An error report for Usage in the CMS: the errors browsers reported, grouped by
-- message, with how many times, the pages, the browsers and when each was last seen. Staff only, like the rest of
-- Usage; it returns no names, devices or locations.

create or replace function public.analytics_errors(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.times desc, x.last_at desc) from (
    select coalesce(nullif(props->>'message', ''), '(no message)') as message,
           count(*) as times,
           count(distinct device_id) as devices,
           max(at) as last_at, min(at) as first_at,
           (select jsonb_agg(p) from (select distinct path as p from analytics_events e2
              where e2.event = 'error' and e2.at >= since and coalesce(nullif(e2.props->>'message', ''), '(no message)') = coalesce(nullif(e.props->>'message', ''), '(no message)')
              limit 8) pp) as paths,
           (select jsonb_agg(b) from (select distinct coalesce(nullif(e3.props->>'browser', ''), e3.platform) as b from analytics_events e3
              where e3.event = 'error' and e3.at >= since and coalesce(nullif(e3.props->>'message', ''), '(no message)') = coalesce(nullif(e.props->>'message', ''), '(no message)')
              limit 8) bb) as browsers
    from analytics_events e
    where event = 'error' and at >= since
    group by coalesce(nullif(props->>'message', ''), '(no message)')
    limit 200) x), '[]'::jsonb);
end;
$$;
revoke all on function public.analytics_errors(integer) from public, anon;
grant execute on function public.analytics_errors(integer) to authenticated, service_role;

notify pgrst, 'reload schema';
