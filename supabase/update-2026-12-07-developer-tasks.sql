-- 7 December 2026 (eighth update). Safe to re-run. Run after update-2026-12-07-business-developers.sql.
-- Tasks for business developers: Wanda gives each developer tasks (or they add their own), they start them, post
-- updates and complete them. Admins see each developer's performance: tasks done, on time, overdue, activity,
-- the shops and events they brought, what Wanda made from them, and progress against monthly targets.

-- monthly targets an admin can set per developer (0 = no target)
alter table public.business_developers add column if not exists target_shops integer not null default 0;
alter table public.business_developers add column if not exists target_events integer not null default 0;
alter table public.business_developers add column if not exists target_revenue numeric(12,2) not null default 0;

create table if not exists public.developer_tasks (
  id            uuid primary key default gen_random_uuid(),
  developer_id  uuid not null references public.business_developers(user_id) on delete cascade,
  title         text not null check (char_length(title) between 2 and 140),
  details       text check (char_length(details) <= 2000),
  kind          text not null default 'other' check (kind in ('shop', 'event', 'visit', 'call', 'follow_up', 'content', 'other')),
  priority      text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  due_on        date,
  target        integer check (target is null or target between 1 and 10000),
  progress      integer not null default 0 check (progress >= 0),
  status        text not null default 'todo' check (status in ('todo', 'doing', 'done', 'cancelled')),
  self_made     boolean not null default false,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  started_at    timestamptz,
  completed_at  timestamptz
);
create index if not exists developer_tasks_dev on public.developer_tasks (developer_id, status, due_on);

create table if not exists public.developer_task_updates (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.developer_tasks(id) on delete cascade,
  author_id  uuid references public.profiles(id) on delete set null,
  note       text check (char_length(note) <= 2000),
  status     text,
  progress   integer,
  created_at timestamptz not null default now()
);
create index if not exists developer_task_updates_task on public.developer_task_updates (task_id, created_at);

alter table public.developer_tasks enable row level security;
alter table public.developer_task_updates enable row level security;
drop policy if exists "developer tasks: own or admin" on public.developer_tasks;
create policy "developer tasks: own or admin" on public.developer_tasks for select to authenticated
  using (developer_id = auth.uid() or exists (select 1 from profiles where id = auth.uid() and role = 'admin'));
drop policy if exists "developer task updates: own or admin" on public.developer_task_updates;
create policy "developer task updates: own or admin" on public.developer_task_updates for select to authenticated
  using (exists (select 1 from developer_tasks t where t.id = task_id
                  and (t.developer_id = auth.uid() or exists (select 1 from profiles where id = auth.uid() and role = 'admin'))));
-- all changes go through the functions below
revoke insert, update, delete on public.developer_tasks, public.developer_task_updates from anon, authenticated;

create or replace function public.dev_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- a task with its updates, as the app shows it
create or replace function public.dev_task_json(t developer_tasks) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(t) || jsonb_build_object(
    'overdue', t.status in ('todo', 'doing') and t.due_on is not null and t.due_on < (now() at time zone 'Africa/Lagos')::date,
    'by', (select coalesce(full_name, username) from profiles where id = t.created_by),
    'updates', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'note', u.note, 'status', u.status, 'progress', u.progress, 'at', u.created_at,
                 'by', (select coalesce(full_name, username) from profiles where id = u.author_id)) order by u.created_at desc)
               from developer_task_updates u where u.task_id = t.id), '[]'::jsonb))
$$;
revoke execute on function public.dev_task_json(developer_tasks) from public, anon, authenticated;

