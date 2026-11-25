-- 25 November 2026. Safe to re-run. Events Wanda listed from public announcements show their real
-- organiser (or the artist or festival that announced them) with a logo or photo, never "Wanda".
-- They are marked curated, so the page shows the organiser card without a link to a Wanda profile.
update public.events e set organizer_name = v.name, organizer_logo_url = v.logo, curated = true
from (values
  ('lagos-biennial-2026',                  'Lagos Biennial',          null),
  ('future-fest-2026',                     'FutureFest',              null),
  ('asake-money-in-lagos-2026',            'FutureFest',              null),
  ('ybnl-the-reunion-2026',                'FutureFest',              null),
  ('alo-once-upon-a-song-2026',            'ÀLÓ',                     null),
  ('davido-oriade-residency-2026',         'Davido',                  '/images/organisers/davido.jpg'),
  ('dance-eko-2026',                       'Dance Èkó',               '/images/organisers/dance-eko.jpg'),
  ('iconiq-fest-2026',                     'ICONIQ Fest',             '/images/organisers/iconiq-fest.svg'),
  ('house-of-rnb-brandy-2026',             'Flytime Promotions',      null),
  ('rhythm-unplugged-2026',                'Flytime Promotions',      null),
  ('flytime-fest-2026',                    'Flytime Promotions',      null),
  ('waje-unexpected-christmas-2026',       'Waje',                    '/images/organisers/waje.jpg'),
  ('spinall-eko-groove-2026',              'SPINALL',                 '/images/organisers/spinall.jpg'),
  ('elite-fest-2026',                      'Elite Festival',          null),
  ('afrojazz-fest-2026',                   'AfroJazz Fest',           null),
  ('calabar-carnival-2026',                'Carnival Calabar Commission', null),
  ('adekunle-gold-greatest-showman-2026',  'Adekunle Gold',           '/images/organisers/adekunle-gold.jpg'),
  ('itoro-the-musical',                    'Terra Kulture',           '/images/organisers/terra-kulture.jpg'),
  ('laolu-gbenjo-gratitude-concert-2026',  'Laolu Gbenjo',            null),
  ('lagos-tech-fest-2027',                 'Eventhive',               null),
  ('tech-revolution-africa-2027',          'Tech Revolution Africa',  '/images/organisers/tech-revolution-africa.jpg'),
  ('detty-december-fest-2026',             'Livespot360',             null)
) as v(slug, name, logo)
where e.slug = v.slug;

-- The weekly event research names each event's organiser; approved events show that organiser, not Wanda.
alter table public.event_suggestions add column if not exists organizer_name text;
create or replace function public.suggest_events(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_room integer; v_added integer;
begin
  select greatest(0, 80 - count(*)) into v_room from event_suggestions where created_at > now() - interval '1 day';
  if v_room = 0 or jsonb_typeof(p_rows) <> 'array' then return jsonb_build_object('added', 0, 'reason', 'full'); end if;
  insert into event_suggestions (slug, title, category, venue_name, venue_address, city, start_date, end_date, start_time, is_free, price, description, source_url, source_name, organizer_name)
  select r->>'slug', left(r->>'title', 120), left(r->>'category', 40), left(r->>'venue_name', 160), left(r->>'venue_address', 200), left(r->>'city', 60),
         (r->>'start_date')::date, nullif(r->>'end_date', '')::date, left(nullif(r->>'start_time', ''), 5),
         coalesce((r->>'is_free')::boolean, false), nullif(r->>'price', '')::numeric, left(r->>'description', 2000), left(r->>'source_url', 400), left(r->>'source_name', 80), nullif(left(trim(coalesce(r->>'organizer_name', '')), 80), '')
    from jsonb_array_elements(p_rows) r
   where coalesce(r->>'slug', '') ~ '^[a-z0-9][a-z0-9-]{3,80}$'
     and length(coalesce(r->>'title', '')) between 3 and 120
     and length(coalesce(r->>'description', '')) between 20 and 2000
     and coalesce(r->>'source_url', '') ~ '^https://'
     and (r->>'start_date') ~ '^\d{4}-\d{2}-\d{2}$'
     and (r->>'start_date')::date between current_date and current_date + 200
     and not exists (select 1 from events e where e.slug = r->>'slug')
   limit v_room
  on conflict (slug) do nothing;
  get diagnostics v_added = row_count;
  if v_added > 0 then
    insert into notifications (user_id, type, title, body, link)
    select id, 'info', 'New events to review', v_added || ' upcoming ' || case when v_added = 1 then 'event is' else 'events are' end || ' waiting in the Event inbox.', '/admin'
      from profiles where role = 'admin';
  end if;
  return jsonb_build_object('added', v_added);
end $$;

create or replace function public.review_event_suggestion(p_id uuid, p_approve boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s event_suggestions; v_event uuid;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'not allowed' using errcode = '42501'; end if;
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
notify pgrst, 'reload schema';

-- old "Background photo: …" credit lines left in some descriptions
update public.events set description = regexp_replace(description, '\s*Background photo:[^\n]*', '', 'g') where description ~ 'Background photo:';
