-- ═══════════════════════════════════════════════════════════════
-- Update for 13 October 2026. Run after update-2026-10-11.sql. Safe to re-run.
--   1. Usage analytics record again (they no longer need the service key)
--   2. Wallets: only server functions can change coins or Naira; balances are private
--   3. Profiles: people can't make themselves admin or verified
--   4. Events: registration questions, paying in the app (Wanda keeps 5%), guest passes,
--      check-in, private invite links, personal appointments on the calendar
-- ═══════════════════════════════════════════════════════════════


-- ─── 1. Analytics ───────────────────────────────────────────────

-- Writes a batch of already-checked rows. Not callable from outside.
create or replace function public.analytics_write(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  n integer := 0;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into analytics_events (at, device_id, session_id, user_id, event, path, feature, vertical, duration_ms, standalone, platform, country, region, city, app_version, props)
    values (
      coalesce((r->>'at')::timestamptz, now()), r->>'device_id', r->>'session_id', nullif(r->>'user_id', '')::uuid, r->>'event',
      left(r->>'path', 200), left(r->>'feature', 80), left(r->>'vertical', 30), (r->>'duration_ms')::integer, (r->>'standalone')::boolean,
      left(r->>'platform', 20), left(r->>'country', 4), left(r->>'region', 60), left(r->>'city', 80), left(r->>'app_version', 20),
      case when r ? 'props' then r->'props' else null end
    );
    insert into analytics_devices as d (device_id, user_id, first_seen, last_seen, sessions, page_views, active_ms, installed, installed_at, platform, country, region, city, last_path)
    values (
      r->>'device_id', nullif(r->>'user_id', '')::uuid, now(), now(),
      case when r->>'event' = 'session_start' then 1 else 0 end,
      case when r->>'event' = 'page_view' then 1 else 0 end,
      case when r->>'event' = 'page_time' then greatest(0, least(coalesce((r->>'duration_ms')::bigint, 0), 3600000)) else 0 end,
      r->>'event' in ('install', 'launch') or coalesce((r->>'standalone')::boolean, false),
      case when r->>'event' in ('install', 'launch') or coalesce((r->>'standalone')::boolean, false) then now() end,
      r->>'platform', r->>'country', r->>'region', r->>'city', left(r->>'path', 200)
    )
    on conflict (device_id) do update set
      user_id      = coalesce(excluded.user_id, d.user_id),
      last_seen    = now(),
      sessions     = d.sessions + excluded.sessions,
      page_views   = d.page_views + excluded.page_views,
      active_ms    = d.active_ms + excluded.active_ms,
      installed    = d.installed or excluded.installed,
      installed_at = coalesce(d.installed_at, excluded.installed_at),
      platform     = coalesce(excluded.platform, d.platform),
      country      = coalesce(excluded.country, d.country),
      region       = coalesce(excluded.region, d.region),
      city         = coalesce(excluded.city, d.city),
      last_path    = coalesce(excluded.last_path, d.last_path);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.analytics_write(jsonb) from public, anon, authenticated;

-- The service-role path stays as it was.
create or replace function public.analytics_ingest(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  return analytics_write(p_rows);
end;
$$;
revoke execute on function public.analytics_ingest(jsonb) from public, anon, authenticated;

-- Per-device rate limit for the public path
create table if not exists public.analytics_rate (
  device_id text not null,
  minute    timestamptz not null,
  n         integer not null default 0,
  primary key (device_id, minute)
);
alter table public.analytics_rate enable row level security;

-- Public path used by /api/track when the service key isn't set (and safe to call directly):
-- every row is checked here, the user is whoever is signed in, at most 60 rows a call and
-- 300 a minute per device.
create or replace function public.analytics_track(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  clean jsonb := '[]'::jsonb;
  v_user uuid := auth.uid();
  v_at timestamptz;
  v_dur bigint;
  v_used integer;
  v_device text;
begin
  if jsonb_typeof(p_rows) <> 'array' then return 0; end if;
  for r in select * from jsonb_array_elements(p_rows) limit 60 loop
    continue when jsonb_typeof(r) <> 'object';
    continue when coalesce(r->>'event', '') not in ('session_start', 'page_view', 'page_time', 'feature', 'install_prompt', 'install', 'launch', 'error');
    continue when coalesce(r->>'device_id', '') !~ '^[A-Za-z0-9_-]{8,64}$' or coalesce(r->>'session_id', '') !~ '^[A-Za-z0-9_-]{8,64}$';
    begin v_at := (r->>'at')::timestamptz; exception when others then v_at := null; end;
    if v_at is null or v_at < now() - interval '7 days' or v_at > now() + interval '1 minute' then v_at := now(); end if;
    begin v_dur := round((r->>'duration_ms')::numeric); exception when others then v_dur := null; end;
    clean := clean || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'at', v_at, 'device_id', r->>'device_id', 'session_id', r->>'session_id', 'user_id', v_user, 'event', r->>'event',
      'path', left(r->>'path', 200), 'feature', left(r->>'feature', 80),
      'vertical', case when r->>'vertical' in ('home', 'explore', 'events', 'games', 'world', 'artisans', 'business', 'messages', 'deals', 'account', 'admin', 'other') then r->>'vertical' end,
      'duration_ms', case when v_dur is not null then greatest(0, least(v_dur, 3600000)) end,
      'standalone', case when jsonb_typeof(r->'standalone') = 'boolean' then r->'standalone' end,
      'platform', left(r->>'platform', 20), 'app_version', left(r->>'app_version', 20),
      'country', left(r->>'country', 4), 'region', left(r->>'region', 60), 'city', left(r->>'city', 80),
      'props', case when jsonb_typeof(r->'props') = 'object' and length((r->'props')::text) <= 2000 then r->'props' end
    )));
  end loop;
  if jsonb_array_length(clean) = 0 then return 0; end if;

  v_device := clean->0->>'device_id';
  insert into analytics_rate as a (device_id, minute, n) values (v_device, date_trunc('minute', now()), jsonb_array_length(clean))
  on conflict (device_id, minute) do update set n = a.n + excluded.n
  returning n into v_used;
  if v_used > 300 then return 0; end if;
  if random() < 0.02 then delete from analytics_rate where minute < now() - interval '1 hour'; end if;

  return analytics_write(clean);
