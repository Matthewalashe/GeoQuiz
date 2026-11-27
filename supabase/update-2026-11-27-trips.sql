-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-27: Getaways you plan (family trips, friends, couples, solo, private and group tours). Run this one file in Supabase. Safe to re-run.
-- Someone plans a trip to a place: dates, how many people, and the costs (entry, guide, transport,
-- stay, food). Wanda works out each person's share. People join with how many they're bringing and
-- pay towards their share little by little, through Wanda's checkout, settled to the organiser's bank
-- like event tickets (Wanda keeps its commission). Paid in full = a trip pass.
-- Every payment is verified with the payment provider on the server before it counts.
-- ═══════════════════════════════════════════════════════════════

create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  owner_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  place_id    text references public.cms_listings(id) on delete set null,
  title       text not null check (char_length(title) between 3 and 90),
  start_date  date not null,
  end_date    date,
  people      integer not null default 2 check (people between 1 and 500),
  items       jsonb not null default '[]'::jsonb,
  total       integer not null default 0 check (total >= 0),
  per_person  integer not null default 0 check (per_person >= 0),
  min_payment integer not null default 1000 check (min_payment >= 100),
  needs       jsonb not null default '[]'::jsonb,
  note        text check (char_length(note) <= 1000),
  status      text not null default 'planning' check (status in ('planning', 'confirmed', 'cancelled')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- what kind of getaway it is (added after the first version, so also added here for tables that exist)
alter table public.trips add column if not exists kind text not null default 'friends';
do $$ begin
  alter table public.trips add constraint trips_kind_check check (kind in ('family', 'friends', 'couple', 'solo', 'private_tour', 'group_tour'));
exception when duplicate_object then null; end $$;
create index if not exists trips_owner on public.trips (owner_id, start_date);
create index if not exists trips_place on public.trips (place_id);

create table if not exists public.trip_members (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  user_id    uuid references auth.users(id) on delete cascade,
  name       text not null,
  seats      integer not null default 1 check (seats between 1 and 50),
  paid       integer not null default 0 check (paid >= 0),
  created_at timestamptz not null default now(),
  unique (trip_id, user_id)
);
create index if not exists trip_members_trip on public.trip_members (trip_id);

create table if not exists public.trip_payments (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips(id) on delete cascade,
  member_id  uuid not null references public.trip_members(id) on delete cascade,
  reference  text not null unique,
  amount     integer not null check (amount > 0),
  commission integer not null default 0,
  status     text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  channel    text,
  created_at timestamptz not null default now(),
  paid_at    timestamptz
);
create index if not exists trip_payments_member on public.trip_payments (member_id, status);

-- everything goes through the functions below; no direct table access from the app
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_payments enable row level security;

-- a trip, its members and what each has paid (anyone with the link can see it, like a link-up)
create or replace function public.get_trip(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t trips; me uuid := auth.uid();
begin
  select * into t from trips where code = p_code;
  if t.id is null then return null; end if;
  return jsonb_build_object(
    'trip', to_jsonb(t) - 'owner_id' || jsonb_build_object('is_owner', t.owner_id = me),
    'owner', (select jsonb_build_object('name', coalesce(full_name, username, 'Organiser'), 'avatar_url', avatar_url) from profiles where id = t.owner_id),
    'place', (select jsonb_build_object('id', id, 'name', name, 'area', area, 'state', state, 'photos', photos, 'price_min', price_min) from cms_listings where id = t.place_id),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'seats', m.seats, 'paid', m.paid, 'share', m.seats * t.per_person, 'is_me', m.user_id = me) order by m.created_at) from trip_members m where m.trip_id = t.id), '[]'::jsonb)
  );
end $$;

