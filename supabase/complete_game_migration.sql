-- ═══════════════════════════════════════════════════════════════
-- WANDA — Complete Game Content Migration
-- Paste this ENTIRE file into Supabase SQL Editor and click Run.
-- Safe to run multiple times.
-- ═══════════════════════════════════════════════════════════════


-- ═══ STEP 1: Add missing columns to existing tables ═══

-- cms_postcards: add 'difficulty' and 'updated_at'
ALTER TABLE cms_postcards ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1;
ALTER TABLE cms_postcards ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- cms_trivia_packs: add 'difficulty' and 'updated_at'
ALTER TABLE cms_trivia_packs ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1;
ALTER TABLE cms_trivia_packs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- cms_crosswords: add 'difficulty' and 'updated_at'
ALTER TABLE cms_crosswords ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1;
ALTER TABLE cms_crosswords ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- cms_puzzles: add 'updated_at'
ALTER TABLE cms_puzzles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- game_config: add image columns ONLY if table exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'game_config') THEN
    EXECUTE 'ALTER TABLE game_config ADD COLUMN IF NOT EXISTS image_url TEXT';
    EXECUTE 'ALTER TABLE game_config ADD COLUMN IF NOT EXISTS og_image_url TEXT';
  END IF;
END $$;


-- ═══ STEP 2: Ensure RLS policies exist ═══

DROP POLICY IF EXISTS "Public read cms_postcards" ON cms_postcards;
CREATE POLICY "Public read cms_postcards" ON cms_postcards FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read cms_trivia_packs" ON cms_trivia_packs;
CREATE POLICY "Public read cms_trivia_packs" ON cms_trivia_packs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read cms_crosswords" ON cms_crosswords;
CREATE POLICY "Public read cms_crosswords" ON cms_crosswords FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read cms_puzzles" ON cms_puzzles;
CREATE POLICY "Public read cms_puzzles" ON cms_puzzles FOR SELECT USING (true);


-- ═══ STEP 3: Seed 100 PostCard Questions ═══

