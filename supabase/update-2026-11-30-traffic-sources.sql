-- 30 November 2026. Safe to re-run. Where visitors come from, for Usage in the CMS: each visit's channel (search,
-- social, referral, campaign, direct or the installed app) and source (google, instagram, tiktok, a site's name…),
-- with how many visits and devices, and how many of the visits were guests (never signed in during the visit).
-- Recorded by the app from 30 November 2026 onwards. Staff only; no names, devices or locations.

create or replace function public.analytics_sources(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not analytics_is_admin() then raise exception 'Only Wanda staff can see usage' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.visits desc) from (
    select coalesce(nullif(s.props->>'channel', ''), 'unknown') as channel,
           coalesce(nullif(s.props->>'source', ''), 'unknown') as source,
           count(*) as visits,
           count(distinct s.device_id) as devices,
           count(*) filter (where not exists (
             select 1 from analytics_events e where e.session_id = s.session_id and e.user_id is not null and e.at >= since)) as guest_visits
    from analytics_events s
    where s.event = 'session_start' and s.at >= since and s.props ? 'channel'
    group by 1, 2
    limit 100) x), '[]'::jsonb);
end;
$$;
revoke all on function public.analytics_sources(integer) from public, anon;
grant execute on function public.analytics_sources(integer) to authenticated, service_role;

notify pgrst, 'reload schema';
