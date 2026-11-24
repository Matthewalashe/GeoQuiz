-- 24 November 2026. Premium events stay at ₦30,000 (for anyone who already ran update-2026-11-24-pricing.sql). Safe to re-run.
update public.wanda_prices set naira = 30000 where key = 'event_premium';