end;
$$;
grant execute on function public.analytics_track(jsonb) to anon, authenticated;

-- Moderators can read the usage dashboard too (it's read-only)
create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator'))
$$;


-- ─── 2. Wallets ─────────────────────────────────────────────────
-- Coins and Naira change only through the wallet functions (wallet_reward, wallet_spend,
-- buy_coins, buy_service, Paystack top-ups). People read their own wallet and nobody else's.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'wallets' loop
    execute format('drop policy %I on public.wallets', p.policyname);
  end loop;
end $$;
alter table public.wallets enable row level security;
create policy "read own wallet" on public.wallets for select to authenticated using (user_id = auth.uid());

-- Belt and braces: even if a policy is added later, signed-in people and visitors can't
-- write balances directly. The wallet functions run as the owner, so they pass.
create or replace function public.guard_wallet_write() returns trigger
language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    raise exception 'Wallets change only through Wanda' using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists trg_guard_wallet_write on public.wallets;
create trigger trg_guard_wallet_write before insert or update or delete on public.wallets
  for each row execute function public.guard_wallet_write();

-- Rank by lifetime coins without exposing other people's balances
create or replace function public.my_coin_rank() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when w.user_id is null then null else jsonb_build_object(
    'rank', (select count(*) from wallets o where o.lifetime_coins > w.lifetime_coins) + 1,
    'lifetime_coins', w.lifetime_coins) end
  from (select auth.uid() uid) me left join wallets w on w.user_id = me.uid
$$;
grant execute on function public.my_coin_rank() to authenticated;


-- ─── 3. Profiles ────────────────────────────────────────────────
-- Role and the verified badge are set by Wanda admins (or server functions), not by the person.
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.guard_profile_role() returns trigger
language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_super_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.role := 'user'; new.verified := false;
  else
    new.role := old.role; new.verified := old.verified;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role before insert or update of role, verified on public.profiles
  for each row execute function public.guard_profile_role();


-- ─── 4. Events ──────────────────────────────────────────────────

alter table public.events add column if not exists kind text not null default 'event';
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in ('event', 'appointment'));
-- the organiser's own questions: [{ id, label, type: text|long|email|phone|number|choice|multi|date, options?, required? }]
alter table public.events add column if not exists registration_fields jsonb not null default '[]'::jsonb;
-- tickets are paid in the app through Paystack, straight to the organiser's bank
alter table public.events add column if not exists pay_in_app boolean not null default false;
create index if not exists events_start_public on public.events (start_date) where status = 'published' and visibility = 'public';

