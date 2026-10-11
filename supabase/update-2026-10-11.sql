-- ═══════════════════════════════════════════════════════════════
-- Update for 11 October 2026. Run after business-plans.sql. Safe to re-run.
-- ═══════════════════════════════════════════════════════════════

-- 1. New prices: shop ₦5,000 a year, billboard ₦10,000 a week (verified stays ₦10,000 a month).
--    Prices can also be changed later in the CMS (Prices).
update public.wanda_prices set naira = 5000 where key = 'shop';
update public.wanda_prices set naira = 10000 where key = 'billboard';
