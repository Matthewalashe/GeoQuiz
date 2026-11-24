-- ═══════════════════════════════════════════════════════════════
-- 24 November 2026. Run after update-2026-11-24-photos.sql. Safe to re-run.
--  1. Settled prices: verified ₦5,000 a month or ₦50,000 a year, boost ₦5,000 a week, deal ₦2,000 a
--     week, premium event ₦30,000. Billboards (Wanda World) and the old yearly shop fee are gone.
--  2. The verified badge is checked before it shows: the owner gives the business's RC or BN number,
--     or their own NIN, driver's licence or passport number, and pays; the Wanda team checks it in the
--     CMS (Verification). Approved: the badge goes live for what was paid. Rejected: the money goes back
--     to the wallet. The full ID number is visible only to admins and wiped once decided (last 4 kept).
--  3. Social media boost: Wanda runs ads for a shop or an event on social media, for a week at a time
--     (₦25,000, or ₦60,000 for Plus). Paid from the wallet; the team runs it from the CMS (Social ads).
--     A shop's package also boosts it on Wanda for those weeks.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Prices ──
insert into public.wanda_prices (key, label, naira, period_days) values
  ('verified', 'Verified business (1 month)', 5000, 30),
  ('verified_year', 'Verified business (1 year)', 50000, 365),
  ('boost', 'Boost on Wanda (1 week)', 5000, 7),
  ('deal', 'Deal on Wanda (1 week)', 2000, 7),
  ('event_premium', 'Premium event', 30000, 365),
  ('social', 'Social media boost (1 week)', 25000, 7),
  ('social_plus', 'Social media boost Plus (1 week)', 60000, 7)
on conflict (key) do update set label = excluded.label, naira = excluded.naira, period_days = excluded.period_days;
delete from public.wanda_prices where key in ('billboard', 'shop');

-- ── 2. Verification ──
alter table public.business_listings add column if not exists verified_checked boolean not null default false;

create table if not exists public.verification_requests (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.business_listings(id) on delete cascade,
  user_id     uuid not null,
  method      text not null check (method in ('registration', 'identity')),
  reg_type    text check (reg_type in ('RC', 'BN')),
  reg_number  text,
  id_type     text check (id_type in ('nin', 'drivers_licence', 'passport')),
  id_number   text,            -- full number, admins only, wiped once decided
  id_last4    text,
  service     text not null,   -- verified | verified_year
  days        integer not null,
  paid_naira  integer not null,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note        text,
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid
);
create index if not exists verification_requests_pending on public.verification_requests (created_at) where status = 'pending';
alter table public.verification_requests enable row level security; -- no policies: only the functions below

