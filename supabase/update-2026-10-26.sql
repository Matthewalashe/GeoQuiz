-- ═══════════════════════════════════════════════════════════════
-- Wanda update 2026-10-26. Run after update-2026-10-25.sql. Safe to re-run.
--   1. Made in Nigeria: shops confirm that what they sell is made in Nigeria or by Nigerians
--      (Wanda only sells and promotes Nigerian-made products, services and crafts).
--   2. Profile completeness for shops, artisans, brands and everyone else, scored the same way as
--      the app (src/lib/completeness.js), with a reminder every few days until it reaches 100%.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Made in Nigeria ──
alter table public.business_listings add column if not exists made_in_nigeria boolean not null default false;
alter table public.business_listings add column if not exists made_in_nigeria_at timestamptz;

-- ── 2. Completeness ──
-- the length of a list stored as a json array, a text array or a json string
create or replace function public.list_len(v jsonb) returns integer language plpgsql immutable as $$
begin
  if v is null then return 0; end if;
  if jsonb_typeof(v) = 'array' then return jsonb_array_length(v); end if;
  if jsonb_typeof(v) = 'string' then
    begin return coalesce(jsonb_array_length((v #>> '{}')::jsonb), 0); exception when others then return 0; end;
  end if;
  return 0;
end $$;

create or replace function public.is_image_url(v text) returns boolean language sql immutable as $$
  select coalesce(v ~ '^(https?://|/|blob:|data:image/)', false)
$$;

-- each check, in the same order as the app (the first missing one is the reminder's "next step")
create or replace function public.listing_checks(l business_listings) returns table (label text, done boolean)
language sql stable as $$
  select * from (values
    ('Add your logo', is_image_url(l.logo_url)),
    ('Add at least 3 photos of your shop or work', list_len(to_jsonb(l.photos)) >= 3),
    ('Describe what you do (a few sentences)', length(btrim(coalesce(l.description, ''))) >= 80),
    ('Add a phone or WhatsApp number', coalesce(btrim(l.phone), '') <> '' or coalesce(btrim(l.whatsapp), '') <> ''),
    ('Put your shop on the map', l.lat is not null and l.lng is not null),
    ('Add your opening hours', l.hours is not null and l.hours::text not in ('{}', 'null', '""', '')),
    ('Add your Instagram or website', coalesce(btrim(l.instagram), '') <> '' or coalesce(btrim(l.website), '') <> ''),
    (case when l.listing_type = 'handyman' then 'Add your years of experience' else 'Add 3 products with photos and prices' end,
     case when l.listing_type = 'handyman' then coalesce(l.experience_years, 0) > 0
          else (select count(*) from jsonb_array_elements(case when jsonb_typeof(l.catalog) = 'array' then l.catalog else '[]'::jsonb end) c
                 where coalesce(btrim(c->>'name'), '') <> '' and coalesce((c->>'price')::numeric, 0) > 0 and is_image_url(c->>'image')) >= 3 end),
    ('Confirm what you sell is made in Nigeria', l.made_in_nigeria),
    ('Take payments on Wanda', case when l.listing_type = 'handyman' then null else coalesce(l.accepts_payments, false) end),
    ('Add a wide cover photo for your brand page', case when l.verified_brand then is_image_url(l.cover_url) else null end)
  ) as t(label, done)
  where done is not null
$$;

create or replace function public.listing_completeness(l business_listings) returns integer language sql stable as $$
  select coalesce(round(100.0 * count(*) filter (where done) / nullif(count(*), 0))::integer, 100) from listing_checks(l)
$$;

create or replace function public.user_checks(p profiles) returns table (label text, done boolean)
language sql stable as $$
  select * from (values
    ('Add a profile photo', is_image_url(p.avatar_url)),
    ('Add a cover photo', is_image_url(p.cover_image)),
    ('Add your name', coalesce(btrim(p.full_name), '') <> ''),
    ('Choose a username', coalesce(btrim(p.username), '') <> ''),
    ('Write a short bio', length(btrim(coalesce(p.bio, ''))) >= 20),
    ('Add where you are', coalesce(btrim(p.location), '') <> ''),
    ('Add your phone number', coalesce(btrim(p.phone), '') <> '')
  ) as t(label, done)
$$;

create or replace function public.user_completeness(p profiles) returns integer language sql stable as $$
  select coalesce(round(100.0 * count(*) filter (where done) / nullif(count(*), 0))::integer, 100) from user_checks(p)
$$;

-- the daily job (/api/cron): shops every 5 days, everyone else every 10, until they reach 100%
create or replace function public.completeness_nudges() returns jsonb
language plpgsql security definer set search_path = public as $$
declare l business_listings; p profiles; v_pct integer; v_next text; shops integer := 0; people integer := 0;
begin
  for l in select bl.* from business_listings bl
            where bl.status = 'approved' and bl.submitted_by is not null
              and not exists (select 1 from notifications n where n.user_id = bl.submitted_by and n.type = 'business_update'
                                and n.link = '/business/' || bl.id and n.created_at > now() - interval '5 days')
            limit 500 loop
    v_pct := listing_completeness(l);
    continue when v_pct >= 100;
    select label into v_next from listing_checks(l) where not done limit 1;
    insert into notifications (user_id, type, title, body, link)
    values (l.submitted_by, 'business_update', l.name || ' is ' || v_pct || '% complete',
            'Next: ' || lower(left(v_next, 1)) || substr(v_next, 2) || '. Complete shops get found, trusted and paid more on Wanda.', '/business/' || l.id);
    shops := shops + 1;
  end loop;
  for p in select pr.* from profiles pr
            where pr.created_at < now() - interval '1 day'
              and not exists (select 1 from notifications n where n.user_id = pr.id and n.type = 'info'
                                and n.link = '/profile/edit' and n.created_at > now() - interval '10 days')
            limit 500 loop
    v_pct := user_completeness(p);
    continue when v_pct >= 100;
    select label into v_next from user_checks(p) where not done limit 1;
    insert into notifications (user_id, type, title, body, link)
    values (p.id, 'info', 'Your profile is ' || v_pct || '% complete',
            'Next: ' || lower(left(v_next, 1)) || substr(v_next, 2) || '. It helps people and shops know who they’re talking to.', '/profile/edit');
    people := people + 1;
  end loop;
  return jsonb_build_object('shops', shops, 'people', people);
end $$;
revoke execute on function public.completeness_nudges() from public, anon, authenticated;