create or replace function public.create_trip(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); v_code text; v_id uuid; v_people int; v_total int; v_name text;
begin
  if me is null then raise exception 'sign_in' using errcode = '42501'; end if;
  v_people := greatest(1, least(500, coalesce((p->>'people')::int, 2)));
  v_total := greatest(0, coalesce((p->>'total')::int, 0));
  v_code := lower(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  insert into trips (code, owner_id, kind, place_id, title, start_date, end_date, people, items, total, per_person, min_payment, needs, note)
  values (v_code, me, case when p->>'kind' in ('family', 'friends', 'couple', 'solo', 'private_tour', 'group_tour') then p->>'kind' else 'friends' end, nullif(p->>'place_id', ''), left(coalesce(p->>'title', 'Trip'), 90), (p->>'start_date')::date, nullif(p->>'end_date', '')::date,
          v_people, coalesce(p->'items', '[]'::jsonb), v_total, ceil(v_total::numeric / v_people)::int,
          greatest(100, coalesce((p->>'min_payment')::int, 1000)), coalesce(p->'needs', '[]'::jsonb), nullif(left(coalesce(p->>'note', ''), 1000), ''))
  returning id into v_id;
  select coalesce(full_name, username, 'Organiser') into v_name from profiles where id = me;
  insert into trip_members (trip_id, user_id, name, seats) values (v_id, me, coalesce(v_name, 'Organiser'), greatest(1, least(50, coalesce((p->>'my_seats')::int, 1))));
  return v_code;
end $$;

-- the organiser updates the plan (costs are re-split across the group)
create or replace function public.update_trip(p_code text, p jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare t trips; v_people int; v_total int;
begin
  select * into t from trips where code = p_code for update;
  if t.id is null or t.owner_id <> auth.uid() then raise exception 'not_allowed' using errcode = '42501'; end if;
  v_people := greatest(1, least(500, coalesce((p->>'people')::int, t.people)));
  v_total := greatest(0, coalesce((p->>'total')::int, t.total));
  update trips set title = left(coalesce(p->>'title', title), 90), start_date = coalesce((p->>'start_date')::date, start_date),
    end_date = case when p ? 'end_date' then nullif(p->>'end_date', '')::date else end_date end,
    people = v_people, items = coalesce(p->'items', items), total = v_total, per_person = ceil(v_total::numeric / v_people)::int,
    needs = coalesce(p->'needs', needs), note = case when p ? 'note' then nullif(left(p->>'note', 1000), '') else note end,
    status = coalesce(nullif(p->>'status', ''), status), updated_at = now()
  where id = t.id;
  return true;
end $$;

-- join (or change how many you're bringing)
create or replace function public.join_trip(p_code text, p_seats int, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t trips; me uuid := auth.uid(); v_id uuid;
begin
  if me is null then raise exception 'sign_in' using errcode = '42501'; end if;
  select * into t from trips where code = p_code;
  if t.id is null or t.status = 'cancelled' then raise exception 'not_found'; end if;
  insert into trip_members (trip_id, user_id, name, seats)
  values (t.id, me, left(coalesce(nullif(trim(p_name), ''), (select coalesce(full_name, username) from profiles where id = me), 'Traveller'), 60), greatest(1, least(50, coalesce(p_seats, 1))))
  on conflict (trip_id, user_id) do update set seats = excluded.seats
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.leave_trip(p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare t trips;
begin
  select * into t from trips where code = p_code;
  if t.id is null then return false; end if;
  -- someone who has paid stays on the list (the organiser settles refunds with them)
  delete from trip_members where trip_id = t.id and user_id = auth.uid() and paid = 0;
  return true;
end $$;

-- the server holds a payment before the checkout opens (service role only)
create or replace function public.trip_hold_payment(p_code text, p_user uuid, p_amount int, p_reference text, p_commission int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t trips; m trip_members; v_left int;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into t from trips where code = p_code;
  if t.id is null or t.status = 'cancelled' then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  select * into m from trip_members where trip_id = t.id and user_id = p_user;
  if m.id is null then return jsonb_build_object('success', false, 'reason', 'join_first'); end if;
  v_left := m.seats * t.per_person - m.paid;
  if v_left <= 0 then return jsonb_build_object('success', false, 'reason', 'paid_up'); end if;
  if p_amount > v_left then return jsonb_build_object('success', false, 'reason', 'too_much', 'left', v_left); end if;
  if p_amount < least(t.min_payment, v_left) then return jsonb_build_object('success', false, 'reason', 'too_little', 'min', least(t.min_payment, v_left)); end if;
  insert into trip_payments (trip_id, member_id, reference, amount, commission) values (t.id, m.id, p_reference, p_amount, p_commission);
  return jsonb_build_object('success', true, 'member_id', m.id, 'owner_id', t.owner_id, 'title', t.title);
end $$;

-- mark a payment paid after the provider confirms it (service role only; idempotent)
create or replace function public.trip_mark_paid(p_reference text, p_amount int, p_channel text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pay trip_payments;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into pay from trip_payments where reference = p_reference for update;
  if pay.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if p_amount <> pay.amount then return jsonb_build_object('success', false, 'reason', 'amount_mismatch'); end if;
  if pay.status = 'paid' then return jsonb_build_object('success', true, 'id', pay.id, 'already', true); end if;
  update trip_payments set status = 'paid', paid_at = now(), channel = p_channel where id = pay.id;
  update trip_members set paid = paid + pay.amount where id = pay.member_id;
  return jsonb_build_object('success', true, 'id', pay.id);
end $$;

create or replace function public.trip_mark_failed(p_reference text) returns void
language sql security definer set search_path = public as $$
  update trip_payments set status = 'failed' where reference = p_reference and status = 'pending' and coalesce(auth.role(), '') = 'service_role';
$$;

-- the trips I organise or have joined
create or replace function public.my_trips() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', t.code, 'kind', t.kind, 'title', t.title, 'start_date', t.start_date, 'status', t.status, 'place_id', t.place_id, 'is_owner', t.owner_id = auth.uid()) order by t.start_date), '[]'::jsonb)
    from trips t where t.owner_id = auth.uid() or exists (select 1 from trip_members m where m.trip_id = t.id and m.user_id = auth.uid());
$$;

revoke all on function public.trip_hold_payment(text, uuid, int, text, int), public.trip_mark_paid(text, int, text), public.trip_mark_failed(text) from public, anon, authenticated;
grant execute on function public.get_trip(text) to anon, authenticated;
grant execute on function public.create_trip(jsonb), public.update_trip(text, jsonb), public.join_trip(text, int, text), public.leave_trip(text), public.my_trips() to authenticated;

notify pgrst, 'reload schema';