-- performance for one developer over a period: the KPIs admins and the developer see
create or replace function public.developer_kpis(p_dev uuid, p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  with d as (select * from business_developers where user_id = p_dev),
  tk as (select * from developer_tasks where developer_id = p_dev and status <> 'cancelled'),
  due as (select * from tk where coalesce(due_on, created_at::date) between p_from and p_to),
  done as (select * from tk where status = 'done' and completed_at::date between p_from and p_to),
  acts as (select u.* from developer_task_updates u join developer_tasks t on t.id = u.task_id
            where t.developer_id = p_dev and u.author_id = p_dev and u.created_at::date between p_from and p_to),
  shops as (select * from business_listings where developer_id = p_dev and developer_at::date between p_from and p_to),
  evs as (select * from events where developer_id = p_dev and developer_at::date between p_from and p_to),
  made as (
    select coalesce((select sum(o.commission) from business_orders o join business_listings l on l.id = o.listing_id
                      where l.developer_id = p_dev and o.status in ('paid', 'fulfilled') and o.paid_at >= l.developer_at
                        and o.paid_at::date between p_from and p_to), 0)
         + coalesce((select sum(r.commission) from event_rsvps r join events e on e.id = r.event_id
                      where e.developer_id = p_dev and r.payment_status = 'paid' and r.created_at >= e.developer_at
                        and r.created_at::date between p_from and p_to), 0) wanda)
  select jsonb_build_object(
    'from', p_from, 'to', p_to,
    'tasks_due', (select count(*) from due),
    'tasks_done', (select count(*) from done),
    'done_on_time', (select count(*) from done where due_on is null or completed_at::date <= due_on),
    'open', (select count(*) from tk where status in ('todo', 'doing')),
    'overdue', (select count(*) from tk where status in ('todo', 'doing') and due_on < (now() at time zone 'Africa/Lagos')::date),
    'avg_days', (select round(avg(extract(epoch from completed_at - created_at) / 86400)::numeric, 1) from done),
    'updates', (select count(*) from acts),
    'active_days', (select count(distinct created_at::date) from acts),
    'last_active', (select max(u.created_at) from developer_task_updates u join developer_tasks t on t.id = u.task_id where t.developer_id = p_dev and u.author_id = p_dev),
    'shops', (select count(*) from shops),
    'events', (select count(*) from evs),
    'wanda_made', (select wanda from made),
    'earned', round((select wanda from made) * coalesce((select rate from d), 5) / 100, 2),
    'target_shops', (select target_shops from d), 'target_events', (select target_events from d), 'target_revenue', (select target_revenue from d)
  )
$$;
revoke execute on function public.developer_kpis(uuid, date, date) from public, anon, authenticated;

-- ── The developer's side ──
create or replace function public.my_developer_tasks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_from date := date_trunc('month', (now() at time zone 'Africa/Lagos'))::date;
begin
  if not exists (select 1 from business_developers where user_id = auth.uid()) then return jsonb_build_object('developer', false); end if;
  return jsonb_build_object('developer', true,
    'tasks', coalesce((select jsonb_agg(dev_task_json(t) order by (t.status = 'done' or t.status = 'cancelled'), t.due_on nulls last, t.created_at desc)
                         from developer_tasks t where t.developer_id = auth.uid()
                          and (t.status in ('todo', 'doing') or coalesce(t.completed_at, t.updated_at) > now() - interval '60 days')), '[]'::jsonb),
    'month', developer_kpis(auth.uid(), v_from, (now() at time zone 'Africa/Lagos')::date));
end $$;
grant execute on function public.my_developer_tasks() to authenticated;

-- a developer logs their own task or activity
create or replace function public.developer_add_task(p_title text, p_details text default null, p_kind text default 'other', p_due date default null, p_done boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from business_developers where user_id = auth.uid() and active) then return jsonb_build_object('success', false, 'error', 'not_developer'); end if;
  insert into developer_tasks (developer_id, title, details, kind, due_on, self_made, created_by, status, started_at, completed_at, progress)
  values (auth.uid(), btrim(p_title), nullif(btrim(coalesce(p_details, '')), ''), coalesce(nullif(p_kind, ''), 'other'), p_due, true, auth.uid(),
          case when p_done then 'done' else 'todo' end, case when p_done then now() end, case when p_done then now() end, case when p_done then 1 else 0 end)
  returning id into v_id;
  insert into developer_task_updates (task_id, author_id, note, status) values (v_id, auth.uid(), case when p_done then 'Logged as done' else 'Added' end, case when p_done then 'done' else 'todo' end);
  return jsonb_build_object('success', true, 'id', v_id);
end $$;
grant execute on function public.developer_add_task(text, text, text, date, boolean) to authenticated;

-- start, update or complete a task (the developer it belongs to, or an admin)
create or replace function public.developer_update_task(p_task uuid, p_status text default null, p_progress integer default null, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t developer_tasks; v_admin boolean := dev_is_admin(); v_status text;
begin
  select * into t from developer_tasks where id = p_task for update;
  if t.id is null or (t.developer_id <> auth.uid() and not v_admin) then return jsonb_build_object('success', false, 'error', 'not_found'); end if;
  v_status := coalesce(nullif(p_status, ''), t.status);
  if v_status not in ('todo', 'doing', 'done', 'cancelled') then return jsonb_build_object('success', false, 'error', 'bad_status'); end if;
  -- only Wanda cancels a task it gave; a developer can cancel their own
  if v_status = 'cancelled' and not v_admin and not t.self_made then return jsonb_build_object('success', false, 'error', 'cannot_cancel'); end if;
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
  -- tell the admin who gave the task when it's done
  if v_status = 'done' and t.status <> 'done' and not t.self_made and t.created_by is not null and t.created_by <> auth.uid() then
    begin
      insert into notifications (user_id, type, title, body, link)
      values (t.created_by, 'info', (select coalesce(full_name, username, 'A developer') from profiles where id = t.developer_id) || ' completed a task',
              t.title, '/admin?tab=developers');
    exception when others then null; end;
  end if;
  return jsonb_build_object('success', true);
end $$;
grant execute on function public.developer_update_task(uuid, text, integer, text) to authenticated;

-- ── The admin's side ──
create or replace function public.admin_assign_task(p_dev uuid, p_title text, p_details text default null, p_kind text default 'other',
  p_priority text default 'normal', p_due date default null, p_target integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not dev_is_admin() then return jsonb_build_object('success', false, 'error', 'not_admin'); end if;
  if not exists (select 1 from business_developers where user_id = p_dev) then return jsonb_build_object('success', false, 'error', 'not_developer'); end if;
  insert into developer_tasks (developer_id, title, details, kind, priority, due_on, target, created_by)
  values (p_dev, btrim(p_title), nullif(btrim(coalesce(p_details, '')), ''), coalesce(nullif(p_kind, ''), 'other'), coalesce(nullif(p_priority, ''), 'normal'), p_due, p_target, auth.uid())
  returning id into v_id;
  insert into developer_task_updates (task_id, author_id, note, status) values (v_id, auth.uid(), 'Task given', 'todo');
  begin
    insert into notifications (user_id, type, title, body, link)
    values (p_dev, 'info', 'New task from Wanda', btrim(p_title) || coalesce(' · due ' || to_char(p_due, 'FMDD Mon'), ''), '/dashboard?tab=tasks');
  exception when others then null; end;
  return jsonb_build_object('success', true, 'id', v_id);
end $$;
grant execute on function public.admin_assign_task(uuid, text, text, text, text, date, integer) to authenticated;

create or replace function public.admin_set_developer_targets(p_dev uuid, p_shops integer, p_events integer, p_revenue numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not dev_is_admin() then return jsonb_build_object('success', false, 'error', 'not_admin'); end if;
  update business_developers set target_shops = greatest(0, coalesce(p_shops, 0)), target_events = greatest(0, coalesce(p_events, 0)),
         target_revenue = greatest(0, coalesce(p_revenue, 0)) where user_id = p_dev;
  return jsonb_build_object('success', found);
end $$;
grant execute on function public.admin_set_developer_targets(uuid, integer, integer, numeric) to authenticated;

-- every developer's KPIs for a period, plus their open and recent tasks
create or replace function public.admin_developer_performance(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not dev_is_admin() then raise exception 'not_admin'; end if;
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

notify pgrst, 'reload schema';