alter table public.event_rsvps add column if not exists answers jsonb;
alter table public.event_rsvps add column if not exists qty integer not null default 1;
alter table public.event_rsvps add column if not exists amount integer;          -- whole Naira paid in the app
alter table public.event_rsvps add column if not exists commission integer;      -- Wanda's share, whole Naira
alter table public.event_rsvps add column if not exists pay_reference text;
alter table public.event_rsvps add column if not exists payment_status text not null default 'none';
alter table public.event_rsvps add column if not exists checked_in_at timestamptz;
alter table public.event_rsvps drop constraint if exists event_rsvps_payment_status_check;
alter table public.event_rsvps add constraint event_rsvps_payment_status_check check (payment_status in ('none', 'pending', 'paid', 'failed'));
alter table public.event_rsvps drop constraint if exists event_rsvps_qty_check;
alter table public.event_rsvps add constraint event_rsvps_qty_check check (qty between 1 and 10);
create unique index if not exists event_rsvps_pay_reference on public.event_rsvps (pay_reference) where pay_reference is not null;
create index if not exists event_rsvps_event on public.event_rsvps (event_id, status);

-- Where an organiser's ticket money goes (a Paystack subaccount; Wanda keeps its commission)
create table if not exists public.event_payouts (
  organizer_id      uuid primary key references auth.users(id) on delete cascade,
  bank_code         text not null,
  bank_name         text,
  account_last4     text not null,
  account_name      text not null,
  subaccount_code   text not null,
  percentage_charge numeric(5,2) not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.event_payouts enable row level security;
drop policy if exists "organisers read own payout" on public.event_payouts;
create policy "organisers read own payout" on public.event_payouts for select to authenticated using (organizer_id = auth.uid());

-- Events can be read when published (private ones are simply not listed, so their link works);
-- appointments and drafts only by their owner.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'events' and cmd = 'SELECT' loop
    execute format('drop policy %I on public.events', p.policyname);
  end loop;
end $$;
create policy "read published events" on public.events for select
  using ((status = 'published' and kind = 'event') or organizer_id = auth.uid() or public.is_admin());

-- RSVPs (names, phones, emails, answers) are visible to the person and the organiser only.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'event_rsvps' loop
    execute format('drop policy %I on public.event_rsvps', p.policyname);
  end loop;
end $$;
alter table public.event_rsvps enable row level security;
create policy "read own or organised rsvps" on public.event_rsvps for select
  using (user_id = auth.uid() or exists (select 1 from events e where e.id = event_id and e.organizer_id = auth.uid()));
create policy "rsvp as yourself" on public.event_rsvps for insert to authenticated with check (user_id = auth.uid());
create policy "guests rsvp" on public.event_rsvps for insert to anon with check (user_id is null and guest_name is not null);
create policy "change own rsvp" on public.event_rsvps for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "organiser manages rsvps" on public.event_rsvps for update to authenticated
  using (exists (select 1 from events e where e.id = event_id and e.organizer_id = auth.uid()));
create policy "organiser removes rsvps" on public.event_rsvps for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from events e where e.id = event_id and e.organizer_id = auth.uid()));

-- Places taken: going, plus unpaid checkouts from the last 30 minutes
create or replace function public.event_places_taken(p_event uuid, p_except uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty), 0)::integer from event_rsvps
   where event_id = p_event and (p_except is null or id <> p_except)
     and (status = 'interested' or (status = 'pending' and payment_status = 'pending' and created_at > now() - interval '30 minutes'))
$$;

