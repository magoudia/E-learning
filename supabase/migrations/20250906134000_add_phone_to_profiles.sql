-- Add phone to profiles for storing user phone numbers
set check_function_bodies = off;
set search_path = public;

alter table if exists public.profiles
  add column if not exists phone text;

-- Optional: simple check for length (allowing international E.164 up to 15 digits + plus sign)
-- You can enforce stricter validation at the application level.
-- Example constraint (commented out to avoid breaking existing data):
-- alter table public.profiles
--   add constraint profiles_phone_format
--   check (phone is null or phone ~ '^\+?[1-9][0-9]{7,14}$');
