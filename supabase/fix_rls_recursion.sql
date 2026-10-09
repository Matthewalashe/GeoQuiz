-- ═══════════════════════════════════════════════════════════════════
-- FIX: Infinite recursion in conversation_participants RLS policy
-- Run this in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════════════

-- The original cp_select policy causes infinite recursion because it
-- queries conversation_participants FROM WITHIN a policy ON conversation_participants.
-- Fix: simplify to only allow users to see their own participant rows +
-- use a SECURITY DEFINER function to check shared conversations.

-- 1. Drop the problematic policy
DROP POLICY IF EXISTS "cp_select" ON conversation_participants;

-- 2. Create a SECURITY DEFINER function to safely check conversation membership
CREATE OR REPLACE FUNCTION user_conversation_ids(p_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT conversation_id FROM conversation_participants WHERE user_id = p_user_id;
$$;

-- 3. Recreate the policy using the function (no recursion)
CREATE POLICY "cp_select" ON conversation_participants FOR SELECT
  USING (
    conversation_id IN (SELECT user_conversation_ids(auth.uid()))
  );

-- 4. Also fix the conv_select_own policy which has the same recursion issue
DROP POLICY IF EXISTS "conv_select_own" ON conversations;
CREATE POLICY "conv_select_own" ON conversations FOR SELECT
  USING (id IN (SELECT user_conversation_ids(auth.uid())));

-- 5. Fix conv_update_own policy 
DROP POLICY IF EXISTS "conv_update_own" ON conversations;
CREATE POLICY "conv_update_own" ON conversations FOR UPDATE
  USING (id IN (SELECT user_conversation_ids(auth.uid())));

-- 6. Fix msg_select policy
DROP POLICY IF EXISTS "msg_select" ON messages;
CREATE POLICY "msg_select" ON messages FOR SELECT
  USING (conversation_id IN (SELECT user_conversation_ids(auth.uid())));

-- 7. Fix msg_insert policy
DROP POLICY IF EXISTS "msg_insert" ON messages;
CREATE POLICY "msg_insert" ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND (
      conversation_id IN (SELECT user_conversation_ids(auth.uid()))
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'moderator'))
    )
  );

-- Done! All recursive policy references are now resolved through 
-- the SECURITY DEFINER function which bypasses RLS.
