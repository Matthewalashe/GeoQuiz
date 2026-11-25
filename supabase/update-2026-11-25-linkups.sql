-- 25 November 2026. Safe to re-run.
-- Link up: plan going to an event, a place or an experience with friends. The host makes a link-up,
-- shares its link (WhatsApp shows a preview), friends join, say whether they have a ticket, chat,
-- and tap "I'm here" on the day. Public link-ups show on the event or place so strangers can join a crew.
-- Everything goes through the functions below; the tables have no direct access.

create table if not exists public.linkups (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  host_id      uuid not null references auth.users(id) on delete cascade,
  target_kind  text not null check (target_kind in ('event', 'place', 'experience')),
  target_ref   text not null,             -- event slug, place id or experience slug
  target_title text not null,
  target_image text,
  target_path  text not null,             -- where the event or place lives in the app
  target_when  timestamptz,               -- the event's start, when there is one
  title        text not null check (char_length(title) between 2 and 80),
  meet_point   text check (char_length(meet_point) <= 140),
  meet_at      timestamptz,
  note         text check (char_length(note) <= 500),
  is_public    boolean not null default false,
  max_people   int check (max_people between 2 and 200),
  status       text not null default 'open' check (status in ('open', 'closed', 'cancelled')),
  created_at   timestamptz not null default now()
);
create index if not exists linkups_target_idx on public.linkups (target_kind, target_ref) where status = 'open';
create index if not exists linkups_host_idx on public.linkups (host_id);

create table if not exists public.linkup_members (
  linkup_id  uuid not null references public.linkups(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  ticket     text not null default 'none' check (ticket in ('none', 'have', 'need')),
  here_at    timestamptz,
  joined_at  timestamptz not null default now(),
  primary key (linkup_id, user_id)
);
create index if not exists linkup_members_user_idx on public.linkup_members (user_id);

create table if not exists public.linkup_messages (
  id         bigint generated always as identity primary key,
  linkup_id  uuid not null references public.linkups(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists linkup_messages_idx on public.linkup_messages (linkup_id, id);

alter table public.linkups enable row level security;
alter table public.linkup_members enable row level security;
alter table public.linkup_messages enable row level security;
revoke all on public.linkups, public.linkup_members, public.linkup_messages from anon, authenticated;

-- one link-up as the app shows it: details, host, who's in, and whether I'm in
create or replace function public.linkup_json(l public.linkups, me uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'code', l.code, 'title', l.title, 'status', l.status, 'is_public', l.is_public, 'max_people', l.max_people,
    'meet_point', l.meet_point, 'meet_at', l.meet_at, 'note', l.note, 'created_at', l.created_at,
    'target', jsonb_build_object('kind', l.target_kind, 'ref', l.target_ref, 'title', l.target_title, 'image', l.target_image, 'path', l.target_path, 'when', l.target_when),
    'is_host', l.host_id = me,
    'is_member', exists (select 1 from linkup_members m where m.linkup_id = l.id and m.user_id = me),
    'host', (select jsonb_build_object('id', p.id, 'name', coalesce(nullif(trim(p.full_name), ''), p.username, 'Someone'), 'username', p.username, 'avatar', p.avatar_url) from profiles p where p.id = l.host_id),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', coalesce(nullif(trim(p.full_name), ''), p.username, 'Someone'), 'username', p.username, 'avatar', p.avatar_url,
        'ticket', m.ticket, 'here', m.here_at is not null, 'host', m.user_id = l.host_id) order by (m.user_id = l.host_id) desc, m.joined_at)
      from linkup_members m left join profiles p on p.id = m.user_id where m.linkup_id = l.id), '[]'::jsonb)
  )
$$;
revoke all on function public.linkup_json(public.linkups, uuid) from public, anon, authenticated;

