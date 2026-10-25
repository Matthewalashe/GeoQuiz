-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-24: phone notifications fix, file uploads in forms, free shop listing
--   Respondents (guests too) can attach a photo or PDF (ID, certificate, licence…) to a
--   "File upload" question. Files go to the private "documents" bucket under
--   forms/<event id or booking page id>/<random>/<name>, and only that event's organiser and
--   co-admins, the booking page's host, the person who sent it, and Wanda admins can open them.
-- Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════
-- 0. PHONE NOTIFICATIONS FIX (the reason they never arrived)
--   The live push_subscriptions table is an older version (auth_key, no device/updated_at, unique on
--   user + endpoint), so every phone's "subscribe" was rejected and no phone was ever registered.
--   This brings it in line. Phones that already allowed notifications register again the next time
--   Wanda opens.
-- ═══════════════════════════════════════════════════════════════
alter table public.push_subscriptions add column if not exists auth text;
alter table public.push_subscriptions add column if not exists device text;
alter table public.push_subscriptions add column if not exists updated_at timestamptz not null default now();
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'push_subscriptions' and column_name = 'auth_key') then
    execute 'update public.push_subscriptions set auth = auth_key where auth is null';
    execute 'alter table public.push_subscriptions alter column auth_key drop not null';
  end if;
end $$;
alter table public.push_subscriptions alter column p256dh drop not null;
alter table public.push_subscriptions alter column user_id set default auth.uid();
-- one row per device (endpoint): keep the newest
delete from public.push_subscriptions a using public.push_subscriptions b
 where a.endpoint = b.endpoint and (a.created_at, a.id::text) < (b.created_at, b.id::text);
create unique index if not exists push_subscriptions_endpoint_key on public.push_subscriptions (endpoint);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "forms_upload" on storage.objects;
create policy "forms_upload" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'documents' and (storage.foldername(name))[1] = 'forms'
    and (exists (select 1 from public.events e where e.id::text = (storage.foldername(name))[2] and e.status = 'published')
      or exists (select 1 from public.booking_pages p where p.id::text = (storage.foldername(name))[2] and p.active))
  );

drop policy if exists "forms_read" on storage.objects;
create policy "forms_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'documents' and (storage.foldername(name))[1] = 'forms'
    and (owner = auth.uid() or public.is_admin()
      or exists (select 1 from public.events e where e.id::text = (storage.foldername(name))[2] and public.is_event_staff(e.id, 'admin'))
      or exists (select 1 from public.booking_pages p where p.id::text = (storage.foldername(name))[2] and p.owner_id = auth.uid()))
  );

-- ═══════════════════════════════════════════════════════════════
-- Listing a shop is free (was ₦5,000 a year). Seeded places are listed free, so charging owners
-- who list themselves was unfair. An approved shop stays live; the renewal job only renews the
-- verified plan; the shop price is removed so it can't be bought by mistake. Verified (₦10,000 a
-- month) and billboards (₦10,000 a week) are unchanged, and paying a shop still carries the 5% fee.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.listing_is_live(l business_listings) returns boolean
language sql stable as $$
  select l.status = 'approved'
$$;

create or replace function public.run_renewals() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r record;
  p wanda_prices;
  v_naira integer;
  renewed integer := 0;
  reminded integer := 0;
begin
  perform set_config('wanda.trusted', '1', true);
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into p from wanda_prices where key = 'verified';
  if p.key is null then return jsonb_build_object('renewed', 0, 'reminded', 0); end if;
  for r in
    select l.* from business_listings l
     where l.status = 'approved' and l.submitted_by is not null and l.verified_until is not null
       and l.verified_until between now() - interval '1 day' and now() + interval '3 days'
  loop
    select naira into v_naira from wallets where user_id = r.submitted_by for update;
    if r.verified_until <= now() + interval '1 day' and r.auto_renew_verified and coalesce(v_naira, 0) >= p.naira then
      update wallets set naira = naira - p.naira, updated_at = now() where user_id = r.submitted_by returning naira into v_naira;
      update business_listings set verified_until = greatest(r.verified_until, now()) + make_interval(days => p.period_days) where id = r.id;
      insert into naira_transactions (user_id, amount, kind, description, balance_after)
      values (r.submitted_by, -p.naira, 'verified', p.label || ' renewed: ' || r.name, v_naira);
      insert into notifications (user_id, type, title, body, link)
      values (r.submitted_by, 'billing', p.label || ' renewed', r.name || ' renewed from your wallet.', '/business/' || r.id);
      renewed := renewed + 1;
    elsif not exists (select 1 from notifications where user_id = r.submitted_by and type = 'billing' and title like '%expires soon'
                        and link = '/business/' || r.id and created_at > now() - interval '1 day') then
      insert into notifications (user_id, type, title, body, link)
      values (r.submitted_by, 'billing', 'Your verified plan expires soon',
              r.name || ': add ₦' || p.naira || ' to your wallet to keep it verified.', '/business/' || r.id);
      reminded := reminded + 1;
    end if;
  end loop;
  return jsonb_build_object('renewed', renewed, 'reminded', reminded);
