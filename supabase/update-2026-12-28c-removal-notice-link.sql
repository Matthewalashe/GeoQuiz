-- Removal notices for event photos and reviews now open the community guidelines (/guidelines).
-- Safe to run more than once.

create or replace function public.event_moment_moderate(p_kind text, p_id text, p_ok boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_event uuid; v_user uuid; v_title text;
begin
  if not public.is_admin() then raise exception 'Only Wanda staff can do this' using errcode = '42501'; end if;
  if p_kind = 'photos' then
    select ph.event_id, ph.user_id into v_event, v_user from event_photos ph where ph.id = p_id::uuid;
    if v_event is null then return jsonb_build_object('success', false, 'reason', 'gone'); end if;
    if p_ok then
      update event_photos set checked_at = now(), checked_by = auth.uid() where id = p_id::uuid;
    else
      delete from event_photos where id = p_id::uuid;
    end if;
  else
    v_event := split_part(p_id, ':', 1)::uuid; v_user := split_part(p_id, ':', 2)::uuid;
    if not exists (select 1 from event_reviews where event_id = v_event and user_id = v_user) then
      return jsonb_build_object('success', false, 'reason', 'gone');
    end if;
    if p_ok then
      update event_reviews set checked_at = now(), checked_by = auth.uid() where event_id = v_event and user_id = v_user;
    else
      delete from event_reviews where event_id = v_event and user_id = v_user;
    end if;
  end if;
  if not p_ok then
    select e.title into v_title from events e where e.id = v_event;
    insert into notifications (user_id, type, title, body, link)
    values (v_user, 'info',
            left(case when p_kind = 'photos' then 'Your photo on ' else 'Your review of ' end || coalesce(v_title, 'an event') || ' was removed', 120),
            'It didn’t follow Wanda’s community guidelines.', '/guidelines');
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.event_moment_moderate(text, text, boolean) to authenticated;

notify pgrst, 'reload schema';

select 'removal notices now link to /guidelines' as done;
