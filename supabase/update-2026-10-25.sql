-- Wanda update 2026-10-25. Run after update-2026-10-24.sql. Safe to re-run.

-- ═══════════════════════════════════════════════════════════════
-- Event guests become Wanda users
--   When someone confirms an account (or signs in with Google), every pass and booking they made
--   as a guest with that email moves into it. Only confirmed emails, so nobody can take someone
--   else's passes by signing up with their address.
--   A day after a guest RSVPs, if they still have no account, they get one invitation email
--   (once per email address, ever; sent by the daily job, /api/cron).
-- ═══════════════════════════════════════════════════════════════

alter table public.event_rsvps add column if not exists signup_nudged_at timestamptz;

create or replace function public.link_guest_history(p_user uuid, p_email text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; m integer := 0;
begin
  if p_user is null or coalesce(btrim(p_email), '') = '' then return 0; end if;
  update event_rsvps r set user_id = p_user
   where r.user_id is null and lower(btrim(r.guest_email)) = lower(btrim(p_email))
     and not exists (select 1 from event_rsvps x where x.event_id = r.event_id and x.user_id = p_user);
  get diagnostics n = row_count;
  update bookings b set user_id = p_user where b.user_id is null and lower(btrim(b.email)) = lower(btrim(p_email));
  get diagnostics m = row_count;
  return n + m;
end $$;
revoke execute on function public.link_guest_history(uuid, text) from public, anon, authenticated;

create or replace function public.on_email_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
    perform public.link_guest_history(new.id, new.email);
  end if;
  return new;
exception when others then return new; -- never block a sign-up
end $$;
drop trigger if exists trg_link_guest_history on auth.users;
create trigger trg_link_guest_history after insert or update of email_confirmed_at on auth.users
  for each row execute function public.on_email_confirmed();

-- people who already have a confirmed account get their earlier guest passes now
do $$
declare u record;
begin
  for u in select id, email from auth.users where email_confirmed_at is not null and email is not null
             and exists (select 1 from event_rsvps r where r.user_id is null and lower(btrim(r.guest_email)) = lower(btrim(auth.users.email))) loop
    perform public.link_guest_history(u.id, u.email);
  end loop;
end $$;

-- guests to invite today: RSVP'd at least 20 hours ago (within 30 days), still no account, never invited
create or replace function public.signup_nudges(p_limit integer default 100)
returns table (rsvp_id uuid, email text, name text, title text, slug text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with c as (
    select distinct on (lower(btrim(r.guest_email))) r.id, btrim(r.guest_email) as em, r.guest_name, e.title as et, e.slug as es
      from event_rsvps r join events e on e.id = r.event_id
     where r.user_id is null and r.guest_email like '%@%' and r.signup_nudged_at is null
       and r.created_at < now() - interval '20 hours' and r.created_at > now() - interval '30 days'
       and not exists (select 1 from auth.users u where lower(u.email) = lower(btrim(r.guest_email)))
       and not exists (select 1 from event_rsvps r2 where lower(btrim(r2.guest_email)) = lower(btrim(r.guest_email)) and r2.signup_nudged_at is not null)
     order by lower(btrim(r.guest_email)), r.created_at desc
     limit p_limit
  ), marked as (
    update event_rsvps set signup_nudged_at = now() where id in (select c.id from c) returning id
  )
  select c.id, c.em, c.guest_name, c.et, c.es from c where c.id in (select marked.id from marked);
end $$;
revoke execute on function public.signup_nudges(integer) from public, anon, authenticated;

-- ═══════════════════════════════════════════════════════════════
-- Premium events (₦5,000 per event, from the organiser's Wanda wallet; price editable in CMS → Prices)
--   A "Verified event" badge, a place at the top of Events, and the response analytics: charts for
--   every question, and exports to Excel, Word and PDF (CSV stays free for every event).
--   Only payment can switch it on; organisers can't set it by editing their event.
-- ═══════════════════════════════════════════════════════════════

alter table public.events add column if not exists premium boolean not null default false;
alter table public.events add column if not exists premium_at timestamptz;

insert into public.wanda_prices (key, label, naira, period_days)
values ('event_premium', 'Premium event', 5000, 365)
on conflict (key) do nothing;

create or replace function public.guard_event_premium() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then
    return new;
  end if;
  if tg_op = 'INSERT' then new.premium := false; new.premium_at := null;
  else new.premium := old.premium; new.premium_at := old.premium_at; end if;
  return new;
end $$;
drop trigger if exists trg_guard_event_premium on public.events;
create trigger trg_guard_event_premium before insert or update on public.events
  for each row execute function public.guard_event_premium();

create or replace function public.buy_event_premium(p_event uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); e events; p wanda_prices; v_naira integer;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  select * into e from events where id = p_event for update;
  if e.id is null or e.organizer_id <> v_user then return jsonb_build_object('success', false, 'reason', 'not_organiser'); end if;
  if e.premium then return jsonb_build_object('success', true, 'already', true); end if;
  select * into p from wanda_prices where key = 'event_premium';
  if p.key is null then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < p.naira then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'needed', p.naira, 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - p.naira, updated_at = now() where user_id = v_user returning naira into v_naira;
  update events set premium = true, premium_at = now() where id = e.id;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -p.naira, 'verified', p.label || ': ' || e.title, v_naira);
  insert into notifications (user_id, type, title, body, link)
  values (v_user, 'billing', 'Your event is premium', e.title || ' has a verified badge, a top spot on Events, and full response analytics and exports.', '/pass/' || e.slug || '/responses');
  return jsonb_build_object('success', true, 'naira', v_naira);
end $$;
grant execute on function public.buy_event_premium(uuid) to authenticated;

-- ═══════════════════════════════════════════════════════════════
-- Save a registration form and finish it later (signed-in people; guests save on their phone)
--   One draft per person per event: the answers so far, their contact details and the page they
--   were on. Only they can see it. It's removed when they submit.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.form_drafts (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id   uuid not null references public.events(id) on delete cascade,
  answers    jsonb not null default '{}'::jsonb,
  contact    jsonb,
  page       integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
alter table public.form_drafts enable row level security;
drop policy if exists "own form drafts" on public.form_drafts;
create policy "own form drafts" on public.form_drafts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
