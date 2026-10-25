-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-27. Run after update-2026-10-26.sql. Safe to re-run.
-- Brand verification, two ways:
--   • Registration number (RC, BN or IT): checked with the registry through Dojah; approved
--     automatically when the registered name matches the brand and it's active.
--   • No registration (or not to hand): the owner's identity. NIN is checked through Dojah against
--     the owner's name; an international passport, driver's licence or voter's card is reviewed by the
--     Wanda team from a photo (private bucket).
--   Anything the check can't confirm goes to the Brands tab in the CMS, with what the check found.
--   Only the last 4 digits of an ID number are kept. The check runs on the server (/api/business-payments
--   action verify_brand) with DOJAH_APP_ID and DOJAH_SECRET_KEY; without them, everything is reviewed by hand.
-- ═══════════════════════════════════════════════════════════════

alter table public.business_listings add column if not exists brand_method text;        -- 'registration' | 'identity'
alter table public.business_listings add column if not exists brand_id_type text;       -- 'nin' | 'passport' | 'drivers_licence' | 'voters_card'
alter table public.business_listings add column if not exists brand_id_last4 text;
alter table public.business_listings add column if not exists brand_check jsonb;        -- what the check found (server only)
alter table public.business_listings add column if not exists brand_checked_at timestamptz;
alter table public.business_listings add column if not exists brand_check_count integer not null default 0;

-- only the server writes the check results
create or replace function public.guard_brand_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.brand_check := null; new.brand_checked_at := null; new.brand_check_count := 0;
  else
    new.brand_check := old.brand_check; new.brand_checked_at := old.brand_checked_at; new.brand_check_count := old.brand_check_count;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_brand_check on public.business_listings;
create trigger trg_guard_brand_check before insert or update on public.business_listings
  for each row execute function public.guard_brand_check();

-- the server's verdict: approve (the brand page goes live, 30 free days of the verified mark) or leave it for review
create or replace function public.brand_auto_review(p_listing uuid, p_approve boolean, p_check jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare l business_listings; v_slug text; v_until timestamptz;
begin
  perform set_config('wanda.trusted', '1', true);
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into l from business_listings where id = p_listing for update;
  if l.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  update business_listings set brand_check = p_check, brand_checked_at = now(), brand_check_count = brand_check_count + 1 where id = l.id;
  if not p_approve then
    update business_listings set brand_status = 'pending' where id = l.id and coalesce(brand_status, 'none') <> 'approved';
    return jsonb_build_object('success', true, 'approved', false);
  end if;
  v_slug := trim(both '-' from lower(regexp_replace(coalesce(l.brand_slug, l.name), '[^a-zA-Z0-9]+', '-', 'g')));
  if exists (select 1 from business_listings where brand_slug = v_slug and id <> l.id) then v_slug := v_slug || '-' || substr(l.id::text, 1, 4); end if;
  v_until := greatest(coalesce(l.verified_until, now()), now() + interval '30 days');
  update business_listings set brand_status = 'approved', verified_brand = true, brand_slug = v_slug, verified_until = v_until where id = l.id;
  insert into notifications (user_id, type, title, body, link)
  values (l.submitted_by, 'brand', 'Your brand page is live',
          l.name || ' is verified. Your gold mark is free until ' || to_char(v_until at time zone 'Africa/Lagos', 'FMDD Mon YYYY') || ', then ₦5,000 a month from your Wanda wallet.',
          '/brand/' || v_slug);
  return jsonb_build_object('success', true, 'approved', true, 'slug', v_slug);
end $$;
revoke execute on function public.brand_auto_review(uuid, boolean, jsonb) from public, anon, authenticated;
