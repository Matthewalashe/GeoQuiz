-- 8 December 2026. Safe to re-run. Run after update-2026-12-07-developer-tasks.sql.
-- Moderators get their own desk: Mail (with the event inbox), tasks admins give them, and the business developers,
-- whom they can give tasks, set targets for and track. Admins give tasks to moderators and developers.
-- Business developers no longer use Mail.

-- Mail: admins and moderators
create or replace function public.mail_is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator'))
$$;
grant execute on function public.mail_is_staff() to authenticated;

-- who leads the business developers: admins and moderators
create or replace function public.dev_is_lead() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator'))
$$;
create or replace function public.is_moderator(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = p_user and role = 'moderator')
$$;
revoke execute on function public.is_moderator(uuid) from public, anon;

-- a task can belong to a moderator too, not only a business developer
alter table public.developer_tasks drop constraint if exists developer_tasks_developer_id_fkey;
alter table public.developer_tasks add constraint developer_tasks_developer_id_fkey foreign key (developer_id) references public.profiles(id) on delete cascade;

drop policy if exists "developer tasks: own or admin" on public.developer_tasks;
drop policy if exists "developer tasks: own or lead" on public.developer_tasks;
create policy "developer tasks: own or lead" on public.developer_tasks for select to authenticated
  using (developer_id = auth.uid() or dev_is_admin() or (dev_is_lead() and exists (select 1 from business_developers d where d.user_id = developer_tasks.developer_id)));
drop policy if exists "developer task updates: own or admin" on public.developer_task_updates;
drop policy if exists "developer task updates: own or lead" on public.developer_task_updates;
create policy "developer task updates: own or lead" on public.developer_task_updates for select to authenticated
  using (exists (select 1 from developer_tasks t where t.id = task_id
                  and (t.developer_id = auth.uid() or dev_is_admin() or (dev_is_lead() and exists (select 1 from business_developers d where d.user_id = t.developer_id)))));