end;
$$;
revoke execute on function public.run_renewals() from public, anon, authenticated;

delete from public.wanda_prices where key = 'shop';

-- ═══════════════════════════════════════════════════════════════
-- Verified badge: ₦5,000 a month (was ₦10,000), and brands pay for it too
--   The verified badge now shows only while the verified plan is paid, for brands as well (approved
--   brands used to get it free). Existing brands: free until 30 days after their brand was approved
--   (the date of their "Your brand page is live" notice), at least a week from today, then ₦5,000 a
--   month from their wallet. Each gets a phone notification and an email with their date.
--   New brands get their first 30 days free from approval. Billing notices are also emailed from now on.
-- ═══════════════════════════════════════════════════════════════

update public.wanda_prices set naira = 5000, label = 'Verified business (1 month)' where key = 'verified';

-- billing and brand notices go by email too (once each; see /api/send-email type "notification")
alter table public.notifications add column if not exists emailed_at timestamptz;
create or replace function public.email_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://geoquiz-lagos.vercel.app/api/send-email',
    body := jsonb_build_object('type', 'notification', 'id', new.id),
    headers := '{"Content-Type": "application/json", "User-Agent": "WandaMail/1.0"}'::jsonb,
    timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;
drop trigger if exists trg_email_notification on public.notifications;
create trigger trg_email_notification after insert on public.notifications
  for each row when (new.type in ('billing', 'brand')) execute function public.email_notification();

-- approving a brand starts its 30 free days of the verified badge
create or replace function public.review_brand(p_listing uuid, p_approve boolean, p_slug text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l business_listings; v_slug text; v_until timestamptz;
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
  v_until := greatest(coalesce(l.verified_until, now()), now() + interval '30 days');
  update business_listings set
    brand_status = case when p_approve then 'approved' else 'rejected' end,
    verified_brand = p_approve,
    brand_slug = case when p_approve then v_slug else brand_slug end,
    verified_until = case when p_approve then v_until else verified_until end
  where id = l.id;
  insert into notifications (user_id, type, title, body, link)
  values (l.submitted_by, 'brand', case when p_approve then 'Your brand page is live' else 'Brand verification not approved' end,
          case when p_approve then l.name || ' now has a verified brand page. Your verified badge is free until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon YYYY') || ', then ₦5,000 a month from your Wanda wallet.'
               else 'Check your CAC number and certificate, then try again from your listing.' end,
          case when p_approve then '/brand/' || v_slug else '/list-your-business/form?edit=' || l.id end);
  return jsonb_build_object('success', true, 'slug', v_slug);
end;
$$;

-- existing brands: their date, and a notice (once)
do $$
declare r record; v_from timestamptz; v_until timestamptz;
begin
  perform set_config('wanda.trusted', '1', true);
  for r in select l.* from business_listings l where l.verified_brand and l.submitted_by is not null loop
    select min(n.created_at) into v_from from notifications n
     where n.user_id = r.submitted_by and n.type = 'brand' and n.title = 'Your brand page is live';
    v_until := greatest(coalesce(v_from, r.created_at, now()) + interval '30 days', now() + interval '7 days');
    continue when r.verified_until is not null and r.verified_until >= v_until; -- already paid past that
    update business_listings set verified_until = v_until, auto_renew_verified = true where id = r.id;
    if not exists (select 1 from notifications where user_id = r.submitted_by and type = 'billing' and link = '/business/' || r.id and title = 'Your verified badge is now ₦5,000 a month') then
      insert into notifications (user_id, type, title, body, link)
      values (r.submitted_by, 'billing', 'Your verified badge is now ₦5,000 a month',
              r.name || ' keeps its verified badge free until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon YYYY')
              || '. To keep it after that, add ₦5,000 to your Wanda wallet; it renews monthly from your wallet and you can switch renewal off anytime.',
              '/business/' || r.id);
    end if;
  end loop;
end $$;

-- the dates set above, for the record
select l.name, l.verified_until at time zone 'Africa/Lagos' as verified_free_until
  from business_listings l where l.verified_brand order by l.verified_until;

-- ═══════════════════════════════════════════════════════════════
-- Ways shops pay Wanda (all optional, from the Naira wallet)
--   Boost (₦3,000 a week): first in Explore for its categories and in search, marked "Sponsored".
--     The first week is free, once per shop.
--   Deal (₦2,000 a week): an offer on the shop page and under "Deals" in Explore; customers get a
--     personal code to show at the shop, and the owner sees the codes claimed.
--   Verified (₦5,000 a month, above) also ranks a shop above unverified ones in Explore.
-- ═══════════════════════════════════════════════════════════════

alter table public.business_listings add column if not exists boost_until timestamptz;
alter table public.business_listings add column if not exists boost_trial_used boolean not null default false;
alter table public.business_listings add column if not exists deal jsonb;          -- { title, details }
alter table public.business_listings add column if not exists deal_until timestamptz;

insert into public.wanda_prices (key, label, naira, period_days) values
  ('boost', 'Boost in Explore (1 week)', 3000, 7),
  ('deal', 'Deal on Wanda (1 week)', 2000, 7)
