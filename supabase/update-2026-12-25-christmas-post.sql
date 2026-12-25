-- 25 December 2026. Safe to re-run: the post goes up once.
-- Merry Christmas on Updates from @Wanda, with four photos and a link to the Christmas story.

insert into public.seller_posts (user_id, type, body, image_url, images, expires_at)
select p.id, 'update',
       E'Merry Christmas from all of us at Wanda 🎄\n\nNigeria''s Christmas began under one tree in Badagry in 1842. The surprising story of how it got so loud: visitnaija.online/things-to-do/surprising-truths-christmas-nigeria\n\n#Christmas',
       'https://visitnaija.online/images/cards/christmas-2026.jpg',
       '["https://visitnaija.online/images/cards/christmas-2026.jpg",
         "https://visitnaija.online/images/events/past/calabar-carnival-2.jpg",
         "https://visitnaija.online/images/stories/agia-tree-monument.jpg",
         "https://visitnaija.online/images/events/past/ibom-christmas-unplugged-2.jpg"]'::jsonb,
       now() + interval '100 years'
  from public.profiles p
 where p.role = 'admin'
   and not exists (select 1 from public.seller_posts where body like 'Merry Christmas from all of us at Wanda%')
 order by (lower(p.username) = 'wanda') desc, (lower(p.username) = 'matthewalashe') desc
 limit 1;

-- if the post is already up, its wording follows (Wanda links show as "Read here")
update public.seller_posts
   set body = E'Merry Christmas from all of us at Wanda 🎄\n\nNigeria''s Christmas began under one tree in Badagry in 1842. The surprising story of how it got so loud: visitnaija.online/things-to-do/surprising-truths-christmas-nigeria\n\n#Christmas'
 where body like 'Merry Christmas from all of us at Wanda%' and body like '%Read the surprising story%';

select s.id, pr.username, left(s.body, 60) as body, jsonb_array_length(s.images) as photos, s.created_at
  from public.seller_posts s join public.profiles pr on pr.id = s.user_id
 where s.body like 'Merry Christmas from all of us at Wanda%';
