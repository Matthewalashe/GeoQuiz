-- 7 December 2026 (seventh update). Safe to re-run. Business developers.
-- A business developer brings shops and events to Wanda. On each one they brought, they earn a share (5% unless
-- set otherwise) of what Wanda makes from it: Wanda's cut of the shop's sales on Wanda, and of the event's tickets
-- sold on Wanda. Only money paid after the shop or event was linked to them counts.
--   • Wanda adds a developer (admin_add_developer) and they get a code, e.g. TOLU.
--   • A shop or event is linked to a developer when its owner enters the code (their link fills it in), within
--     30 days of creating it, or when Wanda links it (admin_set_developer). Owners can't move it afterwards.
--   • developer_dashboard() is what the developer sees; Wanda records what it has paid them (admin_developer_payout).

create table if not exists public.business_developers (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  code       text not null unique check (code ~ '^[A-Z0-9]{3,12}$'),
  rate       numeric(5,2) not null default 5 check (rate >= 0 and rate <= 50),  -- % of what Wanda makes
  active     boolean not null default true,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.business_developers enable row level security;
drop policy if exists "developers see themselves" on public.business_developers;
create policy "developers see themselves" on public.business_developers for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

create table if not exists public.developer_payouts (
  id           uuid primary key default gen_random_uuid(),
  developer_id uuid not null references public.business_developers(user_id) on delete cascade,
  amount       numeric(12,2) not null check (amount > 0),
  note         text,
  paid_at      timestamptz not null default now(),
  created_by   uuid references public.profiles(id)
);
create index if not exists developer_payouts_dev on public.developer_payouts (developer_id, paid_at desc);
alter table public.developer_payouts enable row level security;
drop policy if exists "developers see their payouts" on public.developer_payouts;
create policy "developers see their payouts" on public.developer_payouts for select to authenticated
  using (developer_id = auth.uid() or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

alter table public.business_listings add column if not exists developer_id uuid references public.business_developers(user_id) on delete set null;
alter table public.business_listings add column if not exists developer_at timestamptz;
alter table public.events add column if not exists developer_id uuid references public.business_developers(user_id) on delete set null;
alter table public.events add column if not exists developer_at timestamptz;
create index if not exists business_listings_developer on public.business_listings (developer_id) where developer_id is not null;
create index if not exists events_developer on public.events (developer_id) where developer_id is not null;

-- Business developers already have the "sales" role (Business developer in the CMS). Everyone with it gets a code
-- automatically: their name's letters (up to 8), e.g. TOLU, with two digits added if that's taken.
create or replace function public.make_developer_code(p_name text) returns text
language plpgsql volatile set search_path = public as $$
declare base text := upper(left(regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9]', '', 'g'), 8)); v text; i int := 0;
begin
  if length(base) < 3 then base := 'WANDA'; end if;
  v := base;
  while exists (select 1 from business_developers where code = v) loop
    v := left(base, 8) || lpad((floor(random() * 90) + 10)::int::text, 2, '0');
    i := i + 1;
    if i > 40 then v := left(base, 6) || upper(substr(md5(random()::text), 1, 4)); end if;
  end loop;
  return v;
end $$;

create or replace function public.sync_developer_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(coalesce(new.role, '')) = 'sales' then
    insert into business_developers (user_id, code) values (new.id, make_developer_code(coalesce(new.full_name, new.username)))
    on conflict (user_id) do update set active = true;
  elsif tg_op = 'UPDATE' and lower(coalesce(old.role, '')) = 'sales' then
    update business_developers set active = false where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists trg_sync_developer_role on public.profiles;
create trigger trg_sync_developer_role after insert or update of role on public.profiles
  for each row execute function public.sync_developer_role();
-- the business developers there are today
do $$
declare r record;
begin
  for r in select p.id, coalesce(p.full_name, p.username) n from public.profiles p
            where lower(coalesce(p.role, '')) = 'sales' and not exists (select 1 from public.business_developers d where d.user_id = p.id) loop
    insert into public.business_developers (user_id, code) values (r.id, public.make_developer_code(r.n));
  end loop;
end $$;

-- only the functions below (and Wanda's admins) set who brought a shop or event
create or replace function public.guard_developer_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role = 'admin') then
    return new;
  end if;
  if tg_op = 'INSERT' then new.developer_id := null; new.developer_at := null;
  else new.developer_id := old.developer_id; new.developer_at := old.developer_at; end if;
  return new;
end $$;
drop trigger if exists trg_guard_developer_listing on public.business_listings;
create trigger trg_guard_developer_listing before insert or update on public.business_listings
  for each row execute function public.guard_developer_fields();
drop trigger if exists trg_guard_developer_event on public.events;
create trigger trg_guard_developer_event before insert or update on public.events
  for each row execute function public.guard_developer_fields();

-- is this code a working developer code? (the forms check it before saving)
create or replace function public.check_developer_code(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('ok', true, 'name', coalesce(p.full_name, p.username, 'A Wanda business developer'))
                     from business_developers d join profiles p on p.id = d.user_id
                    where d.code = upper(btrim(coalesce(p_code, ''))) and d.active), jsonb_build_object('ok', false))
$$;
grant execute on function public.check_developer_code(text) to anon, authenticated;

-- the owner links their new shop or event to the developer who brought them
create or replace function public.claim_developer(p_kind text, p_id uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid(); v_dev uuid; v_owner uuid; v_current uuid; v_created timestamptz;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_me is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select user_id into v_dev from business_developers where code = upper(btrim(coalesce(p_code, ''))) and active;
  if v_dev is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if v_dev = v_me then return jsonb_build_object('success', false, 'reason', 'self'); end if;
  if p_kind = 'listing' then
    select submitted_by, developer_id, created_at into v_owner, v_current, v_created from business_listings where id = p_id;
  elsif p_kind = 'event' then
    select organizer_id, developer_id, created_at into v_owner, v_current, v_created from events where id = p_id;
  else return jsonb_build_object('success', false, 'reason', 'bad_kind'); end if;
  if v_owner is null or v_owner <> v_me then return jsonb_build_object('success', false, 'reason', 'not_yours'); end if;
  if v_current is not null then return jsonb_build_object('success', v_current = v_dev, 'reason', 'already'); end if;
  if v_created < now() - interval '30 days' then return jsonb_build_object('success', false, 'reason', 'too_late'); end if;
  if p_kind = 'listing' then update business_listings set developer_id = v_dev, developer_at = now() where id = p_id;
  else update events set developer_id = v_dev, developer_at = now() where id = p_id; end if;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (v_dev, 'info', 'A new ' || case when p_kind = 'listing' then 'shop' else 'event' end || ' is linked to you',
            'You’ll earn from what Wanda makes on it. See it in your earnings.', '/dashboard?tab=earnings');
  exception when others then null; end;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.claim_developer(text, uuid, text) to authenticated;

-- what a developer earned from each shop and event they brought
create or replace function public.developer_earnings(p_dev uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with d as (select * from business_developers where user_id = p_dev),
  shops as (
    select l.id, l.name, l.logo_url, l.status, l.developer_at,
           coalesce(sum(o.commission), 0)::numeric made, count(o.id) sales
      from business_listings l
      left join business_orders o on o.listing_id = l.id and o.status in ('paid', 'fulfilled') and o.paid_at >= l.developer_at
     where l.developer_id = p_dev
     group by l.id),
  evs as (
    select e.id, e.title, e.slug, e.image_url, e.start_date, e.developer_at,
           coalesce(sum(r.commission), 0)::numeric made, coalesce(sum(coalesce(r.qty, 1)), 0) tickets
      from events e
      left join event_rsvps r on r.event_id = e.id and r.payment_status = 'paid' and r.created_at >= e.developer_at
     where e.developer_id = p_dev
     group by e.id),
  pays as (select * from developer_payouts where developer_id = p_dev),
  earned as (select coalesce((select sum(made) from shops), 0) + coalesce((select sum(made) from evs), 0) wanda)
  select jsonb_build_object(
    'developer', true, 'code', d.code, 'rate', d.rate, 'active', d.active,
    'name', (select coalesce(full_name, username) from profiles where id = p_dev),
    'wanda_made', (select wanda from earned),
    'earned', round((select wanda from earned) * d.rate / 100, 2),
    'paid', coalesce((select sum(amount) from pays), 0),
    'owed', round((select wanda from earned) * d.rate / 100, 2) - coalesce((select sum(amount) from pays), 0),
    'shops', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'logo_url', logo_url, 'status', status, 'since', developer_at,
              'sales', sales, 'made', made, 'earned', round(made * d.rate / 100, 2)) order by made desc, developer_at desc) from shops), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'slug', slug, 'image_url', image_url, 'start_date', start_date, 'since', developer_at,
              'tickets', tickets, 'made', made, 'earned', round(made * d.rate / 100, 2)) order by start_date desc) from evs), '[]'::jsonb),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'note', note, 'paid_at', paid_at) order by paid_at desc) from pays), '[]'::jsonb)
  ) from d
