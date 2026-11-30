-- 30 November 2026. Safe to re-run. Photos for 23 film cast and crew who showed a blank card: each one's own
-- photo on Wikimedia Commons (found through Wikidata, credited on their page). Only fills people without a photo.
insert into public.movie_people (slug, name, photo, photo_credit, photo_source)
values
('deyemi-okanlawon', 'Deyemi Okanlawon', '/people/deyemi-okanlawon.jpg', 'Adeyemi Okanlawon, CC BY-SA 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Adeyemi_Okanlawon.jpg'),
('gideon-okeke', 'Gideon Okeke', '/people/gideon-okeke.jpg', 'Kaizenify, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Gideon_Okeke_at_the_2021_AMA_Award_02.jpg'),
('odunlade-adekola', 'Odunlade Adekola', '/people/odunlade-adekola.jpg', 'globacomlimited, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Odunlade_Adekola_(cropped).png'),
('gabriel-afolayan', 'Gabriel Afolayan', '/people/gabriel-afolayan.jpg', 'Fierycj, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Gabriel_Afolayan_2013.jpg'),
('uche-montana', 'Uche Montana', '/people/uche-montana.jpg', 'globacomlimited, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Uche_Nwaefuna.png'),
('ifeanyi-kalu', 'Ifeanyi Kalu', '/people/ifeanyi-kalu.jpg', 'Musa Zubayr, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Ifeanyi_Kalu.jpg'),
('iyabo-ojo', 'Iyabo Ojo', '/people/iyabo-ojo.jpg', 'ENIOLA BADMUS TV, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Iyabo_Ojo_(cropped).png'),
('mercy-aigbe', 'Mercy Aigbe', '/people/mercy-aigbe.jpg', 'Danielle G. Campbell, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Mercy_Aigbe_at_the_2026_Toronto_International_Film_Festival.jpg'),
('bimbo-ademoye', 'Bimbo Ademoye', '/people/bimbo-ademoye.jpg', 'FilmOne NG, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Bimbo_Ademoye_in_Sugar_Rush_-_cropped.png'),
('omowunmi-dada', 'Omowunmi Dada', '/people/omowunmi-dada.jpg', 'MTV Shuga, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Omowumi_Dada_on_Shuga_cropped.png'),
('mo-abudu', 'Mo Abudu', '/people/mo-abudu.jpg', 'Nkemonwudiwe at en.wikipedia, CC BY 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Mosunmola_Abudu_1.jpg'),
('toyin-abraham', 'Toyin Abraham', '/people/toyin-abraham.jpg', 'Kaizenify, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Toyin_Abraham_at_AMVCA_2020.jpg'),
('pete-edochie', 'Pete Edochie', '/people/pete-edochie.jpg', 'Kelvin Jewel, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Pete-edochie.jpg'),
('sola-sobowale', 'Sola Sobowale', '/people/sola-sobowale.jpg', 'globacomlimited, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Sola_Sobowale_(cropped).png'),
('reminisce', 'Reminisce', '/people/reminisce.jpg', 'Tosinadeda, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Reminisce_-_ATSG.jpg'),
('yakubu-mohammed', 'Yakubu Mohammed', '/people/yakubu-mohammed.jpg', 'Musaddam Idriss, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Yakubu-Mohammed.jpg'),
('sandra-okunzuwa', 'Sandra Okunzuwa', '/people/sandra-okunzuwa.jpg', 'Oilblock, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Sandra_Okunzuwa.jpg'),
('bamike-olawunmi', 'Bamike Olawunmi (BamBam)', '/people/bamike-olawunmi.jpg', 'Perfect Pen1, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Bamike_Olawunmi_Adenibuyan.jpg'),
('michelle-bello', 'Michelle Bello', '/people/michelle-bello.jpg', 'U.S. Department of Defense Current Photos, Public domain, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:121211-O-RX234-865_(8270635288).jpg'),
('regina-daniels', 'Regina Daniels', '/people/regina-daniels.jpg', 'Patrice Andrew, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Regina_daniels.png'),
('daniel-etim-effiong', 'Daniel Etim Effiong', '/people/daniel-etim-effiong.jpg', 'Anakle Films, CC BY 3.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Daniel_Etim_Effiong_in_Fishbone_cropped.png'),
('mike-afolarin', 'Mike Afolarin', '/people/mike-afolarin.jpg', 'Afolarin, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Mike_Afolarin_Beach_Image.jpg'),
('olumide-oworu', 'Olumide Oworu', '/people/olumide-oworu.jpg', 'MTV Shuga, CC BY-SA 4.0, via Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Olumide_Oworu_(cropped).png')
on conflict (slug) do update set photo = excluded.photo, photo_credit = excluded.photo_credit, photo_source = excluded.photo_source, updated_at = now()
 where public.movie_people.photo is null;

notify pgrst, 'reload schema';
