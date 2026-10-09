-- ============================================================
-- FORCE PROFILE SYNC — Run this in Supabase SQL Editor
-- This updates EVERY profile, no conditions, no exceptions.
-- ============================================================

-- Step 1: Show current state (diagnostic)
SELECT 'Total profiles' as metric, COUNT(*)::text as value FROM profiles
UNION ALL
SELECT 'Profiles with is_business=true', COUNT(*)::text FROM profiles WHERE is_business = true
UNION ALL
SELECT 'Profiles with NULL bio', COUNT(*)::text FROM profiles WHERE bio IS NULL
UNION ALL
SELECT 'Profiles with NULL portfolio_images', COUNT(*)::text FROM profiles WHERE portfolio_images IS NULL
UNION ALL
SELECT 'Total business_listings', COUNT(*)::text FROM business_listings
UNION ALL
SELECT 'Listings with submitted_by set', COUNT(*)::text FROM business_listings WHERE submitted_by IS NOT NULL
UNION ALL
SELECT 'Distinct business owners', COUNT(DISTINCT submitted_by)::text FROM business_listings WHERE submitted_by IS NOT NULL;


-- Step 2: Add columns if missing (safe, idempotent)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS social_links jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_business boolean;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_name text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS business_category text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS portfolio_images jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS cover_image text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS verified boolean;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferences jsonb;


-- Step 3: FORCE UPDATE — fill defaults on EVERY profile, unconditionally
-- No WHERE clause. Every single profile row gets updated.
UPDATE profiles SET
  bio              = COALESCE(bio, ''),
  phone            = COALESCE(phone, ''),
  location         = COALESCE(location, ''),
  website          = COALESCE(website, ''),
  social_links     = COALESCE(social_links, '{}'::jsonb),
  is_business      = COALESCE(is_business, false),
  business_name    = COALESCE(business_name, ''),
  business_category= COALESCE(business_category, ''),
  portfolio_images = COALESCE(portfolio_images, '[]'::jsonb),
  cover_image      = COALESCE(cover_image, ''),
  verified         = COALESCE(verified, false),
  preferences      = COALESCE(preferences, '{}'::jsonb),
  updated_at       = now();


-- Step 4: FORCE SYNC business owners — mark ALL of them as is_business
-- No conditions — every user with a business listing gets updated.
UPDATE profiles p
SET
  is_business       = true,
  business_name     = bl.name,
  business_category = bl.category,
  updated_at        = now()
FROM (
  SELECT DISTINCT ON (submitted_by)
    submitted_by, name, category
  FROM business_listings
  WHERE submitted_by IS NOT NULL
  ORDER BY submitted_by, created_at DESC
) bl
WHERE bl.submitted_by = p.id;


-- Step 5: Verify — show updated state
SELECT 'AFTER: Profiles with is_business=true' as metric, COUNT(*)::text as value
FROM profiles WHERE is_business = true
UNION ALL
SELECT 'AFTER: Profiles with bio column filled', COUNT(*)::text
FROM profiles WHERE bio IS NOT NULL
UNION ALL
SELECT 'AFTER: Profiles with portfolio_images', COUNT(*)::text
FROM profiles WHERE portfolio_images IS NOT NULL;
