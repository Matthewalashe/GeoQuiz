-- 30 November 2026. Safe to re-run. Photos for 22 more film cast and crew who showed a blank card: each one's
-- profile photo from their own Instagram account (matched by name, with at least 20,000 followers so fan pages are
-- left out). Only fills people without a photo.
insert into public.movie_people (slug, name, photo, photo_credit, photo_source)
values
('lilian-esoro', 'Lilian Esoro', '/people/lilian-esoro.jpg', 'Instagram @lilianesoroo', 'https://www.instagram.com/lilianesoroo/'),
('jide-awobona', 'Jide Awobona', '/people/jide-awobona.jpg', 'Instagram @jideawobona', 'https://www.instagram.com/jideawobona/'),
('nkechi-blessing', 'Nkechi Blessing', '/people/nkechi-blessing.jpg', 'Instagram @nkechiblessingsunday', 'https://www.instagram.com/nkechiblessingsunday/'),
('charles-okocha', 'Charles Okocha', '/people/charles-okocha.jpg', 'Instagram @charles_okocha', 'https://www.instagram.com/charles_okocha/'),
('richard-mofe-damijo', 'Richard Mofe-Damijo', '/people/richard-mofe-damijo.jpg', 'Instagram @mofedamijo', 'https://www.instagram.com/mofedamijo/'),
('muka-ray', 'Muka Ray', '/people/muka-ray.jpg', 'Instagram @mukarayofficial', 'https://www.instagram.com/mukarayofficial/'),
('adebayo-tijani', 'Adebayo Tijani', '/people/adebayo-tijani.jpg', 'Instagram @adebayotijani', 'https://www.instagram.com/adebayotijani/'),
('dorathy-bachor', 'Dorathy Bachor', '/people/dorathy-bachor.jpg', 'Instagram @thedorathybachor', 'https://www.instagram.com/thedorathybachor/'),
('demola-adedoyin', 'Demola Adedoyin', '/people/demola-adedoyin.jpg', 'Instagram @demola.adedoyin', 'https://www.instagram.com/demola.adedoyin/'),
('chy-nwakanma', 'Chy Nwakanma', '/people/chy-nwakanma.jpg', 'Instagram @chynwakanma', 'https://www.instagram.com/chynwakanma/'),
('wumi-toriola', 'Wumi Toriola', '/people/wumi-toriola.jpg', 'Instagram @wumitoriola', 'https://www.instagram.com/wumitoriola/'),
('ray-adeka', 'Ray Adeka', '/people/ray-adeka.jpg', 'Instagram @ray_adeka', 'https://www.instagram.com/ray_adeka/'),
('tolu-asanu', 'Tolu Asanu', '/people/tolu-asanu.jpg', 'Instagram @toluasanu', 'https://www.instagram.com/toluasanu/'),
('uzoamaka-power', 'Uzoamaka Power', '/people/uzoamaka-power.jpg', 'Instagram @uzoamakapower', 'https://www.instagram.com/uzoamakapower/'),
('shaffy-bello', 'Shaffy Bello', '/people/shaffy-bello.jpg', 'Instagram @iamshaffybello', 'https://www.instagram.com/iamshaffybello/'),
('maurice-sam', 'Maurice Sam', '/people/maurice-sam.jpg', 'Instagram @maurice_sam', 'https://www.instagram.com/maurice_sam/'),
('imisi', 'Imisi', '/people/imisi.jpg', 'Instagram @imisiofficial', 'https://www.instagram.com/imisiofficial/'),
('lizzy-jay', 'Lizzy Jay', '/people/lizzy-jay.jpg', 'Instagram @iamlizzyjay', 'https://www.instagram.com/iamlizzyjay/'),
('vine-olugu', 'Vine Olugu', '/people/vine-olugu.jpg', 'Instagram @vineolugu', 'https://www.instagram.com/vineolugu/'),
('segilola-ogidan', 'Segilola Ogidan', '/people/segilola-ogidan.jpg', 'Instagram @segilolaogidan', 'https://www.instagram.com/segilolaogidan/'),
('chidi-mokeme', 'Chidi Mokeme', '/people/chidi-mokeme.jpg', 'Instagram @chidimokeme', 'https://www.instagram.com/chidimokeme/'),
('damilola-mike-bamiloye', 'Damilola Mike-Bamiloye', '/people/damilola-mike-bamiloye.jpg', 'Instagram @damilolamikebamiloye', 'https://www.instagram.com/damilolamikebamiloye/')
on conflict (slug) do update set photo = excluded.photo, photo_credit = excluded.photo_credit, photo_source = excluded.photo_source, updated_at = now()
 where public.movie_people.photo is null;

notify pgrst, 'reload schema';
