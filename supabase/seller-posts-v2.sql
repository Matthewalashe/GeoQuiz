-- ═══════════════════════════════════════════════════════════════════
-- SELLER POSTS V2: All users can post + save to portfolio
-- Run AFTER fix-gallery-schema.sql in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════════

-- 1. Make listing_id nullable (any user can post, not just business owners)
ALTER TABLE seller_posts ALTER COLUMN listing_id DROP NOT NULL;

-- 2. Add saved_to_portfolio flag (saved posts don't expire)
ALTER TABLE seller_posts ADD COLUMN IF NOT EXISTS saved_to_portfolio boolean DEFAULT false;

-- 3. Update RLS: show non-expired posts OR saved posts
DROP POLICY IF EXISTS "sp_select" ON seller_posts;
CREATE POLICY "sp_select" ON seller_posts FOR SELECT
  USING (expires_at > now() OR saved_to_portfolio = true);

-- 4. Allow authors to update their own posts (for toggling saved_to_portfolio)
DROP POLICY IF EXISTS "sp_update" ON seller_posts;
CREATE POLICY "sp_update" ON seller_posts FOR UPDATE
  USING (user_id = auth.uid());

-- 5. Update cleanup to skip saved posts
CREATE OR REPLACE FUNCTION cleanup_expired_seller_posts()
RETURNS void AS $$
BEGIN
  DELETE FROM seller_posts
  WHERE expires_at < now()
  AND saved_to_portfolio = false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
