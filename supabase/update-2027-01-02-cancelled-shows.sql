-- 2 January 2027. Safe to re-run. Two Mainland BlockParty events:
--   Mission 27K (1 January) was cancelled by its organisers; Swaguu Live (29 December) ended in three deaths.
-- Their pages stop selling and say plainly what happened. Nobody gets a "How was it?" message about either one.

update public.events set
  title = 'Cancelled: Mainland BlockParty Mission 27k',
  description = 'This event was cancelled. Mainland BlockParty called it off after the loss of life at Tafawa Balewa Square on 29 December. The organisers have promised refunds once each purchase is checked, so keep your ticket and receipt.',
  links = coalesce(links, '{}'::jsonb) - 'tickets' - 'website'
where slug = 'mainland-blockparty-2027';

update public.events set
  description = E'Three people died and five were seriously injured after this concert, in the early hours of 30 December 2026. Our thoughts are with their families and with everyone who was hurt.\n\nIf you bought a ticket, keep it and your receipt. The consumer protection commission (FCCPC) is taking complaints and says it will pursue refunds.',
  links = coalesce(links, '{}'::jsonb) - 'tickets' - 'website'
where slug = 'seyi-vibez-swaguu-2026';

update public.event_rsvps set moments_prompted_at = now()
where moments_prompted_at is null
  and event_id in (select id from public.events where slug in ('mainland-blockparty-2027', 'seyi-vibez-swaguu-2026'));

select slug, title, links, left(description, 60) as about from public.events
where slug in ('mainland-blockparty-2027', 'seyi-vibez-swaguu-2026');
