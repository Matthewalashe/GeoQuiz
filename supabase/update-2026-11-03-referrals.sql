-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-03: invite codes that actually count. Safe to re-run.
--   Before this, invites were never recorded (the counting function didn't exist and
--   people can't update someone else's profile), so everyone's count stayed at 0.
--   Now a new account claims the code it signed up with, once, through claim_referral.
--   Counts can't be edited by users, and fake referral rows can't be inserted directly.
-- ═══════════════════════════════════════════════════════════════

alter table public.profiles add column if not exists referral_code text unique;
alter table public.profiles add column if not exists referred_by text;
alter table public.profiles add column if not exists referral_count integer default 0;
update public.profiles set referral_code = lower(substr(md5(id::text || clock_timestamp()::text), 1, 8)) where referral_code is null;

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique (referred_id)
);
alter table public.referrals enable row level security;
drop policy if exists "System can insert referrals" on public.referrals;
drop policy if exists "Users can view their own referrals" on public.referrals;
create policy "Users can view their own referrals" on public.referrals for select
  using (referrer_id = auth.uid() or referred_id = auth.uid());

-- people can't change their own invite count or who invited them
create or replace function public.guard_referral_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('wanda.trusted', true), '') = '1'
     or coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon')
     or exists (select 1 from profiles where id = auth.uid() and role = 'admin') then
    return new;
  end if;
  new.referral_count := old.referral_count;
  new.referred_by := old.referred_by;
  new.referral_code := old.referral_code;
  return new;
end $$;
drop trigger if exists trg_guard_referral_fields on public.profiles;
create trigger trg_guard_referral_fields before update on public.profiles
  for each row execute function public.guard_referral_fields();

-- a new account (made in the last 14 days) claims the code it was invited with, once
create or replace function public.claim_referral(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_user uuid := auth.uid(); v_ref uuid; v_created timestamptz; v_count integer;
begin
  perform set_config('wanda.trusted', '1', true);
  if v_user is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select id into v_ref from profiles where referral_code = lower(btrim(coalesce(p_code, '')));
  if v_ref is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if v_ref = v_user then return jsonb_build_object('success', false, 'reason', 'self'); end if;
  if exists (select 1 from referrals where referred_id = v_user) then return jsonb_build_object('success', false, 'reason', 'already'); end if;
  select created_at into v_created from auth.users where id = v_user;
  if v_created < now() - interval '14 days' then return jsonb_build_object('success', false, 'reason', 'not_new'); end if;
  insert into referrals (referrer_id, referred_id) values (v_ref, v_user) on conflict (referred_id) do nothing;
  select count(*) into v_count from referrals where referrer_id = v_ref;
  update profiles set referral_count = v_count where id = v_ref;
  update profiles set referred_by = lower(btrim(p_code)) where id = v_user;
  begin
    insert into notifications (user_id, type, title, body, link)
    values (v_ref, 'info', 'Someone joined with your code', 'You’ve invited ' || v_count || case when v_count = 1 then ' person' else ' people' end || ' to Wanda. Invite 10 to win a launch party invite and Wanda merch.', '/flyer');
  exception when others then null; end;
  return jsonb_build_object('success', true, 'count', v_count);
end $$;
grant execute on function public.claim_referral(text) to authenticated;

-- old counts, rebuilt from the referral records
update public.profiles p set referral_count = (select count(*) from public.referrals r where r.referrer_id = p.id);
