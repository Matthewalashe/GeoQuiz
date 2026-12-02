-- 2 December 2026. Safe to re-run. Mail: hello@visitnaija.online inside the CMS, like Gmail.
-- Staff with the mail role (admin, super_admin, and the new "sales" role for business developers) can compose, keep
-- drafts, send, and read the inbox. Sending goes through the server (Resend); incoming mail arrives from a Cloudflare
-- Email Worker through the server too. Attachments live in a private "mail" bucket.

-- 1. A role for business developers: they see only Mail in the CMS
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'public.profiles'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%' loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
  for c in select conname from pg_constraint where conrelid = 'public.staff_invitations'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%role%' loop
    execute format('alter table public.staff_invitations drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.profiles add constraint profiles_role_check check (role is null or role in ('user', 'admin', 'super_admin', 'moderator', 'editor', 'sales')) not valid;
alter table public.staff_invitations add constraint staff_invitations_role_check check (role in ('admin', 'moderator', 'editor', 'sales')) not valid;

create or replace function public.mail_is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'sales'))
$$;
grant execute on function public.mail_is_staff() to authenticated;

-- 2. Messages: one row per email, grouped into threads
create table if not exists public.mail_messages (
  id           uuid primary key default gen_random_uuid(),
  thread_id    uuid not null default gen_random_uuid(),
  folder       text not null default 'draft' check (folder in ('inbox', 'sent', 'draft', 'trash', 'spam')),
  status       text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'failed', 'received')),
  from_email   text,
  from_name    text,
  to_emails    text[] not null default '{}',
  cc_emails    text[] not null default '{}',
  bcc_emails   text[] not null default '{}',
  subject      text not null default '',
  html         text,
  text         text,
  snippet      text,
  message_id   text,
  in_reply_to  text,
  refs         text,
  attachments  jsonb not null default '[]'::jsonb,
  is_read      boolean not null default false,
  starred      boolean not null default false,
  created_by   uuid references auth.users(id) on delete set null,
  resend_id    text,
  error        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  sent_at      timestamptz,
  received_at  timestamptz
);
create index if not exists mail_messages_folder_idx on public.mail_messages (folder, coalesce(sent_at, received_at, updated_at) desc);
create index if not exists mail_messages_thread_idx on public.mail_messages (thread_id);
create index if not exists mail_messages_msgid_idx on public.mail_messages (message_id);

alter table public.mail_messages enable row level security;
drop policy if exists "mail staff read" on public.mail_messages;
create policy "mail staff read" on public.mail_messages for select to authenticated using (public.mail_is_staff());
-- staff write drafts; sending and receiving happen on the server
drop policy if exists "mail staff draft" on public.mail_messages;
create policy "mail staff draft" on public.mail_messages for insert to authenticated with check (public.mail_is_staff() and folder = 'draft' and status = 'draft');
drop policy if exists "mail staff update" on public.mail_messages;
create policy "mail staff update" on public.mail_messages for update to authenticated using (public.mail_is_staff()) with check (public.mail_is_staff() and status in ('draft', 'sent', 'received', 'failed'));
drop policy if exists "mail staff delete" on public.mail_messages;
create policy "mail staff delete" on public.mail_messages for delete to authenticated using (public.mail_is_staff() and folder in ('draft', 'trash'));

-- 3. Each sender's name and signature
create table if not exists public.mail_settings (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  signature    text,
  updated_at   timestamptz not null default now()
);
alter table public.mail_settings enable row level security;
drop policy if exists "mail settings own" on public.mail_settings;
create policy "mail settings own" on public.mail_settings for all to authenticated using (user_id = auth.uid() and public.mail_is_staff()) with check (user_id = auth.uid() and public.mail_is_staff());

-- 4. Attachments: a private bucket only mail staff can read or add to
insert into storage.buckets (id, name, public, file_size_limit) values ('mail', 'mail', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;
drop policy if exists "mail files read" on storage.objects;
create policy "mail files read" on storage.objects for select to authenticated using (bucket_id = 'mail' and public.mail_is_staff());
drop policy if exists "mail files add" on storage.objects;
create policy "mail files add" on storage.objects for insert to authenticated with check (bucket_id = 'mail' and public.mail_is_staff());
drop policy if exists "mail files remove" on storage.objects;
create policy "mail files remove" on storage.objects for delete to authenticated using (bucket_id = 'mail' and public.mail_is_staff());

-- 5. Contacts for the To box: Wanda members, places, shops and anyone already written to (staff only)
create or replace function public.mail_contacts(p_q text)
returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare q text := '%' || lower(btrim(coalesce(p_q, ''))) || '%';
begin
  if not public.mail_is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_q, ''))) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
    select distinct on (lower(email)) name, email, kind from (
      select coalesce(nullif(p.full_name, ''), p.username) as name, u.email::text as email, 'member' as kind, 1 as rank
        from auth.users u join profiles p on p.id = u.id
       where u.email is not null and (lower(u.email) like q or lower(coalesce(p.full_name, '')) like q or lower(coalesce(p.username, '')) like q)
      union all
      select b.name, u.email::text, 'business', 2 from business_listings b join auth.users u on u.id = b.submitted_by
       where u.email is not null and lower(b.name) like q
      union all
      select l.name, l.email, 'place', 3 from cms_listings l where coalesce(l.email, '') <> '' and (lower(l.name) like q or lower(l.email) like q)
      union all
      select m.from_name, m.from_email, 'contact', 0 from mail_messages m where m.folder = 'inbox' and (lower(coalesce(m.from_email, '')) like q or lower(coalesce(m.from_name, '')) like q)
      union all
      select null, e, 'contact', 0 from mail_messages m, unnest(m.to_emails || m.cc_emails) e where m.folder = 'sent' and lower(e) like q
    ) c order by lower(email), rank limit 200
  ) x limit 12), '[]'::jsonb);
end $$;
revoke all on function public.mail_contacts(text) from public, anon;
grant execute on function public.mail_contacts(text) to authenticated;

notify pgrst, 'reload schema';
