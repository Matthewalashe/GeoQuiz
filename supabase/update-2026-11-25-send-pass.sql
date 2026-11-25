-- ═══════════════════════════════════════════════════════════════
-- 25 November 2026. Safe to re-run. Run after update-2026-11-25-ticket-types.sql.
-- "Send a pass": the organiser (or a co-admin) gives a pass straight to someone (committee,
-- executives, speakers, press, sponsors) with a label on it. Nothing for them to fill in, no payment.
-- These complimentary passes don't use up the places sold to the public.
-- ═══════════════════════════════════════════════════════════════

alter table public.event_rsvps add column if not exists comp boolean not null default false;

-- guests can't make their own pass complimentary (only the organiser, through event_send_pass)
create or replace function public.guard_rsvp_ticket() returns trigger language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    new.ticket_type := null; new.ticket_name := null; new.ticket_tag := null; new.promo_code := null; new.discount := 0; new.comp := false;
  else
    new.ticket_type := old.ticket_type; new.ticket_name := old.ticket_name; new.ticket_tag := old.ticket_tag;
    new.promo_code := old.promo_code; new.discount := old.discount; new.comp := old.comp;
  end if;
  return new;
end $$;

-- places taken: complimentary passes sit outside the public capacity
create or replace function public.event_places_taken(p_event uuid, p_except uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty), 0)::integer from event_rsvps
   where event_id = p_event and (p_except is null or id <> p_except) and approval_status = 'approved' and not coalesce(comp, false)
     and (status = 'interested' or (status = 'pending' and payment_status = 'pending' and created_at > now() - interval '30 minutes'))
$$;

-- the organiser sends a pass
create or replace function public.event_send_pass(p_event uuid, p_name text, p_email text default null, p_phone text default null,
  p_label text default 'Complimentary', p_tag text default 'green', p_qty integer default 1)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  e events;
  v_name text := left(btrim(coalesce(p_name, '')), 60);
  v_email text := lower(left(btrim(coalesce(p_email, '')), 120));
  v_phone text := left(btrim(coalesce(p_phone, '')), 30);
  v_label text := left(coalesce(nullif(btrim(p_label), ''), 'Complimentary'), 30);
  v_qty integer := greatest(1, least(coalesce(p_qty, 1), 10));
  v_id uuid;
begin
  select * into e from events where id = p_event;
  if e.id is null or not public.is_event_staff(p_event, 'admin') then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  if e.status <> 'published' then return jsonb_build_object('success', false, 'reason', 'not_published'); end if;
  if length(v_name) < 2 then return jsonb_build_object('success', false, 'reason', 'name_required'); end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('success', false, 'reason', 'bad_email'); end if;
  if v_email = '' and length(regexp_replace(v_phone, '\D', '', 'g')) < 7 then return jsonb_build_object('success', false, 'reason', 'contact_required'); end if;
  -- the same person already has a pass from you: hand that one back
  if v_email <> '' then
    select id into v_id from event_rsvps where event_id = p_event and comp and lower(guest_email) = v_email and status = 'interested';
    if v_id is not null then return jsonb_build_object('success', true, 'id', v_id, 'already', true); end if;
  end if;

  perform set_config('wanda.review', '1', true);  -- approved at once, even where the host screens guests
  insert into event_rsvps (event_id, guest_name, guest_email, guest_phone, status, qty, payment_status, amount, commission,
    has_paid, paid_at, organizer_confirmed, ticket_type, ticket_name, ticket_tag, comp)
  values (p_event, v_name, nullif(v_email, ''), nullif(v_phone, ''), 'interested', v_qty, case when coalesce(e.is_free, true) then 'none' else 'paid' end, 0, 0,
    true, now(), true, 'comp', v_label, coalesce(nullif(p_tag, ''), 'green'), true)
  returning id into v_id;
  update event_rsvps set approval_status = 'approved', reviewed_at = now() where id = v_id;
  perform set_config('wanda.review', '', true);
  return jsonb_build_object('success', true, 'id', v_id);
end $$;
grant execute on function public.event_send_pass(uuid, text, text, text, text, text, integer) to authenticated;

-- the organiser takes a sent pass back
create or replace function public.event_cancel_pass(p_rsvp uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r event_rsvps;
begin
  select * into r from event_rsvps where id = p_rsvp;
  if r.id is null or not r.comp or not public.is_event_staff(r.event_id, 'admin') then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  update event_rsvps set status = 'not_interested', updated_at = now() where id = r.id;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_cancel_pass(uuid) to authenticated;

-- the pass knows it was sent
create or replace function public.event_ticket(p_rsvp uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', r.id, 'event_id', r.event_id, 'status', r.status, 'qty', r.qty, 'payment_status', r.payment_status,
    'has_paid', r.has_paid, 'organizer_confirmed', r.organizer_confirmed, 'checked_in_at', r.checked_in_at, 'approval_status', r.approval_status, 'amount', r.amount,
    'name', coalesce(nullif(r.guest_name, ''), nullif(p.full_name, ''), p.username, 'Guest'), 'user_id', r.user_id, 'slug', e.slug,
    'ticket_type', r.ticket_type, 'ticket_name', r.ticket_name, 'ticket_tag', r.ticket_tag, 'promo_code', r.promo_code, 'discount', r.discount, 'comp', r.comp)
  from event_rsvps r join events e on e.id = r.event_id left join profiles p on p.id = r.user_id
  where r.id = p_rsvp
$$;
grant execute on function public.event_ticket(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
