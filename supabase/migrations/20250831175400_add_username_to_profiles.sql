-- Add username column to profiles
alter table public.profiles
add column if not exists username text unique;

-- Optional: simple index (unique already creates index)
-- create unique index if not exists profiles_username_key on public.profiles (username);
