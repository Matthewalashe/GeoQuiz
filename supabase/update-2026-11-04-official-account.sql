-- The official Wanda account (@Wanda): birthday wishes and other official DMs come from it.
-- 1. Sign up on visitnaija.online with the email you want for it (for example wanda@visitnaija.online).
-- 2. Put that email below and run this in the Supabase SQL editor. Safe to run again.
-- It gets the name "Wanda", the username "Wanda", the Wanda logo as its photo, and the team role
-- (the verified check and the gold Wanda badge).

update public.profiles p
set username = 'Wanda',
    full_name = 'Wanda',
    first_name = 'Wanda',
    last_name = '',
    avatar_url = '/icon-512.png',
    bio = 'The official Wanda account. Places, events, Nigerian-made brands and games.',
    role = 'admin'
from auth.users u
where u.id = p.id
  and lower(u.email) = lower('wanda@visitnaija.online'); -- ← the official account's email

-- check: this should show one row
select p.id, p.username, p.full_name, p.role from public.profiles p where lower(p.username) = 'wanda';
