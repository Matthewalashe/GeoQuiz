-- 25 November 2026. Safe to re-run. Experiences speak with confidence: no "confirm before you go",
-- "call ahead" or "check their pages". Unknowns read "To be announced. Check back here soon."
create or replace function pg_temp.calm(t text) returns text language sql immutable as $$
  select nullif(trim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(coalesce(t, ''),
    'Reported (fees|hours) differ between sources: (call the museum to )?confirm before you go\.', 'To be announced. Check back here soon.', 'g'),
    'Schedules change and dates aren’t always announced far ahead, so check the Shrine’s social pages before you go\.', 'Dates are announced close to the day, and we add them here as soon as they’re out.', 'g'),
    'Check what’s on before you go\.', 'We add what’s on here as it’s announced.', 'g'),
    'Call ahead to book a slot\.', 'Slots are booked ahead.', 'g'),
    ' *Prices change; confirm on the day\.', '', 'g'),
    ' *Confirm (at the gate|before you go|what’s included|with the operator)\.', '', 'g'),
    '^\s+', '', 'g'),
    ' {2,}', ' ', 'g'),
    ' +\.', '.', 'g'),
    '^$', '', 'g')), '')
$$;
update public.experiences set
  description = coalesce(pg_temp.calm(description), description),
  price_note  = pg_temp.calm(price_note),
  hours       = coalesce(pg_temp.calm(hours), 'To be announced. Check back here soon.')
where coalesce(description, '') ~* '(confirm|call ahead|before you go)' or coalesce(price_note, '') ~* '(confirm|before you go)' or coalesce(hours, '') ~* '(confirm|before you go)';
