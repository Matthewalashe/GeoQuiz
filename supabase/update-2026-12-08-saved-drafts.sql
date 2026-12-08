-- 8 December 2026. Safe to re-run.
-- Save and continue later: a half-filled event or business listing is kept on the person's account,
-- so switching apps, a reload or another phone never loses it. Only they can see their drafts.
-- kind: 'event' | 'listing'. ref: the id being edited, or '' for a new one.

create table if not exists public.saved_drafts (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('event', 'listing')),
  ref        text not null default '',
  title      text,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);

alter table public.saved_drafts enable row level security;
drop policy if exists "own saved drafts" on public.saved_drafts;
create policy "own saved drafts" on public.saved_drafts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.saved_drafts to authenticated;

select count(*) as saved_drafts from public.saved_drafts;
