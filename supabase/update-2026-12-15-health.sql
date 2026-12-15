-- Health summary for monitoring (2026-12-15). Counts and timestamps only: no names, emails, ids or amounts per person.
-- Only the server (service role) can call it; /api/cron?job=health turns it into pass/fail checks.
-- Safe to run more than once.

create or replace function public.wanda_health()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'checked_at', now(),

    -- usage tracking is alive
    'analytics_last_at', (select max(at) from analytics_events),
    'analytics_last_hour', (select count(*) from analytics_events where at > now() - interval '1 hour'),

    -- listings people can see
    'upcoming_events', (select count(*) from events
        where status = 'published' and coalesce(end_date, start_date) >= current_date),
    'upcoming_missing_image', (select count(*) from events
        where status = 'published' and coalesce(end_date, start_date) >= current_date and coalesce(image_url, '') = ''),
    'films_published', (select count(*) from movies where status = 'published'),

    -- match data keeps up: upcoming fixtures exist, and kicked-off games get their scores
    'fixtures_next_14_days', (select count(*) from sport_fixtures
        where kickoff between now() and now() + interval '14 days'),
    'fixtures_missing_score', (select count(*) from sport_fixtures
        where kickoff < now() - interval '3 hours' and kickoff > now() - interval '14 days' and status = 'scheduled'),

    -- money is moving
    'tickets_paid_7_days', (select count(*) from event_rsvps where has_paid and paid_at > now() - interval '7 days'),
    'last_ticket_paid_at', (select max(paid_at) from event_rsvps where has_paid),
    -- checkouts started 6 to 48 hours ago and still waiting: a payment that never came back
    'checkouts_stuck', (select count(*) from event_rsvps
        where payment_status = 'pending' and pay_reference is not null
          and coalesce(updated_at, created_at) between now() - interval '48 hours' and now() - interval '6 hours'),
    'wallet_topups_30_days', (select count(*) from naira_transactions where kind = 'topup' and created_at > now() - interval '30 days'),
    'last_wallet_topup_at', (select max(created_at) from naira_transactions where kind = 'topup')
  )
$$;

revoke execute on function public.wanda_health() from public, anon, authenticated;
grant execute on function public.wanda_health() to service_role;
