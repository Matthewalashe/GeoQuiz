-- ═══════════════════════════════════════════════════════════════
-- 25 November 2026. Safe to re-run. Ticket types and promo codes.
--  1. Ticket types: an event sold on Wanda can have several (Regular, VIP, Table for 4, Early bird…),
--     each with its own price, how many there are, what's included and a colour tag. The buyer's pass
--     says which one they hold. A ticket type can be free (price 0).
--  2. Promo codes: the organiser makes codes for a free ticket, a % off or ₦ off each ticket, with a
--     use limit, an end date and the ticket types they work on. A code that brings the total to ₦0
--     issues the ticket straight away, with no payment.
--  The price is always worked out here (event_quote), never trusted from the app.
-- ═══════════════════════════════════════════════════════════════

alter table public.events add column if not exists ticket_types jsonb not null default '[]'::jsonb;
-- [{ "id": "vip", "name": "VIP", "price": 50000, "qty": 100, "about": "Front rows, a drink", "tag": "gold" }]

alter table public.event_rsvps add column if not exists ticket_type text;
alter table public.event_rsvps add column if not exists ticket_name text;
alter table public.event_rsvps add column if not exists ticket_tag text;
alter table public.event_rsvps add column if not exists promo_code text;
alter table public.event_rsvps add column if not exists discount integer not null default 0;
create index if not exists event_rsvps_ticket on public.event_rsvps (event_id, ticket_type);
create index if not exists event_rsvps_promo on public.event_rsvps (event_id, promo_code) where promo_code is not null;

-- guests and attendees can't write their ticket type or discount themselves (only the server does)
create or replace function public.guard_rsvp_ticket() returns trigger language plpgsql as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    new.ticket_type := null; new.ticket_name := null; new.ticket_tag := null; new.promo_code := null; new.discount := 0;
  else
    new.ticket_type := old.ticket_type; new.ticket_name := old.ticket_name; new.ticket_tag := old.ticket_tag;
    new.promo_code := old.promo_code; new.discount := old.discount;
  end if;
  return new;
end $$;
drop trigger if exists guard_rsvp_ticket on public.event_rsvps;
create trigger guard_rsvp_ticket before insert or update on public.event_rsvps for each row execute function public.guard_rsvp_ticket();

-- ── Promo codes ──
create table if not exists public.event_promo_codes (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.events(id) on delete cascade,
  code         text not null check (code ~ '^[A-Z0-9-]{3,24}$'),
  kind         text not null check (kind in ('free', 'percent', 'amount')),
  value        integer not null default 0 check (value >= 0),
  max_uses     integer check (max_uses is null or max_uses > 0),   -- tickets, not checkouts
  ticket_types text[],                                             -- null: every ticket type
  expires_at   timestamptz,
  active       boolean not null default true,
  note         text check (char_length(note) <= 120),
  created_by   uuid default auth.uid(),
  created_at   timestamptz not null default now(),
  unique (event_id, code),
  check (kind <> 'percent' or value between 1 and 100)
);
alter table public.event_promo_codes enable row level security;
drop policy if exists "event team manages promo codes" on public.event_promo_codes;
create policy "event team manages promo codes" on public.event_promo_codes for all to authenticated
  using (public.is_event_staff(event_id, 'admin')) with check (public.is_event_staff(event_id, 'admin'));

-- tickets bought with a code (paid, or held while paying for 30 minutes)
create or replace function public.event_promo_used(p_event uuid, p_code text, p_except uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty), 0)::integer from event_rsvps
   where event_id = p_event and promo_code = p_code and (p_except is null or id <> p_except)
     and (payment_status = 'paid' or (status = 'pending' and payment_status = 'pending' and updated_at > now() - interval '30 minutes'))
$$;
revoke execute on function public.event_promo_used(uuid, text, uuid) from public, anon;
grant execute on function public.event_promo_used(uuid, text, uuid) to authenticated;

-- places taken of one ticket type
create or replace function public.event_type_taken(p_event uuid, p_type text, p_except uuid default null)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty), 0)::integer from event_rsvps
   where event_id = p_event and ticket_type = p_type and (p_except is null or id <> p_except)
     and (status = 'interested' or (status = 'pending' and payment_status = 'pending' and updated_at > now() - interval '30 minutes'))
$$;

