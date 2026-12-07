-- 7 December 2026 (third update). Safe to re-run. Organiser logos for events Wanda lists, from each organiser's own
-- website or Eventbrite profile; artists who organise their own shows get their photo (Wikimedia Commons). Only fills
-- events that have no logo yet.
with logos (organizer_name, logo) as (values
  ('Africa Fashion Week Nigeria', '/images/organisers/africa-fashion-week-nigeria.jpg'),
  ('Scopers Entertainment', '/images/organisers/badagry-to-the-world.jpg'),
  ('Black Boy Afrika', '/images/organisers/black-boy-afrika.jpg'),
  ('Carnival Calabar Commission', '/images/organisers/calabar-carnival.jpg'),
  ('Livespot360', '/images/organisers/detty-december-fest.jpg'),
  ('Elite Festival', '/images/organisers/elite-festival.jpg'),
  ('Flytime Promotions', '/images/organisers/flytime.jpg'),
  ('FutureFest', '/images/organisers/futurefest.jpg'),
  ('Future Fest', '/images/organisers/futurefest.jpg'),
  ('ICONIQ FEST (produced by Tobems)', '/images/organisers/iconiq-fest.svg'),
  ('Lagos feat. Paris', '/images/organisers/lagos-feat-paris.jpg'),
  ('Lagos State Ministry of Tourism, Arts and Culture', '/images/organisers/lagos-state.jpg'),
  ('Mainland BlockParty and The Plug', '/images/organisers/mainland-blockparty.jpg'),
  ('Mayorkun', '/images/organisers/mayorkun.jpg'),
  ('Naira Marley', '/images/organisers/naira-marley.jpg'),
  ('STiiM', '/images/organisers/stiim.jpg'),
  ('Street Souk', '/images/organisers/street-souk.jpg'),
  ('Victony, with Mainland BlockParty', '/images/organisers/victony.jpg')
)
update public.events e set organizer_logo_url = l.logo
  from logos l
 where e.organizer_name = l.organizer_name and e.curated and (e.organizer_logo_url is null or e.organizer_logo_url = '')
   and e.organizer_id in (select id from public.profiles where role = 'admin');

notify pgrst, 'reload schema';
