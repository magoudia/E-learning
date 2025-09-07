-- Update handle_new_user to include phone and backfill existing profiles
set check_function_bodies = off;
set search_path = public;

-- 1) Update trigger function to write phone on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, first_name, last_name, phone)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'first_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'last_name', ''),
    NULLIF(COALESCE(NEW.raw_user_meta_data ->> 'phone', NULL), '')
  );
  RETURN NEW;
END;
$$;

-- 2) Backfill phone for existing profiles from auth.users metadata when available
UPDATE public.profiles p
SET phone = NULLIF(au.raw_user_meta_data ->> 'phone', '')
FROM auth.users au
WHERE p.user_id = au.id
  AND (p.phone IS NULL OR p.phone = '')
  AND au.raw_user_meta_data ? 'phone';