-- the shop plans, now without billboards; a first verified badge waits for the team's check
create or replace function public.buy_service(p_listing uuid, p_service text, p_periods integer default 1, p_ad jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  l business_listings;
  p wanda_prices;
  v_total integer;
  v_naira integer;
  v_until timestamptz;
  v_method text := p_ad->>'method';
  v_reg_type text := upper(coalesce(p_ad->>'reg_type', ''));
  v_reg text := upper(regexp_replace(coalesce(p_ad->>'reg_number', ''), '[^A-Za-z0-9]', '', 'g'));
  v_id_type text := p_ad->>'id_type';
  v_id text := upper(regexp_replace(coalesce(p_ad->>'id_number', ''), '[^A-Za-z0-9]', '', 'g'));
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_periods is null or p_periods < 1 or p_periods > 12 then return jsonb_build_object('success', false, 'reason', 'bad_period'); end if;
  if p_service not in ('verified', 'verified_year') then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  select * into l from business_listings where id = p_listing for update;
  if l.id is null or l.submitted_by <> v_user then return jsonb_build_object('success', false, 'reason', 'not_owner'); end if;
  select * into p from wanda_prices where key = p_service;
  if p.key is null then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  v_total := p.naira * p_periods;

  -- not yet checked: the details first, one request at a time
  if not l.verified_checked then
    if exists (select 1 from verification_requests where listing_id = l.id and status = 'pending') then
      return jsonb_build_object('success', false, 'reason', 'pending');
    end if;
    if v_method = 'registration' then
      if v_reg_type not in ('RC', 'BN') or v_reg !~ '^[0-9]{4,9}$' then return jsonb_build_object('success', false, 'reason', 'bad_details'); end if;
    elsif v_method = 'identity' then
      if v_id_type = 'nin' and v_id !~ '^[0-9]{11}$' then return jsonb_build_object('success', false, 'reason', 'bad_details'); end if;
      if v_id_type = 'passport' and v_id !~ '^[A-Z][0-9]{8}$' then return jsonb_build_object('success', false, 'reason', 'bad_details'); end if;
      if v_id_type = 'drivers_licence' and v_id !~ '^[A-Z0-9]{8,15}$' then return jsonb_build_object('success', false, 'reason', 'bad_details'); end if;
      if v_id_type not in ('nin', 'passport', 'drivers_licence') then return jsonb_build_object('success', false, 'reason', 'bad_details'); end if;
    else
      return jsonb_build_object('success', false, 'reason', 'bad_details');
    end if;
  end if;

  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < v_total then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'needed', v_total, 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - v_total, updated_at = now() where user_id = v_user returning naira into v_naira;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -v_total, 'verified', p.label || case when p_periods > 1 then ' × ' || p_periods else '' end || ': ' || l.name, v_naira);

  if not l.verified_checked then
    insert into verification_requests (listing_id, user_id, method, reg_type, reg_number, id_type, id_number, id_last4, service, days, paid_naira)
    values (l.id, v_user, v_method,
            case when v_method = 'registration' then v_reg_type end, case when v_method = 'registration' then v_reg end,
            case when v_method = 'identity' then v_id_type end, case when v_method = 'identity' then v_id end,
            case when v_method = 'identity' then right(v_id, 4) end,
            p_service, p.period_days * p_periods, v_total);
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'billing', 'Verification paid', 'We are checking the details for ' || l.name || '. Your badge goes live once they check out, usually within a working day. If they don''t, your money comes back to your wallet.', '/business/' || l.id);
    insert into notifications (user_id, type, title, body, link)
    select id, 'info', 'A verification to check', l.name || ' paid for the verified badge.', '/admin' from profiles where role = 'admin';
    return jsonb_build_object('success', true, 'pending', true, 'naira', v_naira);
  end if;

  v_until := greatest(now(), coalesce(l.verified_until, now())) + make_interval(days => p.period_days * p_periods);
  update business_listings set verified_until = v_until where id = l.id;
  insert into notifications (user_id, type, title, body, link)
  values (v_user, 'billing', p.label || ' paid', 'Active until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon YYYY') || '.', '/business/' || l.id);
  return jsonb_build_object('success', true, 'until', v_until, 'naira', v_naira);
end $$;
grant execute on function public.buy_service(uuid, text, integer, jsonb) to authenticated;

-- the owner sees where their check stands (never the number itself)
create or replace function public.my_verification(p_listing uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(r) from (
    select v.status, v.method, v.reg_type, v.id_type, v.id_last4, v.note, v.created_at, v.decided_at
      from verification_requests v join business_listings l on l.id = v.listing_id
     where v.listing_id = p_listing and l.submitted_by = auth.uid()
     order by v.created_at desc limit 1) r
$$;
grant execute on function public.my_verification(uuid) to authenticated;

-- CMS: the queue, with the full numbers while they wait
create or replace function public.list_verifications()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.pending desc, x.created_at desc) from (
    select v.*, v.status = 'pending' as pending, l.name as listing_name, l.category, l.area,
           (select coalesce(nullif(full_name, ''), username) from profiles where id = v.user_id) as owner_name
      from verification_requests v join business_listings l on l.id = v.listing_id
     where v.status = 'pending' or v.decided_at > now() - interval '30 days') x), '[]'::jsonb);
end $$;
grant execute on function public.list_verifications() to authenticated;

