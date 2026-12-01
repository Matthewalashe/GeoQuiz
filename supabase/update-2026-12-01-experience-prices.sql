-- 1 December 2026. Safe to re-run. Experiences: prices and opening times checked again and written plainly
-- (no more "Reported"); a price where sources agree, "To be announced" where they don't. Six descriptions lose "reported to".

update public.experiences set price = null, price_note = 'Pay at the gate. Entry price: To be announced. Check back here soon.', hours = 'Weekdays, late morning to 6pm', checked_on = date '2026-12-01' where slug = 'kalakuta-museum-fela-home';
update public.experiences set price = null, price_note = 'Free to enter.', hours = '10am to 6pm; Sundays 1pm to 6pm', checked_on = date '2026-12-01' where slug = 'nike-art-gallery-visit';
update public.experiences set price = null, price_note = 'The price depends on the guide and the size of your group. Agree it, with transport, before you set off.', hours = 'To be announced. Check back here soon.', checked_on = date '2026-12-01' where slug = 'badagry-slave-route-day-trip';
update public.experiences set price = null, price_note = 'A cover charge at the door, set for each night.', hours = 'Femi Kuti plays Thursdays and Sundays', checked_on = date '2026-12-01' where slug = 'femi-kuti-live-new-afrika-shrine';
update public.experiences set price = 3000, price_note = 'About ₦3,000 for entry, or ₦5,000 for all the facilities. A few rides, like the go-karts and quad bikes, cost extra.', hours = 'To be announced. Check back here soon.', checked_on = date '2026-12-01' where slug = 'omu-resort-day-out';
update public.experiences set price = 5000, price_note = 'About ₦5,000 to ₦7,500 per person for an hour.', hours = 'Mainly weekends and public holidays', checked_on = date '2026-12-01' where slug = 'kayaking-lagos-lagoon-lekki';
update public.experiences set price = null, price_note = 'Free to walk in; prices are agreed with each seller.', hours = 'Daytime, about 9am to 6pm', checked_on = date '2026-12-01' where slug = 'lekki-arts-and-crafts-market';
update public.experiences set price = 2000, price_note = 'About ₦2,000 entry, or ₦4,000 with the canopy walk.', hours = 'Daily, 10am to 6pm', checked_on = date '2026-12-01' where slug = 'lekki-conservation-centre-canopy-walk';
update public.experiences set price = 1000, price_note = 'About ₦1,000, or ₦1,500 for visitors from abroad.', hours = 'Tuesday to Sunday, 9am to 5pm', checked_on = date '2026-12-01' where slug = 'national-museum-lagos';
update public.experiences set price = 1000, price_note = '₦1,000 to ₦1,500 for adults, ₦500 for children.', hours = 'Monday to Saturday 10am to 5pm, Sunday 12pm to 5pm', checked_on = date '2026-12-01' where slug = 'lufasi-nature-park';
update public.experiences set price = null, price_note = 'Entry is separate from each activity.', hours = 'Weekends and public holidays, 12pm to 10pm', checked_on = date '2026-12-01' where slug = 'lekki-leisure-lake-water-sports';
update public.experiences set price = null, price_note = 'Gate fee: To be announced. Check back here soon. Events set their own ticket prices, and some are free.', hours = 'To be announced. Check back here soon.', checked_on = date '2026-12-01' where slug = 'freedom-park-lagos';
update public.experiences set price = 5000, price_note = '₦5,000 for adults, free for children under 10.', hours = '10am to 6pm; closed one day a week', checked_on = date '2026-12-01' where slug = 'john-randle-centre-yoruba-culture';
update public.experiences set description = replace(description, 'Guided tours are reported to be available for a small fee.', 'Guided tours are available for a small fee.') where slug = 'nike-art-gallery-visit';
update public.experiences set description = replace(description, 'are reported to play there on Thursdays and Sundays', 'play there on Thursdays and Sundays') where slug = 'femi-kuti-live-new-afrika-shrine';
update public.experiences set description = replace(description, 'Reported attractions include', 'Attractions include') where slug = 'omu-resort-day-out';
update public.experiences set description = replace(description, 'Operators are reported to open mainly', 'Operators open mainly') where slug = 'kayaking-lagos-lagoon-lekki';
update public.experiences set description = replace(description, 'Guided tours are reported to be available.', 'Guided tours are available.') where slug = 'national-museum-lagos';
update public.experiences set description = replace(description, 'Reported activities include', 'Activities include') where slug = 'lekki-leisure-lake-water-sports';
update public.experiences set description = replace(description, 'It’s reported to open mainly', 'It opens mainly') where slug = 'lekki-leisure-lake-water-sports';

notify pgrst, 'reload schema';
