-- 28 December 2026. Safe to re-run. Newsletters go out a little each day: the email service sends 100 a day on our plan
-- (tickets and account emails included), and Wanda has more members than that. An admin starts an issue in the CMS;
-- the first batch goes at once and the daily job sends the rest, one batch a day, until everyone has it.
-- Each person is recorded as they're sent, so nobody gets an issue twice. Server only (row level security, no policies).

alter table public.newsletter_sends add column if not exists active boolean not null default false;
alter table public.newsletter_sends add column if not exists last_batch_at timestamptz;
alter table public.newsletter_sends add column if not exists finished_at timestamptz;

create table if not exists public.newsletter_recipients (
  key     text not null,
  email   text not null,
  sent_at timestamptz not null default now(),
  primary key (key, email)
);
alter table public.newsletter_recipients enable row level security;

select key, total, sent, active, finished_at from public.newsletter_sends order by created_at;