create or replace function public.create_linkup(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  kind text := p->>'kind';
  ref text := left(trim(coalesce(p->>'ref', '')), 120);
  t_title text; t_image text; t_path text; t_when timestamptz;
  new_code text; l linkups;
begin
  if me is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  if (select count(*) from linkups where host_id = me and status = 'open') >= 20 then return jsonb_build_object('success', false, 'reason', 'too_many'); end if;
  -- the target's details come from the database, never from the request
  if kind = 'event' then
    select e.title, e.image_url, '/pass/' || e.slug, e.start_date into t_title, t_image, t_path, t_when
      from events e where e.slug = ref and coalesce(e.visibility, 'public') = 'public' and coalesce(e.status, 'published') = 'published';
  elsif kind = 'experience' then
    select x.title, to_jsonb(x.photos)->>0, '/experiences/' || x.slug into t_title, t_image, t_path from experiences x where x.slug = ref and x.status = 'published';
  elsif kind = 'place' then
    select c.name, to_jsonb(c.photos)->>0, '/explore/' || c.id into t_title, t_image, t_path from cms_listings c where c.id::text = ref;
    if t_title is null then
      select b.name, coalesce(b.logo_url, to_jsonb(b.photos)->>0), '/business/' || b.id into t_title, t_image, t_path from business_listings b where b.id::text = ref;
    end if;
  end if;
  if t_title is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  loop
    new_code := substr(md5(random()::text || clock_timestamp()::text || me::text), 1, 10);
    exit when not exists (select 1 from linkups where code = new_code);
  end loop;
  insert into linkups (code, host_id, target_kind, target_ref, target_title, target_image, target_path, target_when, title, meet_point, meet_at, note, is_public, max_people)
  values (new_code, me, kind, ref, t_title, t_image, t_path, t_when,
    left(coalesce(nullif(trim(p->>'title'), ''), 'Link up: ' || t_title), 80),
    nullif(left(trim(coalesce(p->>'meet_point', '')), 140), ''),
    nullif(p->>'meet_at', '')::timestamptz,
    nullif(left(trim(coalesce(p->>'note', '')), 500), ''),
    coalesce((p->>'is_public')::boolean, false),
    case when (p->>'max_people') ~ '^\d+$' then greatest(2, least(200, (p->>'max_people')::int)) end)
  returning * into l;
  insert into linkup_members (linkup_id, user_id) values (l.id, me);
  return jsonb_build_object('success', true, 'code', l.code);
end $$;

create or replace function public.get_linkup(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select linkup_json(l, auth.uid()) from linkups l where l.code = lower(trim(p_code))
$$;

-- what WhatsApp and other apps show for a shared link (no names of who's in)
create or replace function public.linkup_preview(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('title', l.title, 'target', l.target_title, 'image', l.target_image, 'when', coalesce(l.meet_at, l.target_when),
    'host', (select coalesce(nullif(trim(p.full_name), ''), p.username) from profiles p where p.id = l.host_id),
    'count', (select count(*) from linkup_members m where m.linkup_id = l.id))
  from linkups l where l.code = lower(trim(p_code)) and l.status <> 'cancelled'
$$;

create or replace function public.join_linkup(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l linkups; who text;
begin
  if me is null then return jsonb_build_object('success', false, 'reason', 'sign_in'); end if;
  select * into l from linkups where code = lower(trim(p_code));
  if l.id is null then return jsonb_build_object('success', false, 'reason', 'not_found'); end if;
  if exists (select 1 from linkup_members where linkup_id = l.id and user_id = me) then return jsonb_build_object('success', true); end if;
  if l.status <> 'open' then return jsonb_build_object('success', false, 'reason', 'closed'); end if;
  if l.max_people is not null and (select count(*) from linkup_members where linkup_id = l.id) >= l.max_people then return jsonb_build_object('success', false, 'reason', 'full'); end if;
  insert into linkup_members (linkup_id, user_id) values (l.id, me);
  select coalesce(nullif(trim(full_name), ''), username, 'Someone') into who from profiles where id = me;
  insert into notifications (user_id, type, title, body, icon, link)
    values (l.host_id, 'event', who || ' joined your link-up', l.title, '🤝', '/linkup/' || l.code);
  return jsonb_build_object('success', true);
end $$;

create or replace function public.leave_linkup(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l linkups;
begin
  select * into l from linkups where code = lower(trim(p_code));
  if l.id is null or me is null then return jsonb_build_object('success', false); end if;
  if l.host_id = me then
    -- the host leaving calls it off for everyone
    update linkups set status = 'cancelled' where id = l.id;
    insert into notifications (user_id, type, title, body, icon, link)
      select m.user_id, 'event', 'Link-up called off', l.title, '🤝', l.target_path from linkup_members m where m.linkup_id = l.id and m.user_id <> me;
  else
    delete from linkup_members where linkup_id = l.id and user_id = me;
  end if;
  return jsonb_build_object('success', true);
end $$;

-- my ticket status, and "I'm here" on the day
create or replace function public.set_my_linkup(p_code text, p_ticket text default null, p_here boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l linkups;
begin
  select * into l from linkups where code = lower(trim(p_code));
  if l.id is null or me is null then return jsonb_build_object('success', false); end if;
  update linkup_members set
    ticket = case when p_ticket in ('none', 'have', 'need') then p_ticket else ticket end,
    here_at = case when p_here is null then here_at when p_here then now() else null end
  where linkup_id = l.id and user_id = me;
  if not found then return jsonb_build_object('success', false, 'reason', 'not_member'); end if;
  return jsonb_build_object('success', true);
end $$;

-- the host changes the plan; everyone in hears about a new meeting point or time
create or replace function public.edit_linkup(p_code text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l linkups; moved boolean;
begin
  select * into l from linkups where code = lower(trim(p_code));
  if l.id is null or l.host_id is distinct from me then return jsonb_build_object('success', false, 'reason', 'not_allowed'); end if;
  moved := (p ? 'meet_point' and nullif(trim(p->>'meet_point'), '') is distinct from l.meet_point)
        or (p ? 'meet_at' and nullif(p->>'meet_at', '')::timestamptz is distinct from l.meet_at);
  update linkups set
    title = case when p ? 'title' and char_length(trim(p->>'title')) >= 2 then left(trim(p->>'title'), 80) else title end,
    meet_point = case when p ? 'meet_point' then nullif(left(trim(p->>'meet_point'), 140), '') else meet_point end,
    meet_at = case when p ? 'meet_at' then nullif(p->>'meet_at', '')::timestamptz else meet_at end,
    note = case when p ? 'note' then nullif(left(trim(p->>'note'), 500), '') else note end,
    is_public = case when p ? 'is_public' then (p->>'is_public')::boolean else is_public end,
    status = case when p->>'status' in ('open', 'closed') then p->>'status' else status end
  where id = l.id;
  if moved then
    insert into notifications (user_id, type, title, body, icon, link)
      select m.user_id, 'event', 'New meeting plan: ' || l.title, coalesce(nullif(trim(p->>'meet_point'), ''), l.meet_point, 'See the time and place'), '📍', '/linkup/' || l.code
      from linkup_members m where m.linkup_id = l.id and m.user_id <> me;
  end if;
  return jsonb_build_object('success', true);
end $$;

-- the group chat: members only
create or replace function public.linkup_chat(p_code text, p_after bigint default 0) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'body', c.body, 'at', c.created_at, 'user_id', c.user_id,
      'name', coalesce(nullif(trim(p.full_name), ''), p.username, 'Someone'), 'avatar', p.avatar_url) x
    from linkups l join linkup_messages c on c.linkup_id = l.id left join profiles p on p.id = c.user_id
    where l.code = lower(trim(p_code)) and c.id > coalesce(p_after, 0)
      and exists (select 1 from linkup_members m where m.linkup_id = l.id and m.user_id = auth.uid())
    order by c.id desc limit 200
  ) s
$$;

create or replace function public.post_linkup_chat(p_code text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l linkups; b text := left(trim(coalesce(p_body, '')), 1000);
begin
  select * into l from linkups where code = lower(trim(p_code));
  if l.id is null or me is null or not exists (select 1 from linkup_members where linkup_id = l.id and user_id = me) then return jsonb_build_object('success', false, 'reason', 'not_member'); end if;
  if b = '' then return jsonb_build_object('success', false, 'reason', 'empty'); end if;
  if (select count(*) from linkup_messages where user_id = me and created_at > now() - interval '1 minute') >= 20 then return jsonb_build_object('success', false, 'reason', 'slow_down'); end if;
  insert into linkup_messages (linkup_id, user_id, body) values (l.id, me, b);
  return jsonb_build_object('success', true);
end $$;

-- open public crews for one event, place or experience
create or replace function public.public_linkups(p_kind text, p_ref text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(linkup_json(l, auth.uid()) order by l.created_at desc), '[]'::jsonb)
  from (select * from linkups where target_kind = p_kind and target_ref = p_ref and status = 'open' and is_public
        and coalesce(target_when, meet_at, now()) > now() - interval '1 day' order by created_at desc limit 20) l
$$;

-- my link-ups (all of them, or just for one event or place)
create or replace function public.my_linkups(p_kind text default null, p_ref text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(linkup_json(l, auth.uid()) order by l.created_at desc), '[]'::jsonb)
  from (select l.* from linkups l join linkup_members m on m.linkup_id = l.id and m.user_id = auth.uid()
        where l.status <> 'cancelled' and (p_kind is null or (l.target_kind = p_kind and l.target_ref = p_ref))
        order by l.created_at desc limit 50) l
$$;

revoke all on function public.create_linkup(jsonb), public.join_linkup(text), public.leave_linkup(text), public.set_my_linkup(text, text, boolean),
  public.edit_linkup(text, jsonb), public.linkup_chat(text, bigint), public.post_linkup_chat(text, text), public.my_linkups(text, text) from public, anon;
grant execute on function public.create_linkup(jsonb), public.join_linkup(text), public.leave_linkup(text), public.set_my_linkup(text, text, boolean),
  public.edit_linkup(text, jsonb), public.linkup_chat(text, bigint), public.post_linkup_chat(text, text), public.my_linkups(text, text) to authenticated;
grant execute on function public.get_linkup(text), public.linkup_preview(text), public.public_linkups(text, text) to anon, authenticated;
