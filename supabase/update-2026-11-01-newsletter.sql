-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-11-01: email newsletters to all users. Safe to re-run.
--   newsletter_sends stops an issue going out twice.
--   email_optouts holds the people who unsubscribed.
-- Only the server can use these tables (row level security with no policies).
-- ═══════════════════════════════════════════════════════════════
create table if not exists public.newsletter_sends (
  key text primary key,
  sent_by uuid references auth.users(id) on delete set null,
  total integer not null default 0,
  sent integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.newsletter_sends enable row level security;

create table if not exists public.email_optouts (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.email_optouts enable row level security;
