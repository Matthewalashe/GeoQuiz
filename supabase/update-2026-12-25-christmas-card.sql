-- 25 December 2026. Safe to re-run: each person gets the card once.
-- The Christmas card in a DM from @Wanda to everyone (the picture shows in the chat, with a short note),
-- plus a notification. The email goes from the CMS: Engagement > Email: Christmas card (test first, then everyone).

create table if not exists public.greetings_sent (
  key text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (key, user_id)
);
alter table public.greetings_sent enable row level security; -- no policies: only this file and admins' SQL read it

-- A DM from Wanda with a picture or other media (wanda_dm, but with media).
create or replace function public.wanda_dm_media(p_user uuid, p_text text, p_media jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  admin uuid;
  conv uuid;
begin
  select id into admin from profiles where role = 'admin'
   order by (lower(username) = 'wanda') desc, (lower(username) = 'matthewalashe') desc limit 1;
  if admin is null or admin = p_user then return; end if;
  select a.conversation_id into conv from conversation_participants a
    join conversation_participants b on b.conversation_id = a.conversation_id and b.user_id = p_user
   where a.user_id = admin limit 1;
  if conv is null then
    insert into conversations (id) values (gen_random_uuid()) returning id into conv;
    insert into conversation_participants (conversation_id, user_id) values (conv, admin), (conv, p_user);
  end if;
  insert into messages (conversation_id, sender_id, content, is_official, media) values (conv, admin, p_text, true, p_media);
  update conversations set updated_at = now() where id = conv;
end $$;
revoke execute on function public.wanda_dm_media(uuid, text, jsonb) from public, anon, authenticated;

do $$
declare
  u record;
  v_first text;
  v_card jsonb := jsonb_build_object('type', 'card', 'url', '/images/cards/christmas-2026.jpg', 'w', 1080, 'h', 1350, 'label', 'Christmas card');
  v_sent integer := 0;
begin
  for u in select p.id, p.first_name, p.full_name, p.username from public.profiles p
            join auth.users au on au.id = p.id
           where coalesce(p.role, '') <> 'admin'
             and not exists (select 1 from public.greetings_sent g where g.key = 'christmas-2026' and g.user_id = p.id)
  loop
    v_first := coalesce(nullif(trim(u.first_name), ''), nullif(split_part(trim(u.full_name), ' ', 1), ''), nullif(u.username, ''), 'there');
    begin
      perform public.wanda_dm_media(u.id,
        'Merry Christmas, ' || v_first || '! 🎄' || chr(10) || chr(10) ||
        'Thank you for exploring Nigeria with us this year. From all of us at Wanda, we wish you a day full of good food, family and friends.' || chr(10) || chr(10) ||
        'Here''s to more good times together in 2027.' || chr(10) || chr(10) ||
        'With love,' || chr(10) || 'Matthew and the Wanda team',
        v_card);
      insert into public.notifications (user_id, type, title, body, link)
      values (u.id, 'info', 'Merry Christmas from Wanda 🎄', 'A card from all of us is in your messages.', '/messages');
      insert into public.greetings_sent (key, user_id) values ('christmas-2026', u.id);
      v_sent := v_sent + 1;
    exception when others then
      raise notice 'skipped %: %', u.id, sqlerrm; -- one person's problem never stops the rest
    end;
  end loop;
  raise notice 'Christmas card sent to % people', v_sent;
end $$;

-- what happened
select count(*) as people_sent_the_card from public.greetings_sent where key = 'christmas-2026';
