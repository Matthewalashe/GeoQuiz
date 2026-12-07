-- 7 December 2026 (sixth update). Safe to re-run. The RLG shop: 15 products from RLG's product brochure, with
-- what each one does from its specification sheet. Prices are left out until RLG sends them; the shop page shows
-- "Ask for price" and the Marketplace lists a product as soon as it has a price. Product pictures are cut from
-- the brochure for now and will be replaced with RLG's own photos.
with admin as (select id from public.profiles where role = 'admin' order by created_at limit 1)
insert into public.business_listings (name, listing_type, category, subcategory, area, description, logo_url, status, submitted_by, made_in_nigeria)
select 'RLG', 'business', 'shopping', 'Gadgets and electronics', 'Nigeria',
       'RLG makes everyday tech: wireless earbuds, smart audio sunglasses, power banks (including solar and magnetic wireless ones), a laptop, tablets and a phone.',
       '/images/shops/rlg/rlg-logo.jpg', 'approved', admin.id, true
  from admin
 where not exists (select 1 from public.business_listings where name = 'RLG' and submitted_by = admin.id);

-- the shop's photos (the column is text[] or jsonb depending on when the table was made)
do $$
declare v_type text; v_photos text[] := array['/images/shops/rlg/rlg-nst1.jpg','/images/shops/rlg/rlg-e2.jpg','/images/shops/rlg/rlg-pb4.jpg','/images/shops/rlg/rlg-s1.jpg','/images/shops/rlg/rlg-nst3.jpg'];
begin
  select data_type into v_type from information_schema.columns where table_schema = 'public' and table_name = 'business_listings' and column_name = 'photos';
  if v_type = 'ARRAY' then
    update public.business_listings set photos = v_photos where name = 'RLG' and submitted_by in (select id from public.profiles where role = 'admin');
  elsif v_type = 'jsonb' then
    update public.business_listings set photos = to_jsonb(v_photos) where name = 'RLG' and submitted_by in (select id from public.profiles where role = 'admin');
  end if;
end $$;

