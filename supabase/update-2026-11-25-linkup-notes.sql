-- 25 November 2026. Safe to re-run. Link up gets shared notes: a short checklist the group keeps
-- together (who's driving, what to wear, who's bringing what). Members add, tick and remove notes.
create table if not exists public.linkup_notes (
  id         bigint generated always as identity primary key,
  linkup_id  uuid not null references public.linkups(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 200),
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists linkup_notes_idx on public.linkup_notes (linkup_id, id);
alter table public.linkup_notes enable row level security;
revoke all on public.linkup_notes from anon, authenticated;

-- members see the notes inside the link-up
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
      from linkup_members m left join profiles p on p.id = m.user_id where m.linkup_id = l.id), '[]'::jsonb),
    'notes', case when exists (select 1 from linkup_members m where m.linkup_id = l.id and m.user_id = me) then coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'done', n.done, 'mine', n.user_id = me,
        'name', coalesce(nullif(trim(p.full_name), ''), p.username, 'Someone')) order by n.done, n.id)
      from linkup_notes n left join profiles p on p.id = n.user_id where n.linkup_id = l.id), '[]'::jsonb) else '[]'::jsonb end
  )
$$;
revoke all on function public.linkup_json(public.linkups, uuid) from public, anon, authenticated;

-- add a note (members), tick or untick it (members), remove it (its author or the host)
create or replace function public.linkup_note(p_code text, p_action text, p_body text default null, p_id bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); l linkups; b text := left(trim(coalesce(p_body, '')), 200);
begin
  select * into l from linkups where code = lower(trim(p_code));
  if l.id is null or me is null or not exists (select 1 from linkup_members where linkup_id = l.id and user_id = me) then return jsonb_build_object('success', false, 'reason', 'not_member'); end if;
  if p_action = 'add' then
    if b = '' then return jsonb_build_object('success', false, 'reason', 'empty'); end if;
    if (select count(*) from linkup_notes where linkup_id = l.id) >= 50 then return jsonb_build_object('success', false, 'reason', 'too_many'); end if;
    insert into linkup_notes (linkup_id, user_id, body) values (l.id, me, b);
  elsif p_action = 'toggle' then
    update linkup_notes set done = not done where id = p_id and linkup_id = l.id;
  elsif p_action = 'delete' then
    delete from linkup_notes where id = p_id and linkup_id = l.id and (user_id = me or l.host_id = me);
  end if;
  return jsonb_build_object('success', true);
end $$;
revoke all on function public.linkup_note(text, text, text, bigint) from public, anon;
grant execute on function public.linkup_note(text, text, text, bigint) to authenticated;
notify pgrst, 'reload schema';