-- Payment fields, check-in and confirmation can't be written directly by guests or attendees.
create or replace function public.guard_event_rsvp() returns trigger
language plpgsql as $$
declare
  e record;
  is_org boolean;
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  select organizer_id, pay_in_app, is_free, max_capacity into e from events where id = coalesce(new.event_id, old.event_id);
  is_org := e.organizer_id is not null and e.organizer_id = auth.uid();
  if tg_op = 'INSERT' then
    new.payment_status := 'none'; new.pay_reference := null; new.amount := null; new.commission := null;
    new.checked_in_at := null; new.organizer_confirmed := false; new.qty := 1;
    if new.status not in ('interested', 'maybe', 'not_interested') then new.status := 'interested'; end if;
    if e.pay_in_app and not coalesce(e.is_free, true) then
      new.has_paid := false; new.paid_at := null;
      if new.status = 'interested' then raise exception 'Pay for your ticket to say you are going' using errcode = 'P0001'; end if;
    end if;
    if new.status = 'interested' and e.max_capacity is not null and public.event_places_taken(new.event_id) >= e.max_capacity then
      raise exception 'This event is full' using errcode = 'P0001';
    end if;
    return new;
  end if;
  new.event_id := old.event_id; new.user_id := old.user_id;
  new.payment_status := old.payment_status; new.pay_reference := old.pay_reference;
  new.amount := old.amount; new.commission := old.commission; new.qty := old.qty;
  if not is_org then
    new.organizer_confirmed := old.organizer_confirmed; new.checked_in_at := old.checked_in_at;
    if new.status not in ('interested', 'maybe', 'not_interested') then new.status := old.status; end if;
    if e.pay_in_app and not coalesce(e.is_free, true) then
      new.has_paid := old.has_paid; new.paid_at := old.paid_at;
      if new.status = 'interested' and old.payment_status <> 'paid' then new.status := old.status; end if;
    end if;
    if new.status = 'interested' and old.status <> 'interested' and e.max_capacity is not null
       and public.event_places_taken(new.event_id, old.id) + new.qty > e.max_capacity then
      raise exception 'This event is full' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_event_rsvp on public.event_rsvps;
create trigger trg_guard_event_rsvp before insert or update on public.event_rsvps
  for each row execute function public.guard_event_rsvp();

-- Keeps only answers to the organiser's questions, trimmed; reports the first missing required one.
create or replace function public.event_clean_answers(p_fields jsonb, p_answers jsonb, out answers jsonb, out missing text)
language plpgsql immutable as $$
declare
  f jsonb;
  v jsonb;
  txt text;
