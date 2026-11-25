-- 25 November 2026. Safe to re-run. Event cards show who's going: a count and up to four faces
-- (first names and photos of people who chose to RSVP publicly), for a page of events in one call.
create or replace function public.events_going(p_events uuid[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(e.id, jsonb_build_object(
    'going', (select coalesce(sum(r.qty), 0) from event_rsvps r where r.event_id = e.id and r.status = 'interested' and r.approval_status = 'approved'),
    'faces', coalesce((select jsonb_agg(jsonb_build_object('name', split_part(coalesce(nullif(p.full_name, ''), p.username, 'Guest'), ' ', 1), 'avatar_url', nullif(p.avatar_url, '')))
       from (select user_id from event_rsvps where event_id = e.id and status = 'interested' and approval_status = 'approved' and user_id is not null order by created_at desc limit 4) x
       join profiles p on p.id = x.user_id), '[]'::jsonb))), '{}'::jsonb)
  from events e
  where e.id = any(p_events[1:60]) and e.status = 'published' and coalesce(e.visibility, 'public') = 'public'
$$;
grant execute on function public.events_going(uuid[]) to anon, authenticated;
notify pgrst, 'reload schema';
