-- ═══════════════════════════════════════════════════════════════
-- 18 November 2026. RUN THIS ONE. It includes everything in update-2026-11-16-experiences.sql
-- (safe to run even though you ran that one: nothing is lost or doubled), plus:
--  * curated experiences (listed by Wanda from public sources) and 15 of them, checked by hand;
--  * curated events (films, festivals listed by Wanda) name their real organisers and say they
--    were listed by Wanda, instead of showing Wanda as the host.
-- ═══════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════
-- Experiences, 16 November 2026. Safe to re-run. Run after the earlier updates.
-- Bookable things to do: boat cruises, beach days, tours, classes, food tours.
--  * An experience is the page people see (photos, what's included, the price per person).
--  * Each date it runs is an ordinary ticketed event linked to it (events.experience_id), kept off
--    the Events lists (visibility 'private': its link works, it isn't listed). So booking a date is
--    buying a ticket: the same payment, pass, check-in and guest list as every other event.
--  * A new experience waits for the Wanda team ('pending') before it shows to the public.
--  * Curated ones (curated = true) are listed by the Wanda team from public details: no dates on
--    Wanda, just how to go (their site, their number), what it costs as reported, and where it is.
--    When an operator joins, the same page can take bookings.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.analytics_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role(), '') = 'service_role'
      or exists (select 1 from profiles where id = auth.uid() and lower(coalesce(role, '')) in ('admin', 'super_admin', 'moderator', 'editor'))
$$;

create table if not exists public.experiences (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  operator_id   uuid not null references auth.users(id) on delete cascade,
  title         text not null check (char_length(title) between 4 and 80),
  summary       text check (char_length(summary) <= 140),
  description   text check (char_length(description) <= 4000),
  category      text not null default 'tour' check (category in ('boat', 'beach', 'tour', 'food', 'class', 'nightlife', 'wellness', 'adventure', 'culture', 'other')),
  photos        jsonb not null default '[]'::jsonb,
  duration_min  integer check (duration_min between 15 and 2880),
  area          text check (char_length(area) <= 60),
  meeting_point text check (char_length(meeting_point) <= 200),
  lat           double precision,
  lng           double precision,
  includes      jsonb not null default '[]'::jsonb,
  bring         jsonb not null default '[]'::jsonb,
  price         integer check (price is null or price between 500 and 5000000),
  group_size    integer not null default 10 check (group_size between 1 and 500),
  status        text not null default 'pending' check (status in ('pending', 'published', 'paused', 'rejected')),
  review_note   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.experiences alter column price drop not null;
alter table public.experiences drop constraint if exists experiences_price_check;
alter table public.experiences add constraint experiences_price_check check (price is null or price between 500 and 5000000);
alter table public.experiences add column if not exists curated     boolean not null default false;
alter table public.experiences add column if not exists price_note  text check (char_length(price_note) <= 200);
alter table public.experiences add column if not exists hours       text check (char_length(hours) <= 160);
alter table public.experiences add column if not exists website     text check (char_length(website) <= 300);
alter table public.experiences add column if not exists booking_url text check (char_length(booking_url) <= 300);
alter table public.experiences add column if not exists phone       text check (char_length(phone) <= 30);
alter table public.experiences add column if not exists instagram   text check (char_length(instagram) <= 60);
alter table public.experiences add column if not exists source_url  text check (char_length(source_url) <= 300);
alter table public.experiences add column if not exists checked_on  date;
create index if not exists experiences_status on public.experiences (status, created_at desc);
create index if not exists experiences_operator on public.experiences (operator_id);

alter table public.experiences enable row level security;
drop policy if exists "experiences_read" on public.experiences;
create policy "experiences_read" on public.experiences for select
  using (status = 'published' or operator_id = auth.uid() or public.analytics_is_admin());
drop policy if exists "experiences_insert_own" on public.experiences;
create policy "experiences_insert_own" on public.experiences for insert to authenticated
  with check (operator_id = auth.uid());
drop policy if exists "experiences_update_own" on public.experiences;
create policy "experiences_update_own" on public.experiences for update to authenticated
  using (operator_id = auth.uid() or public.analytics_is_admin())
  with check (operator_id = auth.uid() or public.analytics_is_admin());
drop policy if exists "experiences_delete_own" on public.experiences;
create policy "experiences_delete_own" on public.experiences for delete to authenticated
  using (operator_id = auth.uid() or public.analytics_is_admin());

-- Only the Wanda team approves. The operator can pause and resume one that's been approved; they
-- can't publish their own or change who owns it. A declined one can be fixed and sent again.
create or replace function public.guard_experience() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if coalesce(auth.role(), 'service_role') not in ('authenticated', 'anon') or public.analytics_is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.review_note := null; new.curated := false;
    return new;
  end if;
  new.operator_id := old.operator_id;
  new.curated := old.curated;
  new.review_note := old.review_note;
  if new.status is distinct from old.status
     and not (old.status in ('published', 'paused') and new.status in ('published', 'paused'))
     and not (old.status = 'rejected' and new.status = 'pending') then -- fixed and sent again
    new.status := old.status;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_experience on public.experiences;
create trigger trg_guard_experience before insert or update on public.experiences
  for each row execute function public.guard_experience();

-- ── dates: events linked to an experience ──
alter table public.events add column if not exists experience_id uuid references public.experiences(id) on delete set null;
create index if not exists events_experience on public.events (experience_id, start_date) where experience_id is not null;

-- a date can only be added to your own experience (and stays with it)
create or replace function public.guard_event_experience() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.experience_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.experience_id is not distinct from old.experience_id then return new; end if;
  if not exists (select 1 from experiences x where x.id = new.experience_id and x.operator_id = new.organizer_id) then
    raise exception 'This experience belongs to someone else' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_event_experience on public.events;
create trigger trg_guard_event_experience before insert or update of experience_id on public.events
  for each row execute function public.guard_event_experience();

-- The dates people can book, with the places left on each (for the experience page).
create or replace function public.experience_sessions(p_experience uuid)
returns table (id uuid, slug text, start_date timestamptz, start_time text, price numeric, max_capacity integer, places_left integer)
language sql stable security definer set search_path = public as $$
  select e.id, e.slug, e.start_date, e.start_time::text, e.price::numeric, e.max_capacity,
         case when e.max_capacity is null then null else greatest(0, e.max_capacity - event_places_taken(e.id))::integer end
    from events e
    join experiences x on x.id = e.experience_id
   where e.experience_id = p_experience
     and e.status = 'published' and e.kind = 'event'
     and e.start_date > now() - interval '2 hours'
     and (x.status = 'published' or x.operator_id = auth.uid() or public.analytics_is_admin())
   order by e.start_date
   limit 120
$$;
grant execute on function public.experience_sessions(uuid) to anon, authenticated;

-- The list page: published experiences with their next date and how many dates are open.
drop function if exists public.experiences_list(text, integer);
create or replace function public.experiences_list(p_category text default null, p_limit integer default 60)
returns table (id uuid, slug text, title text, summary text, category text, photos jsonb, duration_min integer, area text, price integer, next_date timestamptz, open_dates integer, curated boolean, price_note text)
language sql stable security definer set search_path = public as $$
  select x.id, x.slug, x.title, x.summary, x.category, x.photos, x.duration_min, x.area, x.price,
         s.next_date, coalesce(s.open_dates, 0)::integer, x.curated, x.price_note
    from experiences x
    left join lateral (
      select min(e.start_date) next_date, count(*) open_dates
        from events e
       where e.experience_id = x.id and e.status = 'published' and e.start_date > now()
         and (e.max_capacity is null or e.max_capacity > event_places_taken(e.id))
    ) s on true
   where x.status = 'published' and (p_category is null or x.category = p_category)
   order by (s.next_date is null), s.next_date, (jsonb_array_length(x.photos) = 0), x.created_at
   limit least(greatest(coalesce(p_limit, 60), 1), 200)
$$;
grant execute on function public.experiences_list(text, integer) to anon, authenticated;

-- The Wanda team hears about a new experience to review; the operator hears the decision.
create or replace function public.notify_experience() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT' and new.status = 'pending') or (tg_op = 'UPDATE' and new.status = 'pending' and old.status = 'rejected') then
    insert into notifications (user_id, type, title, body, icon, link)
    select p.id, 'listing', left('Experience to review · ' || new.title, 120), 'Open the CMS to approve or decline it.', '', '/admin'
      from profiles p where lower(coalesce(p.role, '')) in ('admin', 'super_admin', 'moderator');
  elsif new.status is distinct from old.status and ((new.status = 'published' and old.status in ('pending', 'rejected')) or new.status = 'rejected') then
    insert into notifications (user_id, type, title, body, icon, link)
    values (new.operator_id, 'listing',
      case when new.status = 'published' then left('Your experience is live · ' || new.title, 120) else left('Your experience needs changes · ' || new.title, 120) end,
      case when new.status = 'published' then 'People can book it now. Share the link to get your first guests.' else coalesce(nullif(new.review_note, ''), 'Open it to see what to change, then send it again.') end,
      '', '/experiences/' || new.slug);
  end if;
  return new;
exception when others then return new; -- a notification problem never blocks the save
end $$;
drop trigger if exists trg_notify_experience on public.experiences;
create trigger trg_notify_experience after insert or update of status on public.experiences
  for each row execute function public.notify_experience();

-- ── The first experiences, curated by the Wanda team (checked on the web, 17 November 2026) ──
-- Only what public sources say. Photos only where the picture itself proves the place (a sign in
-- view); several older site photos turned out to be of somewhere else, so the rest use the category tile. Prices and hours in Lagos change often and the sources don't
-- always agree, so they're shown as reported, with "confirm before you go". Owned by the first
-- Wanda admin; nothing is overwritten on a re-run (insert ... on conflict do nothing).
do $$
declare v_admin uuid;
begin
  select p.id into v_admin from profiles p join auth.users u on u.id = p.id
   where lower(coalesce(p.role, '')) in ('super_admin', 'admin') order by (lower(p.role) = 'super_admin') desc, u.created_at limit 1;
  if v_admin is null then raise notice 'No admin account yet: curated experiences skipped'; return; end if;

  insert into public.experiences (slug, operator_id, curated, status, title, summary, description, category, photos, duration_min, area, meeting_point, includes, bring, price, price_note, hours, website, booking_url, phone, instagram, source_url, checked_on, group_size)
  values
  ('lekki-conservation-centre-canopy-walk', v_admin, true, 'published',
   'Canopy walk at Lekki Conservation Centre',
   'A walk through the treetops on one of Africa’s longest canopy walkways',
   E'The Lekki Conservation Centre is a nature reserve run by the Nigerian Conservation Foundation on the Lekki-Epe Expressway. Its canopy walkway is about 400 metres long and is described as the longest in Africa: a series of rope bridges high over the forest.\n\nOn the ground there are boardwalks through the wetland, and you may see monkeys and birds. Go early or late in the day when it’s cooler.',
   'adventure', '[]'::jsonb, 180, 'Lekki',
   'KM 19, Lekki-Epe Expressway, Lekki (on the right as you drive from Lekki towards Ajah)',
   '["Boardwalks through the reserve", "The canopy walkway (with the canopy ticket)"]'::jsonb, '["Comfortable shoes", "Water", "Insect repellent"]'::jsonb,
   null, 'Reported: ₦2,000 entry, or ₦4,000 with the canopy walk. Confirm at the gate.', 'Reported: daily, 10am to 6pm', 'https://ncf.org.ng', null, null, null,
   'https://www.atlasobscura.com/places/lekki-conservation-center-canopy-walkway', '2026-11-17', 50),

  ('tarkwa-bay-beach-day', v_admin, true, 'published',
   'Tarkwa Bay beach day by boat',
   'A sheltered beach you can only reach by boat, a short ride from Victoria Island',
   E'Tarkwa Bay is a beach on the far side of the Lagos harbour, sheltered by breakwaters, so the water is calmer than most Lagos beaches. You can only get there by boat.\n\nBoats leave from jetties including Tarzan Marine (Victoria Island), Mekwe Jetty and Marina. The ride is about 15 to 30 minutes. Fares change often: agree the price, and the return trip, before you board.',
   'beach', '[]'::jsonb, 360, 'Lagos Island',
   'Boats from Tarzan Marine (Victoria Island), Mekwe Jetty or Marina', '[]'::jsonb, '["Cash for the boat and chairs", "Sunscreen", "A life jacket if your boat doesn’t give one"]'::jsonb,
   null, 'Boat fares and beach fees change often. Agree the price, return included, at the jetty.', null, null, null, null, null,
   'https://www.theworldbucketlist.com/?p=16783', '2026-11-17', 50),

  ('kalakuta-museum-fela-home', v_admin, true, 'published',
   'Kalakuta Museum: inside Fela’s home',
   'The house where Fela Kuti lived, now a museum, with a rooftop bar',
   E'Kalakuta Museum is the former home of Afrobeat legend Fela Anikulapo-Kuti in Ikeja, kept as a museum. His rooms and belongings are kept on display.\n\nThere is a rooftop bar; it’s run separately and may need booking ahead. The New Afrika Shrine, where his sons still play, is a short drive away.',
   'culture', '[]'::jsonb, 90, 'Ikeja',
   '7 Gbemisola Street, off Allen Avenue, Ikeja', '["Fela’s rooms and belongings"]'::jsonb, '[]'::jsonb,
   null, 'Reported entry fees vary widely. Confirm at the gate.', 'Reported: weekdays, late morning to 6pm. Confirm before you go.', 'https://felakuti.com/legacy/kalakuta-museum', null, null, null,
   'https://felakuti.com/legacy/kalakuta-museum', '2026-11-17', 40),

  ('nike-art-gallery-visit', v_admin, true, 'published',
   'Nike Art Gallery',
   'Four floors of Nigerian art, free to walk in',
   E'Nike Art Gallery in Lekki, founded by artist Nike Davies-Okundaye, has four floors of Nigerian art: paintings, sculpture, beadwork, adire and textiles. It’s free to walk in, and much of the work is for sale.\n\nGive yourself at least two hours. Guided tours are reported to be available for a small fee.',
   'culture', '["/images/sites/nike-art_image_1.jpg"]'::jsonb, 120, 'Lekki',
   '2 Oba Yekini Elegushi Road, Lekki Phase 1', '["Free entry", "Four floors of art"]'::jsonb, '[]'::jsonb,
   null, 'Free to enter.', 'Reported: 10am to 6pm; Sundays 1pm to 6pm', 'https://nikeart.com', null, null, null,
   'https://www.atlasobscura.com/places/nike-centre-for-art-and-culture', '2026-11-17', 50),

  ('badagry-slave-route-day-trip', v_admin, true, 'published',
   'Badagry slave route day trip',
   'The Seriki Abass barracoon, the relics museum and the Point of No Return',
   E'Badagry, on the coast west of Lagos, was a major port of the Atlantic slave trade. A day there usually takes in the Seriki Abass slave barracoon, the Mobee slave relics museum and, by boat to Gberefu Island, the Point of No Return, where captives were taken to the ships.\n\nMany operators run guided trips from Lagos that take most of a day, with transport and fees included. You can also go on your own: the Point of No Return is reached by boat, then a walk of about 30 minutes.',
   'tour', '["/images/sites/badagry-heritage_image_2.jpg"]'::jsonb, 480, 'Badagry',
   'Badagry town; boats to Gberefu Island leave from the marina', '[]'::jsonb, '["Comfortable clothes", "Sunscreen", "Water"]'::jsonb,
   null, 'Guided trips from Lagos vary a lot in price. Confirm what’s included.', null, null, null, null, null,
   'https://globalpressjournal.com/africa/nigeria/history-atlantic-slave-trade-chronicled-museums-monuments-badagry-nigeria/', '2026-11-17', 50),

  ('freedom-park-lagos', v_admin, true, 'published',
   'Freedom Park, Lagos Island',
   'The old Broad Street prison, now a park for concerts, art and food',
   E'Freedom Park is a memorial and leisure park on the site of the colonial-era Broad Street Prison on Lagos Island. Parts of the old prison are kept, and the grounds host concerts, art shows, festivals and markets, with places to eat and drink.\n\nIt’s busiest on event nights. Check what’s on before you go.',
   'culture', '[]'::jsonb, 120, 'Lagos Island',
   '1 Broad Street, Lagos Island', '[]'::jsonb, '[]'::jsonb,
   null, 'Reported: about ₦500 entry; some events charge more or are free.', null, 'https://freedomparklagos.com', null, null, null,
   'https://www.discoverlagos.ng/post/freedom-park-a-symbol-of-lagos-heritage-and-creativity', '2026-11-17', 50),

  ('femi-kuti-live-new-afrika-shrine', v_admin, true, 'published',
   'Femi Kuti live at the New Afrika Shrine',
   'Afrobeat where Fela’s legacy lives on',
   E'The New Afrika Shrine in Ikeja, run by Femi and Yeni Kuti, is the home of Afrobeat in Lagos. Femi Kuti and his band Positive Force are reported to play there on Thursdays and Sundays, for about three hours.\n\nSchedules change and dates aren’t always announced far ahead, so check the Shrine’s social pages before you go. Every October it hosts Felabration, a week of concerts for Fela.',
   'nightlife', '["/images/sites/new-afrika-shrine_image_2.jpg"]'::jsonb, 180, 'Ikeja',
   'New Afrika Shrine, Agidingbi, Ikeja', '[]'::jsonb, '[]'::jsonb,
   null, 'A cover charge may apply and can vary by night.', 'Reported: Femi Kuti plays Thursdays and Sundays', 'https://felakuti.com/legacy/new-afrika-shrine', null, null, null,
   'https://en.wikipedia.org/wiki/New_Afrika_Shrine', '2026-11-17', 50),

  ('lekki-leisure-lake-water-sports', v_admin, true, 'published',
   'Water sports at Lekki Leisure Lake',
   'Jet skis, pontoon and pedal boats, quad bikes and a zip line',
   E'Lekki Leisure Lake is a family leisure park on a lake off Lekki Phase 1. Reported activities include jet skis, wave boats, pontoon boats, pedal boats, banana floats, quad bikes and a zip line, each paid for separately on top of entry.\n\nIt’s reported to open mainly on weekends and public holidays.',
   'adventure', '[]'::jsonb, 180, 'Lekki',
   'Adekunle Animashaun Drive, Marwa, off Lekki Phase 1', '[]'::jsonb, '["Clothes that can get wet"]'::jsonb,
   null, 'Reported: entry is separate from each activity. Prices change; confirm on the day.', 'Reported: weekends and public holidays, 12pm to 10pm', null, null, null, null,
   'https://www.myguidenigeria.com/travel-articles/lekki-leisure-lake', '2026-11-17', 50),

  ('terra-kulture-plays-and-art', v_admin, true, 'published',
   'A play at Terra Kulture',
   'Stage plays, musicals and art in Victoria Island',
   E'Terra Kulture, founded by Bolanle Austen-Peters, is an arts centre in Victoria Island with a theatre, a gallery and a restaurant. It stages plays and musicals, often on weekends, and runs exhibitions, Nigerian language classes and book readings.\n\nCheck the current programme and buy tickets on their site.',
   'culture', '[]'::jsonb, 150, 'Victoria Island',
   'Plot 1376 Tiamiyu Savage Street, Victoria Island', '[]'::jsonb, '[]'::jsonb,
   null, 'Ticket prices depend on the show.', null, 'https://www.terrakulture.com', 'https://www.terrakulture.com', null, null,
   'https://en.wikipedia.org/wiki/Terra_Kulture', '2026-11-17', 50),

  ('john-randle-centre-yoruba-culture', v_admin, true, 'published',
   'John Randle Centre for Yoruba Culture and History',
   'A modern museum of Yoruba life, across from the National Museum',
   E'The John Randle Centre is a museum of Yoruba culture and history in Onikan, Lagos Island, opposite the National Museum and beside the MUSON Centre. It tells the story of Yoruba life, belief, art and language through modern galleries.\n\nIt’s easy to pair with the National Museum on the same day.',
   'culture', '[]'::jsonb, 120, 'Onikan',
   'Onikan, Lagos Island, opposite the National Museum', '[]'::jsonb, '[]'::jsonb,
   null, 'Reported: ₦5,000 for adults, free for children under 10.', 'Reported: 10am to 6pm, closed one weekday. Confirm before you go.', null, null, null, null,
   'https://www.discoverlagos.ng/post/exploring-lagos-discover-the-john-randle-centre-for-yoruba-culture-and-history', '2026-11-17', 50),

  ('omu-resort-day-out', v_admin, true, 'published',
   'A day at Omu Resort',
   'Zoo, quad bikes, archery and paintball in Ibeju-Lekki',
   E'Omu Resort in Bogije, Ibeju-Lekki, is a family resort about 45 minutes’ drive from the first Lekki toll gate. Reported attractions include a zoo, horse riding, quad bikes, archery and paintball. Entry covers the general play areas; some activities cost extra.',
   'adventure', '[]'::jsonb, 360, 'Ibeju-Lekki',
   'Bogije, Lekki-Epe Expressway, Ibeju-Lekki', '[]'::jsonb, '[]'::jsonb,
   null, 'Reported: entry around ₦3,000, with some activities extra. Confirm before you go.', null, 'https://www.omuresort.com', null, null, null,
   'https://myguidenigeria.com/things-to-do/omu-resort', '2026-11-17', 50),

  ('lufasi-nature-park', v_admin, true, 'published',
   'LUFASI Nature Park',
   'Forest walking trails off the Lekki-Epe Expressway',
   E'LUFASI Nature Park is a protected forest park on the Lekki-Epe Expressway with marked walking trails through the trees. It’s a quieter, shaded alternative to the city and suits families and walking groups.',
   'adventure', '[]'::jsonb, 120, 'Lekki-Epe Expressway',
   'KM 41, Lekki-Epe Expressway, at Majek First Gate, beside Fara Park Estate', '[]'::jsonb, '["Comfortable shoes", "Water", "Insect repellent"]'::jsonb,
   null, 'Reported: ₦1,000 to ₦1,500 for adults, ₦500 for children. Confirm at the gate.', 'Reported: Monday to Saturday 10am to 5pm, Sunday 12pm to 5pm', null, null, null, null,
   'https://wakaabuja.com/lufasi-nature-park-lagos/', '2026-11-18', 50),

  ('kayaking-lagos-lagoon-lekki', v_admin, true, 'published',
   'Kayaking on the lagoon in Lekki Phase 1',
   'An hour on the water off Admiralty Way',
   E'Kayak operators work from the lagoon front off Admiralty Way in Lekki Phase 1, among them Kampari Tours and Kayak In Lagos. An hour’s paddle usually comes with a short lesson and a life jacket, so beginners are welcome.

Operators are reported to open mainly on weekends and public holidays. Call ahead to book a slot.',
   'adventure', '[]'::jsonb, 60, 'Lekki Phase 1',
   'Lagoon front off Admiralty Way, Lekki Phase 1', '["A life jacket", "A short lesson before you set off"]'::jsonb, '["Clothes that can get wet", "Sunscreen"]'::jsonb,
   null, 'Reported: about ₦5,000 to ₦7,500 per person for an hour. Confirm with the operator.', 'Reported: mainly weekends and public holidays', null, null, null, null,
   'https://medium.com/@plazzaaHQ/kayaking-in-lagos-b06361d918b8', '2026-11-18', 20),

  ('national-museum-lagos', v_admin, true, 'published',
   'National Museum Lagos',
   'Nigeria’s national collection of art and history, in Onikan',
   E'The National Museum in Onikan, Lagos Island, is Nigeria’s national museum of art, archaeology and history. Guided tours are reported to be available.

The John Randle Centre for Yoruba Culture and History is just across the road, so it’s easy to see both in one visit.',
   'culture', '[]'::jsonb, 90, 'Onikan',
   'Awolowo Road, Onikan, Lagos Island', '[]'::jsonb, '[]'::jsonb,
   null, 'Reported fees differ between sources: call the museum to confirm before you go.', 'Reported hours differ between sources: confirm before you go.', null, null, null, null,
   'https://www.pulse.ng/lifestyle/food-travel/a-brief-walk-into-the-nigerian-national-museum/6sghl2z', '2026-11-18', 50),

  ('lekki-arts-and-crafts-market', v_admin, true, 'published',
   'Lekki Arts and Crafts Market',
   'Paintings, carvings, beads and fabric, and room to haggle',
   E'The Lekki Arts and Crafts Market, also called the Oba Elegushi market, is a cluster of stalls selling paintings, wood carvings, masks, beads, textiles and leather goods. Prices are open to haggling.

It’s off the Lekki-Epe Expressway between the fourth and fifth roundabouts. Nike Art Gallery is a short drive away.',
   'culture', '[]'::jsonb, 90, 'Lekki',
   'Oba Elegushi Street, off the Lekki-Epe Expressway, Lekki', '[]'::jsonb, '["Cash", "Time to haggle"]'::jsonb,
   null, 'Free to walk in; prices are agreed with each seller.', 'Reported: daytime, about 9am to 6pm', null, null, null, null,
   'https://thelagosweekender.com/?p=9512', '2026-11-18', 50)
  on conflict (slug) do update set
    title = excluded.title, summary = excluded.summary, description = excluded.description, category = excluded.category, photos = excluded.photos,
    duration_min = excluded.duration_min, area = excluded.area, meeting_point = excluded.meeting_point, includes = excluded.includes, bring = excluded.bring,
    price_note = excluded.price_note, hours = excluded.hours, website = excluded.website, booking_url = excluded.booking_url, phone = excluded.phone,
    source_url = excluded.source_url, checked_on = excluded.checked_on
    where experiences.curated;
end $$;

-- ── Curated events: the real organiser, and "listed by Wanda" ──
-- Films and festivals the Wanda team lists so people can find them. The organiser shown is the
-- film's producer or distributor, or the festival's organiser, as public sources name them;
-- Wanda is never shown as the host. Only staff can mark an event curated.
alter table public.events add column if not exists curated boolean not null default false;
alter table public.events add column if not exists source_url text check (char_length(source_url) <= 300);

create or replace function public.guard_event_curated() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), 'service_role') in ('authenticated', 'anon') and not public.analytics_is_admin() then
    new.curated := case when tg_op = 'UPDATE' then old.curated else false end;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_event_curated on public.events;
