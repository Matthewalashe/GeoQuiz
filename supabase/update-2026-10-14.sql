-- ═══════════════════════════════════════════════════════════════
-- Update for 14 October 2026. Run after update-2026-10-13.sql. Safe to re-run.
--   1. Coins earned in games reach the wallet again (the coin history checks rejected them)
--   2. Emails and phone numbers on profiles are private: people see their own; admins see all
-- ═══════════════════════════════════════════════════════════════


-- ─── 1. Coin history ────────────────────────────────────────────
-- wallet_reward writes source 'game_reward' and buy_coins writes type 'purchased', which the
-- live checks did not allow, so every reward and coin purchase failed. Sources are written only
-- by server functions, so the free-text source check goes; type keeps a check that covers them all.
alter table public.coin_transactions drop constraint if exists coin_transactions_source_check;
alter table public.coin_transactions drop constraint if exists coin_transactions_type_check;
alter table public.coin_transactions add constraint coin_transactions_type_check
  check (type in ('earned', 'spent', 'redeemed', 'purchased', 'refunded', 'bonus')) not valid;

-- People read their own history; only the wallet functions write it.
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'coin_transactions' loop
    execute format('drop policy %I on public.coin_transactions', p.policyname);
  end loop;
end $$;
alter table public.coin_transactions enable row level security;
create policy "read own coin history" on public.coin_transactions for select to authenticated using (user_id = auth.uid());


-- ─── 2. Private contact details ─────────────────────────────────
-- Everyone can still read public profile fields (name, username, photo, bio, XP…). Email,
-- phone and preferences are readable only through the functions below.
-- If a column is added to profiles later, re-run this file so it becomes readable.
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name not in ('email', 'phone', 'preferences');
  execute 'revoke select on public.profiles from anon, authenticated';
  execute format('grant select (%s) on public.profiles to anon, authenticated', cols);
end $$;

-- Your own full profile (with email, phone and preferences)
create or replace function public.my_profile()
returns setof public.profiles language sql stable security definer set search_path = public as $$
  select * from profiles where id = auth.uid()
$$;
grant execute on function public.my_profile() to authenticated;

-- Admins and moderators: everyone's full profile, for the CMS user list
create or replace function public.admin_profiles(p_limit integer default 2000)
returns setof public.profiles language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select * from profiles order by updated_at desc nulls last limit greatest(1, least(p_limit, 10000));
end $$;
grant execute on function public.admin_profiles(integer) to authenticated;

-- Admins only: one person's email, for announcements sent from the CMS
create or replace function public.admin_user_email(p_user uuid)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select email from profiles where id = p_user);
end $$;
grant execute on function public.admin_user_email(uuid) to authenticated;
