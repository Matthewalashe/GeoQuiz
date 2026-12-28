-- CMS → Mail → Letters: the letter as the sender edited it (words, headline picture, attachments), one per issue.
-- Only Wanda's server reads and writes it (it checks the sender is an admin or moderator). Safe to run twice.

create table if not exists public.newsletter_drafts (
  key        text primary key,
  content    jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.newsletter_drafts enable row level security;
revoke all on public.newsletter_drafts from anon, authenticated;

notify pgrst, 'reload schema';

select count(*) as saved_letters from public.newsletter_drafts;