create trigger trg_guard_event_curated before insert or update of curated on public.events
  for each row execute function public.guard_event_curated();

update public.events set curated = true,
  organizer_name = 'FAAN TV (Funke Akindele Network), distributed by FilmOne Entertainment', organizer_logo_url = null,
  source_url = 'https://culturecustodian.com/funke-akindele-announces-new-feature-film-the-four-set-for-global-release-on-december-11/'
 where slug = 'the-four-in-cinemas-2026';

update public.events set curated = true,
  organizer_name = 'Damilola Orimogunje, distributed in West Africa by FilmOne', organizer_logo_url = null,
  source_url = 'https://www.screendaily.com/news/dear-ajayi-first-nigerian-film-in-giornate-degli-autori-boarded-for-sales/5218815.article'
 where slug = 'dear-ajayi-in-cinemas-2026';

update public.events set curated = true,
  organizer_name = 'Produced by Emmanuel Izuoba, with Nancy Isime as executive producer', organizer_logo_url = null,
  source_url = 'https://www.bellanaija.com/2026/10/nancy-isime-loving-itohan-movie-trailer/'
 where slug = 'loving-itohan-in-cinemas-2026';

update public.events set curated = true,
  organizer_name = 'Directed by Akay Mason', organizer_logo_url = null,
  source_url = 'https://www.bellanaija.com/2026/11/nollywood-movies-cinemas-november-2026/'
 where slug = 'no-fury-in-cinemas-2026';

update public.events set curated = true,
  organizer_name = 'Femi Adebayo, on Netflix', organizer_logo_url = null,
  source_url = 'https://von.gov.ng/femi-adebayo-to-premier-jagun-jagun-2-on-netflix/'
 where slug = 'jagun-jagun-2-netflix-2026';

update public.events set curated = true,
  organizer_name = 'Livespot360 (Detty December Fest)', organizer_logo_url = null,
  links = jsonb_build_object('website', 'https://dettydecfest.com', 'instagram', '@dettydecfest'),
  source_url = 'https://www.musicinafrica.net/node/372780'
 where slug = 'detty-december-fest-2026';

notify pgrst, 'reload schema';
