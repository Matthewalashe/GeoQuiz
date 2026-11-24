-- ═══════════════════════════════════════════════════════════════
-- 24 November 2026. Safe to re-run.
--  1. The question bank: questions harvested daily from Wikidata (free, CC0) by
--     /api/cron?job=questions, played in Trivia next to the hand-written ones. Admins can hide any.
--  2. Live now: who is on Wanda this minute (signed in and guests), for the CMS.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. The question bank ──
create table if not exists public.bank_questions (
  id          text primary key,              -- e.g. wd-film-dir-Q123 (stable: never asked twice)
  source      text not null default 'wikidata',
  kind        text not null,                 -- film-director, film-year, book-author, town-state, person-kind
  category    text not null,                 -- film, literature, places, sport, music, culture, politics
  difficulty  text not null default 'medium',
  question    text not null,
  correct     text not null,
  options     jsonb not null,                -- four answers, the right one included
  fun_fact    text,
  source_url  text,
  status      text not null default 'live' check (status in ('live', 'hidden')),
  created_at  timestamptz not null default now()
);
create index if not exists bank_questions_live on public.bank_questions (category) where status = 'live';
alter table public.bank_questions enable row level security;
drop policy if exists "bank_questions_read" on public.bank_questions;
create policy "bank_questions_read" on public.bank_questions for select using (status = 'live');

-- the harvester adds rows (service role only); a question already there is left alone, so a
-- hidden one stays hidden
create or replace function public.bank_questions_add(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  insert into bank_questions (id, source, kind, category, difficulty, question, correct, options, fun_fact, source_url)
  select r->>'id', coalesce(r->>'source', 'wikidata'), r->>'kind', r->>'category', coalesce(r->>'difficulty', 'medium'),
         r->>'question', r->>'correct', r->'options', r->>'fun_fact', r->>'source_url'
    from jsonb_array_elements(p_rows) r
   where coalesce(r->>'id', '') <> '' and jsonb_array_length(r->'options') = 4
  on conflict (id) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.bank_questions_add(jsonb) from public, anon, authenticated;

-- n live questions in these categories that this player has never seen (random for guests;
-- the app also filters by what the phone has seen)
create or replace function public.bank_pick(p_n integer default 30, p_categories text[] default null)
returns setof public.bank_questions language sql stable security definer set search_path = public as $$
  select b.* from bank_questions b
   where b.status = 'live'
     and (p_categories is null or b.category = any(p_categories))
     and (auth.uid() is null or not exists (select 1 from question_seen s where s.user_id = auth.uid() and s.qid = b.id))
   order by random()
   limit least(greatest(coalesce(p_n, 30), 1), 100)
$$;
grant execute on function public.bank_pick(integer, text[]) to anon, authenticated;

create or replace function public.bank_question_hide(p_id text, p_hidden boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'not allowed'; end if;
  update bank_questions set status = case when p_hidden then 'hidden' else 'live' end where id = p_id;
end $$;
revoke execute on function public.bank_question_hide(text, boolean) from public, anon;
grant execute on function public.bank_question_hide(text, boolean) to authenticated;

create or replace function public.bank_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not analytics_is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'live', (select count(*) from bank_questions where status = 'live'),
    'hidden', (select count(*) from bank_questions where status = 'hidden'),
    'today', (select count(*) from bank_questions where created_at > now() - interval '1 day'),
    'by_kind', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'n', n) order by n desc), '[]') from (select kind, count(*) n from bank_questions where status = 'live' group by kind) k),
    'recent', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from (select id, kind, question, correct, status, created_at from bank_questions order by created_at desc limit 40) r));
end $$;
revoke execute on function public.bank_stats() from public, anon;
grant execute on function public.bank_stats() to authenticated;

-- ── 2. Live now ──
-- one row per device, refreshed every 45 seconds while Wanda is open and on screen
create table if not exists public.presence (
  device_id   text primary key,
  user_id     uuid,
  path        text,
  vertical    text,
  platform    text,
  standalone  boolean not null default false,
  city        text,
  country     text,
  last_seen   timestamptz not null default now()
);
create index if not exists presence_last_seen on public.presence (last_seen);
alter table public.presence enable row level security; -- no policies: only the functions below touch it

create table if not exists public.presence_peaks (
  day      date primary key,
  peak     integer not null,
  peak_at  timestamptz not null
);
alter table public.presence_peaks enable row level security;

create or replace function public.presence_ping(p_device text, p_path text, p_vertical text, p_platform text,
  p_standalone boolean, p_city text, p_country text)
returns void language plpgsql security definer set search_path = public as $$
declare v_now integer; v_day date := (now() at time zone 'Africa/Lagos')::date;
begin
  if p_device !~ '^[A-Za-z0-9_-]{8,64}$' then return; end if;
  insert into presence (device_id, user_id, path, vertical, platform, standalone, city, country, last_seen)
  values (p_device, auth.uid(), left(p_path, 200), left(p_vertical, 20), left(p_platform, 20), coalesce(p_standalone, false), left(p_city, 80), left(p_country, 4), now())
  on conflict (device_id) do update set user_id = coalesce(excluded.user_id, presence.user_id), path = excluded.path, vertical = excluded.vertical,
    platform = excluded.platform, standalone = excluded.standalone, city = coalesce(excluded.city, presence.city),
    country = coalesce(excluded.country, presence.country), last_seen = now();
  -- keep today's peak (the most people on at once)
  select count(*) into v_now from presence where last_seen > now() - interval '2 minutes';
  insert into presence_peaks (day, peak, peak_at) values (v_day, v_now, now())
  on conflict (day) do update set peak = excluded.peak, peak_at = excluded.peak_at where presence_peaks.peak < excluded.peak;
  -- tidy: devices gone for over a week
  if random() < 0.01 then delete from presence where last_seen < now() - interval '7 days'; end if;
end $$;
revoke execute on function public.presence_ping(text, text, text, text, boolean, text, text) from public;
grant execute on function public.presence_ping(text, text, text, text, boolean, text, text) to anon, authenticated;

-- for the CMS: who is on right now (seen in the last 2 minutes)
create or replace function public.presence_now()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Africa/Lagos')::date;
begin
  if not analytics_is_admin() then raise exception 'not allowed'; end if;
  return (
    with live as (select * from presence where last_seen > now() - interval '2 minutes')
    select jsonb_build_object(
      'online', (select count(*) from live),
      'signed_in', (select count(*) from live where user_id is not null),
      'guests', (select count(*) from live where user_id is null),
      'installed', (select count(*) from live where standalone),
      'last_15', (select count(*) from presence where last_seen > now() - interval '15 minutes'),
      'peak_today', (select peak from presence_peaks where day = v_day),
      'peak_at', (select peak_at from presence_peaks where day = v_day),
      'by_area', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(vertical, 'other') k, count(*) n from live group by 1) a),
      'by_city', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(city, 'Unknown') k, count(*) n from live group by 1 limit 8) c),
      'by_platform', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(platform, 'other') k, count(*) n from live group by 1) p),
      'pages', (select coalesce(jsonb_agg(jsonb_build_object('k', k, 'n', n) order by n desc), '[]') from (select coalesce(path, '/') k, count(*) n from live group by 1 order by 2 desc limit 8) g)
    ));
end $$;
revoke execute on function public.presence_now() from public, anon;
grant execute on function public.presence_now() to authenticated;

notify pgrst, 'reload schema';
