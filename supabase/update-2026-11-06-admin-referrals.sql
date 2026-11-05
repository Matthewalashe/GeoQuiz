-- ═══════════════════════════════════════════════════════════════
-- Admin can see every referral (6 November 2026). Safe to re-run.
-- The referrals table only let people see their own rows, so the admin portal showed only
-- the admin's own invites. Staff (admin, moderator, editor) now see them all.
-- Everyone else still sees only referrals they made or came in through.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

drop policy if exists "Staff can view all referrals" on public.referrals;
create policy "Staff can view all referrals" on public.referrals for select
  using (public.analytics_is_admin());
