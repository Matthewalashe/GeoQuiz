-- 11 December 2026. Safe to re-run. Voice calls in Messages (tightened before launch).
-- A call is one row: the caller writes the offer, the person called writes the answer, and both watch the row.
-- The rules live here, not in the app:
--   * you can only call someone in a one-to-one chat who has written back to you at least once (no cold calls);
--   * one call at a time, at most 5 calls to the same person in 10 minutes and 20 calls an hour;
--   * each status change is allowed only to the right person (only the person called can answer or decline);
--   * when a call ends, the connection details (which include network addresses) are wiped from the row;
--   * the call log line in the chat is written here, so it can't be faked and is there even if a phone dies.

-- 1. Calls
create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null references auth.users(id) on delete cascade,
  callee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'ringing' check (status in ('ringing', 'accepted', 'declined', 'missed', 'cancelled', 'ended', 'busy')),
  offer jsonb,
  answer jsonb,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  check (caller_id <> callee_id)
);
alter table public.calls drop constraint if exists calls_offer_shape;
alter table public.calls add constraint calls_offer_shape check (offer is null or (
  pg_column_size(offer) < 20000 and offer->>'type' = 'offer' and jsonb_typeof(offer->'sdp') = 'string'
  and (offer - 'type' - 'sdp') = '{}'::jsonb));
alter table public.calls drop constraint if exists calls_answer_shape;
alter table public.calls add constraint calls_answer_shape check (answer is null or (
  pg_column_size(answer) < 20000 and answer->>'type' = 'answer' and jsonb_typeof(answer->'sdp') = 'string'
  and (answer - 'type' - 'sdp') = '{}'::jsonb));
create index if not exists calls_callee_ringing on public.calls (callee_id, created_at desc) where status = 'ringing';
create index if not exists calls_caller_recent on public.calls (caller_id, created_at desc);
create index if not exists calls_conversation on public.calls (conversation_id, created_at desc);

alter table public.calls enable row level security;

-- only the two people see it
drop policy if exists "calls: the two people see it" on public.calls;
create policy "calls: the two people see it" on public.calls for select to authenticated
  using (auth.uid() in (caller_id, callee_id));

-- you start calls as yourself; who you may call is checked by calls_before_insert below
drop policy if exists "calls: start one in your own chat" on public.calls;
create policy "calls: start one in your own chat" on public.calls for insert to authenticated
  with check (caller_id = auth.uid());

-- the two people may move the call along; which moves are allowed is checked by calls_guard below
drop policy if exists "calls: the two people update it" on public.calls;
create policy "calls: the two people update it" on public.calls for update to authenticated
  using (auth.uid() in (caller_id, callee_id))
  with check (auth.uid() in (caller_id, callee_id));

-- nobody deletes calls from the app; from the app only the status and the answer can be written
revoke all on public.calls from anon;
revoke insert, update, delete, truncate, references, trigger on public.calls from authenticated;
grant select on public.calls to authenticated;
grant insert (id, conversation_id, caller_id, callee_id, offer) on public.calls to authenticated;
grant update (status, answer) on public.calls to authenticated;

