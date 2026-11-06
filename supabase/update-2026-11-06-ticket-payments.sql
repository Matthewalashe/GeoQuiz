-- ═══════════════════════════════════════════════════════════════
-- Ticket payments, tightened (6 November 2026). Safe to re-run.
--  1. Every payment reference is remembered (event_pay_refs). A signed-in buyer who tried twice
--     used to have their first reference replaced; a transfer for it that landed later matched
--     nothing and gave no ticket. Now any of their references confirms their ticket.
--  2. A second payment for a ticket that's already paid is flagged to the Wanda team (refund it),
--     not silently dropped.
--  3. Organisers are told their money settles through Flutterwave (it said Paystack).
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.event_pay_refs (
  reference  text primary key,
  rsvp_id    uuid not null references public.event_rsvps(id) on delete cascade,
  amount     integer not null,
  created_at timestamptz not null default now()
);
create index if not exists event_pay_refs_rsvp on public.event_pay_refs (rsvp_id);
alter table public.event_pay_refs enable row level security; -- server only: no policies

-- references already out there
insert into public.event_pay_refs (reference, rsvp_id, amount, created_at)
select pay_reference, id, coalesce(amount, 0), coalesce(updated_at, created_at)
  from public.event_rsvps where pay_reference is not null
on conflict (reference) do nothing;

-- Server only: hold places while the buyer pays, and remember the reference
create or replace function public.event_hold_paid(p_event uuid, p_user uuid, p_guest jsonb, p_answers jsonb, p_qty integer, p_reference text, p_amount integer, p_commission integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  res jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  res := event_rsvp_core(p_event, p_user, 'interested', p_answers, p_guest, p_qty,
    jsonb_build_object('reference', p_reference, 'amount', p_amount, 'commission', p_commission));
  if coalesce((res->>'success')::boolean, false) and res->>'id' is not null then
    insert into event_pay_refs (reference, rsvp_id, amount) values (p_reference, (res->>'id')::uuid, p_amount)
    on conflict (reference) do nothing;
  end if;
  return res;
end $$;
revoke execute on function public.event_hold_paid(uuid, uuid, jsonb, jsonb, integer, text, integer, integer) from public, anon, authenticated;

-- Server only: Flutterwave confirmed the charge. Idempotent. Any reference the ticket ever had counts.
create or replace function public.event_mark_paid(p_reference text, p_amount integer, p_channel text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r event_rsvps;
  e events;
  ref event_pay_refs;
  v_amount integer;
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
    -- the same payment again (webhook and app both confirming): fine. A different one: paid twice.
    if r.pay_reference is distinct from p_reference then
      begin
        insert into notifications (user_id, type, title, body, icon, link)
        select p.id, 'payment', left('Paid twice · ' || e.title, 120),
               'A ticket was paid for twice (' || p_reference || ', ₦' || to_char(p_amount, 'FM999,999,999') || '). Refund the extra payment in Flutterwave.', '', '/admin'
          from profiles p where lower(coalesce(p.role, '')) = 'admin';
      exception when others then null;
      end;
      return jsonb_build_object('success', true, 'id', r.id, 'already', true, 'duplicate', true);
    end if;
    return jsonb_build_object('success', true, 'id', r.id, 'already', true);
  end if;

  update event_rsvps set status = 'interested', payment_status = 'paid', has_paid = true, paid_at = now(),
    organizer_confirmed = true, pay_reference = p_reference, amount = v_amount, updated_at = now() where id = r.id;
  begin
    insert into notifications (user_id, type, title, body, icon, link) values
      (e.organizer_id, 'payment', left('Ticket sold · ' || e.title, 120),
        '₦' || to_char(v_amount, 'FM999,999,999') || ' for ' || r.qty || case when r.qty = 1 then ' ticket' else ' tickets' end || '. It settles to your bank through Flutterwave.', '', '/pass/' || e.slug);
    if r.user_id is not null then
      insert into notifications (user_id, type, title, body, icon, link) values
        (r.user_id, 'payment', left('You''re in · ' || e.title, 120), 'Payment confirmed. Your pass is ready.', '', '/pass/' || e.slug || '/ticket');
    end if;
  exception when others then null;
  end;
  return jsonb_build_object('success', true, 'id', r.id);
end $$;
revoke execute on function public.event_mark_paid(text, integer, text) from public, anon, authenticated;

-- Server only: the payment attempts on a ticket for this event by this buyer (newest first), so a
-- new attempt can first check whether an earlier one already went through or is still on its way.
-- "mine" is true only for the signed-in buyer's own tickets: a match by email alone must never hand
-- out the ticket's id (the id is the pass), only a message.
drop function if exists public.event_pay_attempts(uuid, uuid, text);
create function public.event_pay_attempts(p_event uuid, p_user uuid, p_email text)
returns table (reference text, rsvp_id uuid, payment_status text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = public as $$
  select f.reference, r.id, r.payment_status, f.created_at, coalesce(p_user is not null and r.user_id = p_user, false)
    from event_pay_refs f join event_rsvps r on r.id = f.rsvp_id
   where r.event_id = p_event
     and ((p_user is not null and r.user_id = p_user) or (coalesce(p_email, '') <> '' and lower(r.guest_email) = lower(p_email)))
     and coalesce(auth.role(), '') = 'service_role'
   order by f.created_at desc
   limit 5
$$;
revoke execute on function public.event_pay_attempts(uuid, uuid, text) from public, anon, authenticated;
