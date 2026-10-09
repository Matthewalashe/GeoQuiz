-- ═══════════════════════════════════════════════════════════════
-- Wanda — SINGLE migration to add missing columns + seed data
-- Safe to run multiple times. Matches existing p3_game_tables schema.
-- ═══════════════════════════════════════════════════════════════

-- ─── Step 1: Add missing columns to EXISTING tables ───
-- cms_postcards: add 'difficulty' and 'updated_at' columns
ALTER TABLE cms_postcards ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1;
ALTER TABLE cms_postcards ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- cms_trivia_packs: add 'difficulty' and 'updated_at' columns
ALTER TABLE cms_trivia_packs ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1;
ALTER TABLE cms_trivia_packs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- cms_crosswords: add 'difficulty' and 'updated_at' columns
ALTER TABLE cms_crosswords ADD COLUMN IF NOT EXISTS difficulty INTEGER DEFAULT 1;
ALTER TABLE cms_crosswords ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- cms_puzzles: add 'updated_at' column
ALTER TABLE cms_puzzles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- game_config (ONLY if it exists — skip if not)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'game_config') THEN
    EXECUTE 'ALTER TABLE game_config ADD COLUMN IF NOT EXISTS image_url TEXT';
    EXECUTE 'ALTER TABLE game_config ADD COLUMN IF NOT EXISTS og_image_url TEXT';
  END IF;
END $$;

-- ─── Step 2: Ensure RLS policies exist (safe drop+create) ───
DO $$
BEGIN
  -- cms_postcards
  DROP POLICY IF EXISTS "Public read cms_postcards" ON cms_postcards;
  CREATE POLICY "Public read cms_postcards" ON cms_postcards FOR SELECT USING (true);
  
  -- cms_trivia_packs
  DROP POLICY IF EXISTS "Public read cms_trivia_packs" ON cms_trivia_packs;
  CREATE POLICY "Public read cms_trivia_packs" ON cms_trivia_packs FOR SELECT USING (true);
  
  -- cms_crosswords
  DROP POLICY IF EXISTS "Public read cms_crosswords" ON cms_crosswords;
  CREATE POLICY "Public read cms_crosswords" ON cms_crosswords FOR SELECT USING (true);
  
  -- cms_puzzles
  DROP POLICY IF EXISTS "Public read cms_puzzles" ON cms_puzzles;
  CREATE POLICY "Public read cms_puzzles" ON cms_puzzles FOR SELECT USING (true);
END $$;