begin
  answers := '{}'::jsonb;
  if jsonb_typeof(p_fields) <> 'array' then return; end if;
  for f in select * from jsonb_array_elements(p_fields) loop
    continue when coalesce(f->>'id', '') = '';
    v := case when jsonb_typeof(p_answers) = 'object' then p_answers->(f->>'id') end;
    if jsonb_typeof(v) = 'array' then
      select coalesce(jsonb_agg(left(x, 120)), '[]'::jsonb) into v from (select jsonb_array_elements_text(v) x limit 20) s;
      if jsonb_array_length(v) = 0 then v := null; end if;
    elsif v is not null and jsonb_typeof(v) <> 'null' then
      txt := btrim(v #>> '{}');
      v := case when txt = '' then null else to_jsonb(left(txt, 1000)) end;
    else
      v := null;
    end if;
    if v is null then
      if coalesce((f->>'required')::boolean, false) and missing is null then missing := coalesce(f->>'label', 'A required question'); end if;
    else
      answers := answers || jsonb_build_object(f->>'id', v);
    end if;
  end loop;
end $$;

-- One place where an RSVP is made or changed (with or without payment).
create or replace function public.event_rsvp_core(p_event uuid, p_user uuid, p_status text, p_answers jsonb, p_guest jsonb, p_qty integer, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  e events;
  existing event_rsvps;
  v_id uuid;
  v_clean record;
  v_qty integer := greatest(1, least(coalesce(p_qty, 1), 10));
  v_name text := left(btrim(coalesce(p_guest->>'name', '')), 60);
  v_email text := lower(left(btrim(coalesce(p_guest->>'email', '')), 120));
  v_phone text := left(btrim(coalesce(p_guest->>'phone', '')), 30);
  v_paid_event boolean;
begin
  select * into e from events where id = p_event;
  if e.id is null or e.status <> 'published' or e.kind <> 'event' then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if p_status not in ('interested', 'maybe', 'not_interested') then return jsonb_build_object('success', false, 'reason', 'bad_status'); end if;
  if coalesce(e.end_date, e.start_date) < now() - interval '1 day' then return jsonb_build_object('success', false, 'reason', 'ended'); end if;
  v_paid_event := e.pay_in_app and not coalesce(e.is_free, true);
  if p_user is null and length(v_name) < 2 then return jsonb_build_object('success', false, 'reason', 'name_required'); end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('success', false, 'reason', 'bad_email'); end if;
  if p_pay is null and v_paid_event and p_status = 'interested' then return jsonb_build_object('success', false, 'reason', 'payment_required'); end if;
  if p_pay is null then v_qty := 1; end if;

  select * into v_clean from event_clean_answers(e.registration_fields, p_answers);
  if p_status = 'interested' and v_clean.missing is not null then
    return jsonb_build_object('success', false, 'reason', 'missing_answer', 'field', v_clean.missing);
  end if;

  if p_user is not null then
    select * into existing from event_rsvps where event_id = p_event and user_id = p_user for update;
    if existing.payment_status = 'paid' and p_pay is not null then return jsonb_build_object('success', false, 'reason', 'already_paid', 'id', existing.id); end if;
  end if;

  if (p_status = 'interested' or p_pay is not null) and e.max_capacity is not null
     and event_places_taken(p_event, existing.id) + v_qty > e.max_capacity then
    return jsonb_build_object('success', false, 'reason', 'full', 'left', greatest(0, e.max_capacity - event_places_taken(p_event, existing.id)));
  end if;

  if existing.id is not null then
    update event_rsvps set
      status         = case when p_pay is not null then 'pending'
                            when v_paid_event and p_status = 'interested' and existing.payment_status <> 'paid' then existing.status
                            else p_status end,
      answers        = case when v_clean.answers <> '{}'::jsonb then v_clean.answers else existing.answers end,
      qty            = case when p_pay is not null then v_qty else existing.qty end,
      payment_status = case when p_pay is not null then 'pending' else existing.payment_status end,
      pay_reference  = case when p_pay is not null then p_pay->>'reference' else existing.pay_reference end,
      amount         = case when p_pay is not null then (p_pay->>'amount')::integer else existing.amount end,
      commission     = case when p_pay is not null then (p_pay->>'commission')::integer else existing.commission end,
      updated_at     = now()
    where id = existing.id returning id into v_id;
  else
    insert into event_rsvps (event_id, user_id, guest_name, guest_email, guest_phone, status, answers, qty, payment_status, pay_reference, amount, commission)
    values (p_event, p_user, nullif(v_name, ''), nullif(v_email, ''), nullif(v_phone, ''),
      case when p_pay is not null then 'pending' else p_status end,
      nullif(v_clean.answers, '{}'::jsonb), v_qty,
      case when p_pay is not null then 'pending' else 'none' end,
      p_pay->>'reference', (p_pay->>'amount')::integer, (p_pay->>'commission')::integer)
    returning id into v_id;
  end if;

  -- let the organiser know someone is coming
  if p_pay is null and p_status = 'interested' and (existing.id is null or existing.status <> 'interested') and e.organizer_id is distinct from p_user then
    begin
      insert into notifications (user_id, type, title, body, icon, link)
      values (e.organizer_id, 'rsvp', left('New RSVP · ' || e.title, 120),
        coalesce((select coalesce(nullif(full_name, ''), username) from profiles where id = p_user), nullif(v_name, ''), 'Someone') || ' is going.',
        '', '/pass/' || e.slug);
    exception when others then null;
    end;
  end if;

  return jsonb_build_object('success', true, 'id', v_id,
    'status', (select status from event_rsvps where id = v_id),
    'payment_status', (select payment_status from event_rsvps where id = v_id));
end $$;
revoke execute on function public.event_rsvp_core(uuid, uuid, text, jsonb, jsonb, integer, jsonb) from public, anon, authenticated;

-- RSVP from the app (signed in or as a guest). Paid-in-app tickets go through /api/event-payments.
create or replace function public.event_register(p_event uuid, p_status text default 'interested', p_answers jsonb default '{}'::jsonb, p_guest jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return event_rsvp_core(p_event, auth.uid(), p_status, p_answers, p_guest, 1, null);
end $$;
grant execute on function public.event_register(uuid, text, jsonb, jsonb) to anon, authenticated;

-- Server only: hold places while the buyer pays on Paystack.
create or replace function public.event_hold_paid(p_event uuid, p_user uuid, p_guest jsonb, p_answers jsonb, p_qty integer, p_reference text, p_amount integer, p_commission integer)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  return event_rsvp_core(p_event, p_user, 'interested', p_answers, p_guest, p_qty,
    jsonb_build_object('reference', p_reference, 'amount', p_amount, 'commission', p_commission));
end $$;
revoke execute on function public.event_hold_paid(uuid, uuid, jsonb, jsonb, integer, text, integer, integer) from public, anon, authenticated;

-- Server only: Paystack confirmed the charge. Idempotent.
create or replace function public.event_mark_paid(p_reference text, p_amount integer, p_channel text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  e events;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from event_rsvps where pay_reference = p_reference for update;
  if r.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if r.payment_status = 'paid' then return jsonb_build_object('success', true, 'id', r.id, 'already', true); end if;
  if p_amount <> r.amount then return jsonb_build_object('success', false, 'reason', 'amount_mismatch'); end if;
  update event_rsvps set status = 'interested', payment_status = 'paid', has_paid = true, paid_at = now(),
    organizer_confirmed = true, updated_at = now() where id = r.id;
  select * into e from events where id = r.event_id;
  begin
    insert into notifications (user_id, type, title, body, icon, link) values
      (e.organizer_id, 'payment', left('Ticket sold · ' || e.title, 120),
        '₦' || to_char(r.amount, 'FM999,999,999') || ' for ' || r.qty || case when r.qty = 1 then ' ticket' else ' tickets' end || '. It settles to your bank through Paystack.', '', '/pass/' || e.slug);
    if r.user_id is not null then
      insert into notifications (user_id, type, title, body, icon, link) values
        (r.user_id, 'payment', left('You''re in · ' || e.title, 120), 'Payment confirmed. Your pass is ready.', '', '/pass/' || e.slug || '/ticket');
    end if;
  exception when others then null;
  end;
  return jsonb_build_object('success', true, 'id', r.id);
end $$;
revoke execute on function public.event_mark_paid(text, integer, text) from public, anon, authenticated;

-- Server only: Paystack says the charge failed or was abandoned.
create or replace function public.event_mark_failed(p_reference text)
returns void language sql security definer set search_path = public as $$
  update event_rsvps set payment_status = 'failed', status = case when status = 'pending' then 'maybe' else status end, updated_at = now()
   where pay_reference = p_reference and payment_status = 'pending' and coalesce(auth.role(), '') = 'service_role'
$$;
revoke execute on function public.event_mark_failed(text) from public, anon, authenticated;

-- Who's coming, without anyone's contact details
create or replace function public.event_public_stats(p_event uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'going', coalesce(sum(r.qty) filter (where r.status = 'interested'), 0),
    'maybe', count(*) filter (where r.status = 'maybe'),
    'left', case when e.max_capacity is null then null else greatest(0, e.max_capacity - event_places_taken(e.id)) end,
    'faces', coalesce((select jsonb_agg(jsonb_build_object('name', split_part(coalesce(nullif(p.full_name, ''), p.username, 'Guest'), ' ', 1), 'avatar_url', nullif(p.avatar_url, '')))
       from (select user_id from event_rsvps where event_id = e.id and status = 'interested' and user_id is not null order by created_at desc limit 6) x
       join profiles p on p.id = x.user_id), '[]'::jsonb))
  from events e left join event_rsvps r on r.event_id = e.id
  where e.id = p_event and e.status = 'published' and e.kind = 'event'
  group by e.id
$$;
grant execute on function public.event_public_stats(uuid) to anon, authenticated;

-- A pass, for whoever holds its link (the id is unguessable). Guests get theirs this way.
create or replace function public.event_ticket(p_rsvp uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', r.id, 'event_id', r.event_id, 'status', r.status, 'qty', r.qty, 'payment_status', r.payment_status,
    'has_paid', r.has_paid, 'organizer_confirmed', r.organizer_confirmed, 'checked_in_at', r.checked_in_at, 'amount', r.amount,
    'name', coalesce(nullif(r.guest_name, ''), nullif(p.full_name, ''), p.username, 'Guest'), 'user_id', r.user_id, 'slug', e.slug)
  from event_rsvps r join events e on e.id = r.event_id left join profiles p on p.id = r.user_id
  where r.id = p_rsvp
$$;
grant execute on function public.event_ticket(uuid) to anon, authenticated;

-- The organiser scans a pass at the door
create or replace function public.event_check_in(p_rsvp uuid, p_undo boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  v_before timestamptz;
begin
  select * into r from event_rsvps where id = p_rsvp for update;
  if r.id is null or not exists (select 1 from events where id = r.event_id and organizer_id = auth.uid()) then
    return jsonb_build_object('success', false, 'reason', 'not_allowed');
  end if;
  v_before := r.checked_in_at;
  update event_rsvps set checked_in_at = case when p_undo then null else coalesce(checked_in_at, now()) end where id = r.id;
  return jsonb_build_object('success', true, 'already', v_before is not null and not p_undo, 'checked_in_at', case when p_undo then null else coalesce(v_before, now()) end);
end $$;
grant execute on function public.event_check_in(uuid, boolean) to authenticated;

-- Notifications for RSVPs and payments
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand', 'event'
)) not valid;
