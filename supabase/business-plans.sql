-- ═══════════════════════════════════════════════════════════════
-- Business plans, paid from the Naira wallet (run after naira-wallet.sql and wanda-world.sql).
--   Shop:      ₦10,000 per year keeps a shop live. Shops already listed get 60 free days.
--   Verified:  ₦10,000 per month. Verified owners see their shop's stats.
--   Billboard: ₦20,000 per board per week in Wanda World (reviewed in the CMS before it shows).
--   Brands:    registered businesses (CAC number + certificate) get a brand page once approved.
-- Renewals take from the wallet automatically (api/cron runs run_renewals daily).
-- Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- 1. Prices (editable by admins; amounts in whole Naira)
create table if not exists public.wanda_prices (
  key         text primary key,
  label       text not null,
  naira       integer not null check (naira > 0),
  period_days integer not null check (period_days > 0)
);
insert into public.wanda_prices (key, label, naira, period_days) values
  ('shop', 'Shop on Wanda (1 year)', 10000, 365),
  ('verified', 'Verified business (1 month)', 10000, 30),
  ('billboard', 'Billboard in Wanda World (1 week)', 20000, 7)
on conflict (key) do nothing;
alter table public.wanda_prices enable row level security;
drop policy if exists "anyone reads prices" on public.wanda_prices;
create policy "anyone reads prices" on public.wanda_prices for select using (true);
drop policy if exists "admins edit prices" on public.wanda_prices;
create policy "admins edit prices" on public.wanda_prices for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'))
  with check (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

-- 2. Plan and brand fields on listings
alter table public.business_listings add column if not exists shop_paid_until timestamptz;
alter table public.business_listings add column if not exists grace_until timestamptz;
alter table public.business_listings add column if not exists verified_until timestamptz;
alter table public.business_listings add column if not exists auto_renew_shop boolean not null default true;
alter table public.business_listings add column if not exists auto_renew_verified boolean not null default true;
alter table public.business_listings add column if not exists cac_number text;
alter table public.business_listings add column if not exists cac_doc_url text;
alter table public.business_listings add column if not exists brand_status text not null default 'none';
alter table public.business_listings drop constraint if exists business_listings_brand_status_check;
alter table public.business_listings add constraint business_listings_brand_status_check
  check (brand_status in ('none', 'pending', 'approved', 'rejected'));
alter table public.business_listings add column if not exists verified_brand boolean not null default false;
alter table public.business_listings add column if not exists brand_slug text;
alter table public.business_listings add column if not exists cover_url text;
alter table public.business_listings add column if not exists catalog jsonb;  -- [{ name, price, image }]
create unique index if not exists business_listings_brand_slug on public.business_listings (brand_slug) where brand_slug is not null;

-- Shops already approved stay live free for 60 days from the day this runs
update public.business_listings
   set grace_until = now() + interval '60 days'
 where status = 'approved' and shop_paid_until is null and grace_until is null;

-- 3. Booked billboards: who booked them
alter table public.cms_world_ads add column if not exists booked_by uuid references auth.users(id) on delete set null;
alter table public.cms_world_ads add column if not exists paid_naira integer;

-- 4. Wallet ledger kinds for these services
alter table public.naira_transactions drop constraint if exists naira_transactions_kind_check;
alter table public.naira_transactions add constraint naira_transactions_kind_check
  check (kind in ('topup', 'buy_coins', 'ad', 'shop', 'verified', 'refund', 'adjust'));

-- Is a listing visible to the public right now?
create or replace function public.listing_is_live(l business_listings) returns boolean
language sql stable as $$
  select l.status = 'approved' and greatest(coalesce(l.shop_paid_until, '-infinity'), coalesce(l.grace_until, '-infinity')) > now()
$$;

-- 5. Pay for a service from the Naira wallet.
--    p_service: 'shop' | 'verified' | 'billboard'; p_periods: how many years/months/weeks.
--    For billboards, p_ad = { title, subtitle, image, placement: 'rotation'|'fixed' }.
create or replace function public.buy_service(p_listing uuid, p_service text, p_periods integer default 1, p_ad jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  l business_listings;
  p wanda_prices;
  v_total integer;
  v_naira integer;
  v_until timestamptz;
  v_ad text;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_periods is null or p_periods < 1 or p_periods > 12 then return jsonb_build_object('success', false, 'reason', 'bad_period'); end if;
  select * into l from business_listings where id = p_listing;
  if l.id is null or l.submitted_by <> v_user then return jsonb_build_object('success', false, 'reason', 'not_owner'); end if;
  select * into p from wanda_prices where key = p_service;
  if p.key is null then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  v_total := p.naira * p_periods;

  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < v_total then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'needed', v_total, 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - v_total, updated_at = now() where user_id = v_user returning naira into v_naira;

  if p_service = 'shop' then
    v_until := greatest(now(), coalesce(l.shop_paid_until, now()), coalesce(l.grace_until, now())) + make_interval(days => p.period_days * p_periods);
    update business_listings set shop_paid_until = v_until where id = l.id;
  elsif p_service = 'verified' then
    v_until := greatest(now(), coalesce(l.verified_until, now())) + make_interval(days => p.period_days * p_periods);
    update business_listings set verified_until = v_until where id = l.id;
  else
    v_ad := 'booked-' || substr(md5(random()::text), 1, 10);
    v_until := now() + make_interval(days => p.period_days * p_periods);
    insert into cms_world_ads (id, title, subtitle, image, business_id, link, placement, lat, lng, starts_at, ends_at, status, booked_by, paid_naira, cta)
    values (v_ad, left(coalesce(p_ad->>'title', l.name), 40), left(p_ad->>'subtitle', 60), coalesce(p_ad->>'image', l.logo_url), l.id,
            '/business/' || l.id, case when p_ad->>'placement' = 'fixed' and l.lat is not null then 'fixed' else 'rotation' end,
            case when p_ad->>'placement' = 'fixed' then l.lat end, case when p_ad->>'placement' = 'fixed' then l.lng end,
            current_date, (now() + make_interval(days => p.period_days * p_periods))::date, 'draft', v_user, v_total, 'Visit on Wanda');
  end if;

  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -v_total, case p_service when 'billboard' then 'ad' else p_service end,
          p.label || case when p_periods > 1 then ' × ' || p_periods else '' end || ': ' || l.name, v_naira);
  insert into notifications (user_id, type, title, body, link)
  values (v_user, 'billing', p.label || ' paid', case when p_service = 'billboard' then 'Your billboard is being reviewed and goes live once approved.'
          else 'Active until ' || to_char(v_until, 'DD Mon YYYY') || '.' end, '/business/' || l.id);
  return jsonb_build_object('success', true, 'until', v_until, 'naira', v_naira, 'ad', v_ad);
end;
$$;
grant execute on function public.buy_service(uuid, text, integer, jsonb) to authenticated;

-- 6. Owners choose whether plans renew from the wallet
create or replace function public.set_auto_renew(p_listing uuid, p_service text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('wanda.trusted', '1', true);
  if not exists (select 1 from business_listings where id = p_listing and submitted_by = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_service = 'shop' then update business_listings set auto_renew_shop = p_on where id = p_listing;
  elsif p_service = 'verified' then update business_listings set auto_renew_verified = p_on where id = p_listing; end if;
end;
$$;
grant execute on function public.set_auto_renew(uuid, text, boolean) to authenticated;

-- 7. Daily renewals and reminders (called by api/cron with the service role)
create or replace function public.run_renewals() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r record;
  p wanda_prices;
  v_naira integer;
  renewed integer := 0;
  reminded integer := 0;
  svc text;
  v_end timestamptz;
begin
  perform set_config('wanda.trusted', '1', true);
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  foreach svc in array array['shop', 'verified'] loop
    select * into p from wanda_prices where key = svc;
    for r in
      select l.* from business_listings l
       where l.status = 'approved' and l.submitted_by is not null
         and case svc when 'shop' then greatest(coalesce(l.shop_paid_until, '-infinity'), coalesce(l.grace_until, '-infinity'))
                      else coalesce(l.verified_until, '-infinity') end between now() - interval '1 day' and now() + interval '3 days'
         and (svc = 'shop' or l.verified_until is not null)
    loop
      v_end := case svc when 'shop' then greatest(coalesce(r.shop_paid_until, '-infinity'), coalesce(r.grace_until, '-infinity')) else r.verified_until end;
      select naira into v_naira from wallets where user_id = r.submitted_by for update;
      if v_end <= now() + interval '1 day' and (case svc when 'shop' then r.auto_renew_shop else r.auto_renew_verified end) and coalesce(v_naira, 0) >= p.naira then
        update wallets set naira = naira - p.naira, updated_at = now() where user_id = r.submitted_by returning naira into v_naira;
        if svc = 'shop' then update business_listings set shop_paid_until = greatest(v_end, now()) + make_interval(days => p.period_days) where id = r.id;
        else update business_listings set verified_until = greatest(v_end, now()) + make_interval(days => p.period_days) where id = r.id; end if;
        insert into naira_transactions (user_id, amount, kind, description, balance_after)
        values (r.submitted_by, -p.naira, svc, p.label || ' renewed: ' || r.name, v_naira);
        insert into notifications (user_id, type, title, body, link)
        values (r.submitted_by, 'billing', p.label || ' renewed', r.name || ' renewed from your wallet.', '/business/' || r.id);
        renewed := renewed + 1;
      elsif not exists (select 1 from notifications where user_id = r.submitted_by and type = 'billing' and title like '%expires soon'
                          and link = '/business/' || r.id and created_at > now() - interval '1 day') then
        insert into notifications (user_id, type, title, body, link)
        values (r.submitted_by, 'billing', case svc when 'shop' then 'Your shop expires soon' else 'Your verified plan expires soon' end,
                r.name || ': add ₦' || p.naira || ' to your wallet to keep it ' || case svc when 'shop' then 'live.' else 'verified.' end, '/business/' || r.id);
        reminded := reminded + 1;
      end if;
    end loop;
  end loop;
  return jsonb_build_object('renewed', renewed, 'reminded', reminded);
end;
$$;
revoke execute on function public.run_renewals() from public, anon, authenticated;

-- 8. Brand review (admins in the CMS)
create or replace function public.review_brand(p_listing uuid, p_approve boolean, p_slug text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l business_listings; v_slug text;
begin
  perform set_config('wanda.trusted', '1', true);
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into l from business_listings where id = p_listing;
  if l.id is null then return jsonb_build_object('success', false); end if;
  v_slug := lower(regexp_replace(coalesce(nullif(p_slug, ''), l.brand_slug, l.name), '[^a-zA-Z0-9]+', '-', 'g'));
  v_slug := trim(both '-' from v_slug);
  if p_approve and exists (select 1 from business_listings where brand_slug = v_slug and id <> l.id) then
    v_slug := v_slug || '-' || substr(l.id::text, 1, 4);
  end if;
  update business_listings set
    brand_status = case when p_approve then 'approved' else 'rejected' end,
    verified_brand = p_approve,
    brand_slug = case when p_approve then v_slug else brand_slug end
  where id = l.id;
  insert into notifications (user_id, type, title, body, link)
  values (l.submitted_by, 'brand', case when p_approve then 'Your brand page is live' else 'Brand verification not approved' end,
          case when p_approve then l.name || ' now has a verified brand page.' else 'Check your CAC number and certificate, then try again from your listing.' end,
          case when p_approve then '/brand/' || v_slug else '/list-your-business/form?edit=' || l.id end);
  return jsonb_build_object('success', true, 'slug', v_slug);
end;
$$;
grant execute on function public.review_brand(uuid, boolean, text) to authenticated;

-- 9. Shop stats for verified owners (from analytics.sql events)
create or replace function public.business_stats(p_listing uuid, p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  l business_listings;
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
  v_path text;
begin
  select * into l from business_listings where id = p_listing;
  if l.id is null or l.submitted_by <> auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(l.verified_until, '-infinity') < now() then return jsonb_build_object('locked', true); end if;
  v_path := '/business/' || l.id;
  return jsonb_build_object(
    'views', (select count(*) from analytics_events where at >= since and event = 'page_view' and (analytics_events.path = v_path or analytics_events.path = '/brand/' || l.brand_slug)),
    'visitors', (select count(distinct device_id) from analytics_events where at >= since and event = 'page_view' and (analytics_events.path = v_path or analytics_events.path = '/brand/' || l.brand_slug)),
    'minutes', (select coalesce(sum(duration_ms), 0) / 60000 from analytics_events where at >= since and event = 'page_time' and analytics_events.path = v_path),
    'actions', (select coalesce(jsonb_object_agg(feature, n), '{}') from (
        select feature, count(*) n from analytics_events
         where at >= since and event = 'feature' and props->>'id' = l.id::text group by feature) a),
    'orders', (select count(*) from business_orders where listing_id = l.id and status in ('paid', 'fulfilled') and created_at >= since),
    'revenue', (select coalesce(sum(amount - commission), 0) from business_orders where listing_id = l.id and status in ('paid', 'fulfilled') and created_at >= since),
    'regions', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('city', coalesce(city, region, country, 'Unknown'), 'visitors', count(distinct device_id)) x
          from analytics_events where at >= since and event = 'page_view' and analytics_events.path = v_path
         group by coalesce(city, region, country, 'Unknown') order by count(distinct device_id) desc limit 5) r),
    'daily', (select coalesce(jsonb_agg(x order by x->>'day'), '[]') from (
        select jsonb_build_object('day', to_char(date_trunc('day', at), 'YYYY-MM-DD'), 'views', count(*)) x
          from analytics_events where at >= since and event = 'page_view' and analytics_events.path = v_path group by date_trunc('day', at)) d)
  );
end;
$$;
grant execute on function public.business_stats(uuid, integer) to authenticated;

-- 10. Owners edit their own listings, but plan dates, approval and brand verification
--     only change through the functions above (which mark the transaction as trusted),
--     admins and moderators, or the service role.
create or replace function public.guard_listing_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.shop_paid_until := null; new.grace_until := null; new.verified_until := null;
    new.verified_brand := false; new.brand_slug := null;
    if new.brand_status is distinct from 'pending' then new.brand_status := 'none'; end if;
    return new;
  end if;
  new.status := old.status;
  new.shop_paid_until := old.shop_paid_until; new.grace_until := old.grace_until; new.verified_until := old.verified_until;
  new.verified_brand := old.verified_brand; new.brand_slug := old.brand_slug;
  -- an owner may (re)submit their CAC details for review, nothing else
  if new.brand_status is distinct from old.brand_status
     and not (new.brand_status = 'pending' and coalesce(old.brand_status, 'none') in ('none', 'rejected')) then
    new.brand_status := old.brand_status;
  end if;
  -- an approved brand keeps the CAC details it was approved with
  if old.brand_status = 'approved' then new.cac_number := old.cac_number; new.cac_doc_url := old.cac_doc_url; end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_listing_fields on public.business_listings;
create trigger trg_guard_listing_fields before insert or update on public.business_listings
  for each row execute function public.guard_listing_fields();