$$;
revoke execute on function public.developer_earnings(uuid) from public, anon, authenticated;

create or replace function public.developer_dashboard() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(public.developer_earnings(auth.uid()), jsonb_build_object('developer', false))
$$;
grant execute on function public.developer_dashboard() to authenticated;

-- ═══ Wanda's side (admins only) ═══
create or replace function public.admin_developers() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(public.developer_earnings(user_id) || jsonb_build_object('user_id', user_id, 'email', (select email from auth.users where id = user_id)) order by created_at) from business_developers), '[]'::jsonb);
end $$;
grant execute on function public.admin_developers() to authenticated;

-- add (or update) a developer by their email or username
create or replace function public.admin_add_developer(p_who text, p_code text, p_rate numeric default 5, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  select id into v_user from auth.users where lower(email) = lower(btrim(p_who));
  if v_user is null then select id into v_user from profiles where lower(username) = lower(btrim(p_who)); end if;
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'No account with that email or username.'); end if;
  if v_code !~ '^[A-Z0-9]{3,12}$' then return jsonb_build_object('success', false, 'reason', 'The code is 3 to 12 letters or numbers.'); end if;
  if exists (select 1 from business_developers where code = v_code and user_id <> v_user) then return jsonb_build_object('success', false, 'reason', 'That code is taken.'); end if;
  insert into business_developers (user_id, code, rate, note) values (v_user, v_code, coalesce(p_rate, 5), p_note)
  on conflict (user_id) do update set code = excluded.code, rate = excluded.rate, note = coalesce(excluded.note, business_developers.note), active = true;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'info', 'You’re a Wanda business developer', 'Your code is ' || v_code || '. Share your link with shops and event organisers, and earn from what Wanda makes on what you bring.', '/dashboard?tab=earnings');
  exception when others then null; end;
  return jsonb_build_object('success', true, 'user_id', v_user);
