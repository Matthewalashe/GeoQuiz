-- ═══════════════════════════════════════════════════════════════
-- Security fixes from the 10 November 2026 review. Safe to re-run. Run after the earlier updates.
--  1. Chats: you could move your own seat in one conversation into anyone else's (an UPDATE of
--     conversation_id on your participant row) and then read it. Now the only thing you can change
--     on your seat is when you last read the chat.
--  2. Chats: anyone could send a message flagged as official, which shows with a "Wanda team"
--     label. Now only Wanda staff and the server can.
--  3. Waitlist (the form on About): the names and emails people sent could be read by anyone.
--     Now people can still join; only Wanda staff can read it.
--  4. Uploads (the media bucket): any signed-in person could delete or replace anyone's pictures,
--     and anyone could list every upload. Now you can change only your own files (staff can remove
--     any), nobody outside can list them, and only pictures, videos and PDFs can be uploaded.
--     Public links to pictures keep working.
--  5. Game scores: a score must be one a game can really give (known games, a ceiling per question,
--     never above its own maximum) and at most 60 rounds a game a day.
-- ═══════════════════════════════════════════════════════════════

-- staff check used below (the same one analytics uses; repeated so this file stands alone)
create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

-- ── 1. Your seat in a chat: only last_read_at can change ──
revoke update on public.conversation_participants from anon, authenticated;
grant update (last_read_at) on public.conversation_participants to authenticated;
drop policy if exists "cp_update_own" on public.conversation_participants;
create policy "cp_update_own" on public.conversation_participants for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── 2. Only staff and the server send official messages ──
create or replace function public.guard_official_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.is_official, false)
     and coalesce(current_setting('wanda.trusted', true), '') <> '1'
     and coalesce(auth.role(), 'service_role') in ('authenticated', 'anon')
     and not public.analytics_is_admin() then
    new.is_official := false;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_official_message on public.messages;
create trigger trg_guard_official_message before insert or update on public.messages
  for each row execute function public.guard_official_message();

-- ── 3. Waitlist: join, but not read ──
do $$
declare p record;
begin
  if to_regclass('public.waitlist') is null then return; end if;
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'waitlist' and cmd in ('SELECT', 'ALL') loop
    execute format('drop policy %I on public.waitlist', p.policyname);
  end loop;
  alter table public.waitlist enable row level security;
  create policy "waitlist_read_staff" on public.waitlist for select to authenticated using (public.analytics_is_admin());
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'waitlist' and cmd = 'INSERT') then
    create policy "waitlist_join" on public.waitlist for insert to anon, authenticated with check (true);
  end if;
end $$;

-- ── 4. Uploads in the media bucket ──
do $$
declare p record; v_mine text;
begin
  -- Supabase records who uploaded a file as owner_id (text) or, on older projects, owner (uuid)
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id') then
    v_mine := 'owner_id = auth.uid()::text';
  else
    v_mine := 'owner = auth.uid()';
  end if;
  for p in select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects'
            and policyname in ('auth_upload_media', 'public_view_media', 'auth_update_media', 'auth_delete_media',
                               'media_upload', 'media_read_own', 'media_update_own', 'media_delete_own') loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
  -- pictures, videos and PDFs only (no web pages or programs hosted from our storage)
  execute $f$create policy "media_upload" on storage.objects for insert to authenticated
    with check (bucket_id = 'media' and lower(substring(name from '\.([A-Za-z0-9]+)$')) in
      ('jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'avif', 'heic', 'heif', 'bmp', 'mp4', 'mov', 'webm', 'm4v', 'pdf'))$f$;
  -- public links never needed a read rule; this one only lets you manage your own files
  execute format($f$create policy "media_read_own" on storage.objects for select to authenticated
    using (bucket_id = 'media' and (%s or public.analytics_is_admin()))$f$, v_mine);
  execute format($f$create policy "media_update_own" on storage.objects for update to authenticated
    using (bucket_id = 'media' and (%s or public.analytics_is_admin())) with check (bucket_id = 'media')$f$, v_mine);
  execute format($f$create policy "media_delete_own" on storage.objects for delete to authenticated
    using (bucket_id = 'media' and (%s or public.analytics_is_admin()))$f$, v_mine);
end $$;

-- ── 5. Scores a game can really give ──
create or replace function public.record_score(p_game text, p_score integer, p_max integer default null, p_correct integer default null, p_total integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_per integer;   -- the most one question can give in this game
  v_n integer := least(greatest(coalesce(p_total, 10), 1), 30);
begin
  if v_user is null then return jsonb_build_object('saved', false, 'reason', 'not_signed_in'); end if;
  v_per := case p_game when 'map_quiz' then 100 when 'postcards' then 100 when 'trivia' then 150 when 'pinpoint' then 1000 when 'world' then 1000 else null end;
  if v_per is null or p_score is null or p_score < 0
     or p_score > v_per * v_n
     or (p_max is not null and (p_max < 0 or p_score > p_max)) then
    return jsonb_build_object('saved', false, 'reason', 'bad_input');
  end if;
  if exists (select 1 from game_scores where user_id = v_user and game = p_game and created_at > now() - interval '10 seconds') then
    return jsonb_build_object('saved', false, 'reason', 'too_fast');
  end if;
  if (select count(*) from game_scores where user_id = v_user and game = p_game and created_at >= date_trunc('day', now())) >= 60 then
    return jsonb_build_object('saved', false, 'reason', 'daily_limit');
  end if;
  insert into game_scores (user_id, game, score, max_score, correct, total)
  values (v_user, p_game, p_score, p_max, p_correct, p_total);
  return jsonb_build_object('saved', true);
end $$;
grant execute on function public.record_score(text, integer, integer, integer, integer) to authenticated;

notify pgrst, 'reload schema';
