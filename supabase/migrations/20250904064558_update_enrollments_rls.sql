-- Update RLS policies for enrollments to use user_id (profiles.id)
-- and allow: student (self), instructor (their courses), admin (all)

begin;

-- Ensure RLS is enabled (idempotent)
alter table if exists public.enrollments enable row level security;

-- Drop old policies referencing student_id if they exist
do $$
begin
  if exists (select 1 from pg_policies where schemaname='public' and tablename='enrollments' and policyname='enrollments_select_by_student') then
    execute 'drop policy "enrollments_select_by_student" on public.enrollments';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='enrollments' and policyname='enrollments_insert_by_student') then
    execute 'drop policy "enrollments_insert_by_student" on public.enrollments';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='enrollments' and policyname='enrollments_update_by_student') then
    execute 'drop policy "enrollments_update_by_student" on public.enrollments';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='enrollments' and policyname='enrollments_delete_by_student') then
    execute 'drop policy "enrollments_delete_by_student" on public.enrollments';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='enrollments' and policyname='enrollments_select_all_admin') then
    execute 'drop policy "enrollments_select_all_admin" on public.enrollments';
  end if;
  if exists (select 1 from pg_policies where schemaname='public' and tablename='enrollments' and policyname='enrollments_instructor_can_view') then
    execute 'drop policy "enrollments_instructor_can_view" on public.enrollments';
  end if;
end $$;

-- Helper: current user's profile id
-- We use an inline EXISTS with profiles.user_id = auth.uid()

-- SELECT policy: allow
-- - admins to see all
-- - instructors to see enrollments for their courses
-- - the student to see their own enrollments
drop policy if exists "enrollments_select" on public.enrollments;
create policy "enrollments_select"
  on public.enrollments
  for select
  using (
    exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role = 'admin'
    )
    or exists (
      select 1
      from public.courses c
      join public.profiles pi on pi.id = c.instructor_id
      where c.id = enrollments.course_id
        and pi.user_id = auth.uid()
    )
    or exists (
      select 1 from public.profiles p2
      where p2.id = enrollments.user_id
        and p2.user_id = auth.uid()
    )
  );

-- INSERT policy: allow the student to insert their own enrollment only
drop policy if exists "enrollments_insert_own" on public.enrollments;
create policy "enrollments_insert_own"
  on public.enrollments
  for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = enrollments.user_id
        and p.user_id = auth.uid()
    )
  );

-- UPDATE policy: allow the student to update their own enrollment
-- (and optionally instructors to update; uncomment second OR block if desired)
drop policy if exists "enrollments_update_own" on public.enrollments;
create policy "enrollments_update_own"
  on public.enrollments
  for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = enrollments.user_id
        and p.user_id = auth.uid()
    )
    -- or exists (
    --   select 1
    --   from public.courses c
    --   join public.profiles pi on pi.id = c.instructor_id
    --   where c.id = enrollments.course_id
    --     and pi.user_id = auth.uid()
    -- )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = enrollments.user_id
        and p.user_id = auth.uid()
    )
  );

-- DELETE policy: allow the student to delete their own enrollment (optional)
drop policy if exists "enrollments_delete_own" on public.enrollments;
create policy "enrollments_delete_own"
  on public.enrollments
  for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = enrollments.user_id
        and p.user_id = auth.uid()
    )
  );

commit;