end $$;
grant execute on function public.admin_add_developer(text, text, numeric, text) to authenticated;

create or replace function public.admin_set_developer_active(p_dev uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  update business_developers set active = p_active where user_id = p_dev;
end $$;
grant execute on function public.admin_set_developer_active(uuid, boolean) to authenticated;

-- link a shop (by id) or an event (by id or slug) to a developer, or unlink it (p_code null)
create or replace function public.admin_set_developer(p_kind text, p_ref text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_dev uuid; v_n int;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  perform set_config('wanda.trusted', '1', true);
  if nullif(btrim(coalesce(p_code, '')), '') is not null then
    select user_id into v_dev from business_developers where code = upper(btrim(p_code));
    if v_dev is null then return jsonb_build_object('success', false, 'reason', 'No developer has that code.'); end if;
  end if;
  if p_kind = 'listing' then
    update business_listings set developer_id = v_dev, developer_at = case when v_dev is null then null else coalesce(developer_at, now()) end
     where id::text = btrim(p_ref);
  else
    update events set developer_id = v_dev, developer_at = case when v_dev is null then null else coalesce(developer_at, now()) end
     where id::text = btrim(p_ref) or slug = btrim(p_ref);
  end if;
  get diagnostics v_n = row_count;
  if v_n = 0 then return jsonb_build_object('success', false, 'reason', 'Nothing found with that ' || case when p_kind = 'listing' then 'shop id' else 'event id or link' end || '.'); end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.admin_set_developer(text, text, text) to authenticated;

-- record a payment Wanda made to a developer
create or replace function public.admin_developer_payout(p_dev uuid, p_amount numeric, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'Admins only' using errcode = '42501'; end if;
  if not (p_amount > 0) then return jsonb_build_object('success', false, 'reason', 'Enter the amount paid.'); end if;
  insert into developer_payouts (developer_id, amount, note, created_by) values (p_dev, round(p_amount, 2), nullif(btrim(coalesce(p_note, '')), ''), auth.uid());
  begin
    insert into notifications (user_id, type, title, body, link)
    values (p_dev, 'info', 'Wanda paid you ₦' || to_char(round(p_amount, 2), 'FM999,999,999,990.00'), coalesce(nullif(btrim(coalesce(p_note, '')), ''), 'Your business developer earnings.'), '/dashboard?tab=earnings');
  exception when others then null; end;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.admin_developer_payout(uuid, numeric, text) to authenticated;

notify pgrst, 'reload schema';