-- may the signed-in person manage this task's owner? admins: anyone's; moderators: business developers'
create or replace function public.dev_can_manage(p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select dev_is_admin() or (dev_is_lead() and exists (select 1 from business_developers where user_id = p_owner))
$$;

-- my tasks: business developers and moderators
create or replace function public.my_developer_tasks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_from date := date_trunc('month', (now() at time zone 'Africa/Lagos'))::date;
        v_dev boolean := exists (select 1 from business_developers where user_id = auth.uid());
        v_mod boolean := is_moderator(auth.uid());
begin
  if not v_dev and not v_mod then return jsonb_build_object('developer', false); end if;
  return jsonb_build_object('developer', true, 'staff', not v_dev,
    'tasks', coalesce((select jsonb_agg(dev_task_json(t) order by (t.status = 'done' or t.status = 'cancelled'), t.due_on nulls last, t.created_at desc)
                         from developer_tasks t where t.developer_id = auth.uid()
                          and (t.status in ('todo', 'doing') or coalesce(t.completed_at, t.updated_at) > now() - interval '60 days')), '[]'::jsonb),
    'month', developer_kpis(auth.uid(), v_from, (now() at time zone 'Africa/Lagos')::date));
end $$;
grant execute on function public.my_developer_tasks() to authenticated;

create or replace function public.developer_add_task(p_title text, p_details text default null, p_kind text default 'other', p_due date default null, p_done boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from business_developers where user_id = auth.uid() and active) and not is_moderator(auth.uid()) then
    return jsonb_build_object('success', false, 'error', 'not_developer');
  end if;
  insert into developer_tasks (developer_id, title, details, kind, due_on, self_made, created_by, status, started_at, completed_at, progress)
  values (auth.uid(), btrim(p_title), nullif(btrim(coalesce(p_details, '')), ''), coalesce(nullif(p_kind, ''), 'other'), p_due, true, auth.uid(),
          case when p_done then 'done' else 'todo' end, case when p_done then now() end, case when p_done then now() end, case when p_done then 1 else 0 end)
  returning id into v_id;
  insert into developer_task_updates (task_id, author_id, note, status) values (v_id, auth.uid(), case when p_done then 'Logged as done' else 'Added' end, case when p_done then 'done' else 'todo' end);
  return jsonb_build_object('success', true, 'id', v_id);
end $$;
grant execute on function public.developer_add_task(text, text, text, date, boolean) to authenticated;

-- start, update or complete a task: its owner, or whoever manages them
create or replace function public.developer_update_task(p_task uuid, p_status text default null, p_progress integer default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t developer_tasks; v_lead boolean; v_status text;
begin
  select * into t from developer_tasks where id = p_task for update;
  if t.id is null then return jsonb_build_object('success', false, 'error', 'not_found'); end if;
  v_lead := t.developer_id <> auth.uid() and dev_can_manage(t.developer_id);
  if t.developer_id <> auth.uid() and not v_lead then return jsonb_build_object('success', false, 'error', 'not_found'); end if;
  v_status := coalesce(nullif(p_status, ''), t.status);
  if v_status not in ('todo', 'doing', 'done', 'cancelled') then return jsonb_build_object('success', false, 'error', 'bad_status'); end if;
  -- only whoever gives tasks cancels one; people can cancel their own
  if v_status = 'cancelled' and not v_lead and not t.self_made then return jsonb_build_object('success', false, 'error', 'cannot_cancel'); end if;
  if p_status is null and p_progress is null and nullif(btrim(coalesce(p_note, '')), '') is null then return jsonb_build_object('success', false, 'error', 'nothing'); end if;
  update developer_tasks set
    status = v_status,
    progress = greatest(0, coalesce(p_progress, case when v_status = 'done' and t.target is not null then greatest(t.progress, t.target) else t.progress end)),
    started_at = coalesce(t.started_at, case when v_status in ('doing', 'done') then now() end),
    completed_at = case when v_status = 'done' then coalesce(t.completed_at, now()) when v_status in ('todo', 'doing') then null else t.completed_at end,
    updated_at = now()
  where id = t.id;
  insert into developer_task_updates (task_id, author_id, note, status, progress)
  values (t.id, auth.uid(), nullif(btrim(coalesce(p_note, '')), ''), case when v_status <> t.status then v_status end, p_progress);
  -- tell whoever gave the task when it's done
  if v_status = 'done' and t.status <> 'done' and not t.self_made and t.created_by is not null and t.created_by <> auth.uid() then
    begin
      insert into notifications (user_id, type, title, body, link)
      values (t.created_by, 'info', (select coalesce(full_name, username, 'Someone') from profiles where id = t.developer_id) || ' completed a task',
              t.title, '/admin?tab=developers');
    exception when others then null; end;
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.developer_update_task(uuid, text, integer, text) to authenticated;

-- give a task: admins to business developers and moderators; moderators to business developers
create or replace function public.admin_assign_task(p_dev uuid, p_title text, p_details text default null, p_kind text default 'other',
  p_priority text default 'normal', p_due date default null, p_target integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_mod boolean := is_moderator(p_dev);
begin
  if not dev_is_lead() then return jsonb_build_object('success', false, 'error', 'not_admin'); end if;
  if v_mod then
    if not dev_is_admin() then return jsonb_build_object('success', false, 'error', 'not_admin'); end if;
  elsif not exists (select 1 from business_developers where user_id = p_dev) then
    return jsonb_build_object('success', false, 'error', 'not_developer');
  end if;
  insert into developer_tasks (developer_id, title, details, kind, priority, due_on, target, created_by)
  values (p_dev, btrim(p_title), nullif(btrim(coalesce(p_details, '')), ''), coalesce(nullif(p_kind, ''), 'other'), coalesce(nullif(p_priority, ''), 'normal'), p_due, p_target, auth.uid())
  returning id into v_id;
  insert into developer_task_updates (task_id, author_id, note, status) values (v_id, auth.uid(), 'Task given', 'todo');
  begin
    insert into notifications (user_id, type, title, body, link)
    values (p_dev, 'info', 'New task from Wanda', btrim(p_title) || coalesce(' · due ' || to_char(p_due, 'FMDD Mon'), ''),
            case when v_mod then '/admin?tab=my_tasks' else '/admin?tab=dev_tasks' end);
  exception when others then null; end;
  return jsonb_build_object('success', true, 'id', v_id);
end $$;
grant execute on function public.admin_assign_task(uuid, text, text, text, text, date, integer) to authenticated;

create or replace function public.admin_set_developer_targets(p_dev uuid, p_shops integer, p_events integer, p_revenue numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not dev_is_lead() then return jsonb_build_object('success', false, 'error', 'not_admin'); end if;
  update business_developers set target_shops = greatest(0, coalesce(p_shops, 0)), target_events = greatest(0, coalesce(p_events, 0)),
         target_revenue = greatest(0, coalesce(p_revenue, 0)) where user_id = p_dev;
  return jsonb_build_object('success', found);
end $$;
grant execute on function public.admin_set_developer_targets(uuid, integer, integer, numeric) to authenticated;

-- every developer's KPIs and tasks for a period (admins and moderators)
create or replace function public.admin_developer_performance(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not dev_is_lead() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'user_id', d.user_id, 'code', d.code, 'active', d.active,
      'name', (select coalesce(full_name, username) from profiles where id = d.user_id),
      'kpis', developer_kpis(d.user_id, p_from, p_to),
      'tasks', coalesce((select jsonb_agg(dev_task_json(t) order by (t.status in ('done', 'cancelled')), t.due_on nulls last, t.created_at desc)
                 from developer_tasks t where t.developer_id = d.user_id
                  and (t.status in ('todo', 'doing') or coalesce(t.completed_at, t.updated_at) > now() - interval '30 days')), '[]'::jsonb)
    ) order by d.active desc, d.created_at) from business_developers d), '[]'::jsonb);
end $$;
grant execute on function public.admin_developer_performance(date, date) to authenticated;

-- admins: each moderator with their tasks for a period
create or replace function public.admin_moderator_tasks(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not dev_is_admin() then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'user_id', p.id, 'name', coalesce(p.full_name, p.username),
      'kpis', developer_kpis(p.id, p_from, p_to),
      'tasks', coalesce((select jsonb_agg(dev_task_json(t) order by (t.status in ('done', 'cancelled')), t.due_on nulls last, t.created_at desc)
                 from developer_tasks t where t.developer_id = p.id
                  and (t.status in ('todo', 'doing') or coalesce(t.completed_at, t.updated_at) > now() - interval '30 days')), '[]'::jsonb)
    ) order by coalesce(p.full_name, p.username)) from profiles p where p.role = 'moderator'), '[]'::jsonb);
