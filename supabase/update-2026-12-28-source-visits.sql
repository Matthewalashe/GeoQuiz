-- Usage: open a source (x, snapchat, a website…) and see its latest visits: when, the Wanda page they
-- landed on, and the link they came from when the browser shares it. Staff only. Safe to run twice.

create or replace function public.analytics_source_visits(p_channel text, p_source text, p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (
    select s.at,
           s.path as landing,
           nullif(s.props->>'ref', '') as ref,
           nullif(s.props->>'campaign', '') as campaign,
           s.city,
           s.platform,
           not exists (select 1 from analytics_events e
                       where e.session_id = s.session_id and e.user_id is not null and e.at >= since) as guest
    from analytics_events s
    where s.event = 'session_start' and s.at >= since
      and coalesce(nullif(s.props->>'channel', ''), 'unknown') = p_channel
      and coalesce(nullif(s.props->>'source', ''), 'unknown') = p_source
    order by s.at desc
    limit 60) x), '[]'::jsonb);
end;
$$;
revoke all on function public.analytics_source_visits(text, text, integer) from public, anon;
grant execute on function public.analytics_source_visits(text, text, integer) to authenticated, service_role;

notify pgrst, 'reload schema';