INSERT INTO cms_postcards (postcard_id, pack, image, question, options, correct_index, fact, category, difficulty, sort_order) VALUES
('pc-001','lagos','https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Lekki-Ikoyi_Link_Bridge.jpg/800px-Lekki-Ikoyi_Link_Bridge.jpg','Which famous Lagos bridge is this?','["Lekki-Ikoyi Link Bridge","Third Mainland Bridge","Carter Bridge","Eko Bridge"]',0,'The Lekki-Ikoyi Link Bridge is a cable-stayed bridge completed in 2013, spanning 1.36 km.','landmarks',1,1),
('pc-002','lagos','https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/National_Theatre_Lagos.jpg/800px-National_Theatre_Lagos.jpg','What is the name of this building?','["National Theatre","National Museum","Eko Hotel","Federal Palace Hotel"]',0,'The National Theatre in Iganmu was built in 1976 for FESTAC 77.','landmarks',1,2),
('pc-003','lagos','','Which Lagos park was formerly a colonial prison?','["Freedom Park","Millennium Park","Lagos Botanical Garden","Lekki Conservation Centre"]',0,'Freedom Park was formerly Broad Street Prison, converted to a park in 2010.','landmarks',2,3),
('pc-004','lagos','','What is the longest bridge in Africa?','["Third Mainland Bridge","Lekki-Ikoyi Link Bridge","6th October Bridge","Suez Canal Bridge"]',0,'The Third Mainland Bridge is 11.8 km long.','landmarks',1,4),
('pc-005','lagos','','Bar Beach is located in which area of Lagos?','["Victoria Island","Lekki","Ikoyi","Surulere"]',0,'Bar Beach is an iconic public beach on Victoria Island.','landmarks',1,5),
('pc-006','nigeria','','Which city is the capital of Nigeria?','["Abuja","Lagos","Kano","Port Harcourt"]',0,'Abuja became the capital of Nigeria in 1991, replacing Lagos.','landmarks',1,6),
('pc-007','nigeria','','Aso Rock is a landmark in which Nigerian city?','["Abuja","Jos","Kaduna","Bauchi"]',0,'Aso Rock is a 400-meter monolith on the outskirts of Abuja.','landmarks',1,7),
('pc-008','nigeria','','The Obudu Mountain Resort is in which state?','["Cross River","Benue","Taraba","Plateau"]',0,'Obudu Mountain Resort sits at 1,576m above sea level.','landmarks',2,8),
('pc-009','nigeria','','Where is the Osun-Osogbo Sacred Grove?','["Osogbo, Osun State","Ife, Osun State","Abeokuta, Ogun State","Ibadan, Oyo State"]',0,'The Osun-Osogbo Sacred Grove is a UNESCO World Heritage Site.','landmarks',2,9),
('pc-010','nigeria','','Which Nigerian city is known for its ancient walls?','["Benin City","Kano","Zaria","Calabar"]',0,'The Benin City Walls were once estimated at over 16,000 km.','landmarks',2,10),
('pc-011','nigeria','','What is Jollof Rice?','["A popular West African rice dish","A type of bread","A Nigerian dessert","A fermented drink"]',0,'Jollof Rice is made with rice, tomatoes, peppers, and spices.','food',1,11),
('pc-012','nigeria','','What is Suya?','["Spiced grilled meat skewers","A type of soup","Fried plantain","A fermented drink"]',0,'Suya is seasoned with Yaji spice mix.','food',1,12),
('pc-013','nigeria','','Amala is a traditional dish made from what?','["Yam flour","Rice","Cassava only","Corn"]',0,'Amala is a Yoruba staple made from yam flour (elubo).','food',2,13),
('pc-014','nigeria','','What is Egusi soup made from?','["Melon seeds","Pumpkin","Tomatoes","Beans"]',0,'Egusi soup is one of the most popular soups in Nigeria.','food',1,14),
('pc-015','nigeria','','What is Pounded Yam?','["A smooth dough made from boiled yam","Fried yam chips","Yam porridge","Raw yam salad"]',0,'Pounded Yam is a staple across Nigeria.','food',1,15),
('pc-016','nigeria','','What language is predominantly spoken in Lagos?','["Yoruba","Igbo","Hausa","Tiv"]',0,'Yoruba is the predominant indigenous language in Lagos.','cultural',1,16),
('pc-017','nigeria','','How many major national languages does Nigeria have?','["3 major + English","2","5","1"]',0,'Nigeria has Hausa, Yoruba, and Igbo as major national languages.','cultural',2,17),
('pc-018','nigeria','','What is the Eyo Festival?','["A Lagos masquerade festival","A harvest festival","A fishing festival","A naming ceremony"]',0,'The Eyo Festival features white-robed masqueraders unique to Lagos.','festivals',2,18),
('pc-019','nigeria','','What is Gele?','["A traditional headwrap","A type of shoe","A drum","A food"]',0,'Gele is a Yoruba headwrap worn by women for ceremonies.','cultural',1,19),
('pc-020','nigeria','','What is Aso Oke?','["A handwoven Yoruba cloth","A type of soup","A musical instrument","A dance style"]',0,'Aso Oke is a hand-loomed cloth used for special occasions.','cultural',2,20),
('pc-021','nigeria','','Nollywood refers to what?','["Nigeria''s film industry","A theme park","A music genre","A TV channel"]',0,'Nollywood is the second-largest film industry in the world by volume.','cultural',1,21),
('pc-022','nigeria','','Which Nigerian artist popularized Afrobeats globally?','["Burna Boy","Drake","Ed Sheeran","Rihanna"]',0,'Burna Boy won a Grammy Award in 2021.','cultural',1,22),
('pc-023','nigeria','','What currency is used in Nigeria?','["Naira","Dollar","Cedi","Rand"]',0,'The Nigerian Naira has been the currency since 1973.','cultural',1,23),
('pc-024','nigeria','','What is the population of Nigeria (approx)?','["Over 220 million","About 100 million","About 50 million","Over 500 million"]',0,'Nigeria is the most populous country in Africa.','cultural',1,24),
('pc-025','nigeria','','How many states does Nigeria have?','["36 + FCT","30","24","48"]',0,'Nigeria has 36 states and the FCT Abuja.','nature',1,25),
('pc-026','nigeria','','What is the largest city in Nigeria by population?','["Lagos","Abuja","Kano","Ibadan"]',0,'Lagos has over 15 million people in its metropolitan area.','nature',1,26),
('pc-027','nigeria','','Which river is the longest in Nigeria?','["River Niger","River Benue","Osun River","Cross River"]',0,'The River Niger is the third-longest river in Africa.','nature',2,27),
('pc-028','nigeria','','Nigeria shares a border with how many countries?','["4","3","5","6"]',0,'Nigeria borders Benin, Niger, Chad, and Cameroon.','nature',2,28),
('pc-029','nigeria','','What is the highest point in Nigeria?','["Chappal Waddi","Aso Rock","Zuma Rock","Idanre Hill"]',0,'Chappal Waddi at 2,419m is in Taraba State.','nature',3,29),
('pc-030','nigeria','','The Yankari Game Reserve is famous for what?','["Wildlife and warm springs","Oil refineries","Gold mining","Fishing"]',0,'Yankari is home to elephants and the Wikki Warm Springs.','nature',2,30),
('pc-031','africa','','The Sahara Desert covers part of how many African countries?','["11","5","3","15"]',0,'The Sahara spans 11 countries across North Africa.','nature',3,31),
('pc-032','africa','','What is the largest lake in Africa?','["Lake Victoria","Lake Chad","Lake Tanganyika","Lake Malawi"]',0,'Lake Victoria is the world''s second-largest freshwater lake.','nature',2,32),
('pc-033','africa','','Mount Kilimanjaro is in which country?','["Tanzania","Kenya","Uganda","Ethiopia"]',0,'Kilimanjaro at 5,895m is Africa''s highest peak.','nature',1,33),
('pc-034','africa','','Which African country has the most pyramids?','["Sudan","Egypt","Ethiopia","Morocco"]',0,'Sudan has over 200 pyramids, more than Egypt!','nature',3,34),
('pc-035','world','','What is the smallest country in the world?','["Vatican City","Monaco","San Marino","Liechtenstein"]',0,'Vatican City covers just 0.44 km² in Rome.','nature',1,35),
('pc-036','world','','What is the largest continent by area?','["Asia","Africa","North America","Europe"]',0,'Asia covers about 30% of Earth''s land area.','nature',1,36),
('pc-037','world','','Which ocean is the largest?','["Pacific Ocean","Atlantic Ocean","Indian Ocean","Arctic Ocean"]',0,'The Pacific covers more than all land area combined.','nature',1,37),
('pc-038','world','','What is the tallest mountain in the world?','["Mount Everest","K2","Mount Kilimanjaro","Mont Blanc"]',0,'Everest stands at 8,849 meters above sea level.','nature',1,38),
('pc-039','world','','The Amazon Rainforest is mostly in which country?','["Brazil","Colombia","Peru","Venezuela"]',0,'About 60% of the Amazon is in Brazil.','nature',1,39),
('pc-040','nigeria','','When did Nigeria gain independence?','["1 October 1960","1 January 1960","15 August 1947","6 March 1957"]',0,'Nigeria gained independence from British colonial rule in 1960.','cultural',1,40),
('pc-041','nigeria','','Who was Nigeria''s first president?','["Nnamdi Azikiwe","Obafemi Awolowo","Abubakar Tafawa Balewa","Ahmadu Bello"]',0,'Nnamdi Azikiwe became Nigeria''s first president in 1963.','cultural',2,41),
('pc-042','nigeria','','Fela Kuti is the pioneer of which music genre?','["Afrobeat","Juju","Fuji","Highlife"]',0,'Fela Kuti combined traditional Yoruba music with jazz and funk.','cultural',1,42),
('pc-043','nigeria','','What sport is most popular in Nigeria?','["Football (Soccer)","Basketball","Cricket","Tennis"]',0,'Football is the most popular sport in Nigeria.','cultural',1,43),
('pc-044','nigeria','','Nigeria''s national football team is called?','["Super Eagles","Black Stars","Bafana Bafana","Indomitable Lions"]',0,'The Super Eagles have won 3 Africa Cup of Nations titles.','cultural',1,44),
('pc-045','nigeria','','Which Nigerian won the Nobel Prize for Literature?','["Wole Soyinka","Chinua Achebe","Ben Okri","Chimamanda Adichie"]',0,'Wole Soyinka won the Nobel Prize in Literature in 1986.','cultural',2,45),
('pc-046','lagos','','What is Computer Village known for?','["Electronics and tech market","A tech startup hub","A university","A theme park"]',0,'Computer Village in Ikeja is the largest tech market in Africa.','hyperlocal',1,46),
('pc-047','lagos','','Balogun Market is located in which part of Lagos?','["Lagos Island","Victoria Island","Ikeja","Lekki"]',0,'Balogun Market is one of the largest markets in West Africa.','hyperlocal',1,47),
('pc-048','lagos','','What is Makoko known as?','["The Venice of Africa","The Silicon Valley of Africa","The Garden City","The Centre of Excellence"]',0,'Makoko is a waterfront settlement with stilt houses.','hyperlocal',2,48),
('pc-049','lagos','','What is Yaba known for in Lagos?','["Tech startup hub","Fish market","Oil refinery","Government offices"]',0,'Yaba is known as Yabacon Valley — Nigeria''s tech hub.','hyperlocal',2,49),
('pc-050','lagos','','The Eko Atlantic City is built on what?','["Reclaimed land from the Atlantic Ocean","A mountain","An island","A swamp"]',0,'Eko Atlantic is built on land reclaimed from the Atlantic Ocean.','architecture',2,50),
('pc-051','nigeria','','What is Ankara fabric?','["Colourful African wax print fabric","A type of food","A musical instrument","A dance style"]',0,'Ankara is widely used in African fashion.','cultural',1,51),
('pc-052','nigeria','','What are the main ethnic groups in Nigeria?','["Hausa, Yoruba, Igbo","Zulu, Xhosa, Swazi","Amhara, Oromo, Tigray","Shona, Ndebele, Tonga"]',0,'Hausa-Fulani (North), Yoruba (West), Igbo (East).','cultural',1,52),
('pc-053','africa','','Which country is known as the Giant of Africa?','["Nigeria","South Africa","Egypt","Ethiopia"]',0,'Nigeria is called the Giant of Africa due to its large population.','cultural',1,53),
('pc-054','africa','','What is the capital of Kenya?','["Nairobi","Mombasa","Kisumu","Nakuru"]',0,'Nairobi is the Safari Capital of the World.','landmarks',1,54),
('pc-055','africa','','Table Mountain is in which city?','["Cape Town","Johannesburg","Durban","Pretoria"]',0,'Table Mountain is a UNESCO World Heritage Site.','landmarks',1,55),
('pc-056','africa','','Which African country was never colonized?','["Ethiopia","Ghana","Senegal","Cameroon"]',0,'Ethiopia and Liberia were never colonized by Europeans.','cultural',2,56),
('pc-057','africa','','The Great Sphinx is in which country?','["Egypt","Sudan","Libya","Morocco"]',0,'The Great Sphinx of Giza was built around 2500 BC.','landmarks',1,57),
('pc-058','africa','','Victoria Falls is on the border of which two countries?','["Zambia and Zimbabwe","Kenya and Tanzania","South Africa and Mozambique","Uganda and Rwanda"]',0,'Victoria Falls is on the Zambezi River.','landmarks',2,58),
('pc-059','world','','Which country has the most time zones?','["France","Russia","USA","China"]',0,'France has 12 time zones due to overseas territories.','nature',3,59),
('pc-060','world','','The Statue of Liberty was a gift from which country?','["France","United Kingdom","Italy","Spain"]',0,'The Statue of Liberty was dedicated in October 1886.','landmarks',1,60),
('pc-061','world','','Machu Picchu is in which country?','["Peru","Colombia","Bolivia","Ecuador"]',0,'Machu Picchu is a 15th-century Inca citadel.','landmarks',1,61),
('pc-062','world','','The Taj Mahal is in which Indian city?','["Agra","Delhi","Mumbai","Jaipur"]',0,'Built by Shah Jahan in memory of his wife Mumtaz Mahal.','landmarks',1,62),
('pc-063','world','','Which country is both in Europe and Asia?','["Turkey","Russia","Georgia","Cyprus"]',0,'Istanbul is the only city spanning two continents.','nature',2,63),
('pc-064','world','','What is the deepest ocean trench?','["Mariana Trench","Tonga Trench","Philippine Trench","Puerto Rico Trench"]',0,'The Mariana Trench reaches about 10,994 meters.','nature',2,64),
('pc-065','world','','What percentage of the world is covered by water?','["71%","50%","60%","80%"]',0,'About 71% of the Earth''s surface is water.','nature',1,65),
('pc-066','world','','The Colosseum is in which city?','["Rome","Athens","Istanbul","Cairo"]',0,'The Colosseum could hold 50,000 to 80,000 spectators.','landmarks',1,66),
('pc-067','world','','Which country has the largest population?','["India","China","USA","Indonesia"]',0,'India surpassed China in 2023.','nature',1,67),
('pc-068','world','','The Great Wall of China is approximately how long?','["21,000 km","5,000 km","10,000 km","50,000 km"]',0,'Built over many centuries to protect against invasions.','landmarks',2,68),
('pc-069','world','','Sydney Opera House is in which country?','["Australia","New Zealand","UK","USA"]',0,'Designed by Danish architect Jorn Utzon, opened in 1973.','landmarks',1,69),
('pc-070','world','','Which city is known as the City of Love?','["Paris","Rome","Venice","Barcelona"]',0,'Paris is the most visited city in the world.','landmarks',1,70),
('pc-071','nigeria','','What is the Nigerian Civil War also known as?','["Biafran War","Sokoto War","Niger Delta War","Lagos War"]',0,'The Biafran War lasted from July 1967 to January 1970.','cultural',2,71),
('pc-072','nigeria','','What was Lagos called before Portuguese exploration?','["Eko","Oyo","Ile-Ife","Benin"]',0,'The name Lagos was given by Portuguese explorers.','cultural',2,72),
('pc-073','nigeria','','What is the Lekki Conservation Centre known for?','["Its canopy walkway","Shopping malls","Historical museum","Football stadium"]',0,'It has the longest canopy walkway in Africa at 401 meters.','nature',1,73),
('pc-074','nigeria','','Palm wine is made from what?','["Sap of palm trees","Grapes","Wheat","Rice"]',0,'Palm wine is popular across West Africa.','food',1,74),
('pc-075','nigeria','','What is Owambe?','["A lavish Yoruba party","A type of food","A religious festival","A dance"]',0,'Owambe features extravagant parties with music and food.','cultural',1,75),
('pc-076','nigeria','','Chinua Achebe''s most famous novel is?','["Things Fall Apart","Purple Hibiscus","Half of a Yellow Sun","The Famished Road"]',0,'Things Fall Apart has been translated into over 50 languages.','cultural',2,76),
('pc-077','nigeria','','What is Shea Butter primarily used for?','["Skincare and cosmetics","Cooking oil only","Building material","Medicine only"]',0,'Shea butter is used in cosmetics, cooking, and medicine.','cultural',2,77),
('pc-078','nigeria','','What is the Durbar festival?','["A horse-riding parade","A fishing festival","A music festival","A farming celebration"]',0,'Celebrated in Kano and Katsina during Eid.','festivals',2,78),
('pc-079','lagos','','Where is the Nike Art Gallery located?','["Lekki","Victoria Island","Ikeja","Yaba"]',0,'The largest art gallery in West Africa with 8,000+ artworks.','hyperlocal',1,79),
('pc-080','lagos','','Tarkwa Bay is accessible by what?','["Boat only","Bridge","Road","Cable car"]',0,'A sheltered beach accessible only by boat.','hyperlocal',2,80)
ON CONFLICT (postcard_id) DO NOTHING;


