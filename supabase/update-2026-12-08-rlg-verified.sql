-- 8 December 2026. Safe to re-run. The RLG shop (now named "RLG Adulawo") gets the verified badge for a year,
-- the same way an approved verification does it (verified_until in the future, verified_checked on).
-- Extends, never shortens.
do $$
begin
  perform set_config('wanda.trusted', '1', true);
  update public.business_listings
     set verified_until = greatest(coalesce(verified_until, now()), now() + interval '365 days'),
         verified_checked = true
   where name in ('RLG Adulawo', 'RLG') and status = 'approved';
end $$;

select id, name, status, verified_until, verified_checked from public.business_listings where name in ('RLG Adulawo', 'RLG');