-- ── The price: ticket type × how many, less the code. Anyone can ask (it shows the total before paying). ──
create or replace function public.event_quote(p_event uuid, p_ticket text default null, p_qty integer default 1, p_code text default null, p_user uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  e events;
  t jsonb;
  pc event_promo_codes;
  v_qty integer := greatest(1, least(coalesce(p_qty, 1), 10));
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_unit integer;
  v_sub integer;
  v_disc integer := 0;
  v_left integer;
  v_mine uuid;
begin
  select * into e from events where id = p_event;
  if e.id is null or e.status <> 'published' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  -- someone signed in may be replacing their own unpaid hold: it doesn't count against the limits
  if p_user is not null and coalesce(auth.role(), '') = 'service_role' then
    select id into v_mine from event_rsvps where event_id = p_event and user_id = p_user;
  end if;

  if jsonb_array_length(coalesce(e.ticket_types, '[]'::jsonb)) > 0 then
    select x into t from jsonb_array_elements(e.ticket_types) x where x->>'id' = p_ticket;
    if t is null then return jsonb_build_object('ok', false, 'reason', 'pick_ticket'); end if;
    v_unit := greatest(0, coalesce((t->>'price')::integer, 0));
    if (t->>'qty') is not null then
      v_left := greatest(0, (t->>'qty')::integer - event_type_taken(p_event, p_ticket, v_mine));
      if v_left < v_qty then return jsonb_build_object('ok', false, 'reason', 'sold_out', 'left', v_left, 'ticket', t->>'name'); end if;
    end if;
  else
    v_unit := greatest(0, coalesce(event_price(e), 0));
  end if;
  v_sub := v_unit * v_qty;

  if v_code <> '' then
    select * into pc from event_promo_codes where event_id = p_event and code = v_code;
    if pc.id is null or not pc.active then return jsonb_build_object('ok', false, 'reason', 'bad_code'); end if;
    if pc.expires_at is not null and pc.expires_at < now() then return jsonb_build_object('ok', false, 'reason', 'code_expired'); end if;
    if pc.ticket_types is not null and cardinality(pc.ticket_types) > 0 and not (coalesce(p_ticket, '') = any(pc.ticket_types)) then
      return jsonb_build_object('ok', false, 'reason', 'code_not_for_ticket');
    end if;
    if pc.max_uses is not null and event_promo_used(p_event, pc.code, v_mine) + v_qty > pc.max_uses then
      return jsonb_build_object('ok', false, 'reason', 'code_used_up', 'left', greatest(0, pc.max_uses - event_promo_used(p_event, pc.code, v_mine)));
    end if;
    v_disc := case pc.kind
      when 'free' then v_sub
      when 'percent' then round(v_sub * pc.value / 100.0)::integer
      else least(v_sub, pc.value * v_qty) end;
  end if;

  return jsonb_build_object('ok', true, 'unit', v_unit, 'qty', v_qty, 'subtotal', v_sub, 'discount', v_disc, 'amount', v_sub - v_disc,
    'ticket', case when t is null then null else jsonb_build_object('id', t->>'id', 'name', t->>'name', 'tag', t->>'tag') end,
    'code', case when pc.id is null then null else jsonb_build_object('code', pc.code, 'kind', pc.kind, 'value', pc.value) end,
    'left', v_left);
end $$;
grant execute on function public.event_quote(uuid, text, integer, text, uuid) to anon, authenticated;

-- ── Server only: hold the places at the quoted price. A ₦0 total is issued at once (free ticket). ──
create or replace function public.event_hold_ticket(p_event uuid, p_user uuid, p_guest jsonb, p_answers jsonb, p_qty integer,
  p_ticket text, p_code text, p_reference text, p_commission_pct numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  q jsonb;
  res jsonb;
  v_amount integer;
  v_comm integer;
  v_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  -- one buyer at a time per event, so ticket-type limits and code limits hold
  perform 1 from events where id = p_event for update;
  q := event_quote(p_event, p_ticket, p_qty, p_code, p_user);
  if not coalesce((q->>'ok')::boolean, false) then return jsonb_build_object('success', false) || q; end if;
  v_amount := (q->>'amount')::integer;
  if v_amount > 0 and v_amount < 100 then return jsonb_build_object('success', false, 'reason', 'too_small'); end if;
  v_comm := round(v_amount * coalesce(p_commission_pct, 0) / 100.0)::integer;

  res := event_rsvp_core(p_event, p_user, 'interested', p_answers, p_guest, (q->>'qty')::integer,
    jsonb_build_object('reference', p_reference, 'amount', v_amount, 'commission', v_comm));
  if not coalesce((res->>'success')::boolean, false) or res->>'id' is null then return res; end if;
  v_id := (res->>'id')::uuid;
  insert into event_pay_refs (reference, rsvp_id, amount) values (p_reference, v_id, v_amount) on conflict (reference) do nothing;
  update event_rsvps set ticket_type = q->'ticket'->>'id', ticket_name = q->'ticket'->>'name', ticket_tag = q->'ticket'->>'tag',
    promo_code = q->'code'->>'code', discount = coalesce((q->>'discount')::integer, 0) where id = v_id;

  if v_amount = 0 then
    perform event_mark_paid(p_reference, 0, 'free');
    return res || jsonb_build_object('amount', 0, 'free', true);
  end if;
  return res || jsonb_build_object('amount', v_amount, 'commission', v_comm, 'free', false);
end $$;
revoke execute on function public.event_hold_ticket(uuid, uuid, jsonb, jsonb, integer, text, text, text, numeric) from public, anon, authenticated;

-- ── Confirmed: now says which ticket, and free tickets read as free ──
create or replace function public.event_mark_paid(p_reference text, p_amount integer, p_channel text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  e events;
  ref event_pay_refs;
  v_amount integer;
  v_what text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into ref from event_pay_refs where reference = p_reference;
  if ref.reference is not null then
    select * into r from event_rsvps where id = ref.rsvp_id for update;
  else
    select * into r from event_rsvps where pay_reference = p_reference for update;
  end if;
  if r.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  v_amount := coalesce(ref.amount, r.amount);
  if p_amount <> v_amount then return jsonb_build_object('success', false, 'reason', 'amount_mismatch'); end if;
  select * into e from events where id = r.event_id;

  if r.payment_status = 'paid' then
    if r.pay_reference is distinct from p_reference then
      begin
        insert into notifications (user_id, type, title, body, icon, link)
        select p.id, 'payment', left('Paid twice · ' || e.title, 120),
               'A ticket was paid for twice (' || p_reference || ', ₦' || to_char(p_amount, 'FM999,999,999') || '). Refund the extra payment.', '', '/admin'
          from profiles p where lower(coalesce(p.role, '')) = 'admin';
      exception when others then null;
      end;
      return jsonb_build_object('success', true, 'id', r.id, 'already', true, 'duplicate', true);
    end if;
    return jsonb_build_object('success', true, 'id', r.id, 'already', true);
  end if;

  update event_rsvps set status = 'interested', payment_status = 'paid', has_paid = true, paid_at = now(),
    organizer_confirmed = true, pay_reference = p_reference, amount = v_amount, updated_at = now() where id = r.id;
  v_what := r.qty || ' ' || coalesce(r.ticket_name || ' ', '') || case when r.qty = 1 then 'ticket' else 'tickets' end;
  begin
    insert into notifications (user_id, type, title, body, icon, link) values
      (e.organizer_id, 'payment',
        left(case when v_amount = 0 then 'Free ticket · ' else 'Ticket sold · ' end || e.title, 120),
        case when v_amount = 0
          then v_what || ' given out' || coalesce(' with the code ' || r.promo_code, '') || '.'
          else '₦' || to_char(v_amount, 'FM999,999,999') || ' for ' || v_what || coalesce(' (code ' || r.promo_code || ')', '') || '. It settles to your bank.' end,
        '', '/pass/' || e.slug);
    if r.user_id is not null then
      insert into notifications (user_id, type, title, body, icon, link) values
        (r.user_id, 'payment', left('You''re in · ' || e.title, 120),
          case when v_amount = 0 then 'Your free ' || coalesce(r.ticket_name || ' ', '') || 'pass is ready.' else 'Payment confirmed. Your ' || coalesce(r.ticket_name || ' ', '') || 'pass is ready.' end,
          '', '/pass/' || e.slug || '/ticket');
    end if;
  exception when others then null;
  end;
  return jsonb_build_object('success', true, 'id', r.id);
end $$;
revoke execute on function public.event_mark_paid(text, integer, text) from public, anon, authenticated;

-- ── The pass shows the ticket type and the code ──
create or replace function public.event_ticket(p_rsvp uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', r.id, 'event_id', r.event_id, 'status', r.status, 'qty', r.qty, 'payment_status', r.payment_status,
    'has_paid', r.has_paid, 'organizer_confirmed', r.organizer_confirmed, 'checked_in_at', r.checked_in_at, 'approval_status', r.approval_status, 'amount', r.amount,
    'name', coalesce(nullif(r.guest_name, ''), nullif(p.full_name, ''), p.username, 'Guest'), 'user_id', r.user_id, 'slug', e.slug,
    'ticket_type', r.ticket_type, 'ticket_name', r.ticket_name, 'ticket_tag', r.ticket_tag, 'promo_code', r.promo_code, 'discount', r.discount)
  from event_rsvps r join events e on e.id = r.event_id left join profiles p on p.id = r.user_id
  where r.id = p_rsvp
$$;
grant execute on function public.event_ticket(uuid) to anon, authenticated;

-- ── How many of each ticket type are left (for the event page) ──
create or replace function public.event_types_left(p_event uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(x->>'id', greatest(0, (x->>'qty')::integer - event_type_taken(p_event, x->>'id'))), '{}'::jsonb)
    from events e, jsonb_array_elements(coalesce(e.ticket_types, '[]'::jsonb)) x
   where e.id = p_event and e.status = 'published' and (x->>'qty') is not null
$$;
grant execute on function public.event_types_left(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