create or replace function public.review_verification(p_request uuid, p_approve boolean, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v verification_requests; l business_listings; v_until timestamptz; v_naira integer;
begin
  perform set_config('wanda.trusted', '1', true);
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into v from verification_requests where id = p_request for update;
  if v.id is null or v.status <> 'pending' then return jsonb_build_object('success', false, 'reason', 'not_pending'); end if;
  select * into l from business_listings where id = v.listing_id for update;
  if p_approve then
    v_until := greatest(now(), coalesce(l.verified_until, now())) + make_interval(days => v.days);
    update business_listings set verified_until = v_until, verified_checked = true,
      cac_number = case when v.method = 'registration' then v.reg_type || v.reg_number else cac_number end,
      brand_method = v.method, brand_id_type = coalesce(v.id_type, brand_id_type), brand_id_last4 = coalesce(v.id_last4, brand_id_last4)
     where id = l.id;
    insert into notifications (user_id, type, title, body, link)
    values (v.user_id, 'brand', 'You are verified', l.name || ' now shows the verified badge, until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon YYYY') || '.', '/business/' || l.id);
  else
    update wallets set naira = naira + v.paid_naira, updated_at = now() where user_id = v.user_id returning naira into v_naira;
    insert into naira_transactions (user_id, amount, kind, description, balance_after)
    values (v.user_id, v.paid_naira, 'refund', 'Verification refund: ' || l.name, v_naira);
    insert into notifications (user_id, type, title, body, link)
    values (v.user_id, 'brand', 'We couldn''t verify ' || l.name,
            coalesce(nullif(p_note, ''), 'The details didn''t check out.') || ' Your ' || to_char(v.paid_naira, 'FM999,999,999') || ' naira is back in your wallet. You can try again with other details.', '/business/' || l.id);
  end if;
  update verification_requests set status = case when p_approve then 'approved' else 'rejected' end, note = nullif(p_note, ''),
    id_number = null, decided_at = now(), decided_by = auth.uid() where id = v.id;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.review_verification(uuid, boolean, text) to authenticated;

-- shops already verified before today stay verified, and renew as before
update public.business_listings set verified_checked = true where verified_until is not null and not verified_checked;

-- ── 3. Social media boost ──
create table if not exists public.promo_requests (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('listing', 'event')),
  listing_id  uuid references public.business_listings(id) on delete cascade,
  event_id    uuid references public.events(id) on delete cascade,
  user_id     uuid not null,
  package     text not null,      -- social | social_plus
  weeks       integer not null,
  paid_naira  integer not null,
  ad_budget   integer not null,   -- at least this much goes on ad space
  note        text,               -- what the owner wants: the offer, the audience, the dates
  status      text not null default 'new' check (status in ('new', 'running', 'done', 'refunded')),
  report      text,               -- what ran and how it did, for the owner
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists promo_requests_open on public.promo_requests (created_at) where status in ('new', 'running');
alter table public.promo_requests enable row level security; -- no policies: only the functions below

create or replace function public.buy_promo(p_kind text, p_id uuid, p_package text, p_weeks integer default 1, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); p wanda_prices; v_total integer; v_naira integer; v_name text; v_link text; v_owner uuid; v_budget integer; v_id uuid;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_package not in ('social', 'social_plus') then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  if p_weeks is null or p_weeks < 1 or p_weeks > 4 then return jsonb_build_object('success', false, 'reason', 'bad_period'); end if;
  if p_kind = 'listing' then
    select submitted_by, name, '/business/' || id into v_owner, v_name, v_link from business_listings where id = p_id and status = 'approved';
  elsif p_kind = 'event' then
    select organizer_id, title, '/pass/' || coalesce(slug, id::text) into v_owner, v_name, v_link from events where id = p_id;
  end if;
  if v_owner is null or v_owner <> v_user then return jsonb_build_object('success', false, 'reason', 'not_owner'); end if;
  select * into p from wanda_prices where key = p_package;
  if p.key is null then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  v_total := p.naira * p_weeks;
  v_budget := round(v_total * case when p_package = 'social_plus' then 0.75 else 0.6 end);

  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < v_total then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'needed', v_total, 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - v_total, updated_at = now() where user_id = v_user returning naira into v_naira;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -v_total, 'ad', p.label || case when p_weeks > 1 then ' × ' || p_weeks else '' end || ': ' || v_name, v_naira);
  insert into promo_requests (kind, listing_id, event_id, user_id, package, weeks, paid_naira, ad_budget, note)
  values (p_kind, case when p_kind = 'listing' then p_id end, case when p_kind = 'event' then p_id end, v_user, p_package, p_weeks, v_total, v_budget, left(p_note, 600))
  returning id into v_id;
  -- a shop is boosted on Wanda for the same weeks
  if p_kind = 'listing' then
    update business_listings set boost_until = greatest(now(), coalesce(boost_until, now())) + make_interval(days => 7 * p_weeks) where id = p_id;
  end if;
  insert into notifications (user_id, type, title, body, link)
  values (v_user, 'billing', 'Social media boost booked', 'We''ll have ads for ' || v_name || ' running within one working day, and send you a report when they finish.', v_link);
  insert into notifications (user_id, type, title, body, link)
  select id, 'info', 'Social ads to run', v_name || ': ' || p.label || case when p_weeks > 1 then ' × ' || p_weeks else '' end, '/admin' from profiles where role = 'admin';
  return jsonb_build_object('success', true, 'id', v_id, 'naira', v_naira);
