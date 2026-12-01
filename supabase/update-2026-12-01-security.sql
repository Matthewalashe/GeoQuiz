-- 1 December 2026. Safe to re-run. From the December security check.
-- known_event_slugs (used by the event-finding agent to skip events it has already sent) could be called by
-- anyone and listed the links of private events too. A private event's link is how its guests get in, so it
-- now lists public events only. Duplicates are still caught: suggest_events skips any slug that already exists.

create or replace function public.known_event_slugs()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(s), '[]'::jsonb) from (
    select slug as s from events where start_date >= current_date - 7 and coalesce(visibility, 'public') = 'public'
    union select slug from event_suggestions where created_at > now() - interval '120 days'
    union select lower(title) from events where start_date >= current_date - 7 and coalesce(visibility, 'public') = 'public'
  ) x
$$;
grant execute on function public.known_event_slugs() to anon, authenticated;

notify pgrst, 'reload schema';
