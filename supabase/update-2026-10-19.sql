-- ═══════════════════════════════════════════════════════════════
-- Update for 19 October 2026. Run after update-2026-10-18.sql. Safe to re-run.
--   1. Phone notifications: called on Vercel directly (not through Cloudflare), a one-minute
--      sweep resends any that didn't go out, and a "send me a test" for the Notifications page
--   2. Places Wanda seeded that a Wanda user already lists: linked to that shop (no "claim it")
--   3. Bookings paid on Wanda (Paystack, straight to the host's bank)
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Phone notifications ──
create or replace function public.push_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.pushed_at is null and exists (select 1 from push_subscriptions where user_id = new.user_id) then
    perform net.http_post(
      url := 'https://geoquiz-lagos.vercel.app/api/notify',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type": "application/json", "User-Agent": "WandaPush/1.0"}'::jsonb,
      timeout_milliseconds := 8000);
  end if;
  return new;
exception when others then return new;
end $$;

-- anything that didn't go out in the first minute is tried again (the endpoint sends each once)
create or replace function public.push_sweep() returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare r record; n integer := 0;
begin
  for r in select n2.id from notifications n2
            where n2.pushed_at is null and n2.created_at > now() - interval '12 minutes' and n2.created_at < now() - interval '40 seconds'
              and exists (select 1 from push_subscriptions s where s.user_id = n2.user_id)
            order by n2.created_at limit 100 loop
    perform net.http_post(url := 'https://geoquiz-lagos.vercel.app/api/notify', body := jsonb_build_object('id', r.id),
      headers := '{"Content-Type": "application/json", "User-Agent": "WandaPush/1.0"}'::jsonb, timeout_milliseconds := 8000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.push_sweep() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'wanda-push-sweep';
select cron.schedule('wanda-push-sweep', '* * * * *', 'select public.push_sweep()');

-- "Send me a test": how many devices are subscribed, and a notification to see it arrive
create or replace function public.push_test() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  if auth.uid() is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select count(*) into v_n from push_subscriptions where user_id = auth.uid();
  insert into notifications (user_id, type, title, body, link)
  values (auth.uid(), 'info', 'Notifications are working', 'You’ll get likes, replies, messages and payments here, even when Wanda is closed.', '/notifications');
  return jsonb_build_object('success', true, 'devices', v_n);
end $$;
grant execute on function public.push_test() to authenticated;

-- ── 2. Seeded places that a Wanda user already lists ──
-- The same place: the same name (ignoring case, spaces and punctuation) close by or in the same area,
-- or one name inside the other ("Mama Put" / "Mama Put Yaba") when they're close or in the same area.
create or replace function public.place_norm(p text) returns text language sql immutable as $$
  select regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g')
$$;

create or replace function public.place_same(c_name text, c_area text, c_lat double precision, c_lng double precision, b_name text, b_area text, b_lat double precision, b_lng double precision)
returns boolean language sql immutable as $$
  select case
    when length(place_norm(c_name)) < 4 or length(place_norm(b_name)) < 4 then false
    when place_norm(c_name) = place_norm(b_name) then
      lower(coalesce(c_area, '')) = lower(coalesce(b_area, '')) or c_lat is null or b_lat is null
      or (abs(b_lat - c_lat) < 0.01 and abs(b_lng - c_lng) < 0.01)
    when least(length(place_norm(c_name)), length(place_norm(b_name))) >= 6
         and (position(place_norm(c_name) in place_norm(b_name)) > 0 or position(place_norm(b_name) in place_norm(c_name)) > 0) then
      (c_lat is not null and b_lat is not null and abs(b_lat - c_lat) < 0.01 and abs(b_lng - c_lng) < 0.01)
      or (coalesce(c_area, '') <> '' and lower(c_area) = lower(coalesce(b_area, '')))
    else false end
$$;

create or replace function public.place_business_match(p_place text) returns uuid
language sql stable security definer set search_path = public as $$
  select b.id from cms_listings c join business_listings b
      on place_same(c.name, c.area, c.lat::double precision, c.lng::double precision, b.name, b.area, b.lat::double precision, b.lng::double precision)
   where c.id = p_place and b.status = 'approved'
   order by b.created_at limit 1
$$;
grant execute on function public.place_business_match(text) to anon, authenticated;

-- link the ones that already exist (their old links forward to the shop)
update cms_listings c set claimed_listing_id = m.bid, claimed_at = now(), status = 'archived'
  from (select id, public.place_business_match(id) bid from cms_listings where status = 'published' and claimed_listing_id is null) m
 where c.id = m.id and m.bid is not null;

-- and keep it that way: when a shop is approved, a seeded place with its name steps aside
create or replace function public.reconcile_place_with_shop() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    update cms_listings c set claimed_listing_id = new.id, claimed_at = now(), status = 'archived'
     where c.status = 'published' and c.claimed_listing_id is null
       and place_same(c.name, c.area, c.lat::double precision, c.lng::double precision, new.name, new.area, new.lat::double precision, new.lng::double precision);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists trg_reconcile_place_with_shop on public.business_listings;
create trigger trg_reconcile_place_with_shop after insert or update of status on public.business_listings
  for each row execute function public.reconcile_place_with_shop();

-- ── 3. Bookings paid on Wanda ──
alter table public.booking_pages add column if not exists pay_online boolean not null default false;
alter table public.bookings add column if not exists payment_status text not null default 'none';
alter table public.bookings add column if not exists pay_reference text unique;
alter table public.bookings add column if not exists amount integer;
alter table public.bookings add column if not exists commission integer;
alter table public.bookings add column if not exists paid_at timestamptz;
alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check check (status in ('confirmed', 'cancelled', 'pending_payment'));
alter table public.bookings drop constraint if exists bookings_payment_status_check;
alter table public.bookings add constraint bookings_payment_status_check check (payment_status in ('none', 'pending', 'paid', 'failed'));

-- busy times count bookings waiting for payment (for 30 minutes)
create or replace function public.booking_busy(p_page uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('s', b.starts_at - make_interval(mins => p.buffer_min), 'e', b.ends_at + make_interval(mins => p.buffer_min))), '[]'::jsonb)
    from bookings b join booking_pages p on p.id = b.page_id
   where b.page_id = p_page and b.starts_at < p_to and b.ends_at > p_from
     and (b.status = 'confirmed' or (b.status = 'pending_payment' and b.created_at > now() - interval '30 minutes'))
$$;

-- one place where a booking is made (free, pay later, or held while paying)
create or replace function public.booking_core(p_page uuid, p_user uuid, p_start timestamptz, p_guest jsonb, p_answers jsonb, p_note text, p_pay jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p booking_pages; v_end timestamptz; v_local timestamp; v_dow text; ok boolean := false; rng jsonb;
  v_name text; v_email text; v_phone text; v_clean record; v_id uuid; v_when text;
begin
  select * into p from booking_pages where id = p_page and active;
  if p.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if p.owner_id = p_user then return jsonb_build_object('success', false, 'reason', 'own_page'); end if;
  if p_pay is null and p.pay_online and coalesce(p.price, 0) > 0 then return jsonb_build_object('success', false, 'reason', 'payment_required'); end if;
  v_end := p_start + make_interval(mins => p.duration_min);
  if p_start < now() + make_interval(hours => p.notice_hours) then return jsonb_build_object('success', false, 'reason', 'too_soon'); end if;
  if p_start > now() + make_interval(days => p.days_ahead) then return jsonb_build_object('success', false, 'reason', 'too_far'); end if;
  v_local := p_start at time zone 'Africa/Lagos';
  v_dow := extract(dow from v_local)::text;
  for rng in select * from jsonb_array_elements(coalesce(p.availability->v_dow, '[]'::jsonb)) loop
    if v_local::time >= (rng->>0)::time and (v_local + make_interval(mins => p.duration_min))::time <= (rng->>1)::time
       and (v_local + make_interval(mins => p.duration_min))::date = v_local::date then ok := true; end if;
  end loop;
  if not ok then return jsonb_build_object('success', false, 'reason', 'outside_hours'); end if;

  if p_user is null then
    v_name := left(btrim(coalesce(p_guest->>'name', '')), 60);
    v_email := lower(left(btrim(coalesce(p_guest->>'email', '')), 120));
    v_phone := left(btrim(coalesce(p_guest->>'phone', '')), 30);
    if length(v_name) < 2 then return jsonb_build_object('success', false, 'reason', 'name_required'); end if;
    if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('success', false, 'reason', 'bad_email'); end if;
  else
    v_name := coalesce(nullif(left(btrim(coalesce(p_guest->>'name', '')), 60), ''), display_name(p_user));
    v_email := nullif(lower(left(btrim(coalesce(p_guest->>'email', '')), 120)), '');
    v_phone := nullif(left(btrim(coalesce(p_guest->>'phone', '')), 30), '');
  end if;
  select * into v_clean from event_clean_answers(p.questions, p_answers);
  if v_clean.missing is not null then return jsonb_build_object('success', false, 'reason', 'missing_answer', 'field', v_clean.missing); end if;
  if v_clean.ineligible is not null then return jsonb_build_object('success', false, 'reason', 'ineligible', 'message', v_clean.ineligible); end if;

  perform pg_advisory_xact_lock(hashtext(p.id::text));
  if exists (select 1 from bookings b where b.page_id = p.id
              and (b.status = 'confirmed' or (b.status = 'pending_payment' and b.created_at > now() - interval '30 minutes'))
              and b.starts_at - make_interval(mins => p.buffer_min) < v_end and b.ends_at + make_interval(mins => p.buffer_min) > p_start) then
    return jsonb_build_object('success', false, 'reason', 'taken');
  end if;
  insert into bookings (page_id, owner_id, user_id, name, email, phone, starts_at, ends_at, answers, note, status, payment_status, pay_reference, amount, commission)
  values (p.id, p.owner_id, p_user, v_name, nullif(v_email, ''), nullif(v_phone, ''), p_start, v_end, nullif(v_clean.answers, '{}'::jsonb), nullif(left(btrim(coalesce(p_note, '')), 500), ''),
          case when p_pay is null then 'confirmed' else 'pending_payment' end, case when p_pay is null then 'none' else 'pending' end,
          p_pay->>'reference', (p_pay->>'amount')::integer, (p_pay->>'commission')::integer)
  returning id into v_id;
  if p_pay is null then
    v_when := to_char(v_local, 'FMDy FMDD Mon, FMHH12:MI AM');
    begin
      insert into notifications (user_id, type, title, body, link)
      values (p.owner_id, 'event', left('New booking: ' || p.title, 120), v_name || ' · ' || v_when, '/dashboard?tab=events');
      if p_user is not null then
        insert into notifications (user_id, type, title, body, link)
        values (p_user, 'event', left('Booked: ' || p.title, 120), v_when || coalesce(' · ' || p.location, ''), '/book/' || p.slug || '?b=' || v_id);
      end if;
    exception when others then null; end;
  end if;
  return jsonb_build_object('success', true, 'id', v_id, 'starts_at', p_start, 'ends_at', v_end, 'email', v_email);
end $$;
revoke execute on function public.booking_core(uuid, uuid, timestamptz, jsonb, jsonb, text, jsonb) from public, anon, authenticated;

create or replace function public.book_slot(p_page uuid, p_start timestamptz, p_guest jsonb default null, p_answers jsonb default '{}'::jsonb, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return booking_core(p_page, auth.uid(), p_start, p_guest, p_answers, p_note, null);
end $$;
grant execute on function public.book_slot(uuid, timestamptz, jsonb, jsonb, text) to anon, authenticated;

-- server only: hold the slot while the person pays on Paystack
create or replace function public.booking_hold_paid(p_page uuid, p_user uuid, p_start timestamptz, p_guest jsonb, p_answers jsonb, p_note text, p_reference text, p_amount integer, p_commission integer)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return booking_core(p_page, p_user, p_start, p_guest, p_answers, p_note, jsonb_build_object('reference', p_reference, 'amount', p_amount, 'commission', p_commission));
end $$;
revoke execute on function public.booking_hold_paid(uuid, uuid, timestamptz, jsonb, jsonb, text, text, integer, integer) from public, anon, authenticated;

create or replace function public.booking_mark_paid(p_reference text, p_amount integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b bookings; p booking_pages; v_when text;
begin
  select * into b from bookings where pay_reference = p_reference for update;
  if b.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if b.payment_status = 'paid' then return jsonb_build_object('success', true, 'id', b.id, 'already', true); end if;
  if p_amount < coalesce(b.amount, 0) then return jsonb_build_object('success', false, 'reason', 'amount_mismatch'); end if;
  update bookings set status = 'confirmed', payment_status = 'paid', paid_at = now() where id = b.id;
  select * into p from booking_pages where id = b.page_id;
  v_when := to_char(b.starts_at at time zone 'Africa/Lagos', 'FMDy FMDD Mon, FMHH12:MI AM');
  begin
    insert into notifications (user_id, type, title, body, link)
    values (b.owner_id, 'payment', left('New paid booking: ' || p.title, 120), b.name || ' · ' || v_when || ' · paid', '/dashboard?tab=events');
    if b.user_id is not null then
      insert into notifications (user_id, type, title, body, link)
      values (b.user_id, 'event', left('Booked and paid: ' || p.title, 120), v_when || coalesce(' · ' || p.location, ''), '/book/' || p.slug || '?b=' || b.id);
    end if;
  exception when others then null; end;
  return jsonb_build_object('success', true, 'id', b.id, 'slug', p.slug);
end $$;
revoke execute on function public.booking_mark_paid(text, integer) from public, anon, authenticated;

create or replace function public.booking_mark_failed(p_reference text)
returns void language sql security definer set search_path = public as $$
  update bookings set status = 'cancelled', payment_status = 'failed', cancelled_by = 'payment' where pay_reference = p_reference and payment_status = 'pending'
$$;
revoke execute on function public.booking_mark_failed(text) from public, anon, authenticated;

create or replace function public.booking_get(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', b.id, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'status', b.status, 'name', b.name, 'payment_status', b.payment_status, 'amount', b.amount,
           'title', p.title, 'slug', p.slug, 'location', p.location, 'location_type', p.location_type, 'host', display_name(p.owner_id), 'owner_id', p.owner_id)
    from bookings b join booking_pages p on p.id = b.page_id where b.id = p_id
$$;
grant execute on function public.booking_get(uuid) to anon, authenticated;

-- ═══════════════════════════════════════════════════════════════
-- 4. Events: waitlist when full, a scheduled price change, and the guest details organisers want
-- ═══════════════════════════════════════════════════════════════
alter table public.events add column if not exists allow_waitlist boolean not null default false;
alter table public.events add column if not exists price_change jsonb;          -- { price, from }: early bird ends / late price starts
alter table public.events add column if not exists collect jsonb not null default '{}'; -- { email: true, phone: true }
alter table public.event_rsvps add column if not exists waitlist boolean not null default false;

-- the price right now (a scheduled change applies from its date)
create or replace function public.event_price(e events) returns integer language sql stable as $$
  select case when (e).price_change is not null and ((e).price_change->>'from')::timestamptz <= now()
              then ((e).price_change->>'price')::integer else (e).price::integer end
$$;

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
  v_wait boolean := false;
begin
  select * into e from events where id = p_event;
  if e.id is null or e.status <> 'published' or e.kind <> 'event' then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if p_status not in ('interested', 'maybe', 'not_interested') then return jsonb_build_object('success', false, 'reason', 'bad_status'); end if;
  if coalesce(e.end_date, e.start_date) < now() - interval '1 day' then return jsonb_build_object('success', false, 'reason', 'ended'); end if;
  v_paid_event := e.pay_in_app and not coalesce(e.is_free, true);
  if p_user is null and length(v_name) < 2 then return jsonb_build_object('success', false, 'reason', 'name_required'); end if;
  -- the details the organiser asked us to collect
  if p_status = 'interested' and coalesce((e.collect->>'email')::boolean, false) and v_email = '' then return jsonb_build_object('success', false, 'reason', 'email_required'); end if;
  if p_status = 'interested' and coalesce((e.collect->>'phone')::boolean, false) and length(regexp_replace(v_phone, '\D', '', 'g')) < 7 then return jsonb_build_object('success', false, 'reason', 'phone_required'); end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('success', false, 'reason', 'bad_email'); end if;
  if p_pay is null and v_paid_event and p_status = 'interested' then return jsonb_build_object('success', false, 'reason', 'payment_required'); end if;
  if p_pay is null then v_qty := 1; end if;

  select * into v_clean from event_clean_answers(e.registration_fields, p_answers);
  if p_status = 'interested' and v_clean.missing is not null then
    return jsonb_build_object('success', false, 'reason', 'missing_answer', 'field', v_clean.missing);
  end if;
  -- the organiser's eligibility rules (age, allowed answers): stop here with their message
  if p_status = 'interested' and v_clean.ineligible is not null then
    return jsonb_build_object('success', false, 'reason', 'ineligible', 'message', v_clean.ineligible);
  end if;

  if p_user is not null then
    select * into existing from event_rsvps where event_id = p_event and user_id = p_user for update;
    if existing.payment_status = 'paid' and p_pay is not null then return jsonb_build_object('success', false, 'reason', 'already_paid', 'id', existing.id); end if;
  end if;

  if (p_status = 'interested' or p_pay is not null) and e.max_capacity is not null
     and event_places_taken(p_event, existing.id) + v_qty > e.max_capacity then
    -- full: join the waitlist when the organiser allows it (not for tickets paid up front)
    if p_pay is null and coalesce(e.allow_waitlist, false) and p_status = 'interested' then
      v_wait := true;
    else
      return jsonb_build_object('success', false, 'reason', 'full', 'left', greatest(0, e.max_capacity - event_places_taken(p_event, existing.id)));
    end if;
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
    values (p_event, p_user, case when p_user is null then nullif(v_name, '') end, nullif(v_email, ''), nullif(v_phone, ''),
      case when p_pay is not null then 'pending' else p_status end,
      nullif(v_clean.answers, '{}'::jsonb), v_qty,
      case when p_pay is not null then 'pending' else 'none' end,
      p_pay->>'reference', (p_pay->>'amount')::integer, (p_pay->>'commission')::integer)
    returning id into v_id;
  end if;

  if existing.id is not null and (v_email <> '' or v_phone <> '') then
    update event_rsvps set guest_email = coalesce(nullif(v_email, ''), guest_email), guest_phone = coalesce(nullif(v_phone, ''), guest_phone) where id = v_id;
  end if;
  if v_wait then
    perform set_config('wanda.review', '1', true);
    update event_rsvps set approval_status = 'pending', waitlist = true where id = v_id;
    perform set_config('wanda.review', '', true);
  end if;

  -- let the organiser know someone is coming
  if p_pay is null and p_status = 'interested' and (existing.id is null or existing.status <> 'interested') and e.organizer_id is distinct from p_user then
    begin
      insert into notifications (user_id, type, title, body, icon, link)
      values (e.organizer_id, 'rsvp', left('New RSVP · ' || e.title, 120),
        coalesce((select coalesce(nullif(full_name, ''), username) from profiles where id = p_user), nullif(v_name, ''), 'Someone') || case when v_wait then ' joined the waitlist.' when e.require_approval and not (e.pay_in_app and not coalesce(e.is_free, true)) then ' asked to join. Review it in My Events.' else ' is going.' end,
        '', '/pass/' || e.slug);
    exception when others then null;
    end;
  end if;

  return jsonb_build_object('success', true, 'id', v_id, 'waitlist', v_wait,
    'status', (select status from event_rsvps where id = v_id),
    'payment_status', (select payment_status from event_rsvps where id = v_id));
end $$;
revoke execute on function public.event_rsvp_core(uuid, uuid, text, jsonb, jsonb, integer, jsonb) from public, anon, authenticated;
