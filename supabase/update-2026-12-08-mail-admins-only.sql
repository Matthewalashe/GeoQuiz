-- Mail (hello@visitnaija.online) is for admins and moderators; business developers (the sales role) no longer send or read it.
create or replace function public.mail_is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator'))
$$;
grant execute on function public.mail_is_staff() to authenticated;
