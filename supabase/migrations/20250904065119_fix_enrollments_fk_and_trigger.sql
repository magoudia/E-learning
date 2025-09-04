-- Fix FK on enrollments.user_id to reference profiles(id)
-- Add BEFORE INSERT trigger to enforce NEW.user_id = current user's profile id

begin;

-- Ensure the referenced table exists
-- Adjust the FK to reference profiles(id)
alter table if exists public.enrollments
  drop constraint if exists enrollments_user_id_fkey;

alter table if exists public.enrollments
  add constraint enrollments_user_id_fkey
  foreign key (user_id)
  references public.profiles(id)
  on update cascade
  on delete cascade;

-- Optional: prevent duplicate enrollments per user/course
create unique index if not exists enrollments_user_course_unique
  on public.enrollments(user_id, course_id);

-- Create a helper function to set user_id from auth.uid()
create or replace function public.set_enrollment_user_id()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Overwrite any provided user_id with the caller's profile.id
  select p.id into new.user_id
  from public.profiles p
  where p.user_id = auth.uid();

  if new.user_id is null then
    raise exception 'No profile found for current user (auth.uid()=' || auth.uid() || '). Cannot create enrollment.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- Attach the trigger BEFORE INSERT
create trigger set_enrollments_user_id_before_insert
before insert on public.enrollments
for each row
execute function public.set_enrollment_user_id();

commit;