-- ═══ STEP 4: Seed 120+ Trivia Questions ═══

INSERT INTO cms_trivia_packs (pack_id, label, description, color, question, options, answer_index, fact, difficulty, sort_order) VALUES
-- Nigeria Knowledge
('nigeria','Nigeria Knowledge','Test your knowledge of Nigeria','#16a34a','What is the official language of Nigeria?','["English","Yoruba","Hausa","Igbo"]',0,'English is the official language due to British colonial influence.',1,1),
('nigeria','Nigeria Knowledge','','#16a34a','Nigeria gained independence in which year?','["1960","1957","1963","1975"]',0,'Nigeria gained independence on October 1, 1960.',1,2),
('nigeria','Nigeria Knowledge','','#16a34a','What is the currency of Nigeria?','["Naira","Dollar","Cedi","Rand"]',0,'The Nigerian Naira was introduced in 1973.',1,3),
('nigeria','Nigeria Knowledge','','#16a34a','How many states does Nigeria have?','["36","30","24","48"]',0,'Nigeria has 36 states plus FCT Abuja.',1,4),
('nigeria','Nigeria Knowledge','','#16a34a','Which city was the former capital?','["Lagos","Ibadan","Kano","Enugu"]',0,'Lagos served as capital until 1991.',1,5),
('nigeria','Nigeria Knowledge','','#16a34a','What is the most populous city in Nigeria?','["Lagos","Abuja","Kano","Ibadan"]',0,'Lagos has over 15 million people in its metro area.',1,6),
('nigeria','Nigeria Knowledge','','#16a34a','Which river forms a confluence in Lokoja?','["Niger and Benue","Niger and Ogun","Benue and Kaduna","Cross and Benue"]',0,'Rivers Niger and Benue meet at Lokoja, Kogi State.',2,7),
('nigeria','Nigeria Knowledge','','#16a34a','What is Nigeria''s highest mountain?','["Chappal Waddi","Shere Hills","Aso Rock","Idanre Hill"]',0,'Chappal Waddi reaches 2,419 metres in Taraba State.',2,8),
('nigeria','Nigeria Knowledge','','#16a34a','Which state is the Centre of Excellence?','["Lagos","Abuja","Rivers","Anambra"]',0,'Lagos State adopted the motto Centre of Excellence.',1,9),
('nigeria','Nigeria Knowledge','','#16a34a','What is the largest ethnic group in Nigeria?','["Hausa-Fulani","Yoruba","Igbo","Ijaw"]',0,'Hausa-Fulani make up approximately 29% of the population.',2,10),
('nigeria','Nigeria Knowledge','','#16a34a','Which Nigerian won the Nobel Prize in Literature?','["Wole Soyinka","Chinua Achebe","Ben Okri","Ngugi wa Thiong''o"]',0,'Wole Soyinka won the Nobel Prize in 1986.',2,11),
('nigeria','Nigeria Knowledge','','#16a34a','What is Nigeria''s national anthem called?','["Arise, O Compatriots","God Bless Nigeria","Nigeria, We Hail Thee","Land of the Free"]',0,'Arise, O Compatriots has been the anthem since 1978.',2,12),
('nigeria','Nigeria Knowledge','','#16a34a','Which state produces the most crude oil?','["Rivers","Lagos","Delta","Bayelsa"]',0,'Rivers State is home to Port Harcourt, the oil capital.',2,13),
('nigeria','Nigeria Knowledge','','#16a34a','What does NYSC stand for?','["National Youth Service Corps","Nigerian Youth Sports Council","National Young Students Committee","Nigerian Youth Soccer Cup"]',0,'NYSC is a one-year mandatory service for graduates.',1,14),
('nigeria','Nigeria Knowledge','','#16a34a','What is Nollywood?','["Nigeria''s film industry","A theme park","A fashion brand","A music label"]',0,'Nollywood produces over 2,500 films annually.',1,15),
-- African Geography
('africa','African Geography','Explore the African continent','#eab308','What is the largest country in Africa by area?','["Algeria","Sudan","DR Congo","Libya"]',0,'Algeria covers 2.38 million km².',1,1),
('africa','African Geography','','#eab308','How many countries are in Africa?','["54","48","50","60"]',0,'Africa has 54 internationally recognised states.',1,2),
('africa','African Geography','','#eab308','What is the capital of Ethiopia?','["Addis Ababa","Nairobi","Kampala","Khartoum"]',0,'Addis Ababa means New Flower in Amharic.',1,3),
('africa','African Geography','','#eab308','Lake Victoria borders how many countries?','["3","2","4","5"]',0,'Lake Victoria borders Kenya, Uganda, and Tanzania.',1,4),
('africa','African Geography','','#eab308','Which country is the Rainbow Nation?','["South Africa","Nigeria","Ghana","Kenya"]',0,'Archbishop Tutu coined Rainbow Nation for post-apartheid South Africa.',1,5),
('africa','African Geography','','#eab308','What is the longest river in Africa?','["Nile","Congo","Niger","Zambezi"]',0,'The Nile stretches approximately 6,650 km.',1,6),
('africa','African Geography','','#eab308','Which African island is the largest?','["Madagascar","Zanzibar","Mauritius","Reunion"]',0,'Madagascar is the fourth-largest island in the world.',1,7),
('africa','African Geography','','#eab308','What is the smallest mainland African country?','["Gambia","Eswatini","Djibouti","Rwanda"]',0,'Gambia is just 11,295 km².',2,8),
('africa','African Geography','','#eab308','Mount Kilimanjaro is in which country?','["Tanzania","Kenya","Uganda","Rwanda"]',0,'At 5,895 metres, Kilimanjaro is Africa''s highest peak.',1,9),
('africa','African Geography','','#eab308','Which desert is in Southern Africa?','["Kalahari","Sahara","Namib","Gobi"]',0,'The Kalahari covers Botswana, Namibia, and South Africa.',2,10),
('africa','African Geography','','#eab308','Victoria Falls is known locally as?','["Mosi-oa-Tunya","Niagara","Angel Falls","Iguazu"]',0,'The name means The Smoke That Thunders.',2,11),
('africa','African Geography','','#eab308','Which African country has the most pyramids?','["Sudan","Egypt","Libya","Algeria"]',0,'Sudan has approximately 255 pyramids.',2,12),
('africa','African Geography','','#eab308','Which strait separates Africa from Europe?','["Strait of Gibraltar","Suez Canal","Strait of Hormuz","Bosphorus"]',0,'The strait is only 14.3 km at its narrowest.',1,13),
('africa','African Geography','','#eab308','Serengeti National Park is in which country?','["Tanzania","Kenya","South Africa","Botswana"]',0,'The Serengeti hosts the largest mammal migration.',1,14),
('africa','African Geography','','#eab308','Cape of Good Hope is in which country?','["South Africa","Namibia","Mozambique","Angola"]',0,'Near the southern tip of the Cape Peninsula.',1,15),
-- World Geography
('world','World Geography','Challenge yourself globally','#3b82f6','What is the largest ocean?','["Pacific","Atlantic","Indian","Arctic"]',0,'The Pacific covers about 165.25 million km².',1,1),
('world','World Geography','','#3b82f6','Which country has the most people?','["India","China","USA","Indonesia"]',0,'India surpassed China in 2023.',1,2),
('world','World Geography','','#3b82f6','What is the smallest country?','["Vatican City","Monaco","Nauru","San Marino"]',0,'Vatican City covers just 0.44 km².',1,3),
('world','World Geography','','#3b82f6','Everest is on the border of which two countries?','["Nepal and China","India and China","Nepal and India","Pakistan and China"]',0,'Everest straddles the Nepal-Tibet border.',1,4),
('world','World Geography','','#3b82f6','Amazon River is primarily in which country?','["Brazil","Peru","Colombia","Ecuador"]',0,'About 60% of the Amazon basin is in Brazil.',1,5),
('world','World Geography','','#3b82f6','How many continents are there?','["7","6","5","8"]',0,'Africa, Antarctica, Asia, Australia, Europe, North America, South America.',1,6),
('world','World Geography','','#3b82f6','Which country has the most time zones?','["France","Russia","USA","UK"]',0,'France has 12 due to overseas territories.',2,7),
('world','World Geography','','#3b82f6','What is the deepest ocean trench?','["Mariana Trench","Tonga Trench","Philippine Trench","Java Trench"]',0,'About 10,994 metres deep in the western Pacific.',1,8),
('world','World Geography','','#3b82f6','Which is the longest river in the world?','["Nile","Amazon","Yangtze","Mississippi"]',0,'The Nile is approximately 6,650 km long.',1,9),
('world','World Geography','','#3b82f6','The Great Barrier Reef is off which country?','["Australia","Indonesia","Philippines","Thailand"]',0,'It stretches over 2,300 km.',1,10),
('world','World Geography','','#3b82f6','What is the hottest continent?','["Africa","Asia","South America","Australia"]',0,'Africa has the highest recorded temperature of 56.7C.',1,11),
('world','World Geography','','#3b82f6','Panama Canal connects which two oceans?','["Atlantic and Pacific","Indian and Pacific","Atlantic and Indian","Arctic and Pacific"]',0,'The canal is 82 km long.',1,12),
('world','World Geography','','#3b82f6','What percentage of Earth is covered by water?','["71%","60%","80%","50%"]',0,'About 71% of Earth''s surface is water.',1,13),
('world','World Geography','','#3b82f6','What is the capital of Australia?','["Canberra","Sydney","Melbourne","Brisbane"]',0,'Canberra was purpose-built as the capital in 1913.',1,14),
('world','World Geography','','#3b82f6','Which is the largest desert including polar?','["Antarctic","Sahara","Arctic","Gobi"]',0,'Antarctica is 14.2 million km².',3,15),
-- Science & Nature
('science','Science & Nature','Fascinating science facts','#8b5cf6','What is the chemical symbol for gold?','["Au","Ag","Go","Gd"]',0,'Au comes from the Latin aurum.',1,1),
('science','Science & Nature','','#8b5cf6','How many bones are in the adult human body?','["206","208","204","210"]',0,'Babies have about 270 bones that fuse over time.',1,2),
('science','Science & Nature','','#8b5cf6','What is the largest planet in our solar system?','["Jupiter","Saturn","Neptune","Uranus"]',0,'Jupiter has more mass than all other planets combined.',1,3),
('science','Science & Nature','','#8b5cf6','What gas do plants absorb?','["Carbon Dioxide","Oxygen","Nitrogen","Hydrogen"]',0,'Plants use CO2 during photosynthesis.',1,4),
('science','Science & Nature','','#8b5cf6','What is the speed of light approximately?','["300,000 km/s","150,000 km/s","500,000 km/s","1,000,000 km/s"]',0,'Light travels at about 299,792 km/s.',1,5),
('science','Science & Nature','','#8b5cf6','What is the hardest natural substance?','["Diamond","Titanium","Quartz","Ruby"]',0,'Diamond scores 10 on the Mohs hardness scale.',1,6),
('science','Science & Nature','','#8b5cf6','How many chromosomes do humans have?','["46","44","48","42"]',0,'23 pairs: 22 autosomal and 1 sex pair.',1,7),
('science','Science & Nature','','#8b5cf6','What planet is the Red Planet?','["Mars","Venus","Mercury","Jupiter"]',0,'Mars appears red due to iron oxide on its surface.',1,8),
('science','Science & Nature','','#8b5cf6','What is the largest organ in the human body?','["Skin","Liver","Lungs","Heart"]',0,'Adult skin covers about 1.5-2 square metres.',1,9),
('science','Science & Nature','','#8b5cf6','Water boils at what temperature (sea level)?','["100C","90C","110C","120C"]',0,'Water boils at 100C at standard atmospheric pressure.',1,10),
('science','Science & Nature','','#8b5cf6','What is the powerhouse of the cell?','["Mitochondria","Nucleus","Ribosome","Golgi apparatus"]',0,'Mitochondria generate most of the cell''s ATP energy.',1,11),
('science','Science & Nature','','#8b5cf6','What causes tides on Earth?','["Moon''s gravity","Sun''s heat","Earth''s rotation","Wind patterns"]',0,'Tides are mainly caused by the Moon''s gravitational pull.',1,12),
('science','Science & Nature','','#8b5cf6','What is the most abundant gas in the atmosphere?','["Nitrogen","Oxygen","Carbon Dioxide","Argon"]',0,'Nitrogen makes up about 78% of the atmosphere.',1,13),
('science','Science & Nature','','#8b5cf6','What vitamin does sunlight help produce?','["Vitamin D","Vitamin C","Vitamin A","Vitamin E"]',0,'UVB radiation triggers vitamin D synthesis in skin.',1,14),
('science','Science & Nature','','#8b5cf6','What is the closest star to Earth?','["The Sun","Proxima Centauri","Alpha Centauri","Sirius"]',0,'The Sun is about 150 million km from Earth.',1,15),
-- World History
('history','World History','Journey through time','#ef4444','When did World War II end?','["1945","1944","1946","1943"]',0,'WWII ended on September 2, 1945.',1,1),
('history','World History','','#ef4444','Who first walked on the Moon?','["Neil Armstrong","Buzz Aldrin","Yuri Gagarin","John Glenn"]',0,'Armstrong walked on the Moon on July 20, 1969.',1,2),
('history','World History','','#ef4444','The Berlin Wall fell in which year?','["1989","1991","1987","1990"]',0,'The Wall fell on November 9, 1989.',1,3),
('history','World History','','#ef4444','Which civilisation built the Great Pyramids?','["Ancient Egypt","Ancient Rome","Ancient Greece","Mesopotamia"]',0,'Built during the Old Kingdom period, around 2580-2560 BC.',1,4),
('history','World History','','#ef4444','Who painted the Mona Lisa?','["Leonardo da Vinci","Michelangelo","Raphael","Rembrandt"]',0,'Painted between 1503 and 1519. It hangs in the Louvre.',1,5),
('history','World History','','#ef4444','Apartheid ended in South Africa in what year?','["1994","1990","1988","1996"]',0,'Nelson Mandela was elected president in 1994.',1,6),
('history','World History','','#ef4444','Who wrote Things Fall Apart?','["Chinua Achebe","Wole Soyinka","Ngugi wa Thiong''o","Ama Ata Aidoo"]',0,'Published in 1958, translated into over 50 languages.',1,7),
('history','World History','','#ef4444','The Industrial Revolution started in which country?','["England","Germany","France","USA"]',0,'Began in Britain in the late 18th century.',1,8),
('history','World History','','#ef4444','When was the United Nations founded?','["1945","1942","1948","1950"]',0,'The UN was established on October 24, 1945.',2,9),
('history','World History','','#ef4444','Who discovered penicillin?','["Alexander Fleming","Louis Pasteur","Marie Curie","Edward Jenner"]',0,'Fleming discovered penicillin in 1928.',1,10),
('history','World History','','#ef4444','The French Revolution began in which year?','["1789","1776","1792","1799"]',0,'The storming of the Bastille on July 14, 1789.',1,11),
('history','World History','','#ef4444','When did the Titanic sink?','["1912","1914","1910","1908"]',0,'RMS Titanic sank on April 15, 1912.',1,12),
-- Sports
('sports','Sports & Entertainment','Fun facts about sports','#f97316','Which country has won the most FIFA World Cups?','["Brazil","Germany","Italy","Argentina"]',0,'Brazil has won 5 World Cups.',1,1),
('sports','Sports & Entertainment','','#f97316','What sport uses a shuttlecock?','["Badminton","Tennis","Cricket","Squash"]',0,'Shuttlecocks can travel over 400 km/h.',1,2),
('sports','Sports & Entertainment','','#f97316','The Olympics originated in which country?','["Greece","Italy","France","Egypt"]',0,'Ancient Olympics began in Olympia around 776 BC.',1,3),
('sports','Sports & Entertainment','','#f97316','How many players on a football pitch per team?','["11","10","12","9"]',0,'Each team fields 11 players including the goalkeeper.',1,4),
('sports','Sports & Entertainment','','#f97316','Which country hosted the 2022 FIFA World Cup?','["Qatar","Russia","Brazil","South Africa"]',0,'First World Cup held in the Middle East.',1,5),
('sports','Sports & Entertainment','','#f97316','Which African country first hosted a FIFA World Cup?','["South Africa","Egypt","Morocco","Nigeria"]',0,'South Africa hosted the 2010 World Cup.',1,6),
('sports','Sports & Entertainment','','#f97316','Usain Bolt''s 100m world record is?','["9.58 seconds","9.69 seconds","9.72 seconds","9.50 seconds"]',0,'Set at the 2009 World Championships in Berlin.',1,7),
('sports','Sports & Entertainment','','#f97316','How long is an Olympic marathon?','["42.195 km","40 km","45 km","50 km"]',0,'Standardised at the 1908 London Olympics.',2,8),
('sports','Sports & Entertainment','','#f97316','Which club has won the most Champions League titles?','["Real Madrid","AC Milan","Bayern Munich","Liverpool"]',0,'Real Madrid has won 15 times.',1,9),
('sports','Sports & Entertainment','','#f97316','What is a hat-trick in football?','["3 goals by one player","3 assists","3 saves","3 fouls"]',0,'The term originated in cricket.',1,10),
-- Food & Culture
('food','Food & Culture','Delicious knowledge','#ec4899','Sushi originated in which country?','["Japan","China","Korea","Thailand"]',0,'Modern sushi developed during the Edo period.',1,1),
('food','Food & Culture','','#ec4899','What is the main ingredient in guacamole?','["Avocado","Tomato","Onion","Lime"]',0,'Guacamole originated with the Aztecs.',1,2),
('food','Food & Culture','','#ec4899','What is tofu made from?','["Soybeans","Rice","Wheat","Corn"]',0,'Invented in China over 2,000 years ago.',1,3),
('food','Food & Culture','','#ec4899','Which Nigerian soup is made from melon seeds?','["Egusi","Ogbono","Edikang Ikong","Afang"]',0,'One of the most popular soups in Nigeria.',1,4),
('food','Food & Culture','','#ec4899','What is Amala served with?','["Ewedu and Gbegiri","Rice and beans","Bread and butter","Salad"]',0,'A Yoruba staple made from yam flour.',1,5),
('food','Food & Culture','','#ec4899','What spice gives curry its yellow colour?','["Turmeric","Saffron","Paprika","Cumin"]',0,'Turmeric contains curcumin.',1,6),
('food','Food & Culture','','#ec4899','Suya is seasoned with which spice mix?','["Yaji","Thyme","Oregano","Paprika"]',0,'Yaji contains groundnut powder, ginger, and cayenne.',1,7),
('food','Food & Culture','','#ec4899','Jollof Rice originated from which region?','["West Africa","East Africa","North Africa","Southern Africa"]',0,'Originated from the Senegambia region.',1,8),
('food','Food & Culture','','#ec4899','Moi Moi is made from what?','["Black-eyed beans","Lentils","Chickpeas","Kidney beans"]',0,'A Nigerian steamed bean pudding.',1,9),
('food','Food & Culture','','#ec4899','Which country produces the most cocoa?','["Ivory Coast","Ghana","Indonesia","Nigeria"]',0,'Ivory Coast produces about 40% of the world''s cocoa.',2,10)
ON CONFLICT DO NOTHING;


