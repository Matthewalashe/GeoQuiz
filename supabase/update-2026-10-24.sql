-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-24: file uploads in event and booking forms
--   Respondents (guests too) can attach a photo or PDF (ID, certificate, licence…) to a
--   "File upload" question. Files go to the private "documents" bucket under
--   forms/<event id or booking page id>/<random>/<name>, and only that event's organiser and
--   co-admins, the booking page's host, the person who sent it, and Wanda admins can open them.
-- Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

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