-- may p_caller ring p_callee in this chat? A one-to-one chat with just the two of them, and the person called
-- has written in it at least once (so a stranger who opens a chat with you can't ring you)
create or replace function public.call_allowed(p_conv uuid, p_caller uuid, p_callee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_caller is not null and p_callee is not null and p_caller <> p_callee
    and (select count(*) from conversation_participants where conversation_id = p_conv) = 2
    and exists (select 1 from conversation_participants where conversation_id = p_conv and user_id = p_caller)
    and exists (select 1 from conversation_participants where conversation_id = p_conv and user_id = p_callee)
    and exists (select 1 from messages where conversation_id = p_conv and sender_id = p_callee
                 and coalesce(is_official, false) = false and coalesce(media->>'type', '') <> 'call')
$$;
revoke all on function public.call_allowed(uuid, uuid, uuid) from public, anon, authenticated;

-- may I (signed in) get relay details for this chat? Only to place an allowed call (within the limits) or to
-- answer a call ringing for me there. Used by the server before it hands out relay logins.
create or replace function public.call_relay_ok(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from calls where conversation_id = p_conv and callee_id = auth.uid()
             and status in ('ringing', 'accepted') and created_at > now() - interval '2 minutes')
    or (
      exists (select 1 from conversation_participants o where o.conversation_id = p_conv and o.user_id <> auth.uid()
               and public.call_allowed(p_conv, auth.uid(), o.user_id))
      and (select count(*) from calls where caller_id = auth.uid() and created_at > now() - interval '1 hour') < 20
    )
  )
$$;
revoke all on function public.call_relay_ok(uuid) from public, anon;
grant execute on function public.call_relay_ok(uuid) to authenticated;

-- a new call: fixed starting values, the calling rules and the limits
create or replace function public.calls_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.caller_id is distinct from auth.uid() then
    raise exception 'You can only call as yourself';
  end if;
  new.status := 'ringing';
  new.answer := null;
  new.answered_at := null;
  new.ended_at := null;
  new.created_at := now();
  if new.offer is null then raise exception 'This call has no connection details'; end if;
  if not public.call_allowed(new.conversation_id, new.caller_id, new.callee_id) then
    raise exception 'You can call people who have messaged you back';
  end if;
  -- one call at a time
  if exists (select 1 from calls where caller_id = new.caller_id and status in ('ringing', 'accepted')
              and created_at > now() - interval '45 seconds') then
    raise exception 'You''re already on a call';
  end if;
  if (select count(*) from calls where caller_id = new.caller_id and callee_id = new.callee_id
       and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Too many calls to this person. Try again in a few minutes.';
  end if;
  if (select count(*) from calls where caller_id = new.caller_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many calls this hour. Try again later.';
  end if;
  return new;
end $$;
drop trigger if exists trg_calls_before_insert on public.calls;
create trigger trg_calls_before_insert before insert on public.calls for each row execute function public.calls_before_insert();

-- every change: who may make which move. A ringing call is answered, declined or found busy by the person
-- called, cancelled by the caller, or marked missed by either once it has rung for a while; an answered call
-- can only end. Finished calls stay finished, and their connection details are wiped.
create or replace function public.calls_guard() returns trigger language plpgsql as $$
declare me uuid := auth.uid();
begin
  if new.caller_id <> old.caller_id or new.callee_id <> old.callee_id or new.conversation_id <> old.conversation_id
     or new.offer is distinct from old.offer or new.created_at <> old.created_at then
    raise exception 'This call can''t be changed that way';
  end if;
  if new.status = old.status then
    if new.answer is distinct from old.answer then raise exception 'This call can''t be changed that way'; end if;
    return new;
  end if;
  if new.answer is distinct from old.answer and not (old.status = 'ringing' and new.status = 'accepted') then
    raise exception 'This call can''t be changed that way';
  end if;
  if me is not null then -- the app (the server itself may tidy up)
    if old.status = 'ringing' and new.status = 'accepted' then
      if me <> old.callee_id or new.answer is null then raise exception 'Only the person called can answer'; end if;
    elsif old.status = 'ringing' and new.status in ('declined', 'busy') then
      if me <> old.callee_id then raise exception 'Only the person called can decline'; end if;
    elsif old.status = 'ringing' and new.status = 'cancelled' then
      if me <> old.caller_id then raise exception 'Only the caller can cancel'; end if;
    elsif old.status = 'ringing' and new.status = 'missed' then
      if now() - old.created_at < interval '25 seconds' then raise exception 'This call is still ringing'; end if;
    elsif old.status = 'accepted' and new.status = 'ended' then
      null;
    else
      raise exception 'This call has ended';
    end if;
  elsif old.status in ('declined', 'missed', 'cancelled', 'ended', 'busy') then
    raise exception 'This call has ended';
  end if;
  if new.status = 'accepted' then new.answered_at := now(); end if;
  if new.status in ('declined', 'missed', 'cancelled', 'ended', 'busy') then
    new.ended_at := now();
    new.offer := null;
    new.answer := null;
  end if;
  return new;
end $$;
drop trigger if exists trg_calls_guard on public.calls;
create trigger trg_calls_guard before update on public.calls for each row execute function public.calls_guard();

-- live updates for both phones
do $$ begin
  alter publication supabase_realtime add table public.calls;
exception when duplicate_object then null; end $$;

-- 2. Ring the person called, even when Wanda is closed (the push goes out through the existing notifications trigger)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'streak', 'level_up', 'achievement', 'listing', 'deal', 'community', 'daily_reward', 'info', 'challenge',
  'business_update', 'listing_approved', 'new_listing', 'order', 'payment', 'message', 'like', 'comment', 'rsvp',
  'billing', 'brand', 'event', 'claim', 'reminder', 'birthday', 'mention', 'call'
)) not valid;

create or replace function public.calls_ring() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.notifications (user_id, type, title, body, icon, link)
    values (new.callee_id, 'call', 'Incoming voice call', left(display_name(new.caller_id), 60) || ' is calling you on Wanda', '',
            '/messages/' || new.conversation_id || '?call=' || new.id);
  exception when others then null; end;
  return new;
end $$;
drop trigger if exists trg_calls_ring on public.calls;
create trigger trg_calls_ring after insert on public.calls for each row execute function public.calls_ring();

-- 3. When a call finishes: clear its ringing notification, and write the call into the chat
create or replace function public.calls_finished() returns trigger language plpgsql security definer set search_path = public as $$
declare v_secs int; v_text text;
begin
  if old.status not in ('ringing', 'accepted') or new.status not in ('declined', 'missed', 'cancelled', 'ended', 'busy') then
    return new;
  end if;
  update notifications set read = true
   where user_id = new.callee_id and type = 'call' and link = '/messages/' || new.conversation_id || '?call=' || new.id;
  v_secs := case when new.answered_at is not null then greatest(0, extract(epoch from (new.ended_at - new.answered_at))::int) else 0 end;
  v_text := case
    when new.status = 'ended' and v_secs >= 60 then 'Voice call · ' || round(v_secs / 60.0) || ' min'
    when new.status = 'ended' then 'Voice call · ' || greatest(v_secs, 1) || ' sec'
    when new.status = 'declined' then 'Declined voice call'
    when new.status = 'busy' then 'Voice call · busy'
    else 'Missed voice call' end;
  perform set_config('wanda.call_log', '1', true);
  begin
    insert into messages (conversation_id, sender_id, content, media)
    values (new.conversation_id, new.caller_id, v_text,
            jsonb_build_object('type', 'call', 'status', new.status, 'duration', v_secs, 'call_id', new.id));
  exception when others then null; end;
  perform set_config('wanda.call_log', '', true);
  return new;
end $$;
drop trigger if exists trg_calls_finished on public.calls;
create trigger trg_calls_finished after update on public.calls for each row execute function public.calls_finished();

-- 4. Call lines in the chat ("Voice call · 4 min", "Missed voice call"): only the call itself writes them
alter table public.messages drop constraint if exists messages_media_check;
alter table public.messages add constraint messages_media_check check (
  media is null or (
    pg_column_size(media) < 40000 and (
      (media->>'type' in ('gif', 'sticker') and (media->>'url') ~ '^(https://|/stickers/)')
      or (media->>'type' in ('image', 'video', 'audio', 'file')
          and (media->>'path') = conversation_id::text || '/' || substring(media->>'path' from '[^/]+$')
          and (media->>'path') ~ '/[A-Za-z0-9._-]{1,120}$')
      or (media->>'type' = 'form' and jsonb_typeof(media->'fields') = 'array')
      or (media->>'type' = 'form_reply' and jsonb_typeof(media->'answers') = 'array')
      or (media->>'type' = 'call' and media->>'status' in ('ended', 'missed', 'declined', 'cancelled', 'busy'))
    )
  )
);

create or replace function public.guard_call_message() returns trigger language plpgsql as $$
begin
  if new.media->>'type' = 'call' and coalesce(current_setting('wanda.call_log', true), '') <> '1' then
    raise exception 'Call lines are written by the call itself';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_call_message on public.messages;
create trigger trg_guard_call_message before insert or update on public.messages
  for each row execute function public.guard_call_message();

-- 5. Message pushes say what was sent (photos, videos and files used to read "sent a sticker"), and a call
--    line only pushes when the call was missed (the ring already told them about the call itself)
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; v_body text;
begin
  if new.is_official then return new; end if;
  if new.media->>'type' = 'call' and new.media->>'status' not in ('missed', 'cancelled') then return new; end if;
  v_body := case
    when new.media->>'type' = 'gif' then 'sent a GIF'
    when new.media->>'type' = 'sticker' then 'sent a sticker'
    when new.media->>'type' = 'call' then 'Missed voice call'
    else left(new.content, 140) end;
  for r in select user_id from conversation_participants where conversation_id = new.conversation_id and user_id <> new.sender_id loop
    update notifications set body = v_body, created_at = now(), pushed_at = null
     where user_id = r.user_id and type = 'message' and read = false and link = '/messages/' || new.conversation_id;
    if not found then
      insert into notifications (user_id, type, title, body, link)
      values (r.user_id, 'message', 'New message from ' || display_name(new.sender_id), v_body, '/messages/' || new.conversation_id);
    end if;
  end loop;
  return new;
end; $$;

notify pgrst, 'reload schema';

select 'calls table ready' as status, (select count(*) from public.calls) as calls;