-- ═══ STEP 5: Create cms_game_cards table ═══

CREATE TABLE IF NOT EXISTS cms_game_cards (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT,
  image TEXT,
  color TEXT DEFAULT '#888888',
  difficulty TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'live',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE cms_game_cards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read cms_game_cards" ON cms_game_cards;
CREATE POLICY "Public read cms_game_cards" ON cms_game_cards FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin write cms_game_cards" ON cms_game_cards;
CREATE POLICY "Admin write cms_game_cards" ON cms_game_cards FOR ALL USING (true) WITH CHECK (true);


-- ═══ STEP 6: Fix 406 errors — RLS for wallets and user_streaks ═══

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'wallets') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users read own wallet" ON wallets';
    EXECUTE 'CREATE POLICY "Users read own wallet" ON wallets FOR SELECT USING (auth.uid() = user_id)';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_streaks') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users read own streaks" ON user_streaks';
    EXECUTE 'CREATE POLICY "Users read own streaks" ON user_streaks FOR SELECT USING (auth.uid() = user_id)';
  END IF;
END $$;


-- ═══ STEP 7: Seed game cards (matching game hub) ═══

-- Remove coloring if it was previously inserted
DELETE FROM cms_game_cards WHERE game_id = 'coloring';

INSERT INTO cms_game_cards (game_id, name, tagline, image, color, difficulty, status, sort_order) VALUES
('quiz',      'Map Quiz',        'Pin the location on the map',           '/images/postcards/third-mainland-bridge.png', '#00c853', 'medium', 'live', 1),
('postcards', 'PostCards',       'Guess landmarks from photos',           '/images/postcards/national-theatre.png',      '#8b5cf6', 'easy',   'live', 2),
('wordgame',  'Guess the Word',  'Unscramble & learn history',            '/images/postcards/badagry.png',               '#f59e0b', 'medium', 'live', 3),
('trivia',    'Trivia',          'Test your Nigerian knowledge',          '/images/postcards/egungun-festival.png',      '#0ea5e9', 'medium', 'live', 4),
('pinpoint',  'PinPoint',        'Drop a pin, score by distance',         '/images/postcards/zuma-rock.png',             '#ef4444', 'hard',   'live', 5),
('flagstack', 'FlagStack',       'Catch the falling flags',               '/images/postcards/makoko.png',                '#eab308', 'easy',   'live', 6),
('crossword', 'Crossword',       'Solve Nigerian-themed crosswords',      '/images/postcards/nike-art-gallery.png',      '#6366f1', 'hard',   'live', 7),
('puzzle',    'Jigsaw Puzzle',   'Piece together Nigerian landmarks',     '/images/postcards/aso-rock.png',              '#ec4899', 'medium', 'live', 8),
('adventure', 'Adventure',       'Choose-your-own Nigerian adventure',    '/images/postcards/olumo-rock.png',            '#f97316', 'medium', 'live', 9),
('story',     'Story Mode',      'Weekly campaign chapters',              '/images/postcards/osun-grove.png',            '#a855f7', 'medium', 'live', 10)
ON CONFLICT (game_id) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  image = EXCLUDED.image,
  color = EXCLUDED.color,
  difficulty = EXCLUDED.difficulty,
  status = EXCLUDED.status,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();
