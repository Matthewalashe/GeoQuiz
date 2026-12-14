-- 14 December 2026. Safe to re-run. Reminders by email as well as on the phone.
-- Most people who sign up never install the app, so phone alerts alone miss them:
--   1. Every reminder notification (events you're going to, the day before and the hour before; films on release
--      day; your appointments) is now emailed too, once, through the same route as billing notices.
--   2. Guests who have a pass but no account used to get no reminder at all. They now get the same two emails, with
--      their pass. The database makes one row per reminder in event_guest_reminders, and the email server sends each
--      row once (it can't be asked to email anyone else).

-- 1. Email reminder notifications
alter table public.notifications add column if not exists emailed_at timestamptz;
drop trigger if exists trg_email_notification on public.notifications;
create trigger trg_email_notification after insert on public.notifications
  for each row when (new.type in ('billing', 'brand', 'plan', 'like', 'comment', 'reminder')) execute function public.email_notification();

-- 2. Guests with a pass and no account
create table if not exists public.event_guest_reminders (
  rsvp_id uuid not null references public.event_rsvps(id) on delete cascade,
  kind text not null check (kind in ('1d', '1h')),
  created_at timestamptz not null default now(),
  emailed_at timestamptz,
  primary key (rsvp_id, kind)
);
alter table public.event_guest_reminders enable row level security; -- server only: no policies

create or replace function public.email_guest_reminder() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://geoquiz-lagos.vercel.app/api/send-email',
    body := jsonb_build_object('type', 'guest-reminder', 'rsvp', new.rsvp_id, 'kind', new.kind),
    headers := '{"Content-Type": "application/json", "User-Agent": "WandaMail/1.0"}'::jsonb,
    timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;
drop trigger if exists trg_email_guest_reminder on public.event_guest_reminders;
create trigger trg_email_guest_reminder after insert on public.event_guest_reminders
  for each row execute function public.email_guest_reminder();

-- the reminder job (every 5 minutes), as before, plus the guests
create or replace function public.send_event_reminders() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0; v_when text;
begin
  -- appointments
  for r in
    select e.*, event_starts_at(e) as at from events e
     where e.kind = 'appointment' and e.status = 'published' and e.remind_before is not null
       and e.start_date > now() - interval '2 days' and e.start_date < now() + interval '9 days'
  loop
    if r.at - make_interval(mins => r.remind_before) <= now() and r.at > now() - interval '15 minutes' then
      insert into event_reminders_sent (event_id, user_id, kind) values (r.id, r.organizer_id, 'appt') on conflict do nothing;
      if found then
        v_when := case when r.remind_before = 0 or r.at <= now() then 'Now'
                       when r.remind_before >= 1440 then 'Tomorrow, ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM')
                       else 'At ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM') end;
        insert into notifications (user_id, type, title, body, link)
        values (r.organizer_id, 'reminder', left(r.title, 120), v_when || coalesce(' · ' || r.venue_name, ''), '/pass/calendar');
        n := n + 1;
      end if;
    end if;
  end loop;

  -- events you're going to (approved, signed-in guests)
  for r in
    select e.id, e.title, e.slug, e.venue_name, event_starts_at(e) as at, v.user_id
      from events e join event_rsvps v on v.event_id = e.id
     where e.kind = 'event' and e.status = 'published' and v.status = 'interested' and v.user_id is not null
       and coalesce(v.approval_status, 'approved') = 'approved'
       and e.start_date > now() - interval '2 days' and e.start_date < now() + interval '3 days'
  loop
    if r.at - interval '24 hours' <= now() and r.at > now() + interval '3 hours' then
      insert into event_reminders_sent (event_id, user_id, kind) values (r.id, r.user_id, '1d') on conflict do nothing;
      if found then
        insert into notifications (user_id, type, title, body, link)
        values (r.user_id, 'reminder', left('Tomorrow: ' || r.title, 120), 'Starts ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM') || coalesce(' · ' || split_part(r.venue_name, ',', 1), '') || '. Your pass is ready.', '/pass/' || r.slug || '/ticket');
        n := n + 1;
      end if;
    elsif r.at - interval '1 hour' <= now() and r.at > now() - interval '15 minutes' then
      insert into event_reminders_sent (event_id, user_id, kind) values (r.id, r.user_id, '1h') on conflict do nothing;
      if found then
        insert into notifications (user_id, type, title, body, link)
        values (r.user_id, 'reminder', left('Starting soon: ' || r.title, 120), 'At ' || to_char(r.at at time zone 'Africa/Lagos', 'FMHH12:MI AM') || coalesce(' · ' || split_part(r.venue_name, ',', 1), '') || '. Tap for your pass.', '/pass/' || r.slug || '/ticket');
        n := n + 1;
      end if;
    end if;
  end loop;

  -- guests with a pass and an email but no account: the same two reminders, by email
  for r in
    select v.id as rsvp_id, event_starts_at(e) as at
      from events e join event_rsvps v on v.event_id = e.id
     where e.kind = 'event' and e.status = 'published' and v.status = 'interested' and v.user_id is null
       and coalesce(v.guest_email, '') like '%@%' and coalesce(v.approval_status, 'approved') = 'approved'
       and coalesce(v.waitlist, false) = false
       and e.start_date > now() - interval '2 days' and e.start_date < now() + interval '3 days'
  loop
    if r.at - interval '24 hours' <= now() and r.at > now() + interval '3 hours' then
      insert into event_guest_reminders (rsvp_id, kind) values (r.rsvp_id, '1d') on conflict do nothing;
      if found then n := n + 1; end if;
    elsif r.at - interval '1 hour' <= now() and r.at > now() - interval '15 minutes' then
      insert into event_guest_reminders (rsvp_id, kind) values (r.rsvp_id, '1h') on conflict do nothing;
      if found then n := n + 1; end if;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.send_event_reminders() from public, anon, authenticated;

-- moving an event arms its reminders again, the guests' too
create or replace function public.rearm_event_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.start_date is distinct from old.start_date or new.start_time is distinct from old.start_time or new.remind_before is distinct from old.remind_before then
    delete from event_reminders_sent where event_id = new.id;
    delete from event_guest_reminders where rsvp_id in (select id from event_rsvps where event_id = new.id);
  end if;
  return new;
end $$;

select 'reminder emails on' as status;