end $$;
grant execute on function public.buy_promo(text, uuid, text, integer, text) to authenticated;

create or replace function public.my_promos(p_kind text, p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'package', package, 'weeks', weeks, 'status', status, 'report', report, 'created_at', created_at) order by created_at desc), '[]'::jsonb)
    from promo_requests where user_id = auth.uid() and ((p_kind = 'listing' and listing_id = p_id) or (p_kind = 'event' and event_id = p_id))
$$;
grant execute on function public.my_promos(text, uuid) to authenticated;

create or replace function public.list_promos()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.open desc, x.created_at desc) from (
    select r.*, r.status in ('new', 'running') as open,
           coalesce(l.name, e.title) as name, case when r.kind = 'listing' then '/business/' || r.listing_id else '/pass/' || coalesce(e.slug, e.id::text) end as link,
           (select coalesce(nullif(full_name, ''), username) from profiles where id = r.user_id) as owner_name,
           (select phone from profiles where id = r.user_id) as owner_phone
      from promo_requests r left join business_listings l on l.id = r.listing_id left join events e on e.id = r.event_id
     where r.status in ('new', 'running') or r.updated_at > now() - interval '60 days') x), '[]'::jsonb);
end $$;
grant execute on function public.list_promos() to authenticated;

create or replace function public.set_promo(p_id uuid, p_status text, p_report text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r promo_requests; v_naira integer; v_name text;
begin
  perform set_config('wanda.trusted', '1', true);
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('new', 'running', 'done', 'refunded') then return jsonb_build_object('success', false); end if;
  select * into r from promo_requests where id = p_id for update;
  if r.id is null or r.status = 'refunded' then return jsonb_build_object('success', false); end if;
  select coalesce((select name from business_listings where id = r.listing_id), (select title from events where id = r.event_id)) into v_name;
  if p_status = 'refunded' then
    update wallets set naira = naira + r.paid_naira, updated_at = now() where user_id = r.user_id returning naira into v_naira;
    insert into naira_transactions (user_id, amount, kind, description, balance_after) values (r.user_id, r.paid_naira, 'refund', 'Social media boost refund: ' || v_name, v_naira);
  end if;
  update promo_requests set status = p_status, report = coalesce(nullif(p_report, ''), report), updated_at = now() where id = r.id;
  if p_status in ('running', 'done', 'refunded') and p_status <> r.status then
    insert into notifications (user_id, type, title, body, link)
    values (r.user_id, 'billing',
      case p_status when 'running' then 'Your ads are live' when 'done' then 'Your ads have finished' else 'Social media boost refunded' end,
      case p_status when 'running' then 'Ads for ' || v_name || ' are now running.' when 'done' then coalesce(nullif(p_report, ''), 'Ads for ' || v_name || ' have finished.')
           else 'The money for ' || v_name || ' is back in your wallet.' end,
      case when r.kind = 'listing' then '/business/' || r.listing_id else '/pass/' || r.event_id end);
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.set_promo(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