end $$;
grant execute on function public.admin_moderator_tasks(date, date) to authenticated;

-- the event inbox (now inside Mail): admins and moderators review the events found each Monday
create or replace function public.list_event_suggestions()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(s) order by s.status <> 'pending', s.start_date) from event_suggestions s
    where s.status = 'pending' or s.decided_at > now() - interval '14 days'), '[]'::jsonb);
end $$;
grant execute on function public.list_event_suggestions() to authenticated;

-- approve: it becomes a public event under its own organiser (the card draws a poster until a picture is added)
create or replace function public.review_event_suggestion(p_id uuid, p_approve boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s event_suggestions; v_event uuid;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role in ('admin', 'moderator')) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from event_suggestions where id = p_id for update;
  if s.id is null or s.status <> 'pending' then return jsonb_build_object('success', false); end if;
  if p_approve then
    insert into event_categories (name) select s.category where s.category is not null on conflict (name) do nothing;
    insert into events (organizer_id, title, slug, description, category, venue_type, venue_name, venue_address, start_date, end_date, start_time,
                        is_free, price, currency, visibility, status, kind, organizer_name, curated, source_url)
    values (auth.uid(), s.title, s.slug, s.description, s.category, 'physical', s.venue_name, coalesce(s.venue_address, s.city), s.start_date, s.end_date, s.start_time,
            s.is_free, s.price, 'NGN', 'public', 'published', 'event', s.organizer_name, true, s.source_url)
    returning id into v_event;
  end if;
  update event_suggestions set status = case when p_approve then 'approved' else 'dismissed' end, event_id = v_event, decided_at = now() where id = s.id;
  return jsonb_build_object('success', true, 'event_id', v_event);
end $$;
grant execute on function public.review_event_suggestion(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

-- new event categories: bootcamps, graduate trainings and scholarships (they show under Learning & scholarships)
insert into public.event_categories (name) values ('Bootcamp'), ('Graduate training'), ('Scholarship') on conflict (name) do nothing;
