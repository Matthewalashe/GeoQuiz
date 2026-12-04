-- 4 December 2026. Safe to re-run. Run after update-2026-12-02-mail.sql.
-- Mail: the email list (registered members' emails for mail staff, with who unsubscribed), and "send to each
-- person separately" (each recipient gets their own copy, with their first name and an unsubscribe link).

alter table public.mail_messages add column if not exists send_mode text not null default 'together';
alter table public.mail_messages add column if not exists sent_count integer;
do $$ begin
  alter table public.mail_messages add constraint mail_messages_send_mode_check check (send_mode in ('together', 'separate'));
exception when duplicate_object then null; end $$;

-- the email list: members with their email, username, full name, user type, when they joined, what they run on
-- Wanda, and whether they opted out. It reads the members table live, so every new sign-up is on it straight away.
-- p_segment: all | new (joined in the last 30 days) | shops (own a shop) | organisers (made an event)
create or replace function public.mail_audience(p_segment text default 'all', p_q text default null, p_limit integer default 100, p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare
  q text := nullif(lower(btrim(coalesce(p_q, ''))), '');
  lim integer := greatest(1, least(coalesce(p_limit, 100), 5000));
  off integer := greatest(0, coalesce(p_offset, 0));
  result jsonb;
begin
  if not public.mail_is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  with people as (
    select u.id, lower(u.email::text) as email, u.created_at as joined,
           coalesce(nullif(p.full_name, ''), nullif(p.username, ''), split_part(u.email::text, '@', 1)) as name,
           nullif(p.username, '') as username, nullif(p.full_name, '') as full_name, lower(coalesce(p.role, 'user')) as role,
           exists (select 1 from business_listings b where b.submitted_by = u.id) as shop,
           exists (select 1 from events e where e.organizer_id = u.id and coalesce(p.role, 'user') not in ('admin', 'super_admin')) as organiser,
           exists (select 1 from email_optouts o where lower(o.email) = lower(u.email::text)) as opted_out
      from auth.users u left join profiles p on p.id = u.id
     where u.email is not null and u.email not ilike '%@mailinator.com' and u.deleted_at is null
  ), picked as (
    select * from people
     where (coalesce(p_segment, 'all') = 'all'
         or (p_segment = 'new' and joined > now() - interval '30 days')
         or (p_segment = 'shops' and shop)
         or (p_segment = 'organisers' and organiser))
       and (q is null or email like '%' || q || '%' or lower(name) like '%' || q || '%' or lower(coalesce(username, '')) like '%' || q || '%')
  )
  select jsonb_build_object(
    'total', (select count(*) from picked),
    'reachable', (select count(*) from picked where not opted_out),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'username', username, 'full_name', full_name, 'role', role, 'email', email, 'joined', joined, 'shop', shop, 'organiser', organiser, 'opted_out', opted_out) order by joined desc)
                        from (select * from picked order by joined desc limit lim offset off) x), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function public.mail_audience(text, text, integer, integer) from public, anon;
grant execute on function public.mail_audience(text, text, integer, integer) to authenticated;

-- first names for "send to each person separately" ("Hi Ada"): the server only (service role), never the app
create or replace function public.mail_names(p_emails text[])
returns jsonb language sql stable security definer set search_path = public, auth as $$
  select coalesce(jsonb_object_agg(lower(u.email::text), split_part(btrim(coalesce(nullif(p.full_name, ''), nullif(p.username, ''), '')), ' ', 1)), '{}'::jsonb)
    from auth.users u left join profiles p on p.id = u.id
   where lower(u.email::text) = any (select lower(e) from unnest(p_emails) e)
$$;
revoke all on function public.mail_names(text[]) from public, anon, authenticated;
grant execute on function public.mail_names(text[]) to service_role;

notify pgrst, 'reload schema';
