-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-27. Run after update-2026-10-26.sql. Safe to re-run.
-- Brands work like X Premium: a shop adds its brand details (a registration number, RC/BN/IT, or the
-- owner's ID number; photos optional) and pays the verified plan (₦5,000 a month from the wallet).
-- Paying turns on the gold mark and the brand page straight away. There's no free check for CAC or NIN
-- numbers, so they're kept for the record, not verified; the Wanda team can still remove a brand.
-- Only the last 4 digits of an ID number are kept.
-- ═══════════════════════════════════════════════════════════════

alter table public.business_listings add column if not exists brand_method text;        -- 'registration' | 'identity'
alter table public.business_listings add column if not exists brand_id_type text;       -- 'nin' | 'passport' | 'drivers_licence' | 'voters_card'
alter table public.business_listings add column if not exists brand_id_last4 text;

-- paying the verified plan makes a shop with brand details a brand: page, slug and gold mark
create or replace function public.brand_on_verified() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_slug text;
begin
  if new.verified_until is not null and new.verified_until > now()
     and (old.verified_until is null or new.verified_until > old.verified_until)
     and coalesce(new.brand_status, 'none') in ('pending', 'approved')
     and (coalesce(new.cac_number, '') <> '' or coalesce(new.brand_id_last4, '') <> '' or coalesce(new.cac_doc_url, '') <> '') then
    if new.brand_slug is null then
      v_slug := trim(both '-' from lower(regexp_replace(new.name, '[^a-zA-Z0-9]+', '-', 'g')));
      if exists (select 1 from business_listings where brand_slug = v_slug and id <> new.id) then v_slug := v_slug || '-' || substr(new.id::text, 1, 4); end if;
      new.brand_slug := v_slug;
    end if;
    new.verified_brand := true;
    new.brand_status := 'approved';
  end if;
  return new;
end $$;
drop trigger if exists trg_brand_on_verified on public.business_listings;
create trigger trg_brand_on_verified before update of verified_until on public.business_listings
  for each row execute function public.brand_on_verified();

-- the team's review in the CMS no longer gives free days: approving just keeps the brand, rejecting removes it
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
  if not p_approve then
    insert into notifications (user_id, type, title, body, link)
    values (l.submitted_by, 'brand', 'Your brand details need a look', 'We couldn’t accept the brand details for ' || l.name || '. Check them and try again from your listing.',
            '/list-your-business/form?edit=' || l.id || '&brand=1');
  end if;
  return jsonb_build_object('success', true, 'slug', v_slug);
end;
$$;