update public.business_listings set catalog = '[
  {"id":"rlg-e1","name":"RLG E1 wireless earbuds","image":"/images/shops/rlg/rlg-e1.jpg","in_stock":true,
   "description":"True wireless earbuds with Bluetooth 5.0 and a charging case with a digital display. 3 hours of music and 4 hours of calls per charge, a 300mAh case, IPX4 splash resistance and a 10m range. Each earbud weighs 4.6g."},
  {"id":"rlg-e2","name":"RLG E2 wireless earbuds","image":"/images/shops/rlg/rlg-e2.jpg","in_stock":true,
   "description":"Bluetooth 5.1 earbuds with a glowing case and digital display. The 1200mAh case doubles as a power bank for your phone. 2.5 hours of music and 3 hours of calls per charge, low-latency game mode and a 10m range."},
  {"id":"rlg-e3","name":"RLG E3 wireless earbuds","image":"/images/shops/rlg/rlg-e3.jpg","in_stock":true,
   "description":"Bluetooth 5.1 earbuds with touch controls, a digital display and a light ring on the case. 2 hours of music and 3 hours of calls per charge, a 200mAh case, low-latency game mode and a 10m range."},
  {"id":"rlg-s1","name":"RLG S1 smart audio sunglasses","image":"/images/shops/rlg/rlg-s1.jpg","in_stock":true,
   "description":"Half-frame sunglasses with speakers and a microphone in the arms, for music and calls without earbuds. Bluetooth 5.3, UV protection, touch buttons, about 24 hours of play and a 2-hour charge."},
  {"id":"rlg-s2","name":"RLG S2 smart audio sunglasses","image":"/images/shops/rlg/rlg-s2.jpg","in_stock":true,
   "description":"Oval sunglasses with speakers and a microphone in the arms. Bluetooth 5.3, UV protection, touch buttons, USB-C charging, about 8 hours of play and a 2-hour charge."},
  {"id":"rlg-s3","name":"RLG S3 smart audio sunglasses","image":"/images/shops/rlg/rlg-s3.jpg","in_stock":true,
   "description":"Aviator-style sunglasses with speakers and a microphone in the arms. Bluetooth 5.3, UV protection, touch buttons, USB-C charging, about 8 hours of play and a 2-hour charge."},
  {"id":"rlg-pb1","name":"RLG PB1 power bank, 10,000mAh","image":"/images/shops/rlg/rlg-pb1.jpg","in_stock":true,
   "description":"10,000mAh with fast charging up to 22.5W, built-in USB-C and Lightning cables, a USB port and a digital display. Charges several devices at once. Black or white, 108 × 53 × 26mm."},
  {"id":"rlg-pb2","name":"RLG PB2 pocket power bank, 5,000mAh","image":"/images/shops/rlg/rlg-pb2.jpg","in_stock":true,
   "description":"A 5,000mAh power bank that plugs straight into your phone, with a lanyard. Black, white, pink or green, 79 × 33.5 × 27mm."},
  {"id":"rlg-pb3","name":"RLG PB3 magnetic wireless power bank, 5,000mAh","image":"/images/shops/rlg/rlg-pb3.jpg","in_stock":true,
   "description":"A slim 5,000mAh power bank that snaps onto the back of your phone and charges it wirelessly (5W), with a fold-out stand. Black, white, pink or green, 91 × 64 × 15mm."},
  {"id":"rlg-pb4","name":"RLG PB4 solar power bank, 10,000mAh","image":"/images/shops/rlg/rlg-pb4.jpg","in_stock":true,
   "description":"A rugged 10,000mAh power bank with a solar panel and 10W wireless charging. Black or green, 153 × 81 × 30mm."},
  {"id":"rlg-nst1","name":"RLG NST1 laptop, 14-inch","image":"/images/shops/rlg/rlg-nst1.jpg","in_stock":true,
   "description":"A 14-inch Full HD (1920 × 1080) IPS laptop with an Intel Core i3-1215U, 8GB of memory and 1TB of storage, running Windows 11."},
  {"id":"rlg-nst2","name":"RLG NST2 2-in-1 tablet, 10.1-inch","image":"/images/shops/rlg/rlg-nst2.jpg","in_stock":true,
   "description":"A 10.1-inch touchscreen (800 × 1280 IPS) that folds from laptop to tablet. Octa-core processor, 3GB of memory, 32GB of storage, a 6,000mAh battery, 2MP front and 5MP back cameras. Black."},
  {"id":"rlg-nst3","name":"RLG NST3 Yoga, 11.6-inch","image":"/images/shops/rlg/rlg-nst3.jpg","in_stock":true,
   "description":"An 11.6-inch (1366 × 768) Yoga with an Intel N4500 processor, 4GB of memory, 64GB of storage and a 5,200mAh battery. Grey."},
  {"id":"rlg-nst4","name":"RLG NST4 tablet, 7-inch","image":"/images/shops/rlg/rlg-nst4.jpg","in_stock":true,
   "description":"A 7-inch touchscreen tablet (1024 × 600 IPS) with 2GB of memory, 32GB of storage, a 2,500mAh battery, and front and back cameras. Black or white."},
  {"id":"rlg-nst5","name":"RLG NST5 phone","image":"/images/shops/rlg/rlg-nst5.jpg","in_stock":true,
   "description":"A compact smartphone from RLG. Full specifications: To be announced. Check back here soon."}
]'::jsonb
 where name = 'RLG' and submitted_by in (select id from public.profiles where role = 'admin');


-- who RLG is and how to reach them (from rlg.ng and RLG). Customers reach them through Wanda: call, WhatsApp or message.
update public.business_listings set
  description = 'RLG (RLG Adulawo Ltd) designs and makes electronics in Nigeria, at its factory on the Bolonduro Expressway in Ilesa, Osun State, which has made phones, laptops and set-top boxes since 2014. The range here is everyday tech: wireless earbuds, smart audio sunglasses, power banks (including solar and magnetic wireless ones), a laptop, tablets and a phone. ISO and NITDA certified. Buying in bulk for a business, school or office? Send RLG a message here.',
  area = 'Maryland, Lagos',
  address = '2B Mobolaji Bank Anthony Way, Maryland, Lagos',
  phone = '09067914250',
  whatsapp = '09067914250',
  instagram = 'rlgadulawo',
  hours = 'Monday to Saturday, 9am to 5pm'
 where name = 'RLG' and submitted_by in (select id from public.profiles where role = 'admin');

notify pgrst, 'reload schema';