on conflict (key) do nothing;

-- owners can write their deal's text, but only payment changes these dates
create or replace function public.guard_listing_extras() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.boost_until := null; new.boost_trial_used := false; new.deal_until := null;
  else
    new.boost_until := old.boost_until; new.boost_trial_used := old.boost_trial_used; new.deal_until := old.deal_until;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_listing_extras on public.business_listings;
create trigger trg_guard_listing_extras before insert or update on public.business_listings
  for each row execute function public.guard_listing_extras();

-- pay for a boost or a deal (p_trial: the free first week of boosting)
create or replace function public.buy_extra(p_listing uuid, p_service text, p_weeks integer default 1, p_trial boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); l business_listings; p wanda_prices; v_total integer; v_naira integer; v_until timestamptz;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'not_signed_in'); end if;
  if p_service not in ('boost', 'deal') then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;
  if p_weeks is null or p_weeks < 1 or p_weeks > 8 then return jsonb_build_object('success', false, 'reason', 'bad_period'); end if;
  select * into l from business_listings where id = p_listing for update;
  if l.id is null or l.submitted_by <> v_user then return jsonb_build_object('success', false, 'reason', 'not_owner'); end if;
  if l.status <> 'approved' then return jsonb_build_object('success', false, 'reason', 'not_live'); end if;
  if p_service = 'deal' and coalesce(btrim(l.deal->>'title'), '') = '' then return jsonb_build_object('success', false, 'reason', 'no_deal'); end if;
  select * into p from wanda_prices where key = p_service;
  if p.key is null then return jsonb_build_object('success', false, 'reason', 'unknown_service'); end if;

  if p_trial then
    if p_service <> 'boost' or l.boost_trial_used then return jsonb_build_object('success', false, 'reason', 'trial_used'); end if;
    v_until := greatest(now(), coalesce(l.boost_until, now())) + make_interval(days => p.period_days);
    update business_listings set boost_until = v_until, boost_trial_used = true where id = l.id;
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'billing', 'Your free boost week has started',
            l.name || ' shows first in Explore until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon') || '.', '/business/' || l.id);
    return jsonb_build_object('success', true, 'until', v_until, 'free', true);
  end if;

  v_total := p.naira * p_weeks;
  select naira into v_naira from wallets where user_id = v_user for update;
  if coalesce(v_naira, 0) < v_total then
    return jsonb_build_object('success', false, 'reason', 'insufficient_naira', 'needed', v_total, 'naira', coalesce(v_naira, 0));
  end if;
  update wallets set naira = naira - v_total, updated_at = now() where user_id = v_user returning naira into v_naira;
  if p_service = 'boost' then
    v_until := greatest(now(), coalesce(l.boost_until, now())) + make_interval(days => p.period_days * p_weeks);
    update business_listings set boost_until = v_until where id = l.id;
  else
    v_until := greatest(now(), coalesce(l.deal_until, now())) + make_interval(days => p.period_days * p_weeks);
    update business_listings set deal_until = v_until where id = l.id;
  end if;
  insert into naira_transactions (user_id, amount, kind, description, balance_after)
  values (v_user, -v_total, 'ad', p.label || case when p_weeks > 1 then ' × ' || p_weeks else '' end || ': ' || l.name, v_naira);
  insert into notifications (user_id, type, title, body, link)
  values (v_user, 'billing', p.label || ' paid', 'Active until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon YYYY') || '.', '/business/' || l.id);
  return jsonb_build_object('success', true, 'until', v_until, 'naira', v_naira);
end $$;
grant execute on function public.buy_extra(uuid, text, integer, boolean) to authenticated;

-- deal codes: one per person per deal; the shop owner sees them
create table if not exists public.deal_claims (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.business_listings(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deal_title text not null,
  code text not null,
  created_at timestamptz not null default now(),
  unique (listing_id, user_id, deal_title)
);
alter table public.deal_claims enable row level security;
drop policy if exists "deal claims for the customer or the shop" on public.deal_claims;
create policy "deal claims for the customer or the shop" on public.deal_claims for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from business_listings b where b.id = listing_id and b.submitted_by = auth.uid()));

create or replace function public.claim_deal(p_listing uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l business_listings; v_title text; v_code text;
begin
  if auth.uid() is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select * into l from business_listings where id = p_listing;
  v_title := btrim(coalesce(l.deal->>'title', ''));
  if l.id is null or v_title = '' or l.deal_until is null or l.deal_until <= now() then return jsonb_build_object('success', false, 'reason', 'no_deal'); end if;
  if l.submitted_by = auth.uid() then return jsonb_build_object('success', false, 'reason', 'own_shop'); end if;
  select code into v_code from deal_claims where listing_id = l.id and user_id = auth.uid() and deal_title = v_title;
  if v_code is null then
    v_code := 'W-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
    insert into deal_claims (listing_id, user_id, deal_title, code) values (l.id, auth.uid(), v_title, v_code);
  end if;
  return jsonb_build_object('success', true, 'code', v_code, 'title', v_title);
end $$;
grant execute on function public.claim_deal(uuid) to authenticated;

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
