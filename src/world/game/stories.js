/**
 * The stories behind Wanda World's landmarks and the people connected to them.
 *
 * STORIES[id]
 *   story     — short chapters (shown after a station quiz and in the postcard album)
 *   timeline  — [year, event]
 *   people    — FIGURES ids
 *   didYouKnow
 *   cards     — postcard ids (photos in /images/world/postcards, credits in postcardCredits.json)
 *   more      — extra station questions { q, o, a, fact } (a = index of the correct option)
 *
 * Keep it accurate: when a detail is disputed or uncertain, leave it out.
 */
export const STORIES = {
  'national-theatre': {
    story: [
      'Nigeria built the National Arts Theatre to host FESTAC \'77 — the Second World Black and African Festival of Arts and Culture. For a month in early 1977, artists, musicians, dancers and writers from across Africa and the African diaspora gathered in Lagos for one of the largest cultural festivals the continent had ever seen.',
      'The building\'s sweeping, folded roof is why Lagosians say it looks like a military officer\'s cap — a fitting nickname for a project completed under military rule. Its design was based on the Palace of Culture and Sports in Varna, Bulgaria, and it was built by a Bulgarian construction company.',
      'Inside are a main hall seating about 5,000 people, cinema halls, exhibition galleries and conference rooms. After years of decline, the complex was restored and in 2023 renamed the Wole Soyinka Centre for Culture and the Creative Arts, after Nigeria\'s Nobel laureate.',
    ],
    timeline: [['1973', 'Construction begins at Iganmu'], ['1977', 'FESTAC \'77 opens — the theatre is its centrepiece'], ['2023', 'Renamed after Wole Soyinka following restoration']],
    people: ['soyinka', 'fela'],
    didYouKnow: ['FESTAC Town, a whole new neighbourhood west of the theatre, was built to house festival participants.', 'From the air the roof\'s folds form a near-perfect ring around the central hall.'],
    cards: ['national-theatre'],
    more: [
      { q: 'In 2023 the National Theatre was renamed after which Nobel laureate?', o: ['Wole Soyinka', 'Chinua Achebe', 'Fela Kuti', 'Ken Saro-Wiwa'], a: 0, fact: 'Wole Soyinka won the Nobel Prize in Literature in 1986 — the first African to do so.' },
      { q: 'The National Theatre\'s design was based on a building in which country?', o: ['Bulgaria', 'Brazil', 'Egypt', 'Japan'], a: 0, fact: 'Its model was the Palace of Culture and Sports in Varna, Bulgaria.' },
    ],
  },

  tbs: {
    story: [
      'Before it had its current name, this open ground was the Lagos Race Course, where colonial-era horse races drew crowds to the edge of Lagos Island. The white horse statues at the gate are a nod to that past.',
      'At midnight on 1 October 1960, the Union Jack was lowered here and Nigeria\'s green-white-green flag was raised for the first time. Princess Alexandra represented Queen Elizabeth II, and Prime Minister Sir Abubakar Tafawa Balewa addressed a nation that was now independent.',
      'The square was later renamed in honour of Tafawa Balewa, who was killed in the coup of January 1966. Its grandstands still host national celebrations, parades, concerts and religious gatherings — and the Independence Building, once one of the tallest towers in Lagos, looks over it.',
    ],
    timeline: [['Colonial era', 'Lagos Race Course hosts horse racing'], ['1 Oct 1960', 'Independence flag raised here'], ['1966', 'Tafawa Balewa killed in the January coup; the square later bears his name']],
    people: ['balewa', 'azikiwe'],
    didYouKnow: ['Nigeria\'s flag was designed by a student, Michael Taiwo Akinkunmi, in 1958.', 'The square is surrounded by Onikan, Marina and the Cathedral — the heart of colonial Lagos.'],
    cards: ['tbs'],
    more: [
      { q: 'Who represented Queen Elizabeth II at Nigeria\'s independence ceremony?', o: ['Princess Alexandra', 'Prince Philip', 'Prince Charles', 'Princess Margaret'], a: 0, fact: 'Princess Alexandra of Kent handed over the instruments of independence.' },
      { q: 'Who designed Nigeria\'s green-white-green flag?', o: ['Michael Taiwo Akinkunmi', 'Herbert Macaulay', 'Nnamdi Azikiwe', 'Ben Enwonwu'], a: 0, fact: 'He was a student in London when he entered the 1958 design competition.' },
    ],
  },

  cathedral: {
    story: [
      'The Cathedral Church of Christ is the mother church of the Anglican Diocese of Lagos. Its congregation grew out of the work of the Church Missionary Society, which arrived in the Lagos area in the 1840s.',
      'The present building, in Gothic Revival style with pointed arches, buttresses and a tall square tower, was built over two decades and completed in the 1940s. It stands on the Marina, the waterfront road that was the showpiece of colonial Lagos.',
      'The church is closely linked with Samuel Ajayi Crowther, the rescued slave boy who became the first African Anglican bishop. Generations of Lagos families have been baptised, married and remembered here.',
    ],
    timeline: [['1840s', 'CMS missionaries arrive in the Lagos area'], ['1864', 'Samuel Ajayi Crowther consecrated bishop'], ['1940s', 'Present cathedral building completed']],
    people: ['crowther', 'macaulay'],
    didYouKnow: ['The cathedral\'s grey stone tower is a landmark for boats on the lagoon.'],
    cards: ['cathedral'],
    more: [
      { q: 'Samuel Ajayi Crowther is remembered as the first African…', o: ['Anglican bishop', 'Governor of Lagos', 'Olympic champion', 'Prime Minister'], a: 0, fact: 'He was consecrated in Canterbury Cathedral in 1864.' },
    ],
  },

  'central-mosque': {
    story: [
      'Islam came to Lagos through traders and scholars from the north and west, and by the 19th century it had a strong following on Lagos Island. Muslims have worshipped on the site of the Central Mosque for more than a century.',
      'The current mosque, with its four tall minarets and golden domes, was completed in the 1980s and is the seat of the Chief Imam of Lagos. On Fridays the streets of Idumota fill with worshippers.',
      'A short walk away is the Shitta-Bey Mosque on Martins Street, opened in 1894 with a Brazilian-style façade built by craftsmen who had returned from Brazil. Its founder, Mohammed Shitta, was honoured with the title "Bey" by the Ottoman Sultan.',
    ],
    timeline: [['1894', 'Shitta-Bey Mosque opens nearby'], ['1980s', 'Present Central Mosque completed']],
    people: [],
    didYouKnow: ['The Central Mosque\'s minarets can be seen from Carter Bridge.'],
    cards: ['central-mosque'],
    more: [
      { q: 'The Lagos Central Mosque is the seat of the…', o: ['Chief Imam of Lagos', 'Sultan of Sokoto', 'Emir of Kano', 'Oba of Benin'], a: 0, fact: 'The Chief Imam leads Lagos Muslims in prayers on major festivals.' },
    ],
  },

  'freedom-park': {
    story: [
      'For about a century this was Her Majesty\'s Broad Street Prison, built by the colonial government in the late 19th century. Nationalists who challenged British rule — including Herbert Macaulay — were among its prisoners.',
      'The prison was demolished in the late 1970s. In 2010, for Nigeria\'s 50th independence anniversary, the site reopened as Freedom Park, designed by architect Theo Lawson to remember the past while celebrating freedom.',
      'Old prison walls and cell outlines are kept as memorials, surrounded by gardens, ponds, an amphitheatre and food courts. Today it hosts concerts, art fairs, book readings and the Lagos Black Heritage Festival.',
    ],
    timeline: [['Late 1800s', 'Broad Street Prison built'], ['1979', 'Prison demolished'], ['2010', 'Opens as Freedom Park for Nigeria at 50']],
    people: ['macaulay'],
    didYouKnow: ['Some of the park\'s food stalls stand where prison cells used to be.'],
    cards: ['freedom-park'],
    more: [
      { q: 'Freedom Park opened in 2010 to mark Nigeria\'s…', o: ['50th independence anniversary', 'Hosting of the World Cup', 'New constitution', 'Centenary of Lagos'], a: 0, fact: 'Nigeria turned 50 on 1 October 2010.' },
    ],
  },

  'national-museum': {
    story: [
      'The National Museum in Onikan opened in 1957, three years before independence. It grew from the work of Kenneth Murray, a British art teacher who spent years collecting and protecting Nigerian artworks.',
      'Its galleries hold treasures from Nigeria\'s ancient civilisations: Nok terracotta heads more than 2,000 years old, bronzes from Igbo-Ukwu and Benin, and the naturalistic heads of Ife.',
      'One of its most striking exhibits is recent history: the bullet-scarred car in which Head of State General Murtala Mohammed was assassinated in Lagos in February 1976.',
    ],
    timeline: [['1957', 'Museum opens in Onikan'], ['1976', 'Murtala Mohammed\'s car later placed on display']],
    people: [],
    didYouKnow: ['Lagos\'s international airport is named after Murtala Mohammed.', 'Nok terracottas are among the oldest known sculptures in sub-Saharan Africa.'],
    cards: ['national-museum'],
    more: [
      { q: 'Which ancient Nigerian culture made the famous terracotta heads shown at the museum?', o: ['Nok', 'Sokoto', 'Kanem', 'Oyo'], a: 0, fact: 'Nok culture flourished in central Nigeria over 2,000 years ago.' },
      { q: 'Whose car is on display at the National Museum, Lagos?', o: ['Murtala Mohammed', 'Nnamdi Azikiwe', 'Obafemi Awolowo', 'Herbert Macaulay'], a: 0, fact: 'General Murtala Mohammed was assassinated on 13 February 1976.' },
    ],
  },

  onikan: {
    story: [
      'In colonial times this ground was the King George V Stadium; Lagosians later knew it simply as Onikan Stadium. For decades it was home to local football, athletics and school sports.',
      'It was rebuilt and reopened in 2018 as the Mobolaji Johnson Arena, honouring Brigadier Mobolaji Johnson, the first Military Governor of Lagos State. Its new stands and white canopies make it one of the neatest sports grounds in the city.',
    ],
    timeline: [['Colonial era', 'Known as King George V Stadium'], ['2018', 'Reopens as the Mobolaji Johnson Arena']],
    people: ['johnson'],
    didYouKnow: ['Mobolaji Johnson governed Lagos from the state\'s creation in 1967 until 1975.'],
    cards: ['onikan'],
    more: [],
  },

  'national-stadium': {
    story: [
      'The National Stadium in Surulere opened in 1972 and was soon the beating heart of Nigerian sport. In January 1973 it hosted the 2nd All-Africa Games, with athletes from across the continent.',
      'In 1980 the Green Eagles won Nigeria\'s first Africa Cup of Nations here, beating Algeria 3–0 in the final in front of a packed crowd. Segun Odegbami scored twice.',
      'The stadium also hosted matches at the 1999 FIFA World Youth Championship. It later fell into disrepair, and Lagosians have long campaigned to bring "the Main Bowl" back to life.',
    ],
    timeline: [['1972', 'Stadium opens'], ['1973', '2nd All-Africa Games'], ['1980', 'Nigeria wins its first AFCON here'], ['1999', 'FIFA World Youth Championship matches']],
    people: [],
    didYouKnow: ['Locals call the main arena "the Main Bowl".'],
    cards: ['national-stadium', 'national-stadium-1973'],
    more: [
      { q: 'Nigeria won its first Africa Cup of Nations at the National Stadium in…', o: ['1980', '1994', '2013', '1968'], a: 0, fact: 'The Green Eagles beat Algeria 3–0 in the final.' },
    ],
  },

  'link-bridge': {
    story: [
      'The Lekki–Ikoyi Link Bridge opened in 2013 to connect Ikoyi with Lekki Phase 1 across the Five Cowries Creek, cutting a long detour through Victoria Island.',
      'It is a cable-stayed bridge: its deck hangs from cables fanned out from a single tall pylon. At about 1.36 km long, it was the first bridge of its kind in Nigeria.',
      'At night its colourful lights make it one of the most photographed sights in Lagos, and on weekend mornings it fills with joggers and cyclists.',
    ],
    timeline: [['2013', 'Bridge opens to traffic']],
    people: [],
    didYouKnow: ['Pedestrians and cyclists share the bridge with cars — it is a favourite weekend workout route.'],
    cards: ['link-bridge'],
    more: [],
  },

  'third-mainland': {
    story: [
      'Third Mainland Bridge runs for about 11.8 km from Lagos Island to Oworonshoki on the mainland, much of it over the open lagoon. When it opened in 1990, it was described as the longest bridge in Africa.',
      'Built by the firm Julius Berger and commissioned under President Ibrahim Babangida, it was the third bridge linking Lagos Island to the mainland, after Carter Bridge and Eko Bridge.',
      'From its deck you can see the stilt houses of Makoko, fishermen casting nets and the skyline of Lagos Island. Every weekday hundreds of thousands of people cross it.',
    ],
    timeline: [['1990', 'Bridge opens'], ['2020', 'Major repairs and partial closures']],
    people: [],
    didYouKnow: ['It is still the longest of the three bridges linking Lagos Island to the mainland.'],
    cards: ['third-mainland'],
    more: [],
  },

  'carter-bridge': {
    story: [
      'The first Carter Bridge opened in 1901, linking Lagos Island to Iddo — and to the new railway terminus there that connected Lagos with the interior.',
      'It was named after Sir Gilbert Thomas Carter, Governor of the Lagos Colony in the 1890s. The original bridge was later replaced by the wider concrete bridge that carries traffic today.',
    ],
    timeline: [['1901', 'First Carter Bridge opens']],
    people: [],
    didYouKnow: ['Iddo is still home to one of Lagos\'s main train and bus terminals.'],
    cards: ['carter-bridge'],
    more: [],
  },

  falomo: {
    story: [
      'Falomo Bridge crosses Five Cowries Creek between Ikoyi and Victoria Island, carrying one of the busiest routes in the city.',
      'Under the bridge, Lagos State turned a neglected space into the Falomo Roundabout Park, with painted pillars, gardens and walkways — an example of the city reclaiming its "under-bridges".',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['Five Cowries Creek is named after the cowrie shells once used as money in West Africa.'],
    cards: ['falomo'],
    more: [],
  },

  'eko-hotel': {
    story: [
      'Eko Hotel & Suites on Victoria Island opened in the late 1970s and grew into one of the biggest hotel and events complexes in West Africa.',
      'Its convention centre hosts concerts, award shows, weddings and conferences, so many Lagosians know it as the place where the city\'s biggest nights out happen.',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['The hotel sits beside Kuramo Waters, a lagoon close to the Atlantic coast.'],
    cards: ['eko-hotel'],
    more: [],
  },

  'federal-palace': {
    story: [
      'The Federal Palace Hotel opened in 1960, just in time for Nigeria\'s independence celebrations. Its rooms looked out over the lagoon towards Lagos Island.',
      'In November 1960 it hosted a state banquet for the new nation — the old photograph in this postcard set captures that night. For decades it was where diplomats, politicians and visiting stars stayed.',
    ],
    timeline: [['1960', 'Opens for the independence celebrations']],
    people: ['azikiwe', 'balewa'],
    didYouKnow: ['Victoria Island was once separated from the mainland by creeks that were later filled in.'],
    cards: ['federal-palace', 'federal-palace-1960'],
    more: [],
  },

  silverbird: {
    story: [
      'Silverbird Galleria on Ahmadu Bello Way brought the modern multiplex cinema to Lagos in the 2000s. It helped a new generation of Nollywood films reach big screens.',
      'Nollywood — Nigeria\'s film industry — is one of the most productive in the world by number of films made, and Lagos is its home.',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['Nollywood\'s breakthrough is often dated to the 1992 film "Living in Bondage".'],
    cards: ['silverbird'],
    more: [
      { q: 'Which 1992 film is often credited with launching modern Nollywood?', o: ['Living in Bondage', 'The Wedding Party', 'King of Boys', 'Lionheart'], a: 0, fact: 'It was released straight to video and became a huge hit.' },
    ],
  },

  'eko-atlantic': {
    story: [
      'Eko Atlantic is a new district being built on land reclaimed from the Atlantic Ocean, next to Victoria Island. Where Bar Beach once lost ground to the waves every year, millions of tonnes of sand have been pumped in to create new land.',
      'A sea wall of huge interlocking concrete blocks, nicknamed "the Great Wall of Lagos", protects the new city from ocean surges.',
      'Work began around 2008. Towers, roads and marinas are rising on the site, which is planned to house hundreds of thousands of residents and workers.',
    ],
    timeline: [['2008', 'Reclamation and sea wall work begins'], ['2010s', 'First towers rise']],
    people: [],
    didYouKnow: ['Bar Beach was one of the most popular public beaches in Lagos before the reclamation.'],
    cards: ['eko-atlantic'],
    more: [],
  },

  'admiralty-toll': {
    story: [
      'The Admiralty Circle toll plaza, known to everyone as the Lekki Toll Gate, sits at the start of the Lekki–Epe Expressway, the main road into the fast-growing Lekki peninsula.',
      'In October 2020 the plaza became the centre of the #EndSARS protests, when young Nigerians gathered nationwide to demand an end to police brutality. On the night of 20 October, soldiers opened fire on protesters at the toll gate. A Lagos State judicial panel later investigated the events and found that protesters had been killed; the federal government disputed its findings.',
      'For many young Nigerians, the toll gate is now a place of remembrance as well as a busy junction.',
    ],
    timeline: [['Oct 2020', '#EndSARS protests across Nigeria'], ['20 Oct 2020', 'Protesters shot at the toll gate']],
    people: [],
    didYouKnow: ['SARS was the Special Anti-Robbery Squad, a police unit that was disbanded in October 2020.'],
    cards: ['admiralty-toll'],
    more: [],
  },

  lcc: {
    story: [
      'The Lekki Conservation Centre protects a patch of the swamp forest and savanna that once covered the Lekki peninsula. It was set up in 1990 by the Nigerian Conservation Foundation.',
      'Its canopy walkway — about 400 m long — opened in 2015 and was the longest in Africa. Walking it, you sway above the treetops looking for mona monkeys, monitor lizards, crocodiles and colourful birds.',
    ],
    timeline: [['1990', 'Conservation centre established'], ['2015', 'Canopy walkway opens']],
    people: [],
    didYouKnow: ['The Nigerian Conservation Foundation was founded in 1980 by Chief S. L. Edu.'],
    cards: ['lcc'],
    more: [],
  },

  'tinubu-square': {
    story: [
      'Tinubu Square, formerly Independence Square, is named after Madam Efunroye Tinubu, one of the most powerful businesswomen in 19th-century West Africa. She traded in Badagry, Lagos and Abeokuta and became deeply involved in Lagos politics — so much so that she was exiled from the city in 1856.',
      'She moved to Abeokuta, helped defend the town in war, and was made Iyalode of the Egba — the title for the leading woman of the community.',
      'Around the square is the old Brazilian Quarter, built by freed Africans who returned from Brazil and Cuba in the 1800s. Their ornate two-storey houses with carved balconies — like the famous Water House on Kakawa Street — gave old Lagos its unique look.',
    ],
    timeline: [['1856', 'Madam Tinubu exiled from Lagos'], ['1887', 'Madam Tinubu dies in Abeokuta'], ['1800s', 'Brazilian returnees build the Popo Aguda quarter']],
    people: ['tinubu'],
    didYouKnow: ['The returnees were called "Agudas"; their Portuguese-style buildings still stand on Lagos Island.'],
    cards: ['tinubu-square', 'tinubu-brazilian'],
    more: [
      { q: 'Madam Tinubu was given which title in Abeokuta?', o: ['Iyalode of the Egba', 'Queen of Lagos', 'Oba of Badagry', 'Emir of Ilorin'], a: 0, fact: 'Iyalode is the title of the most senior woman chief.' },
      { q: 'The ornate old houses around Tinubu Square were built by people who returned from…', o: ['Brazil and Cuba', 'Portugal', 'Britain', 'India'], a: 0, fact: 'They brought Brazilian building styles, food and festivals back to Lagos.' },
    ],
  },

  balogun: {
    story: [
      'Balogun Market spills across the streets just north of Tinubu Square and is one of the largest markets in West Africa. Fabrics, shoes, jewellery, electronics and everything in between change hands here.',
      'It is part of a dense knot of Lagos Island markets — Balogun, Idumota, Jankara and more — that have made the island a trading hub for centuries.',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['Traders often sell from multi-storey plazas as well as street stalls.'],
    cards: ['balogun'],
    more: [],
  },

  jankara: {
    story: [
      'Jankara is one of the oldest markets on Lagos Island. It is known for traditional goods — dyes, pots, herbs and fabrics — alongside everyday household items.',
      'Like its neighbours Balogun and Idumota, Jankara grew because Lagos Island was for centuries the meeting point of lagoon, river and ocean trade routes.',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['Lagos Island\'s markets are packed so close together that one blends into the next.'],
    cards: [],
    more: [],
  },

  'iga-idunganran': {
    story: [
      'Iga Idunganran is the palace of the Oba of Lagos, the traditional ruler of the city. Royal tradition holds that the land was once the pepper farm of Aromire, one of the first settlers of Lagos — "Idunganran" refers to that pepper farm.',
      'The palace has been the seat of the Obas for centuries. It was an Oba of Lagos, Dosunmu, who signed the 1861 treaty ceding Lagos to Britain — the start of Lagos as a colony.',
      'The Oba is closely tied to the Eyo festival, when masquerades dressed in flowing white parade through Lagos Island to honour the city\'s heritage.',
    ],
    timeline: [['1861', 'Oba Dosunmu signs the Treaty of Cession'], ['2003', 'Oba Rilwan Akiolu becomes Oba of Lagos']],
    people: [],
    didYouKnow: ['Eyo masquerades wear wide-brimmed hats and carry a staff called the opambata.'],
    cards: ['eyo'],
    more: [
      { q: 'Which Oba of Lagos signed the 1861 treaty ceding Lagos to Britain?', o: ['Dosunmu', 'Akitoye', 'Kosoko', 'Adeyinka Oyekan'], a: 0, fact: 'The treaty turned Lagos into a British colony.' },
    ],
  },

  makoko: {
    story: [
      'Makoko began as a fishing village built by Egun-speaking families from the Badagry coast and the Republic of Benin. Today much of it stands on stilts over the lagoon, with canoes as its streets.',
      'Fishing, smoking fish and sawmilling are the main trades. Population estimates vary widely, but tens of thousands of people — perhaps many more — call it home.',
      'In 2013 the architect Kunlé Adeyemi built the Makoko Floating School here, a triangular wooden building on plastic barrels that drew world attention to the community before it collapsed in a storm in 2016.',
    ],
    timeline: [['1800s', 'Fishing settlement grows on the lagoon'], ['2013', 'Makoko Floating School built'], ['2016', 'Floating school collapses in a storm']],
    people: [],
    didYouKnow: ['You can see Makoko\'s stilt houses from Third Mainland Bridge.'],
    cards: ['makoko', 'makoko-canoe'],
    more: [],
  },

  unilag: {
    story: [
      'The University of Lagos was founded in 1962, two years after independence, as one of Nigeria\'s first-generation universities. Its main campus at Akoka sits on the edge of the lagoon.',
      'Its slogan — "University of First Choice and the Nation\'s Pride" — reflects how many students compete to get in. Its alumni include leaders in government, business, arts and science.',
    ],
    timeline: [['1962', 'University founded']],
    people: [],
    didYouKnow: ['UNILAG\'s lagoon front is a favourite spot for students to relax.'],
    cards: ['unilag'],
    more: [],
  },

  yabatech: {
    story: [
      'Yaba College of Technology traces its roots to the Yaba Higher College, founded in the 1930s as Nigeria\'s first institution of higher education.',
      'The college as it is known today was established in 1947 and became famous for engineering, technology and art. Its art school has trained many of Nigeria\'s best-known painters and sculptors.',
    ],
    timeline: [['1930s', 'Yaba Higher College opens'], ['1947', 'Yaba College of Technology established']],
    people: [],
    didYouKnow: ['Yaba is now nicknamed "Yabacon Valley" for its tech start-ups.'],
    cards: ['yabatech'],
    more: [],
  },

  obalende: {
    story: [
      'Obalende is where Lagos Island, Ikoyi and the bridges to the mainland meet — so it became one of the city\'s busiest transport hubs. "Obalende! Obalende!" is one of the most familiar cries of danfo conductors.',
      'Danfos — the yellow minibuses with black stripes — carry millions of Lagosians every day. Lagos also launched one of Africa\'s first bus rapid transit systems, the BRT, in 2008, with blue buses on dedicated lanes.',
    ],
    timeline: [['2008', 'Lagos BRT launches']],
    people: [],
    didYouKnow: ['"Danfo" is often said to come from a Yoruba phrase meaning to hurry.', 'Obalende is famous for late-night suya spots.'],
    cards: ['obalende', 'danfo'],
    more: [
      { q: 'Lagos launched its BRT bus system in…', o: ['2008', '1990', '2019', '1975'], a: 0, fact: 'It was one of the first bus rapid transit systems in Africa.' },
    ],
  },

  cms: {
    story: [
      'CMS stands for the Church Missionary Society, the Anglican mission that arrived in the Lagos area in the 1840s. Its name lives on in the CMS bus terminal, the CMS bookshop and the CMS Grammar School.',
      'CMS Grammar School, founded in 1859, is the oldest secondary school in Nigeria. Its old students include Herbert Macaulay, the father of Nigerian nationalism.',
      'Today the Marina is a transport gateway: ferries leave from the jetty and buses fan out across the city.',
    ],
    timeline: [['1859', 'CMS Grammar School founded']],
    people: ['crowther', 'macaulay'],
    didYouKnow: ['Herbert Macaulay was Samuel Ajayi Crowther\'s grandson.'],
    cards: ['f-macaulay-statue'],
    more: [
      { q: 'Founded in 1859, CMS Grammar School is Nigeria\'s oldest…', o: ['Secondary school', 'University', 'Hospital', 'Newspaper'], a: 0, fact: 'It started on Broad Street on Lagos Island.' },
    ],
  },

  'ikoyi-club': {
    story: [
      'Ikoyi Club 1938 began as a colonial-era sports club and is now one of the largest social clubs in Lagos, with a golf course, tennis courts and swimming pools.',
      'Ikoyi itself was laid out in the colonial period as a leafy residential area, and its tree-lined streets are still some of the greenest in Lagos.',
    ],
    timeline: [['1938', 'Club founded']],
    people: [],
    didYouKnow: ['The golf course is one of the largest open green spaces in central Lagos.'],
    cards: ['ikoyi-club'],
    more: [],
  },

  'banana-island': {
    story: [
      'Banana Island is an artificial island created by sand-filling part of the lagoon off Ikoyi. It takes its name from its curved, banana-like shape.',
      'It is one of the most exclusive addresses in Africa, home to mansions and luxury apartment towers.',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['Much of modern Lagos, from Banana Island to Eko Atlantic, stands on reclaimed land.'],
    cards: [],
    more: [],
  },

  muson: {
    story: [
      'The Musical Society of Nigeria (MUSON) was founded in 1983 by music lovers who wanted to promote classical and Nigerian art music.',
      'The MUSON Centre in Onikan opened in the 1990s and houses concert halls, a music school and the MUSON choir and orchestra. It is also a popular venue for weddings and cultural events.',
    ],
    timeline: [['1983', 'Musical Society of Nigeria founded']],
    people: [],
    didYouKnow: ['The MUSON School of Music trains young musicians from across Nigeria.'],
    cards: ['muson'],
    more: [],
  },

  elegushi: {
    story: [
      'Elegushi Beach belongs to the Elegushi royal family of Ikate, whose traditional ruler is the Elegushi of Ikate-Elegushi Kingdom.',
      'It is one of the liveliest beaches in Lagos — horse rides, music, suya, coconuts and crowds every weekend and on public holidays.',
    ],
    timeline: [],
    people: [],
    didYouKnow: ['The Atlantic waves on the Lekki coast are strong — swimming is risky.'],
    cards: ['elegushi'],
    more: [],
  },

  'tarkwa-bay': {
    story: [
      'Tarkwa Bay is a sheltered beach that formed beside the breakwaters built in the early 20th century to protect the entrance to Lagos harbour.',
      'Because the moles calm the waves, it is one of the safer beaches for swimming and a favourite spot for surfers learning the basics. You can only get there by boat.',
    ],
    timeline: [['1900s', 'Harbour breakwaters built']],
    people: [],
    didYouKnow: ['The harbour entrance next to Tarkwa Bay is the gateway for ships heading to Apapa port.'],
    cards: ['tarkwa-bay'],
    more: [],
  },
}

/** Historic figures — unlocked as postcards through their linked landmarks. */
export const FIGURES = {
  macaulay: {
    name: 'Herbert Macaulay', years: '1864–1946', role: 'Father of Nigerian nationalism', card: 'f-macaulay',
    bio: [
      'A grandson of Bishop Samuel Ajayi Crowther, Herbert Macaulay trained as a civil engineer and surveyor before becoming the sharpest critic of colonial rule in Lagos.',
      'In 1923 he founded the Nigerian National Democratic Party, the first political party in Nigeria, and in 1944 he co-founded the NCNC with Nnamdi Azikiwe. Herbert Macaulay Way in Yaba is named after him.',
    ],
    landmarks: ['freedom-park', 'cms', 'cathedral'],
  },
  crowther: {
    name: 'Samuel Ajayi Crowther', years: 'c.1809–1891', role: 'First African Anglican bishop', card: 'f-crowther',
    bio: [
      'Captured as a boy and sold into slavery, Ajayi was rescued by a British naval patrol in 1822 and taken to Sierra Leone, where he was educated.',
      'He became a missionary, linguist and, in 1864, the first African bishop of the Anglican Church. He helped translate the Bible into Yoruba.',
    ],
    landmarks: ['cathedral', 'cms'],
  },
  balewa: {
    name: 'Sir Abubakar Tafawa Balewa', years: '1912–1966', role: 'Nigeria\'s first Prime Minister', card: 'f-balewa',
    bio: [
      'A teacher from Bauchi known as the "Golden Voice of the North" for his speeches, he led Nigeria to independence in 1960 as its first and only Prime Minister.',
      'He was killed in the military coup of January 1966. Tafawa Balewa Square, where independence was celebrated, bears his name.',
    ],
    landmarks: ['tbs', 'federal-palace'],
  },
  azikiwe: {
    name: 'Nnamdi Azikiwe', years: '1904–1996', role: 'First President of Nigeria', card: 'f-azikiwe',
    bio: [
      '"Zik" founded the West African Pilot newspaper in Lagos in 1937, using it to campaign for independence.',
      'He became Governor-General at independence and Nigeria\'s first President when the country became a republic in 1963.',
    ],
    landmarks: ['tbs', 'federal-palace'],
  },
  johnson: {
    name: 'Brigadier Mobolaji Johnson', years: '1936–2019', role: 'First Governor of Lagos State', card: 'f-johnson',
    bio: [
      'Mobolaji Johnson became the first Military Governor of Lagos State when it was created in 1967, and led it until 1975.',
      'His government built roads, bridges and schools for the young state. The rebuilt Onikan stadium was named after him in 2018.',
    ],
    landmarks: ['onikan'],
  },
  fela: {
    name: 'Fela Anikulapo-Kuti', years: '1938–1997', role: 'Pioneer of Afrobeat', card: 'f-fela',
    bio: [
      'Fela created Afrobeat, blending Yoruba rhythms, jazz, highlife and funk, and used his songs to attack corruption and military rule.',
      'He boycotted FESTAC \'77, criticising its organisers, and his Kalakuta Republic compound was raided by soldiers soon after the festival.',
    ],
    landmarks: ['national-theatre'],
  },
  soyinka: {
    name: 'Wole Soyinka', years: 'born 1934', role: 'Nobel laureate in Literature', card: 'f-soyinka',
    bio: [
      'Playwright, poet and activist, Wole Soyinka became the first African to win the Nobel Prize in Literature in 1986.',
      'In 2023 the restored National Arts Theatre was renamed the Wole Soyinka Centre for Culture and the Creative Arts.',
    ],
    landmarks: ['national-theatre'],
  },
  tinubu: {
    name: 'Madam Efunroye Tinubu', years: 'c.1810–1887', role: 'Merchant and political power-broker', card: 'f-tinubu',
    bio: [
      'One of the most powerful traders of 19th-century West Africa, she dealt in goods across Badagry, Lagos and Abeokuta and was a force in Lagos royal politics.',
      'Exiled from Lagos in 1856, she became Iyalode of the Egba in Abeokuta. Tinubu Square on Lagos Island is named after her.',
    ],
    landmarks: ['tinubu-square'],
  },
}

/**
 * Story trails: guided routes that tell one chapter of Lagos history across several stops.
 * Completing a trail pays a bonus and unlocks its culture postcard.
 */
export const TRAILS = [
  { id: 'independence', name: 'The Road to Independence', blurb: 'Follow 1960 from the Race Course to the banquet table.', stops: ['tbs', 'freedom-park', 'national-museum', 'federal-palace'], reward: 800, card: 'f-balewa' },
  { id: 'old-lagos', name: 'Old Lagos Island', blurb: 'Kings, merchants, missionaries and returnees from Brazil.', stops: ['iga-idunganran', 'tinubu-square', 'central-mosque', 'cathedral', 'cms'], reward: 1000, card: 'eyo' },
  { id: 'bridges', name: 'Bridges of the Lagoon', blurb: 'How Lagos stitched its islands to the mainland.', stops: ['carter-bridge', 'third-mainland', 'falomo', 'link-bridge'], reward: 800, card: 'danfo' },
  { id: 'culture', name: 'Arts, Music & Sport', blurb: 'FESTAC, the Main Bowl and the sounds of Lagos.', stops: ['national-theatre', 'national-stadium', 'muson', 'onikan'], reward: 800, card: 'f-fela' },
  { id: 'coast', name: 'The Lekki Coast', blurb: 'Beaches, forests and a city won from the sea.', stops: ['eko-atlantic', 'admiralty-toll', 'elegushi', 'lcc'], reward: 800, card: 'makoko-canoe' },
]
