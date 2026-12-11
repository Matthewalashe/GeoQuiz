-- 11 December 2026. Safe to re-run. Voice calls in Messages.
-- A call is one row: the caller writes the offer, the person called writes the answer, and both watch the row
-- for status changes. Only the two people in the conversation can see or change it. A new call pushes an
-- "Incoming voice call" notification to the person called, so it rings even when Wanda is closed.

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
  check (caller_id <> callee_id),
  check (offer is null or pg_column_size(offer) < 20000),
  check (answer is null or pg_column_size(answer) < 20000)
);
create index if not exists calls_callee_ringing on public.calls (callee_id, created_at desc) where status = 'ringing';
create index if not exists calls_conversation on public.calls (conversation_id, created_at desc);

alter table public.calls enable row level security;

drop policy if exists "calls: the two people see it" on public.calls;
create policy "calls: the two people see it" on public.calls for select to authenticated
  using (auth.uid() in (caller_id, callee_id));

-- you can only ring someone you already have a conversation with
drop policy if exists "calls: start one in your own chat" on public.calls;
create policy "calls: start one in your own chat" on public.calls for insert to authenticated
  with check (
    caller_id = auth.uid() and status = 'ringing'
    and conversation_id in (select public.user_conversation_ids(auth.uid()))
    and conversation_id in (select public.user_conversation_ids(callee_id))
  );

drop policy if exists "calls: the two people update it" on public.calls;
create policy "calls: the two people update it" on public.calls for update to authenticated
  using (auth.uid() in (caller_id, callee_id))
  with check (auth.uid() in (caller_id, callee_id));

-- who, where and the offer are fixed once the call starts; only the person called writes the answer
create or replace function public.calls_guard() returns trigger language plpgsql as $$
begin
  if new.caller_id <> old.caller_id or new.callee_id <> old.callee_id or new.conversation_id <> old.conversation_id
     or new.offer is distinct from old.offer or new.created_at <> old.created_at then
    raise exception 'This call can''t be changed that way';
  end if;
  if new.answer is distinct from old.answer and auth.uid() is distinct from old.callee_id then
    raise exception 'Only the person called can answer';
  end if;
  -- a finished call stays finished
  if old.status in ('declined', 'missed', 'cancelled', 'ended', 'busy') and new.status <> old.status then
    raise exception 'This call has ended';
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
declare v_name text;
begin
  select coalesce(nullif(username, ''), nullif(full_name, ''), 'Someone') into v_name from public.profiles where id = new.caller_id;
  begin
    insert into public.notifications (user_id, type, title, body, icon, link)
    values (new.callee_id, 'call', 'Incoming voice call', coalesce(v_name, 'Someone') || ' is calling you on Wanda', '',
            '/messages/' || new.conversation_id || '?call=' || new.id);
  exception when others then null; end;
  return new;
end $$;
drop trigger if exists trg_calls_ring on public.calls;
create trigger trg_calls_ring after insert on public.calls for each row execute function public.calls_ring();

-- 3. Calls in the chat history ("Voice call · 4 min", "Missed voice call")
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

notify pgrst, 'reload schema';

select 'calls table ready' as status, (select count(*) from public.calls) as calls;
