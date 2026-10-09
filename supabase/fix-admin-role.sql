-- Run this in Supabase SQL Editor to grant CMS admin access
-- This sets the role to 'admin' for your account

UPDATE profiles 
SET role = 'admin', updated_at = NOW()
WHERE id IN (
  SELECT id FROM auth.users 
  WHERE email = 'donghinny91@gmail.com'
);

-- Verify it worked:
SELECT id, username, email, role 
FROM profiles 
WHERE role = 'admin';
